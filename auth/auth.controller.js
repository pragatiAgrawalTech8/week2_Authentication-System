import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from './user.model.js';
import RevokedToken from './revokedToken.model.js';
import { validateRegisterInput, validateLoginInput } from './auth.validation.js';
import { COOKIE_NAME, getCookieOptions } from './auth.config.js';

// A fake hash used when the email does not exist.
// We still run bcrypt.compare against it, so a missing user and a wrong password
// take the same amount of time (this stops attackers from discovering which emails are registered).
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12);

// ===== Helper: create a signed JWT for a user =====
const createToken = (userId) => {
  return jwt.sign(
    {},                                        // no extra data in the payload
    process.env.JWT_SECRET,
    {
      subject: userId.toString(),              // "sub" claim: who the token belongs to
      jwtid: crypto.randomUUID(),              // "jti" claim: unique id (used to revoke it at logout)
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
      algorithm: 'HS256'                       // fixed algorithm
    }
  );
};

// ===== Helper: store the token in an HttpOnly cookie =====
const setAuthCookie = (res, token) => {
  // Read the expiry time from the token itself, so cookie and token always match
  const { exp } = jwt.decode(token);
  const maxAge = exp * 1000 - Date.now();      // milliseconds until the token expires

  res.cookie(COOKIE_NAME, token, { ...getCookieOptions(), maxAge });
};

// ===== REGISTER: POST /api/auth/register =====
export const register = async (req, res, next) => {
  try {
    // 1. Validate and clean the input
    const { errors, values } = validateRegisterInput(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    // 2. Create the user. The pre('save') hook in user.model.js
    //    hashes the password with bcrypt before it reaches the database.
    const user = await User.create(values);

    // 3. Respond WITHOUT the password (not even the hash)
    res.status(201).json({
      message: 'Registration successful',
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    // Duplicate key: the unique index on email or username rejected the insert
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0];
      const message =
        field === 'email'
          ? 'An account with this email already exists.'
          : 'This username is already taken.';
      return res.status(409).json({
        message: 'Registration failed',
        errors: { [field || 'account']: message }
      });
    }

    next(error);   // anything else goes to the global error handler
  }
};

// ===== LOGIN: POST /api/auth/login =====
export const login = async (req, res, next) => {
  try {
    // 1. Validate the input
    const { errors, values } = validateLoginInput(req.body);
    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    // 2. Find the user. The password field is hidden by default (select: false),
    //    so we ask for it explicitly here.
    const user = await User.findOne({ email: values.email }).select('+password');

    // 3. Compare the password. If the user does not exist we compare against
    //    the dummy hash, so the response time stays the same.
    const hashToCheck = user ? user.password : DUMMY_HASH;
    const passwordMatches = await bcrypt.compare(values.password, hashToCheck);

    // 4. Same message for "email not found" and "wrong password"
    if (!user || !passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    // 5. Success: create the JWT and put it in the HttpOnly cookie
    const token = createToken(user._id);
    setAuthCookie(res, token);

    res.json({
      message: 'Login successful',
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    next(error);
  }
};

// ===== ME: GET /api/auth/me (protected) =====
// By the time this runs, the protect middleware has already set req.user
export const getMe = (req, res) => {
  res.json({
    user: {
      id: req.user._id,
      username: req.user.username,
      email: req.user.email,
      createdAt: req.user.createdAt
    },
    session: {
      // "exp" in a JWT is in seconds, so we multiply by 1000 for milliseconds
      expiresAt: new Date(req.tokenPayload.exp * 1000).toISOString()
    }
  });
};

// ===== LOGOUT: POST /api/auth/logout =====
export const logout = async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];

    // Check the token, but do NOT fail if it is invalid or expired:
    // logout should always succeed, and such a token cannot be used anyway.
    let payload = null;
    if (token) {
      try {
        payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
      } catch (error) {
        payload = null;
      }
    }

    // Add the token's unique id to the revoke list.
    // upsert makes this safe to run twice (a second logout does not crash).
    // The record is deleted automatically once the token would have expired anyway.
    if (payload) {
      await RevokedToken.updateOne(
        { jti: payload.jti },
        { $set: { expiresAt: new Date(payload.exp * 1000) } },
        { upsert: true }
      );
    }

    // Remove the cookie from the browser (options must match the ones used to set it)
    res.clearCookie(COOKIE_NAME, getCookieOptions());
    res.json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);   // if the revoke fails we must NOT claim that logout succeeded
  }
};
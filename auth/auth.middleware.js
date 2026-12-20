import jwt from 'jsonwebtoken';
import User from './user.model.js';
import RevokedToken from './revokedToken.model.js';
import { COOKIE_NAME, getCookieOptions } from './auth.config.js';

// ===== Shared check used by both middleware below =====
// Returns { user, payload } on success,
// or { error, clearCookie } when the request is not authenticated.
const authenticate = async (req) => {
  // 1. Is there a token?
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) {
    return { error: 'Not authenticated. Please log in.', clearCookie: false };
  }

  // 2. Is the signature valid and the token not expired?
  //    "algorithms" is fixed, so a forged token cannot choose a weaker algorithm.
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    return {
      error:
        error.name === 'TokenExpiredError'
          ? 'Session expired. Please log in again.'
          : 'Invalid token. Please log in again.',
      clearCookie: true
    };
  }

  // 3. Was this token revoked at logout?
  const isRevoked = await RevokedToken.exists({ jti: payload.jti });
  if (isRevoked) {
    return { error: 'Session has ended. Please log in again.', clearCookie: true };
  }

  // 4. Does the user still exist? (the account may have been deleted)
  const user = await User.findById(payload.sub);
  if (!user) {
    return { error: 'Account no longer exists.', clearCookie: true };
  }

  return { user, payload };
};

// ===== For API routes: answers with JSON and a 401 status =====
export const protect = async (req, res, next) => {
  try {
    // Never let the browser cache protected responses
    res.set('Cache-Control', 'no-store');

    const result = await authenticate(req);
    if (result.error) {
      if (result.clearCookie) res.clearCookie(COOKIE_NAME, getCookieOptions());
      return res.status(401).json({ message: result.error });
    }

    req.user = result.user;
    req.tokenPayload = result.payload;
    next();
  } catch (error) {
    next(error);
  }
};

// ===== For pages: sends logged-out visitors to the login page =====
export const protectPage = async (req, res, next) => {
  try {
    // no-store: after logout, the Back button cannot show the page from the cache
    res.set('Cache-Control', 'no-store');

    const result = await authenticate(req);
    if (result.error) {
      if (result.clearCookie) res.clearCookie(COOKIE_NAME, getCookieOptions());
      return res.redirect('/login.html');
    }

    req.user = result.user;
    req.tokenPayload = result.payload;
    next();
  } catch (error) {
    next(error);
  }
};
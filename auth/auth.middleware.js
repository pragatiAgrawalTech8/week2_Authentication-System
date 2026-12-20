import jwt from 'jsonwebtoken';
import User from './user.model.js';
import RevokedToken from './revokedToken.model.js';
import { COOKIE_NAME, getCookieOptions } from './auth.config.js';

// Protects a route: only requests with a valid, non-revoked token get through.
// On success it sets req.user (the logged-in user) and req.tokenPayload.
export const protect = async (req, res, next) => {
  try {
    // Never let the browser cache protected responses
    // (otherwise the Back button could show private data after logout)
    res.set('Cache-Control', 'no-store');

    // 1. Is there a token?
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) {
      return res.status(401).json({ message: 'Not authenticated. Please log in.' });
    }

    // 2. Is the signature valid and the token not expired?
    //    "algorithms" is fixed, so a forged token cannot choose a weaker algorithm.
    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (error) {
      res.clearCookie(COOKIE_NAME, getCookieOptions());   // remove the useless cookie
      const message =
        error.name === 'TokenExpiredError'
          ? 'Session expired. Please log in again.'
          : 'Invalid token. Please log in again.';
      return res.status(401).json({ message });
    }

    // 3. Was this token revoked at logout?
    const isRevoked = await RevokedToken.exists({ jti: payload.jti });
    if (isRevoked) {
      res.clearCookie(COOKIE_NAME, getCookieOptions());
      return res.status(401).json({ message: 'Session has ended. Please log in again.' });
    }

    // 4. Does the user still exist? (the account may have been deleted)
    const user = await User.findById(payload.sub);
    if (!user) {
      res.clearCookie(COOKIE_NAME, getCookieOptions());
      return res.status(401).json({ message: 'Account no longer exists.' });
    }

    // 5. All checks passed
    req.user = user;
    req.tokenPayload = payload;
    next();
  } catch (error) {
    next(error);
  }
};
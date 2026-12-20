// Shared cookie settings (used when setting AND clearing the cookie)

// Name of the cookie that stores the JWT
export const COOKIE_NAME = 'token';

// Base options. A function is used so the environment is read at call time.
export const getCookieOptions = () => ({
  httpOnly: true,                                  // JavaScript cannot read it (blocks XSS theft)
  secure: process.env.NODE_ENV === 'production',   // HTTPS only in production
  sameSite: 'strict',                              // not sent on cross-site requests (blocks CSRF)
  path: '/'
});
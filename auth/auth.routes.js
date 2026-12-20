import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { register, login, getMe, logout } from './auth.controller.js';
import { protect } from './auth.middleware.js';

const router = express.Router();

// Limits how many accounts one IP can create (stops bots from flooding the database)
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  limit: 20,                  // 20 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again after 15 minutes.' }
});

// Stricter limit for login: slows down password-guessing (brute force) attacks
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  limit: 10,                  // 10 attempts per window per IP
  skipSuccessfulRequests: true,   // successful logins do not count
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many login attempts. Please try again after 15 minutes.' }
});

// ----- Public routes -----
router.post('/register', registerLimiter, register);   // POST /api/auth/register
router.post('/login', loginLimiter, login);            // POST /api/auth/login
router.post('/logout', logout);                        // POST /api/auth/logout

// ----- Protected routes (protect runs first) -----
router.get('/me', protect, getMe);                     // GET /api/auth/me

export default router;
import express from 'express';
import { rateLimit } from 'express-rate-limit';   // named import (the default import is deprecated)
import { register, login } from './auth.controller.js';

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

// POST /api/auth/register
router.post('/register', registerLimiter, register);

// POST /api/auth/login
router.post('/login', loginLimiter, login);

export default router;
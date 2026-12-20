import express from 'express';
import rateLimit from 'express-rate-limit';
import { register } from './auth.controller.js';

const router = express.Router();

// Limits how many accounts one IP can create (stops bots from flooding the database)
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,   // 15 minutes
  limit: 20,                  // 20 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please try again after 15 minutes.' }
});

// POST /api/auth/register
router.post('/register', registerLimiter, register);

export default router;
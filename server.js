import 'dotenv/config';                     // must be the first import so .env loads early
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import connectDB from './config/db.js';
import authRoutes from './auth/auth.routes.js';
import { protectPage } from './auth/auth.middleware.js';

// Fail fast if the secret is missing or too weak
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or too short. Set a long random value in .env');
  process.exit(1);
}

// __dirname does not exist in ES Modules, so we build it ourselves
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB();

// ===== Middleware =====
app.use(helmet());                          // sets secure HTTP headers
app.use(express.json({ limit: '10kb' }));   // parse JSON bodies, reject huge ones
app.use(cookieParser());                    // makes cookies available as req.cookies
// Authentication routes: /api/auth/register, /api/auth/login, ...
app.use('/api/auth', authRoutes);
// Protected page: logged-out visitors are redirected to the login page
app.get('/dashboard', protectPage, (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'dashboard.html'));
});

// Serve the frontend from the "public" folder
app.use(express.static(path.join(__dirname, 'public')));

// ===== Routes =====
// Health check: confirms that the server and database are working
app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;   // 1 means "connected"
  if (dbConnected) {
    res.json({ status: 'OK', message: 'Server and database are running' });
  } else {
    res.status(500).json({ status: 'ERROR', message: 'Database not connected' });
  }
});

// Auth routes will be added in the next steps

// ===== 404 handler =====
app.use((req, res) => {
  res.status(404).json({ message: 'Route not found' });
});

// ===== Global error handler =====
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON in request body' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Request body is too large' });
  }
  // Mongoose schema validation error (a safety net behind our own validation)
  if (err.name === 'ValidationError') {
    const errors = {};
    Object.values(err.errors).forEach((e) => {
      errors[e.path] = e.message;
    });
    return res.status(400).json({ message: 'Validation failed', errors });
  }
  console.error(err);   // log the real error on the server only
  res.status(500).json({ message: 'Internal server error' });
});

// ===== Start server =====
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
import User from './user.model.js';
import { validateRegisterInput } from './auth.validation.js';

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
    // Duplicate key: the unique index on email or username rejected the insert.
    // Checking here (instead of a find() first) is safe even when two requests arrive together.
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
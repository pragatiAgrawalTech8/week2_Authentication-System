import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Cost factor for bcrypt: each +1 doubles the hashing time
const SALT_ROUNDS = 12;

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,        // the database rejects duplicate usernames
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      maxlength: [20, 'Username cannot exceed 20 characters'],
      match: [/^[a-z0-9_]+$/, 'Username can only contain letters, numbers, and underscores']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,     // "Test@Mail.com" and "test@mail.com" are the same account
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address']
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      select: false        // the hash is not returned in queries unless asked for explicitly
    }
  },
  { timestamps: true }     // adds createdAt and updatedAt
);

// Hash the password automatically before saving
userSchema.pre('save', async function () {
  // Skip hashing if the password was not changed
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, SALT_ROUNDS);
});

// Compare a plain password with the stored hash (used at login)
userSchema.methods.comparePassword = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;
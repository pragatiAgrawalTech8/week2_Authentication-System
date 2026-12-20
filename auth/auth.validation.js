// Validation and sanitization rules for authentication input

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// bcrypt only reads the first 72 bytes of a password, so we cap the length at 64
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 64;

// Returns { errors, values }
// errors: an object like { email: 'message' } (empty when everything is valid)
// values: cleaned data that is safe to save
export const validateRegisterInput = (body = {}) => {
  const errors = {};
  const { username, email, password } = body;

  // ----- Username -----
  // typeof check also blocks objects like { "$gt": "" } (NoSQL injection)
  if (typeof username !== 'string' || username.trim() === '') {
    errors.username = 'Username is required.';
  } else if (!USERNAME_PATTERN.test(username.trim())) {
    errors.username = 'Username must be 3-20 characters: letters, numbers, and underscores only.';
  }

  // ----- Email -----
  if (typeof email !== 'string' || email.trim() === '') {
    errors.email = 'Email is required.';
  } else if (email.trim().length > 254 || !EMAIL_PATTERN.test(email.trim())) {
    errors.email = 'Please enter a valid email address.';
  }

  // ----- Password (never trimmed: spaces may be part of it) -----
  if (typeof password !== 'string' || password === '') {
    errors.password = 'Password is required.';
  } else if (password.length < PASSWORD_MIN) {
    errors.password = `Password must be at least ${PASSWORD_MIN} characters.`;
  } else if (password.length > PASSWORD_MAX) {
    errors.password = `Password cannot exceed ${PASSWORD_MAX} characters.`;
  } else if (!/[a-z]/.test(password)) {
    errors.password = 'Password must contain a lowercase letter.';
  } else if (!/[A-Z]/.test(password)) {
    errors.password = 'Password must contain an uppercase letter.';
  } else if (!/\d/.test(password)) {
    errors.password = 'Password must contain a number.';
  }

  // Build cleaned values only when there are no errors,
  // and pick ONLY the three fields we expect (extra fields like "role" are ignored)
  const values = {};
  if (Object.keys(errors).length === 0) {
    values.username = username.trim().toLowerCase();
    values.email = email.trim().toLowerCase();
    values.password = password;
  }

  return { errors, values };
};
// Returns { errors, values } for the login form.
// Login only checks that the input is present and is a string.
// Password rules (length, uppercase...) are NOT checked here, because
// telling an attacker "password must contain a number" leaks information.
export const validateLoginInput = (body = {}) => {
  const errors = {};
  const { email, password } = body;

  // typeof check blocks objects like { "$gt": "" } (NoSQL injection)
  if (typeof email !== 'string' || email.trim() === '') {
    errors.email = 'Email is required.';
  }
  if (typeof password !== 'string' || password === '') {
    errors.password = 'Password is required.';
  } else if (password.length > PASSWORD_MAX) {
    // Avoids wasting CPU on hashing huge strings
    errors.password = 'Invalid email or password.';
  }

  const values = {};
  if (Object.keys(errors).length === 0) {
    values.email = email.trim().toLowerCase();
    values.password = password;
  }

  return { errors, values };
};
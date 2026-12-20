import {
  apiRequest,
  setFieldError,
  clearFieldStates,
  showAlert,
  hideAlert,
  setupPasswordToggles,
  redirectIfLoggedIn
} from './auth-utils.js';

// ===== DOM ELEMENTS =====
const form = document.getElementById('register-form');
const alertBox = document.getElementById('form-alert');
const submitBtn = document.getElementById('submit-btn');

const inputs = {
  username: document.getElementById('username'),
  email: document.getElementById('email'),
  password: document.getElementById('password'),
  confirmPassword: document.getElementById('confirmPassword')
};

// ===== PASSWORD RULES (same rules as the backend) =====
const passwordRules = {
  length: (value) => value.length >= 8 && value.length <= 64,
  lower: (value) => /[a-z]/.test(value),
  upper: (value) => /[A-Z]/.test(value),
  number: (value) => /\d/.test(value)
};

// Turns each item of the checklist green when its rule is met
function updatePasswordChecklist() {
  document.querySelectorAll('#password-rules li').forEach((item) => {
    const isMet = passwordRules[item.dataset.rule](inputs.password.value);
    item.classList.toggle('met', isMet);
  });
}

// ===== VALIDATORS: each returns an error message ('' means valid) =====
const validators = {
  username(value) {
    const username = value.trim();
    if (username === '') return 'Username is required.';
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return 'Use 3-20 characters: letters, numbers, and underscores only.';
    }
    return '';
  },

  email(value) {
    const email = value.trim();
    if (email === '') return 'Email is required.';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return 'Please enter a valid email address.';
    }
    return '';
  },

  // The password is never trimmed: a space may be part of it
  password(value) {
    if (value === '') return 'Password is required.';
    if (value.length < 8) return 'Password must be at least 8 characters.';
    if (value.length > 64) return 'Password cannot exceed 64 characters.';
    if (!passwordRules.lower(value)) return 'Password must contain a lowercase letter.';
    if (!passwordRules.upper(value)) return 'Password must contain an uppercase letter.';
    if (!passwordRules.number(value)) return 'Password must contain a number.';
    return '';
  },

  confirmPassword(value) {
    if (value === '') return 'Please confirm your password.';
    if (value !== inputs.password.value) return 'Passwords do not match.';
    return '';
  }
};

// Validates one field, updates its UI, and returns true if valid
function validateField(name) {
  const message = validators[name](inputs[name].value);
  setFieldError(inputs[name], message);
  return message === '';
}

// ===== LIVE VALIDATION =====
Object.keys(inputs).forEach((name) => {
  const input = inputs[name];

  // Check a field when the user leaves it
  input.addEventListener('blur', () => validateField(name));

  // While typing: re-check only if the field already shows an error
  input.addEventListener('input', () => {
    if (input.closest('.form-group').classList.contains('error')) validateField(name);
  });
});

// The checklist reacts on every key press in the password field
inputs.password.addEventListener('input', () => {
  updatePasswordChecklist();
  // If "confirm" was already filled, re-check it, because the password changed
  if (inputs.confirmPassword.value !== '') validateField('confirmPassword');
});

// ===== BUTTON STATE =====
function setSubmitting(isSubmitting) {
  submitBtn.disabled = isSubmitting;
  submitBtn.textContent = isSubmitting ? 'Creating account...' : 'Create Account';
}

// ===== SUBMIT =====
form.addEventListener('submit', async (event) => {
  event.preventDefault();   // stop the page from reloading
  hideAlert(alertBox);

  // Validate every field (map runs all of them, so every error shows at once)
  const results = Object.keys(validators).map(validateField);
  if (!results.every(Boolean)) {
    // Move the cursor to the first invalid field
    const firstInvalid = Object.keys(inputs).find(
      (name) => inputs[name].closest('.form-group').classList.contains('error')
    );
    inputs[firstInvalid].focus();
    return;
  }

  // confirmPassword is only for the user; the API does not need it
  const payload = {
    username: inputs.username.value.trim(),
    email: inputs.email.value.trim(),
    password: inputs.password.value
  };

  setSubmitting(true);
  const { ok, status, data } = await apiRequest('/api/auth/register', {
    method: 'POST',
    body: payload
  });
  setSubmitting(false);

  // Success: send the user to the login page with a success flag
  if (ok) {
    location.href = 'login.html?registered=1';
    return;
  }

  // The server sent errors for specific fields (validation or duplicate email/username)
  if (data.errors && typeof data.errors === 'object') {
    const unmatched = [];
    Object.entries(data.errors).forEach(([field, message]) => {
      if (inputs[field]) {
        setFieldError(inputs[field], message);
      } else {
        unmatched.push(message);   // an error for a field we do not have
      }
    });
    if (unmatched.length > 0) showAlert(alertBox, 'error', unmatched.join(' '));

    const firstInvalid = Object.keys(inputs).find(
      (name) => inputs[name].closest('.form-group').classList.contains('error')
    );
    if (firstInvalid) inputs[firstInvalid].focus();
    return;
  }

  // 429 (too many requests), 500, or no connection: show the server's message
  showAlert(alertBox, 'error', data.message || 'Something went wrong. Please try again.');
});

// ===== PAGE SETUP =====
setupPasswordToggles();
updatePasswordChecklist();
redirectIfLoggedIn();
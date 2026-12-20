import {
  apiRequest,
  setFieldError,
  showAlert,
  hideAlert,
  setupPasswordToggles,
  redirectIfLoggedIn
} from './auth-utils.js';

// ===== DOM ELEMENTS =====
const form = document.getElementById('login-form');
const alertBox = document.getElementById('form-alert');
const submitBtn = document.getElementById('submit-btn');

const inputs = {
  email: document.getElementById('email'),
  password: document.getElementById('password')
};

// ===== VALIDATORS =====
// Login only checks that the fields are filled in.
// Password rules are NOT shown here: the server answers with one generic message,
// so an attacker learns nothing about which part was wrong.
const validators = {
  email(value) {
    return value.trim() === '' ? 'Email is required.' : '';
  },
  password(value) {
    return value === '' ? 'Password is required.' : '';
  }
};

function validateField(name) {
  const message = validators[name](inputs[name].value);
  setFieldError(inputs[name], message);
  return message === '';
}

// Check a field when the user leaves it
Object.keys(inputs).forEach((name) => {
  inputs[name].addEventListener('blur', () => validateField(name));
  inputs[name].addEventListener('input', () => {
    if (inputs[name].closest('.form-group').classList.contains('error')) validateField(name);
  });
});

// ===== MESSAGES FROM OTHER PAGES (via the URL) =====
const params = new URLSearchParams(location.search);
if (params.get('registered') === '1') {
  showAlert(alertBox, 'success', 'Account created successfully. Please log in.');
} else if (params.get('loggedout') === '1') {
  showAlert(alertBox, 'success', 'You have been logged out.');
} else if (params.get('expired') === '1') {
  showAlert(alertBox, 'error', 'Your session has expired. Please log in again.');
}

// ===== BUTTON STATE =====
function setSubmitting(isSubmitting) {
  submitBtn.disabled = isSubmitting;
  submitBtn.textContent = isSubmitting ? 'Logging in...' : 'Log In';
}

// ===== SUBMIT =====
form.addEventListener('submit', async (event) => {
  event.preventDefault();   // stop the page from reloading
  hideAlert(alertBox);

  const results = Object.keys(validators).map(validateField);
  if (!results.every(Boolean)) {
    const firstInvalid = Object.keys(inputs).find(
      (name) => inputs[name].closest('.form-group').classList.contains('error')
    );
    inputs[firstInvalid].focus();
    return;
  }

  setSubmitting(true);
  const { ok, status, data } = await apiRequest('/api/auth/login', {
    method: 'POST',
    body: {
      email: inputs.email.value.trim(),
      password: inputs.password.value
    }
  });
  setSubmitting(false);

  // Success: the server has already set the HttpOnly cookie
  if (ok) {
    location.href = '/dashboard';
    return;
  }

  // Wrong email or password (401), too many attempts (429), no connection, etc.
  showAlert(alertBox, 'error', data.message || 'Something went wrong. Please try again.');

  if (status === 401) {
    inputs.password.value = '';   // clear the wrong password
    inputs.password.focus();
  }
});

// ===== PAGE SETUP =====
setupPasswordToggles();
redirectIfLoggedIn();
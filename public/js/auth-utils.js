// Helper functions shared by the register and login pages

// ===== Send a request to the API and always return { ok, status, data } =====
export async function apiRequest(url, { method = 'GET', body } = {}) {
  try {
    const response = await fetch(url, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin'   // sends the HttpOnly cookie with the request
    });
    // If the response is not JSON, fall back to an empty object
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch (error) {
    // fetch() itself failed: the server is off or the network is down
    return {
      ok: false,
      status: 0,
      data: { message: 'Could not connect to the server. Please try again.' }
    };
  }
}

// ===== Show an error (or the green "valid" state) under a field =====
export function setFieldError(input, message) {
  const group = input.closest('.form-group');
  group.querySelector('.error-msg').textContent = message;
  group.classList.toggle('error', message !== '');
  group.classList.toggle('success', message === '');
}

// Removes every error and success state from a form
export function clearFieldStates(form) {
  form.querySelectorAll('.form-group').forEach((group) => {
    group.classList.remove('error', 'success');
    group.querySelector('.error-msg').textContent = '';
  });
}

// ===== Banner for messages from the server =====
export function showAlert(element, type, message) {
  element.textContent = message;               // textContent never runs HTML (prevents XSS)
  element.className = `alert alert-${type}`;
  element.hidden = false;
}

export function hideAlert(element) {
  element.hidden = true;
}

// ===== Show/Hide buttons next to password fields =====
export function setupPasswordToggles() {
  document.querySelectorAll('.toggle-password').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.target);
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      button.textContent = isHidden ? 'Hide' : 'Show';
      button.setAttribute('aria-pressed', String(isHidden));
    });
  });
}

// ===== If the user is already logged in, skip the login/register page =====
export async function redirectIfLoggedIn() {
  const { ok } = await apiRequest('/api/auth/me');
  if (ok) {
    location.replace('dashboard.html');
  }
}
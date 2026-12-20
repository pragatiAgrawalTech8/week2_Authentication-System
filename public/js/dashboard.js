import { apiRequest, showAlert, hideAlert } from './auth-utils.js';

// ===== DOM ELEMENTS =====
const loading = document.getElementById('loading');
const errorBox = document.getElementById('error-box');
const errorText = document.getElementById('error-text');
const content = document.getElementById('content');
const pageAlert = document.getElementById('page-alert');
const logoutBtn = document.getElementById('logout-btn');
const retryBtn = document.getElementById('retry-btn');

let expiryTimer;   // redirects to login when the session ends

// Shows exactly one of: loading, error, content
function showView(view) {
  loading.hidden = view !== 'loading';
  errorBox.hidden = view !== 'error';
  content.hidden = view !== 'content';
}

// "2026-12-20T09:12:00.000Z" -> "20 Dec 2026"
function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric'
  });
}

// "2026-12-20T09:12:00.000Z" -> "20 Dec 2026, 02:42 pm" (in the user's local time)
function formatDateTime(isoString) {
  return new Date(isoString).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true
  });
}

// Fills the page with the user's data (textContent is safe: it never runs HTML)
function renderUser(user, session) {
  document.getElementById('welcome-name').textContent = user.username;
  document.getElementById('avatar').textContent = user.username.charAt(0).toUpperCase();
  document.getElementById('info-username').textContent = user.username;
  document.getElementById('info-email').textContent = user.email;
  document.getElementById('info-since').textContent = formatDate(user.createdAt);
  document.getElementById('info-expires').textContent = formatDateTime(session.expiresAt);
}

// When the session time is over, send the user to the login page
function scheduleSessionEnd(expiresAt) {
  clearTimeout(expiryTimer);
  // setTimeout cannot handle delays above ~24 days, so we cap the value
  const msLeft = Math.min(new Date(expiresAt) - Date.now(), 2 ** 31 - 1);
  expiryTimer = setTimeout(() => {
    location.replace('/login.html?expired=1');
  }, Math.max(msLeft, 0));
}

// ===== LOAD THE DASHBOARD =====
async function loadDashboard() {
  showView('loading');
  const { ok, status, data } = await apiRequest('/api/auth/me');

  // Not logged in, expired, or revoked: back to the login page
  if (status === 401) {
    location.replace('/login.html');
    return;
  }

  // Server or network problem
  if (!ok) {
    errorText.textContent = data.message || 'Could not load your dashboard.';
    showView('error');
    return;
  }

  renderUser(data.user, data.session);
  scheduleSessionEnd(data.session.expiresAt);
  showView('content');
}

// ===== LOGOUT =====
logoutBtn.addEventListener('click', async () => {
  hideAlert(pageAlert);
  logoutBtn.disabled = true;
  logoutBtn.textContent = 'Logging out...';

  const { ok, data } = await apiRequest('/api/auth/logout', { method: 'POST' });

  if (ok) {
    clearTimeout(expiryTimer);
    location.replace('/login.html?loggedout=1');   // replace: the dashboard leaves the history
    return;
  }

  // Logout failed (server or network): do NOT pretend the user is logged out
  showAlert(pageAlert, 'error', data.message || 'Could not log out. Please try again.');
  logoutBtn.disabled = false;
  logoutBtn.textContent = 'Log Out';
});

retryBtn.addEventListener('click', loadDashboard);

// The Back button can restore a page from the browser's memory (bfcache).
// Reload it, so the server checks the login again.
window.addEventListener('pageshow', (event) => {
  if (event.persisted) location.reload();
});

loadDashboard();
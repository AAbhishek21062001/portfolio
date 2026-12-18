'use strict';

// This script is shared by the sign-in page and the dashboard.
const ownerApi = async (path, method = 'GET', data) => {
  if (location.protocol === 'file:') {
    throw new Error('Admin tools need the portfolio server. Start the server and open this page from its web address.');
  }
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') {
    headers['X-Requested-With'] = 'XMLHttpRequest';
    headers['Content-Type'] = 'application/json';
  }
  let response;
  try {
    response = await fetch('api/' + path, {
      method, headers, body: JSON.stringify(data), credentials: 'same-origin',
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new Error('Could not reach the portfolio server. Check your connection and try again.');
  }
  if (response.status === 204) return {};
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'The portfolio server is unavailable. Please try again.');
    error.status = response.status;
    throw error;
  }
  return result;
};

function setupLogin(form) {
  const fields = form.querySelector('fieldset');
  const status = document.getElementById('login-status');
  const toggle = document.getElementById('toggle');
  const password = form.elements.password;
  const submitLabel = form.querySelector('[type="submit"] span');
  const goToDashboard = () => location.replace('admin.html');

  function showPassword(show) {
    password.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-label', toggle.textContent + ' password');
  }

  toggle.addEventListener('click', () => showPassword(password.type === 'password'));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (fields.disabled) return;
    fields.disabled = true;
    showPassword(false);
    status.textContent = '';
    submitLabel.textContent = 'Signing in…';
    try {
      const { user } = await ownerApi('auth/login', 'POST', {
        email: form.elements.email.value.trim(), password: password.value,
      });
      if (!user?.email) throw new Error('The server could not confirm your session.');
      goToDashboard();
    } catch (error) {
      submitLabel.textContent = 'Sign in';
      fields.disabled = false;
      status.textContent = error.message;
      password.focus();
      password.select();
    }
  });

  ownerApi('auth/me').then(({ user }) => {
    if (!user?.email) throw new Error('The server could not confirm your session.');
    goToDashboard();
  }).catch((error) => {
    if (error.status === 401) {
      fields.disabled = false;
      if (location.search === '?expired') status.textContent = 'Your session ended. Sign in again.';
    } else {
      status.textContent = error.message;
      form.querySelector('.retry').hidden = location.protocol === 'file:';
    }
  });
  window.addEventListener('pagehide', () => { password.value = ''; });
  window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
}

const loginForm = document.getElementById('login-form');
if (loginForm) setupLogin(loginForm);

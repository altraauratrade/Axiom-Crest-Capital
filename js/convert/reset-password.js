/**
 * Axiom Crest Capital — Reset password page logic
 * Expects ?token=...&email=... query params from the reset email link
 */
(function () {
  'use strict';

  function clearAlert() {
    var el = document.getElementById('form-alert');
    if (el) el.remove();
  }

  function showAlert(type, text) {
    clearAlert();
    var box = document.createElement('div');
    box.id = 'form-alert';
    box.className =
      type === 'success'
        ? 'mb-4 flex items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-300'
        : 'mb-4 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300';
    var message = document.createElement('span');
    message.className = 'flex-1 leading-relaxed';
    message.textContent = String(text || '');
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'text-current opacity-70 hover:opacity-100 bg-transparent border-0 cursor-pointer text-lg leading-none';
    close.setAttribute('aria-label', 'Dismiss');
    close.textContent = '×';
    close.addEventListener('click', function () {
      box.remove();
    });
    box.appendChild(message);
    box.appendChild(close);
    var form = document.querySelector('form');
    if (form && form.parentNode) form.parentNode.insertBefore(box, form);
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('form');
    if (!form) return;

    form.setAttribute('action', '#');
    form.setAttribute('method', 'post');

    var params = new URLSearchParams(window.location.search);
    var token = params.get('token') || '';
    var email = params.get('email') || '';
    var tokenInput = form.querySelector('[name="token"]');
    var emailInput = form.querySelector('[name="email"]');
    if (tokenInput) tokenInput.value = token;
    if (emailInput && email) emailInput.value = email;

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      event.stopPropagation();
      clearAlert();

      var values = new FormData(form);
      var payload = {
        token: String(values.get('token') || token || '').trim(),
        email: String(values.get('email') || email || '').trim().toLowerCase(),
        password: values.get('password') || '',
        password_confirmation: values.get('password_confirmation') || ''
      };

      if (!payload.token) return showAlert('error', 'Reset token is missing. Use the link from your email.');
      if (!/^\S+@\S+\.\S+$/.test(payload.email)) return showAlert('error', 'Valid email is required');
      if (payload.password.length < 6) return showAlert('error', 'Password must be at least 6 characters');
      if (payload.password !== payload.password_confirmation) {
        return showAlert('error', 'Passwords do not match');
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      var prevLabel = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Updating…';
      }

      try {
        var client = await getClient();
        if (!client) {
          showAlert('error', 'API client not ready. Check that the backend is running.');
          return;
        }
        var response = await client.post('/auth/reset-password', payload);
        var body = response.data || {};
        showAlert('success', body.message || 'Password updated.');
        window.setTimeout(function () {
          window.location.href = './login.html';
        }, 1200);
      } catch (error) {
        var data = (error && error.response && error.response.data) || {};
        var details = '';
        if (data.errors && typeof data.errors === 'object') {
          details = Object.keys(data.errors)
            .map(function (k) {
              return data.errors[k];
            })
            .join(' · ');
        }
        showAlert('error', details || data.message || data.error || 'Reset failed');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = prevLabel || 'Reset Password';
        }
      }
    });
  });
})();

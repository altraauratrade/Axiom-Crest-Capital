/**
 * Axiom Crest Capital — Forgot password (Project 2 UI under user/forgot-password.html)
 * Calls POST /auth/forgot-password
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

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      event.stopPropagation();
      clearAlert();

      var email = String(new FormData(form).get('email') || '').trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(email)) return showAlert('error', 'Valid email is required');

      var submitBtn = form.querySelector('button[type="submit"]');
      var prevLabel = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Sending…';
      }

      try {
        var client = await getClient();
        if (!client) {
          showAlert('error', 'API client not ready. Check that the backend is running.');
          return;
        }
        var response = await client.post('/auth/forgot-password', { email: email });
        var body = response.data || {};
        showAlert('success', body.message || 'If that email exists, a reset link has been sent.');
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
        showAlert('error', details || data.message || data.error || 'Request failed');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = prevLabel || 'Send Reset Link';
        }
      }
    });
  });
})();

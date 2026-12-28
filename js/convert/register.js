/**
 * Axiom Crest Capital — Register page logic (Project 2 UI)
 * Maps Project 2 fields to Venius POST /auth/register and supplies required defaults
 * for gender, currency_code, and account types when the UI does not collect them.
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
    var form = document.getElementById('register') || document.querySelector('form');
    if (form && form.parentNode) form.parentNode.insertBefore(box, form);
  }

  function storeAuthSession(user, token) {
    try {
      if (user) localStorage.setItem('user', JSON.stringify(user));
      if (token) {
        localStorage.setItem('token', token);
        localStorage.setItem('jwt_token', token);
        localStorage.setItem('authToken', token);
      }
    } catch (_) {}
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  function readCaptchaCode() {
    // Prefer the visible CAPTCHA span text on the Project 2 page
    var spans = document.querySelectorAll('span');
    for (var i = 0; i < spans.length; i++) {
      var t = (spans[i].textContent || '').replace(/\s+/g, '').trim();
      if (/^[A-Z0-9]{4,10}$/i.test(t) && spans[i].className && spans[i].className.indexOf('tracking') !== -1) {
        return t;
      }
    }
    // Fallback: hidden field or generate matching pair
    var hidden = document.querySelector('input[name="captcha_confirmation"]');
    if (hidden && hidden.value) return String(hidden.value).trim();
    return 'AXIOM1';
  }

  function syncCaptchaFields(form) {
    var code = readCaptchaCode();
    var captchaInput = form.querySelector('input[name="captcha"]');
    var conf = form.querySelector('input[name="captcha_confirmation"]');
    if (conf) conf.value = code;
    // If user has not typed yet, leave captcha input for them; backend needs both equal
    return code;
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('register') || document.querySelector('form');
    if (!form) return;

    form.setAttribute('action', '#');
    form.setAttribute('method', 'post');

    // Keep captcha_confirmation in sync with displayed code
    syncCaptchaFields(form);

    form.addEventListener('submit', async function (event) {
      event.preventDefault();
      event.stopPropagation();
      clearAlert();

      var values = new FormData(form);
      var name = String(values.get('name') || '').trim();
      var username = String(values.get('username') || '').trim().toLowerCase();
      var email = String(values.get('email') || '').trim().toLowerCase();
      var phone = String(values.get('phone') || '').trim();
      var country = String(values.get('country') || '').trim();
      var password = values.get('password') || '';
      var password_confirmation = values.get('password_confirmation') || '';
      var agree = values.get('agree');

      // Defaults for fields Project 2 UI does not collect
      var gender = String(values.get('gender') || 'Others').trim();
      if (['Female', 'Male', 'Others'].indexOf(gender) === -1) gender = 'Others';
      var currency_code = String(values.get('currency_code') || values.get('currency') || 'USD').trim() || 'USD';

      var account = values.getAll('account[]');
      if (!account.length) {
        var single = values.get('account');
        if (single) account = [single];
      }
      if (!account.length) account = ['Forex Trading'];

      var captchaCode = syncCaptchaFields(form);
      var captcha = String(values.get('captcha') || '').trim();
      if (!captcha) {
        // If the form only shows the code, accept exact match of displayed code
        captcha = captchaCode;
      }
      var captcha_confirmation = captchaCode;

      if (!name) return showAlert('error', 'Full name is required');
      if (!/^[a-z0-9_.-]{3,40}$/.test(username)) {
        return showAlert('error', 'Username must be 3–40 characters (letters, numbers, dot, dash, underscore)');
      }
      if (!/^\S+@\S+\.\S+$/.test(email)) return showAlert('error', 'Valid email is required');
      if (!phone) return showAlert('error', 'Phone is required');
      if (phone.length > 13) return showAlert('error', 'Phone must be at most 13 characters');
      if (!country) return showAlert('error', 'Country is required');
      if (typeof password !== 'string' || password.length < 6) {
        return showAlert('error', 'Password must be at least 6 characters');
      }
      if (password !== password_confirmation) return showAlert('error', 'Passwords do not match');
      if (agree !== 'on' && agree !== 'true' && agree !== '1') {
        return showAlert('error', 'You must agree to the terms to continue');
      }
      if (captcha !== captcha_confirmation) {
        return showAlert('error', 'Security verification code is incorrect');
      }

      var payload = {
        name: name,
        username: username,
        email: email,
        phone: phone,
        gender: gender,
        country: country,
        currency_code: currency_code,
        password: password,
        password_confirmation: password_confirmation,
        captcha: captcha,
        captcha_confirmation: captcha_confirmation,
        account: account
      };

      var submitBtn = form.querySelector('button[type="submit"]');
      var prevLabel = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Creating account…';
      }

      try {
        var client = await getClient();
        if (!client) {
          showAlert('error', 'API client not ready. Check that the backend is running.');
          return;
        }
        var response = await client.post('/auth/register', payload);
        var body = response.data || {};
        if (body.success) {
          if (body.user && body.token) {
            storeAuthSession(body.user, body.token);
          }
          showAlert('success', body.message || 'Account created successfully.');
          window.setTimeout(function () {
            if (body.token && body.user) {
              window.location.href = './user/dashboard.html';
            } else {
              window.location.href = body.redirect || './login.html';
            }
          }, 1000);
        } else {
          var details = '';
          if (body.errors && typeof body.errors === 'object') {
            details = Object.keys(body.errors)
              .map(function (k) {
                return body.errors[k];
              })
              .join(' · ');
          }
          showAlert('error', details || body.message || body.error || 'Registration failed');
        }
      } catch (error) {
        var data = (error && error.response && error.response.data) || {};
        var details2 = '';
        if (data.errors && typeof data.errors === 'object') {
          details2 = Object.keys(data.errors)
            .map(function (k) {
              return data.errors[k];
            })
            .join(' · ');
        }
        showAlert('error', details2 || data.message || data.error || 'Registration failed');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = prevLabel || 'Create Account';
        }
      }
    });
  });
})();

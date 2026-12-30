/**
 * Axiom Crest Capital — Login (two-repo / static frontend + API backend)
 */
(function () {
  'use strict';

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

  function isAdminUser(user) {
    if (!user) return false;
    var role = String(user.role || '').toUpperCase();
    if (role === 'ADMIN') return true;
    if (user.isAdmin === true) return true;
    return false;
  }

  function goToApp(user, redirectFromServer) {
    var dest;
    if (redirectFromServer && typeof redirectFromServer === 'string') {
      dest = redirectFromServer;
      if (dest.charAt(0) === '/') {
        dest = dest;
      } else if (/^https?:\/\//i.test(dest)) {
        try {
          var u = new URL(dest);
          if (u.pathname.indexOf('/admin/') >= 0) dest = './admin/manageusers.html';
          else if (u.pathname.indexOf('/user/') >= 0) dest = './user/dashboard.html';
          else dest = isAdminUser(user) ? './admin/manageusers.html' : './user/dashboard.html';
        } catch (_) {
          dest = isAdminUser(user) ? './admin/manageusers.html' : './user/dashboard.html';
        }
      }
    } else {
      dest = isAdminUser(user) ? './admin/manageusers.html' : './user/dashboard.html';
    }
    window.location.href = dest;
  }

  function showAlert(type, text) {
    var box = document.getElementById('axiom-login-alert');
    if (!box) {
      box = document.createElement('div');
      box.id = 'axiom-login-alert';
      box.setAttribute('role', 'alert');
      var form = document.querySelector('form');
      if (form && form.parentNode) {
        form.parentNode.insertBefore(box, form);
      } else {
        document.body.prepend(box);
      }
    }
    box.className =
      'mb-4 rounded-lg px-4 py-3 text-sm ' +
      (type === 'success'
        ? 'bg-green-50 text-green-800 border border-green-200 dark:bg-green-900/30 dark:text-green-200 dark:border-green-800'
        : 'bg-red-50 text-red-800 border border-red-200 dark:bg-red-900/30 dark:text-red-200 dark:border-red-800');
    box.textContent = String(text || '');
    box.style.display = text ? '' : 'none';
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') {
      return await window.waitForApi(15000);
    }
    return new Promise(function (resolve) {
      window.addEventListener(
        'api-ready',
        function () {
          resolve(window.api);
        },
        { once: true }
      );
      setTimeout(function () {
        resolve(window.api || null);
      }, 15000);
    });
  }

  document.addEventListener('DOMContentLoaded', function () {
    var form =
      document.getElementById('login-form') ||
      document.querySelector('form[action*="login"]') ||
      document.querySelector('form');
    if (!form) return;

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      showAlert('', '');

      var values = new FormData(form);
      var email =
        (values.get('email') ||
          values.get('username') ||
          (document.getElementById('email') && document.getElementById('email').value) ||
          '') + '';
      email = email.trim();
      var password =
        (values.get('password') ||
          (document.getElementById('password') && document.getElementById('password').value) ||
          '') + '';

      if (!email) return showAlert('error', 'Email or username is required');
      if (!password) return showAlert('error', 'Password is required');

      if (!window.API_BASE_URL) {
        return showAlert(
          'error',
          'API URL is not configured. Open frontend/js/convert/config.js and set PRODUCTION_API_BASE to your Render backend Web Service URL, then redeploy the frontend.'
        );
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      var prevLabel = submitBtn ? submitBtn.innerHTML : '';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = 'Signing in…';
      }

      try {
        var client = await getClient();
        if (!client) {
          showAlert(
            'error',
            'API client not ready. Check config.js PRODUCTION_API_BASE and that the backend Web Service is live. Current API: ' +
              (window.API_BASE_URL || '(none)')
          );
          return;
        }

        var response = await client.post('/auth/login', {
          email: email,
          password: password,
          remember: values.get('remember') === 'on' || values.get('remember') === 'true'
        });

        var body = response.data || {};
        if (typeof body === 'string') {
          try {
            body = JSON.parse(body);
          } catch (_) {
            body = {};
          }
        }

        if (!body || typeof body !== 'object') {
          showAlert(
            'error',
            'Backend returned a non-JSON response. Confirm PRODUCTION_API_BASE is the backend Web Service URL (not the static site).'
          );
          return;
        }

        if (body.success && body.user) {
          storeAuthSession(body.user, body.token || null);
          showAlert('success', body.message || 'Login successful');
          window.setTimeout(function () {
            goToApp(body.user, body.redirect);
          }, 400);
          return;
        }

        showAlert('error', body.error || body.message || 'Login failed');
      } catch (err) {
        var status = err && err.response && err.response.status;
        var data = (err && err.response && err.response.data) || {};
        if (typeof data === 'string') {
          try {
            data = JSON.parse(data);
          } catch (_) {
            data = {};
          }
        }

        var msg = (data && (data.error || data.message)) || '';

        if (!err.response) {
          msg =
            'Cannot reach backend at ' +
            (window.API_BASE_URL || '(unset)') +
            '. Check the backend Web Service is running on Render and PRODUCTION_API_BASE is correct.';
        } else if (status === 404) {
          msg =
            'API /auth/login not found on ' +
            (window.API_BASE_URL || '') +
            '. You may be pointing at the static site instead of the backend.';
        } else if (status === 401) {
          msg = msg || 'Incorrect email/username or password';
        } else if (status === 403) {
          msg = msg || 'Access denied';
        } else if (status >= 500) {
          msg = msg || 'Server error. Check backend logs on Render (MongoDB, JWT_SECRET, etc.).';
        } else if (!msg) {
          msg = (err && err.message) || 'Login request failed';
        }

        showAlert('error', msg);
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = prevLabel || 'Access Dashboard';
        }
      }
    });
  });
})();

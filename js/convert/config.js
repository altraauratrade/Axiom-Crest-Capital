/**
 * Axiom Crest Capital — API client
 *
 * Production (Render): uses your backend service URL.
 * Local: http://127.0.0.1:3000
 *
 * Override anytime (before this script, or via meta tag):
 *   <meta name="axiom-api-base" content="https://YOUR-BACKEND.onrender.com">
 *   window.AXIOM_API_BASE_URL = 'https://YOUR-BACKEND.onrender.com';
 */
(function () {
  'use strict';

  function stripSlash(url) {
    return String(url || '').trim().replace(/\/$/, '');
  }

  function resolveApiBaseUrl() {
    try {
      var meta = document.querySelector('meta[name="axiom-api-base"]');
      if (meta && meta.getAttribute('content')) {
        return stripSlash(meta.getAttribute('content'));
      }
    } catch (_) {}

    if (typeof window.AXIOM_API_BASE_URL === 'string' && window.AXIOM_API_BASE_URL.trim()) {
      return stripSlash(window.AXIOM_API_BASE_URL);
    }

    var host = '';
    try {
      host = String(window.location.hostname || '');
    } catch (_) {}

    // Local static servers (Live Server, etc.)
    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
      return 'http://127.0.0.1:3000';
    }

    // ---- PRODUCTION backend on Render ----
    // If your backend service URL is different, set FRONTEND meta or AXIOM_API_BASE_URL.
    return 'https://axiom-crest-capital.onrender.com';
  }

  var API_BASE_URL = resolveApiBaseUrl();
  window.API_BASE_URL = API_BASE_URL;

  try {
    console.info('[Axiom] API_BASE_URL =', API_BASE_URL);
  } catch (_) {}

  function ensureAxios(callback) {
    if (typeof axios !== 'undefined') {
      callback();
      return;
    }
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js';
    s.async = false;
    s.onload = function () {
      callback();
    };
    s.onerror = function () {
      console.error('[Axiom] Failed to load axios from CDN');
      window.api = null;
      window.dispatchEvent(new Event('api-ready'));
    };
    document.head.appendChild(s);
  }

  function buildClient() {
    if (typeof axios === 'undefined') {
      console.error('[Axiom] axios is not available');
      window.api = null;
      return null;
    }

    var client = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json'
      }
    });

    client.interceptors.request.use(
      function (config) {
        var token =
          localStorage.getItem('token') ||
          localStorage.getItem('jwt_token') ||
          localStorage.getItem('authToken') ||
          null;
        if (token) {
          config.headers.Authorization = 'Bearer ' + token;
        }
        return config;
      },
      function (err) {
        return Promise.reject(err);
      }
    );

    client.interceptors.response.use(
      function (r) {
        return r;
      },
      function (err) {
        if (err.response && err.response.status === 401) {
          try {
            var url = String((err.config && err.config.url) || '');
            if (/\/auth\/(admin-)?login\b/.test(url)) {
              return Promise.reject(err);
            }
          } catch (_) {}

          try {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            localStorage.removeItem('jwt_token');
            localStorage.removeItem('authToken');
          } catch (_) {}

          var path = window.location.pathname || '';
          var isAuthPage =
            /login\.html$|register\.html$|forgot-password\.html$|reset-password\.html$|admin-login\.html$/i.test(
              path
            );
          if (!isAuthPage) {
            if (path.indexOf('/user/') !== -1 || path.indexOf('/admin/') !== -1) {
              window.location.href = '../login.html';
            } else {
              window.location.href = './login.html';
            }
          }
        }
        return Promise.reject(err);
      }
    );

    window.api = client;
    return client;
  }

  /**
   * Wait until window.api is ready (max ms).
   */
  window.waitForApi = function (ms) {
    var timeout = typeof ms === 'number' ? ms : 12000;
    if (window.api) {
      return Promise.resolve(window.api);
    }
    return new Promise(function (resolve) {
      var done = false;
      function finish(val) {
        if (done) return;
        done = true;
        resolve(val || window.api || null);
      }
      window.addEventListener(
        'api-ready',
        function () {
          finish(window.api);
        },
        { once: true }
      );
      setTimeout(function () {
        finish(window.api);
      }, timeout);
    });
  };

  ensureAxios(function () {
    buildClient();
    window.dispatchEvent(new Event('api-ready'));
  });
})();

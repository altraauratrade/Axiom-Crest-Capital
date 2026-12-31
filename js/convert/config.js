/**
 * Axiom Crest Capital — API client for TWO-REPO Render deploy
 * Frontend = Static Site | Backend = Web Service
 *
 * 1) Set PRODUCTION_API_BASE to your backend Web Service URL (no trailing slash).
 * 2) Redeploy the STATIC frontend after changing this file.
 * 3) On the backend service set FRONTEND_URL to your static site URL.
 */
(function () {
  'use strict';

  // ========== SET YOUR RENDER BACKEND URL HERE ==========
  // Example: 'https://axiom-crest-api.onrender.com'
  // Copy it from Render → Backend service → URL
  var PRODUCTION_API_BASE = 'https://axiom-rest-capital-backend.onrender.com';
  // =====================================================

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

    try {
      var stored = localStorage.getItem('AXIOM_API_BASE_URL');
      if (stored && stored.trim()) return stripSlash(stored);
    } catch (_) {}

    var host = '';
    try {
      host = String(window.location.hostname || '');
    } catch (_) {}

    if (host === 'localhost' || host === '127.0.0.1' || host === '0.0.0.0') {
      return 'http://127.0.0.1:3000';
    }

    var prod = stripSlash(PRODUCTION_API_BASE);
    if (!prod || /REPLACE-WITH-YOUR-BACKEND/i.test(prod)) {
      console.error(
        '[Axiom] PRODUCTION_API_BASE is not set in config.js. ' +
          'Set it to your Render backend Web Service URL, then redeploy the frontend.'
      );
      return '';
    }
    return prod;
  }

  var API_BASE_URL = resolveApiBaseUrl();
  window.API_BASE_URL = API_BASE_URL;
  try {
    console.info('[Axiom] API_BASE_URL =', API_BASE_URL || '(MISSING — set PRODUCTION_API_BASE in config.js)');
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
    if (!API_BASE_URL) {
      console.error('[Axiom] No API_BASE_URL — login will fail until config.js is set');
      window.api = null;
      window.dispatchEvent(new Event('api-ready'));
      return null;
    }

    var client = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      timeout: 45000,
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
        // FormData must use multipart boundary set by the browser — never application/json
        var isFD =
          (typeof FormData !== 'undefined' && config.data instanceof FormData) ||
          (config.data && config.data.constructor && config.data.constructor.name === 'FormData');
        if (isFD) {
          if (config.headers) {
            if (typeof config.headers.delete === 'function') {
              config.headers.delete('Content-Type');
              config.headers.delete('content-type');
            } else {
              delete config.headers['Content-Type'];
              delete config.headers['content-type'];
              if (config.headers.common) {
                delete config.headers.common['Content-Type'];
                delete config.headers.common['content-type'];
              }
              if (config.headers.post) {
                delete config.headers.post['Content-Type'];
                delete config.headers.post['content-type'];
              }
            }
          }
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

  window.waitForApi = function (ms) {
    var timeout = typeof ms === 'number' ? ms : 15000;
    if (window.api) return Promise.resolve(window.api);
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

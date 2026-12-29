/**
 * Axiom Crest Capital — API client configuration
 * Step 1 foundation. Used by every user/admin page.
 *
 * Change API_BASE_URL to your deployed backend when going live.
 * Local backend default: http://127.0.0.1:3000
 */
(function () {
  'use strict';

  // ---- API base URL -------------------------------------------------------
  // Production (Venius/Legend backend already deployed):
  // const API_BASE_URL = 'https://legend-capital-markets-backend.onrender.com';

  // Local development (run: cd backend && npm install && npm start)
  // const API_BASE_URL = 'http://127.0.0.1:3000';
    const API_BASE_URL = 'https://axiom-crest-capital.onrender.com';

  window.API_BASE_URL = API_BASE_URL;

  // ---- Ensure axios exists (CDN fallback) ---------------------------------
  function ensureAxios(callback) {
    if (typeof axios !== 'undefined') {
      callback();
      return;
    }
    var s = document.createElement('script');
    s.src = 'https://cdn.jsdelivr.net/npm/axios/dist/axios.min.js';
    s.onload = callback;
    s.onerror = function () {
      console.error('Failed to load axios from CDN');
    };
    document.head.appendChild(s);
  }

  function buildClient() {
    var client = axios.create({
      baseURL: API_BASE_URL,
      withCredentials: true,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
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
          var isAuthPage = /login\.html$|register\.html$|forgot-password\.html$|reset-password\.html$|admin-login\.html$/i.test(path);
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

  ensureAxios(function () {
    buildClient();
    window.dispatchEvent(new Event('api-ready'));
  });
})();

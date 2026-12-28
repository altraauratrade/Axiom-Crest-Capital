/**
 * Axiom Crest Capital — Auth helpers
 * Step 1 foundation. Guards /user/ and /admin/ pages, logout, session helpers.
 */
(function () {
  'use strict';

  function getClient() {
    return (typeof api !== 'undefined' && api) || window.api || null;
  }

  async function waitForApi(maxMs) {
    maxMs = maxMs || 5000;
    if (getClient()) return getClient();
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve(getClient());
      }
      window.addEventListener('api-ready', finish, { once: true });
      setTimeout(finish, maxMs);
    });
  }

  async function isLoggedIn() {
    try {
      var client = getClient() || (await waitForApi());
      if (!client) return false;
      var res = await client.get('/auth/me');
      localStorage.setItem('user', JSON.stringify(res.data));
      return true;
    } catch (_) {
      clearClientSession();
      return false;
    }
  }

  function getCurrentUser() {
    try {
      return JSON.parse(localStorage.getItem('user'));
    } catch (_) {
      return null;
    }
  }

  function getToken() {
    return (
      localStorage.getItem('token') ||
      localStorage.getItem('jwt_token') ||
      localStorage.getItem('authToken') ||
      null
    );
  }

  function clearClientSession() {
    try {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('jwt_token');
      localStorage.removeItem('authToken');
      sessionStorage.removeItem('dg_just_logged_in');
    } catch (_) {}
  }

  function pageLoginPath() {
    var path = window.location.pathname || '';
    if (path.indexOf('/user/') !== -1 || path.indexOf('/admin/') !== -1) {
      return '../login.html';
    }
    return './login.html';
  }

  function pageDashboardPath() {
    var path = window.location.pathname || '';
    if (path.indexOf('/user/') !== -1 || path.indexOf('/admin/') !== -1) {
      return './dashboard.html';
    }
    return './user/dashboard.html';
  }

  function goToLoginAfterLogout() {
    var dest = pageLoginPath();
    try {
      window.location.replace(dest);
    } catch (_) {
      window.location.href = dest;
    }
  }

  async function logout() {
    clearClientSession();

    try {
      var client = getClient() || (await waitForApi(1500));
      if (client) {
        try {
          await client.post('/auth/logout');
        } catch (_) {
          try {
            await client.get('/auth/logout');
          } catch (__) {}
        }
      } else {
        var base = '';
        try {
          base = String(window.API_BASE_URL || '').replace(/\/$/, '');
        } catch (__) {}
        var url = (base || '') + '/auth/logout';
        try {
          if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
            navigator.sendBeacon(url);
          }
        } catch (__) {}
        try {
          fetch(url, { method: 'POST', credentials: 'include', keepalive: true }).catch(function () {});
        } catch (__) {}
      }
    } catch (_) {}

    goToLoginAfterLogout();
  }

  async function requireAuthPage() {
    var ok = await isLoggedIn();
    if (!ok) {
      window.location.href = pageLoginPath();
      return false;
    }
    return true;
  }

  async function requireAdmin() {
    try {
      var client = getClient() || (await waitForApi());
      if (!client) {
        clearClientSession();
        window.location.href = pageLoginPath();
        return false;
      }
      var res = await client.get('/auth/me');
      localStorage.setItem('user', JSON.stringify(res.data));
      var data = res.data || {};
      var role = String(data.role || '').toUpperCase();
      var isAdminFlag = !!data.isAdmin;
      if (!data || (role !== 'ADMIN' && !isAdminFlag)) {
        window.location.href = pageDashboardPath();
        return false;
      }
      return true;
    } catch (_) {
      clearClientSession();
      window.location.href = pageLoginPath();
      return false;
    }
  }

  async function protectCurrentFrontendPage() {
    var path = window.location.pathname || '';
    if (path.indexOf('/admin/') !== -1) {
      return requireAdmin();
    }
    if (path.indexOf('/user/') !== -1) {
      return requireAuthPage();
    }
    return true;
  }

  function bindLogoutControls() {
    if (window.__axiom_logout_bound) return;
    window.__axiom_logout_bound = true;

    function isLogoutTarget(el) {
      if (!el || !el.closest) return null;
      var hit =
        el.closest('form[data-auth-logout], form[action*="/logout"], form[action="logout"]') ||
        el.closest('[data-auth-logout]') ||
        el.closest('a[href*="/logout"]') ||
        el.closest('button.sb-logout, .sb-logout, [data-logout], #logout-btn, #admin-sidebar-logout-form, a.sb-logout');
      if (hit) return hit;

      var node = el.closest('a, button, [role="button"], .sb-cell, div.cursor-pointer');
      if (!node) return null;
      var text = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (
        text === 'logout' ||
        text === 'log out' ||
        text === 'sign out' ||
        text === 'signout'
      ) {
        return node;
      }
      return null;
    }

    document.addEventListener(
      'submit',
      function (event) {
        var form =
          event.target && event.target.closest
            ? event.target.closest('form[data-auth-logout], form[action*="/logout"], form[action="logout"]')
            : null;
        if (!form) return;
        event.preventDefault();
        event.stopPropagation();
        logout();
      },
      true
    );

    document.addEventListener(
      'click',
      function (event) {
        var control = isLogoutTarget(event.target);
        if (!control) return;
        event.preventDefault();
        event.stopPropagation();
        logout();
      },
      true
    );
  }

  function onReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }

  onReady(function () {
    bindLogoutControls();
    try {
      var path = window.location.pathname || '';
      if (path.indexOf('/user/') !== -1 || path.indexOf('/admin/') !== -1) {
        protectCurrentFrontendPage();
      }
    } catch (_) {}
  });

  window.isLoggedIn = isLoggedIn;
  window.getCurrentUser = getCurrentUser;
  window.getToken = getToken;
  window.logout = logout;
  window.clearClientSession = clearClientSession;
  window.requireAuthPage = requireAuthPage;
  window.requireAdmin = requireAdmin;
  window.protectCurrentFrontendPage = protectCurrentFrontendPage;
  window.bindLogoutControls = bindLogoutControls;
  window.pageLoginPath = pageLoginPath;
  window.pageDashboardPath = pageDashboardPath;
  window.waitForApi = waitForApi;
})();

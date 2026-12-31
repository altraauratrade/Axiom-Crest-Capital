/**
 * Axiom Crest Capital — Profile / Account Settings
 * GET  /user/dashboard
 * GET  /user/dashboard/feature/profile
 * PUT  /user/dashboard/updateacct
 * PUT  /user/dashboard/updatepass
 */
(function () {
  'use strict';

  function money(v) {
    var n = Number(v) || 0;
    try {
      return '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return '$' + n.toFixed(2);
    }
  }
  function esc(v) {
    return String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function toast(type, text) {
    if (window.Swal) {
      Swal.fire({
        icon: type === 'success' ? 'success' : 'error',
        title: type === 'success' ? 'Success' : 'Error',
        text: String(text || ''),
        timer: type === 'success' ? 2000 : undefined,
        showConfirmButton: type !== 'success'
      });
      return;
    }
    alert(text);
  }
  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(12000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 12000);
    });
  }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function setMsg(t, ok) {
    var el = document.getElementById('axiom-profile-msg');
    if (!el) return;
    el.textContent = t || '';
    el.className = 'mt-3 text-sm ' + (ok ? 'text-green-500' : 'text-red-500');
  }
  function applyShellUser(user) {
    if (!user) return;
    var bal = user.account_bal != null ? user.account_bal : user.balance;
    var balStr = money(bal);
    setText('axiom-nav-balance', balStr);
    setText('axiom-side-balance', balStr);
    setText('axiom-mobile-balance', balStr);
    var name = String(user.name || user.username || 'Trader').trim();
    var initial = (name.charAt(0) || 'T').toUpperCase();
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
      el.textContent = name;
    });
    setText('axiom-side-name', name);
    setText('axiom-dropdown-name', name);
    setText('axiom-nav-avatar', initial);
    setText('axiom-side-avatar', initial);
  }
  function updateNotifBadge(count) {
    var n = Number(count) || 0;
    var badge = document.getElementById('axiom-notif-badge');
    if (!badge) return;
    if (n > 0) {
      badge.style.display = '';
      badge.textContent = String(n > 99 ? '99+' : n);
    } else {
      badge.style.display = 'none';
    }
  }
  function renderNotifications(list) {
    var container = document.getElementById('axiom-notif-list');
    if (!container) return;
    container.innerHTML = '';
    if (!list || !list.length) {
      container.innerHTML = '<div class="px-4 py-6 text-center text-sm text-gray-500">No notifications yet</div>';
      return;
    }
    list.forEach(function (n) {
      var a = document.createElement('div');
      a.className = 'px-4 py-3 border-b border-gray-100 dark:border-gray-700 text-sm';
      a.innerHTML =
        '<div class="font-medium text-gray-900 dark:text-white">' +
        esc(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500">' +
        esc(n.message || n.body || '') +
        '</div>';
      container.appendChild(a);
    });
  }
  async function loadShell(client) {
    try {
      var res = await client.get('/user/dashboard');
      var body = res.data || {};
      applyShellUser(body.user || {});
      try {
        localStorage.setItem('user', JSON.stringify(body.user || {}));
      } catch (_) {}
      updateNotifBadge(body.unreadCount || 0);
      if (body.user) fill(body.user);
    } catch (_) {}
    try {
      var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var nbody = nres.data || {};
      updateNotifBadge(nbody.unreadCount != null ? nbody.unreadCount : 0);
      renderNotifications(nbody.notifications || []);
    } catch (_) {}
  }

  function fill(user) {
    if (!user) return;
    var map = {
      'pf-name': user.name,
      'pf-username': user.username,
      'pf-email': user.email,
      'pf-phone': user.phone,
      'pf-country': user.country,
      'pf-currency': user.currency_code || user.currency,
      'pf-address': user.address
    };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = map[id] != null ? map[id] : '';
    });
    [['name', user.name], ['username', user.username], ['email', user.email], ['phone', user.phone], ['country', user.country]].forEach(function (pair) {
      document.querySelectorAll('[name="' + pair[0] + '"]').forEach(function (el) {
        if (pair[1] != null && pair[1] !== '') el.value = pair[1];
      });
    });
    var img = document.getElementById('axiom-profile-avatar-img');
    if (img && user.name) {
      var n = encodeURIComponent(String(user.name).charAt(0) || 'T');
      img.src = 'https://ui-avatars.com/api/?name=' + n + '&color=7F9CF5&background=EBF4FF';
      img.alt = String(user.name);
    }
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
      if (user.name) el.textContent = user.name;
    });
  }

  function fieldVal(id, name) {
    var el = document.getElementById(id) || document.querySelector('[name="' + name + '"]');
    return el ? String(el.value || '').trim() : '';
  }

  async function saveProfile(e) {
    e.preventDefault();
    var btn = e.target.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Saving…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.put('/user/dashboard/updateacct', {
        name: fieldVal('pf-name', 'name'),
        username: fieldVal('pf-username', 'username'),
        phone: fieldVal('pf-phone', 'phone'),
        country: fieldVal('pf-country', 'country'),
        currency_code: fieldVal('pf-currency', 'currency_code'),
        address: fieldVal('pf-address', 'address')
      });
      var body = res.data || {};
      if (body.success === false) {
        setMsg(body.message || 'Update failed', false);
        return toast('error', body.message || 'Update failed');
      }
      if (body.user) {
        applyShellUser(body.user);
        fill(body.user);
        try {
          localStorage.setItem('user', JSON.stringify(body.user));
        } catch (_) {}
      }
      setMsg(body.message || 'Profile updated', true);
      toast('success', body.message || 'Profile updated');
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      setMsg(d.message || err.message || 'Failed', false);
      toast('error', d.message || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Save Changes';
      }
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    var current = fieldVal('pw-current', 'current_password');
    var next = fieldVal('pw-new', 'password');
    var confirm = fieldVal('pw-confirm', 'password_confirmation');
    if (!current || !next) return toast('error', 'Enter current and new password');
    if (next !== confirm) return toast('error', 'New password and confirmation do not match');
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.put('/user/dashboard/updatepass', {
        current_password: current,
        new_password: next,
        confirm_password: confirm,
        password: next,
        password_confirmation: confirm
      });
      var body = res.data || {};
      if (body.success === false) {
        setMsg(body.message || 'Password change failed', false);
        return toast('error', body.message || 'Failed');
      }
      setMsg(body.message || 'Password changed', true);
      toast('success', body.message || 'Password changed');
      var pf = document.getElementById('axiom-password-form');
      if (pf && pf.reset) pf.reset();
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      setMsg(d.message || err.message || 'Failed', false);
      toast('error', d.message || err.message || 'Failed');
    }
  }

  async function init() {
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    var client = await getClient();
    if (client) {
      await loadShell(client);
      try {
        var res = await client.get('/user/dashboard/feature/profile');
        if (res.data && res.data.user) {
          fill(res.data.user);
          applyShellUser(res.data.user);
        }
      } catch (_) {
        try {
          var res2 = await client.get('/user/dashboard/feature/account-settings');
          if (res2.data && res2.data.user) fill(res2.data.user);
        } catch (_2) {}
      }
    }

    var pf =
      document.getElementById('axiom-profile-form') ||
      document.querySelector('form[data-axiom="profile"]') ||
      (document.getElementById('pf-name') && document.getElementById('pf-name').form);
    if (pf) pf.addEventListener('submit', saveProfile);

    var pw =
      document.getElementById('axiom-password-form') ||
      document.querySelector('form[data-axiom="password"]') ||
      (document.getElementById('pw-current') && document.getElementById('pw-current').form);
    if (pw) pw.addEventListener('submit', changePassword);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

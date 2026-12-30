/**
 * Axiom Crest Capital — Live Markets (trade.html) shell
 * Fills navbar/sidebar name + balance and notification bell.
 * Asset list + place-trade remain in the page Alpine component
 * (GET feature/assets, POST feature/trades).
 */
(function () {
  'use strict';

  function money(value, code) {
    var n = Number(value);
    if (!Number.isFinite(n)) n = 0;
    var symbol = '$';
    var c = String(code || 'USD').toUpperCase();
    if (c === 'EUR') symbol = '€';
    else if (c === 'GBP') symbol = '£';
    else if (c === 'NGN') symbol = '₦';
    else if (c && c !== 'USD' && c !== '$') symbol = c + ' ';
    try {
      return symbol + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return symbol + n.toFixed(2);
    }
  }

  function escapeHtml(v) {
    return String(v || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function setAllBalances(bal) {
    setText('axiom-nav-balance', bal);
    setText('axiom-side-balance', bal);
    setText('axiom-mobile-balance', bal);
  }

  function applyShellUser(user) {
    if (!user) return;
    var code = user.currency_code || 'USD';
    var balNum = user.account_bal != null ? user.account_bal : user.balance;
    setAllBalances(money(balNum, code));

    var name = String(user.name || user.username || 'Trader').trim();
    var initial = (name.charAt(0) || 'T').toUpperCase();
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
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
      badge.textContent = '0';
    }
    document.querySelectorAll('h3').forEach(function (h) {
      if (!/Notifications/i.test(h.textContent || '')) return;
      var span = h.querySelector('span');
      if (span && /rounded-full/.test(span.className || '')) {
        if (n > 0) {
          span.style.display = '';
          span.textContent = String(n);
        } else {
          span.style.display = 'none';
        }
      }
    });
  }

  function formatNotifTime(iso) {
    try {
      var d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString();
    } catch (_) {
      return '';
    }
  }

  function renderNotifications(list) {
    var container = document.getElementById('axiom-notif-list');
    if (!container) {
      document.querySelectorAll('[x-show="notificationOpen"]').forEach(function (panel) {
        var scroll = panel.querySelector('.overflow-y-auto, [class*="max-h-"]');
        if (scroll) container = scroll;
      });
    }
    if (!container) return;
    container.innerHTML = '';
    if (!list || !list.length) {
      var empty = document.createElement('div');
      empty.className = 'px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400';
      empty.textContent = 'No notifications yet';
      container.appendChild(empty);
      return;
    }
    list.forEach(function (n) {
      var a = document.createElement('a');
      var href = n.action_url || n.url || '#';
      if (/apexassetshereroi|legend-capital/i.test(href)) href = '#';
      a.href = href;
      a.className =
        'block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700/50 transition-colors ' +
        (n.read || n.read_at ? 'opacity-70' : '');
      a.innerHTML =
        '<div class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div>' +
        '<div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">' +
        escapeHtml(n.message || n.body || '') +
        '</div>' +
        '<div class="text-[11px] text-gray-400 mt-1">' +
        escapeHtml(formatNotifTime(n.createdAt || n.time || n.created_at)) +
        '</div>';
      a.addEventListener('click', async function (ev) {
        if (!n.read && !n.read_at && (n._id || n.id)) {
          try {
            var client = await getClient();
            if (client) {
              var res = await client.post(
                '/user/dashboard/notifications/' + encodeURIComponent(n._id || n.id) + '/read'
              );
              if (res.data && res.data.unreadCount != null) updateNotifBadge(res.data.unreadCount);
            }
          } catch (_) {}
        }
        if (!href || href === '#') ev.preventDefault();
      });
      container.appendChild(a);
    });
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  async function loadShell() {
    var client = await getClient();
    if (!client) {
      try {
        var cached = JSON.parse(localStorage.getItem('user') || 'null');
        if (cached) applyShellUser(cached);
      } catch (_) {}
      return;
    }

    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    try {
      var res = await client.get('/user/dashboard');
      var body = res.data || {};
      var user = body.user || {};
      try {
        localStorage.setItem('user', JSON.stringify(user));
      } catch (_) {}
      applyShellUser(user);
      updateNotifBadge(body.unreadCount || 0);
    } catch (err) {
      console.warn('trade shell load', err);
      try {
        var c2 = JSON.parse(localStorage.getItem('user') || 'null');
        if (c2) applyShellUser(c2);
      } catch (_) {}
    }

    try {
      var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var nbody = nres.data || {};
      updateNotifBadge(nbody.unreadCount != null ? nbody.unreadCount : 0);
      renderNotifications(nbody.notifications || nbody.data || []);
    } catch (_) {
      updateNotifBadge(0);
      renderNotifications([]);
    }
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  onReady(loadShell);
  window.refreshTradeShell = loadShell;
})();

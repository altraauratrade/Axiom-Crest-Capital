/**
 * Axiom Crest Capital — Trading History / Performance History
 * GET /user/dashboard/feature/trades
 * Computes wins / losses / active from trade results
 */
(function () {
  'use strict';

  var allTrades = [];
  var filter = 'all';

  function money(value) {
    var n = Number(value);
    if (!Number.isFinite(n)) n = 0;
    try {
      return '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return '$' + n.toFixed(2);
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

  function formatDate(iso) {
    try {
      var d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '—';
      return d.toLocaleString();
    } catch (_) {
      return '—';
    }
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  function isWin(t) {
    var r = String(t.result || '').toLowerCase();
    var pnl = Number(t.profit_loss || 0);
    if (r === 'win' || r === 'won' || r === 'profit') return true;
    if (r === 'loss' || r === 'lost') return false;
    return pnl > 0;
  }

  function isLoss(t) {
    var r = String(t.result || '').toLowerCase();
    var pnl = Number(t.profit_loss || 0);
    if (r === 'loss' || r === 'lost') return true;
    if (r === 'win' || r === 'won' || r === 'profit') return false;
    return String(t.status || '').toLowerCase() === 'closed' && pnl < 0;
  }

  function computeStats(list) {
    var total = list.length;
    var wins = 0;
    var losses = 0;
    var active = 0;
    list.forEach(function (t) {
      var st = String(t.status || '').toLowerCase();
      if (st === 'open') active += 1;
      else if (isWin(t)) wins += 1;
      else if (isLoss(t)) losses += 1;
    });
    return { total: total, wins: wins, losses: losses, active: active };
  }

  function setStats(stats) {
    var el;
    el = document.getElementById('axiom-th-total');
    if (el) el.textContent = String(stats.total);
    el = document.getElementById('axiom-th-wins');
    if (el) el.textContent = String(stats.wins);
    el = document.getElementById('axiom-th-losses');
    if (el) el.textContent = String(stats.losses);
    el = document.getElementById('axiom-th-active');
    if (el) el.textContent = String(stats.active);
  }

  function filtered() {
    var f = String(filter || 'all').toLowerCase();
    if (f === 'all') return allTrades;
    if (f === 'buy') {
      return allTrades.filter(function (t) {
        return String(t.action || '').toUpperCase() === 'BUY';
      });
    }
    if (f === 'sell') {
      return allTrades.filter(function (t) {
        return String(t.action || '').toUpperCase() === 'SELL';
      });
    }
    return allTrades;
  }

  function renderList() {
    var list = filtered();
    var root = document.getElementById('axiom-th-list');
    var empty = document.getElementById('axiom-th-empty');
    if (!root) return;

    if (!list.length) {
      root.innerHTML = '';
      if (empty) empty.classList.remove('hidden');
      return;
    }
    if (empty) empty.classList.add('hidden');

    root.innerHTML = list
      .map(function (t) {
        var pnl = Number(t.profit_loss || 0);
        var st = String(t.status || 'open').toLowerCase();
        var action = String(t.action || 'BUY').toUpperCase();
        var name = t.asset_name || (t.trading_asset_id && t.trading_asset_id.symbol) || 'Trade';
        var pnlCls = pnl > 0 ? 'text-green-500' : pnl < 0 ? 'text-red-500' : 'text-gray-400';
        var stCls =
          st === 'open'
            ? 'bg-blue-500/15 text-blue-300'
            : st === 'closed'
              ? 'bg-gray-500/15 text-gray-300'
              : 'bg-yellow-500/15 text-yellow-300';
        return (
          '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">' +
          '<div>' +
          '<div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(name) +
          '</div>' +
          '<div class="text-xs text-gray-500 dark:text-gray-400 mt-1">' +
          escapeHtml(action) +
          ' · ' +
          escapeHtml(formatDate(t.opened || t.createdAt)) +
          ' · Entry ' +
          escapeHtml(money(t.entry_price)) +
          '</div>' +
          '</div>' +
          '<div class="flex items-center gap-3">' +
          '<span class="text-sm font-semibold ' +
          pnlCls +
          '">' +
          escapeHtml(money(pnl)) +
          '</span>' +
          '<span class="text-xs px-2 py-1 rounded-full ' +
          stCls +
          '">' +
          escapeHtml(st) +
          '</span>' +
          '<span class="text-sm text-gray-700 dark:text-gray-300">' +
          escapeHtml(money(t.amount)) +
          '</span>' +
          '</div></div>'
        );
      })
      .join('');
  }

  function bindFilters() {
    document.querySelectorAll('button').forEach(function (btn) {
      var click = btn.getAttribute('@click') || '';
      if (click.indexOf('tradeFilter') === -1 && click.indexOf("$store.tradeFilter") === -1) return;
      btn.addEventListener('click', function () {
        var t = (btn.textContent || '').trim().toLowerCase();
        if (t === 'all') filter = 'all';
        else if (t === 'buy') filter = 'buy';
        else if (t === 'sell') filter = 'sell';
        renderList();
      });
    });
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

  async function loadShell(client) {
    try {
      var res = await client.get('/user/dashboard');
      var body = res.data || {};
      var user = body.user || {};
      try {
        localStorage.setItem('user', JSON.stringify(user));
      } catch (_) {}
      applyShellUser(user);
      updateNotifBadge(body.unreadCount || 0);
      return user;
    } catch (err) {
      console.warn('tradinghistory shell load', err);
      try {
        var cached = JSON.parse(localStorage.getItem('user') || 'null');
        if (cached) applyShellUser(cached);
        return cached;
      } catch (_) {
        return null;
      }
    } finally {
      try {
        var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
        var nbody = nres.data || {};
        updateNotifBadge(nbody.unreadCount != null ? nbody.unreadCount : 0);
        renderNotifications(nbody.notifications || nbody.data || []);
      } catch (_) {
        try {
          updateNotifBadge(0);
          renderNotifications([]);
        } catch (__) {}
      }
    }
  }

  async function init() {
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    bindFilters();

    var client = await getClient();
    if (!client) return;

    await loadShell(client);

    try {
      var res = await client.get('/user/dashboard/feature/trades');
      var body = res.data || {};
      allTrades = Array.isArray(body.trades) ? body.trades : [];
      setStats(computeStats(allTrades));
      renderList();
    } catch (err) {
      console.error(err);
      var root = document.getElementById('axiom-th-list');
      if (root) {
        root.innerHTML =
          '<div class="text-center py-8 text-red-400">Could not load trading history.</div>';
      }
    }
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  onReady(init);
  window.refreshTradingHistory = init;
})();

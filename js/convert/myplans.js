/**
 * Axiom Crest Capital — My Portfolio / My Investment Plans (myPlans.html)
 * GET /user/dashboard/feature/myplans
 * POST /user/dashboard/feature/investments/:id/cancel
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

  function statusPill(active) {
    var s = String(active || '').toLowerCase();
    var label = s === 'yes' ? 'Active' : s === 'expired' ? 'Expired' : s === 'cancelled' || s === 'canceled' ? 'Cancelled' : s || 'Unknown';
    var cls =
      s === 'yes'
        ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
        : s === 'expired'
          ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
          : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300';
    return (
      '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ' +
      cls +
      '">' +
      escapeHtml(label) +
      '</span>'
    );
  }

  function renderSummary(data, currency) {
    var el = document.getElementById('axiom-myplans-summary');
    if (!el) return;
    var totalInvested = Number(data.totalInvested || 0);
    var totalProfit = Number(data.totalProfit || 0);
    var activeCount = Number(data.activeCount || data.activePlans || 0);
    el.innerHTML =
      cardStat('Active Plans', String(activeCount)) +
      cardStat('Total Invested', money(totalInvested, currency)) +
      cardStat('Profit Earned', money(totalProfit, currency));
  }

  function cardStat(label, value) {
    return (
      '<div class="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm p-4">' +
      '<div class="text-xs uppercase tracking-wide text-gray-500 dark:text-gray-400">' +
      escapeHtml(label) +
      '</div>' +
      '<div class="mt-1 text-xl font-bold text-gray-900 dark:text-white">' +
      escapeHtml(value) +
      '</div></div>'
    );
  }

  function renderInvestments(list, currency) {
    var grid = document.getElementById('axiom-myplans-grid');
    if (!grid) return;
    if (!list || !list.length) {
      grid.innerHTML =
        '<div class="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700">' +
        '<div class="text-center py-16 px-4">' +
        '<h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2">No Investment Plans Found</h3>' +
        '<p class="text-gray-600 dark:text-gray-400 max-w-md mx-auto mb-8">You don\'t have any investment plans at the moment.</p>' +
        '<a href="./buy-plan.html" class="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-600 hover:from-blue-700 hover:to-blue-700 text-white rounded-xl font-medium shadow-lg">New Investment</a>' +
        '</div></div>';
      return;
    }

    grid.innerHTML = list
      .map(function (row) {
        var plan = row.plan || row.dplan || row.planDetails || {};
        var name = plan.name || 'Investment Plan';
        var amount = Number(row.amount || 0);
        var profit = Number(row.profit_earned || 0);
        var id = String(row._id || row.id);
        var canCancel = String(row.active || '').toLowerCase() === 'yes';
        return (
          '<div class="bg-white dark:bg-gray-800 rounded-2xl shadow-lg border border-gray-200 dark:border-gray-700 p-5 sm:p-6" data-inv-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">' +
          '<div>' +
          '<div class="flex items-center gap-2 mb-1">' +
          '<h3 class="text-lg font-bold text-gray-900 dark:text-white">' +
          escapeHtml(name) +
          '</h3>' +
          statusPill(row.active) +
          '</div>' +
          '<p class="text-sm text-gray-500 dark:text-gray-400">Activated: ' +
          escapeHtml(formatDate(row.activated_at || row.createdAt)) +
          ' · Expires: ' +
          escapeHtml(formatDate(row.expire_date)) +
          '</p>' +
          '</div>' +
          (canCancel
            ? '<button type="button" class="axiom-cancel-inv inline-flex items-center px-3 py-2 rounded-lg text-sm font-medium border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300 dark:hover:bg-red-900/20">Cancel</button>'
            : '') +
          '</div>' +
          '<div class="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">' +
          '<div><div class="text-gray-500 dark:text-gray-400">Invested</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(money(amount, currency)) +
          '</div></div>' +
          '<div><div class="text-gray-500 dark:text-gray-400">Profit</div><div class="font-semibold text-green-600 dark:text-green-400">' +
          escapeHtml(money(profit, currency)) +
          '</div></div>' +
          '<div><div class="text-gray-500 dark:text-gray-400">Duration</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(row.inv_duration || plan.expiration || '—') +
          '</div></div>' +
          '<div><div class="text-gray-500 dark:text-gray-400">Payments</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(String(row.payments_received != null ? row.payments_received : 0)) +
          '</div></div>' +
          '</div>' +
          '</div>'
        );
      })
      .join('');

    grid.querySelectorAll('.axiom-cancel-inv').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-inv-id]');
        if (!card) return;
        cancelInvestment(card.getAttribute('data-inv-id'), btn);
      });
    });
  }

  async function cancelInvestment(id, btn) {
    if (!id) return;
    if (!window.confirm('Cancel this active investment? Remaining value will be settled per plan rules.')) return;
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Cancelling…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/feature/investments/' + encodeURIComponent(id) + '/cancel');
      var body = res.data || {};
      if (body.success === false) {
        alert(body.message || 'Cancel failed');
        return;
      }
      await init();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      alert(data.message || data.error || err.message || 'Cancel failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Cancel';
      }
    }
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
    var bal = money(balNum, code);
    setAllBalances(bal);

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
      console.warn('myplans shell load', err);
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

    var currency = 'USD';
    var client = await getClient();
    if (!client) return;

    var user = await loadShell(client);
    if (user && user.currency_code) currency = user.currency_code;

    try {
      var res = await client.get('/user/dashboard/feature/myplans');
      var body = res.data || {};
      renderSummary(body, currency);
      renderInvestments(body.investments || [], currency);
    } catch (err) {
      console.error(err);
      var grid = document.getElementById('axiom-myplans-grid');
      if (grid) {
        grid.innerHTML =
          '<div class="text-center py-12 text-red-500">Could not load your investments.</div>';
      }
    }
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  onReady(init);
  window.refreshMyPlans = init;
})();

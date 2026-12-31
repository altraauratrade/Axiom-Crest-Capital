/**
 * Axiom Crest Capital — Credit History (viewloan)
 * GET  /user/dashboard/feature/my-loans
 * Shell: GET /user/dashboard + /user/dashboard/notifications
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
      a.className =
        'block px-4 py-3 border-b border-gray-100 dark:border-gray-700/50 text-sm ' +
        (n.read || n.read_at ? 'opacity-70' : '');
      a.innerHTML =
        '<div class="font-medium text-gray-900 dark:text-white">' +
        esc(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500 mt-0.5">' +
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
    } catch (e) {
      try {
        var cached = JSON.parse(localStorage.getItem('user') || 'null');
        if (cached) applyShellUser(cached);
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

  function statusClass(status) {
    var s = String(status || '').toLowerCase();
    if (s === 'pending') return 'text-amber-500';
    if (s === 'active' || s === 'repaying' || s === 'completed') return 'text-emerald-500';
    if (s === 'rejected' || s === 'defaulted' || s === 'cancelled') return 'text-red-500';
    return 'text-gray-500';
  }

  function render(loans, stats) {
    var list = document.getElementById('axiom-loans-list');
    var empty = document.getElementById('axiom-loans-empty');
    if (!list) return;
    if (!loans || !loans.length) {
      list.innerHTML = '';
      if (empty) {
        empty.classList.remove('hidden');
        empty.style.display = '';
      }
      return;
    }
    if (empty) {
      empty.classList.add('hidden');
      empty.style.display = 'none';
    }
    list.innerHTML = loans
      .map(function (l) {
        var plan = l.plan_id || l.plan || {};
        if (typeof plan === 'string') plan = { name: plan };
        var title =
          l.facility ||
          (plan && plan.name) ||
          l.plan_name ||
          'Loan application';
        var purpose = String(l.purpose || '').replace(/^\[[^\]]+\]\s*/, '');
        return (
          '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5">' +
          '<div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">' +
          '<div class="min-w-0">' +
          '<div class="font-bold text-gray-900 dark:text-white truncate">' +
          esc(title) +
          '</div>' +
          '<div class="text-sm ' +
          statusClass(l.status) +
          '">Status: ' +
          esc(l.status || 'pending') +
          (l.duration_months ? ' · ' + esc(String(l.duration_months)) + ' months' : '') +
          '</div>' +
          (purpose
            ? '<div class="text-xs text-gray-500 mt-1 line-clamp-2">' + esc(purpose) + '</div>'
            : '') +
          '</div>' +
          '<div class="text-right shrink-0">' +
          '<div class="font-semibold text-gray-900 dark:text-white">' +
          esc(money(l.approved_amount != null && l.approved_amount > 0 ? l.approved_amount : l.amount)) +
          '</div>' +
          '<div class="text-xs text-gray-500">Repaid ' +
          esc(money(l.total_repaid || 0)) +
          '</div></div></div></div>'
        );
      })
      .join('');

    if (stats) {
      setText('axiom-loan-stat-active', String(stats.active != null ? stats.active : '—'));
      setText('axiom-loan-stat-pending', String(stats.pending != null ? stats.pending : '—'));
      setText('axiom-loan-stat-borrowed', money(stats.totalBorrowed || 0));
      setText('axiom-loan-stat-repaid', money(stats.totalRepaid || 0));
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
    if (!client) return;

    await loadShell(client);

    try {
      var res = await client.get('/user/dashboard/feature/my-loans');
      var body = res.data || {};
      render(body.loans || [], body.stats || null);
    } catch (e) {
      var list = document.getElementById('axiom-loans-list');
      if (list) {
        list.innerHTML =
          '<div class="text-red-400 text-center py-8">Could not load credit history.</div>';
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

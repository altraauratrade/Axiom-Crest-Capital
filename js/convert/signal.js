/**
 * Axiom Crest Capital — Premium Signals
 * GET  /user/dashboard/feature/signal-plans
 * POST /user/dashboard/feature/signal-plans/:id/subscribe
 * GET  /user/dashboard/feature/live-signals
 * GET  /user/dashboard/feature/my-signals
 * POST /user/dashboard/feature/my-signals/:id/cancel
 */
(function () {
  'use strict';

  function money(v) {
    var n = Number(v);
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
      .replace(/"/g, '&quot;');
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

  function renderActive(sub) {
    var el = document.getElementById('axiom-signal-active');
    if (!el) return;
    if (!sub) {
      el.innerHTML =
        '<div class="rounded-xl border border-yellow-500/30 bg-yellow-500/10 text-yellow-100 px-4 py-3 text-sm">No active signal subscription. Choose a plan below.</div>';
      return;
    }
    el.innerHTML =
      '<div class="rounded-xl border border-green-500/30 bg-green-500/10 text-green-100 px-4 py-3 text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">' +
      '<div>Active plan until <strong>' +
      escapeHtml(formatDate(sub.ends_at)) +
      '</strong></div>' +
      '<button type="button" id="axiom-cancel-signal" class="px-3 py-1.5 rounded-lg border border-red-400 text-red-200 text-xs">Cancel</button></div>';
    var btn = document.getElementById('axiom-cancel-signal');
    if (btn) {
      btn.addEventListener('click', function () {
        cancelSub(String(sub._id || sub.id));
      });
    }
  }

  function renderPlans(plans, hasActive) {
    var el = document.getElementById('axiom-signal-plans');
    var countEl = document.getElementById('axiom-signal-count');
    if (countEl) countEl.textContent = String((plans || []).length);
    if (!el) return;
    if (!plans || !plans.length) {
      el.innerHTML =
        '<div class="col-span-full text-center py-10 text-gray-500 dark:text-gray-400">No signal plans available. Admin can create them from the admin panel.</div>';
      return;
    }
    el.innerHTML = plans
      .map(function (p) {
        var id = String(p._id || p.id);
        var price = p.price != null ? p.price : p.amount;
        var weeks = p.duration_weeks != null ? p.duration_weeks : (p.duration_days ? Math.ceil(Number(p.duration_days) / 7) : p.duration || 1);
        var features = p.features || p.description || p.benefit || '';
        var name = p.name || p.title || 'Signal Plan';
        return (
          '<div class="group relative bg-white dark:bg-gray-900 rounded-2xl shadow-sm ring-1 ring-gray-200 dark:ring-gray-800 hover:shadow-lg hover:ring-blue-300 dark:hover:ring-blue-700 transition-all duration-300 overflow-hidden" data-plan-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="relative p-6 pb-4">' +
          '<div class="absolute top-4 right-4">' +
          '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gradient-to-r from-blue-500 to-indigo-600 text-white">Premium</span>' +
          '</div>' +
          '<h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2 pr-16">' +
          escapeHtml(name) +
          '</h3>' +
          '<div class="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-1">' +
          escapeHtml(money(price || 0)) +
          '</div>' +
          '<div class="text-sm text-gray-500 dark:text-gray-400 mb-4">' +
          escapeHtml(String(weeks)) +
          ' week(s) access</div>' +
          '<p class="text-sm text-gray-600 dark:text-gray-400 mb-5 whitespace-pre-line line-clamp-6">' +
          escapeHtml(features) +
          '</p>' +
          '<button type="button" class="axiom-signal-sub w-full py-3 rounded-xl font-semibold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 transition-all' +
          (hasActive ? ' opacity-50 cursor-not-allowed' : '') +
          '" ' +
          (hasActive ? 'disabled' : '') +
          '>Subscribe Now</button>' +
          '</div></div>'
        );
      })
      .join('');

    el.querySelectorAll('.axiom-signal-sub').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var card = btn.closest('[data-plan-id]');
        if (!card) return;
        var id = card.getAttribute('data-plan-id');
        subscribe(id, btn);
      });
    });
  }

  function renderLive(signals, locked) {
    var el = document.getElementById('axiom-live-signals');
    if (!el) return;
    if (locked) {
      el.innerHTML =
        '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 text-center text-gray-500">Subscribe to a plan to unlock live signals.</div>';
      return;
    }
    if (!signals || !signals.length) {
      el.innerHTML =
        '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 text-center text-gray-500">No live signals at the moment.</div>';
      return;
    }
    el.innerHTML =
      '<h3 class="text-lg font-bold text-gray-900 dark:text-white mb-3">Live Signals</h3>' +
      '<div class="space-y-3">' +
      signals
        .map(function (s) {
          return (
            '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">' +
            '<div><div class="font-semibold text-gray-900 dark:text-white">' +
            escapeHtml(s.title || s.pair || s.symbol || 'Signal') +
            '</div>' +
            '<div class="text-sm text-gray-500">' +
            escapeHtml(s.side || s.action || '') +
            ' · ' +
            escapeHtml(formatDate(s.createdAt || s.time)) +
            '</div></div>' +
            '<div class="text-sm text-gray-700 dark:text-gray-300">' +
            escapeHtml(s.message || s.note || '') +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
  }

  async function subscribe(id, btn) {
    if (!id) return;
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Subscribing…';
    }
    try {
      var client = await getClient();
      var res = await client.post(
        '/user/dashboard/feature/signal-plans/' + encodeURIComponent(id) + '/subscribe'
      );
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Subscribe failed');
      toast('success', body.message || 'Subscribed');
      await load();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Subscribe';
      }
    }
  }

  async function cancelSub(id) {
    if (!id) return;
    if (!window.confirm('Cancel your signal subscription?')) return;
    try {
      var client = await getClient();
      var res = await client.post(
        '/user/dashboard/feature/my-signals/' + encodeURIComponent(id) + '/cancel'
      );
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Cancel failed');
      toast('success', body.message || 'Cancelled');
      await load();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Failed');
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
    var balNum = user.account_bal != null ? user.account_bal : user.balance;
    setAllBalances(money(balNum));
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
    } catch (err) {
      console.warn('signal shell load', err);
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

  async function load() {
    var client = await getClient();
    if (!client) return;
    await loadShell(client);
    try {
      var res = await client.get('/user/dashboard/feature/signal-plans');
      var body = res.data || {};
      var hasActive = Boolean(body.has_active);
      renderActive(body.active_subscription || null);
      renderPlans(body.plans || [], hasActive);

      try {
        var live = await client.get('/user/dashboard/feature/live-signals');
        var lb = live.data || {};
        if (lb.success === false && /subscri/i.test(String(lb.message || ''))) {
          renderLive([], true);
        } else {
          renderLive(lb.signals || lb.data || [], false);
        }
      } catch (e) {
        renderLive([], true);
      }
    } catch (err) {
      console.error(err);
      var el = document.getElementById('axiom-signal-plans');
      if (el) el.innerHTML = '<div class="col-span-full text-center text-red-400 py-8">Could not load signal plans.</div>';
    }
  }

  async function init() {
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}
    await load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

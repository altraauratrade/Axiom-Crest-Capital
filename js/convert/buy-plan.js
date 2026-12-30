/**
 * Axiom Crest Capital — Investment Plans (buy-plan.html)
 * GET /user/dashboard/feature/plans
 * POST /user/dashboard/feature/investments { plan_id, amount }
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

  function planMin(p) {
    return Number(p.min || p.min_price || p.price || 0);
  }
  function planMax(p) {
    return Number(p.max || p.max_price || 0);
  }
  function planRoi(p) {
    return Number(p.increment_amount ?? p.return ?? p.max_return ?? p.maxr ?? 0);
  }
  function planDuration(p) {
    return p.expiration || (p.duration ? p.duration + ' Days' : '—');
  }
  function planInterval(p) {
    return p.increment_interval || 'Daily';
  }
  function planIncType(p) {
    return p.increment_type || 'Percentage';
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
        timer: type === 'success' ? 2200 : undefined,
        showConfirmButton: type !== 'success'
      });
      return;
    }
    alert(text);
  }

  function renderPlans(plans, currency) {
    var grid = document.getElementById('axiom-plans-grid');
    if (!grid) return;
    if (!plans || !plans.length) {
      grid.innerHTML =
        '<div class="col-span-full bg-white dark:bg-gray-800 rounded-xl shadow-md p-10 text-center border border-gray-200 dark:border-gray-700">' +
        '<h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2">No Plans Available</h3>' +
        '<p class="text-gray-600 dark:text-gray-400">There are currently no investment plans available. Please check back later.</p>' +
        '</div>';
      return;
    }

    grid.innerHTML = plans
      .map(function (p) {
        var id = String(p._id || p.id);
        var min = planMin(p);
        var max = planMax(p);
        var roi = planRoi(p);
        var roiLabel =
          String(planIncType(p)).toLowerCase().indexOf('fixed') >= 0
            ? money(roi, currency)
            : roi + '%';
        return (
          '<div class="relative bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl border border-gray-100 dark:border-gray-700" data-plan-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="absolute top-4 right-4">' +
          '<span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300">' +
          escapeHtml(roiLabel) +
          ' ROI</span></div>' +
          '<div class="pt-8 px-6 pb-6 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-gray-700 dark:to-gray-800 text-center">' +
          '<h3 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">' +
          escapeHtml(p.name || 'Plan') +
          '</h3>' +
          '<div class="flex items-center justify-center mb-4"><div class="h-1 w-16 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full"></div></div>' +
          '<div class="text-3xl font-bold text-blue-600 dark:text-blue-400">' +
          escapeHtml(money(min, currency)) +
          ' <span class="text-sm font-normal text-gray-500 dark:text-gray-400">minimum</span></div>' +
          '</div>' +
          '<div class="p-6">' +
          '<ul class="space-y-3 text-sm text-gray-700 dark:text-gray-300">' +
          '<li class="flex justify-between"><span>Minimum</span><strong>' +
          escapeHtml(money(min, currency)) +
          '</strong></li>' +
          '<li class="flex justify-between"><span>Maximum</span><strong>' +
          escapeHtml(max > 0 ? money(max, currency) : 'Unlimited') +
          '</strong></li>' +
          '<li class="flex justify-between"><span>ROI</span><strong>' +
          escapeHtml(roiLabel) +
          '</strong></li>' +
          '<li class="flex justify-between"><span>Interval</span><strong>' +
          escapeHtml(planInterval(p)) +
          '</strong></li>' +
          '<li class="flex justify-between"><span>Duration</span><strong>' +
          escapeHtml(planDuration(p)) +
          '</strong></li>' +
          '</ul>' +
          '<div class="mt-5">' +
          '<label class="block text-xs font-semibold text-gray-500 dark:text-gray-400 mb-1">Investment amount</label>' +
          '<input type="number" min="' +
          min +
          '" step="0.01" class="axiom-plan-amount w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white" placeholder="' +
          escapeHtml(String(min)) +
          '" value="' +
          escapeHtml(String(min)) +
          '">' +
          '</div>' +
          '<button type="button" class="axiom-join-plan mt-4 w-full relative py-3 px-6 rounded-lg bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-medium shadow-md hover:shadow-lg transition-all duration-300">' +
          'Join Investment Plan</button>' +
          '</div></div>'
        );
      })
      .join('');

    grid.querySelectorAll('.axiom-join-plan').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-plan-id]');
        if (!card) return;
        var planId = card.getAttribute('data-plan-id');
        var input = card.querySelector('.axiom-plan-amount');
        var amount = input ? Number(input.value) : 0;
        joinPlan(planId, amount, btn);
      });
    });
  }

  async function joinPlan(planId, amount, btn) {
    if (!planId) return toast('error', 'Invalid plan');
    if (!(amount > 0)) return toast('error', 'Enter a valid investment amount');

    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/feature/investments', {
        plan_id: planId,
        amount: amount
      });
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || 'Investment failed');
        return;
      }
      toast('success', body.message || 'Plan activated successfully');
      window.setTimeout(function () {
        window.location.href = './myPlans.html';
      }, 900);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Investment failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Join Investment Plan';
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
      console.warn('buy-plan shell load', err);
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
    if (!client) {
      var grid = document.getElementById('axiom-plans-grid');
      if (grid) grid.innerHTML = '<div class="col-span-full text-center text-red-400 py-10">API client not ready. Is the backend running?</div>';
      return;
    }

    var user = await loadShell(client);
    if (user && user.currency_code) currency = user.currency_code;

    try {
      var res = await client.get('/user/dashboard/feature/plans');
      var body = res.data || {};
      var plans = body.plans || body.data || [];
      renderPlans(plans, currency);
    } catch (err) {
      console.error(err);
      var grid2 = document.getElementById('axiom-plans-grid');
      if (grid2) {
        grid2.innerHTML =
          '<div class="col-span-full text-center text-red-400 py-10">Could not load investment plans.</div>';
      }
    }
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }
  onReady(init);
})();

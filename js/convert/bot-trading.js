/**
 * Axiom Crest Capital — AI Trading Bots
 * GET  /user/dashboard/feature/bots
 * POST /user/dashboard/feature/bots/subscribe/:id  { amount }
 * POST /user/dashboard/feature/bots/stop/:id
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


  function subAmount(s) {
    return Number(s && (s.invested_amount != null ? s.invested_amount : s.amount != null ? s.amount : s.capital) || 0);
  }

  function subProfit(s) {
    return Number(s && (s.profit_earned != null ? s.profit_earned : s.total_profit != null ? s.total_profit : s.profit) || 0);
  }

  function botNameFromSub(s) {
    var bot = (s && (s.bot_id || s.bot)) || {};
    if (typeof bot === 'string') return 'Trading Bot';
    return bot.name || s.bot_name || 'Trading Bot';
  }

  function updateBotDashboardStats(subs, accountBal) {
    var list = Array.isArray(subs) ? subs : [];
    var active = list.filter(function (s) {
      return String(s.status || '').toLowerCase() === 'active';
    });
    var invested = 0;
    var profit = 0;
    var loss = 0;
    list.forEach(function (s) {
      invested += subAmount(s);
      var p = subProfit(s);
      if (p >= 0) profit += p;
      else loss += Math.abs(p);
    });
    var elI = document.getElementById('axiom-bot-stat-invested');
    var elB = document.getElementById('axiom-bot-stat-balance');
    var elP = document.getElementById('axiom-bot-stat-profit');
    var elL = document.getElementById('axiom-bot-stat-loss');
    var elA = document.getElementById('axiom-bot-stat-active');
    if (elI) elI.textContent = money(invested);
    if (elB) {
      var bal = accountBal;
      if (bal == null || !Number.isFinite(Number(bal))) bal = invested + profit - loss;
      elB.textContent = money(bal);
    }
    if (elP) elP.textContent = '+' + money(profit);
    if (elL) elL.textContent = '-' + money(loss);
    if (elA) elA.textContent = String(active.length);
  }

  function renderBotInvestments(subs) {
    var el = document.getElementById('axiom-bot-investments');
    if (!el) return;
    var list = Array.isArray(subs) ? subs : [];
    if (!list.length) {
      el.innerHTML =
        '<div class="text-center py-12">' +
        '<h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-2">No Investments Yet</h3>' +
        '<p class="text-gray-600 dark:text-gray-400 mb-6">Start your automated trading journey today</p>' +
        '<a href="./bot-trading.html" class="inline-flex items-center px-6 py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white font-medium rounded-2xl">+ Start Investing</a>' +
        '</div>';
      var act = document.getElementById('axiom-bot-activity');
      if (act) act.textContent = 'No trading activity yet';
      return;
    }
    el.innerHTML =
      '<div class="space-y-4">' +
      list
        .map(function (s) {
          var id = String(s._id || s.id || '');
          var status = String(s.status || 'active');
          var profit = subProfit(s);
          var profitClass = profit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400';
          return (
            '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4" data-sub-id="' +
            escapeHtml(id) +
            '">' +
            '<div class="min-w-0">' +
            '<div class="font-semibold text-gray-900 dark:text-white text-lg truncate">' +
            escapeHtml(botNameFromSub(s)) +
            '</div>' +
            '<div class="text-sm text-gray-500 dark:text-gray-400 mt-1">Invested ' +
            escapeHtml(money(subAmount(s))) +
            ' · P/L <span class="' +
            profitClass +
            '">' +
            escapeHtml(money(profit)) +
            '</span> · <span class="capitalize">' +
            escapeHtml(status) +
            '</span></div>' +
            '</div>' +
            (status.toLowerCase() === 'active' && id
              ? '<button type="button" class="axiom-bot-stop px-4 py-2 rounded-xl text-sm font-medium border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300">Stop</button>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>';

    el.querySelectorAll('.axiom-bot-stop').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-sub-id]');
        if (!card) return;
        var id = card.getAttribute('data-sub-id');
        stopBot(id, btn);
      });
    });

    var act = document.getElementById('axiom-bot-activity');
    if (act) {
      act.textContent = list.length + ' subscription(s)';
    }
  }

  function renderSubs(subs) {
    var el = document.getElementById('axiom-bots-subscriptions');
    if (!el) return;
    var active = (subs || []).filter(function (s) {
      return String(s.status || '').toLowerCase() === 'active';
    });
    if (!active.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML =
      '<h3 class="text-lg font-bold text-gray-900 dark:text-white mb-3">My Active Bots</h3>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">' +
      active
        .map(function (s) {
          var bot = s.bot_id || s.bot || {};
          var id = String(s._id || s.id);
          return (
            '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4 flex items-center justify-between gap-3" data-sub-id="' +
            escapeHtml(id) +
            '">' +
            '<div><div class="font-semibold text-gray-900 dark:text-white">' +
            escapeHtml(bot.name || 'Bot') +
            '</div>' +
            '<div class="text-sm text-gray-500">Invested ' +
            escapeHtml(money(s.invested_amount != null ? s.invested_amount : (s.amount || 0))) +
            ' · Profit ' +
            escapeHtml(money(s.profit_earned || 0)) +
            '</div></div>' +
            '<button type="button" class="axiom-bot-stop px-3 py-2 rounded-lg text-sm border border-red-300 text-red-600">Stop</button>' +
            '</div>'
          );
        })
        .join('') +
      '</div>';

    el.querySelectorAll('.axiom-bot-stop').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-sub-id]');
        if (!card) return;
        stopBot(card.getAttribute('data-sub-id'), btn);
      });
    });
  }

  function renderBots(bots) {
    var el = document.getElementById('axiom-bots-grid');
    if (!el) return;
    if (!bots || !bots.length) {
      el.innerHTML =
        '<div class="col-span-full text-center py-12 text-gray-500">No trading bots available.</div>';
      return;
    }
    el.innerHTML = bots
      .map(function (b) {
        var id = String(b._id || b.id);
        var min = Number(b.min_investment || 0);
        var max = Number(b.max_investment || 0);
        return (
          '<div class="bg-white dark:bg-gray-800 rounded-xl shadow-lg border border-gray-200 dark:border-gray-700 overflow-hidden" data-bot-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="p-5">' +
          '<div class="flex items-start justify-between gap-2 mb-2">' +
          '<div><h3 class="text-lg font-bold text-gray-900 dark:text-white">' +
          escapeHtml(b.name || 'Bot') +
          '</h3>' +
          '<p class="text-sm text-gray-500 capitalize">' +
          escapeHtml(b.strategy_type || 'AI') +
          '</p></div>' +
          '<span class="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">' +
          escapeHtml(String(b.win_rate || 0)) +
          '% Win</span></div>' +
          '<p class="text-sm text-gray-600 dark:text-gray-400 mb-4 line-clamp-3">' +
          escapeHtml(b.description || '') +
          '</p>' +
          '<div class="grid grid-cols-2 gap-3 text-sm mb-4">' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-700/40 p-3 text-center"><div class="font-bold text-gray-900 dark:text-white">' +
          escapeHtml(String(b.daily_roi || b.expected_roi || 0)) +
          '%</div><div class="text-xs text-gray-500">Daily ROI</div></div>' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-700/40 p-3 text-center"><div class="font-bold text-gray-900 dark:text-white">' +
          escapeHtml(String(b.max_duration_days || 30)) +
          ' Days</div><div class="text-xs text-gray-500">Duration</div></div></div>' +
          '<div class="flex justify-between text-sm mb-3"><span class="text-gray-500">Investment</span><span class="font-medium">' +
          escapeHtml(money(min)) +
          (max > 0 ? ' – ' + money(max) : '+') +
          '</span></div>' +
          '<label class="block text-xs text-gray-500 mb-1">Amount</label>' +
          '<input type="number" class="axiom-bot-amount w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm mb-3" min="' +
          min +
          '" step="0.01" value="' +
          escapeHtml(String(min || 100)) +
          '">' +
          '<button type="button" class="axiom-bot-start w-full py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700">Activate Bot</button>' +
          '</div></div>'
        );
      })
      .join('');

    el.querySelectorAll('.axiom-bot-start').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-bot-id]');
        if (!card) return;
        var amount = Number((card.querySelector('.axiom-bot-amount') || {}).value || 0);
        startBot(card.getAttribute('data-bot-id'), amount, btn);
      });
    });
  }

  async function startBot(id, amount, btn) {
    if (!id) return;
    if (!(amount > 0)) return toast('error', 'Enter a valid amount');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Activating…';
    }
    try {
      var client = await getClient();
      var res = await client.post(
        '/user/dashboard/feature/bots/subscribe/' + encodeURIComponent(id),
        { amount: amount }
      );
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Subscribe failed');
      toast('success', body.message || 'Bot activated');
      await load();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Activate Bot';
      }
    }
  }

  async function stopBot(id, btn) {
    if (!id) return;
    if (!window.confirm('Stop this bot subscription?')) return;
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Stopping…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/feature/bots/stop/' + encodeURIComponent(id));
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Stop failed');
      toast('success', body.message || 'Bot stopped');
      await load();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Stop';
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
    } catch (err) {
      console.warn('bot-trading shell load', err);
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
    if (!client) {
      console.error('[Axiom bots] API client missing');
      return;
    }
    await loadShell(client);
    try {
      var res = await client.get('/user/dashboard/feature/bots');
      var body = res.data || {};
      var subs = body.subscriptions || body.subs || [];
      var bots = body.bots || [];
      try { renderSubs(subs); } catch (e) { console.warn(e); }
      try { renderBots(bots); } catch (e) { console.warn(e); }
      var bal = null;
      try {
        var u = JSON.parse(localStorage.getItem('user') || 'null');
        if (u) bal = u.account_bal != null ? u.account_bal : u.balance;
      } catch (_) {}
      try { updateBotDashboardStats(subs, bal); } catch (e) { console.warn(e); }
      try { renderBotInvestments(subs); } catch (e) { console.warn(e); }
    } catch (err) {
      console.error('[Axiom bots] load failed', err);
      var el = document.getElementById('axiom-bots-grid');
      if (el) el.innerHTML = '<div class="col-span-full text-center text-red-400 py-10">Could not load bots.</div>';
      var inv = document.getElementById('axiom-bot-investments');
      if (inv) {
        inv.innerHTML = '<div class="text-center py-8 text-red-400">Could not load bot investments. Check login and API.</div>';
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
    await load();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

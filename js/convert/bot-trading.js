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
            escapeHtml(money(s.amount || 0)) +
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

  async function load() {
    var client = await getClient();
    if (!client) return;
    try {
      var res = await client.get('/user/dashboard/feature/bots');
      var body = res.data || {};
      renderSubs(body.subscriptions || []);
      renderBots(body.bots || []);
    } catch (err) {
      console.error(err);
      var el = document.getElementById('axiom-bots-grid');
      if (el) el.innerHTML = '<div class="col-span-full text-center text-red-400 py-10">Could not load bots.</div>';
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

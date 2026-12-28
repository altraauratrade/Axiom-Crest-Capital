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

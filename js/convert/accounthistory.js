/**
 * Axiom Crest Capital — Account Statement / Transaction History
 * Project 2 UI tabs: Deposits | Withdrawals | Others
 * API: GET /user/dashboard/feature/account-history?tab=deposits|withdrawals|others
 */
(function () {
  'use strict';

  var state = {
    deposits: { rows: [], q: '' },
    withdrawals: { rows: [], q: '' },
    others: { rows: [], q: '' },
    currency: 'USD'
  };

  function money(value, code) {
    var n = Number(value);
    if (!Number.isFinite(n)) n = 0;
    var symbol = '$';
    var c = String(code || state.currency || 'USD').toUpperCase();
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

  function escapeHtml(value) {
    return String(value || '')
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

  function statusBadge(status) {
    var s = String(status || 'pending').toLowerCase();
    var cls = 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30';
    if (s === 'processed' || s === 'completed' || s === 'approved' || s === 'success') {
      cls = 'bg-green-500/15 text-green-300 border-green-500/30';
    } else if (s === 'rejected' || s === 'failed' || s === 'cancelled' || s === 'canceled') {
      cls = 'bg-red-500/15 text-red-300 border-red-500/30';
    }
    return (
      '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ' +
      cls +
      '">' +
      escapeHtml(s) +
      '</span>'
    );
  }

  function emptyState(title, subtitle) {
    return (
      '<div class="text-center py-12">' +
      '<div class="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-800 mb-4">' +
      '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="w-8 h-8 text-slate-400"><circle cx="12" cy="12" r="10"></circle><path d="M12 8v8"></path><path d="m8 12 4 4 4-4"></path></svg>' +
      '</div>' +
      '<h4 class="text-lg font-light text-white mb-2">' +
      escapeHtml(title) +
      '</h4>' +
      '<p class="text-slate-400 font-light text-sm">' +
      escapeHtml(subtitle) +
      '</p>' +
      '</div>'
    );
  }

  function mobileCard(row, kind) {
    var title =
      kind === 'deposits'
        ? row.payment_mode || 'Deposit'
        : kind === 'withdrawals'
          ? row.method || 'Withdrawal'
          : row.type || row.narration || row.payment_mode || 'Transaction';
    var amount = money(row.amount);
    return (
      '<div class="rounded-2xl border border-gray-700 bg-gray-800/60 p-4 space-y-3">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div>' +
      '<div class="text-sm font-medium text-white">' +
      escapeHtml(String(title)) +
      '</div>' +
      '<div class="text-xs text-slate-400 mt-1">' +
      escapeHtml(formatDate(row.date)) +
      '</div>' +
      '</div>' +
      '<div class="text-right">' +
      '<div class="text-base font-semibold text-white">' +
      escapeHtml(amount) +
      '</div>' +
      '<div class="mt-1">' +
      statusBadge(row.status) +
      '</div>' +
      '</div>' +
      '</div>' +
      '</div>'
    );
  }

  function desktopTable(rows, kind) {
    if (!rows.length) return emptyState('No records', 'Nothing to show yet');
    var head =
      kind === 'deposits'
        ? '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Date</th>' +
          '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Method</th>' +
          '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Amount</th>' +
          '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Status</th>'
        : kind === 'withdrawals'
          ? '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Date</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Method</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Amount</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Status</th>'
          : '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Date</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Type</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Amount</th>' +
            '<th class="text-left py-3 px-4 text-xs font-semibold text-slate-400 uppercase">Status</th>';

    var body = rows
      .map(function (row) {
        var col2 =
          kind === 'deposits'
            ? row.payment_mode || '—'
            : kind === 'withdrawals'
              ? row.method || '—'
              : row.type || row.narration || row.payment_mode || '—';
        return (
          '<tr class="border-t border-gray-700/80 hover:bg-gray-800/40">' +
          '<td class="py-3 px-4 text-sm text-slate-300">' +
          escapeHtml(formatDate(row.date)) +
          '</td>' +
          '<td class="py-3 px-4 text-sm text-white">' +
          escapeHtml(String(col2)) +
          '</td>' +
          '<td class="py-3 px-4 text-sm font-semibold text-white">' +
          escapeHtml(money(row.amount)) +
          '</td>' +
          '<td class="py-3 px-4">' +
          statusBadge(row.status) +
          '</td>' +
          '</tr>'
        );
      })
      .join('');

    return (
      '<table class="min-w-full">' +
      '<thead><tr class="bg-gray-800/50">' +
      head +
      '</tr></thead><tbody>' +
      body +
      '</tbody></table>'
    );
  }

  function filterRows(rows, q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(function (r) {
      var blob = [
        r.payment_mode,
        r.method,
        r.type,
        r.narration,
        r.status,
        r.amount,
        r.date
      ]
        .map(function (x) {
          return String(x || '').toLowerCase();
        })
        .join(' ');
      return blob.indexOf(q) !== -1;
    });
  }

  function renderTab(kind) {
    var bucket = state[kind];
    var filtered = filterRows(bucket.rows, bucket.q);
    var mobile = document.getElementById('axiom-' + kind + '-mobile');
    var desktop = document.getElementById('axiom-' + kind + '-desktop');
    if (mobile) {
      if (!filtered.length) {
        mobile.innerHTML = emptyState(
          kind === 'deposits' ? 'No deposits yet' : kind === 'withdrawals' ? 'No withdrawals yet' : 'No transactions yet',
          'Your history will appear here'
        );
      } else {
        mobile.innerHTML = filtered
          .map(function (r) {
            return mobileCard(r, kind);
          })
          .join('');
      }
    }
    if (desktop) {
      desktop.innerHTML = desktopTable(filtered, kind);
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

  async function loadTab(kind) {
    var client = await getClient();
    if (!client) return;
    try {
      var res = await client.get('/user/dashboard/feature/account-history', {
        params: { tab: kind, page: 1, limit: 50 }
      });
      var body = res.data || {};
      state[kind].rows = Array.isArray(body.rows) ? body.rows : [];
      if (body.balance != null) {
        /* balance available if needed later */
      }
      renderTab(kind);
    } catch (err) {
      console.error('account history load', kind, err);
      var mobile = document.getElementById('axiom-' + kind + '-mobile');
      var desktop = document.getElementById('axiom-' + kind + '-desktop');
      var msg = emptyState('Could not load', 'Please refresh and try again');
      if (mobile) mobile.innerHTML = msg;
      if (desktop) desktop.innerHTML = msg;
    }
  }

  function bindSearch(kind, inputId) {
    var input = document.getElementById(inputId);
    if (!input) return;
    input.addEventListener('input', function () {
      state[kind].q = input.value || '';
      renderTab(kind);
    });
  }

  async function init() {
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    try {
      var user = null;
      if (typeof window.getCurrentUser === 'function') user = window.getCurrentUser();
      if (!user) {
        try {
          user = JSON.parse(localStorage.getItem('user') || 'null');
        } catch (_) {}
      }
      if (user && user.currency_code) state.currency = user.currency_code;
    } catch (_) {}

    bindSearch('deposits', 'axiom-search-deposits');
    bindSearch('withdrawals', 'axiom-search-withdrawals');
    bindSearch('others', 'axiom-search-others');

    await Promise.all([loadTab('deposits'), loadTab('withdrawals'), loadTab('others')]);
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  onReady(init);
  window.refreshAccountHistory = init;
})();

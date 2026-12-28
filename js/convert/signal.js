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
    if (!el) return;
    if (!plans || !plans.length) {
      el.innerHTML =
        '<div class="col-span-full text-center py-10 text-gray-500">No signal plans available.</div>';
      return;
    }
    el.innerHTML = plans
      .map(function (p) {
        var id = String(p._id || p.id);
        return (
          '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm" data-plan-id="' +
          escapeHtml(id) +
          '">' +
          '<h3 class="text-xl font-bold text-gray-900 dark:text-white mb-2">' +
          escapeHtml(p.name || 'Signal Plan') +
          '</h3>' +
          '<div class="text-3xl font-bold text-blue-600 dark:text-blue-400 mb-2">' +
          escapeHtml(money(p.price || 0)) +
          '</div>' +
          '<div class="text-sm text-gray-500 mb-4">' +
          escapeHtml(String(p.duration_weeks || 1)) +
          ' week(s)</div>' +
          '<p class="text-sm text-gray-600 dark:text-gray-400 mb-5 whitespace-pre-line">' +
          escapeHtml(p.features || '') +
          '</p>' +
          '<button type="button" class="axiom-signal-sub w-full py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700' +
          (hasActive ? ' opacity-50 cursor-not-allowed' : '') +
          '" ' +
          (hasActive ? 'disabled' : '') +
          '>Subscribe</button></div>'
        );
      })
      .join('');

    el.querySelectorAll('.axiom-signal-sub').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        var card = btn.closest('[data-plan-id]');
        if (!card) return;
        subscribe(card.getAttribute('data-plan-id'), btn);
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

  async function load() {
    var client = await getClient();
    if (!client) return;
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

/**
 * Axiom Crest Capital — Copy Trading
 * GET  /user/dashboard/feature/experts
 * POST /user/dashboard/feature/copy/start/:id  { amount }
 * POST /user/dashboard/feature/copy/stop/:id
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

  function renderPositions(positions) {
    var el = document.getElementById('axiom-copy-positions');
    if (!el) return;
    var active = (positions || []).filter(function (p) {
      return String(p.status || '').toLowerCase() === 'active';
    });
    if (!active.length) {
      el.innerHTML =
        '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 text-center text-gray-500 dark:text-gray-400">' +
        'You have no active copy positions. Choose an expert below to start.</div>';
      return;
    }
    el.innerHTML =
      '<h2 class="text-xl font-bold text-gray-900 dark:text-white mb-4">My Copy Positions</h2>' +
      '<div class="grid grid-cols-1 md:grid-cols-2 gap-4">' +
      active
        .map(function (p) {
          var expert = p.expert || {};
          var id = String(p._id || p.id);
          return (
            '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5" data-pos-id="' +
            escapeHtml(id) +
            '">' +
            '<div class="flex items-start justify-between gap-3">' +
            '<div><div class="font-bold text-gray-900 dark:text-white">' +
            escapeHtml(expert.name || 'Expert') +
            '</div>' +
            '<div class="text-sm text-gray-500 mt-1">Capital: ' +
            escapeHtml(money(p.amount || p.capital || 0)) +
            ' · Profit: ' +
            escapeHtml(money(p.profit_earned || p.profit || 0)) +
            '</div></div>' +
            '<button type="button" class="axiom-copy-stop px-3 py-2 rounded-lg text-sm font-medium border border-red-300 text-red-600 hover:bg-red-50 dark:border-red-700 dark:text-red-300">Stop</button>' +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';

    el.querySelectorAll('.axiom-copy-stop').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-pos-id]');
        if (!card) return;
        stopCopy(card.getAttribute('data-pos-id'), btn);
      });
    });
  }

  function renderExperts(experts) {
    var el = document.getElementById('axiom-copy-experts');
    if (!el) return;
    if (!experts || !experts.length) {
      el.innerHTML =
        '<div class="col-span-full text-center py-10 text-gray-500">No experts available right now.</div>';
      return;
    }
    el.innerHTML = experts
      .map(function (e) {
        var id = String(e._id || e.id);
        var min = Number(e.min_startup_capital || 0);
        return (
          '<div class="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 shadow-sm" data-expert-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="flex items-center gap-3 mb-3">' +
          (e.profile_picture
            ? '<img src="' +
              escapeHtml(e.profile_picture) +
              '" class="w-12 h-12 rounded-full object-cover" alt="">'
            : '<div class="w-12 h-12 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold">' +
              escapeHtml(String(e.name || 'E').charAt(0)) +
              '</div>') +
          '<div><div class="font-bold text-gray-900 dark:text-white">' +
          escapeHtml(e.name || 'Expert') +
          '</div>' +
          '<div class="text-xs text-gray-500">' +
          escapeHtml(e.area_of_expertise || '') +
          '</div></div></div>' +
          '<p class="text-sm text-gray-600 dark:text-gray-400 mb-3 line-clamp-3">' +
          escapeHtml(e.bio || '') +
          '</p>' +
          '<div class="grid grid-cols-2 gap-2 text-sm mb-4">' +
          '<div><span class="text-gray-500">Win rate</span><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(String(e.win_rate || 0)) +
          '%</div></div>' +
          '<div><span class="text-gray-500">Daily ROI</span><div class="font-semibold text-green-600">' +
          escapeHtml(String(e.daily_roi || 0)) +
          '%</div></div>' +
          '<div><span class="text-gray-500">Min capital</span><div class="font-semibold">' +
          escapeHtml(money(min)) +
          '</div></div>' +
          '<div><span class="text-gray-500">Duration</span><div class="font-semibold">' +
          escapeHtml(String(e.duration_days || 30)) +
          ' days</div></div></div>' +
          '<label class="block text-xs text-gray-500 mb-1">Amount to allocate</label>' +
          '<input type="number" min="' +
          min +
          '" step="0.01" class="axiom-copy-amount w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm mb-3" value="' +
          escapeHtml(String(min || 100)) +
          '">' +
          '<button type="button" class="axiom-copy-start w-full py-2.5 rounded-xl font-semibold text-white bg-blue-600 hover:bg-blue-700">Start Copying</button>' +
          '</div>'
        );
      })
      .join('');

    el.querySelectorAll('.axiom-copy-start').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-expert-id]');
        if (!card) return;
        var amount = Number((card.querySelector('.axiom-copy-amount') || {}).value || 0);
        startCopy(card.getAttribute('data-expert-id'), amount, btn);
      });
    });
  }

  async function startCopy(id, amount, btn) {
    if (!id) return;
    if (!(amount > 0)) return toast('error', 'Enter a valid amount');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Starting…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/feature/copy/start/' + encodeURIComponent(id), {
        amount: amount
      });
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Could not start');
      toast('success', body.message || 'Copy trading started');
      await load();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Start Copying';
      }
    }
  }

  async function stopCopy(id, btn) {
    if (!id) return;
    if (!window.confirm('Stop this copy position?')) return;
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Stopping…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/feature/copy/stop/' + encodeURIComponent(id));
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Could not stop');
      toast('success', body.message || 'Stopped');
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
      var res = await client.get('/user/dashboard/feature/experts');
      var body = res.data || {};
      renderPositions(body.positions || []);
      renderExperts(body.experts || []);
    } catch (err) {
      console.error(err);
      var el = document.getElementById('axiom-copy-experts');
      if (el) el.innerHTML = '<div class="col-span-full text-red-400 text-center py-8">Could not load experts.</div>';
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

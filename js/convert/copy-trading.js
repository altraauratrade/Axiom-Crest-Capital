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
    updateCopyStats(positions);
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

  function updateCopyStats(positions) {
    var list = positions || [];
    var active = list.filter(function (p) {
      return String(p.status || '').toLowerCase() === 'active';
    });
    var invested = 0;
    var profit = 0;
    active.forEach(function (p) {
      invested += Number(p.amount || p.capital || 0);
      profit += Number(p.profit_earned != null ? p.profit_earned : p.profit || 0);
    });
    var value = invested + profit;
    var roi = invested > 0 ? (profit / invested) * 100 : 0;

    var elA = document.getElementById('axiom-copy-stat-active');
    var elI = document.getElementById('axiom-copy-stat-invested');
    var elV = document.getElementById('axiom-copy-stat-value');
    var elP = document.getElementById('axiom-copy-stat-pnl');
    var elR = document.getElementById('axiom-copy-stat-roi');
    if (elA) elA.textContent = String(active.length);
    if (elI) elI.textContent = money(invested);
    if (elV) elV.textContent = money(value);
    if (elP) {
      var sign = profit >= 0 ? '+' : '';
      elP.textContent = sign + money(profit);
      elP.classList.toggle('text-green-600', profit >= 0);
      elP.classList.toggle('dark:text-green-400', profit >= 0);
      elP.classList.toggle('text-red-600', profit < 0);
      elP.classList.toggle('dark:text-red-400', profit < 0);
    }
    if (elR) elR.textContent = (roi >= 0 ? '' : '') + roi.toFixed(0) + '% ROI';
  }

  function renderExperts(experts) {
    var el = document.getElementById('axiom-copy-experts');
    var countEl = document.getElementById('axiom-experts-count');
    if (countEl) countEl.textContent = String((experts || []).length);

    if (!el) return;
    if (!experts || !experts.length) {
      el.innerHTML =
        '<div class="col-span-full text-center py-10 text-gray-500 dark:text-gray-400">No experts available right now. Admin can add them from the admin panel.</div>';
      return;
    }

    el.innerHTML = experts
      .map(function (e) {
        var id = String(e._id || e.id);
        var min = Number(e.min_startup_capital || e.min_capital || 0);
        var fee = e.fee_percentage != null ? e.fee_percentage : e.performance_fee;
        var win = e.win_rate != null ? e.win_rate : e.success_rate;
        var roi = e.total_roi != null ? e.total_roi : e.roi;
        var followers = e.followers_count != null ? e.followers_count : e.copiers;
        var name = e.name || 'Expert';
        var specialty = e.area_of_expertise || e.specialty || e.category || '';
        var bio = e.bio || e.description || '';
        var photo = e.profile_picture || e.avatar || e.photo || '';
        var initial = String(name).charAt(0).toUpperCase();
        var status = String(e.status || 'active').toLowerCase();
        var statusLabel = status === 'active' ? 'Active' : status;

        return (
          '<div class="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden hover:shadow-lg transition-all duration-300" data-expert-id="' +
          escapeHtml(id) +
          '">' +
          '<div class="p-6 border-b border-gray-100 dark:border-gray-700">' +
          '<div class="flex items-start justify-between mb-3">' +
          '<span class="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ' +
          (status === 'active'
            ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
            : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300') +
          '">' +
          escapeHtml(statusLabel) +
          '</span></div>' +
          '<div class="text-center">' +
          (photo
            ? '<img src="' +
              escapeHtml(photo) +
              '" class="w-16 h-16 rounded-full object-cover border-2 border-gray-200 dark:border-gray-600 mx-auto mb-3" alt="">'
            : '<div class="w-16 h-16 rounded-full bg-blue-600 text-white flex items-center justify-center text-xl font-bold mx-auto mb-3">' +
              escapeHtml(initial) +
              '</div>') +
          '<h3 class="text-lg font-semibold text-gray-900 dark:text-white mb-1">' +
          escapeHtml(name) +
          '</h3>' +
          '<p class="text-sm text-gray-500 dark:text-gray-400">' +
          escapeHtml(specialty) +
          '</p></div></div>' +
          '<div class="p-6 space-y-3">' +
          (bio
            ? '<p class="text-sm text-gray-600 dark:text-gray-400 line-clamp-3">' + escapeHtml(bio) + '</p>'
            : '') +
          '<div class="grid grid-cols-2 gap-3 text-sm">' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-900/50 p-3"><div class="text-xs text-gray-500">Min capital</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(money(min)) +
          '</div></div>' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-900/50 p-3"><div class="text-xs text-gray-500">Win rate</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(win != null ? Number(win).toFixed(1) + '%' : '—') +
          '</div></div>' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-900/50 p-3"><div class="text-xs text-gray-500">ROI</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(roi != null ? Number(roi).toFixed(1) + '%' : '—') +
          '</div></div>' +
          '<div class="rounded-lg bg-gray-50 dark:bg-gray-900/50 p-3"><div class="text-xs text-gray-500">Fee</div><div class="font-semibold text-gray-900 dark:text-white">' +
          escapeHtml(fee != null ? Number(fee) + '%' : '—') +
          '</div></div></div>' +
          (followers != null
            ? '<p class="text-xs text-gray-500">' + escapeHtml(String(followers)) + ' copiers</p>'
            : '') +
          '<div class="flex gap-2 items-center">' +
          '<input type="number" min="' +
          escapeHtml(String(min || 1)) +
          '" step="1" placeholder="Amount" class="axiom-copy-amount flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm text-gray-900 dark:text-white" value="' +
          escapeHtml(String(min || '')) +
          '">' +
          '<button type="button" class="axiom-copy-start flex-1 py-3 px-4 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-medium rounded-lg transition-all">Copy</button>' +
          '</div></div></div>'
        );
      })
      .join('');

    el.querySelectorAll('.axiom-copy-start').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-expert-id]');
        if (!card) return;
        var id = card.getAttribute('data-expert-id');
        var input = card.querySelector('.axiom-copy-amount');
        var amount = Number(input && input.value);
        startCopy(id, amount);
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
    setAllBalances(money(balNum, code));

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
      console.warn('copy shell load', err);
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

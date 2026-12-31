/**
 * Axiom Crest Capital — Deposits
 * GET  /user/dashboard/feature/payment-methods
 * POST /user/dashboard/newdeposit { amount, payment_method }
 * Shell: /user/dashboard + notifications
 */
(function () {
  'use strict';

  var methods = [];
  var methodsExpanded = false;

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
      var a = document.createElement('a');
      a.href = n.action_url || n.url || '#';
      if (/apexassetshereroi|legend-capital/i.test(a.href)) a.href = '#';
      a.className = 'block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700/50 ' + (n.read || n.read_at ? 'opacity-70' : '');
      a.innerHTML =
        '<div class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500 mt-0.5">' +
        escapeHtml(n.message || n.body || '') +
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

  function fillMethodSelect() {
    var sel = document.getElementById('axiom-deposit-method') || document.querySelector('select[name="payment_method"]');
    if (!sel) return;
    if (!methods.length) {
      sel.innerHTML = '<option value="">No payment methods available</option>';
      return;
    }
    sel.innerHTML =
      '<option value="">Select method</option>' +
      methods
        .map(function (m) {
          var val = m.name || m.symbol || '';
          return '<option value="' + escapeHtml(val) + '">' + escapeHtml(val) + (m.symbol && m.symbol !== val ? ' (' + escapeHtml(m.symbol) + ')' : '') + '</option>';
        })
        .join('');
  }

  function renderMethodsList() {
    var el = document.getElementById('axiom-deposit-methods-list');
    var moreBtn = document.getElementById('axiom-deposit-methods-more');
    if (!el) return;
    if (!methods.length) {
      el.innerHTML = '<div class="text-sm text-gray-500 p-3">No active payment methods. Admin can add them.</div>';
      if (moreBtn) moreBtn.style.display = 'none';
      return;
    }
    var show = methodsExpanded ? methods : methods.slice(0, 4);
    el.innerHTML = show
      .map(function (m) {
        var name = m.name || m.symbol || 'Method';
        return (
          '<button type="button" class="axiom-pick-method w-full flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-800 rounded-lg hover:ring-2 hover:ring-blue-500 transition text-left" data-method="' +
          escapeHtml(name) +
          '">' +
          (m.logo_url
            ? '<img src="' + escapeHtml(m.logo_url) + '" class="w-6 h-6 rounded object-cover" alt="">'
            : '<span class="w-6 h-6 rounded bg-blue-600 text-white text-xs flex items-center justify-center">' +
              escapeHtml(String(name).charAt(0)) +
              '</span>') +
          '<span class="text-sm text-gray-700 dark:text-gray-300 font-medium">' +
          escapeHtml(name) +
          '</span></button>'
        );
      })
      .join('');
    el.querySelectorAll('.axiom-pick-method').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var sel = document.getElementById('axiom-deposit-method') || document.querySelector('select[name="payment_method"]');
        if (sel) {
          sel.value = btn.getAttribute('data-method');
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    });
    if (moreBtn) {
      if (methods.length > 4) {
        moreBtn.style.display = '';
        moreBtn.textContent = methodsExpanded ? 'Show fewer methods' : 'Show more methods (' + (methods.length - 4) + ' more)';
      } else {
        moreBtn.style.display = 'none';
      }
    }
  }

  function bindQuickAmounts() {
    document.querySelectorAll('.axiom-deposit-quick, [data-axiom-quick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var raw = btn.getAttribute('data-axiom-quick') || btn.textContent || '';
        var n = Number(String(raw).replace(/[^0-9.]/g, ''));
        var input = document.getElementById('axiom-deposit-amount') || document.getElementById('amount') || document.querySelector('input[name="amount"]');
        if (input && Number.isFinite(n)) {
          input.value = String(n);
          input.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
    });
    // also bind plain buttons that only contain $100 style text
    document.querySelectorAll('button, a').forEach(function (el) {
      var t = String(el.textContent || '').trim();
      if (/^\$\s*[\d,]+$/.test(t) && !el.getAttribute('data-axiom-quick')) {
        el.addEventListener('click', function (ev) {
          if (el.closest('form') && el.type === 'submit') return;
          var n = Number(t.replace(/[^0-9.]/g, ''));
          var input = document.getElementById('axiom-deposit-amount') || document.getElementById('amount') || document.querySelector('input[name="amount"]');
          if (input && Number.isFinite(n) && n > 0) {
            ev.preventDefault();
            input.value = String(n);
          }
        });
      }
    });
  }

  async function startDeposit(e) {
    e.preventDefault();
    var form = e.target;
    var fd = new FormData(form);
    var amount = Number(fd.get('amount') || (document.getElementById('amount') && document.getElementById('amount').value));
    var method = String(fd.get('payment_method') || '').trim();
    if (!method) {
      toast('error', 'Select a payment method');
      return;
    }
    if (!Number.isFinite(amount) || amount < 10) {
      toast('error', 'Enter a valid amount (minimum 10)');
      return;
    }
    var btn = form.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API client not ready');
      var res = await client.post('/user/dashboard/newdeposit', {
        amount: amount,
        payment_method: method
      });
      var body = res.data || {};
      if (!body.success) {
        toast('error', body.message || body.error || 'Could not start deposit');
        return;
      }
      try {
        sessionStorage.setItem(
          'depositDraft',
          JSON.stringify({ amount: body.amount || amount, method: body.method || method, createdAt: Date.now() })
        );
      } catch (_) {}
      toast('success', 'Continue to payment');
      window.setTimeout(function () {
        window.location.href = './payment.html';
      }, 400);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Deposit failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Proceed with Deposit';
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

    var client = await getClient();
    if (client) {
      await loadShell(client);
      try {
        var res = await client.get('/user/dashboard/feature/payment-methods');
        methods = ((res.data && res.data.methods) || []).filter(function (m) {
          return String(m.status || 'active').toLowerCase() === 'active';
        });
      } catch (_) {
        methods = [];
      }
    }
    fillMethodSelect();
    renderMethodsList();
    bindQuickAmounts();

    var moreBtn = document.getElementById('axiom-deposit-methods-more');
    if (moreBtn) {
      moreBtn.addEventListener('click', function () {
        methodsExpanded = !methodsExpanded;
        renderMethodsList();
      });
    }

    var form =
      document.getElementById('axiom-deposit-form') ||
      document.querySelector('form[data-axiom="deposit"]') ||
      document.querySelector('form[action*="newdeposit"]');
    if (form) form.addEventListener('submit', startDeposit);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

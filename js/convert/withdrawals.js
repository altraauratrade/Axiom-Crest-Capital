/**
 * Withdrawals multi-step (Venus-style)
 * GET  /user/dashboard/feature/payment-methods?purpose=withdraw
 * GET  /user/dashboard
 * POST /user/dashboard/enter-amount
 */
(function () {
  'use strict';

  var methods = [];
  var selected = null;
  var step = 1;
  var balance = 0;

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
        timer: type === 'success' ? 2000 : undefined,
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
    balance = Number(bal) || 0;
    var s = money(balance);
    setText('axiom-nav-balance', s);
    setText('axiom-side-balance', s);
    setText('axiom-mobile-balance', s);
    setText('axiom-withdraw-available', s);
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
  function updateNotifBadge(n) {
    n = Number(n) || 0;
    var b = document.getElementById('axiom-notif-badge');
    if (!b) return;
    if (n > 0) {
      b.style.display = '';
      b.textContent = String(n > 99 ? '99+' : n);
    } else b.style.display = 'none';
  }
  function renderNotifications(list) {
    var c = document.getElementById('axiom-notif-list');
    if (!c) return;
    c.innerHTML = '';
    if (!list || !list.length) {
      c.innerHTML = '<div class="px-4 py-6 text-center text-sm text-gray-500">No notifications yet</div>';
      return;
    }
    list.forEach(function (n) {
      var a = document.createElement('div');
      a.className = 'px-4 py-3 border-b border-gray-100 dark:border-gray-700 text-sm';
      a.innerHTML =
        '<div class="font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500">' +
        escapeHtml(n.message || n.body || '') +
        '</div>';
      c.appendChild(a);
    });
  }
  async function loadShell(client) {
    try {
      var res = await client.get('/user/dashboard');
      var body = res.data || {};
      applyShellUser(body.user || {});
      updateNotifBadge(body.unreadCount || 0);
    } catch (_) {}
    try {
      var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var nb = nres.data || {};
      updateNotifBadge(nb.unreadCount != null ? nb.unreadCount : 0);
      renderNotifications(nb.notifications || []);
    } catch (_) {}
  }

  function isBank(m) {
    if (!m) return false;
    if (String(m.method_kind || '').toLowerCase() === 'bank') return true;
    var n = String(m.name || '').toLowerCase();
    return n.indexOf('bank') >= 0 || n.indexOf('wire') >= 0 || n.indexOf('transfer') >= 0;
  }
  function feePct(m) {
    return Number(m && m.fee_percent != null ? m.fee_percent : 0) || 0;
  }
  function minAmt(m) {
    return Number(m && m.min_amount != null ? m.min_amount : 10) || 10;
  }

  function showStep(n) {
    step = n;
    for (var i = 1; i <= 4; i++) {
      var el = document.getElementById('axiom-wd-step-' + i);
      if (el) el.style.display = i === n ? '' : 'none';
    }
    document.querySelectorAll('.axiom-step-ind').forEach(function (s) {
      var sn = Number(s.getAttribute('data-step-ind'));
      if (sn < n) {
        s.className = 'axiom-step-ind px-3 py-1 rounded-full bg-emerald-600 text-white';
      } else if (sn === n) {
        s.className = 'axiom-step-ind px-3 py-1 rounded-full bg-blue-600 text-white';
      } else {
        s.className = 'axiom-step-ind px-3 py-1 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300';
      }
    });
  }

  function renderMethods() {
    var el = document.getElementById('axiom-wd-methods');
    if (!el) return;
    if (!methods.length) {
      el.innerHTML = '<div class="text-gray-500 text-sm p-4">No withdrawal methods available. Admin can enable methods for withdrawals.</div>';
      return;
    }
    el.innerHTML = methods
      .map(function (m, idx) {
        var name = m.name || m.symbol || 'Method';
        var fee = feePct(m);
        var min = minAmt(m);
        var active = selected && (selected._id === m._id || selected.name === m.name);
        return (
          '<label class="flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition ' +
          (active
            ? 'border-blue-500 ring-2 ring-blue-500/30 bg-blue-50 dark:bg-blue-900/20'
            : 'border-gray-200 dark:border-gray-700 hover:border-blue-400') +
          '">' +
          '<input type="radio" name="axiom-wd-method" class="axiom-wd-radio" value="' +
          idx +
          '" ' +
          (active ? 'checked' : '') +
          '>' +
          (m.logo_url
            ? '<img src="' + escapeHtml(m.logo_url) + '" class="w-8 h-8 rounded object-cover" alt="">'
            : '<span class="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-bold">' +
              escapeHtml(String(name).charAt(0)) +
              '</span>') +
          '<div class="flex-1 min-w-0"><div class="font-medium text-gray-900 dark:text-white">' +
          escapeHtml(name) +
          '</div><div class="text-xs text-gray-500">Fee: ' +
          escapeHtml(String(fee)) +
          '% · Min: ' +
          escapeHtml(money(min)) +
          '</div></div></label>'
        );
      })
      .join('');
    el.querySelectorAll('.axiom-wd-radio').forEach(function (r) {
      r.addEventListener('change', function () {
        selected = methods[Number(r.value)] || null;
        renderMethods();
      });
    });
  }

  function updateAmountUI() {
    var amount = Number((document.getElementById('axiom-wd-amount') || {}).value) || 0;
    var pct = feePct(selected);
    var fee = (amount * pct) / 100;
    var total = amount + fee;
    setText('axiom-wd-fee-pct', String(pct));
    setText('axiom-wd-sum-amt', money(amount));
    setText('axiom-wd-sum-fee', '-' + money(fee));
    setText('axiom-wd-sum-total', money(total));
  }

  function bind() {
    document.getElementById('axiom-wd-next-1')?.addEventListener('click', function () {
      if (!selected) return toast('error', 'Select a withdrawal method');
      var bank = isBank(selected);
      document.getElementById('axiom-wd-fields-crypto').style.display = bank ? 'none' : '';
      document.getElementById('axiom-wd-fields-bank').style.display = bank ? '' : 'none';
      setText('axiom-wd-details-hint', bank ? 'Enter your bank account details' : 'Enter your ' + (selected.name || '') + ' wallet address');
      showStep(2);
    });
    document.getElementById('axiom-wd-next-2')?.addEventListener('click', function () {
      if (isBank(selected)) {
        if (!document.getElementById('axiom-wd-bank').value.trim() || !document.getElementById('axiom-wd-acc-name').value.trim() || !document.getElementById('axiom-wd-acc-num').value.trim()) {
          return toast('error', 'Fill in bank details');
        }
      } else if (!document.getElementById('axiom-wd-wallet').value.trim()) {
        return toast('error', 'Enter wallet address');
      }
      showStep(3);
      updateAmountUI();
    });
    document.getElementById('axiom-wd-amount')?.addEventListener('input', updateAmountUI);
    document.getElementById('axiom-wd-next-3')?.addEventListener('click', function () {
      var amount = Number(document.getElementById('axiom-wd-amount').value);
      var min = minAmt(selected);
      if (!Number.isFinite(amount) || amount < min) return toast('error', 'Minimum amount is ' + money(min));
      if (amount > balance) return toast('error', 'Insufficient balance');
      var pct = feePct(selected);
      var fee = (amount * pct) / 100;
      var total = amount + fee;
      if (total > balance) return toast('error', 'Insufficient balance including fees');
      setText('axiom-wd-rev-method', selected.name || selected.symbol || '—');
      var dest = isBank(selected)
        ? document.getElementById('axiom-wd-bank').value + ' · ' + document.getElementById('axiom-wd-acc-num').value
        : document.getElementById('axiom-wd-wallet').value;
      setText('axiom-wd-rev-dest', dest);
      setText('axiom-wd-rev-amt', money(amount));
      setText('axiom-wd-rev-fee', '-' + money(fee));
      setText('axiom-wd-rev-total', money(total));
      showStep(4);
    });
    document.querySelectorAll('.axiom-wd-back').forEach(function (b) {
      b.addEventListener('click', function () {
        showStep(Number(b.getAttribute('data-to')) || 1);
      });
    });
    document.getElementById('axiom-wd-confirm')?.addEventListener('click', submitWithdraw);
  }

  async function submitWithdraw() {
    var amount = Number(document.getElementById('axiom-wd-amount').value);
    var pct = feePct(selected);
    var fee = (amount * pct) / 100;
    var total = amount + fee;
    var payload = {
      amount: amount,
      method: selected.name || selected.symbol,
      type: selected.name || selected.symbol,
      fees: fee,
      totalDeducted: total,
      walletAddress: (document.getElementById('axiom-wd-wallet') || {}).value || '',
      bankName: (document.getElementById('axiom-wd-bank') || {}).value || '',
      accountName: (document.getElementById('axiom-wd-acc-name') || {}).value || '',
      accountNumber: (document.getElementById('axiom-wd-acc-num') || {}).value || '',
      swiftCode: (document.getElementById('axiom-wd-swift') || {}).value || ''
    };
    var btn = document.getElementById('axiom-wd-confirm');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/enter-amount', payload);
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || 'Withdrawal failed');
        return;
      }
      try {
        sessionStorage.setItem('withdrawalDraft', JSON.stringify(payload));
      } catch (_) {}
      if (body.requiresCodes) {
        toast('success', 'Verification codes required');
        window.location.href = './withdraw-funds.html';
        return;
      }
      toast('success', body.message || 'Withdrawal submitted');
      window.setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 800);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || err.message || 'Withdrawal failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Confirm withdrawal';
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
    if (!client) return;
    await loadShell(client);
    try {
      var res = await client.get('/user/dashboard/feature/payment-methods', { params: { purpose: 'withdraw' } });
      methods = (res.data && res.data.methods) || [];
      if (!methods.length) {
        var res2 = await client.get('/user/dashboard/feature/payment-methods');
        methods = ((res2.data && res2.data.methods) || []).filter(function (m) {
          return m.for_withdrawal !== false;
        });
      }
    } catch (_) {
      try {
        var res3 = await client.get('/user/dashboard/feature/payment-methods');
        methods = ((res3.data && res3.data.methods) || []).filter(function (m) {
          return String(m.status || 'active').toLowerCase() === 'active' && m.for_withdrawal !== false;
        });
      } catch (_2) {
        methods = [];
      }
    }
    renderMethods();
    bind();
    showStep(1);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

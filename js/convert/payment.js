/**
 * Axiom Crest Capital — Payment / complete deposit
 * GET  /user/dashboard/deposit-draft
 * GET  /user/dashboard/feature/payment-methods
 * POST /user/dashboard/savedeposit (multipart proof)
 */
(function () {
  'use strict';

  function money(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) n = 0;
    try {
      return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return n.toFixed(2);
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
  function moneyShell(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) n = 0;
    return '$' + money(n);
  }
  function applyShellUser(user) {
    if (!user) return;
    var bal = user.account_bal != null ? user.account_bal : user.balance;
    var balStr = moneyShell(bal);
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
      a.href = '#';
      a.className = 'block px-4 py-3 border-b border-gray-100 dark:border-gray-700 text-sm';
      a.innerHTML =
        '<div class="font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500">' +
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
      updateNotifBadge(body.unreadCount || 0);
    } catch (_) {}
    try {
      var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var nbody = nres.data || {};
      updateNotifBadge(nbody.unreadCount != null ? nbody.unreadCount : 0);
      renderNotifications(nbody.notifications || []);
    } catch (_) {}
  }

  function applyPaymentDetails(draft, method) {
    var amount = draft && draft.amount != null ? draft.amount : null;
    var methodName = (method && (method.name || method.symbol)) || (draft && draft.method) || '—';
    setText('axiom-pay-method-name', methodName);
    setText('axiom-pay-amount', amount != null ? money(amount) + '$' : '—');

    var address = (method && method.address) || '';
    setText('axiom-pay-address-text', address || 'Address not configured by admin');
    var addrInput = document.getElementById('axiom-pay-address');
    if (addrInput) addrInput.value = address;

    var network = '';
    if (method) {
      if (method.network) network = method.network;
      else if (method.networks && method.networks.length) network = method.networks.join(', ');
    }
    setText('axiom-pay-network', network ? 'Network: ' + network : '');

    var qr = document.getElementById('axiom-pay-qr');
    var qrEmpty = document.getElementById('axiom-pay-qr-empty');
    var qrUrl = (method && (method.qr_image_url || method.qr_url || method.logo_url)) || '';
    if (qr) {
      if (qrUrl) {
        qr.src = qrUrl;
        qr.style.display = '';
        if (qrEmpty) qrEmpty.style.display = 'none';
      } else {
        qr.style.display = 'none';
        if (qrEmpty) qrEmpty.style.display = '';
      }
    }

    // subtitle lines that mention method
    document.querySelectorAll('[data-axiom-pay-method]').forEach(function (el) {
      el.textContent = methodName;
    });
  }

  async function submitProof() {
    var fileInput = document.getElementById('axiom-pay-proof') || document.querySelector('input[type="file"][name="proof"]') || document.querySelector('input[type="file"]');
    if (!fileInput || !fileInput.files || !fileInput.files[0]) {
      toast('error', 'Please upload payment proof');
      return;
    }
    var draft = null;
    try {
      draft = JSON.parse(sessionStorage.getItem('depositDraft') || 'null');
    } catch (_) {}
    var fd = new FormData();
    fd.append('proof', fileInput.files[0]);
    if (draft) {
      if (draft.amount != null) fd.append('amount', String(draft.amount));
      if (draft.method) fd.append('payment_method', String(draft.method));
    }
    var btn = document.getElementById('axiom-deposit-submit-proof');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API client not ready');
      var res = await client.post('/user/dashboard/savedeposit', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || body.error || 'Submit failed');
        return;
      }
      try {
        sessionStorage.removeItem('depositDraft');
      } catch (_) {}
      toast('success', body.message || 'Deposit submitted for review');
      window.setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 800);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Submit failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Submit Payment Proof';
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
    if (!client) {
      toast('error', 'API client not ready');
      return;
    }
    await loadShell(client);

    var draft = null;
    var method = null;
    try {
      var res = await client.get('/user/dashboard/deposit-draft');
      var body = res.data || {};
      draft = body.draft || null;
      method = body.method || null;
    } catch (_) {}

    if (!draft) {
      try {
        draft = JSON.parse(sessionStorage.getItem('depositDraft') || 'null');
      } catch (_) {}
    }
    if (draft && !method && draft.method) {
      try {
        var mres = await client.get('/user/dashboard/feature/payment-methods');
        var list = (mres.data && mres.data.methods) || [];
        var want = String(draft.method).toLowerCase();
        method =
          list.find(function (m) {
            return String(m.name || '').toLowerCase() === want || String(m.symbol || '').toLowerCase() === want;
          }) || null;
      } catch (_) {}
    }

    if (!draft) {
      toast('error', 'No deposit in progress. Start from the deposit page.');
      window.setTimeout(function () {
        window.location.href = './deposits.html';
      }, 1200);
      return;
    }

    applyPaymentDetails(draft, method);

    var copyBtn = document.getElementById('axiom-pay-copy');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var text = (document.getElementById('axiom-pay-address-text') || {}).textContent || '';
        if (!text || text === '—') return;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () {
            toast('success', 'Address copied');
          });
        } else {
          toast('success', text);
        }
      });
    }

    var proofBtn = document.getElementById('axiom-deposit-submit-proof');
    if (proofBtn) proofBtn.addEventListener('click', submitProof);

    var form = document.getElementById('axiom-pay-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        submitProof();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

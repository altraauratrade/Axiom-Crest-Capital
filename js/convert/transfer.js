/**
 * Axiom Crest Capital — Internal Transfer
 * POST /user/dashboard/feature/transfer
 * Body: { email|username|recipient, amount, password }
 * Shell: GET /user/dashboard + /user/dashboard/notifications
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
    setText('axiom-transfer-available', balStr);
    var avail = document.getElementById('axiom-transfer-available');
    if (avail) avail.textContent = balStr;
    var name = String(user.name || user.username || 'Trader').trim();
    var initial = (name.charAt(0) || 'T').toUpperCase();
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
      el.textContent = name;
    });
    setText('axiom-side-name', name);
    setText('axiom-dropdown-name', name);
    setText('axiom-nav-avatar', initial);
    setText('axiom-side-avatar', initial);
    // Fallback: any large balance under Available Balance card
    var availEl = document.getElementById('axiom-transfer-available');
    if (availEl) availEl.textContent = balStr;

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
      a.className =
        'block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700/50 ' +
        (n.read || n.read_at ? 'opacity-70' : '');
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

  async function onSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var emailEl =
      document.getElementById('axiom-transfer-email') ||
      form.querySelector('[name="email"]') ||
      form.querySelector('input[type="email"]') ||
      form.querySelector('input[name="recipient"]');
    var amountEl =
      document.getElementById('axiom-transfer-amount') ||
      form.querySelector('[name="amount"]') ||
      form.querySelector('input[type="number"]');
    var passwordEl =
      document.getElementById('axiom-transfer-password') ||
      form.querySelector('[name="password"]') ||
      form.querySelector('input[type="password"]');

    var recipient = emailEl ? String(emailEl.value || '').trim() : '';
    var amount = amountEl ? Number(amountEl.value) : 0;
    var password = passwordEl ? String(passwordEl.value || '') : '';

    if (!recipient) return toast('error', 'Recipient email or username is required');
    if (!(amount > 0)) return toast('error', 'Enter a valid amount');
    if (amount < 50) return toast('error', 'Minimum transfer is $50.00');
    if (!password) return toast('error', 'Account password is required');

    var btn = form.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Transferring…';
    }

    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/feature/transfer', {
        email: recipient,
        username: recipient,
        recipient: recipient,
        amount: amount,
        password: password
      });
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || body.error || 'Transfer failed');
        return;
      }
      toast('success', body.message || 'Transfer completed');
      if (body.user) applyShellUser(body.user);
      else await loadShell(client);
      if (form && form.reset) form.reset();
      window.setTimeout(function () {
        if (body.redirect) {
          var r = String(body.redirect);
          if (/accounthistory|history/i.test(r)) window.location.href = './accounthistory.html';
        }
      }, 800);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Transfer failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Transfer';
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
    if (client) await loadShell(client);

    var form =
      document.getElementById('axiom-transfer-form') ||
      document.querySelector('form[data-axiom="transfer"]') ||
      document.querySelector('form[action*="transfer"]') ||
      document.querySelector('form');
    if (form) {
      form.addEventListener('submit', onSubmit);
      // ensure field ids if missing
      var emailEl = form.querySelector('input[type="email"], input[name="email"], input[name="recipient"]');
      if (emailEl && !emailEl.id) emailEl.id = 'axiom-transfer-email';
      var amountEl = form.querySelector('input[name="amount"], input[type="number"]');
      if (amountEl && !amountEl.id) amountEl.id = 'axiom-transfer-amount';
      var passwordEl = form.querySelector('input[type="password"], input[name="password"]');
      if (passwordEl && !passwordEl.id) passwordEl.id = 'axiom-transfer-password';
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

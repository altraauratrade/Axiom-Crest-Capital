/**
 * Axiom Crest Capital — Loan Application (form UI)
 * POST /user/dashboard/loans/store
 *   { amount, duration, facility, income, purpose }
 * Shell: GET /user/dashboard + notifications
 * Does NOT fetch or display admin loan plans on this page.
 */
(function () {
  'use strict';

  function money(v) {
    var n = Number(v) || 0;
    try {
      return '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return '$' + n.toFixed(2);
    }
  }
  function esc(v) {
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
      var a = document.createElement('div');
      a.className = 'px-4 py-3 border-b border-gray-100 dark:border-gray-700 text-sm';
      a.innerHTML =
        '<div class="font-medium text-gray-900 dark:text-white">' +
        esc(n.title || 'Notification') +
        '</div><div class="text-xs text-gray-500">' +
        esc(n.message || n.body || '') +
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

  function val(form, name, id) {
    var el = (id && document.getElementById(id)) || (form && form.querySelector('[name="' + name + '"]'));
    return el ? String(el.value || '').trim() : '';
  }

  async function onSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var amount = Number(val(form, 'amount', 'loan-amount'));
    var duration = val(form, 'duration', 'loan-duration');
    var facility = val(form, 'facility', 'loan-facility');
    var income = val(form, 'income', 'loan-income');
    var purpose = val(form, 'purpose', 'loan-purpose');

    var terms =
      form.querySelector('[name="terms"]') ||
      form.querySelector('input[type="checkbox"]');
    if (terms && !terms.checked) {
      return toast('error', 'Please accept the terms and conditions');
    }
    if (!(amount >= 1000)) return toast('error', 'Minimum loan amount is $1,000');
    if (!duration) return toast('error', 'Select loan duration');
    if (!facility) return toast('error', 'Select credit facility type');
    if (!income) return toast('error', 'Select monthly net income range');
    if (!purpose || purpose.length < 10) {
      return toast('error', 'Purpose must be at least 10 characters');
    }

    var btn =
      form.querySelector('button[type="submit"]') ||
      form.querySelector('button[type="button"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting…';
    }

    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/loans/store', {
        amount: amount,
        duration: Number(duration),
        duration_months: Number(duration),
        facility: facility,
        income: income,
        monthly_income: income,
        purpose: purpose
      });
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || body.error || 'Application failed');
        return;
      }
      toast('success', body.message || 'Application submitted');
      window.setTimeout(function () {
        window.location.href = './viewloan.html';
      }, 900);
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      toast('error', d.message || d.error || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Submit Loan Application';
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
      document.getElementById('axiom-loan-native-form') ||
      document.querySelector('form[data-axiom="loan-apply"]') ||
      document.querySelector('form[action*="loan"]') ||
      document.querySelector('form.p-6');
    if (form) form.addEventListener('submit', onSubmit);

    // Enable submit when terms checked if button starts disabled
    var terms = form && form.querySelector('input[type="checkbox"]');
    var submitBtn = form && form.querySelector('button[type="submit"]');
    if (terms && submitBtn) {
      var sync = function () {
        submitBtn.disabled = !terms.checked;
        if (terms.checked) {
          submitBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        }
      };
      terms.addEventListener('change', sync);
      sync();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

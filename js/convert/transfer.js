/**
 * Axiom Crest Capital — Internal Transfer
 * POST /user/dashboard/feature/transfer
 * Body: { email|username|recipient, amount, password }
 */
(function () {
  'use strict';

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
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  async function onSubmit(e) {
    e.preventDefault();
    var form = e.target;
    var emailEl =
      document.getElementById('axiom-transfer-email') ||
      form.querySelector('[name="email"]');
    var amountEl =
      document.getElementById('axiom-transfer-amount') ||
      form.querySelector('[name="amount"]');
    var passwordEl =
      document.getElementById('axiom-transfer-password') ||
      form.querySelector('[name="password"]');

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
        toast('error', body.message || 'Transfer failed');
        return;
      }
      toast('success', body.message || 'Transfer successful');
      form.reset();
      setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 1000);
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

    var form =
      document.getElementById('axiom-transfer-form') ||
      document.querySelector('form[action="#"]') ||
      document.querySelector('form[action="javascript:void(0)"]');
    // Prefer form that has email + amount + password
    if (!form) {
      document.querySelectorAll('form').forEach(function (f) {
        if (f.querySelector('[name="email"]') && f.querySelector('[name="amount"]') && f.querySelector('[name="password"]')) {
          form = f;
        }
      });
    }
    if (form) form.addEventListener('submit', onSubmit);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/**
 * Axiom Crest Capital — Deposits
 * GET  /user/dashboard/feature/payment-methods
 * POST /user/dashboard/newdeposit { amount, payment_method }
 * POST /user/dashboard/savedeposit (multipart: amount, payment_method, proof)
 */
(function () {
  'use strict';

  var methods = [];
  var draft = null;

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

  function findMethod(name) {
    var n = String(name || '').toLowerCase();
    for (var i = 0; i < methods.length; i++) {
      var m = methods[i];
      if (String(m.name || '').toLowerCase() === n) return m;
      if (String(m.symbol || '').toLowerCase() === n) return m;
    }
    return null;
  }

  function fillMethodSelect() {
    var sel = document.getElementById('axiom-deposit-method');
    if (!sel) {
      sel = document.querySelector('select[name="payment_method"]');
    }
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
          return (
            '<option value="' +
            String(val).replace(/"/g, '&quot;') +
            '">' +
            String(val) +
            (m.network ? ' (' + m.network + ')' : '') +
            '</option>'
          );
        })
        .join('');
  }

  function showStep2(amount, methodName) {
    draft = { amount: amount, method: methodName };
    var panel = document.getElementById('axiom-deposit-step2');
    var info = document.getElementById('axiom-deposit-method-info');
    if (!panel) return;
    panel.classList.remove('hidden');
    var m = findMethod(methodName);
    var lines = [];
    lines.push('<div><strong>Amount:</strong> $' + Number(amount).toFixed(2) + '</div>');
    lines.push('<div><strong>Method:</strong> ' + String(methodName) + '</div>');
    if (m) {
      if (m.address) {
        lines.push(
          '<div class="mt-2"><strong>Pay to address:</strong><br><code class="break-all text-blue-600 dark:text-blue-400">' +
            String(m.address) +
            '</code></div>'
        );
      }
      if (m.network || (m.networks && m.networks.length)) {
        lines.push(
          '<div><strong>Network:</strong> ' +
            String(m.network || (m.networks || []).join(', ')) +
            '</div>'
        );
      }
      if (m.qr_image_url) {
        lines.push(
          '<div class="mt-3"><img src="' +
            String(m.qr_image_url) +
            '" alt="QR" class="max-w-[200px] rounded-lg border border-gray-200"></div>'
        );
      }
    }
    if (info) info.innerHTML = lines.join('');
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function startDeposit(e) {
    if (e) e.preventDefault();
    var form = document.getElementById('axiom-deposit-form') || document.querySelector('form[data-axiom="deposit"]');
    var methodEl =
      document.getElementById('axiom-deposit-method') ||
      (form && form.querySelector('[name="payment_method"]'));
    var amountEl =
      document.getElementById('axiom-deposit-amount') ||
      (form && form.querySelector('[name="amount"]'));
    var method = methodEl ? String(methodEl.value || '').trim() : '';
    var amount = amountEl ? Number(amountEl.value) : 0;
    if (!method) return toast('error', 'Select a payment method');
    if (!(amount >= 10)) return toast('error', 'Minimum deposit is 10');

    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/newdeposit', {
        amount: amount,
        payment_method: method,
        method: method
      });
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Could not start deposit');
      showStep2(body.amount || amount, body.method || method);
      toast('success', 'Deposit started — send funds and upload proof');
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      toast('error', data.message || data.error || err.message || 'Deposit failed');
    }
  }

  async function submitProof() {
    if (!draft) return toast('error', 'Start a deposit first');
    var fileInput = document.getElementById('axiom-deposit-proof');
    var file = fileInput && fileInput.files && fileInput.files[0];
    if (!file) return toast('error', 'Upload payment proof');

    var msg = document.getElementById('axiom-deposit-msg');
    var btn = document.getElementById('axiom-deposit-submit-proof');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting…';
    }
    if (msg) {
      msg.textContent = '';
      msg.className = 'mt-3 text-sm';
    }

    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var fd = new FormData();
      fd.append('amount', String(draft.amount));
      fd.append('payment_method', draft.method);
      fd.append('paymethd_method', draft.method);
      fd.append('proof', file);

      var res = await client.post('/user/dashboard/savedeposit', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      var body = res.data || {};
      if (body.success === false) {
        if (msg) {
          msg.textContent = body.message || 'Submit failed';
          msg.className = 'mt-3 text-sm text-red-500';
        }
        toast('error', body.message || 'Submit failed');
        return;
      }
      if (msg) {
        msg.textContent = body.message || 'Deposit submitted for review';
        msg.className = 'mt-3 text-sm text-green-500';
      }
      toast('success', body.message || 'Deposit submitted for review');
      setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 1200);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      var t = data.message || data.error || err.message || 'Submit failed';
      if (msg) {
        msg.textContent = t;
        msg.className = 'mt-3 text-sm text-red-500';
      }
      toast('error', t);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Submit Deposit Proof';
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
      try {
        var res = await client.get('/user/dashboard/feature/payment-methods');
        methods = (res.data && res.data.methods) || [];
      } catch (_) {
        methods = [];
      }
    }
    fillMethodSelect();

    var form =
      document.getElementById('axiom-deposit-form') ||
      document.querySelector('form[action*="newdeposit"]') ||
      document.querySelector('form[data-axiom="deposit"]');
    if (form) {
      form.addEventListener('submit', startDeposit);
    }

    var proofBtn = document.getElementById('axiom-deposit-submit-proof');
    if (proofBtn) proofBtn.addEventListener('click', submitProof);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

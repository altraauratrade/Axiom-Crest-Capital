/**
 * Axiom Crest Capital — Withdrawals
 * GET  /user/dashboard/feature/payment-methods
 * GET  /user/dashboard (balance)
 * POST /user/dashboard/enter-amount
 * POST /user/dashboard/verify-withdrawal-code
 * POST /user/dashboard/completewithdrawal
 * GET  /user/dashboard/withdrawal-code-session
 */
(function () {
  'use strict';

  var enabledCodes = [];

  function money(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) n = 0;
    try {
      return '$' + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return '$' + n.toFixed(2);
    }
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
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  function setMsg(id, text, ok) {
    var el = document.getElementById(id);
    if (!el) return;
    el.textContent = text || '';
    el.className = 'mt-3 text-sm ' + (ok ? 'text-green-500' : 'text-red-500');
  }

  async function loadBalanceAndMethods() {
    var client = await getClient();
    if (!client) return;

    try {
      var dash = await client.get('/user/dashboard');
      var u = (dash.data && dash.data.user) || {};
      var bal = Number(u.account_bal != null ? u.account_bal : u.balance || 0);
      var el = document.getElementById('axiom-withdraw-balance');
      if (el) el.textContent = money(bal);
    } catch (_) {}

    try {
      var res = await client.get('/user/dashboard/feature/payment-methods');
      var methods = (res.data && res.data.methods) || [];
      var sel = document.getElementById('axiom-withdraw-method');
      if (sel) {
        sel.innerHTML =
          '<option value="">Select method</option>' +
          methods
            .map(function (m) {
              var val = m.name || m.symbol || '';
              return '<option value="' + String(val).replace(/"/g, '&quot;') + '">' + String(val) + '</option>';
            })
            .join('');
        if (!methods.length) {
          sel.innerHTML =
            '<option value="USDT">USDT</option><option value="Bitcoin">Bitcoin</option><option value="Bank Transfer">Bank Transfer</option>';
        }
      }
    } catch (_) {
      var sel2 = document.getElementById('axiom-withdraw-method');
      if (sel2) {
        sel2.innerHTML =
          '<option value="USDT">USDT</option><option value="Bitcoin">Bitcoin</option><option value="Bank Transfer">Bank Transfer</option>';
      }
    }
  }

  function renderCodes(codes) {
    enabledCodes = codes || [];
    var list = document.getElementById('axiom-code-list');
    var panel = document.getElementById('axiom-withdraw-codes');
    if (!list || !panel) return;
    if (!enabledCodes.length) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    list.innerHTML = enabledCodes
      .map(function (c) {
        var idx = c.index != null ? c.index : c;
        var label = c.label || ('Code ' + idx);
        return (
          '<div class="flex flex-col sm:flex-row sm:items-center gap-2" data-code-index="' +
          idx +
          '">' +
          '<label class="text-sm text-gray-600 dark:text-gray-300 sm:w-48">' +
          String(label) +
          '</label>' +
          '<input type="text" maxlength="4" inputmode="numeric" class="axiom-code-input flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm" placeholder="4-digit code">' +
          '<button type="button" class="axiom-verify-code px-3 py-2 rounded-lg text-sm bg-blue-600 text-white">Verify</button>' +
          '<span class="axiom-code-status text-xs text-gray-400"></span></div>'
        );
      })
      .join('');

    list.querySelectorAll('.axiom-verify-code').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var row = btn.closest('[data-code-index]');
        if (!row) return;
        var index = Number(row.getAttribute('data-code-index'));
        var input = row.querySelector('.axiom-code-input');
        var status = row.querySelector('.axiom-code-status');
        verifyCode(index, input ? input.value : '', status, btn);
      });
    });

    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function verifyCode(index, code, statusEl, btn) {
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = '…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/verify-withdrawal-code', {
        index: index,
        code: String(code || '').replace(/\D/g, '').slice(0, 4)
      });
      var body = res.data || {};
      if (body.success === false) {
        if (statusEl) {
          statusEl.textContent = body.message || 'Invalid';
          statusEl.className = 'axiom-code-status text-xs text-red-500';
        }
        return;
      }
      if (statusEl) {
        statusEl.textContent = 'Verified';
        statusEl.className = 'axiom-code-status text-xs text-green-500';
      }
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      if (statusEl) {
        statusEl.textContent = data.message || err.message || 'Failed';
        statusEl.className = 'axiom-code-status text-xs text-red-500';
      }
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Verify';
      }
    }
  }

  async function startWithdraw(e) {
    e.preventDefault();
    var method = (document.getElementById('axiom-withdraw-method') || {}).value || '';
    var amount = Number((document.getElementById('axiom-withdraw-amount') || {}).value || 0);
    var wallet = String((document.getElementById('axiom-withdraw-wallet') || {}).value || '').trim();
    if (!method) return setMsg('axiom-withdraw-msg', 'Select a method', false);
    if (!(amount > 0)) return setMsg('axiom-withdraw-msg', 'Enter a valid amount', false);
    if (!wallet) return setMsg('axiom-withdraw-msg', 'Enter wallet/account details', false);

    setMsg('axiom-withdraw-msg', '', true);
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/enter-amount', {
        amount: amount,
        method: method,
        type: method,
        fees: 0,
        totalDeducted: amount,
        walletAddress: wallet,
        accountNumber: wallet
      });
      var body = res.data || {};
      if (body.success === false) {
        setMsg('axiom-withdraw-msg', body.message || 'Could not start withdrawal', false);
        toast('error', body.message || 'Could not start withdrawal');
        return;
      }

      if (body.requiresCodes) {
        // Load session codes
        try {
          var sess = await client.get('/user/dashboard/withdrawal-code-session');
          var codes = (sess.data && (sess.data.enabledCodes || sess.data.codes)) || [];
          renderCodes(codes);
        } catch (_) {
          // Fallback: try draft from withdrawal-data
          try {
            var wd = await client.get('/user/dashboard/withdrawal-data');
            var draft = (wd.data && wd.data.draft) || {};
            renderCodes(draft.enabledCodes || []);
          } catch (__) {
            renderCodes([{ index: 1, label: 'Withdrawal Code' }]);
          }
        }
        toast('success', 'Enter verification codes to continue');
      } else {
        toast('success', body.message || 'Withdrawal submitted');
        setMsg('axiom-withdraw-msg', body.message || 'Withdrawal submitted', true);
        setTimeout(function () {
          window.location.href = './accounthistory.html';
        }, 1000);
      }
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      var t = data.message || data.error || err.message || 'Withdrawal failed';
      setMsg('axiom-withdraw-msg', t, false);
      toast('error', t);
    }
  }

  async function completeWithdraw() {
    var btn = document.getElementById('axiom-complete-withdraw');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/completewithdrawal', {});
      var body = res.data || {};
      if (body.success === false) {
        setMsg('axiom-code-msg', body.message || 'Could not complete', false);
        toast('error', body.message || 'Could not complete');
        return;
      }
      setMsg('axiom-code-msg', body.message || 'Withdrawal completed', true);
      toast('success', body.message || 'Withdrawal submitted');
      setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 1000);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      setMsg('axiom-code-msg', data.message || err.message || 'Failed', false);
      toast('error', data.message || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Complete Withdrawal';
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

    await loadBalanceAndMethods();

    var form = document.getElementById('axiom-withdraw-form');
    if (form) form.addEventListener('submit', startWithdraw);

    var completeBtn = document.getElementById('axiom-complete-withdraw');
    if (completeBtn) completeBtn.addEventListener('click', completeWithdraw);

    // Resume existing draft session if any
    try {
      var client = await getClient();
      if (client) {
        var wd = await client.get('/user/dashboard/withdrawal-data');
        var draft = (wd.data && wd.data.draft) || null;
        if (draft && Array.isArray(draft.enabledCodes) && draft.enabledCodes.length) {
          renderCodes(draft.enabledCodes);
        }
      }
    } catch (_) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

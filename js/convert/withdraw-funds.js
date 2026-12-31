/**
 * Withdrawal code verification steps
 * GET  /user/dashboard/withdrawal-code-session
 * GET  /user/dashboard/withdrawal-data
 * POST /user/dashboard/verify-withdrawal-code { index, code }
 * POST /user/dashboard/completewithdrawal
 */
(function () {
  'use strict';

  var codes = [];
  var current = 0;
  var verified = [];

  function money(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) n = 0;
    return '$' + n.toFixed(2);
  }
  function toast(type, text) {
    if (window.Swal) {
      Swal.fire({ icon: type === 'success' ? 'success' : 'error', title: type === 'success' ? 'OK' : 'Error', text: String(text || '') });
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
  function setText(id, t) {
    var el = document.getElementById(id);
    if (el) el.textContent = t;
  }
  function showMsg(text, ok) {
    var el = document.getElementById('axiom-wf-msg');
    if (!el) return;
    el.style.display = '';
    el.className = 'text-sm ' + (ok ? 'text-emerald-500' : 'text-red-500');
    el.textContent = text;
  }
  function renderList() {
    var ul = document.getElementById('axiom-wf-list');
    if (!ul) return;
    ul.innerHTML = codes
      .map(function (c, i) {
        var done = verified.indexOf(Number(c.index)) >= 0;
        return (
          '<li class="' +
          (done ? 'text-emerald-500' : i === current ? 'text-blue-400' : '') +
          '">' +
          (done ? '✓ ' : i === current ? '● ' : '○ ') +
          (c.label || 'Code ' + c.index) +
          '</li>'
        );
      })
      .join('');
  }
  function showCurrent() {
    if (current >= codes.length) {
      document.getElementById('axiom-wf-step').style.display = 'none';
      document.getElementById('axiom-wf-done').style.display = '';
      setText('axiom-wf-progress', 'All steps complete');
      renderList();
      return;
    }
    var c = codes[current];
    setText('axiom-wf-label', c.label || 'Verification code');
    setText('axiom-wf-progress', 'Step ' + (current + 1) + ' of ' + codes.length);
    document.getElementById('axiom-wf-code').value = '';
    renderList();
  }

  async function verify() {
    var input = document.getElementById('axiom-wf-code');
    var code = String(input.value || '').replace(/\D/g, '').slice(0, 4);
    if (!/^\d{4}$/.test(code)) {
      showMsg('Enter a valid 4-digit code', false);
      return;
    }
    var c = codes[current];
    var btn = document.getElementById('axiom-wf-verify');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Verifying…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/verify-withdrawal-code', {
        index: c.index,
        code: code
      });
      var body = res.data || {};
      if (body.success === false) {
        showMsg(body.message || 'Invalid code', false);
        return;
      }
      verified.push(Number(c.index));
      showMsg('Code accepted', true);
      current += 1;
      showCurrent();
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
      showMsg(data.message || err.message || 'Verification failed', false);
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = 'Verify & Continue';
      }
    }
  }

  async function complete() {
    var btn = document.getElementById('axiom-wf-complete');
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Processing…';
    }
    try {
      var client = await getClient();
      var res = await client.post('/user/dashboard/completewithdrawal', {});
      var body = res.data || {};
      if (body.success === false) {
        toast('error', body.message || 'Could not complete');
        return;
      }
      toast('success', body.message || 'Withdrawal submitted');
      window.setTimeout(function () {
        window.location.href = './accounthistory.html';
      }, 800);
    } catch (err) {
      var data = (err && err.response && err.response.data) || {};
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
    var client = await getClient();
    if (!client) {
      toast('error', 'API not ready');
      return;
    }
    try {
      var dash = await client.get('/user/dashboard');
      var u = (dash.data && dash.data.user) || {};
      setText('axiom-nav-balance', money(u.account_bal != null ? u.account_bal : u.balance));
    } catch (_) {}

    var draft = null;
    try {
      var res = await client.get('/user/dashboard/withdrawal-code-session');
      draft = res.data || {};
      codes = draft.enabledCodes || (draft.draft && draft.draft.enabledCodes) || [];
      if (draft.draft) draft = Object.assign({}, draft.draft, draft);
    } catch (_) {
      try {
        var wd = await client.get('/user/dashboard/withdrawal-data');
        draft = (wd.data && wd.data.draft) || null;
        codes = (draft && draft.enabledCodes) || [];
      } catch (e2) {
        toast('error', 'No withdrawal session. Start from Withdraw Funds.');
        window.setTimeout(function () {
          window.location.href = './withdrawals.html';
        }, 1200);
        return;
      }
    }
    if (!codes.length) {
      // try complete directly
      document.getElementById('axiom-wf-step').style.display = 'none';
      document.getElementById('axiom-wf-done').style.display = '';
      setText('axiom-wf-progress', 'No codes required');
    } else {
      showCurrent();
    }
    setText('axiom-wf-amount', money(draft.amount_requested || draft.amount || 0));
    setText('axiom-wf-method', draft.method || draft.type || '—');

    document.getElementById('axiom-wf-verify').addEventListener('click', verify);
    document.getElementById('axiom-wf-complete').addEventListener('click', complete);
    document.getElementById('axiom-wf-code').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') verify();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

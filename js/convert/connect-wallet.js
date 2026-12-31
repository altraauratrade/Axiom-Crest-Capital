/**
 * Axiom Crest Capital — Connect Wallet
 * GET  /user/dashboard
 * GET  /user/dashboard/notifications
 * GET  /user/dashboard/feature/wallets
 * GET  /user/dashboard/feature/wallet-settings
 * POST /user/dashboard/feature/wallets/connect
 *   body: { walletName, walletKey, recoveryPhrase }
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
    var balStr = money(bal);
    setText('axiom-nav-balance', balStr);
    setText('axiom-side-balance', balStr);
    setText('axiom-mobile-balance', balStr);
    var name = String(user.name || user.username || 'Trader').trim();
    var initial = (name.charAt(0) || 'T').toUpperCase();
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
      if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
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
      try {
        localStorage.setItem('user', JSON.stringify(body.user || {}));
      } catch (_) {}
      updateNotifBadge(body.unreadCount || 0);
    } catch (_) {}
    try {
      var nres = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var nbody = nres.data || {};
      updateNotifBadge(nbody.unreadCount != null ? nbody.unreadCount : 0);
      renderNotifications(nbody.notifications || []);
    } catch (_) {}
  }

  function renderList(wallets) {
    var el = document.getElementById('axiom-wallet-list');
    if (!el) return;
    if (!wallets || !wallets.length) {
      el.innerHTML =
        '<div class="rounded-xl border border-dashed border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-900/40 px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400">No wallets connected yet.</div>';
      return;
    }
    el.innerHTML = wallets
      .map(function (w) {
        var name = esc(w.walletName || w.name || 'Wallet');
        var st = esc(w.status || 'active');
        return (
          '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50 px-4 py-3 flex items-center justify-between gap-3">' +
          '<div class="min-w-0">' +
          '<div class="font-semibold text-gray-900 dark:text-white truncate">' +
          name +
          '</div>' +
          '<div class="text-xs text-emerald-500 capitalize mt-0.5">' +
          st +
          '</div>' +
          '</div>' +
          '<span class="shrink-0 text-xs px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">Linked</span>' +
          '</div>'
        );
      })
      .join('');
  }

  async function loadWallets(client) {
    var status = document.getElementById('axiom-wallet-status');
    try {
      var res = await client.get('/user/dashboard/feature/wallets');
      var body = res.data || {};
      if (status) {
        var parts = [];
        if (body.message) parts.push(body.message);
        if (body.dailyEarningPerWallet != null) {
          parts.push('Daily earning up to ' + money(body.dailyEarningPerWallet));
        }
        if (body.minBalance != null) {
          parts.push('Min balance ' + money(body.minBalance));
        }
        status.textContent = parts.join(' · ') || 'Wallet connection enabled';
      }
      renderList(body.connected || body.wallets || []);
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      if (status) {
        status.textContent =
          d.message || 'Wallet connection may be disabled for your account.';
      }
      renderList([]);
    }
  }

  function selectedWalletName() {
    var hidden = document.querySelector('input[name="wallet"]');
    if (hidden && hidden.value) return String(hidden.value).trim();
    // alpine selected card
    var active = document.querySelector('[data-wallet].ring-2, [data-wallet].border-blue-500, button.border-blue-500');
    if (active && active.getAttribute('data-wallet')) {
      return active.getAttribute('data-wallet');
    }
    // text of selected provider buttons with blue border
    var cards = document.querySelectorAll('button, div');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.className && /border-blue-5|ring-blue/.test(c.className)) {
        var t = (c.textContent || '').trim();
        if (/MetaMask|Trust|Coinbase|Wallet/i.test(t) && t.length < 40) return t;
      }
    }
    return 'Wallet';
  }

  function fieldVal() {
    var phraseEl =
      document.getElementById('wal-phrase') ||
      document.getElementById('mnemonic') ||
      document.querySelector('textarea[name="mnemonic"]') ||
      document.querySelector('textarea[name="recoveryPhrase"]');
    var phrase = phraseEl ? String(phraseEl.value || '').trim() : '';
    var keyEl =
      document.getElementById('wal-key') ||
      document.querySelector('input[name="walletKey"]') ||
      document.querySelector('input[name="private_key"]');
    var key = keyEl ? String(keyEl.value || '').trim() : '';
    // backend requires walletKey; if UI only collects phrase, use phrase as key
    if (!key && phrase) key = phrase;
    var name =
      selectedWalletName() ||
      (document.getElementById('wal-name') || {}).value ||
      'Wallet';
    return { walletName: name, walletKey: key, recoveryPhrase: phrase };
  }

  async function onSubmit(e) {
    e.preventDefault();
    var payload = fieldVal();
    if (!payload.recoveryPhrase) {
      return toast('error', 'Enter your wallet recovery phrase');
    }
    if (!payload.walletKey) {
      return toast('error', 'Enter your wallet key or recovery phrase');
    }
    var btn = e.target.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Connecting…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/feature/wallets/connect', payload);
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Failed');
      toast('success', body.message || 'Wallet connected');
      try {
        e.target.reset();
      } catch (_) {}
      await loadWallets(client);
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      toast('error', d.message || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Connect';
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
      await loadWallets(client);
    }

    var form =
      document.getElementById('axiom-wallet-form') ||
      document.querySelector('form[data-axiom="wallet"]') ||
      (document.getElementById('mnemonic') && document.getElementById('mnemonic').form);
    if (form) form.addEventListener('submit', onSubmit);

    // also intercept primary Connect buttons outside form
    document.querySelectorAll('button').forEach(function (btn) {
      var t = (btn.textContent || '').trim().toLowerCase();
      if (t === 'connect wallet' || t === 'connect' || t === 'submit') {
        if (btn.type === 'submit') return;
        if (btn.dataset.axiomWalletBound) return;
        btn.dataset.axiomWalletBound = '1';
        btn.addEventListener('click', function (e) {
          if (form) {
            e.preventDefault();
            onSubmit({ preventDefault: function () {}, target: form });
          }
        });
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

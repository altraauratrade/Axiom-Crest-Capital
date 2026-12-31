/**
 * Axiom Crest Capital — Referral Program (referuser)
 * GET  /user/dashboard
 * GET  /user/dashboard/notifications
 * GET  /user/dashboard/feature/account-settings  → profile.ref_link, profile.ref_bonus
 * GET  /user/dashboard/feature/profile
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

  function buildRefLink(user) {
    if (!user) return '';
    if (user.ref_link) return String(user.ref_link);
    var base = (window.location && window.location.origin) || '';
    var code = user.username || user.ref_code || user._id || '';
    return base + '/register.html?ref=' + encodeURIComponent(code);
  }

  function setLinkInputs(link) {
    var ids = ['axiom-ref-link', 'axiom-ref-link-main'];
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = link || '';
    });
    // any other readonly text inputs that look like referral URLs
    document.querySelectorAll('input[readonly]').forEach(function (el) {
      var v = String(el.value || '');
      if (!v || /ref|refer|register/i.test(v) || /apexassetshereroi/i.test(v)) {
        if (el.id === 'axiom-ref-link' || el.id === 'axiom-ref-link-main' || !el.id) {
          el.value = link || '';
        }
      }
    });
  }

  function setBonus(amount) {
    var b = document.getElementById('axiom-ref-bonus');
    if (b) b.textContent = money(amount);
    // update visible bonus figures that are still $0.00 near referral section when marked
    document.querySelectorAll('[data-axiom="ref-bonus"]').forEach(function (el) {
      el.textContent = money(amount);
    });
  }

  function wireCopy() {
    function doCopy(input) {
      if (!input) return;
      input.select();
      input.setSelectionRange(0, 99999);
      try {
        navigator.clipboard.writeText(input.value);
      } catch (_) {
        try {
          document.execCommand('copy');
        } catch (_2) {}
      }
    }
    var copy = document.getElementById('axiom-ref-copy') || document.getElementById('axiom-ref-copy-main');
    if (copy) {
      copy.addEventListener('click', function (e) {
        e.preventDefault();
        var input =
          document.getElementById('axiom-ref-link-main') ||
          document.getElementById('axiom-ref-link');
        doCopy(input);
        var prev = copy.textContent;
        copy.textContent = 'Copied';
        setTimeout(function () {
          copy.textContent = prev || 'Copy';
        }, 1500);
      });
    }
    // generic Copy buttons near referral inputs
    document.querySelectorAll('button').forEach(function (btn) {
      var t = (btn.textContent || '').trim().toLowerCase();
      if (t === 'copy' || t === 'copy link') {
        if (btn.dataset.axiomCopyBound) return;
        btn.dataset.axiomCopyBound = '1';
        btn.addEventListener('click', function (e) {
          e.preventDefault();
          var wrap = btn.closest('div');
          var input = wrap ? wrap.querySelector('input') : null;
          if (!input) {
            input =
              document.getElementById('axiom-ref-link-main') ||
              document.getElementById('axiom-ref-link');
          }
          doCopy(input);
          var prev = btn.textContent;
          btn.textContent = 'Copied';
          setTimeout(function () {
            btn.textContent = prev;
          }, 1500);
        });
      }
    });
  }

  async function init() {
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    var client = await getClient();
    var user = null;
    try {
      user = window.getCurrentUser
        ? window.getCurrentUser()
        : JSON.parse(localStorage.getItem('user') || 'null');
    } catch (_) {}

    var link = '';
    var bonus = 0;

    if (client) {
      await loadShell(client);
      try {
        var res = await client.get('/user/dashboard/feature/account-settings');
        var body = res.data || {};
        var profile = body.profile || body.user || {};
        if (profile && (profile.username || profile.name || profile.ref_link)) {
          user = Object.assign({}, user || {}, profile);
        }
        link = (profile && profile.ref_link) || '';
        bonus = Number((profile && (profile.ref_bonus != null ? profile.ref_bonus : profile.bonus)) || 0);
      } catch (_) {}
      if (!link) {
        try {
          var pres = await client.get('/user/dashboard/feature/profile');
          if (pres.data && pres.data.user) {
            user = Object.assign({}, user || {}, pres.data.user);
            link = pres.data.user.ref_link || '';
            if (pres.data.user.ref_bonus != null) bonus = Number(pres.data.user.ref_bonus);
          }
        } catch (_2) {}
      }
    }

    if (!link) link = buildRefLink(user);
    if (user) applyShellUser(user);

    setLinkInputs(link);
    setBonus(bonus);
    var codeEl = document.getElementById('axiom-ref-code');
    if (codeEl && user) codeEl.textContent = user.username || user.ref_code || '—';
    wireCopy();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

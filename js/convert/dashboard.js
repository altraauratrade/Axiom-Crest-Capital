/**
 * Axiom Crest Capital — User Dashboard (Project 2 UI)
 * Loads /user/dashboard + notifications and fills:
 * Account Balance, Total Profit, Total Deposit, Total Withdrawal, Bonus,
 * verification status, notifications badge/list, admin banner.
 */
(function () {
  'use strict';

  function money(value, code) {
    var n = Number(value);
    if (!Number.isFinite(n)) n = 0;
    var symbol = '$';
    var c = String(code || 'USD').toUpperCase();
    if (c === 'EUR') symbol = '€';
    else if (c === 'GBP') symbol = '£';
    else if (c === 'NGN') symbol = '₦';
    else if (c && c !== 'USD' && c !== '$') symbol = c + ' ';
    try {
      return symbol + n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return symbol + n.toFixed(2);
    }
  }

  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }

  function verificationLabel(status) {
    var s = String(status || 'not_verified').toLowerCase();
    if (s === 'verified') return 'Verified';
    if (s === 'pending') return 'Pending';
    return 'Unverified';
  }

  function verificationClasses(status) {
    var s = String(status || 'not_verified').toLowerCase();
    if (s === 'verified') {
      return 'inline-flex items-center px-2 py-1 text-xs rounded-full bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400';
    }
    if (s === 'pending') {
      return 'inline-flex items-center px-2 py-1 text-xs rounded-full bg-yellow-50 dark:bg-yellow-900/20 text-yellow-600 dark:text-yellow-400';
    }
    return 'inline-flex items-center px-2 py-1 text-xs rounded-full bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 animate-pulse';
  }

  async function getClient() {
    if (window.api) return window.api;
    if (typeof window.waitForApi === 'function') return await window.waitForApi(8000);
    return new Promise(function (resolve) {
      window.addEventListener('api-ready', function () { resolve(window.api); }, { once: true });
      setTimeout(function () { resolve(window.api || null); }, 8000);
    });
  }

  function applyUser(user, overview) {
    if (!user) return;
    var code = user.currency_code || 'USD';
    var bal = money(user.account_bal != null ? user.account_bal : user.balance, code);
    var profit = money(
      overview && overview.total_pnl != null ? overview.total_pnl : user.profit != null ? user.profit : user.roi,
      code
    );
    var deposited = money(overview && overview.deposited != null ? overview.deposited : 0, code);
    var withdrawn = money(overview && overview.withdrawn != null ? overview.withdrawn : 0, code);
    var bonus = money(user.bonus != null ? user.bonus : 0, code);

    setText('axiom-nav-balance', bal);
    setText('axiom-side-balance', bal);
    setText('axiom-stat-profit', profit);
    setText('axiom-stat-deposit', deposited);
    setText('axiom-stat-withdrawal', withdrawn);
    setText('axiom-stat-bonus', bonus);

    // Fallback: any remaining plain $0.00 near labels if IDs missed
    fillByLabel('Account Balance', bal);
    fillByLabel('Total Profit', profit);
    fillByLabel('Total Deposit', deposited);
    fillByLabel('Total Withdrawal', withdrawn);
    fillByLabel('Bonus', bonus);

    var name = user.name || user.username || 'Trader';
    setText('axiom-user-name', name);

    // Profile dropdown / sidebar name nodes without icons
    document.querySelectorAll('nav .font-medium, aside .font-medium, .relative .font-medium').forEach(function (el) {
      if (el.id === 'axiom-user-name') return;
      if (el.querySelector('svg,img,i')) return;
      var t = (el.textContent || '').trim();
      if (!t || t.length > 40) return;
      if (/dashboard|settings|logout|deposit|withdraw|profile/i.test(t)) return;
      // likely a name/email placeholder in profile menu
      if (el.closest('[x-data*="dropdownOpen"]') || el.closest('.relative')) {
        if (/@/.test(t) || t.split(' ').length <= 4) {
          // keep email if it looks like email and we have user.email
          if (/@/.test(t) && user.email) el.textContent = user.email;
          else if (!/@/.test(t)) el.textContent = name;
        }
      }
    });

    // KYC status
    var kyc = document.getElementById('axiom-kyc-status');
    if (kyc) {
      var label = verificationLabel(user.verificationStatus);
      kyc.textContent = label;
      var wrap = kyc.closest('div.inline-flex') || kyc.parentElement;
      if (wrap) wrap.className = verificationClasses(user.verificationStatus);
    }

    renderBanner(user);
  }

  function fillByLabel(label, value) {
    var nodes = document.querySelectorAll('span, div, p, h3');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if ((el.textContent || '').trim() !== label) continue;
      var card = el.closest('.rounded-2xl, .rounded-xl, .rounded-lg') || el.parentElement;
      if (!card) continue;
      var valueEl =
        card.querySelector('[id^="axiom-stat-"]') ||
        card.querySelector('h3 span') ||
        card.querySelector('h3');
      if (valueEl && !valueEl.querySelector('svg')) {
        valueEl.textContent = value;
      }
      break;
    }
  }

  function renderBanner(user) {
    var root = document.getElementById('axiom-dashboard-banner');
    var inner = document.getElementById('axiom-dashboard-banner-inner');
    var text = document.getElementById('axiom-dashboard-banner-text');
    var closeBtn = document.getElementById('axiom-dashboard-banner-close');
    if (!root || !inner || !text) return;

    var banner = user.dashboardBanner || {};
    var enabled = Boolean(banner.enabled) && String(banner.message || '').trim();
    var dismissed = Boolean(user.verificationBannerDismissed);

    // Also show verification prompt if not verified and not dismissed
    var status = String(user.verificationStatus || 'not_verified').toLowerCase();
    var showVerifyHint = status !== 'verified' && !dismissed;

    if (enabled) {
      root.classList.remove('hidden');
      text.textContent = banner.message;
      var type = String(banner.type || 'warning').toLowerCase();
      var palette = {
        warning: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-200',
        danger: 'border-red-500/40 bg-red-500/10 text-red-200',
        info: 'border-blue-500/40 bg-blue-500/10 text-blue-200',
        success: 'border-green-500/40 bg-green-500/10 text-green-200'
      };
      inner.className =
        'rounded-xl border px-4 py-3 text-sm flex items-start gap-3 ' +
        (palette[type] || palette.warning);
    } else if (showVerifyHint) {
      root.classList.remove('hidden');
      text.innerHTML =
        'Your account is <strong>' +
        verificationLabel(status) +
        '</strong>. Complete verification to unlock full features. ' +
        '<a href="./verify-account.html" class="underline text-blue-400 hover:text-blue-300">Verify now</a>';
      inner.className =
        'rounded-xl border border-yellow-500/40 bg-yellow-500/10 text-yellow-100 px-4 py-3 text-sm flex items-start gap-3';
    } else {
      root.classList.add('hidden');
    }

    if (closeBtn && !closeBtn.__axiomBound) {
      closeBtn.__axiomBound = true;
      closeBtn.addEventListener('click', async function () {
        root.classList.add('hidden');
        try {
          var client = await getClient();
          if (client) await client.post('/user/dashboard/verification-banner/dismiss');
        } catch (_) {}
      });
    }
  }

  function updateNotifBadge(count) {
    var badge = document.getElementById('axiom-notif-badge');
    if (!badge) {
      // fallback: first red rounded-full in notification button
      var btn = document.querySelector('button[class*="relative"] svg.lucide-bell');
      if (btn) {
        badge = btn.parentElement && btn.parentElement.querySelector('span.absolute');
      }
    }
    if (!badge) return;
    var n = Number(count) || 0;
    if (n > 0) {
      badge.style.display = '';
      badge.textContent = String(n > 99 ? '99+' : n);
    } else {
      badge.style.display = 'none';
      badge.textContent = '0';
    }

    // header count inside dropdown title if present
    document.querySelectorAll('h3').forEach(function (h) {
      if (!/Notifications/i.test(h.textContent || '')) return;
      var span = h.querySelector('span');
      if (span && /rounded-full/.test(span.className || '')) {
        if (n > 0) {
          span.style.display = '';
          span.textContent = String(n);
        } else {
          span.style.display = 'none';
        }
      }
    });
  }

  function formatTime(iso) {
    try {
      var d = new Date(iso);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString();
    } catch (_) {
      return '';
    }
  }

  function renderNotifications(list) {
    var container = document.getElementById('axiom-notif-list');
    if (!container) {
      // find overflow-y-auto inside notification panel
      document.querySelectorAll('[x-show*="notificationOpen"], [x-show="notificationOpen"]').forEach(function (panel) {
        var scroll = panel.querySelector('.overflow-y-auto, .max-h-64, .max-h-80, .max-h-96');
        if (scroll) container = scroll;
      });
    }
    if (!container) return;

    container.innerHTML = '';
    if (!list || !list.length) {
      var empty = document.createElement('div');
      empty.className = 'px-4 py-6 text-center text-sm text-gray-500 dark:text-gray-400';
      empty.textContent = 'No notifications yet';
      container.appendChild(empty);
      return;
    }

    list.forEach(function (n) {
      var a = document.createElement('a');
      a.href = n.action_url || '#';
      a.className =
        'block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700/50 transition-colors ' +
        (n.read ? 'opacity-70' : '');
      a.innerHTML =
        '<div class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div>' +
        '<div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">' +
        escapeHtml(n.message || '') +
        '</div>' +
        '<div class="text-[11px] text-gray-400 mt-1">' +
        escapeHtml(formatTime(n.time)) +
        '</div>';
      a.addEventListener('click', async function (ev) {
        if (n.id && !n.read) {
          try {
            var client = await getClient();
            if (client) {
              var res = await client.post('/user/dashboard/notifications/' + encodeURIComponent(n.id) + '/read');
              if (res.data && res.data.unreadCount != null) updateNotifBadge(res.data.unreadCount);
            }
          } catch (_) {}
        }
        if (!n.action_url || n.action_url === '#') ev.preventDefault();
      });
      container.appendChild(a);
    });
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function loadNotifications(client) {
    try {
      var res = await client.get('/user/dashboard/notifications', { params: { limit: 15 } });
      var body = res.data || {};
      updateNotifBadge(body.unreadCount || 0);
      renderNotifications(body.notifications || []);
    } catch (e) {
      try {
        var res2 = await client.get('/user/dashboard/notifications/unread');
        var body2 = res2.data || {};
        updateNotifBadge(body2.count || body2.unreadCount || 0);
        renderNotifications(body2.notifications || []);
      } catch (_) {
        updateNotifBadge(0);
      }
    }
  }

  async function loadDashboard() {
    var client = await getClient();
    if (!client) {
      console.error('Dashboard: API client not ready');
      return;
    }

    // Ensure auth
    try {
      if (typeof window.requireAuthPage === 'function') {
        var ok = await window.requireAuthPage();
        if (!ok) return;
      }
    } catch (_) {}

    try {
      var res = await client.get('/user/dashboard');
      var body = res.data || {};
      if (!body.success && !body.user) {
        console.error('Dashboard load failed', body);
        return;
      }
      var user = body.user || {};
      try {
        localStorage.setItem('user', JSON.stringify(user));
      } catch (_) {}
      applyUser(user, body.overview || {});
      updateNotifBadge(body.unreadCount || 0);
    } catch (err) {
      console.error('Dashboard error', err);
      if (err && err.response && err.response.status === 401) {
        window.location.href = '../login.html';
        return;
      }
    }

    await loadNotifications(client);
  }

  function onReady(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn);
    else fn();
  }

  onReady(function () {
    loadDashboard();
  });

  window.refreshDashboard = loadDashboard;
  window.refreshDashOverview = loadDashboard;
})();

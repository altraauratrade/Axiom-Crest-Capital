/**
 * Axiom Crest Capital — User Dashboard
 * - Balance (nav, mobile, sidebar, main card)
 * - Welcome name
 * - Total Profit / Deposit / Withdrawal / Bonus
 * - Notifications bell + list
 * - Banner / KYC
 * - Quick Trade form → same API as Live Markets (feature/trades)
 *
 * Numbers logic (from GET /user/dashboard):
 * - Account Balance: user.account_bal (or user.balance) — set by deposits,
 *   withdrawals, trades, investments, and admin top-up
 * - Total Profit: overview.total_pnl = sum of closed trade profit_loss;
 *   falls back to user.profit / user.roi (admin can top-up "Profit")
 * - Total Deposit: sum of processed deposits (excludes loan repayments)
 * - Total Withdrawal: sum of processed withdrawals
 * - Bonus: user.bonus (admin can credit via top-up type Bonus)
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

  function setAllBalances(bal) {
    setText('axiom-nav-balance', bal);
    setText('axiom-side-balance', bal);
    setText('axiom-mobile-balance', bal);
    setText('balanceAmount', bal);
    setText('hiddenBalance', bal);
    setText('axiom-main-balance', bal);

    // Any other explicit balance chips in header (mobile top bar)
    document.querySelectorAll('[data-axiom-balance], #balanceAmount, #hiddenBalance').forEach(function (el) {
      el.textContent = bal;
    });

    // Header "ACCOUNT BALANCE" card value if present without id
    document.querySelectorAll('div, span, p').forEach(function (el) {
      var t = (el.textContent || '').trim();
      if (t !== 'ACCOUNT BALANCE' && t !== 'Account Balance') return;
      var card = el.closest('div');
      if (!card) return;
      var val = card.parentElement && card.parentElement.querySelector('.font-bold, .text-lg, .text-xl, .text-2xl');
      if (val && !val.id && !val.querySelector('svg') && val !== el) {
        // only if it looks like a money display
        var vt = (val.textContent || '').trim();
        if (/^\$?[\d,]+\.?\d*$/.test(vt) || vt === '$0.00' || !val.id) {
          if (!val.id || val.id.indexOf('axiom') === 0 || val.id === 'balanceAmount') {
            val.textContent = bal;
          }
        }
      }
    });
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

  function fillByLabel(label, value) {
    var nodes = document.querySelectorAll('span, div, p, h2, h3, h4, label');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if ((el.textContent || '').trim() !== label) continue;
      var card = el.closest('.rounded-2xl, .rounded-xl, .rounded-lg, [class*="col-span"]') || el.parentElement;
      if (!card) continue;
      var valueEl =
        card.querySelector('[id^="axiom-stat-"]') ||
        card.querySelector('h3 span') ||
        card.querySelector('h3') ||
        card.querySelector('.text-2xl, .text-3xl, .text-xl, .font-bold');
      if (valueEl && !valueEl.querySelector('svg')) {
        valueEl.textContent = value;
      }
      break;
    }
  }

  function applyUser(user, overview) {
    if (!user) return;
    var code = user.currency_code || 'USD';

    var balNum = user.account_bal != null ? user.account_bal : user.balance;
    var bal = money(balNum, code);

    // Profit: prefer overview trade PnL; else stored user.profit/roi (admin-adjustable)
    var profitNum =
      overview && overview.total_pnl != null
        ? overview.total_pnl
        : user.profit != null
          ? user.profit
          : user.roi;
    var profit = money(profitNum, code);

    var deposited = money(overview && overview.deposited != null ? overview.deposited : 0, code);
    var withdrawn = money(overview && overview.withdrawn != null ? overview.withdrawn : 0, code);
    var bonus = money(user.bonus != null ? user.bonus : 0, code);

    setAllBalances(bal);
    setText('axiom-stat-profit', profit);
    setText('axiom-stat-deposit', deposited);
    setText('axiom-stat-withdrawal', withdrawn);
    setText('axiom-stat-bonus', bonus);

    fillByLabel('Account Balance', bal);
    fillByLabel('Total Profit', profit);
    fillByLabel('Total Deposit', deposited);
    fillByLabel('Total Withdrawal', withdrawn);
    fillByLabel('Bonus', bonus);

    var name = String(user.name || user.username || 'Trader').trim();
    var initial = (name.charAt(0) || 'T').toUpperCase();

    // Welcome heading only (page title) — not duplicated into the top bar
    setText('axiom-welcome-name', name);
    setText('axiom-user-name', name);

    // Named profile labels (sidebar + desktop dropdown). Nav button keeps
    // name hidden on small screens via existing `hidden sm:block`.
    document.querySelectorAll('.axiom-profile-name').forEach(function (el) {
      el.textContent = name;
    });
    setText('axiom-side-name', name);
    setText('axiom-dropdown-name', name);

    // Avatar circles: first letter only (never full name)
    setText('axiom-nav-avatar', initial);
    setText('axiom-side-avatar', initial);

    // Dropdown email line if present
    document.querySelectorAll('#axiom-dropdown-name').forEach(function (el) {
      var emailLine = el.parentElement && el.parentElement.parentElement
        ? el.parentElement.parentElement.querySelector('.text-xs')
        : null;
      // leave "Trading Account" subtitle as-is
    });

    var kyc = document.getElementById('axiom-kyc-status');
    if (kyc) {
      kyc.textContent = verificationLabel(user.verificationStatus || user.account_verify);
      var wrap = kyc.closest('div.inline-flex') || kyc.parentElement;
      if (wrap) wrap.className = verificationClasses(user.verificationStatus || user.account_verify);
    }

    renderBanner(user);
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
    var status = String(user.verificationStatus || user.account_verify || 'not_verified').toLowerCase();
    if (status === 'not verified') status = 'not_verified';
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
        'Your account is <strong>Unverified</strong>. Complete verification to unlock full features. ' +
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
    var n = Number(count) || 0;
    var badge = document.getElementById('axiom-notif-badge');
    if (badge) {
      if (n > 0) {
        badge.style.display = '';
        badge.textContent = String(n > 99 ? '99+' : n);
      } else {
        badge.style.display = 'none';
        badge.textContent = '0';
      }
    }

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

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderNotifications(list) {
    var container = document.getElementById('axiom-notif-list');
    if (!container) {
      document.querySelectorAll('[x-show="notificationOpen"]').forEach(function (panel) {
        var scroll = panel.querySelector('.overflow-y-auto, .max-h-64, .max-h-80, .max-h-96, [class*="max-h-"]');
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
      var href = n.action_url || n.url || '#';
      // normalize absolute foreign urls to local
      if (/apexassetshereroi|legend-capital/i.test(href)) {
        href = '#';
      }
      a.href = href;
      a.className =
        'block px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700/50 border-b border-gray-100 dark:border-gray-700/50 transition-colors ' +
        (n.read || n.read_at ? 'opacity-70' : '');
      a.innerHTML =
        '<div class="text-sm font-medium text-gray-900 dark:text-white">' +
        escapeHtml(n.title || 'Notification') +
        '</div>' +
        '<div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-2">' +
        escapeHtml(n.message || n.body || '') +
        '</div>' +
        '<div class="text-[11px] text-gray-400 mt-1">' +
        escapeHtml(formatTime(n.createdAt || n.time || n.created_at)) +
        '</div>';

      a.addEventListener('click', async function (ev) {
        if (!n.read && !n.read_at && n._id) {
          try {
            var client = await getClient();
            if (client) {
              var res = await client.post(
                '/user/dashboard/notifications/' + encodeURIComponent(n._id || n.id) + '/read'
              );
              if (res.data && res.data.unreadCount != null) updateNotifBadge(res.data.unreadCount);
            }
          } catch (_) {}
        }
        if (!href || href === '#') ev.preventDefault();
      });
      container.appendChild(a);
    });
  }

  async function loadNotifications(client) {
    try {
      var res = await client.get('/user/dashboard/notifications', { params: { limit: 20 } });
      var body = res.data || {};
      updateNotifBadge(body.unreadCount || 0);
      renderNotifications(body.notifications || body.data || []);
    } catch (e) {
      try {
        var res2 = await client.get('/user/dashboard/notifications/unread');
        var body2 = res2.data || {};
        updateNotifBadge(body2.count || body2.unreadCount || 0);
        renderNotifications(body2.notifications || []);
      } catch (_) {
        updateNotifBadge(0);
        renderNotifications([]);
      }
    }
  }

  function parseDurationMinutes(raw) {
    var s = String(raw || '').trim();
    var m = s.match(/(\d+)/);
    if (!m) return 5;
    var n = Number(m[1]);
    if (/hour/i.test(s)) return n * 60;
    if (/day/i.test(s)) return n * 60 * 24;
    return n; // minutes
  }

  async function loadTradeAssets(client) {
    var select = document.querySelector('#createTrade select[name="asset"], #createTrade select#asset, #createTrade select');
    // Prefer select that has asset options - the one near asset-logo
    var logo = document.getElementById('asset-logo-display');
    if (logo) {
      var form = document.getElementById('createTrade');
      if (form) {
        var sels = form.querySelectorAll('select');
        for (var i = 0; i < sels.length; i++) {
          if (sels[i].id === 'leverage' || sels[i].id === 'expire' || sels[i].name === 'leverage' || sels[i].name === 'expire') continue;
          select = sels[i];
          break;
        }
      }
    }
    if (!select) return;

    try {
      var res = await client.get('/user/dashboard/feature/assets', { params: { asset_class: 'all' } });
      var assets = (res.data && (res.data.assets || res.data.data)) || [];
      if (!assets.length) return;

      // Keep existing options if many; prepend/ensure server assets
      var existing = {};
      Array.prototype.forEach.call(select.options, function (opt) {
        existing[String(opt.value).toUpperCase()] = true;
      });

      assets.forEach(function (a) {
        var sym = String(a.symbol || '').toUpperCase();
        if (!sym || existing[sym]) return;
        var opt = document.createElement('option');
        opt.value = sym;
        opt.textContent = (a.name ? a.name + ' (' + sym + ')' : sym);
        opt.setAttribute('data-id', String(a._id || a.id || ''));
        opt.setAttribute('data-price', String(a.price || 0));
        opt.setAttribute('data-name', String(a.name || sym));
        if (a.logo_url) opt.setAttribute('data-logo', a.logo_url);
        select.appendChild(opt);
        existing[sym] = true;
      });

      select.addEventListener('change', function () {
        var opt = select.options[select.selectedIndex];
        if (!opt) return;
        var nameEl = document.getElementById('asset-name');
        var logoEl = document.getElementById('asset-logo');
        if (nameEl) nameEl.textContent = opt.getAttribute('data-name') || opt.textContent;
        if (logoEl) {
          var src = opt.getAttribute('data-logo') || '';
          if (src) {
            logoEl.src = src;
            logoEl.classList.remove('hidden');
          }
        }
      });
    } catch (e) {
      console.warn('Could not load trade assets', e);
    }
  }

  function wireTradeForm(client) {
    var form = document.getElementById('createTrade');
    if (!form || form.__axiomTradeBound) return;
    form.__axiomTradeBound = true;

    form.addEventListener('submit', async function (e) {
      e.preventDefault();

      var amountEl = form.querySelector('#IAmount, [name="amount"]');
      var leverageEl = form.querySelector('#leverage, [name="leverage"]');
      var expireEl = form.querySelector('#expire, [name="expire"]');
      var assetSel = null;
      form.querySelectorAll('select').forEach(function (s) {
        if (s.id === 'leverage' || s.id === 'expire' || s.name === 'leverage' || s.name === 'expire') return;
        if (!assetSel) assetSel = s;
      });

      var amount = Number(amountEl && amountEl.value);
      var leverage = Number(leverageEl && leverageEl.value) || 1;
      var duration = parseDurationMinutes(expireEl && expireEl.value);
      var symbol = assetSel ? String(assetSel.value || '').trim() : '';
      var assetId = '';
      var entry = 0;
      if (assetSel && assetSel.selectedOptions && assetSel.selectedOptions[0]) {
        assetId = assetSel.selectedOptions[0].getAttribute('data-id') || '';
        entry = Number(assetSel.selectedOptions[0].getAttribute('data-price') || 0);
      }

      // Which button was used
      var action = 'BUY';
      var submitter = e.submitter;
      if (submitter && submitter.value) {
        action = String(submitter.value).toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
      } else if (document.activeElement && document.activeElement.name === 'order_type') {
        action = String(document.activeElement.value || 'BUY').toUpperCase();
      }

      if (!symbol) {
        if (window.Swal) Swal.fire({ icon: 'error', title: 'Select an asset' });
        else alert('Select an asset');
        return;
      }
      if (!(amount > 0)) {
        if (window.Swal) Swal.fire({ icon: 'error', title: 'Enter a valid amount' });
        else alert('Enter a valid amount');
        return;
      }

      var btns = form.querySelectorAll('button[type="submit"]');
      btns.forEach(function (b) { b.disabled = true; });

      try {
        var payload = {
          symbol: symbol,
          trading_asset_id: assetId || undefined,
          amount: amount,
          action: action,
          leverage: leverage,
          duration: duration,
          trade_type: 'Binary',
          entry_price: entry || undefined
        };
        var res = await client.post('/user/dashboard/feature/trades', payload);
        var body = res.data || {};
        if (body.success === false) {
          if (window.Swal) Swal.fire({ icon: 'error', title: 'Trade failed', text: body.message || '' });
          else alert(body.message || 'Trade failed');
          return;
        }
        if (window.Swal) {
          Swal.fire({
            icon: 'success',
            title: 'Trade opened',
            text: body.message || action + ' order placed',
            timer: 2000,
            showConfirmButton: false
          });
        } else {
          alert(body.message || 'Trade opened');
        }
        // Refresh balances after trade
        await loadDashboard();
      } catch (err) {
        var data = (err && err.response && err.response.data) || {};
        if (window.Swal) Swal.fire({ icon: 'error', title: 'Trade failed', text: data.message || err.message || '' });
        else alert(data.message || err.message || 'Trade failed');
      } finally {
        btns.forEach(function (b) { b.disabled = false; });
      }
    });
  }

  async function loadDashboard() {
    var client = await getClient();
    if (!client) {
      console.error('Dashboard: API client not ready');
      return;
    }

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
    await loadTradeAssets(client);
    wireTradeForm(client);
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

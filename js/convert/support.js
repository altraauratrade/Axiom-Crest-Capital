/**
 * Axiom Crest Capital — Support Center
 * GET  /user/dashboard
 * GET  /user/dashboard/notifications
 * GET  /user/dashboard/feature/support
 * POST /user/dashboard/feature/support
 * GET  /user/dashboard/feature/support/:ticket
 * POST /user/dashboard/feature/support/:ticket/reply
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

  function renderTickets(tickets) {
    var el = document.getElementById('axiom-support-tickets');
    if (!el) return;
    if (!tickets || !tickets.length) {
      el.innerHTML = '<div class="text-gray-500 text-sm py-4">No tickets yet.</div>';
      return;
    }
    el.innerHTML = tickets
      .map(function (t) {
        return (
          '<div class="rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-4">' +
          '<div class="flex items-center justify-between gap-2">' +
          '<div class="font-semibold text-gray-900 dark:text-white">' +
          esc(t.subject || 'Ticket') +
          '</div>' +
          '<span class="text-xs px-2 py-1 rounded-full bg-gray-100 dark:bg-gray-700">' +
          esc(t.status || 'Open') +
          '</span></div>' +
          '<div class="text-xs text-gray-500 mt-1">#' +
          esc(t.ticket_id || t._id) +
          ' · ' +
          esc(t.priority || 'Medium') +
          '</div>' +
          '<div class="text-sm text-gray-600 dark:text-gray-400 mt-2">' +
          esc(t.lastPreview || t.message || '') +
          '</div></div>'
        );
      })
      .join('');
  }

  async function loadTickets(client) {
    try {
      var res = await client.get('/user/dashboard/feature/support');
      var body = res.data || {};
      renderTickets(body.tickets || body.data || []);
    } catch (e) {
      console.error(e);
      var el = document.getElementById('axiom-support-tickets');
      if (el) el.innerHTML = '<div class="text-red-400 text-sm">Could not load tickets.</div>';
    }
  }

  function fieldVal(id, name) {
    var el = document.getElementById(id);
    if (el) return String(el.value || '').trim();
    if (name) {
      el = document.querySelector('[name="' + name + '"]');
      if (el) return String(el.value || '').trim();
    }
    return '';
  }

  async function onSubmit(e) {
    e.preventDefault();
    var subject = fieldVal('sup-subject', 'subject') || fieldVal('subject', 'subject');
    var message = fieldVal('sup-message', 'message') || fieldVal('message', 'message');
    var priority = fieldVal('sup-priority', 'priority') || 'Medium';
    if (!subject && message) subject = message.slice(0, 80);
    if (!message) return toast('error', 'Please enter a message');
    var btn = e.target.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Sending…';
    }
    try {
      var client = await getClient();
      if (!client) throw new Error('API not ready');
      var res = await client.post('/user/dashboard/feature/support', {
        subject: subject || 'Support request',
        message: message,
        priority: priority
      });
      var body = res.data || {};
      if (body.success === false) return toast('error', body.message || 'Failed');
      toast('success', body.message || 'Ticket created');
      e.target.reset();
      await loadTickets(client);
    } catch (err) {
      var d = (err && err.response && err.response.data) || {};
      toast('error', d.message || err.message || 'Failed');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Submit';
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
      await loadTickets(client);
    }

    var form = document.getElementById('axiom-support-form');
    if (form) form.addEventListener('submit', onSubmit);

    // also wire original alpine contact form if present
    var msg = document.getElementById('message') || document.querySelector('textarea[name="message"]');
    if (msg && msg.form && msg.form.id !== 'axiom-support-form') {
      msg.form.addEventListener('submit', onSubmit);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

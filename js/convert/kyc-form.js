/**
 * Axiom Crest Capital — KYC Form
 * Uploads front/back images + all personal fields to Cloudinary via backend.
 * Uses native fetch for multipart (avoids axios default application/json).
 *
 * GET  /user/dashboard
 * GET  /user/dashboard/notifications
 * GET  /user/dashboard/verification-status
 * POST /user/dashboard/verifyaccount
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
        timer: type === 'success' ? 2500 : undefined,
        showConfirmButton: type !== 'success'
      });
      return;
    }
    alert(text);
  }
  function apiBase() {
    var b =
      (window.API_BASE_URL ||
        (window.api && window.api.defaults && window.api.defaults.baseURL) ||
        '') + '';
    return b.replace(/\/$/, '');
  }
  function authToken() {
    return (
      localStorage.getItem('token') ||
      localStorage.getItem('jwt_token') ||
      localStorage.getItem('authToken') ||
      ''
    );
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
  function showStatus(status) {
    var el = document.getElementById('axiom-kyc-status');
    if (!el) return;
    el.innerHTML = 'Current status: <strong>' + esc(status || 'Unverified') + '</strong>';
  }

  function fileFromInput(el) {
    if (!el || !el.files || !el.files.length) return null;
    return el.files[0];
  }

  function getFrontFile() {
    return (
      fileFromInput(document.getElementById('kyc-front')) ||
      fileFromInput(document.querySelector('input[type="file"][name="frontimg"]')) ||
      fileFromInput(document.querySelector('input[type="file"][name="idcardFront"]'))
    );
  }
  function getBackFile() {
    return (
      fileFromInput(document.getElementById('kyc-back')) ||
      fileFromInput(document.querySelector('input[type="file"][name="backimg"]')) ||
      fileFromInput(document.querySelector('input[type="file"][name="idcardBack"]'))
    );
  }
  function getDocumentType() {
    var checked = document.querySelector('input[name="document_type"]:checked');
    if (checked && checked.value) return String(checked.value).trim();
    var sel = document.querySelector('select[name="document_type"]');
    if (sel && sel.value) return String(sel.value).trim();
    // Alpine x-model may live only in JS state — read data attribute / visible label
    var alpineRoot = document.querySelector('[x-data*="documentType"]');
    if (alpineRoot && alpineRoot._x_dataStack && alpineRoot._x_dataStack[0]) {
      var dt = alpineRoot._x_dataStack[0].documentType;
      if (dt) return String(dt).trim();
    }
    return '';
  }
  function fieldVal(name) {
    var el = document.querySelector('[name="' + name + '"]');
    if (!el) return '';
    if (el.type === 'radio' || el.type === 'checkbox') {
      var c = document.querySelector('[name="' + name + '"]:checked');
      return c ? String(c.value || '').trim() : '';
    }
    return String(el.value || '').trim();
  }

  function buildFormData() {
    var front = getFrontFile();
    var back = getBackFile();
    if (!front || !back) {
      return {
        error:
          'Both front and back document images are required. Please select both image files before submitting.'
      };
    }
    var docType = getDocumentType();
    if (!docType) {
      return { error: 'Please select a document type (Passport, National ID, or Drivers License).' };
    }

    var fd = new FormData();
    // Both naming conventions (backend multer accepts all four)
    fd.append('frontimg', front, front.name || 'front.jpg');
    fd.append('backimg', back, back.name || 'back.jpg');
    fd.append('idcardFront', front, front.name || 'front.jpg');
    fd.append('idcardBack', back, back.name || 'back.jpg');
    fd.append('document_type', docType);

    [
      'fullname',
      'full_name',
      'name',
      'phone_number',
      'phone',
      'dob',
      'date_of_birth',
      'social_media',
      'address',
      'city',
      'state',
      'country'
    ].forEach(function (n) {
      var v = fieldVal(n);
      if (v) fd.append(n, v);
    });

    return { error: null, fd: fd, front: front, back: back };
  }

  async function postVerify(fd) {
    var base = apiBase();
    var url = base + '/user/dashboard/verifyaccount';
    var token = authToken();
    var headers = { Accept: 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    // IMPORTANT: do not set Content-Type — browser adds multipart boundary

    var res = await fetch(url, {
      method: 'POST',
      headers: headers,
      body: fd,
      credentials: 'include'
    });

    var data = null;
    var text = '';
    try {
      text = await res.text();
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = { success: false, message: text || 'Invalid server response' };
    }

    if (!res.ok) {
      var msg =
        (data && (data.message || data.error)) ||
        text ||
        'Upload failed (' + res.status + ')';
      var err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data || { success: true };
  }

  async function onSubmit(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (e && e.stopPropagation) e.stopPropagation();

    var built = buildFormData();
    if (built.error) {
      toast('error', built.error);
      return false;
    }

    var msg = document.getElementById('axiom-kyc-msg');
    var btn =
      (e && e.target && e.target.querySelector && e.target.querySelector('button[type="submit"]')) ||
      document.querySelector('#axiom-kyc-form button[type="submit"]') ||
      document.querySelector('button[type="submit"]');
    var prev = btn ? btn.innerHTML : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Submitting…';
    }

    try {
      var body = await postVerify(built.fd);
      if (body.success === false) {
        if (msg) {
          msg.textContent = body.message || 'Failed';
          msg.className = 'mt-2 text-sm text-red-500';
        }
        toast('error', body.message || 'Failed');
        return false;
      }
      if (msg) {
        msg.textContent = body.message || 'Submitted for review';
        msg.className = 'mt-2 text-sm text-green-500';
      }
      toast('success', body.message || 'KYC documents submitted for review');
      showStatus('pending');
      return false;
    } catch (err) {
      var text = (err && err.message) || 'Upload failed';
      if (msg) {
        msg.textContent = text;
        msg.className = 'mt-2 text-sm text-red-500';
      }
      toast('error', text);
      return false;
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = prev || 'Submit Application';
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
      try {
        var res = await client.get('/user/dashboard/verification-status');
        var body = res.data || {};
        showStatus(body.status);
        if (body.user) applyShellUser(body.user);
      } catch (_) {}
    }

    var form =
      document.getElementById('axiom-kyc-form') ||
      document.querySelector('form[data-axiom="kyc"]') ||
      document.querySelector('form[enctype="multipart/form-data"]');

    if (form) {
      form.addEventListener('submit', onSubmit, true);
      // prevent native navigation to broken action URL
      form.setAttribute('action', '#');
      form.setAttribute('method', 'POST');
      form.setAttribute('enctype', 'multipart/form-data');
    }

    var submitBtn = form
      ? form.querySelector('button[type="submit"]')
      : document.querySelector('button[type="submit"]');
    if (submitBtn) {
      submitBtn.addEventListener('click', function (ev) {
        // ensure our handler runs even if alpine interferes
        if (form) {
          ev.preventDefault();
          onSubmit(ev);
        }
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

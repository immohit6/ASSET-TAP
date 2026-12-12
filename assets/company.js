/* Company details from the Asset Tap owner portal (/api/company, same-origin through the rewrite in vercel.json).
   Only details the owner marked public come back. Every value is checked again here and written as plain text (textContent), never as HTML.
   If the request fails or a detail is missing, the page keeps its built-in text. No cookies, nothing is sent. */
(function () {
  'use strict';
  var EMAIL = /^[^\s@<>"',;:\\()[\]]+@[^\s@<>"',;:\\()[\]]+\.[^\s@<>"',;:\\()[\]]{2,}$/;
  var TEL = /^tel:(\+61[2-478]\d{8}|(1300|1800)\d{6}|13\d{4})$/;
  function str(v, max) { return typeof v === 'string' && v.length > 0 && v.length <= (max || 200) ? v : null; }
  function email(v) { return typeof v === 'string' && v.length <= 254 && EMAIL.test(v) ? v : null; }

  function values(c) {
    var v = {};
    var name = str(c.legal_name, 120) || str(c.trading_name, 120);
    var abn = str(c.abn_display, 20);
    v.legal_line = [name, abn ? 'ABN ' + abn : null].filter(Boolean).join(', ') || null;
    v.phone_display = str(c.phone_display, 30);
    v.phone_hours = str(c.phone_hours, 80);
    v.address_text = c.address && str(c.address.text, 240);
    v.sales = email(c.sales_email);
    v.support = email(c.support_email) || v.sales;
    v.privacy = email(c.privacy_email) || v.sales;
    v.tel = typeof c.phone_tel === 'string' && TEL.test(c.phone_tel) ? c.phone_tel : null;
    return v;
  }

  function apply(v) {
    var fields = document.querySelectorAll('[data-company-field]');
    for (var i = 0; i < fields.length; i++) { var t = v[fields[i].getAttribute('data-company-field')]; if (typeof t === 'string' && t) fields[i].textContent = t; }
    var mails = document.querySelectorAll('[data-company-mail]');
    for (var j = 0; j < mails.length; j++) {
      var addr = v[mails[j].getAttribute('data-company-mail')];
      if (addr) { mails[j].setAttribute('href', 'mailto:' + addr); mails[j].textContent = addr; }
    }
    var tels = document.querySelectorAll('[data-company-tel]');
    for (var k = 0; k < tels.length; k++) { if (v.tel) tels[k].setAttribute('href', v.tel); else tels[k].removeAttribute('href'); }
    var needs = document.querySelectorAll('[data-company-needs]');
    for (var n = 0; n < needs.length; n++) { if (v[needs[n].getAttribute('data-company-needs')]) needs[n].hidden = false; }
  }

  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 6000);
  fetch('/api/company', { credentials: 'omit', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined })
    .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('status'); return r.json(); })
    .then(function (d) { if (d && d.ok && d.company && typeof d.company === 'object') apply(values(d.company)); })
    .catch(function () { clearTimeout(timer); /* keep the built-in text */ });
})();

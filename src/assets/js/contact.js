/* Enquiry form: prefill from the pricing page, inline validation, submit to the form handler (Netlify Forms),
   clear success and error states. Never sends anything until the visitor presses Send. */
(function () {
  'use strict';
  var form = document.getElementById('enquiry-form'); if (!form) return;
  var $ = function (s) { return document.getElementById(s); };
  var q = new URLSearchParams(location.search);
  var cfg = window.ASSETTAP_CONFIG || {};

  // ---- prefill (plan, equipment count, facilities, enquiry type). Values are validated, never trusted.
  var type = q.get('type');
  if (type) { var r = form.querySelector('input[name="enquiry"][value="' + type.replace(/[^a-z]/g, '') + '"]'); if (r) r.checked = true; }
  var num = function (k) { var n = parseInt(q.get(k), 10); return n > 0 && n < 1000000 ? n : null; };
  var eq = num('equipment'), sites = num('sites'), plan = (q.get('plan') || '').replace(/[^\w .&()-]/g, '').slice(0, 60);
  if (eq) $('equipment').value = eq;
  if (sites) $('sites').value = sites;
  if (plan) $('plan-field').value = plan;
  $('source-field').value = document.referrer ? new URL(document.referrer, location.href).pathname : 'direct';
  var bits = [];
  if (plan) bits.push(plan + ' plan');
  if (eq) bits.push(eq.toLocaleString('en-AU') + ' items of equipment');
  if (sites) bits.push(sites + (sites === 1 ? ' facility' : ' facilities'));
  if (bits.length) { var p = $('prefill'); p.hidden = false; p.textContent = 'From the previous page: ' + bits.join(', ') + '. Change these if they are not right.'; }
  if (plan && !$('message').value) $('message').value = 'I am interested in the ' + plan + ' plan.';

  // ---- validation
  var rules = {
    name: function (v) { return v.trim() ? '' : 'Enter your name.'; },
    email: function (v) { v = v.trim(); if (!v) return 'Enter your work email.'; return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Enter an email address like name@organisation.com.au.'; },
    org: function (v) { return v.trim() ? '' : 'Enter your organisation.'; },
    sites: function (v) { return v === '' || (/^\d+$/.test(v) && +v >= 1) ? '' : 'Use a whole number, 1 or more.'; },
    equipment: function (v) { return v === '' || (/^\d+$/.test(v) && +v >= 1) ? '' : 'Use a whole number, 1 or more.'; }
  };
  function check(id) {
    var el = $(id), msg = rules[id](el.value), out = $('e-' + id);
    out.textContent = msg; el.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) el.setAttribute('aria-describedby', 'e-' + id); else el.removeAttribute('aria-describedby');
    return !msg;
  }
  Object.keys(rules).forEach(function (id) { $(id).addEventListener('blur', function () { check(id); }); $(id).addEventListener('input', function () { if ($(id).getAttribute('aria-invalid') === 'true') check(id); }); });

  var status = $('form-status'), btn = $('send'), fallback = $('fallback');
  var mailto = function () {
    if (!cfg.contactEmail) return '';
    var body = ['Name: ' + $('name').value, 'Organisation: ' + $('org').value, '', $('message').value].join('\n');
    return 'mailto:' + cfg.contactEmail + '?subject=' + encodeURIComponent('AssetTap enquiry') + '&body=' + encodeURIComponent(body);
  };
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    fallback.hidden = true;
    var bad = Object.keys(rules).filter(function (id) { return !check(id); });
    if (bad.length) { status.className = 'status-msg is-err'; status.textContent = 'Please fix ' + (bad.length === 1 ? '1 field' : bad.length + ' fields') + ' and send again.'; $(bad[0]).focus(); return; }
    status.className = 'status-msg'; status.textContent = 'Sending…'; btn.disabled = true; btn.setAttribute('aria-busy', 'true');
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    fetch('/', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(new FormData(form)).toString(), signal: ctl ? ctl.signal : undefined })
      .then(function (res) { clearTimeout(timer); if (!res.ok) throw new Error('status ' + res.status); location.href = 'thanks.html'; })
      .catch(function () {
        clearTimeout(timer); btn.disabled = false; btn.removeAttribute('aria-busy');
        status.className = 'status-msg is-err'; status.textContent = 'We could not send that. Nothing was lost, so please try again.';
        var m = mailto(); if (m) { fallback.hidden = false; fallback.innerHTML = 'Or <a href="' + m.replace(/"/g, '&quot;') + '">send it by email instead</a>.'; }
      });
  });
})();

/* Contact form: sends JSON to /api/enquiry (the AssetTap app stores it). Never sends until Send is pressed. No cookies. */
(function () {
  'use strict';
  var form = document.getElementById('contact-form'); if (!form) return;
  var $ = function (id) { return document.getElementById(id); };
  var status = $('c-status'), btn = form.querySelector('button[type="submit"]'), openedAt = Date.now();
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('c-name').value.trim(), email = $('c-email').value.trim(), co = $('c-co').value.trim(), msg = $('c-msg').value;
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || !msg.trim()) { status.textContent = 'Please check your name, email and message.'; return; }
    status.textContent = 'Sending…'; btn.disabled = true;
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer = setTimeout(function () { if (ctl) ctl.abort(); }, 15000);
    fetch('/api/enquiry', { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
      body: JSON.stringify({ type: 'general', name: name, email: email, organisation: co || 'Not given', message: msg.slice(0, 2000), website: ($('c-hp') || {}).value || '', elapsed_ms: Date.now() - openedAt }) })
      .then(function (r) { clearTimeout(timer); if (r.status === 429) throw new Error('busy'); if (!r.ok) throw new Error('status'); location.href = 'thanks.html'; })
      .catch(function (err) { clearTimeout(timer); btn.disabled = false; status.textContent = err && err.message === 'busy' ? 'We are getting a lot of messages from your network right now. Please try again in a little while.' : 'We could not send that. Nothing was lost, so please try again.'; });
  });
})();

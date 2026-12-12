/* Sends visitors to the real AssetTap app for sign-in and sign-up. The marketing site never collects a password.
   Links with data-app-path="/login" (or "/signup") are filled in from config.js. If the setting is missing or not https, they fall back to the contact page. */
(function () {
  'use strict';
  var cfg = window.ASSET_TAP_CONFIG || {}, base = typeof cfg.appUrl === 'string' && /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(cfg.appUrl) ? cfg.appUrl : '';
  var q = new URLSearchParams(location.search), plan = q.get('plan'), interval = q.get('interval');
  document.querySelectorAll('a[data-app-path]').forEach(function (a) {
    var path = a.getAttribute('data-app-path'); if (path !== '/login' && path !== '/signup') return;
    if (!base) { a.setAttribute('href', 'contact.html'); return; }
    var url = base + path;
    if (path === '/signup' && ['starter', 'professional', 'business'].indexOf(plan) > -1 && (interval === 'monthly' || interval === 'annual')) url += '?plan=' + plan + '&interval=' + interval;
    a.setAttribute('href', url);
  });
})();

(function () {
  'use strict';
  var base = (window.ASSET_TAP_APP_URL || '').replace(/\/+$/, '');
  document.querySelectorAll('.login-form').forEach(function (form) {
    var status = form.querySelector('.login-status');
    if (base) form.action = base + '/login';
    form.addEventListener('submit', function (e) {
      if (base) return; // posts straight to your app
      e.preventDefault();
      status.textContent = 'Web login opens when the app launches. Nothing was sent. Contact us for early access.';
    });
  });
})();

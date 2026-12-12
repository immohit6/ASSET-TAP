/* Cost calculator. Pure maths in compute(); nothing here is sent anywhere. */
(function (root) {
  'use strict';
  var LIMITS = { devices: [0, 1000000], cost: [0, 1000000], lost: [0, 1000000], sites: [1, 10000], mins: [0, 1440], rate: [0, 10000], days: [1, 366], cut: [0, 100] };
  var LABEL = { devices: 'Shared devices', cost: 'Replacement cost', lost: 'Devices lost each year', sites: 'Number of facilities', mins: 'Minutes searching', rate: 'Hourly staff cost', days: 'Days per year', cut: 'Reduction' };

  // Returns { ok, errors:{field:msg}, values } for raw string/number inputs.
  function validate(raw) {
    var errors = {}, v = {};
    Object.keys(LIMITS).forEach(function (k) {
      var x = raw[k];
      if (x === '' || x == null) { errors[k] = 'Enter a number.'; return; }
      var n = Number(x);
      if (!isFinite(n)) { errors[k] = 'Enter a number.'; return; }
      if ((k === 'devices' || k === 'lost' || k === 'sites' || k === 'days') && Math.floor(n) !== n) { errors[k] = 'Use a whole number.'; return; }
      if (n < LIMITS[k][0] || n > LIMITS[k][1]) { errors[k] = LABEL[k] + ' must be between ' + LIMITS[k][0].toLocaleString('en-AU') + ' and ' + LIMITS[k][1].toLocaleString('en-AU') + '.'; return; }
      v[k] = n;
    });
    if (!errors.lost && !errors.devices && v.lost > v.devices) errors.lost = 'Devices lost cannot be more than the devices you share.';
    return { ok: Object.keys(errors).length === 0, errors: errors, values: v };
  }

  function compute(v) {
    var round = function (n) { return Math.round(n * 100) / 100; };
    var lostCost = v.lost * v.cost;
    var searchHours = v.mins / 60 * v.days * v.sites;
    var searchCost = searchHours * v.rate;
    var total = lostCost + searchCost;
    return {
      fleetValue: round(v.devices * v.cost),
      lostShare: v.devices > 0 ? v.lost / v.devices : 0,
      lostCost: round(lostCost),
      searchHours: Math.round(searchHours * 10) / 10,
      searchCost: round(searchCost),
      total: round(total),
      whatIf: round(total * (v.cut || 0) / 100)
    };
  }

  var api = { validate: validate, compute: compute, LIMITS: LIMITS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AssetTapCalc = api;
  if (typeof document === 'undefined') return;

  var $ = function (s) { return document.querySelector(s); };
  var form = $('#calc'); if (!form) return;
  var aud = function (n) { return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(n); };
  var defaults = {}; ['devices', 'cost', 'lost', 'sites', 'mins', 'rate', 'days'].forEach(function (k) { defaults[k] = $('#c-' + k).value; });
  defaults.cut = $('#c-cut').value;
  var ids = ['devices', 'cost', 'lost', 'sites', 'mins', 'rate', 'days', 'cut'];

  function read() { var r = {}; ids.forEach(function (k) { r[k] = $('#c-' + k).value.trim(); }); return r; }
  function draw() {
    var res = validate(read());
    ids.forEach(function (k) {
      var e = $('#e-' + k), inp = $('#c-' + k);
      e.textContent = res.errors[k] || ''; inp.setAttribute('aria-invalid', res.errors[k] ? 'true' : 'false');
      if (res.errors[k]) inp.setAttribute('aria-describedby', 'e-' + k); else inp.removeAttribute('aria-describedby');
    });
    var out = $('#calc-out');
    if (!res.ok) {
      out.innerHTML = '<h3>Check your numbers</h3><p>Fix the highlighted fields to see an estimate.</p>';
      $('#calc-save').textContent = '—'; return;
    }
    var c = compute(res.values);
    out.innerHTML = '<p class="eyebrow">Estimated annual cost today</p><p class="big-num">' + aud(c.total) + '</p><p class="divider-note">Estimated from your numbers. This is a cost estimate, not a saving.</p>' +
      '<div class="kv"><span>Lost or replaced devices</span><strong class="mono">' + aud(c.lostCost) + '</strong></div>' +
      '<div class="kv"><span>Time spent searching (' + c.searchHours.toLocaleString('en-AU') + ' hours a year)</span><strong class="mono">' + aud(c.searchCost) + '</strong></div>' +
      '<div class="kv"><span>Value of the devices you share</span><strong class="mono">' + aud(c.fleetValue) + '</strong></div>' +
      '<div class="kv"><span>Share of devices lost each year</span><strong class="mono">' + (c.lostShare * 100).toFixed(1) + '%</strong></div>';
    $('#calc-save').textContent = aud(c.whatIf);
    $('#calc-cta').href = 'contact.html?type=demo&equipment=' + res.values.devices + '&sites=' + res.values.sites;
  }
  form.addEventListener('input', draw); $('#c-cut').addEventListener('input', draw);
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  $('#calc-reset').addEventListener('click', function () { Object.keys(defaults).forEach(function (k) { $('#c-' + k).value = defaults[k]; }); draw(); });
  draw();
})(typeof window !== 'undefined' ? window : globalThis);

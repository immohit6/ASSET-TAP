/* Pricing: catalogue loading, validation, equipment-count finder.
   Rules this file enforces:
   - Only approved, published plans are ever shown or recommended. Nothing here invents a plan or a price.
   - If live pricing is configured but cannot be loaded or fails validation, NO prices are shown (enquiry mode).
     We never fall back to older figures when the live source is configured.
   - All plans must use one GST treatment. A mixed catalogue is rejected as unreliable.
   - Checkout and subscription management stay in the AssetTap app: a Subscribe button needs a checkout URL from the catalogue. */
(function (root) {
  'use strict';

  function money(cents, currency) { return new Intl.NumberFormat('en-AU', { style: 'currency', currency: currency || 'AUD' }).format(cents / 100); }

  function withGst(cents, gst) {
    if (cents == null) return null;
    var rate = (gst && gst.ratePercent) || 10;
    if (gst && gst.treatment === 'inclusive') return { ex: Math.round(cents * 100 / (100 + rate)), inc: cents, treatment: 'inclusive' };
    return { ex: cents, inc: cents + Math.round(cents * rate / 100), treatment: 'exclusive' };
  }

  function approvedPlans(cat) { return ((cat && cat.plans) || []).filter(function (p) { return p.status === 'approved'; }); }
  function limitOf(p) { return p.equipmentLimit == null ? Infinity : p.equipmentLimit; }
  function recommend(cat, count) {
    var n = Number(count);
    if (!isFinite(n) || n < 1 || Math.floor(n) !== n) return null;
    var fit = approvedPlans(cat).filter(function (p) { return limitOf(p) >= n; });
    fit.sort(function (a, b) { return limitOf(a) - limitOf(b); });
    return fit[0] || null;
  }
  function isPublished(cat) { return !!(cat && cat.published === true && approvedPlans(cat).length > 0); }
  function canBuyOnline(cat, plan) { return !!(cat && cat.purchaseAvailable === true && plan && plan.checkoutUrl); }

  // Indicative totals for N facilities when a plan is priced per facility. Cents, same GST basis as the catalogue.
  function totalFor(plan, facilities) {
    var f = Math.floor(Number(facilities));
    if (!isFinite(f) || f < 1) return null;
    var mult = plan.perFacility ? f : 1;
    return { facilities: f, multiplied: !!plan.perFacility, monthlyCents: plan.monthlyCents == null ? null : plan.monthlyCents * mult, annualCents: plan.annualCents == null ? null : plan.annualCents * mult };
  }
  // Cents saved by paying annually instead of 12 months, or 0.
  function annualSaving(plan) { return plan.monthlyCents != null && plan.annualCents != null && plan.annualCents < plan.monthlyCents * 12 ? plan.monthlyCents * 12 - plan.annualCents : 0; }

  // ---------- catalogue rows (from the public_plan_catalogue view) -> catalogue, with strict validation
  var isCents = function (v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0; };
  function parseRows(rows) {
    if (!Array.isArray(rows)) return { ok: false, reason: 'invalid' };
    if (!rows.length) return { ok: false, reason: 'empty' };
    var seen = {}, plans = [], treatments = {};
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || typeof r !== 'object') return { ok: false, reason: 'invalid' };
      if (typeof r.plan_key !== 'string' || !r.plan_key || seen[r.plan_key]) return { ok: false, reason: 'invalid' };
      if (typeof r.name !== 'string' || !r.name.trim()) return { ok: false, reason: 'invalid' };
      if (!isCents(r.monthly_cents) || !isCents(r.annual_cents)) return { ok: false, reason: 'invalid' };
      if (r.setup_fee_cents != null && !isCents(r.setup_fee_cents)) return { ok: false, reason: 'invalid' };
      if (r.equipment_limit != null && !(typeof r.equipment_limit === 'number' && Math.floor(r.equipment_limit) === r.equipment_limit && r.equipment_limit >= 1)) return { ok: false, reason: 'invalid' };
      if (r.tax_treatment !== 'exclusive' && r.tax_treatment !== 'inclusive') return { ok: false, reason: 'invalid' };
      if (typeof r.per_facility !== 'boolean') return { ok: false, reason: 'invalid' };
      if (r.features != null && !(Array.isArray(r.features) && r.features.every(function (f) { return typeof f === 'string'; }))) return { ok: false, reason: 'invalid' };
      seen[r.plan_key] = 1; treatments[r.tax_treatment] = 1;
      plans.push({ key: r.plan_key, name: r.name.trim(), status: 'approved', equipmentLimit: r.equipment_limit == null ? null : r.equipment_limit,
        monthlyCents: r.monthly_cents, annualCents: r.annual_cents, setupFeeCents: r.setup_fee_cents == null ? null : r.setup_fee_cents,
        perFacility: r.per_facility, features: r.features || [] });
    }
    if (Object.keys(treatments).length !== 1) return { ok: false, reason: 'mixed_gst' };
    var inc = rows[0].tax_treatment === 'inclusive';
    plans.sort(function (a, b) { return limitOf(a) - limitOf(b) || a.monthlyCents - b.monthlyCents; });
    var allPer = plans.every(function (p) { return p.perFacility; }), nonePer = plans.every(function (p) { return !p.perFacility; });
    return { ok: true, catalogue: {
      published: true, currency: 'AUD', purchaseAvailable: false,
      gst: { treatment: inc ? 'inclusive' : 'exclusive', ratePercent: 10 },
      gstNote: 'Prices are in Australian dollars, ' + (inc ? 'including' : 'excluding') + ' GST' + '.',
      perFacilityNote: allPer ? 'Each plan is priced per facility.' : (nonePer ? '' : 'Some plans are priced per facility. Check each plan.'),
      plans: plans } };
  }
  function fromRows(rows) { var r = parseRows(rows); return r.ok ? r.catalogue : null; }


  // ---------- the AssetTap app's own public catalogue (GET /api/plans) -> catalogue, with the same strict validation.
  // The app is the single source of truth (what is shown here is what checkout charges), so this is the preferred source.
  var APP_KEYS = ['starter', 'professional', 'business'];
  function parseAppCatalogue(d, opts) {
    opts = opts || {};
    var bad = { ok: false, reason: 'invalid' };
    if (!d || typeof d !== 'object' || d.ok !== true || d.currency !== 'AUD') return bad;
    if (d.tax !== 'exclusive' && d.tax !== 'inclusive') return bad;
    if (!Array.isArray(d.plans)) return bad;
    if (!d.plans.length) return { ok: false, reason: 'empty' };
    if (d.plans.length > APP_KEYS.length) return bad;
    var seen = {}, plans = [];
    for (var i = 0; i < d.plans.length; i++) {
      var r = d.plans[i];
      if (!r || typeof r !== 'object' || APP_KEYS.indexOf(r.key) < 0 || seen[r.key]) return bad;
      if (r.status !== 'published' || r.tax_treatment !== d.tax) return bad;
      if (typeof r.name !== 'string' || !r.name.trim() || r.name.length > 60) return bad;
      if (!isCents(r.monthly_cents) || !isCents(r.annual_cents) || r.monthly_cents < 1 || r.annual_cents < 1) return bad;
      if (!isCents(r.setup_fee_cents)) return bad;
      if (typeof r.display_order !== 'number' || !isFinite(r.display_order)) return bad;
      var unlimited = r.assets_unlimited === true;
      if (unlimited !== (r.active_assets_per_facility === null)) return bad;
      if (!unlimited && !(typeof r.active_assets_per_facility === 'number' && Math.floor(r.active_assets_per_facility) === r.active_assets_per_facility && r.active_assets_per_facility >= 1)) return bad;
      if (!Array.isArray(r.features) || r.features.length > 100) return bad;
      var features = [];
      for (var j = 0; j < r.features.length; j++) {
        var f = r.features[j];
        if (!f || typeof f.name !== 'string' || !f.name.trim() || f.name.length > 80) return bad;
        if (f.release_status === 'enabled') features.push(f.name.trim());
      }
      seen[r.key] = 1;
      plans.push({ key: r.key, name: r.name.trim(), status: 'approved', order: r.display_order, equipmentLimit: unlimited ? null : r.active_assets_per_facility,
        monthlyCents: r.monthly_cents, annualCents: r.annual_cents, setupFeeCents: r.setup_fee_cents, perFacility: true, features: features,
        billingAvailable: r.billing_available === true });
    }
    plans.sort(function (a, b) { return a.order - b.order; });   // keep the app's display order, never re-sort by name or price
    var inc = d.tax === 'inclusive';
    // Online purchase: only in live mode, or in test mode on a preview/staging build. Never from an unknown mode.
    var modeOk = d.mode === 'live' || (d.mode === 'test' && opts.allowTest === true);
    var base = typeof opts.subscribeUrl === 'string' && /^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/[^\s"<>\\]*$/.test(opts.subscribeUrl) ? opts.subscribeUrl : '';
    plans.forEach(function (p) { p.checkoutUrl = modeOk && base && p.billingAvailable ? base + '?plan=' + p.key + '&interval=monthly' : ''; });
    return { ok: true, catalogue: {
      published: true, currency: 'AUD', purchaseAvailable: modeOk && !!base && plans.some(function (p) { return p.billingAvailable; }),
      gst: { treatment: inc ? 'inclusive' : 'exclusive', ratePercent: 10 },
      gstNote: 'Prices are in Australian dollars, ' + (inc ? 'including' : 'excluding') + ' GST.',
      perFacilityNote: 'Each plan is priced per facility.', mode: d.mode, version: d.catalogue_version, plans: plans } };
  }

  // ---------- loading. Resolves, never rejects: { status: 'live'|'empty'|'invalid'|'timeout'|'error'|'unconfigured', catalogue? }
  function loadCatalogue(opts) {
    opts = opts || {};
    var c = opts.config || {}, f = opts.fetch, timeoutMs = opts.timeoutMs || 6000;
    var viaApp = typeof c.plansPath === 'string' && /^\/[A-Za-z0-9\/_-]+$/.test(c.plansPath) && !/^\/\//.test(c.plansPath);
    if (!viaApp && (!c.catalogueUrl || !c.cataloguePublicKey)) return Promise.resolve({ status: 'unconfigured' });
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer;
    var timeout = new Promise(function (res) { timer = setTimeout(function () { if (ctl) ctl.abort(); res({ status: 'timeout' }); }, timeoutMs); });
    var url = viaApp ? c.plansPath : c.catalogueUrl.replace(/\/$/, '') + '/rest/v1/public_plan_catalogue?select=*&order=sort_order';
    var parse = viaApp ? function (body) { return parseAppCatalogue(body, { subscribeUrl: c.subscribeUrl, allowTest: c.env === 'staging' }); } : parseRows;
    var request = Promise.resolve().then(function () {
      return f(url, viaApp ? { cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined } : { cache: 'no-store', headers: { apikey: c.cataloguePublicKey, Authorization: 'Bearer ' + c.cataloguePublicKey }, signal: ctl ? ctl.signal : undefined });
    }).then(function (r) { if (!r || !r.ok) return { status: 'error' }; return r.json().then(function (rows) {
      var p = parse(rows);
      return p.ok ? { status: 'live', catalogue: p.catalogue } : { status: p.reason === 'empty' ? 'empty' : 'invalid', reason: p.reason };
    }); }).catch(function () { return { status: 'error' }; });
    return Promise.race([request, timeout]).then(function (v) { clearTimeout(timer); return v; });
  }

  var api = { money: money, withGst: withGst, approvedPlans: approvedPlans, recommend: recommend, isPublished: isPublished, canBuyOnline: canBuyOnline,
    totalFor: totalFor, annualSaving: annualSaving, parseRows: parseRows, parseAppCatalogue: parseAppCatalogue, fromRows: fromRows, loadCatalogue: loadCatalogue };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AssetTapPricing = api;
  if (typeof document === 'undefined') return;

  // ---------------- browser rendering
  var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (s) { return document.querySelector(s); };
  var MESSAGES = {
    timeout: 'Current pricing took too long to load, so we are not showing prices.',
    error: 'We could not load current pricing, so we are not showing prices.',
    invalid: 'Current pricing could not be checked, so we are not showing prices.',
    empty: 'No plans are published for online pricing right now.'
  };

  function amount(cents, gst, cur, per) {
    if (cents == null) return '';
    var a = withGst(cents, gst), inc = a.treatment === 'inclusive';
    var main = money(inc ? a.inc : a.ex, cur) + ' <small>' + (inc ? 'inc.' : 'ex.') + ' GST</small>';
    var alt = inc ? money(a.ex, cur) + ' ex. GST' : money(a.inc, cur) + ' inc. GST';
    return '<div class="price">' + main + (per ? ' <small>' + per + '</small>' : '') + '</div><div class="sub">' + alt + '</div>';
  }
  function planCard(cat, p) {
    var cur = cat.currency, gst = cat.gst, per = p.perFacility ? ' per facility' : '';
    var limit = p.equipmentLimit == null ? 'Unlimited equipment' : 'Up to ' + p.equipmentLimit + ' items of equipment' + (p.perFacility ? ' per facility' : '');
    var save = annualSaving(p);
    var setup = p.setupFeeCents != null ? '<div class="kv"><span>Setup fee</span><span>' + (p.setupFeeCents === 0 ? 'None' : esc(money(withGst(p.setupFeeCents, gst)[gst.treatment === 'inclusive' ? 'inc' : 'ex'], cur)) + (gst.treatment === 'inclusive' ? ' inc. GST' : ' ex. GST')) + '</span></div>' : '';
    var cta = canBuyOnline(cat, p)
      ? '<a class="btn btn-primary" href="' + esc(p.checkoutUrl) + '">Subscribe to ' + esc(p.name) + '</a><p class="sub"><a href="' + esc(p.checkoutUrl.replace('interval=monthly', 'interval=annual')) + '">Or choose annual billing</a></p>'
      : '<a class="btn btn-primary" href="contact.html?type=demo&plan=' + encodeURIComponent(p.name) + '">Enquire about ' + esc(p.name) + '</a>';
    return '<article class="card plan"><h3>' + esc(p.name) + '</h3><p>' + esc(limit) + '</p>'
      + '<div><div class="sub">Monthly</div>' + amount(p.monthlyCents, gst, cur, 'per month' + per) + '</div>'
      + '<div><div class="sub">Annual</div>' + amount(p.annualCents, gst, cur, 'per year' + per) + (save ? '<div class="sub">Saves ' + esc(money(save, cur)) + ' a year compared with paying monthly</div>' : '') + '</div>'
      + setup + (p.features.length ? '<ul class="check">' + p.features.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '</ul>' : '') + cta + '</article>';
  }

  var state = { cat: null, status: 'loading' };
  function render() {
    var plansEl = $('#plans'), noteEl = $('#catalogue-note'), enq = $('#enquiry-mode'), msg = $('#pricing-msg'), skel = $('#plans-loading');
    var live = state.status === 'live' || state.status === 'file';
    var cat = state.cat;
    if (skel) skel.hidden = state.status !== 'loading';
    if (plansEl) { plansEl.hidden = !live; plansEl.setAttribute('aria-busy', state.status === 'loading' ? 'true' : 'false'); plansEl.innerHTML = live ? approvedPlans(cat).map(function (p) { return planCard(cat, p); }).join('') : ''; }
    if (enq) enq.hidden = live || state.status === 'loading';
    if (noteEl) {
      noteEl.hidden = !live;
      if (live) noteEl.textContent = [cat.gstNote, cat.perFacilityNote, cat.purchaseAvailable ? '' : 'Online purchase is not available yet, so please enquire and we will set you up.'].filter(Boolean).join(' ');
    }
    if (msg) {
      var text = state.status === 'loading' ? 'Loading current pricing…' : (MESSAGES[state.status] || '');
      msg.hidden = !text; msg.className = 'callout ' + (state.status === 'loading' ? 'callout-neutral' : 'callout-warn');
      msg.innerHTML = esc(text) + (['timeout', 'error', 'invalid'].indexOf(state.status) > -1 ? ' <button type="button" class="linklike" id="retry">Try again</button>' : '') + (state.status !== 'loading' && text ? ' You can still ask us for a quote.' : '');
    }
    $('#finder-out') && ($('#finder-out').innerHTML = '');
  }

  function recommendHtml(n, f) {
    var cat = state.cat, live = state.status === 'live' || state.status === 'file';
    var link = 'contact.html?type=demo&equipment=' + n + (f > 1 ? '&sites=' + f : '');
    if (!live) return '<div class="rec"><h3>Tell us about your ' + n.toLocaleString('en-AU') + ' items</h3><p>We confirm the right plan and price with you directly. It takes one short message.</p><p style="margin-top:12px"><a class="btn btn-primary" href="' + link + '">Get a recommendation</a></p></div>';
    var plan = recommend(cat, n);
    if (!plan) return '<div class="rec"><h3>' + n.toLocaleString('en-AU') + ' items is beyond our published plans</h3><p>Tell us about your sites and we will quote a rollout that fits.</p><p style="margin-top:12px"><a class="btn btn-primary" href="contact.html?type=multisite&equipment=' + n + (f > 1 ? '&sites=' + f : '') + '">Enquire about a multi-site rollout</a></p></div>';
    var t = totalFor(plan, f), gst = cat.gst, cur = cat.currency, totals = '';
    if (t && f > 1) {
      totals = '<div style="margin:12px 0"><div class="sub">Indicative total for ' + f + ' facilities' + (t.multiplied ? '' : ' (this plan is not priced per facility)') + '</div>' + amount(t.monthlyCents, gst, cur, 'per month') + amount(t.annualCents, gst, cur, 'per year') + '<div class="sub">Setup fees and final totals are confirmed in your quote.</div></div>';
    }
    var cta = canBuyOnline(cat, plan) ? '<a class="btn btn-primary" href="' + esc(plan.checkoutUrl) + '">Subscribe to ' + esc(plan.name) + '</a>' : '<a class="btn btn-primary" href="' + link + '&plan=' + encodeURIComponent(plan.name) + '">Enquire about ' + esc(plan.name) + '</a>';
    var next = approvedPlans(cat).filter(function (p) { return limitOf(p) > limitOf(plan); })[0];
    var headroom = plan.equipmentLimit == null ? '' : (plan.equipmentLimit - n) + ' spare slots' + (plan.perFacility ? ' per facility' : '') + '. ';
    return '<div class="rec"><h3>' + esc(plan.name) + ' fits ' + n.toLocaleString('en-AU') + ' items' + (plan.perFacility ? ' at each facility' : '') + '</h3><p>It covers ' + (plan.equipmentLimit == null ? 'unlimited equipment' : 'up to ' + plan.equipmentLimit + ' items') + '. ' + headroom + (next ? 'The next plan up is ' + esc(next.name) + '.' : '') + '</p>' + totals + '<p style="margin-top:12px">' + cta + '</p></div>';
  }

  function bindFinder() {
    var form = $('#finder'), out = $('#finder-out'); if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var nEl = $('#equipment-count'), fEl = $('#facility-count'), ne = $('#e-equipment-count'), fe = $('#e-facility-count');
      var n = Number(nEl.value), f = Number(fEl.value), bad = false;
      ne.textContent = ''; fe.textContent = '';
      if (!nEl.value || !isFinite(n) || n < 1 || Math.floor(n) !== n) { ne.textContent = 'Enter a whole number of items, 1 or more.'; bad = true; }
      else if (n > 1000000) { ne.textContent = 'That is more than we can estimate here. Please ask us.'; bad = true; }
      if (!fEl.value || !isFinite(f) || f < 1 || Math.floor(f) !== f) { fe.textContent = 'Enter a whole number of facilities, 1 or more.'; bad = true; }
      else if (f > 10000) { fe.textContent = 'Please ask us about a group of this size.'; bad = true; }
      nEl.setAttribute('aria-invalid', ne.textContent ? 'true' : 'false'); fEl.setAttribute('aria-invalid', fe.textContent ? 'true' : 'false');
      if (bad) { out.innerHTML = ''; (ne.textContent ? nEl : fEl).focus(); return; }
      out.innerHTML = recommendHtml(n, f);
    });
    // Preselect from the calculator or homepage links.
    var q = new URLSearchParams(location.search), qn = parseInt(q.get('equipment'), 10), qf = parseInt(q.get('sites'), 10);
    if (qn > 0 && qn < 1000000) $('#equipment-count').value = qn;
    if (qf > 0 && qf < 10001) $('#facility-count').value = qf;
  }

  function load() {
    state = { cat: null, status: 'loading' }; render();
    var cfg = window.ASSETTAP_CONFIG || {};
    loadCatalogue({ config: cfg, fetch: window.fetch.bind(window), timeoutMs: 6000 }).then(function (res) {
      if (res.status === 'unconfigured') {
        // No live catalogue configured: use the owner-supplied file, if it is published and valid. Otherwise enquiry mode.
        return fetch('data/pricing.json', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }).then(function (file) {
          if (file && isPublished(file)) state = { cat: file, status: 'file' }; else state = { cat: null, status: 'unconfigured' };
          render();
        });
      }
      state = { cat: res.catalogue || null, status: res.status }; render();
    });
  }

  if ($('#finder') || $('#plans')) {
    bindFinder();
    document.addEventListener('click', function (e) { if (e.target && e.target.id === 'retry') load(); });
    load();
  }
})(typeof window !== 'undefined' ? window : globalThis);

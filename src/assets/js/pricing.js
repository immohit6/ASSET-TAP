/* Pricing catalogue renderer and equipment-count finder.
   The catalogue (data/pricing.json) is the single source of truth. Nothing here invents a plan or a price.
   Only plans with status "approved" are ever shown or recommended. */
(function (root) {
  'use strict';

  function money(cents, currency) {
    return new Intl.NumberFormat('en-AU', { style: 'currency', currency: currency || 'AUD' }).format(cents / 100);
  }
  function gstOf(cents, gst) { return Math.round(cents * ((gst && gst.ratePercent) || 10) / 100); }

  // Both ex and inc GST amounts for a catalogue amount, based on the catalogue's stated treatment.
  function withGst(cents, gst) {
    if (cents == null) return null;
    var g = gstOf(cents, gst);
    if (gst && gst.treatment === 'inclusive') {
      var ex = Math.round(cents * 100 / (100 + ((gst.ratePercent) || 10)));
      return { ex: ex, inc: cents, treatment: 'inclusive' };
    }
    return { ex: cents, inc: cents + g, treatment: 'exclusive' };
  }

  function approvedPlans(cat) {
    return ((cat && cat.plans) || []).filter(function (p) { return p.status === 'approved'; });
  }
  function limitOf(p) { return p.equipmentLimit == null ? Infinity : p.equipmentLimit; }

  // Smallest approved plan whose limit covers the count; null if none does.
  function recommend(cat, count) {
    var n = Math.floor(Number(count));
    if (!(n >= 1)) return null;
    var fit = approvedPlans(cat).filter(function (p) { return limitOf(p) >= n; });
    fit.sort(function (a, b) { return limitOf(a) - limitOf(b); });
    return fit[0] || null;
  }

  function isPublished(cat) { return !!(cat && cat.published === true && approvedPlans(cat).length > 0); }
  function canBuyOnline(cat, plan) { return !!(cat && cat.purchaseAvailable === true && plan && plan.checkoutUrl); }

  // Maps rows from the public_plan_catalogue view (Supabase) into the catalogue shape used above.
  // Every row in that view is already published and approved, so each becomes status "approved".
  function fromRows(rows) {
    if (!Array.isArray(rows) || !rows.length) return null;
    var plans = rows.map(function (r) {
      return {
        key: r.plan_key, name: r.name, status: 'approved',
        equipmentLimit: r.equipment_limit == null ? null : r.equipment_limit,
        monthlyCents: r.monthly_cents, annualCents: r.annual_cents, setupFeeCents: r.setup_fee_cents,
        features: Array.isArray(r.features) ? r.features : []
      };
    });
    var inc = rows[0].tax_treatment === 'inclusive';
    var perFacility = rows.every(function (r) { return r.per_facility === true; });
    return {
      published: true, currency: 'AUD', purchaseAvailable: false,
      gst: { treatment: inc ? 'inclusive' : 'exclusive', ratePercent: 10 },
      gstNote: 'Prices are in Australian dollars, ' + (inc ? 'including' : 'excluding') + ' GST' + (perFacility ? ', per facility' : '') + '.',
      plans: plans
    };
  }

  var api = { money: money, withGst: withGst, approvedPlans: approvedPlans, recommend: recommend, isPublished: isPublished, canBuyOnline: canBuyOnline, fromRows: fromRows };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AssetTapPricing = api;

  // ---------------- browser rendering
  if (typeof document === 'undefined') return;
  var esc = function (v) { return String(v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var $ = function (s) { return document.querySelector(s); };

  function amountHtml(cents, gst, cur, per) {
    if (cents == null) return '';
    var a = withGst(cents, gst);
    var main = a.treatment === 'inclusive' ? money(a.inc, cur) + ' <small>inc. GST</small>' : money(a.ex, cur) + ' <small>ex. GST</small>';
    var alt = a.treatment === 'inclusive' ? money(a.ex, cur) + ' ex. GST' : money(a.inc, cur) + ' inc. GST';
    return '<div class="price">' + main + (per ? ' <small>' + per + '</small>' : '') + '</div><div class="sub">' + alt + '</div>';
  }
  function planCard(cat, p) {
    var cur = cat.currency || 'AUD', gst = p.gst || cat.gst;
    var limit = p.equipmentLimit == null ? 'Unlimited equipment' : 'Up to ' + p.equipmentLimit + ' items of equipment';
    var feats = (p.features || []).map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('');
    var setup = '';
    if (p.setupFeeCents != null) {
      var sf = withGst(p.setupFeeCents, gst);
      setup = '<div class="kv"><span>Setup fee</span><span>' + (p.setupFeeCents === 0 ? 'None' : (sf.treatment === 'inclusive' ? money(sf.inc, cur) + ' inc. GST' : money(sf.ex, cur) + ' ex. GST')) + '</span></div>';
    }
    var cta = canBuyOnline(cat, p)
      ? '<a class="btn btn-primary" href="' + esc(p.checkoutUrl) + '">Subscribe to ' + esc(p.name) + '</a>'
      : '<a class="btn btn-primary" href="contact.html?type=demo&plan=' + encodeURIComponent(p.name) + '">Enquire about ' + esc(p.name) + '</a>';
    return '<article class="card plan"><h3>' + esc(p.name) + '</h3><p>' + esc(limit) + '</p>'
      + (p.monthlyCents != null ? '<div><div class="sub">Monthly</div>' + amountHtml(p.monthlyCents, gst, cur, 'per month') + '</div>' : '')
      + (p.annualCents != null ? '<div><div class="sub">Annual</div>' + amountHtml(p.annualCents, gst, cur, 'per year') + '</div>' : '')
      + setup + (feats ? '<ul class="check">' + feats + '</ul>' : '') + cta + '</article>';
  }

  function init(cat) {
    var plansEl = $('#plans'), noteEl = $('#catalogue-note'), form = $('#finder'), out = $('#finder-out');
    var published = isPublished(cat);
    if (plansEl) {
      plansEl.innerHTML = published ? approvedPlans(cat).slice().sort(function (a, b) { return limitOf(a) - limitOf(b); }).map(function (p) { return planCard(cat, p); }).join('') : '';
      plansEl.hidden = !published;
    }
    if (noteEl) {
      noteEl.hidden = !published;
      if (published) {
        noteEl.textContent = (cat.gstNote || 'Prices are in Australian dollars.') + (cat.purchaseAvailable ? '' : ' Online purchase is not available yet, so please enquire and we will set you up.');
      }
    }
    var enq = $('#enquiry-mode'); if (enq) enq.hidden = published;
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var n = Math.floor(Number($('#equipment-count').value));
        if (!(n >= 1)) { out.innerHTML = '<p class="status-msg" role="alert">Enter a whole number of items, 1 or more.</p>'; return; }
        var plan = published ? recommend(cat, n) : null;
        var link = 'contact.html?type=demo&equipment=' + n;
        if (published && plan) {
          out.innerHTML = '<div class="rec"><h3>' + esc(plan.name) + ' fits ' + n + ' items</h3><p>It covers ' + (plan.equipmentLimit == null ? 'unlimited equipment' : 'up to ' + plan.equipmentLimit + ' items') + '.</p><p style="margin-top:12px"><a class="btn btn-primary" href="' + (canBuyOnline(cat, plan) ? esc(plan.checkoutUrl) : link + '&plan=' + encodeURIComponent(plan.name)) + '">' + (canBuyOnline(cat, plan) ? 'Subscribe to ' : 'Enquire about ') + esc(plan.name) + '</a></p></div>';
        } else if (published) {
          out.innerHTML = '<div class="rec"><h3>' + n + ' items is beyond our published plans</h3><p>Tell us about your sites and we will quote a rollout that fits.</p><p style="margin-top:12px"><a class="btn btn-primary" href="contact.html?type=multisite&equipment=' + n + '">Enquire about a multi-site rollout</a></p></div>';
        } else {
          out.innerHTML = '<div class="rec"><h3>Tell us about your ' + n + ' items</h3><p>We confirm the right plan and price with you directly. It takes one short message.</p><p style="margin-top:12px"><a class="btn btn-primary" href="' + link + '">Get a recommendation</a></p></div>';
        }
      });
    }
  }

  function loadLive() {
    var c = window.ASSETTAP_CONFIG || {};
    if (!c.catalogueUrl || !c.cataloguePublicKey) return Promise.resolve(null);
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 4000);
    return fetch(c.catalogueUrl.replace(/\/$/, '') + '/rest/v1/public_plan_catalogue?select=*&order=sort_order', {
      headers: { apikey: c.cataloguePublicKey, Authorization: 'Bearer ' + c.cataloguePublicKey },
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) { return r.ok ? r.json() : null; }).then(fromRows).catch(function () { return null; })
      .then(function (v) { clearTimeout(timer); return v; });
  }
  function loadFile() {
    return fetch('data/pricing.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  if ($('#finder') || $('#plans')) {
    // Live published catalogue first; the local file (enquiry mode by default) is the fallback.
    loadLive().then(function (live) { return live || loadFile(); }).then(init);
  }
})(typeof window !== 'undefined' ? window : globalThis);

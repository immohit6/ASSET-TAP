/* Live pricing for pricing.html, read from the AssetTap app (GET /api/plans, same origin through a rewrite).
   The app is the single source of truth, so what is shown here is what checkout charges. Nothing here invents a plan or a price.
   Every field is validated; anything unexpected shows no prices at all. All text is written with textContent (never as HTML). */
(function (root) {
  'use strict';
  var KEYS = ['starter', 'professional', 'business'];
  var isCents = function (v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0; };
  function money(c) { return new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD' }).format(c / 100); }

  function parse(d, opts) {
    opts = opts || {};
    var bad = { ok: false, reason: 'invalid' };
    if (!d || typeof d !== 'object' || d.ok !== true || d.currency !== 'AUD') return bad;
    if (d.tax !== 'exclusive' && d.tax !== 'inclusive') return bad;
    if (!Array.isArray(d.plans)) return bad;
    if (!d.plans.length) return { ok: false, reason: 'empty' };
    if (d.plans.length > KEYS.length) return bad;
    var seen = {}, plans = [];
    for (var i = 0; i < d.plans.length; i++) {
      var r = d.plans[i];
      if (!r || typeof r !== 'object' || KEYS.indexOf(r.key) < 0 || seen[r.key]) return bad;
      if (r.status !== 'published' || r.tax_treatment !== d.tax) return bad;
      if (typeof r.name !== 'string' || !r.name.trim() || r.name.length > 60) return bad;
      if (!isCents(r.monthly_cents) || !isCents(r.annual_cents) || r.monthly_cents < 1 || r.annual_cents < 1 || !isCents(r.setup_fee_cents)) return bad;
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
      plans.push({ key: r.key, name: r.name.trim(), order: r.display_order, limit: unlimited ? null : r.active_assets_per_facility, monthly: r.monthly_cents, annual: r.annual_cents,
        setup: r.setup_fee_cents, features: features, billable: r.billing_available === true });
    }
    plans.sort(function (a, b) { return a.order - b.order; });      // the app's display order, never re-sorted by name or price
    var modeOk = d.mode === 'live' || (d.mode === 'test' && opts.allowTest === true);
    var base = typeof opts.appUrl === 'string' && /^https:\/\/[A-Za-z0-9.-]+(:\d+)?$/.test(opts.appUrl) ? opts.appUrl : '';
    plans.forEach(function (p) { p.href = modeOk && base && p.billable ? base + '/signup?plan=' + p.key + '&interval=monthly' : ''; });
    return { ok: true, tax: d.tax, mode: d.mode, plans: plans };
  }

  function load(opts) {
    opts = opts || {};
    var f = opts.fetch, timeoutMs = opts.timeoutMs || 6000, ctl = typeof AbortController !== 'undefined' ? new AbortController() : null, timer;
    var timeout = new Promise(function (res) { timer = setTimeout(function () { if (ctl) ctl.abort(); res({ status: 'timeout' }); }, timeoutMs); });
    var req = Promise.resolve().then(function () { return f('/api/plans', { cache: 'no-store', credentials: 'omit', headers: { Accept: 'application/json' }, signal: ctl ? ctl.signal : undefined }); })
      .then(function (r) { if (!r || !r.ok) return { status: 'error' }; return r.json().then(function (b) { var p = parse(b, opts); return p.ok ? { status: 'live', catalogue: p } : { status: p.reason }; }); })
      .catch(function () { return { status: 'error' }; });
    return Promise.race([req, timeout]).then(function (v) { clearTimeout(timer); return v; });
  }

  var api = { parse: parse, load: load, money: money };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AssetTapPricing = api;
  if (typeof document === 'undefined') return;

  var CARD = 'flex:1 1 300px;min-width:0;max-width:460px;background:#fff;color:#0A1020;border:1px solid #D9DEE7;border-radius:24px;padding:32px;display:flex;flex-direction:column;gap:16px';
  var PRICE = "font-family:'Bricolage Grotesque',sans-serif;font-weight:800;font-size:44px;letter-spacing:-0.03em";
  var BTN = 'margin-top:auto;text-align:center;font-weight:600;padding:14px;border-radius:12px;background:#0A1020;color:#fff';
  var el = function (tag, style, text) { var n = document.createElement(tag); if (style) n.setAttribute('style', style); if (text != null) n.textContent = text; return n; };

  function render(box, msg, cat) {
    box.textContent = '';
    // One, two or three plans may be shown (the owner can switch a plan off): the cards share the row, never stretch wider than 460px, sit in the middle,
    // and keep their Choose buttons level along the bottom.
    box.style.justifyContent = 'center';
    cat.plans.forEach(function (p) {
      var c = el('div', CARD); c.setAttribute('class', 'lift'); c.appendChild(el('div', 'font-weight:600;font-size:18px', p.name));
      var per = el('div', PRICE, money(p.monthly)); per.appendChild(el('span', 'font-size:16px;font-weight:500', ' / month')); c.appendChild(per);
      c.appendChild(el('div', 'font-size:15px;opacity:0.8', 'or ' + money(p.annual) + ' / year'));
      c.appendChild(el('div', 'font-size:15px;opacity:0.8', p.setup > 0 ? money(p.setup) + ' one-off setup fee' : 'No setup fee'));
      var lim = el('div', 'line-height:1.7;font-size:16px;font-weight:600', p.limit === null ? 'Unlimited equipment per facility' : 'Up to ' + p.limit + ' items of equipment per facility');
      c.appendChild(lim); c.appendChild(el('div', 'line-height:1.7;font-size:16px;opacity:0.9', 'Unlimited staff'));
      if (p.features.length) { var ul = el('ul', 'margin:0;padding-left:20px;line-height:1.7;font-size:16px;opacity:0.9'); p.features.forEach(function (n) { ul.appendChild(el('li', '', n)); }); c.appendChild(ul); }
      var a = el('a', BTN, p.href ? 'Choose ' + p.name : 'Ask about ' + p.name); a.setAttribute('href', p.href || 'contact.html'); a.setAttribute('class', 'pop'); c.appendChild(a);
      box.appendChild(c);
    });
    msg.textContent = 'Prices are in Australian dollars, ' + (cat.tax === 'inclusive' ? 'including' : 'excluding') + ' GST, and are per facility.' + (cat.mode === 'test' ? ' Test mode: no real charges.' : '');
  }
  var box = document.getElementById('plans'), msg = document.getElementById('plans-msg');
  if (!box || !msg) return;
  var cfg = window.ASSET_TAP_CONFIG || {};
  var MESSAGES = { timeout: 'Pricing took too long to load, so we are not showing prices. Please ask us for a quote.', error: 'We could not load current pricing, so we are not showing prices. Please ask us for a quote.',
    invalid: 'Current pricing could not be checked, so we are not showing prices. Please ask us for a quote.', empty: 'No plans are published right now. Please ask us for a quote.' };
  function go() {
    msg.textContent = 'Loading current pricing…';
    load({ fetch: window.fetch.bind(window), appUrl: cfg.appUrl, allowTest: cfg.env === 'staging' }).then(function (r) {
      if (r.status === 'live') render(box, msg, r.catalogue); else { box.textContent = ''; msg.textContent = MESSAGES[r.status] || MESSAGES.error; }
    });
  }
  go();
})(typeof window !== 'undefined' ? window : globalThis);

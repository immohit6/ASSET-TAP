import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const P = createRequire(import.meta.url)('../assets/pricing.js');
const t = (n, f) => { f(); console.log('ok  ' + n); };
const feat = (name, st = 'enabled') => ({ key: name, name, release_status: st });
const plan = (key, name, order, m, a, limit, extra = {}) => ({ key, name, staff: 'unlimited', status: 'published', version: 1, display_order: order, monthly_cents: m, annual_cents: a, tax_treatment: 'exclusive',
  setup_fee_cents: 0, assets_unlimited: limit === null, active_assets_per_facility: limit, billing_available: true, features: [feat('QR collection and return'), feat('Roadmap thing', 'roadmap')], ...extra });
const app = (o = {}) => ({ ok: true, currency: 'AUD', tax: 'exclusive', mode: 'test', catalogue_version: 1, plans: [plan('starter', 'Essential', 1, 990, 9900, 10), plan('professional', 'Standard', 2, 1990, 19900, 30), plan('business', 'Plus', 3, 3990, 39900, null)], ...o });
const opts = { appUrl: 'https://app.example.test', allowTest: true };

t('three plans in the app order, unlimited is null, roadmap features hidden', () => {
  const r = P.parse(app(), opts); assert.ok(r.ok); assert.deepEqual(r.plans.map(p => p.name), ['Essential', 'Standard', 'Plus']);
  assert.equal(r.plans[2].limit, null); assert.deepEqual(r.plans[0].features, ['QR collection and return']);
});
t('display order beats price and name', () => { const d = app(); d.plans[0].display_order = 3; d.plans[2].display_order = 1; assert.deepEqual(P.parse(d, opts).plans.map(p => p.name), ['Plus', 'Standard', 'Essential']); });
t('buy links only in live mode, or test mode on a staging build, only to https, only for billable plans', () => {
  const href = (d, o) => P.parse(d, o).plans[0].href;
  assert.equal(href(app(), opts), 'https://app.example.test/signup?plan=starter&interval=monthly');
  assert.equal(href(app(), { appUrl: opts.appUrl, allowTest: false }), '');
  assert.equal(href(app({ mode: 'live' }), { appUrl: opts.appUrl }), 'https://app.example.test/signup?plan=starter&interval=monthly');
  assert.equal(href(app({ mode: 'enquiry' }), opts), ''); assert.equal(href(app({ mode: 'x' }), opts), '');
  assert.equal(href(app(), { appUrl: 'http://app.example.test', allowTest: true }), ''); assert.equal(href(app(), { appUrl: 'javascript:alert(1)', allowTest: true }), '');
  const d = app(); d.plans[0].billing_available = false; assert.equal(href(d, opts), '');
});
t('anything off-contract shows no prices', () => {
  const bad = (f) => { const d = app(); f(d); return P.parse(d, opts).ok === false; };
  assert.ok(bad(d => { d.plans[0].key = 'enterprise'; })); assert.ok(bad(d => { d.plans[1].key = 'starter'; })); assert.ok(bad(d => { d.plans[0].status = 'draft'; }));
  assert.ok(bad(d => { d.plans[0].tax_treatment = 'inclusive'; })); assert.ok(bad(d => { d.plans[0].monthly_cents = 9.9; })); assert.ok(bad(d => { d.plans[0].monthly_cents = '990'; }));
  assert.ok(bad(d => { d.plans[0].setup_fee_cents = null; })); assert.ok(bad(d => { d.plans[0].assets_unlimited = true; })); assert.ok(bad(d => { d.currency = 'USD'; }));
  assert.ok(bad(d => { d.ok = false; })); assert.ok(bad(d => { d.plans[0].features = 'all'; })); assert.ok(bad(d => { d.plans[0].name = ''; }));
  assert.equal(P.parse({ ...app(), plans: [] }, opts).reason, 'empty'); assert.equal(P.parse(null, opts).ok, false); assert.equal(P.parse('<script>', opts).ok, false);
});
t('hostile text stays text', () => { const d = app(); d.plans[0].name = '<img src=x onerror=alert(1)>'; const r = P.parse(d, opts); assert.equal(r.plans[0].name, '<img src=x onerror=alert(1)>'); assert.match(r.plans[0].href, /^https:\/\/app\.example\.test\/signup\?plan=starter&interval=monthly$/); });
t('load: same-origin, no key, no cookies; failures show nothing', async () => {
  let seen; const ok = (b) => async (u, i) => { seen = { u, i }; return { ok: true, json: async () => b }; };
  let r = await P.load({ ...opts, fetch: ok(app()) }); assert.equal(r.status, 'live'); assert.equal(seen.u, '/api/plans'); assert.equal(seen.i.credentials, 'omit');
  assert.equal((await P.load({ ...opts, fetch: ok({ ok: true }) })).status, 'invalid');
  assert.equal((await P.load({ ...opts, fetch: async () => ({ ok: false }) })).status, 'error');
  assert.equal((await P.load({ ...opts, fetch: async () => { throw new Error('x'); } })).status, 'error');
});

import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const P = require('../src/assets/js/pricing.js');
const cat = JSON.parse(readFileSync(new URL('./fixture-catalogue.json', import.meta.url)));
const live = JSON.parse(readFileSync(new URL('../src/data/pricing.json', import.meta.url)));

const t = (n, f) => { f(); console.log('ok  ' + n); };
t('smallest approved plan that fits', () => { assert.equal(P.recommend(cat, 1).name, 'Test Small'); assert.equal(P.recommend(cat, 25).name, 'Test Small'); assert.equal(P.recommend(cat, 26).name, 'Test Mid'); assert.equal(P.recommend(cat, 80).name, 'Test Mid'); assert.equal(P.recommend(cat, 81).name, 'Test Large'); assert.equal(P.recommend(cat, 201).name, 'Test Unlimited'); });
t('plans under review are never recommended or shown', () => { assert.ok(!P.approvedPlans(cat).some(p => p.status !== 'approved')); assert.notEqual(P.recommend(cat, 55).name, 'Test Review'); });
t('invalid counts return no recommendation', () => { for (const v of [0, -3, NaN, '', 'abc', null]) assert.equal(P.recommend(cat, v), null); });
t('count with no fitting plan returns null', () => { const only = { plans: [{ name: 'X', status: 'approved', equipmentLimit: 10 }] }; assert.equal(P.recommend(only, 11), null); });
t('GST exclusive adds 10%', () => { const a = P.withGst(10000, { treatment: 'exclusive', ratePercent: 10 }); assert.deepEqual([a.ex, a.inc], [10000, 11000]); });
t('GST inclusive backs out 10%', () => { const a = P.withGst(11000, { treatment: 'inclusive', ratePercent: 10 }); assert.deepEqual([a.ex, a.inc], [10000, 11000]); });
t('money formats as AUD', () => { assert.match(P.money(123456, 'AUD'), /\$1,234\.56/); });
t('online purchase needs the catalogue flag and a checkout URL', () => { assert.equal(P.canBuyOnline(cat, { checkoutUrl: 'https://x' }), false); assert.equal(P.canBuyOnline({ purchaseAvailable: true }, { checkoutUrl: 'https://x' }), true); assert.equal(P.canBuyOnline({ purchaseAvailable: true }, {}), false); });
t('shipped catalogue stays in enquiry mode until populated', () => { assert.equal(P.isPublished(live), false); });
t('unpublished catalogue with approved plans stays in enquiry mode', () => { assert.equal(P.isPublished({ published: false, plans: cat.plans }), false); assert.equal(P.isPublished(cat), true); });

t('fromRows maps catalogue view rows and never invents plans', () => {
  const rows = [
    { plan_key: 'starter', name: 'Essential', equipment_limit: 10, monthly_cents: 990, annual_cents: 9900, setup_fee_cents: 0, tax_treatment: 'exclusive', per_facility: true, features: ['A'] },
    { plan_key: 'professional', name: 'Standard', equipment_limit: 30, monthly_cents: 1990, annual_cents: 19900, setup_fee_cents: 0, tax_treatment: 'exclusive', per_facility: true, features: [] }
  ];
  const cat = P.fromRows(rows);
  assert.equal(P.isPublished(cat), true);
  assert.equal(P.recommend(cat, 11).name, 'Standard');
  assert.equal(P.recommend(cat, 31), null);
  assert.equal(cat.purchaseAvailable, false);
  assert.equal(P.fromRows([]), null);
  assert.equal(P.fromRows(null), null);
});

// ---------- v2: validation, loading states, totals
const row = (o = {}) => Object.assign({ plan_key: 'p1', name: 'Plan One', equipment_limit: 10, monthly_cents: 990, annual_cents: 9900, setup_fee_cents: 0, tax_treatment: 'exclusive', per_facility: true, features: ['A'] }, o);
t('parseRows rejects non-arrays and empty catalogues with distinct reasons', () => {
  assert.equal(P.parseRows(null).reason, 'invalid'); assert.equal(P.parseRows({}).reason, 'invalid'); assert.equal(P.parseRows([]).reason, 'empty');
});
t('parseRows rejects mixed GST treatment (consistent catalogue rule)', () => {
  const r = P.parseRows([row(), row({ plan_key: 'p2', name: 'Two', tax_treatment: 'inclusive' })]);
  assert.equal(r.ok, false); assert.equal(r.reason, 'mixed_gst');
});
t('parseRows rejects bad prices, limits and duplicates', () => {
  const bad = [row({ monthly_cents: -1 }), row({ monthly_cents: 9.5 }), row({ annual_cents: '9900' }), row({ monthly_cents: null }), row({ setup_fee_cents: -5 }),
    row({ equipment_limit: 0 }), row({ equipment_limit: 2.5 }), row({ name: '  ' }), row({ plan_key: '' }), row({ tax_treatment: 'maybe' }), row({ per_facility: 'yes' }), row({ features: [1] })];
  bad.forEach((b, i) => assert.equal(P.parseRows([b]).ok, false, 'case ' + i));
  assert.equal(P.parseRows([row(), row()]).ok, false);
});
t('parseRows accepts unlimited (null) limit and null setup fee, sorts smallest first', () => {
  const r = P.parseRows([row({ plan_key: 'u', name: 'Unlimited', equipment_limit: null }), row({ plan_key: 's', name: 'Small', equipment_limit: 5 }), row({ plan_key: 'm', name: 'Mid', equipment_limit: 50, setup_fee_cents: null })]);
  assert.equal(r.ok, true); assert.deepEqual(r.catalogue.plans.map(p => p.name), ['Small', 'Mid', 'Unlimited']);
  assert.equal(r.catalogue.plans[1].setupFeeCents, null);
});
t('recommend handles boundaries, decimals, huge counts and unlimited plans', () => {
  const c = P.parseRows([row({ plan_key: 's', name: 'S', equipment_limit: 10 }), row({ plan_key: 'u', name: 'U', equipment_limit: null })]).catalogue;
  assert.equal(P.recommend(c, 10).name, 'S'); assert.equal(P.recommend(c, 11).name, 'U'); assert.equal(P.recommend(c, 1e9).name, 'U');
  assert.equal(P.recommend(c, 2.5), null); assert.equal(P.recommend(c, Infinity), null); assert.equal(P.recommend(c, '7').name, 'S');
});
t('totalFor multiplies only per-facility plans and rejects bad facility counts', () => {
  const per = { monthlyCents: 1000, annualCents: 10000, perFacility: true }, flat = { monthlyCents: 1000, annualCents: 10000, perFacility: false };
  assert.deepEqual([P.totalFor(per, 3).monthlyCents, P.totalFor(per, 3).annualCents], [3000, 30000]);
  assert.equal(P.totalFor(flat, 3).monthlyCents, 1000);
  assert.equal(P.totalFor(per, 0), null); assert.equal(P.totalFor(per, -2), null); assert.equal(P.totalFor(per, 'x'), null);
});
t('annualSaving is derived from the catalogue and never negative', () => {
  assert.equal(P.annualSaving({ monthlyCents: 990, annualCents: 9900 }), 1980);
  assert.equal(P.annualSaving({ monthlyCents: 100, annualCents: 1200 }), 0); assert.equal(P.annualSaving({ monthlyCents: 100, annualCents: 1500 }), 0);
});
const cfgOn = { catalogueUrl: 'https://x.example', cataloguePublicKey: 'k' };
const ok = (body) => async () => ({ ok: true, json: async () => body });
await (async () => {
  const run = async (name, fn) => { await fn(); console.log('ok  ' + name); };
  await run('loadCatalogue: unconfigured when no URL or key', async () => { assert.equal((await P.loadCatalogue({ config: {}, fetch: ok([]) })).status, 'unconfigured'); assert.equal((await P.loadCatalogue({ config: { catalogueUrl: 'x' }, fetch: ok([]) })).status, 'unconfigured'); });
  await run('loadCatalogue: live on valid rows, and sends only the public key', async () => {
    let seen; const f = async (u, o) => { seen = { u, o }; return { ok: true, json: async () => [row()] }; };
    const r = await P.loadCatalogue({ config: cfgOn, fetch: f }); assert.equal(r.status, 'live'); assert.equal(r.catalogue.plans.length, 1);
    assert.match(seen.u, /\/rest\/v1\/public_plan_catalogue/); assert.equal(seen.o.cache, 'no-store'); assert.equal(seen.o.headers.apikey, 'k');
  });
  await run('loadCatalogue: empty, invalid and mixed-GST catalogues never become live', async () => {
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: ok([]) })).status, 'empty');
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: ok([row({ monthly_cents: -1 })]) })).status, 'invalid');
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: ok([row(), row({ plan_key: 'b', tax_treatment: 'inclusive' })]) })).status, 'invalid');
  });
  await run('loadCatalogue: HTTP errors, network failures and bad JSON resolve to error', async () => {
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: async () => ({ ok: false, status: 500 }) })).status, 'error');
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: async () => { throw new Error('offline'); } })).status, 'error');
    assert.equal((await P.loadCatalogue({ config: cfgOn, fetch: async () => ({ ok: true, json: async () => { throw new Error('bad json'); } }) })).status, 'error');
  });
  await run('loadCatalogue: a hung request times out instead of waiting forever', async () => {
    const t0 = Date.now(); const r = await P.loadCatalogue({ config: cfgOn, fetch: () => new Promise(() => {}), timeoutMs: 60 });
    assert.equal(r.status, 'timeout'); assert.ok(Date.now() - t0 < 1500);
  });
  await run('loadCatalogue: never returns prices unless status is live', async () => {
    for (const f of [async () => ({ ok: false }), async () => { throw new Error('x'); }, ok([])]) { const r = await P.loadCatalogue({ config: cfgOn, fetch: f }); assert.equal(r.catalogue, undefined); }
  });
})();

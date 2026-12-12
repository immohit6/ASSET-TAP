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

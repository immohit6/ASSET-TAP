import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const C = createRequire(import.meta.url)('../src/assets/js/calculator.js');
const t = (n, f) => { f(); console.log('ok  ' + n); };
const base = { devices: '100', cost: '500', lost: '10', sites: '2', mins: '30', rate: '60', days: '365', cut: '10' };
t('computes lost-device and search costs from the stated formula', () => {
  const v = C.validate(base); assert.equal(v.ok, true);
  const r = C.compute(v.values);
  assert.equal(r.lostCost, 5000);                    // 10 x $500
  assert.equal(r.searchHours, 365);                  // 0.5h x 365 days x 2 facilities
  assert.equal(r.searchCost, 21900);                 // 365h x $60
  assert.equal(r.total, 26900); assert.equal(r.fleetValue, 50000); assert.equal(r.whatIf, 2690);
});
t('what-if is a separate figure and 0% gives no difference', () => { const r = C.compute(C.validate({ ...base, cut: '0' }).values); assert.equal(r.whatIf, 0); assert.ok(r.total > 0); });
t('rejects blanks, negatives, text and non-integers where whole numbers are required', () => {
  for (const [k, v] of [['devices', ''], ['cost', '-1'], ['lost', 'abc'], ['sites', '0'], ['sites', '1.5'], ['mins', '1441'], ['days', '400'], ['cut', '101'], ['rate', 'NaN'], ['devices', '2.5']]) assert.equal(C.validate({ ...base, [k]: v }).ok, false, k + '=' + v);
});
t('rejects more devices lost than devices shared', () => { const v = C.validate({ ...base, devices: '5', lost: '6' }); assert.equal(v.ok, false); assert.ok(v.errors.lost); });
t('zero devices and zero loss is valid and costs nothing', () => { const r = C.compute(C.validate({ ...base, devices: '0', lost: '0', mins: '0' }).values); assert.equal(r.total, 0); assert.equal(r.lostShare, 0); });
t('handles large inputs without overflowing the limits', () => { assert.equal(C.validate({ ...base, devices: '1000000', lost: '1000000', cost: '1000000' }).ok, true); assert.equal(C.validate({ ...base, devices: '1000001' }).ok, false); });

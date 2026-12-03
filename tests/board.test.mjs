import test from 'node:test';
import assert from 'node:assert/strict';
import { fits, fitScore, kindOf } from '../supabase/functions/api/board.mjs';
const ana = { city: 'Kraków', age: 27, sign: 'Scorpio' }, jan = { city: 'Lisbon', age: 30, sign: 'Leo' };
test('accents, case and a birthday do not break a match', () => {
  assert.ok(fits({ city: 'krakow', age: 26, sign: 'Scorpio' }, ana));
  assert.ok(!fits({ ...ana, age: 29 }, ana));
  assert.ok(!fits({ ...ana, sign: 'Leo' }, ana));
});
test('match kinds', () => {
  const a = { me: ana, twin: jan };
  assert.equal(kindOf(a, { me: jan, twin: ana }), 'mutual');
  assert.equal(kindOf(a, { me: jan, twin: jan }), 'theirs');
  assert.equal(kindOf(a, { me: ana, twin: ana }), 'yours');
  assert.equal(kindOf(a, { me: { ...jan, city: 'Oslo' }, twin: jan }), null);
});
test('scores run from 0 to 100', () => {
  assert.equal(fitScore(ana, ana), 100);
  assert.equal(fitScore(ana, jan), 6);
  assert.equal(fitScore(ana, { city: 'Oslo', age: 60, sign: 'Leo' }), 0);
});

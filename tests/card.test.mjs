import test from 'node:test';
import assert from 'node:assert/strict';
import { readCard, skyFor } from '../site/card.mjs';
const want = { city: 'Barcelona', age: '33', sign: 'Virgo', time: 'Late night', joined: 'June 2020' };
test('reads a card row by row', () => assert.deepEqual(readCard('22:41 87%\nYour audio twin is close to\nBarcelona, Spain\nAge: Star sign:\n33 Virgo\nUsually listens: Joined Spotify:\nLate night June 2020\nNext'), want));
test('reads a card column by column', () => assert.deepEqual(readCard('Your audio twin is close to\n\nBarcelona, Spain\n\nAge:\n33\nUsually listens:\nLate night\n\nStar sign:\nVirgo\nJoined Spotify:\nJune 2020'), want));
test('keeps accents and spaces in cities', () => assert.equal(readCard('audio twin is close to\nSão Paulo, Brazil').city, 'São Paulo'));
test('the year and status bar are never an age', () => assert.equal(readCard('22:41 87%\nJoined Spotify: June 2020\nAge:').age, ''));
test('an unrelated image gives blanks', () => assert.deepEqual(readCard('hello world 42'), { city: '', age: '', sign: '', time: '', joined: '' }));
test('reads the real layout without colons, and keeps Early evening', () => {
  const r = readCard('13:31 74\nYour audio twin is close to\nOslo, Norway\nAge Star sign\n4O Libra\nUsually listens Joined Spotify\nEarly evening May 2016\nShare this story');
  assert.deepEqual(r, { city: 'Oslo', age: '40', sign: 'Libra', time: 'Early evening', joined: 'May 2016' });
  assert.equal(skyFor(r.time), 'evening');
});
const city = top => readCard(top + '\nAge Star sign\n40 Libra').city;
test('finds the city when the line above it is misread', () => {
  for (const top of ['Your audio twinis closeto\nOslo, Norway', 'Your audio twin is close to .\nOslo, Norway', 'Your audio twin is close\nto\nOslo, Norway', 'is close to\n~ »\nOslo, Norway', 'is c1ose t0\nOslo, Norway',
    'Yeur audie twln\nOslo, Norway', '13:31 74\nOslo, Norway', 'is close to Oslo, Norway', 'is close to\n. Oslo , Norway', 'is close to\nOslo']) assert.equal(city(top), 'Oslo', top);
});
test('a missing city stays blank', () => { assert.equal(city('Your audio twin is close to'), ''); assert.equal(city('13:31 74'), ''); });
test('other story screens have no city', () => assert.equal(readCard('You two hop from Invented Genre\nShare this story').city, ''));
test('a half-read city is left blank, so people are asked for it', () => assert.equal(city('Your audio twin is close to\n+6dzi, Poland'), ''));
test('keeps "Early evening" when it wraps beside the join date', () => assert.equal(readCard('Usually listens Joined Spotify\nEarly June 2020\nevening').time, 'Early evening'));

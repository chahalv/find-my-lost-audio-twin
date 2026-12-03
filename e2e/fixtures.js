import { test as base, expect } from '@playwright/test';

const twin = (city, age, sign, time, joined = '') => ({ city, age, sign, time, joined });
const board = (id, t, x = {}) => ({ id, twin: t, paper: 'lime', message: 'Are you my lost audio twin?', score: 0, ...x });
const link = { iSaidYes: false, theySaidYes: false, songs: null, waitingForSong: false, mySong: null, theirSong: null, profile: null, playlist: null };
const mine = board('mine', twin('Sampleton', 40, 'Libra', 'Early evening', 'June 2020'), { expires: '2027-02-01', hidden: false, song: '', profile: '', playlist: '' });

// A small stand-in for the board's API. Every request the page makes is kept in `calls`.
export const test = base.extend({
  api: [async ({ page }, use) => {
    const api = { calls: [], errors: [], fail: {}, posted: false, matches: [], boards: [board('b1', twin('Exampleford', 41, 'Aries', 'Afternoon', 'May 2019')), board('b2', twin('Mocktown', 24, 'Virgo', 'Night'))] };
    api.match = () => board('m1', twin('Testville', 27, 'Scorpio', 'Late night'), { ...link, kind: 'mutual', score: 100 });
    page.on('pageerror', e => api.errors.push(e.message));
    await page.route('**/functions/v1/api', async route => {
      const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      const b = route.request().postDataJSON(); api.calls.push(b);
      if (api.fail[b.action]) return route.fulfill({ status: 429, headers, json: { error: api.fail[b.action] } });
      if (b.action === 'post') { api.posted = true; return route.fulfill({ headers, json: { token: 'fake', id: 'mine', matches: api.matches.length } }); }
      if (b.action === 'share') { Object.assign(api.matches[0], { iSaidYes: b.yes, theySaidYes: true, profile: b.yes ? 'https://open.spotify.com/user/invented' : null }); }
      if (b.action === 'remove') { api.posted = false; api.matches = []; }
      if (b.action !== 'wall') return route.fulfill({ headers, json: { ok: true } });
      return route.fulfill({ headers, json: { mine: api.posted ? mine : null, matches: api.posted ? api.matches : [], boards: api.boards.filter(x => !b.city || x.twin.city.toLowerCase().includes(b.city.toLowerCase())) } });
    });
    await use(api);
    expect(api.errors, 'errors on the page').toEqual([]);
  }, { auto: true }],
});
export { expect };

export async function typeTwin(page, over = {}) {
  const v = { city: 'Sampleton', age: '40', sign: 'Libra', time: 'Early evening', ...over };
  await page.getByRole('button', { name: 'Type it in' }).click();
  await page.getByLabel('Their city').fill(v.city);
  await page.getByLabel('Age', { exact: true }).fill(v.age);
  await page.getByRole('combobox', { name: 'Star sign', exact: true }).selectOption(v.sign);
  await page.getByRole('textbox', { name: 'Usually listens' }).fill(v.time);
}
export async function aboutMe(page) {
  await page.getByLabel('Your city').fill('Testville');
  await page.getByLabel('Your age').fill('27');
  await page.getByRole('combobox', { name: 'Your star sign' }).selectOption('Scorpio');
  await page.getByRole('checkbox').check();
}
// An invented card, laid out like the real one. Pass city: '' to leave the place out.
export async function cardImage(browser, city = 'Oslo, Norway') {
  const p = await browser.newPage({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 2 });
  await p.setContent(`<body style="margin:0;padding:110px 34px;background:#1d1f1c;color:#fff;font:700 17px Arial">
    <p style="margin:0">Your audio twin is close to</p><p style="font-size:31px;margin:8px 0 60px;min-height:36px">${city}</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:34px 20px;font-size:24px">${[['Age', '40'], ['Star sign', 'Libra'], ['Usually listens', 'Early evening'], ['Joined Spotify', 'June 2020']].map(([a, b]) => `<div><div style="font-size:15px;margin-bottom:6px">${a}</div>${b}</div>`).join('')}</div>`);
  const buffer = await p.screenshot(); await p.close();
  return { name: 'card.png', mimeType: 'image/png', buffer };
}

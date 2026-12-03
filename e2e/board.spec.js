import AxeBuilder from '@axe-core/playwright';
import { test, expect, typeTwin } from './fixtures.js';

const withBillboard = async (page, api) => {
  api.posted = true; api.matches = [api.match()];
  await page.addInitScript(() => { if (!sessionStorage.getItem('set')) { localStorage.setItem('board', 'fake'); sessionStorage.setItem('set', '1'); } });
  await page.goto('/board.html');
};

test('the menu goes between Post and Search', async ({ page }) => {
  await page.goto('/index.html');
  const menu = page.getByRole('navigation', { name: 'Main' });
  await expect(menu.getByRole('link')).toHaveText(['Post', 'Search']);
  await menu.getByRole('link', { name: 'Search' }).click();
  await expect(page.getByRole('heading', { name: 'The board' })).toBeVisible();
  await menu.getByRole('link', { name: 'Post' }).click();
  await expect(page.getByRole('button', { name: 'Upload your twin card' })).toBeVisible();
});

test('searches by city and opens a billboard full size', async ({ page }) => {
  await page.goto('/board.html');
  await expect(page.getByRole('button', { name: /^Open Billboard/ })).toHaveCount(2);
  await page.getByLabel('City').fill('mock');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByRole('button', { name: /^Open Billboard/ })).toHaveCount(1);
  await page.getByRole('button', { name: /Mocktown/ }).click();
  const view = page.getByRole('dialog');
  await expect(view).toBeVisible();
  await view.getByRole('button', { name: 'Close' }).click();
  await expect(view).toBeHidden();
  await page.getByLabel('City').fill('Nowhere');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText('No billboards for Nowhere yet.')).toBeVisible();
});

test('billboards are big enough to read', async ({ page, api, isMobile }) => {
  await withBillboard(page, api);
  const boards = page.getByRole('button', { name: /^Open Billboard/ });
  await expect(boards).toHaveCount(4); // the match, your own and two others
  for (const b of await boards.all()) expect((await b.boundingBox()).width).toBeGreaterThanOrEqual(isMobile ? 290 : 200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('reporting needs two taps', async ({ page, api }) => {
  await page.goto('/board.html');
  await page.getByRole('button', { name: /Mocktown/ }).click();
  await page.getByRole('button', { name: 'Report', exact: true }).click();
  expect(api.calls.filter(c => c.action === 'report')).toHaveLength(0);
  await page.getByRole('button', { name: 'Tap again to report' }).click();
  await expect(page.getByText('Reported. Thank you.')).toBeVisible();
  await expect(page.getByRole('button', { name: /Mocktown/ })).toHaveCount(0);
});

test('connects with a match and takes the yes back', async ({ page, api }) => {
  await withBillboard(page, api);
  await page.getByRole('button', { name: 'Connect with your twin' }).click();
  await page.getByLabel('Your Spotify profile link').fill('https://open.spotify.com/user/me');
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Open their Spotify' })).toHaveAttribute('href', 'https://open.spotify.com/user/invented');
  await page.getByRole('button', { name: 'Take back my yes' }).click();
  await expect(page.getByRole('link', { name: 'Open their Spotify' })).toHaveCount(0);
});

test('a refused link shows the reason beside the form', async ({ page, api }) => {
  await withBillboard(page, api); api.fail.share = 'Use a Spotify profile link.';
  await page.getByRole('button', { name: 'Connect with your twin' }).click();
  await page.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(page.getByText('Use a Spotify profile link.')).toBeVisible();
});

test('takes a billboard down in two taps', async ({ page, api }) => {
  await withBillboard(page, api);
  await page.getByText('Manage').click();
  await page.getByRole('button', { name: 'Take it down' }).click();
  await page.getByRole('button', { name: 'Tap again to delete it' }).click();
  await expect(page.getByText('Your billboard is down')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('board'))).toBeNull();
});

test('offers another try when the board cannot be reached', async ({ page }) => {
  let down = true;
  await page.route('**/functions/v1/api', r => down ? r.abort() : r.fallback());
  await page.goto('/board.html');
  await expect(page.getByText("The board couldn't be reached.")).toBeVisible();
  down = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /Mocktown/ })).toBeVisible();
});

test('no accessibility problems on any screen', async ({ page, api }) => {
  const scan = async name => {
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect.soft(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(', ')}`), name).toEqual([]);
  };
  await page.goto('/index.html'); await scan('start');
  await typeTwin(page); await scan('details');
  await page.getByRole('button', { name: 'Next' }).click(); await expect(page.getByText('Step 2 of 3')).toBeVisible(); await scan('design');
  await page.getByRole('button', { name: 'Next' }).click(); await expect(page.getByText('Step 3 of 3')).toBeVisible(); await scan('post');
  await page.getByRole('button', { name: 'Skip and just share it' }).click(); await scan('finish');
  await withBillboard(page, api); await expect(page.getByText("It's a match")).toBeVisible(); await scan('board');
  await page.goto('/privacy.html'); await scan('privacy');
  await page.goto('/404.html'); await scan('not found');
});

test('billboards keep their shape on every screen size', async ({ page }) => {
  const squash = s => page.locator(s).evaluate(e => Math.abs(1 - e.clientWidth / e.clientHeight / (e.width / e.height)));
  for (const [width, height] of [[320, 568], [375, 667], [360, 800], [390, 844], [412, 915], [440, 956], [844, 390], [768, 1024], [1280, 800]]) {
    await page.setViewportSize({ width, height });
    await page.goto('/index.html');
    expect.soft(await squash('#c'), `maker at ${width}x${height}`).toBeLessThan(0.02);
    await page.goto('/board.html');
    await page.getByRole('button', { name: /Mocktown/ }).click();
    await expect(page.locator('#big')).toBeVisible();
    expect.soft(await squash('#big'), `opened at ${width}x${height}`).toBeLessThan(0.02);
  }
});

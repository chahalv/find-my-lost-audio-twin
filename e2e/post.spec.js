import { test, expect, typeTwin, aboutMe, cardImage } from './fixtures.js';

// Waits for the next step, because every step has its own Next button.
const next = async page => {
  const from = page.url();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.waitForURL(u => u.href !== from);
  await expect(page.locator('[data-at]:not([hidden])')).toHaveAttribute('data-at', new URL(page.url()).hash.slice(1));
};

test('posts a billboard from typed details', async ({ page, api }) => {
  api.matches = [api.match()];
  await page.goto('/index.html');
  await typeTwin(page); await next(page);
  await page.getByRole('radio', { name: 'Coral' }).check({ force: true });
  await next(page);
  await aboutMe(page);
  await page.getByRole('button', { name: 'Post it to the board' }).click();
  await expect(page.getByRole('heading', { name: "It's on the board" })).toBeVisible();
  expect(api.calls.find(c => c.action === 'post')).toMatchObject({ agree: true, me: { city: 'Testville', age: 27, sign: 'Scorpio' }, twin: { city: 'Sampleton', age: 40, sign: 'Libra', time: 'Early evening' }, paper: 'coral' });
  await expect(page.getByText('check Search again in this browser')).toBeVisible();
  await page.getByRole('link', { name: 'See who matches' }).click();
  await expect(page.getByRole('heading', { name: "It's a match" })).toBeVisible();
});

test('with no match yet, says to come back', async ({ page }) => {
  await page.goto('/index.html');
  await typeTwin(page); await next(page); await next(page); await aboutMe(page);
  await page.getByRole('button', { name: 'Post it to the board' }).click();
  await expect(page.getByText('come back to Search in this browser')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: 'See it on the board' }).click();
  await expect(page.getByText('Come back to check.')).toBeVisible();
});

test('each step says what is missing', async ({ page, api }) => {
  await page.goto('/index.html');
  await typeTwin(page, { city: '', age: '17' });
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByText('Add their city, letters only.')).toBeVisible();
  await expect(page.getByText('Enter an age from 18 to 120.')).toBeVisible();
  await page.getByLabel('Their city').fill('Oslo'); await page.getByLabel('Age', { exact: true }).fill('40');
  await next(page); await next(page);
  await page.getByRole('button', { name: 'Post it to the board' }).click();
  await expect(page.getByText('Tick this to post.')).toBeVisible();
  expect(api.calls.filter(c => c.action === 'post')).toHaveLength(0);
});

test('a refused post keeps what you typed', async ({ page, api }) => {
  api.fail.post = 'Too many posts today. Try again tomorrow.';
  await page.goto('/index.html');
  await typeTwin(page); await next(page); await next(page); await aboutMe(page);
  await page.getByRole('button', { name: 'Post it to the board' }).click();
  await expect(page.getByText('Too many posts today')).toBeInViewport();
  await expect(page.getByLabel('Your city')).toHaveValue('Testville');
  await expect(page.getByRole('button', { name: 'Post it to the board' })).toBeEnabled();
});

test('the browser Back button and a refresh keep your place', async ({ page }) => {
  await page.goto('/index.html');
  await typeTwin(page); await next(page);
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Step 2 of 3')).toBeVisible();
  await page.goBack();
  await expect(page.getByLabel('Their city')).toHaveValue('Sampleton');
});

test('steps fit the screen and the main button is in view', async ({ page }) => {
  await page.goto('/index.html');
  const fits = async name => {
    await expect(page.getByRole('button', { name, exact: true })).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll').toBeLessThanOrEqual(0);
  };
  await fits('Upload your twin card');
  await typeTwin(page); await fits('Next'); await next(page);
  await fits('Next'); await next(page);
  await fits('Post it to the board');
  await page.getByRole('button', { name: 'Skip and just share it' }).click();
  await fits('Post it to the board');
  await expect(page.getByText('Copy caption')).toHaveCount(0);
});

test('dropdowns are as tall as the other fields', async ({ page }) => {
  await page.goto('/index.html');
  await typeTwin(page);
  const tall = async l => expect((await l.boundingBox()).height).toBeGreaterThanOrEqual(48);
  await tall(page.getByRole('combobox', { name: 'Star sign', exact: true })); await next(page);
  await tall(page.getByRole('combobox', { name: 'What it says' })); await next(page);
  await tall(page.getByRole('combobox', { name: 'Your star sign' }));
});

test('saves the billboard as an image', async ({ page }) => {
  await page.goto('/index.html');
  await typeTwin(page); await next(page); await next(page);
  await page.getByRole('button', { name: 'Skip and just share it' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save' }).click();
  expect((await download).suggestedFilename()).toBe('twin-billboard.png');
});

test('Share hands over the image and the text', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', { value: async d => { window.shared = { text: d.text, type: d.files[0].type, size: d.files[0].size }; } });
  });
  await page.goto('/index.html');
  await typeTwin(page); await next(page); await next(page);
  await page.getByRole('button', { name: 'Skip and just share it' }).click();
  await page.getByRole('button', { name: 'Share', exact: true }).click();
  await expect.poll(() => page.evaluate(() => window.shared?.size ?? 0)).toBeGreaterThan(10000);
  const shared = await page.evaluate(() => window.shared);
  expect(shared.type).toBe('image/png');
  expect(shared.text).toContain('Sampleton');
});

// These use the real card reader, which the page downloads the first time.
test.describe('uploading a card', () => {
  test.setTimeout(120_000);
  const upload = async (page, file) => {
    await page.goto('/index.html');
    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Upload your twin card' }).click();
    await (await chooser).setFiles(file);
  };
  test('reads every detail, then one button moves on', async ({ page, browser }) => {
    await upload(page, await cardImage(browser));
    await expect(page.getByRole('heading', { name: 'Is this your twin?' })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByRole('definition')).toHaveText(['Oslo', '40', 'Libra', 'Early evening', 'June 2020']);
    await page.getByRole('button', { name: "Yes, that's them" }).click();
    await expect(page.getByText('Step 2 of 3')).toBeVisible();
  });
  test('asks only for a city it could not read', async ({ page, browser }) => {
    await upload(page, await cardImage(browser, ''));
    await expect(page.getByRole('heading', { name: 'Nearly there' })).toBeVisible({ timeout: 90_000 });
    await expect(page.getByLabel('Age', { exact: true })).toBeHidden();
    await page.getByLabel('Their city').fill('Oslo'); await next(page);
    await expect(page.getByText('Step 2 of 3')).toBeVisible();
  });
  test('says so when the file is not an image', async ({ page }) => {
    await upload(page, { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
    await expect(page.getByText("That image couldn't be read.")).toBeVisible();
    await expect(page.getByLabel('Their city')).toBeVisible();
  });
  test('says so when the reader cannot load', async ({ page, browser }) => {
    await page.route('**/cdn.jsdelivr.net/**', r => r.abort());
    await upload(page, await cardImage(browser));
    await expect(page.getByText("The card reader couldn't load.")).toBeVisible();
  });
});

test('details are not cut off on a narrow phone or with large text', async ({ page }) => {
  const fits = () => page.getByRole('textbox', { name: 'Usually listens' }).evaluate(e => e.scrollWidth <= e.clientWidth);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/index.html'); await typeTwin(page);
  expect(await fits()).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addStyleTag({ content: 'html{font-size:200%}' });
  expect(await fits()).toBe(true);
});

test('the tab bar never covers the main button', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the bar is at the top on desktop');
  const clear = async name => {
    const b = await page.getByRole('button', { name, exact: true }).boundingBox(), bar = await page.getByRole('navigation', { name: 'Main' }).boundingBox();
    expect(b.y + b.height, name).toBeLessThanOrEqual(bar.y);
  };
  const size = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 568 }); await page.goto('/index.html'); await clear('Upload your twin card');
  await page.setViewportSize(size); await clear('Upload your twin card');
  await typeTwin(page); await clear('Next'); await next(page);
  await clear('Next'); await next(page);
  await clear('Post it to the board');
});

test('the saved image is solid, not see-through', async ({ page }) => {
  await page.goto('/index.html'); await typeTwin(page); await next(page); await next(page);
  await page.getByRole('button', { name: 'Skip and just share it' }).click();
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save' }).click()]);
  const b64 = (await import('node:fs')).readFileSync(await d.path()).toString('base64');
  const r = await page.evaluate(async s => {
    const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode();
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    return [i.width, i.height, g.getImageData(5, 5, 1, 1).data[3], g.getImageData(540, 60, 1, 1).data[3]];
  }, b64);
  expect(r).toEqual([1080, 1350, 255, 255]);
});

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

const sample = 'sample/';
const loaded = async (page) => expect(page.locator('.site-nav')).toHaveAttribute('data-block-status', 'loaded');

test('sample uses canonical blocks and all internal content routes resolve', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  for (const route of ['', 'places/', 'places/dolomites/', 'places/highlands/', 'places/black-forest/', 'places/bled/', 'journal/', 'journal/the-unplanned-afternoon/', 'about/', 'shortlist/']) {
    await page.goto(`${sample}${route}`);
    await loaded(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const links = await page.locator('a[href]').evaluateAll((anchors) => [...new Set(anchors.map((a) => a.href))]);
    for (const link of links.filter((href) => href.startsWith('http://127.0.0.1:43927/'))) {
      expect((await page.request.get(link)).status(), link).toBe(200);
    }
  }
  await page.goto(sample);
  await loaded(page);
  expect(await page.locator('link[href$="/blocks/header/header.css"]').getAttribute('href')).toBe('http://127.0.0.1:43927/blocks-ui/blocks/header/header.css');
  expect(errors).toEqual([]);
});

test('destination filters handle search, shareable URLs, empty state and reset', async ({ page }) => {
  await page.goto(`${sample}places/`);
  await loaded(page);
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(4);
  await page.getByRole('button', { name: 'Mountains', exact: true }).click();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'Search places' }).fill('scotland');
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(1);
  await expect(page).toHaveURL(/landscape=mountains&q=scotland/);
  await page.reload();
  await expect(page.getByRole('searchbox', { name: 'Search places' })).toHaveValue('scotland');
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Search places' }).fill('nowhere-unknown');
  await expect(page.getByRole('heading', { name: 'No places down this path.' })).toBeVisible();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show all places' }).click();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(4);
  await expect(page).toHaveURL(/sample\/places\/$/);
  await page.getByRole('button', { name: 'Forest', exact: true }).click();
  await expect(page.locator('[data-place="black-forest"]')).toBeVisible();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(1);
});

test('shortlist persists between pages, exports real saved URLs and empties accessibly', async ({ page }) => {
  await page.goto(`${sample}shortlist/`);
  await loaded(page);
  await expect(page.getByRole('button', { name: 'Download shortlist' })).toBeDisabled();
  await expect(page.getByRole('heading', { name: 'Every good trip starts somewhere.' })).toBeVisible();
  await page.goto(`${sample}places/dolomites/`);
  await page.locator('[data-save="dolomites"]').click();
  await expect(page.locator('[data-save="dolomites"]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto(`${sample}places/`);
  await page.locator('[data-save="bled"]').click();
  await page.goto(`${sample}shortlist/`);
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(2);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download shortlist' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('offroute-shortlist.txt');
  const text = await readFile(await file.path(), 'utf8');
  expect(text).toContain('The Dolomites, Italy');
  expect(text).toContain('/blocks-ui/sample/places/bled/');
  expect(text).not.toContain('The Highlands, Scotland');
  await page.reload();
  await expect(page.locator('.saved-count')).toHaveText('2');
  await page.locator('[data-save="dolomites"]').click();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(1);
  await expect(page.locator('[data-save="bled"]')).toBeFocused();
  await page.locator('[data-save="bled"]').click();
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(0);
  await expect(page.locator('[data-empty] a')).toBeFocused();
  await expect(page.locator('.saved-count')).toHaveText('0');
});

test('saved state tolerates malformed storage, cross-tab updates and unavailable storage', async ({ page, context }) => {
  await page.goto(sample);
  await page.evaluate(() => localStorage.setItem('offroute-shortlist', '{"broken":true}'));
  await page.reload();
  await expect(page.locator('.saved-count')).toHaveText('0');
  await page.evaluate(() => localStorage.setItem('offroute-shortlist', JSON.stringify([null, {}, ['bled'], 'unknown'])));
  await page.reload();
  await expect(page.locator('.saved-count')).toHaveText('0');
  const second = await context.newPage();
  await second.goto(`${sample}places/`);
  await loaded(second);
  await second.locator('[data-save="highlands"]').click();
  await expect(page.locator('.saved-count')).toHaveText('1');
  await page.goto(`${sample}shortlist/`);
  await expect(page.locator('[data-place="highlands"]')).toBeVisible();
  await second.evaluate(() => localStorage.clear());
  await expect(page.locator('.destination-cards li:visible')).toHaveCount(0);
  await context.addInitScript(() => {
    Object.defineProperty(Storage.prototype, 'setItem', { value() { throw new Error('Storage disabled'); } });
  });
  await page.goto(`${sample}places/bled/`);
  await page.locator('[data-save="bled"]').click();
  await expect(page.locator('[data-save="bled"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.sample-toast')).toContainText('Browser storage is unavailable');
});

test('guide interactions reuse accessible canonical tabs and accordions', async ({ page }) => {
  await page.goto(`${sample}places/dolomites/`);
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveCount(3);
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(page.getByRole('tabpanel')).toContainText('Make lunch a destination.');
  await page.locator('.accordion summary').first().click();
  await expect(page.locator('.accordion details').first()).toHaveAttribute('open', '');
});

test('mobile navigation, layout and theme preference work throughout the sample', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(sample);
  await loaded(page);
  await expect(page.locator('.site-nav nav')).not.toBeVisible();
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await expect(page.locator('.site-nav nav')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
  await expect(page.locator('.site-nav nav')).not.toBeVisible();
  await page.getByRole('button', { name: 'Theme: system' }).click();
  await page.getByRole('button', { name: 'Theme: light' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  for (const route of ['', 'places/', 'places/dolomites/', 'places/bled/', 'journal/the-unplanned-afternoon/', 'about/', 'shortlist/']) {
    await page.goto(`${sample}${route}`);
    await loaded(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
  }
});

test('sample content remains readable with JavaScript disabled', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('http://127.0.0.1:43927/blocks-ui/sample/');
  await expect(page.getByRole('heading', { name: 'Good places. Less hurry.' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'The Dolomites' })).toBeVisible();
  await page.getByRole('link', { name: 'The Dolomites' }).click();
  await expect(page.getByRole('heading', { name: 'The Dolomites.', exact: true })).toBeVisible();
  await expect(page.getByText('What should I check before a walk?')).toBeVisible();
  await context.close();
});

test('sample pages meet WCAG AA in both color themes', async ({ page }) => {
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    for (const route of ['', 'places/', 'places/dolomites/', 'shortlist/', 'about/', 'journal/the-unplanned-afternoon/']) {
      await page.goto(`${sample}${route}`);
      await loaded(page);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      await expect(page.locator('[data-block-status="initialized"]')).toHaveCount(0);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(violations, `${theme}: ${route}`).toEqual([]);
    }
  }
});

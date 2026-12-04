import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('homepage is a working native showcase with persistence', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Build beautiful websites.Keep the web simple.');
  await page.locator('.showcase-faq summary').first().click();
  await expect(page.locator('.showcase-faq details').first()).toHaveAttribute('open', '');
  await page.getByLabel('Workspace name').fill('A real little website');
  await page.getByRole('button', { name: 'Save preferences' }).click();
  await expect(page.getByRole('status')).toContainText('Preferences saved');
  await page.reload();
  await expect(page.getByLabel('Workspace name')).toHaveValue('A real little website');
  expect(errors).toEqual([]);
});
test('search opens by keyboard and navigates to a generated nested route', async ({ page }) => {
  await page.goto('./');
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox', { name: 'Search blocks and documentation' }).fill('Accordion');
  await page.locator('.search-results').getByRole('link', { name: 'Accordion blocks' }).click();
  await expect(page).toHaveURL(/blocks\/accordion\/$/);
  await expect(page.getByRole('heading', { name: 'Accordion', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Accordion', exact: true })).toBeVisible();
});
test('collection filters, empty state and reset work', async ({ page }) => {
  await page.goto('blocks/');
  await page.getByRole('button', { name: 'Navigation', exact: true }).click();
  await expect(page.locator('.collection-card:visible')).toHaveCount(2);
  await page.getByRole('searchbox', { name: 'Search blocks' }).fill('not-a-block');
  await expect(page.getByRole('heading', { name: 'No matches, yet.' })).toBeVisible();
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(page.locator('.collection-card:visible')).toHaveCount(16);
});
test('preview, source, variants and device controls use canonical content', async ({ page }) => {
  await page.goto('blocks/accordion/');
  await page.getByRole('combobox', { name: 'Block variant' }).selectOption('bordered');
  await expect(page.frameLocator('.preview-area iframe').locator('.accordion')).toHaveClass(/bordered/);
  await page.getByRole('button', { name: 'Mobile preview', exact: true }).click();
  await expect(page.locator('.preview-area iframe')).toHaveCSS('width', '375px');
  await page.getByRole('button', { name: 'Code', exact: true }).click();
  await expect(page.locator('.source-area')).toBeVisible();
  await page.getByRole('button', { name: 'JS', exact: true }).click();
  await expect(page.locator('[data-source-panel="js"]')).toContainText('export default function decorate');
});
test('canonical tabs support arrow keys and dialog restores focus', async ({ page }) => {
  await page.goto('previews/tabs/');
  const tabs = page.getByRole('tab');
  await tabs.first().focus();
  await page.keyboard.press('ArrowRight');
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.goto('previews/dialog/');
  await page.getByRole('button', { name: 'Open dialog' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open dialog' })).toBeFocused();
});
test('playground edits are isolated and runnable', async ({ page }) => {
  await page.goto('playground/');
  await expect(page.locator('#playground-html')).not.toBeEmpty();
  await page.locator('#playground-block').selectOption('accordion');
  await expect(page.locator('#playground-html')).toHaveValue(/What is Blocks UI\?/);
  await page.locator('#playground-html').fill('<div class="accordion"><div><div>My own question</div><div>My own answer.</div></div></div><script>parent.document.body.textContent="bad";</script>');
  await page.getByRole('button', { name: 'Run preview' }).click();
  const frame = page.frameLocator('#playground-result');
  await expect(frame.locator('summary')).toHaveText('My own question');
  await frame.locator('summary').click();
  await expect(frame.locator('details')).toHaveAttribute('open', '');
  await expect(page.getByRole('heading', { name: 'What will you make?' })).toBeVisible();
});
test('theme export and dark mode update native previews', async ({ page }) => {
  await page.goto('themes/');
  await page.getByLabel('Primary color').selectOption('#295d83');
  await expect(page.locator('.theme-code code')).toContainText('--primary: #295d83');
  await expect(page.frameLocator('.theme-live iframe').first().locator('html')).toHaveAttribute('style', /--primary: #295d83/);
  await page.getByRole('button', { name: /Change color theme/ }).click();
  await page.getByRole('button', { name: /Change color theme/ }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
test('mobile navigation and page layout do not overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['./', 'blocks/', 'docs/getting-started/', 'themes/', 'playground/']) {
    const response = await page.goto(route);
    expect(response.ok(), route).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await expect(page.locator('#mobile-nav')).toBeVisible();
  await page.locator('#mobile-nav').getByRole('link', { name: 'Blocks', exact: true }).click();
  await expect(page).toHaveURL(/blocks\/$/);
});
for (const mode of ['light', 'dark']) {
  test(`representative pages pass automated accessibility checks in ${mode} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
    for (const route of ['./', 'blocks/accordion/', 'components/input/', 'themes/', 'playground/']) {
      await page.goto(route);
      await page.locator('body').waitFor();
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) })), `${route} ${mode}`).toEqual([]);
    }
  });
}
test('registry endpoints contain installable canonical source', async ({ request }) => {
  const response = await request.get('r/accordion.json');
  expect(response.ok()).toBe(true);
  const item = await response.json();
  expect(item.registryDependencies).toEqual(['foundation']);
  expect(item.files.find((file) => file.path.endsWith('.js')).content).toContain('export default function decorate');
});
test('all complete website starters have working nested pages and block resources', async ({ page }) => {
  for (const template of ['saas', 'portfolio', 'blog', 'documentation']) {
    const errors = [];
    const failed = (response) => { if (response.status() >= 400 && response.url().includes('/blocks-ui/')) errors.push(response.url()); };
    page.on('response', failed);
    const response = await page.goto(`examples/${template}/`);
    expect(response.ok()).toBe(true);
    await expect(page.locator('h1').first()).toBeVisible();
    const nestedLink = page.locator('header nav a').filter({ hasNotText: /^Home$/ }).first();
    await nestedLink.click();
    await expect(page.locator('h1').first()).toBeVisible();
    await page.reload();
    expect(errors).toEqual([]);
    page.off('response', failed);
  }
});
test('runtime deduplicates resources, discovers inserted blocks, and preserves content on errors', async ({ page }) => {
  await page.goto('./');
  const result = await page.evaluate(async () => {
    const { loadBlocks, loadDelayed, loadBlock, configure, destroyBlock } = await import('/blocks-ui/runtime/loader.js');
    const root = document.createElement('section');
    root.innerHTML = '<div class="tabs"><div><div>One</div><div>First content</div></div><div><div>Two</div><div>Second content</div></div></div>'.repeat(2);
    document.body.append(root);
    await Promise.all([loadBlocks(root), loadBlocks(root)]);
    const statuses = [...root.children].map((block) => block.dataset.blockStatus);
    const styles = document.querySelectorAll('link[href$="/blocks/tabs/tabs.css"]').length;
    destroyBlock(root.firstElementChild);
    await loadBlock(root.firstElementChild);
    const tablists = root.querySelectorAll('[role=tablist]').length;
    const stop = loadDelayed(root);
    const accordion = document.createElement('div');
    accordion.className = 'accordion';
    accordion.innerHTML = '<div><div>Inserted</div><div>Visible content</div></div>';
    const inserted = new Promise((resolve) => accordion.addEventListener('block:loaded', resolve, { once: true }));
    root.append(accordion);
    await inserted;
    stop();
    configure({ base: '/missing-assets/' });
    const bad = document.createElement('div');
    bad.className = 'cta';
    bad.textContent = 'Content survives a loading failure.';
    root.append(bad);
    await loadBlock(bad);
    return { statuses, styles, tablists, inserted: accordion.querySelector('summary').textContent, error: bad.dataset.blockStatus, text: bad.textContent };
  });
  expect(result).toEqual({ statuses: ['loaded', 'loaded'], styles: 1, tablists: 2, inserted: 'Inserted', error: 'error', text: 'Content survives a loading failure.' });
});

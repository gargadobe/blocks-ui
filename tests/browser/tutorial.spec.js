import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('Hello World tutorial is discoverable, readable, and links to a working finished site', async ({ page }) => {
  await page.goto('docs/getting-started/');
  await page.locator('.prose').getByRole('link', { name: 'Hello World tutorial' }).click();
  await expect(page.getByRole('heading', { name: 'Hello World tutorial', exact: true })).toBeVisible();
  await expect(page.locator('.prose')).toContainText('create my-first-site --template hello-world');
  await expect(page.locator('.prose')).toContainText('BLOCKS_BASE: /${{ github.event.repository.name }}/');
  const links = await page.locator('.prose a').evaluateAll((anchors) => anchors.map((a) => a.href));
  for (const href of links.filter((url) => url.startsWith('http://127.0.0.1:43927/'))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
  await page.getByRole('link', { name: 'Open the finished website' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, world!', exact: true })).toBeVisible();
  const question = page.getByText('Do I need React?', { exact: true });
  await expect(page.locator('.accordion')).toHaveAttribute('data-block-status', 'loaded');
  await question.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.accordion details').first()).toHaveAttribute('open', '');
  await page.locator('.hello-nav').getByRole('link', { name: 'About this site' }).click();
  await expect(page.getByRole('heading', { name: 'About this site' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'About this site' })).toBeVisible();
  await page.getByRole('link', { name: 'Back home' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, world!', exact: true })).toBeVisible();
});

test('tutorial and finished website stay accessible at mobile widths and in dark mode', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme });
    for (const route of ['docs/hello-world/', 'examples/hello-world/', 'examples/hello-world/about/']) {
      await page.goto(route);
      if (route === 'examples/hello-world/') await expect(page.locator('.accordion')).toHaveAttribute('data-block-status', 'loaded');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), route).toBe(true);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
      expect(violations, `${theme}: ${route}`).toEqual([]);
    }
  }
});

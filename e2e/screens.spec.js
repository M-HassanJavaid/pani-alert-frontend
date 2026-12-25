import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { signIn } from './helpers.js';

const DESKTOP = { viewport: { width: 1280, height: 850 }, isMobile: false };
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const SCREENS = {
  'sana@example.com': [
    '/c/home',
    '/c/order',
    '/c/request',
    '/c/track',
    '/c/confirm',
    '/c/orders',
    '/c/messages',
    '/c/profile',
  ],
  'owner@example.com': [
    '/o/dash',
    '/o/requests',
    '/o/trip',
    '/o/due',
    '/o/alerts',
    '/o/customers',
    '/o/earnings',
    '/o/settings',
  ],
  'newowner@example.com': ['/o/setup'],
  'admin@example.com': [
    '/admin/orders',
    '/admin/disputes',
    '/admin/emails',
    '/admin/owners',
    '/admin/areas',
    '/admin/templates',
  ],
};

async function check(page, path) {
  await page.goto(path);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Loading', { exact: true })).toHaveCount(0);
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const found = violations.map((v) => `${path} ${v.id}: ${v.nodes[0].html.slice(0, 160)}`);
  expect.soft(found).toEqual([]);
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect.soft(extra, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
}

for (const [device, options] of [
  ['phone', {}],
  ['desktop', DESKTOP],
])
  for (const [email, paths] of Object.entries(SCREENS))
    test(`${email} screens are accessible on ${device}`, async ({ browser }) => {
      test.slow();
      const page = await signIn(browser, email, options);
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      for (const path of paths) await check(page, path);
      if (email === 'owner@example.com') {
        await page.goto('/o/customers');
        await page.getByRole('table').getByRole('link').first().click();
        await page.waitForURL(/\/o\/customer\//);
        await check(page, new URL(page.url()).pathname);
      }
      expect(errors).toEqual([]);
      await page.context().close();
    });

test('public pages are accessible', async ({ page }) => {
  for (const path of ['/c/login', '/help', '/terms', '/privacy', '/nowhere', '/email/stop#x'])
    await check(page, path);
});

test('sign-in works with the keyboard alone', async ({ page }) => {
  await page.goto('/c/login');
  await page.getByLabel('Email address').focus();
  await page.keyboard.type('hina@example.com');
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('6-digit code')).toBeFocused();
  await page.keyboard.type('123456');
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/c\/home/);
});

test('being offline is shown and stops ordering', async ({ browser }) => {
  const page = await signIn(browser, 'zain@example.com');
  await page.goto('/c/order');
  const order = page.getByRole('button', { name: /Request tanker/ });
  await expect(order).toBeEnabled();
  await page.context().setOffline(true);
  await expect(page.getByText('You are offline')).toBeVisible();
  await expect(order).toBeDisabled();
  await page.context().setOffline(false);
  await expect(order).toBeEnabled();
  await page.context().close();
});

test('a failed load offers a retry, and an ended session returns to the same page', async ({
  browser,
}) => {
  const page = await signIn(browser, 'mariam@example.com');
  await page.route('**/api/v1/orders?*', (route) => route.abort());
  await page.goto('/c/orders');
  await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible({ timeout: 30_000 });
  await page.unroute('**/api/v1/orders?*');
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('table')).toBeVisible();

  await page.context().clearCookies();
  await page.goto('/c/orders');
  await expect(page).toHaveURL(/\/c\/login\?returnTo=%2Fc%2Forders/);
  await page.context().close();
});

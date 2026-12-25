import { expect, test } from '@playwright/test';
import { email, linkIn, runJob, signIn } from './helpers.js';

test.describe.configure({ mode: 'serial' });

const NEW = 'maria@example.com';
let maria;
let ahmed;
let owner;

test.afterAll(async () => {
  await Promise.all([maria, ahmed, owner].map((page) => page?.context().close()));
});

test('a new customer signs up, saves an address and orders in under 3 minutes', async ({
  browser,
}) => {
  const started = Date.now();
  maria = await signIn(browser, NEW, {
    permissions: ['geolocation'],
    geolocation: { latitude: 24.9221, longitude: 67.0901 },
  });
  await expect(maria).toHaveURL(/\/c\/address/);
  await maria.getByLabel('Your name').fill('Maria Ali');
  await maria.getByLabel('Area').selectOption({ label: 'Gulshan-e-Iqbal Block 5' });
  await maria.getByRole('radio', { name: 'House' }).click();
  await maria.getByLabel('Lane or street').fill('Lane 4');
  await maria.getByLabel('House number').fill('11');
  await maria.getByRole('radio', { name: '1,000 gal' }).click();
  await maria.getByLabel('Mobile number').fill('0300-7654321');
  await maria.getByRole('button', { name: 'Use my current location' }).click();
  await maria.getByRole('button', { name: 'Save address' }).click();
  await maria.waitForURL(/\/c\/(home|order)/);

  await maria.goto('/c/order');
  await maria.getByRole('radio', { name: '1,000 gal' }).click();
  await maria.getByRole('radio', { name: /Join neighbours/ }).click();
  await maria.getByRole('button', { name: /Request tanker/ }).click();
  await maria.waitForURL(/\/c\/request/);
  await expect(maria.getByText('Request sent').first()).toBeVisible();
  expect(Date.now() - started).toBeLessThan(180_000);
});

test('a neighbour joins from the alert email and gets a booking within 10 seconds', async ({
  browser,
}) => {
  const alert = await email('ahmed@example.com', 'Your neighbour ordered a tanker');
  // Opened without signing in, as from a mail app.
  const visitor = await browser.newPage();
  await visitor.goto(linkIn(alert, 'join'));
  await visitor.getByRole('button', { name: 'Join the trip' }).click();
  const pressed = Date.now();
  await expect(visitor.getByText('You joined the trip')).toBeVisible();
  const booked = await email('ahmed@example.com', 'You joined the trip');
  expect(Date.now() - pressed).toBeLessThan(10_000);
  expect(booked.text).toMatch(/Delivery code: \d{4}/);
  await visitor.close();

  // Mutual saving: Rs 3,200 water plus half of Rs 600.
  await expect(maria.getByText('Rs 3,500').first()).toBeVisible();
  await expect(maria.getByText('House 12, Lane 4').first()).toBeVisible();
});

test('the owner accepts, delivers with the codes and sees the total', async ({ browser }) => {
  owner = await signIn(browser, 'owner@example.com');
  await owner.goto('/o/requests');
  // Maria took the earliest window, so her trip is listed first.
  const card = owner.getByRole('region').filter({ hasText: 'House 11, Lane 4' }).first();
  await expect(card.getByText('0300-7654321')).toHaveCount(0);
  await card.getByRole('button', { name: 'Accept trip' }).click();
  await owner.waitForURL(/\/o\/trip/);
  await owner.getByRole('button', { name: 'Start trip' }).click();
  // Leaving hours before the window is asked about first.
  await owner.getByRole('button', { name: 'Start now' }).click();

  ahmed = await signIn(browser, 'ahmed@example.com');
  const codeOf = async (page) => {
    await page.goto('/c/track');
    return page
      .getByRole('region', { name: 'Your delivery code' })
      .getByText(/^\d{4}$/)
      .textContent();
  };
  const codes = { 'House 11': await codeOf(maria), 'House 12': await codeOf(ahmed) };

  for (let n = 1; n <= 2; n += 1) {
    const heading = owner.getByRole('heading', { name: new RegExp(`^Stop ${n}: House 1[12]`) });
    await owner.getByRole('button', { name: 'I have arrived' }).click();
    const home = (await heading.textContent()).match(/House 1[12]/)[0];
    await owner.getByRole('button', { name: 'Start filling' }).click();
    const code = owner.getByLabel('Delivery code from the customer');
    if (n === 1) {
      const wrong = codes[home] === '0000' ? '0001' : '0000';
      await code.fill(wrong);
      await owner.getByRole('button', { name: 'Complete delivery' }).click();
      await expect(owner.getByText(/4 tries left/)).toBeVisible();
    }
    await code.fill(codes[home]);
    await owner.getByRole('button', { name: 'Complete delivery' }).click();
    if (n === 1) await expect(owner.getByRole('heading', { name: /^Stop 2/ })).toBeVisible();
  }
  await expect(owner.getByText('Trip complete')).toBeVisible();
  await expect(owner.getByText('2,000 gal delivered, Rs 7,000 earned')).toBeVisible();
});

test('the customer sees the delivery live and confirms it', async () => {
  await maria.getByRole('link', { name: 'Confirm what you received' }).click();
  await maria.getByRole('radio', { name: '5 stars' }).click();
  await maria.getByRole('button', { name: 'Confirm delivery' }).click();
  await maria.waitForURL(/\/c\/home/);

  await ahmed.goto('/c/confirm');
  await ahmed.getByRole('radio', { name: 'Less than ordered' }).click();
  await ahmed.getByLabel('Gallons received').last().fill('500');
  await expect(ahmed.getByText('Rs 1,750')).toBeVisible();
  await ahmed.getByRole('button', { name: 'Confirm delivery' }).click();
  await ahmed.waitForURL(/\/c\/home/);
  await owner.goto('/o/dash');
  await expect(owner.getByText(/Received 500 of 1,000 gal/)).toBeVisible();
});

test('a reminder is answered from the email, and stop really stops them', async ({ browser }) => {
  await owner.goto('/o/due');
  await owner.getByLabel('Select House 3, Lane 5').check();
  await owner.getByRole('button', { name: 'Send reminders to 1 selected' }).click();
  await expect(owner.getByText('Reminder sent').first()).toBeVisible();
  const reminder = await email('usman@example.com', /run low/);
  const visitor = await browser.newPage();
  await visitor.goto(linkIn(reminder, 'order'));
  await visitor.getByRole('button', { name: 'Place my order' }).click();
  await expect(visitor.getByText('Your water is booked')).toBeVisible();
  await email('usman@example.com', 'Your water is booked');

  const alert = await email('kamran@example.com', 'Your neighbour ordered a tanker');
  await visitor.goto(linkIn(alert, 'stop'));
  await visitor.getByRole('button', { name: 'Stop these emails' }).click();
  await expect(visitor.getByText('Reminder emails are off')).toBeVisible();
  await visitor.close();
  await owner.goto('/o/due');
  await expect(owner.getByLabel('Select House 4, Lane 1')).toBeDisabled();
});

test('the evening forecast is one email that follows the alert level', async () => {
  await owner.goto('/o/alerts');
  await Promise.all([
    owner.waitForResponse((r) => r.request().method() === 'PATCH' && r.ok()),
    owner.getByRole('radio', { name: '80% or more' }).click(),
  ]);
  await runJob('forecastNightly');
  await runJob('forecastNightly');
  // It waits for 7 pm, so check that exactly one is queued for the owner.
  const admin = await signIn(owner.context().browser(), 'admin@example.com');
  await admin.goto('/admin/emails');
  await admin.getByLabel('Search emails').fill('owner_forecast');
  const summary = admin.locator('summary');
  await expect(summary).toHaveCount(1);
  await summary.click();
  const text = await admin.getByText(/^Likely orders in the next 24 hours/).textContent();
  const chances = [...text.matchAll(/\((\d+)%\)/g)].map((m) => Number(m[1]));
  expect(chances.length).toBeGreaterThan(0);
  expect(chances.length).toBeLessThanOrEqual(3);
  expect(Math.min(...chances)).toBeGreaterThanOrEqual(80);
  await admin.context().close();
});

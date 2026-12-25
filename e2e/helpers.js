import { expect } from '@playwright/test';

const API = 'http://localhost:4100';

/** A signed-in page in its own browser context, like a separate phone. */
export async function signIn(browser, email, options = {}) {
  const context = await browser.newContext({ reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  await page.goto('/c/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByRole('button', { name: 'Verify and continue' }).click();
  await page.waitForURL((url) => !url.pathname.includes('login'));
  return page;
}

/** Waits for the newest email to `to` with this subject. */
export async function email(to, subject) {
  let found;
  await expect
    .poll(async () => {
      const res = await fetch(`${API}/test/emails?to=${encodeURIComponent(to)}`);
      found = (await res.json()).findLast((m) =>
        subject instanceof RegExp ? subject.test(m.subject) : m.subject === subject,
      );
      return Boolean(found);
    })
    .toBe(true);
  return found;
}

/** The path behind an email's button, such as `join`, `order` or `stop`. */
export const linkIn = (mail, action) =>
  mail.text.match(new RegExp(`/email/${action}#\\S+`))?.[0] ?? null;

export const runJob = (name) => fetch(`${API}/test/jobs/${name}`, { method: 'POST' });

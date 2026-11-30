import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { mailsTo, uniqueEmail } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('foodlog.lang', 'en'));
});

test('a visitor reaches the operator through the contact form', async ({ page, request }) => {
  const email = uniqueEmail('visitor');
  const text = `Question ${Date.now()} about the export`;

  await page.goto('/login');
  await page
    .getByRole('navigation', { name: 'Legal' })
    .getByRole('link', { name: 'Contact' })
    .click();
  await expect(page).toHaveURL(/\/contact$/);

  await page.getByLabel('Name').fill('Max Muster');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Message').fill(text);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Thank you, your message has been sent.')).toBeVisible();

  await expect
    .poll(async () =>
      (await mailsTo(request, 'operator@example.com')).some((m) => m.text.includes(text)),
    )
    .toBe(true);
  const mail = (await mailsTo(request, 'operator@example.com')).find((m) => m.text.includes(text));
  expect(mail?.replyTo).toBe(email);
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });

    test('contact page has no serious violations', async ({ page }) => {
      await page.goto('/contact');
      await page.getByRole('button', { name: 'Send message' }).waitFor();
      const results = await new AxeBuilder({ page }).analyze();
      const serious = results.violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .flatMap((v) =>
          v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? v.help})`),
        );
      expect(serious).toEqual([]);
    });
  });
}

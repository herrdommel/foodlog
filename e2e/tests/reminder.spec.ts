import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { choose, loginViaApi, mailsTo, registerVerified, runReminders } from './helpers.ts';

test('turns on the email reminder and receives it', async ({ page, request }) => {
  await page.addInitScript(() => localStorage.setItem('foodlog.lang', 'en'));
  const { email } = await registerVerified(page);
  await loginViaApi(page, email);
  await page.goto('/profile');

  const card = page.getByRole('region', { name: 'Email reminder' });
  await expect(card).toBeVisible();
  await card.getByRole('checkbox', { name: 'Remind me by email' }).click();
  await choose(page, 'Time of day', '00:00');
  await card.getByRole('button', { name: 'Save' }).click();
  await expect(card.getByText('Saved')).toBeVisible();

  const results = await new AxeBuilder({ page }).include('main').analyze();
  expect(
    results.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')),
  ).toEqual([]);

  await runReminders(request);
  const reminders = (await mailsTo(request, email)).filter((mail) =>
    mail.subject.includes('reminder'),
  );
  expect(reminders).toHaveLength(1);
  expect(reminders[0]!.text).toContain('/profile');

  await runReminders(request);
  expect(
    (await mailsTo(request, email)).filter((mail) => mail.subject.includes('reminder')),
  ).toHaveLength(1);
});

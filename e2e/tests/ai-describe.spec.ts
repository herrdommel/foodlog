import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginViaApi, ORIGIN, registerVerified, setFeature } from './helpers.ts';

let email: string;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('foodlog.lang', 'en'));
  ({ email } = await registerVerified(page));
  await loginViaApi(page, email);
  await setFeature(page, email, 'ai_analysis', true);
  await setFeature(page, email, 'ai_describe', true);
});

async function configure(page: Page) {
  const headers = { origin: ORIGIN };
  await page.request.put('/api/ai/keys/anthropic', {
    data: { apiKey: 'mock-valid-key-1234' },
    headers,
  });
  await page.request.patch('/api/ai/settings', {
    data: { provider: 'anthropic', model: 'mock-large' },
    headers,
  });
}

async function consent(page: Page) {
  await page.goto('/ai');
  const card = page.getByRole('region', { name: 'Consent for meal descriptions' });
  await card.getByRole('checkbox').click();
  await card.getByRole('button', { name: 'Give consent' }).click();
  await expect(card.getByText(/Consent given on/)).toBeVisible();
}

async function openPanel(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Meal', exact: true }).click();
  await page.getByRole('button', { name: 'Describe the meal' }).click();
  return page.getByRole('region', { name: 'Describe the meal' });
}

async function describeMeal(page: Page) {
  const panel = await openPanel(page);
  await panel.getByLabel('What did you eat or drink?').fill('Porridge with milk and blueberries');
  await panel.getByRole('button', { name: 'Find ingredients' }).click();
  return panel;
}

test('is hidden while the flag is off', async ({ page }) => {
  await setFeature(page, email, 'ai_describe', false);
  await page.goto('/');
  await page.getByRole('button', { name: 'Meal', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Describe the meal' })).toHaveCount(0);
});

test('sends the user to the setup while key or consent are missing', async ({ page }) => {
  const panel = await openPanel(page);
  await expect(panel.getByText(/needs your AI provider/)).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Set it up' })).toHaveAttribute('href', '/ai');
  await expect(panel.getByLabel('What did you eat or drink?')).toHaveCount(0);
});

test('turns a description into ingredients of the meal', async ({ page }) => {
  await configure(page);
  await consent(page);
  const panel = await describeMeal(page);
  await expect(panel.getByText('Blueberries')).toBeVisible();
  await expect(panel.getByText('This is a guess by the AI')).toBeVisible();
  await panel.getByRole('button', { name: /^Add \d+ to the meal$/ }).click();

  await page.getByLabel('Title (optional)').fill('Described breakfast');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  const card = page.getByRole('listitem').filter({ hasText: 'Described breakfast' });
  await expect(card).toContainText('Milk');
  await expect(card).toContainText('Oats');
  await expect(card).toContainText('Blueberries');
});

test('stops sending text once the consent is withdrawn', async ({ page }) => {
  await configure(page);
  await consent(page);
  const card = page.getByRole('region', { name: 'Consent for meal descriptions' });
  await card.getByRole('button', { name: 'Withdraw consent' }).click();
  await expect(card.getByRole('checkbox')).toBeVisible();
  const response = await page.request.post('/api/ai/describe', {
    headers: { origin: ORIGIN },
    data: { text: 'Toast with butter' },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error.code).toBe('describe_consent_required');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });

    test('describe panel with suggestions has no serious violations', async ({ page }) => {
      await configure(page);
      await consent(page);
      const serious = async () =>
        (await new AxeBuilder({ page }).analyze()).violations
          .filter((v) => v.impact === 'serious' || v.impact === 'critical')
          .flatMap((v) =>
            v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? v.help})`),
          );
      const panel = await openPanel(page);
      await panel.getByLabel('What did you eat or drink?').waitFor();
      expect(await serious()).toEqual([]);
      await panel.getByLabel('What did you eat or drink?').fill('Porridge');
      await panel.getByRole('button', { name: 'Find ingredients' }).click();
      await panel.getByText('This is a guess by the AI').waitFor();
      expect(await serious()).toEqual([]);
    });
  });
}

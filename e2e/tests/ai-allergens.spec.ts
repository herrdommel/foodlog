import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { loginViaApi, ORIGIN, registerVerified, setFeature } from './helpers.ts';

let email: string;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('foodlog.lang', 'en'));
  ({ email } = await registerVerified(page));
  await loginViaApi(page, email);
  await setFeature(page, email, 'ai_analysis', true);
  await setFeature(page, email, 'ai_allergens', true);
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
  const card = page.getByRole('region', { name: 'Consent for allergen detection' });
  await card.getByRole('checkbox').click();
  await card.getByRole('button', { name: 'Give consent' }).click();
  await expect(card.getByText(/Consent given on/)).toBeVisible();
}

async function openCreate(page: Page) {
  await page.goto('/ingredients');
  const create = page.getByRole('region', { name: 'Create your own ingredient' });
  await create.getByLabel('Name').fill('Grandma yogurt');
  return create;
}

test('is hidden while the flag is off', async ({ page }) => {
  await setFeature(page, email, 'ai_allergens', false);
  await openCreate(page);
  await expect(page.getByRole('button', { name: 'Detect allergens with AI' })).toHaveCount(0);
});

test('sends the user to the setup while key or consent are missing', async ({ page }) => {
  const create = await openCreate(page);
  await create.getByRole('button', { name: 'Detect allergens with AI' }).click();
  await expect(create.getByText(/needs your AI provider/)).toBeVisible();
  await expect(create.getByRole('link', { name: 'Set it up' })).toHaveAttribute('href', '/ai');
});

test('ticks the detected allergens of a new ingredient', async ({ page }) => {
  await configure(page);
  await consent(page);
  const create = await openCreate(page);
  await create.getByRole('checkbox', { name: 'Gluten' }).click();
  await create.getByRole('button', { name: 'Detect allergens with AI' }).click();
  await expect(create.getByText(/guess by the AI/)).toBeVisible();
  await expect(create.getByRole('checkbox', { name: 'Lactose' })).toBeChecked();
  await expect(create.getByRole('checkbox', { name: 'Milk protein' })).toBeChecked();
  await expect(create.getByRole('checkbox', { name: 'Gluten' })).toBeChecked();

  await create.getByRole('button', { name: 'Create' }).click();
  const mine = page.getByRole('region', { name: 'My ingredients' });
  await expect(mine.getByText('Grandma yogurt')).toBeVisible();
  await expect(mine.getByText('Lactose')).toBeVisible();
});

test('checks all unmarked ingredients at once and removes their marker on save', async ({
  page,
}) => {
  await configure(page);
  await consent(page);
  const headers = { origin: ORIGIN };
  await page.request.post('/api/ingredients', {
    headers,
    data: { name: 'Grandma yogurt', allergens: [] },
  });
  await page.request.post('/api/ingredients', {
    headers,
    data: { name: 'Spring brew', allergens: [] },
  });
  await page.request.post('/api/ingredients', {
    headers,
    data: { name: 'Already tagged', allergens: ['soy'] },
  });
  await page.goto('/ingredients');

  const bulk = page.getByRole('region', { name: 'Check allergens with AI' });
  await expect(bulk.getByText(/2 of your ingredients have not been checked/)).toBeVisible();
  await bulk.getByRole('button', { name: 'Detect allergens for all' }).click();
  await expect(bulk.getByRole('group')).toHaveCount(2);
  await bulk.getByRole('button', { name: 'Save 2 ingredients' }).click();

  await expect(bulk).toHaveCount(0);
  const mine = page.getByRole('region', { name: 'My ingredients' });
  await expect(mine.getByText(/Allergens not checked yet/)).toHaveCount(0);
});

test('stops sending names once the consent is withdrawn', async ({ page }) => {
  await configure(page);
  await consent(page);
  const card = page.getByRole('region', { name: 'Consent for allergen detection' });
  await card.getByRole('button', { name: 'Withdraw consent' }).click();
  await expect(card.getByRole('checkbox')).toBeVisible();
  const response = await page.request.post('/api/ai/allergens', {
    headers: { origin: ORIGIN },
    data: { name: 'Butter' },
  });
  expect(response.status()).toBe(403);
  expect((await response.json()).error.code).toBe('allergens_consent_required');
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibility (${scheme})`, () => {
    test.use({ colorScheme: scheme });

    test('create form with the detection result has no serious violations', async ({ page }) => {
      await configure(page);
      await consent(page);
      const create = await openCreate(page);
      await create.getByRole('button', { name: 'Detect allergens with AI' }).click();
      await create.getByText(/guess by the AI/).waitFor();
      const serious = (await new AxeBuilder({ page }).analyze()).violations
        .filter((v) => v.impact === 'serious' || v.impact === 'critical')
        .flatMap((v) =>
          v.nodes.map((n) => `${v.id}: ${n.target.join(' ')} (${n.any[0]?.message ?? v.help})`),
        );
      expect(serious).toEqual([]);
    });
  });
}

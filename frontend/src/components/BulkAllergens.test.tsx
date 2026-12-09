import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AiAllergensBulkResultDto, AiSettingsDto, CustomIngredientDto } from '@foodlog/shared';
import { meResponse, mockLoggedIn, renderElement } from '../test/render.tsx';
import { server } from '../test/server.ts';
import { BulkAllergens } from './BulkAllergens.tsx';

const settings = (consent: boolean): AiSettingsDto => ({
  provider: 'anthropic',
  model: 'mock-large',
  keys: {
    anthropic: { configured: true, last4: '1234' },
    openai: { configured: false, last4: null },
  },
  consent: { given: true, version: 2, currentVersion: 2, at: null },
  photoConsent: { given: false, at: null },
  describeConsent: { given: false, at: null },
  allergensConsent: { given: consent, at: null },
});

const ingredient = (id: string, name: string): CustomIngredientDto => ({
  id,
  names: { und: name },
  custom: true,
  allergens: [],
  allergensReviewed: false,
  entryCount: 0,
});

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const pending = [ingredient(A, 'Grandma yogurt'), ingredient(B, 'Spring brew')];

function setup(options: { consent?: boolean; flag?: boolean } = {}) {
  const { consent = true, flag = true } = options;
  const calls: { excludeIds: string[] }[] = [];
  const patched: { id: string; body: unknown }[] = [];
  mockLoggedIn({
    ...meResponse,
    features: { ...meResponse.features, ai_analysis: true, ai_allergens: flag },
  });
  const batches: AiAllergensBulkResultDto[] = [
    {
      items: [{ id: A, name: 'Grandma yogurt', allergens: ['lactose'] }],
      remaining: 1,
      provider: 'anthropic',
      model: 'mock-large',
    },
    {
      items: [
        { id: B, name: 'Spring brew', allergens: [] },
        { id: C, name: 'Third', allergens: ['egg'] },
      ],
      remaining: 0,
      provider: 'anthropic',
      model: 'mock-large',
    },
  ];
  server.use(
    http.get('/api/ai/settings', () => HttpResponse.json(settings(consent))),
    http.post('/api/ai/allergens-bulk', async ({ request }) => {
      calls.push((await request.json()) as { excludeIds: string[] });
      return HttpResponse.json(batches[calls.length - 1]);
    }),
    http.patch('/api/ingredients/:id', async ({ request, params }) => {
      patched.push({ id: String(params.id), body: await request.json() });
      return HttpResponse.json({});
    }),
  );
  return { calls, patched };
}

describe('BulkAllergens', () => {
  it('renders nothing while the flag is off or nothing is pending', async () => {
    setup({ flag: false });
    const view = renderElement(<BulkAllergens pending={pending} />);
    await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument());
    view.unmount();
    setup();
    renderElement(<BulkAllergens pending={[]} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('fetches every batch, lets the user adjust and saves all with the marker', async () => {
    const { calls, patched } = setup();
    renderElement(<BulkAllergens pending={pending} />);
    expect(
      await screen.findByText(/2 of your ingredients have not been checked/),
    ).toBeInTheDocument();
    await userEvent.click(await screen.findByRole('button', { name: 'Detect allergens for all' }));

    const yogurt = await screen.findByRole('group', { name: 'Grandma yogurt' });
    expect(calls).toEqual([{ excludeIds: [] }, { excludeIds: [A] }]);
    expect(within(yogurt).getByRole('checkbox', { name: 'Lactose' })).toBeChecked();
    await userEvent.click(within(yogurt).getByRole('checkbox', { name: 'Milk protein' }));

    await userEvent.click(screen.getByRole('button', { name: 'Save 3 ingredients' }));
    await waitFor(() => expect(patched).toHaveLength(3));
    expect(patched).toEqual([
      { id: A, body: { allergens: ['lactose', 'milk_protein'] } },
      { id: B, body: { allergens: [] } },
      { id: C, body: { allergens: ['egg'] } },
    ]);
    await waitFor(() => expect(screen.queryByRole('group')).not.toBeInTheDocument());
  });

  it('saves nothing when the proposals are discarded', async () => {
    const { patched } = setup();
    renderElement(<BulkAllergens pending={pending} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Detect allergens for all' }));
    await screen.findByRole('group', { name: 'Grandma yogurt' });
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(screen.getByRole('button', { name: 'Detect allergens for all' })).toBeInTheDocument();
    expect(patched).toEqual([]);
  });

  it('points to the setup when the consent is missing and sends nothing', async () => {
    const { calls } = setup({ consent: false });
    renderElement(<BulkAllergens pending={pending} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Detect allergens for all' }));
    expect(await screen.findByText(/needs your AI provider/)).toBeInTheDocument();
    expect(calls).toEqual([]);
  });
});

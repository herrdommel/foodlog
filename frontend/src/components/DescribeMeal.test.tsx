import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import type { AiDescribeResultDto, AiSettingsDto } from '@foodlog/shared';
import { renderElement } from '../test/render.tsx';
import { server } from '../test/server.ts';
import { DescribeMeal } from './DescribeMeal.tsx';

const settings = (consent: boolean): AiSettingsDto => ({
  provider: 'anthropic',
  model: 'mock-large',
  keys: {
    anthropic: { configured: true, last4: '1234' },
    openai: { configured: false, last4: null },
  },
  consent: { given: true, version: 2, currentVersion: 2, at: null },
  photoConsent: { given: false, at: null },
  describeConsent: { given: consent, at: null },
  allergensConsent: { given: false, at: null },
});

const result: AiDescribeResultDto = {
  provider: 'anthropic',
  model: 'mock-large',
  suggestions: {
    matched: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        names: { de: 'Milch', en: 'Milk' },
        custom: false,
        allergens: ['lactose'],
      },
    ],
    proposed: [{ name: 'Blueberries', allergens: [], source: 'ingredient' }],
  },
};

function setup(consent = true) {
  const bodies: unknown[] = [];
  server.use(
    http.get('/api/ai/settings', () => HttpResponse.json(settings(consent))),
    http.post('/api/ai/describe', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(result);
    }),
    http.post('/api/ingredients', async ({ request }) => {
      const body = (await request.json()) as { name: string };
      return HttpResponse.json({
        id: 'new-1',
        names: { und: body.name },
        custom: true,
        allergens: [],
      });
    }),
  );
  const onAdd = vi.fn();
  renderElement(<DescribeMeal onAdd={onAdd} />);
  return { onAdd, bodies };
}

describe('DescribeMeal', () => {
  it('points to the setup when the consent for meal descriptions is missing', async () => {
    setup(false);
    await userEvent.click(screen.getByRole('button', { name: 'Describe the meal' }));
    expect(await screen.findByText(/needs your AI provider/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set it up' })).toHaveAttribute('href', '/ai');
    expect(screen.queryByLabelText('What did you eat or drink?')).not.toBeInTheDocument();
  });

  it('says where the text goes and only sends once there is something to send', async () => {
    setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Describe the meal' }));
    expect(
      await screen.findByText(/sent to Anthropic \(Claude\) \(mock-large\)/),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find ingredients' })).toBeDisabled();
    await user.type(screen.getByLabelText('What did you eat or drink?'), '  ');
    expect(screen.getByRole('button', { name: 'Find ingredients' })).toBeDisabled();
  });

  it('adds the checked suggestions to the meal', async () => {
    const { onAdd, bodies } = setup();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Describe the meal' }));
    await user.type(
      await screen.findByLabelText('What did you eat or drink?'),
      'Porridge with milk and blueberries',
    );
    await user.click(screen.getByRole('button', { name: 'Find ingredients' }));
    expect(await screen.findByText('Blueberries')).toBeInTheDocument();
    expect(
      screen.getByText('This is a guess by the AI. Check it before you add it.'),
    ).toBeVisible();
    expect(bodies).toEqual([{ text: 'Porridge with milk and blueberries' }]);

    await user.click(screen.getByRole('button', { name: 'Add 2 to the meal' }));
    await waitFor(() => expect(onAdd).toHaveBeenCalled());
    expect(
      onAdd.mock.calls[0]![0].map(
        (i: { names: { en?: string; und?: string } }) => i.names.en ?? i.names.und,
      ),
    ).toEqual(['Milk', 'Blueberries']);
    expect(screen.queryByLabelText('What did you eat or drink?')).not.toBeInTheDocument();
  });

  it('shows the server error when the analysis fails', async () => {
    setup();
    server.use(
      http.post('/api/ai/describe', () =>
        HttpResponse.json({ error: { code: 'ai_rate_limited', message: '' } }, { status: 429 }),
      ),
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Describe the meal' }));
    await user.type(await screen.findByLabelText('What did you eat or drink?'), 'Toast');
    await user.click(screen.getByRole('button', { name: 'Find ingredients' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('provider limit');
  });
});

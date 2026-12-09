import { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { AiSettingsDto, Allergen } from '@foodlog/shared';
import { meResponse, mockLoggedIn, renderElement } from '../test/render.tsx';
import { server } from '../test/server.ts';
import { DetectAllergens } from './DetectAllergens.tsx';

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

function Harness({ initial = [] }: { initial?: Allergen[] }) {
  const [value, setValue] = useState<Allergen[]>(initial);
  return (
    <>
      <DetectAllergens name="Yogurt" value={value} onChange={setValue} />
      <output aria-label="selected">{value.join(',')}</output>
    </>
  );
}

function setup(options: { consent?: boolean; flag?: boolean; allergens?: Allergen[] } = {}) {
  const { consent = true, flag = true, allergens = ['lactose', 'milk_protein'] } = options;
  const bodies: unknown[] = [];
  mockLoggedIn({
    ...meResponse,
    features: { ...meResponse.features, ai_analysis: true, ai_allergens: flag },
  });
  server.use(
    http.get('/api/ai/settings', () => HttpResponse.json(settings(consent))),
    http.post('/api/ai/allergens', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ allergens, provider: 'anthropic', model: 'mock-large' });
    }),
  );
  return bodies;
}

describe('DetectAllergens', () => {
  it('renders nothing while the flag is off', async () => {
    setup({ flag: false });
    renderElement(<Harness />);
    expect(await screen.findByLabelText('selected')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('adds the detected allergens to the selection and keeps the existing ones', async () => {
    const bodies = setup();
    renderElement(<Harness initial={['gluten', 'lactose']} />);
    const button = await screen.findByRole('button', { name: 'Detect allergens with AI' });
    expect(await screen.findByText(/sent to Anthropic/)).toBeInTheDocument();
    await userEvent.click(button);
    expect(await screen.findByText(/guess by the AI/)).toBeInTheDocument();
    expect(screen.getByLabelText('selected')).toHaveTextContent('gluten,lactose,milk_protein');
    expect(bodies).toEqual([{ name: 'Yogurt' }]);
  });

  it('says so when nothing was found and leaves the selection alone', async () => {
    setup({ allergens: [] });
    renderElement(<Harness initial={['gluten']} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Detect allergens with AI' }));
    expect(await screen.findByText(/found no allergens/)).toBeInTheDocument();
    expect(screen.getByLabelText('selected')).toHaveTextContent('gluten');
  });

  it('points to the setup when the consent is missing and sends nothing', async () => {
    const bodies = setup({ consent: false });
    renderElement(<Harness />);
    await screen.findByRole('button', { name: 'Detect allergens with AI' });
    await userEvent.click(screen.getByRole('button', { name: 'Detect allergens with AI' }));
    expect(await screen.findByText(/needs your AI provider/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set it up' })).toHaveAttribute('href', '/ai');
    expect(bodies).toEqual([]);
  });
});

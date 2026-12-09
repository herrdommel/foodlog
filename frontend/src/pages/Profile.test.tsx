import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import type { ReminderSettings } from '@foodlog/shared';
import { server } from '../test/server.ts';
import { choose } from '../test/select.ts';
import { meResponse, mockLoggedIn, renderApp } from '../test/render.tsx';

describe('profile page', () => {
  it('shows account data', async () => {
    mockLoggedIn();
    renderApp('/profile');
    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByText('anna@example.com')).toBeInTheDocument();
  });

  it('changes the avatar to a preset', async () => {
    mockLoggedIn();
    let body: unknown;
    server.use(
      http.patch('/api/me', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          ...meResponse,
          user: { ...meResponse.user, avatar: 'preset:4' },
        });
      }),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Choose avatar 4' }));
    expect(body).toEqual({ avatar: 'preset:4' });
    expect(await screen.findByRole('button', { name: 'Choose avatar 4' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('requests an email change with the current password', async () => {
    mockLoggedIn();
    let body: unknown;
    server.use(
      http.post('/api/me/email', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 'confirmation_sent' }, { status: 202 });
      }),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('New email address'), 'new@example.com');
    await user.type(screen.getByLabelText('Current password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Request change' }));
    expect(
      await screen.findByText('If the address can be used, we sent a confirmation link to it.'),
    ).toBeInTheDocument();
    expect(body).toEqual({ newEmail: 'new@example.com', password: 'correct horse battery' });
  });

  it('does not ask Google-only users for a password', async () => {
    mockLoggedIn({ ...meResponse, user: { ...meResponse.user, hasPassword: false } });
    renderApp('/profile');
    await screen.findByLabelText('New email address');
    expect(screen.queryByLabelText('Current password')).not.toBeInTheDocument();
  });

  it('sends a password reset link', async () => {
    mockLoggedIn();
    server.use(
      http.post('/api/me/password-reset', () =>
        HttpResponse.json({ status: 'ok' }, { status: 202 }),
      ),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByText('The link has been sent.')).toBeInTheDocument();
  });

  it('offers the data export as a download', async () => {
    mockLoggedIn();
    renderApp('/profile');
    const link = await screen.findByRole('link', { name: 'Download data as JSON' });
    expect(link).toHaveAttribute('href', '/api/me/export');
    expect(link).toHaveAttribute('download');
  });

  it('deletes the account only after confirming the email and password', async () => {
    mockLoggedIn();
    let body: unknown;
    server.use(
      http.post('/api/me/delete', async ({ request }) => {
        body = await request.json();
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    const card = within(await screen.findByRole('region', { name: 'Delete account' }));
    expect(card.queryByLabelText('Password')).not.toBeInTheDocument();
    await user.click(card.getByRole('button', { name: 'Delete account …' }));
    await user.type(card.getByLabelText('Enter your email address to confirm'), 'anna@example.com');
    await user.type(card.getByLabelText('Password'), 'correct horse battery');
    expect(body).toBeUndefined();
    server.use(
      http.get('/api/me', () =>
        HttpResponse.json({ error: { code: 'unauthenticated', message: '' } }, { status: 401 }),
      ),
      http.get('/api/auth/config', () =>
        HttpResponse.json({ publicRegistration: false, googleLogin: false }),
      ),
    );
    await user.click(card.getByRole('button', { name: 'Delete account permanently' }));
    await waitFor(() =>
      expect(body).toEqual({ confirmEmail: 'anna@example.com', password: 'correct horse battery' }),
    );
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('does not ask users without a password for one', async () => {
    mockLoggedIn({ ...meResponse, user: { ...meResponse.user, hasPassword: false } });
    renderApp('/profile');
    const user = userEvent.setup();
    const card = within(await screen.findByRole('region', { name: 'Delete account' }));
    await user.click(card.getByRole('button', { name: 'Delete account …' }));
    expect(card.queryByLabelText('Password')).not.toBeInTheDocument();
  });

  it('shows why a deletion was refused', async () => {
    mockLoggedIn();
    server.use(
      http.post('/api/me/delete', () =>
        HttpResponse.json({ error: { code: 'last_admin', message: '' } }, { status: 409 }),
      ),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    const card = within(await screen.findByRole('region', { name: 'Delete account' }));
    await user.click(card.getByRole('button', { name: 'Delete account …' }));
    await user.type(card.getByLabelText('Enter your email address to confirm'), 'anna@example.com');
    await user.type(card.getByLabelText('Password'), 'correct horse battery');
    await user.click(card.getByRole('button', { name: 'Delete account permanently' }));
    expect(await card.findByRole('alert')).toHaveTextContent(/last administrator/);
  });
});

describe('email reminder', () => {
  it('saves the chosen time', async () => {
    mockLoggedIn();
    let body: ReminderSettings | undefined;
    server.use(
      http.get('/api/me/reminder', () => HttpResponse.json({ enabled: false, hour: 20 })),
      http.put('/api/me/reminder', async ({ request }) => {
        body = (await request.json()) as ReminderSettings;
        return HttpResponse.json(body!);
      }),
    );
    renderApp('/profile');
    const user = userEvent.setup();
    await user.click(await screen.findByRole('checkbox', { name: 'Remind me by email' }));
    await choose(user, 'Time of day (your time zone)', '18:00');
    await user.click(
      within(screen.getByRole('region', { name: 'Email reminder' })).getByRole('button', {
        name: 'Save',
      }),
    );
    expect(await screen.findByText('Saved', { selector: 'span' })).toBeInTheDocument();
    expect(body).toEqual({ enabled: true, hour: 18 });
  });

  it('is hidden when the feature is off', async () => {
    mockLoggedIn({ ...meResponse, features: { ...meResponse.features, email_reminders: false } });
    renderApp('/profile');
    await screen.findByRole('heading', { name: 'Profile' });
    expect(screen.queryByRole('region', { name: 'Email reminder' })).not.toBeInTheDocument();
  });
});

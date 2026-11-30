import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../test/server.ts';
import { mockGuest, renderApp } from '../test/render.tsx';

async function fill() {
  await userEvent.type(screen.getByLabelText('Name'), 'Max Muster');
  await userEvent.type(screen.getByLabelText('Email'), 'max@example.com');
  await userEvent.type(screen.getByLabelText('Message'), 'Hello, a question about the export.');
}

describe('contact page', () => {
  it('sends the message and confirms it', async () => {
    mockGuest();
    let received: unknown;
    server.use(
      http.post('/api/contact', async ({ request }) => {
        received = await request.json();
        return HttpResponse.json({ status: 'ok' }, { status: 202 });
      }),
    );
    renderApp('/contact');
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByText('Thank you, your message has been sent.')).toBeInTheDocument();
    expect(received).toEqual({
      name: 'Max Muster',
      email: 'max@example.com',
      message: 'Hello, a question about the export.',
      website: '',
    });
  });

  it('shows the error and keeps the input when sending fails', async () => {
    mockGuest();
    server.use(
      http.post('/api/contact', () =>
        HttpResponse.json({ error: { code: 'mail_failed', message: '' } }, { status: 502 }),
      ),
    );
    renderApp('/contact');
    await fill();
    await userEvent.click(screen.getByRole('button', { name: 'Send message' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('The email could not be sent.');
    await waitFor(() => expect(screen.getByLabelText('Name')).toHaveValue('Max Muster'));
  });

  it('is linked in the footer of public pages', async () => {
    mockGuest();
    renderApp('/login');
    expect(await screen.findByRole('link', { name: 'Contact' })).toHaveAttribute(
      'href',
      '/contact',
    );
  });
});

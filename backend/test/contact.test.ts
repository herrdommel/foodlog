import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, post, type TestApp } from './helpers.ts';

let t: TestApp;
let closed: TestApp;

const message = {
  name: 'Max Muster',
  email: 'Max@Example.com',
  message: 'Hello, I have a question about the export.',
};

beforeAll(async () => {
  t = await createTestApp({ CONTACT_TO: 'operator@example.com' });
  closed = await createTestApp();
});

afterAll(async () => {
  await t.close();
  await closed.close();
});

describe('POST /api/contact', () => {
  it('mails the message to the operator with the visitor as reply address', async () => {
    t.mailer.outbox.length = 0;
    const response = await post(t.app, '/api/contact', message);
    expect(response.statusCode).toBe(202);
    expect(t.mailer.outbox).toHaveLength(1);
    const mail = t.mailer.outbox[0]!;
    expect(mail.to).toBe('operator@example.com');
    expect(mail.replyTo).toBe('max@example.com');
    expect(mail.text).toContain('Max Muster');
    expect(mail.text).toContain('question about the export');
  });

  it('answers a filled honeypot like a success without sending anything', async () => {
    t.mailer.outbox.length = 0;
    const response = await post(t.app, '/api/contact', { ...message, website: 'https://spam' });
    expect(response.statusCode).toBe(202);
    expect(t.mailer.outbox).toHaveLength(0);
  });

  it('validates the input', async () => {
    const strict = await createTestApp({ CONTACT_TO: 'operator@example.com' });
    for (const payload of [
      { ...message, email: 'not-an-email' },
      { ...message, name: '  ' },
      { ...message, message: 'short' },
      { ...message, message: 'x'.repeat(5001) },
    ]) {
      expect((await post(strict.app, '/api/contact', payload)).statusCode).toBe(400);
    }
    expect(strict.mailer.outbox).toHaveLength(0);
    await strict.close();
  });

  it('rejects cross-origin posts', async () => {
    const response = await t.app.inject({
      method: 'POST',
      url: '/api/contact',
      payload: message,
      headers: { origin: 'https://evil.example' },
    });
    expect(response.statusCode).toBe(403);
  });

  it('is not available without a recipient', async () => {
    const response = await post(closed.app, '/api/contact', message);
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('contact_unavailable');
  });

  it('reports a mail failure', async () => {
    const failing = await createTestApp({ CONTACT_TO: 'operator@example.com' });
    failing.mailer.send = async () => {
      throw new Error('smtp down');
    };
    const response = await post(failing.app, '/api/contact', message);
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe('mail_failed');
    await failing.close();
  });

  it('limits how often one address can send', async () => {
    const limited = await createTestApp({ CONTACT_TO: 'operator@example.com' });
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      statuses.push((await post(limited.app, '/api/contact', message)).statusCode);
    }
    expect(statuses.slice(0, 5)).toEqual([202, 202, 202, 202, 202]);
    expect(statuses[5]).toBe(429);
    await limited.close();
  });
});

import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { REMINDER_MAX_STREAK } from '@foodlog/shared';
import { entries, featureFlags, reminderSettings, users } from '../src/db/schema.ts';
import { newId } from '../src/lib/crypto.ts';
import { createMemoryMailer } from '../src/services/mail.ts';
import { runReminders } from '../src/services/reminders.ts';
import { get, ORIGIN, registerAndLogin, createTestApp, type TestApp } from './helpers.ts';

let t: TestApp;
let cookie: string;
let userId: string;

const EVENING = new Date('2026-03-10T20:30:00Z');

async function put(payload: unknown) {
  return t.app.inject({
    method: 'PUT',
    url: '/api/me/reminder',
    payload: payload as object,
    headers: { origin: ORIGIN, cookie },
  });
}

async function enable(hour = 20) {
  await put({ enabled: true, hour });
}

function run(now = EVENING) {
  return runReminders({ db: t.db, mailer: t.mailer, config: t.config, now });
}

beforeEach(async () => {
  await t?.close();
  t = await createTestApp();
  cookie = await registerAndLogin(t);
  const [user] = await t.db.select().from(users).where(eq(users.email, 'anna@example.com'));
  userId = user!.id;
  await t.db
    .update(users)
    .set({ emailVerifiedAt: new Date(), timezone: 'Europe/Berlin', locale: 'en' })
    .where(eq(users.id, userId));
});

afterAll(async () => {
  await t?.close();
});

describe('reminder settings', () => {
  it('defaults to off and stores changes', async () => {
    expect((await get(t.app, '/api/me/reminder', cookie)).json()).toEqual({
      enabled: false,
      hour: 20,
    });
    const response = await put({ enabled: true, hour: 8 });
    expect(response.json()).toEqual({ enabled: true, hour: 8 });
    expect((await get(t.app, '/api/me/reminder', cookie)).json()).toEqual({
      enabled: true,
      hour: 8,
    });
  });

  it('rejects an invalid hour', async () => {
    expect((await put({ enabled: true, hour: 24 })).statusCode).toBe(400);
  });

  it('requires a session', async () => {
    expect((await get(t.app, '/api/me/reminder')).statusCode).toBe(401);
  });

  it('is blocked when the flag is off globally', async () => {
    await t.db
      .insert(featureFlags)
      .values({ key: 'email_reminders', enabled: false, defaultForUsers: true });
    const response = await get(t.app, '/api/me/reminder', cookie);
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('feature_disabled');
  });
});

describe('runReminders', () => {
  it('mails a user without an entry today, once per day', async () => {
    await enable();
    expect(await run()).toMatchObject({ sent: 1 });
    expect(t.mailer.outbox.at(-1)).toMatchObject({
      to: 'anna@example.com',
      subject: expect.stringContaining('reminder'),
    });
    const before = t.mailer.outbox.length;
    expect(await run(new Date(EVENING.getTime() + 3_600_000))).toMatchObject({ sent: 0 });
    expect(t.mailer.outbox).toHaveLength(before);
  });

  it('mails again on the next day', async () => {
    await enable();
    await run();
    const before = t.mailer.outbox.length;
    await run(new Date('2026-03-11T20:30:00Z'));
    expect(t.mailer.outbox).toHaveLength(before + 1);
  });

  it('waits for the chosen hour', async () => {
    await enable(22);
    expect(await run()).toMatchObject({ checked: 0, sent: 0 });
  });

  it('stays quiet when the setting is off', async () => {
    await put({ enabled: false, hour: 20 });
    expect(await run()).toMatchObject({ checked: 0, sent: 0 });
  });

  it('skips a user who already logged something today', async () => {
    await enable();
    await t.db.insert(entries).values({
      id: newId(),
      userId,
      type: 'meal',
      title: 'Toast',
      occurredAt: new Date('2026-03-10T07:00:00Z'),
    });
    expect(await run()).toMatchObject({ checked: 1, sent: 0 });
  });

  it('does not count an entry from the previous local day', async () => {
    await enable();
    await t.db.insert(entries).values({
      id: newId(),
      userId,
      type: 'meal',
      title: 'Late snack',
      occurredAt: new Date('2026-03-09T22:30:00Z'),
    });
    expect(await run()).toMatchObject({ sent: 1 });
  });

  it('skips unverified and deactivated accounts', async () => {
    await enable();
    await t.db.update(users).set({ emailVerifiedAt: null }).where(eq(users.id, userId));
    expect(await run()).toMatchObject({ sent: 0 });
    await t.db
      .update(users)
      .set({ emailVerifiedAt: new Date(), active: false })
      .where(eq(users.id, userId));
    expect(await run()).toMatchObject({ sent: 0 });
  });

  it('respects the global flag and a user override', async () => {
    await enable();
    await t.db
      .insert(featureFlags)
      .values({ key: 'email_reminders', enabled: false, defaultForUsers: true });
    expect(await run()).toMatchObject({ sent: 0 });
    await t.db.update(featureFlags).set({ enabled: true, defaultForUsers: false });
    expect(await run()).toMatchObject({ sent: 0 });
  });

  it('allows the send to be retried after a delivery failure', async () => {
    await enable();
    const failing = createMemoryMailer();
    failing.send = async () => {
      throw new Error('smtp down');
    };
    const failed = await runReminders({
      db: t.db,
      mailer: failing,
      config: t.config,
      now: EVENING,
    });
    expect(failed).toMatchObject({ sent: 0, failed: 1 });
    const [row] = await t.db
      .select()
      .from(reminderSettings)
      .where(eq(reminderSettings.userId, userId));
    expect(row?.lastSentDate).toBeNull();
    expect(row).toMatchObject({ enabled: true, sentStreak: 0 });
    expect(await run()).toMatchObject({ sent: 1 });
  });
  describe('stopping after a streak without entries', () => {
    const day = (offset: number) => new Date(EVENING.getTime() + offset * 86_400_000);

    async function settings() {
      const [row] = await t.db
        .select()
        .from(reminderSettings)
        .where(eq(reminderSettings.userId, userId));
      return row!;
    }

    async function runDays(count: number) {
      for (let offset = 0; offset < count; offset++) await run(day(offset));
    }

    it('turns itself off with the last reminder and sends nothing afterwards', async () => {
      await enable();
      await runDays(REMINDER_MAX_STREAK);
      const sent = t.mailer.outbox.filter((mail) => mail.subject.includes('reminder'));
      expect(sent).toHaveLength(REMINDER_MAX_STREAK);
      expect(sent.slice(0, -1).some((mail) => mail.text.includes('last reminder'))).toBe(false);
      expect(sent.at(-1)!.text).toContain('This was the last reminder');
      expect(await settings()).toMatchObject({ enabled: false, sentStreak: REMINDER_MAX_STREAK });

      await run(day(REMINDER_MAX_STREAK));
      expect(t.mailer.outbox.filter((mail) => mail.subject.includes('reminder'))).toHaveLength(
        REMINDER_MAX_STREAK,
      );
      expect((await get(t.app, '/api/me/reminder', cookie)).json().enabled).toBe(false);
    });

    it('resets the streak when the user logs an entry', async () => {
      await enable();
      await runDays(3);
      expect((await settings()).sentStreak).toBe(3);
      await t.db.insert(entries).values({
        id: newId(),
        userId,
        type: 'meal',
        title: 'Soup',
        occurredAt: new Date(day(3).getTime() - 3_600_000),
      });
      await run(day(3));
      expect(await settings()).toMatchObject({ enabled: true, sentStreak: 0 });
    });

    it('starts a new streak when the user turns the reminder on again', async () => {
      await enable();
      await runDays(REMINDER_MAX_STREAK);
      await enable();
      expect(await settings()).toMatchObject({ enabled: true, sentStreak: 0 });
    });

    it('keeps the streak when only the hour changes', async () => {
      await enable();
      await runDays(2);
      await enable(21);
      expect(await settings()).toMatchObject({ hour: 21, sentStreak: 2 });
    });
  });
});

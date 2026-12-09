import { and, eq, gte, isNotNull, isNull, lt, ne, or } from 'drizzle-orm';
import type { FastifyBaseLogger } from 'fastify';
import {
  dayRangeUtc,
  REMINDER_MAX_STREAK,
  resolveFlag,
  todayInTimeZone,
  utcToWallTime,
} from '@foodlog/shared';
import type { Config } from '../config.ts';
import type { Database } from '../db/client.ts';
import {
  entries,
  featureFlags,
  reminderSettings,
  userFeatureOverrides,
  users,
} from '../db/schema.ts';
import { affected } from '../lib/db.ts';
import type { Mailer } from './mail.ts';
import { renderMail } from './mail-templates.ts';

const FLAG = 'email_reminders';

export interface ReminderResult {
  checked: number;
  sent: number;
  failed: number;
}

export function isReminderDue(
  now: Date,
  timeZone: string,
  hour: number,
  lastSentDate: string | null,
): boolean {
  if (lastSentDate === todayInTimeZone(timeZone, now)) return false;
  // Not "=== hour": a restart or a skipped DST hour must not swallow the day's reminder.
  return Number(utcToWallTime(now, timeZone).slice(11, 13)) >= hour;
}

export async function runReminders(deps: {
  db: Database;
  mailer: Mailer;
  config: Config;
  log?: FastifyBaseLogger;
  now?: Date;
}): Promise<ReminderResult> {
  const { db, mailer, config, log } = deps;
  const now = deps.now ?? new Date();
  const result: ReminderResult = { checked: 0, sent: 0, failed: 0 };

  const [flag] = await db.select().from(featureFlags).where(eq(featureFlags.key, FLAG));
  if (!resolveFlag(flag, FLAG, true)) return result;

  const candidates = await db
    .select({
      user: users,
      hour: reminderSettings.hour,
      lastSentDate: reminderSettings.lastSentDate,
      streak: reminderSettings.sentStreak,
      override: userFeatureOverrides.enabled,
    })
    .from(reminderSettings)
    .innerJoin(users, eq(users.id, reminderSettings.userId))
    .leftJoin(
      userFeatureOverrides,
      and(eq(userFeatureOverrides.userId, users.id), eq(userFeatureOverrides.key, FLAG)),
    )
    .where(
      and(
        eq(reminderSettings.enabled, true),
        eq(users.active, true),
        isNotNull(users.emailVerifiedAt),
      ),
    );

  for (const { user, hour, lastSentDate, streak, override } of candidates) {
    if (!resolveFlag(flag, FLAG, override ?? undefined)) continue;
    if (!isReminderDue(now, user.timezone, hour, lastSentDate)) continue;
    result.checked++;

    const today = todayInTimeZone(user.timezone, now);
    const { from, to } = dayRangeUtc(today, user.timezone);
    const logged = await db
      .select({ id: entries.id })
      .from(entries)
      .where(
        and(eq(entries.userId, user.id), gte(entries.occurredAt, from), lt(entries.occurredAt, to)),
      )
      .limit(1);
    if (logged.length > 0) {
      if (streak > 0) {
        await db
          .update(reminderSettings)
          .set({ sentStreak: 0 })
          .where(eq(reminderSettings.userId, user.id));
      }
      continue;
    }

    const claimed = await db
      .update(reminderSettings)
      .set({
        lastSentDate: today,
        sentStreak: streak + 1,
        enabled: streak + 1 < REMINDER_MAX_STREAK,
      })
      .where(
        and(
          eq(reminderSettings.userId, user.id),
          or(isNull(reminderSettings.lastSentDate), ne(reminderSettings.lastSentDate, today)),
        ),
      );
    if (affected(claimed) !== 1) continue;

    try {
      await mailer.send(
        renderMail('reminder', user.locale, user.email, {
          name: user.name,
          url: config.APP_URL,
          settingsUrl: `${config.APP_URL}/profile`,
          last: streak + 1 >= REMINDER_MAX_STREAK,
        }),
      );
      result.sent++;
    } catch (error) {
      result.failed++;
      await db
        .update(reminderSettings)
        .set({ lastSentDate, sentStreak: streak, enabled: true })
        .where(eq(reminderSettings.userId, user.id));
      log?.error(error, 'failed to send reminder');
    }
  }
  return result;
}

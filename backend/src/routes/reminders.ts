import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  DEFAULT_REMINDER_HOUR,
  reminderSettingsSchema,
  type ReminderSettings,
} from '@foodlog/shared';
import type { AppDeps } from '../app.ts';
import { reminderSettings } from '../db/schema.ts';
import { parseBody } from '../lib/errors.ts';

export async function reminderRoutes(app: FastifyInstance, { db }: AppDeps) {
  const guard = { preHandler: [app.requireUser, app.requireFeature('email_reminders')] };

  async function load(userId: string): Promise<ReminderSettings> {
    const [row] = await db
      .select()
      .from(reminderSettings)
      .where(eq(reminderSettings.userId, userId));
    return { enabled: row?.enabled ?? false, hour: row?.hour ?? DEFAULT_REMINDER_HOUR };
  }

  app.get('/api/me/reminder', guard, async (request) => load(request.user!.id));

  app.put('/api/me/reminder', guard, async (request) => {
    const body = parseBody(reminderSettingsSchema, request.body);
    const userId = request.user!.id;
    const previous = await load(userId);
    const turnedOn = body.enabled && !previous.enabled;
    await db
      .insert(reminderSettings)
      .values({ userId, ...body })
      .onDuplicateKeyUpdate({ set: turnedOn ? { ...body, sentStreak: 0 } : body });
    return load(userId);
  });
}

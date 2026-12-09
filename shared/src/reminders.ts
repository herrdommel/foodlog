import { z } from 'zod';

export const DEFAULT_REMINDER_HOUR = 20;
export const REMINDER_MAX_STREAK = 7;

export const reminderSettingsSchema = z.object({
  enabled: z.boolean(),
  hour: z.number().int().min(0).max(23),
});

export type ReminderSettings = z.infer<typeof reminderSettingsSchema>;

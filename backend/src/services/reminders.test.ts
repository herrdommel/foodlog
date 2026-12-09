import { describe, expect, it } from 'vitest';
import { isReminderDue } from './reminders.ts';

describe('isReminderDue', () => {
  const at = (iso: string) => new Date(iso);

  it('is not due before the chosen local hour', () => {
    expect(isReminderDue(at('2026-03-10T18:59:00Z'), 'Europe/Berlin', 20, null)).toBe(false);
  });

  it('is due from the chosen local hour on', () => {
    expect(isReminderDue(at('2026-03-10T19:00:00Z'), 'Europe/Berlin', 20, null)).toBe(true);
    expect(isReminderDue(at('2026-03-10T22:30:00Z'), 'Europe/Berlin', 20, null)).toBe(true);
  });

  it('uses the time zone of the user for the hour and the day', () => {
    const now = at('2026-03-10T23:30:00Z');
    expect(isReminderDue(now, 'America/New_York', 20, null)).toBe(false);
    expect(isReminderDue(now, 'Asia/Tokyo', 8, '2026-03-10')).toBe(true);
    expect(isReminderDue(now, 'Asia/Tokyo', 8, '2026-03-11')).toBe(false);
  });

  it('is not due again once it was sent for the local day', () => {
    expect(isReminderDue(at('2026-03-10T20:00:00Z'), 'Europe/Berlin', 20, '2026-03-10')).toBe(
      false,
    );
    expect(isReminderDue(at('2026-03-10T20:00:00Z'), 'Europe/Berlin', 20, '2026-03-09')).toBe(true);
  });

  it('still fires when the chosen hour does not exist on a DST day', () => {
    expect(isReminderDue(at('2026-03-29T01:30:00Z'), 'Europe/Berlin', 2, null)).toBe(true);
  });
});

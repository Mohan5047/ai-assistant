import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  createEventSchema,
  createReminderSchema,
  snoozeReminderSchema,
  createHabitSchema,
  createGoalSchema,
} from '@personal-ai-assistant/shared';

describe('Shared Zod API Contracts', () => {
  it('enforces strong password rules in registerSchema', () => {
    expect(
      registerSchema.safeParse({
        email: 'user@example.com',
        password: 'weak',
        displayName: 'User',
      }).success
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: 'user@example.com',
        password: 'StrongPassword1',
        displayName: 'User',
      }).success
    ).toBe(true);
  });

  it('validates event time ordering and IANA timezones', () => {
    const badRange = createEventSchema.safeParse({
      title: 'Meeting',
      startTime: '2026-10-10T12:00:00.000Z',
      endTime: '2026-10-10T11:00:00.000Z',
      timezone: 'America/New_York',
      isAllDay: false,
    });
    expect(badRange.success).toBe(false);

    const valid = createEventSchema.safeParse({
      title: 'Meeting',
      startTime: '2026-10-10T11:00:00.000Z',
      endTime: '2026-10-10T12:00:00.000Z',
      timezone: 'America/New_York',
      isAllDay: false,
    });
    expect(valid.success).toBe(true);
  });

  it('validates reminder targets and snooze options', () => {
    expect(
      createReminderSchema.safeParse({
        scheduledAt: '2026-10-10T10:00:00.000Z',
      }).success
    ).toBe(false);

    expect(
      createReminderSchema.safeParse({
        taskId: '11111111-1111-1111-1111-111111111111',
        scheduledAt: '2026-10-10T10:00:00.000Z',
        type: 'PUSH',
      }).success
    ).toBe(true);

    expect(snoozeReminderSchema.safeParse({}).success).toBe(false);
    expect(snoozeReminderSchema.safeParse({ minutes: 15 }).success).toBe(true);
  });

  it('validates habit colors and goal milestones', () => {
    expect(
      createHabitSchema.safeParse({ title: 'Read 20 pages', color: 'blue' }).success
    ).toBe(false);
    expect(
      createHabitSchema.safeParse({ title: 'Read 20 pages', color: '#4f46e5' }).success
    ).toBe(true);

    const goalParsed = createGoalSchema.safeParse({
      title: 'Launch v2',
      milestones: [{ title: 'Complete Web UI' }, { title: 'Run CI checks' }],
    });
    expect(goalParsed.success).toBe(true);
  });
});

import { z } from 'zod';

export const createReminderSchema = z
  .object({
    eventId: z.string().uuid().optional().nullable(),
    taskId: z.string().uuid().optional().nullable(),
    type: z.enum(['EMAIL', 'PUSH', 'BOTH']).default('BOTH'),
    scheduledAt: z.string().datetime({ message: 'scheduledAt must be a valid ISO datetime' }),
    timezone: z.string().default('UTC'),
  })
  .refine((data) => data.eventId || data.taskId, {
    message: 'Reminder must be associated with either an event or a task',
  });

export const snoozeReminderSchema = z
  .object({
    minutes: z.number().int().min(1).max(43200).optional(),
    scheduledAt: z.string().datetime().optional(),
  })
  .refine((data) => data.minutes !== undefined || data.scheduledAt !== undefined, {
    message: 'Provide either snooze minutes or a new scheduledAt datetime',
  });

export const reminderFilterSchema = z.object({
  status: z.enum(['PENDING', 'SENT', 'FAILED', 'CANCELLED']).optional(),
});

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type SnoozeReminderInput = z.infer<typeof snoozeReminderSchema>;

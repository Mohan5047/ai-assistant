import { z } from 'zod';
import { FocusMode, FocusSessionStatus } from '../types/focus.types.js';

export const startFocusSessionSchema = z.object({
  mode: z.nativeEnum(FocusMode).default(FocusMode.POMODORO),
  plannedMinutes: z.coerce.number().int().min(1).max(240).default(25),
  taskId: z.string().uuid().optional(),
  label: z.string().trim().max(200).optional(),
});

export const completeFocusSessionSchema = z.object({
  status: z.enum(['COMPLETED', 'INTERRUPTED']).default('COMPLETED'),
  actualMinutes: z.coerce.number().int().min(0).max(720).optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const focusFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.nativeEnum(FocusSessionStatus).optional(),
  mode: z.nativeEnum(FocusMode).optional(),
  fromDate: z.string().datetime().optional(),
  toDate: z.string().datetime().optional(),
});

export const analyticsQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(90).default(7),
});

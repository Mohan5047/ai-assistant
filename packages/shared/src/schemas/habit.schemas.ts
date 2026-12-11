import { z } from 'zod';
import { HabitFrequency } from '../types/habit.types.js';

export const createHabitSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
  description: z.string().trim().max(500).optional(),
  frequency: z.nativeEnum(HabitFrequency).default(HabitFrequency.DAILY),
  targetPerPeriod: z.coerce.number().int().min(1).max(7).default(1),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .default('#4f46e5'),
});

export const updateHabitSchema = z.object({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  frequency: z.nativeEnum(HabitFrequency).optional(),
  targetPerPeriod: z.coerce.number().int().min(1).max(7).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .optional(),
  isArchived: z.boolean().optional(),
});

export const checkInHabitSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export const habitFilterSchema = z.object({
  includeArchived: z.coerce.boolean().optional(),
  frequency: z.nativeEnum(HabitFrequency).optional(),
});

import { z } from 'zod';
import { GoalStatus } from '../types/goal.types.js';

export const createGoalSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  description: z.string().trim().max(1000).optional(),
  category: z.string().trim().min(1).max(60).default('Personal'),
  targetDate: z.string().datetime().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .default('#4f46e5'),
  milestones: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(200),
      })
    )
    .max(25)
    .optional(),
});

export const updateGoalSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  category: z.string().trim().min(1).max(60).optional(),
  targetDate: z.string().datetime().nullable().optional(),
  status: z.nativeEnum(GoalStatus).optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a 6-digit hex code')
    .optional(),
});

export const createMilestoneSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required').max(200),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
});

export const updateMilestoneSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  isCompleted: z.boolean().optional(),
  sortOrder: z.coerce.number().int().min(0).max(1000).optional(),
});

export const goalFilterSchema = z.object({
  status: z.nativeEnum(GoalStatus).optional(),
  category: z.string().trim().optional(),
});

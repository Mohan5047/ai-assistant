import { z } from 'zod';
import { NoteCategory } from '../types/note.types.js';

export const createNoteSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  content: z.string().trim().min(1, 'Content is required').max(20000),
  category: z.nativeEnum(NoteCategory).default(NoteCategory.GENERAL),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).default([]),
  isPinned: z.boolean().default(false),
  mood: z.string().trim().max(40).optional(),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Entry date must be YYYY-MM-DD')
    .optional(),
});

export const updateNoteSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  content: z.string().trim().min(1).max(20000).optional(),
  category: z.nativeEnum(NoteCategory).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(15).optional(),
  isPinned: z.boolean().optional(),
  mood: z.string().trim().max(40).nullable().optional(),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Entry date must be YYYY-MM-DD')
    .nullable()
    .optional(),
});

export const noteFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  category: z.nativeEnum(NoteCategory).optional(),
  tag: z.string().trim().optional(),
  pinnedOnly: z.coerce.boolean().optional(),
  search: z.string().trim().optional(),
});

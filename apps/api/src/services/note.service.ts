import { getPrismaClient } from '../config/index.js';
import { AppError } from '../middleware/index.js';
import { taskService } from './index.js';
import {
  HTTP_STATUS,
  NoteCategory,
  TaskPriority,
  type NoteResponse,
  type CreateNoteRequest,
  type UpdateNoteRequest,
  type NoteFilterQuery,
  type ExtractTasksFromNoteResponse,
  type TaskResponse,
} from '@personal-ai-assistant/shared';
import type { Note } from '@prisma/client';

function toNoteResponse(note: Note): NoteResponse {
  return {
    id: note.id,
    userId: note.userId,
    title: note.title,
    content: note.content,
    category: note.category as unknown as NoteCategory,
    tags: note.tags || [],
    isPinned: note.isPinned,
    mood: note.mood,
    entryDate: note.entryDate,
    createdAt: note.createdAt.toISOString(),
    updatedAt: note.updatedAt.toISOString(),
  };
}

function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  const cleaned = tags
    .map((t) => t.trim().toLowerCase())
    .filter((t) => t.length > 0);
  return Array.from(new Set(cleaned));
}

/**
 * Extracts clear action items from markdown checkboxes, bullets, and explicit TODO prefixes.
 */
export function parseActionItemLines(content: string): string[] {
  const lines = content.split(/\r?\n/);
  const items: string[] = [];
  const seen = new Set<string>();

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    let candidate: string | null = null;
    const checkboxMatch = line.match(/^[-*]\s*\[\s\]\s+(.+)$/);
    const todoMatch = line.match(/^(?:TODO|ACTION|TASK)\s*[:\-]\s*(.+)$/i);
    const bulletVerbMatch = line.match(
      /^[-*]\s+((?:schedule|finish|send|buy|review|call|prepare|email|update|complete|write|book|submit)\b.+)$/i
    );

    if (checkboxMatch) {
      candidate = checkboxMatch[1]!.trim();
    } else if (todoMatch) {
      candidate = todoMatch[1]!.trim();
    } else if (bulletVerbMatch) {
      candidate = bulletVerbMatch[1]!.trim();
    }

    if (candidate && candidate.length >= 3 && !seen.has(candidate.toLowerCase())) {
      seen.add(candidate.toLowerCase());
      items.push(candidate.slice(0, 150));
    }
  }

  return items.slice(0, 10);
}

export async function createNote(userId: string, data: CreateNoteRequest): Promise<NoteResponse> {
  const prisma = getPrismaClient();
  const entryDate =
    data.entryDate ??
    (data.category === NoteCategory.JOURNAL ? new Date().toISOString().slice(0, 10) : null);

  const note = await prisma.note.create({
    data: {
      userId,
      title: data.title.trim(),
      content: data.content.trim(),
      category: data.category ?? 'GENERAL',
      tags: normalizeTags(data.tags),
      isPinned: data.isPinned ?? false,
      mood: data.mood?.trim() || null,
      entryDate,
    },
  });
  return toNoteResponse(note);
}

export async function listNotes(
  userId: string,
  query: NoteFilterQuery
): Promise<{
  notes: NoteResponse[];
  total: number;
  page: number;
  limit: number;
}> {
  const prisma = getPrismaClient();
  const page = query.page || 1;
  const limit = query.limit || 30;
  const skip = (page - 1) * limit;

  const where: Record<string, any> = { userId };
  if (query.category) where.category = query.category;
  if (query.pinnedOnly) where.isPinned = true;
  if (query.tag) where.tags = { has: query.tag.trim().toLowerCase() };
  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { content: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const [notes, total] = await Promise.all([
    prisma.note.findMany({
      where,
      orderBy: [{ isPinned: 'desc' }, { updatedAt: 'desc' }],
      skip,
      take: limit,
    }),
    prisma.note.count({ where }),
  ]);

  return {
    notes: notes.map(toNoteResponse),
    total,
    page,
    limit,
  };
}

export async function getNoteById(userId: string, noteId: string): Promise<NoteResponse> {
  const prisma = getPrismaClient();
  const note = await prisma.note.findFirst({ where: { id: noteId, userId } });
  if (!note) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'NOTE_NOT_FOUND', 'Note not found');
  }
  return toNoteResponse(note);
}

export async function updateNote(
  userId: string,
  noteId: string,
  data: UpdateNoteRequest
): Promise<NoteResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.note.findFirst({ where: { id: noteId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'NOTE_NOT_FOUND', 'Note not found');
  }

  const updated = await prisma.note.update({
    where: { id: noteId },
    data: {
      ...(data.title !== undefined && { title: data.title.trim() }),
      ...(data.content !== undefined && { content: data.content.trim() }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.tags !== undefined && { tags: normalizeTags(data.tags) }),
      ...(data.isPinned !== undefined && { isPinned: data.isPinned }),
      ...(data.mood !== undefined && { mood: data.mood }),
      ...(data.entryDate !== undefined && { entryDate: data.entryDate }),
    },
  });
  return toNoteResponse(updated);
}

export async function deleteNote(userId: string, noteId: string): Promise<void> {
  const prisma = getPrismaClient();
  const existing = await prisma.note.findFirst({ where: { id: noteId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'NOTE_NOT_FOUND', 'Note not found');
  }
  await prisma.note.delete({ where: { id: noteId } });
}

export async function extractActionItemsFromNote(
  userId: string,
  noteId: string
): Promise<ExtractTasksFromNoteResponse> {
  const note = await getNoteById(userId, noteId);
  const actionTitles = parseActionItemLines(note.content);

  const createdTasks: TaskResponse[] = [];
  for (const title of actionTitles) {
    const task = await taskService.createTask(userId, {
      title,
      description: `Extracted from note "${note.title}"`,
      priority: TaskPriority.MEDIUM,
    });
    createdTasks.push(task);
  }

  const summary =
    createdTasks.length > 0
      ? `Extracted and created ${createdTasks.length} task${createdTasks.length === 1 ? '' : 's'} from "${note.title}".`
      : `No actionable TODO or checklist lines found in "${note.title}". Use "- [ ] ..." or "TODO: ..." to mark action items.`;

  return {
    noteId,
    extractedTasks: createdTasks,
    summary,
  };
}

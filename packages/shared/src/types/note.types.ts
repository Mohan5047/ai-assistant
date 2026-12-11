import type { TaskResponse } from './task.types.js';

export enum NoteCategory {
  GENERAL = 'GENERAL',
  JOURNAL = 'JOURNAL',
  IDEA = 'IDEA',
  MEETING = 'MEETING',
}

export interface NoteResponse {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: NoteCategory;
  tags: string[];
  isPinned: boolean;
  mood: string | null;
  entryDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNoteRequest {
  title: string;
  content: string;
  category?: NoteCategory;
  tags?: string[];
  isPinned?: boolean;
  mood?: string;
  entryDate?: string;
}

export interface UpdateNoteRequest {
  title?: string;
  content?: string;
  category?: NoteCategory;
  tags?: string[];
  isPinned?: boolean;
  mood?: string | null;
  entryDate?: string | null;
}

export interface NoteFilterQuery {
  page?: number;
  limit?: number;
  category?: NoteCategory | string;
  tag?: string;
  pinnedOnly?: boolean;
  search?: string;
}

export interface ExtractTasksFromNoteResponse {
  noteId: string;
  extractedTasks: TaskResponse[];
  summary: string;
}

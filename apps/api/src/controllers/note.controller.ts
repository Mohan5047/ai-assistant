import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/index.js';
import { noteService } from '../services/index.js';

export async function listNotes(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await noteService.listNotes(req.userId!, req.query as never);
  const totalPages = Math.ceil(result.total / result.limit) || 1;
  res.json({
    success: true,
    data: result.notes,
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
      totalPages,
      hasNext: result.page < totalPages,
      hasPrev: result.page > 1,
    },
  });
}

export async function createNote(req: AuthenticatedRequest, res: Response): Promise<void> {
  const note = await noteService.createNote(req.userId!, req.body);
  res.status(201).json({ success: true, data: note });
}

export async function getNote(req: AuthenticatedRequest, res: Response): Promise<void> {
  const note = await noteService.getNoteById(req.userId!, req.params.id as string);
  res.json({ success: true, data: note });
}

export async function updateNote(req: AuthenticatedRequest, res: Response): Promise<void> {
  const note = await noteService.updateNote(req.userId!, req.params.id as string, req.body);
  res.json({ success: true, data: note });
}

export async function deleteNote(req: AuthenticatedRequest, res: Response): Promise<void> {
  await noteService.deleteNote(req.userId!, req.params.id as string);
  res.status(204).send();
}

export async function extractTasks(req: AuthenticatedRequest, res: Response): Promise<void> {
  const result = await noteService.extractActionItemsFromNote(req.userId!, req.params.id as string);
  res.json({ success: true, data: result });
}

import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/index.js';
import { habitService, authService } from '../services/index.js';

export async function listHabits(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const habits = await habitService.listHabits(req.userId!, req.query as never, user.timezone);
  res.json({ success: true, data: habits });
}

export async function createHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const habit = await habitService.createHabit(req.userId!, req.body, user.timezone);
  res.status(201).json({ success: true, data: habit });
}

export async function getHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const habit = await habitService.getHabitById(req.userId!, req.params.id as string, user.timezone);
  res.json({ success: true, data: habit });
}

export async function updateHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const habit = await habitService.updateHabit(
    req.userId!,
    req.params.id as string,
    req.body,
    user.timezone
  );
  res.json({ success: true, data: habit });
}

export async function deleteHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  await habitService.deleteHabit(req.userId!, req.params.id as string);
  res.status(204).send();
}

export async function checkInHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const habit = await habitService.checkInHabit(
    req.userId!,
    req.params.id as string,
    req.body || {},
    user.timezone
  );
  res.json({ success: true, data: habit });
}

export async function undoCheckInHabit(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const date = typeof req.query.date === 'string' ? req.query.date : undefined;
  const habit = await habitService.undoCheckInHabit(
    req.userId!,
    req.params.id as string,
    date,
    user.timezone
  );
  res.json({ success: true, data: habit });
}

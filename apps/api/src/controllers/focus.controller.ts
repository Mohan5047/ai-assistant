import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/index.js';
import { focusService, authService } from '../services/index.js';

export async function startSession(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const session = await focusService.startFocusSession(req.userId!, req.body);
  res.status(201).json({ success: true, data: session });
}

export async function getActiveSession(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const session = await focusService.getActiveFocusSession(req.userId!);
  res.json({ success: true, data: session });
}

export async function completeSession(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const session = await focusService.completeFocusSession(
    req.userId!,
    req.params.id as string,
    req.body
  );
  res.json({ success: true, data: session });
}

export async function listSessions(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const result = await focusService.listFocusSessions(req.userId!, req.query as never);
  const totalPages = Math.ceil(result.total / result.limit) || 1;
  res.json({
    success: true,
    data: result.sessions,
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

export async function deleteSession(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  await focusService.deleteFocusSession(req.userId!, req.params.id as string);
  res.status(204).send();
}

export async function getAnalytics(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const user = await authService.getCurrentUser(req.userId!);
  const days = Number(req.query.days) || 7;
  const analytics = await focusService.getProductivityAnalytics(
    req.userId!,
    days,
    user.timezone
  );
  res.json({ success: true, data: analytics });
}

import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/index.js';
import { goalService } from '../services/index.js';

export async function listGoals(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goals = await goalService.listGoals(req.userId!, req.query as never);
  res.json({ success: true, data: goals });
}

export async function createGoal(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.createGoal(req.userId!, req.body);
  res.status(201).json({ success: true, data: goal });
}

export async function getGoal(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.getGoalById(req.userId!, req.params.id as string);
  res.json({ success: true, data: goal });
}

export async function updateGoal(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.updateGoal(req.userId!, req.params.id as string, req.body);
  res.json({ success: true, data: goal });
}

export async function deleteGoal(req: AuthenticatedRequest, res: Response): Promise<void> {
  await goalService.deleteGoal(req.userId!, req.params.id as string);
  res.status(204).send();
}

export async function addMilestone(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.addMilestone(req.userId!, req.params.id as string, req.body);
  res.status(201).json({ success: true, data: goal });
}

export async function updateMilestone(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.updateMilestone(
    req.userId!,
    req.params.id as string,
    req.params.milestoneId as string,
    req.body
  );
  res.json({ success: true, data: goal });
}

export async function deleteMilestone(req: AuthenticatedRequest, res: Response): Promise<void> {
  const goal = await goalService.deleteMilestone(
    req.userId!,
    req.params.id as string,
    req.params.milestoneId as string
  );
  res.json({ success: true, data: goal });
}

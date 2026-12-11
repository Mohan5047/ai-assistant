import { getPrismaClient } from '../config/index.js';
import { AppError } from '../middleware/index.js';
import {
  HTTP_STATUS,
  GoalStatus,
  type GoalResponse,
  type GoalMilestoneResponse,
  type CreateGoalRequest,
  type UpdateGoalRequest,
  type CreateMilestoneRequest,
  type UpdateMilestoneRequest,
  type GoalFilterQuery,
} from '@personal-ai-assistant/shared';
import type { Goal, GoalMilestone } from '@prisma/client';

type GoalWithMilestones = Goal & { milestones?: GoalMilestone[] };

function toMilestoneResponse(m: GoalMilestone): GoalMilestoneResponse {
  return {
    id: m.id,
    goalId: m.goalId,
    title: m.title,
    isCompleted: m.isCompleted,
    completedAt: m.completedAt?.toISOString() ?? null,
    sortOrder: m.sortOrder,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

function toGoalResponse(goal: GoalWithMilestones): GoalResponse {
  const sortedMilestones = [...(goal.milestones || [])].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
  const totalMilestones = sortedMilestones.length;
  const completedMilestones = sortedMilestones.filter((m) => m.isCompleted).length;
  const status = goal.status as unknown as GoalStatus;

  const progressPercent =
    totalMilestones > 0
      ? Math.round((completedMilestones / totalMilestones) * 100)
      : status === GoalStatus.COMPLETED
      ? 100
      : 0;

  return {
    id: goal.id,
    userId: goal.userId,
    title: goal.title,
    description: goal.description,
    category: goal.category,
    targetDate: goal.targetDate?.toISOString() ?? null,
    status,
    color: goal.color,
    progressPercent,
    completedMilestones,
    totalMilestones,
    milestones: sortedMilestones.map(toMilestoneResponse),
    createdAt: goal.createdAt.toISOString(),
    updatedAt: goal.updatedAt.toISOString(),
  };
}

export async function createGoal(userId: string, data: CreateGoalRequest): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const initialMilestones = (data.milestones || []).map((m, idx) => ({
    title: m.title.trim(),
    sortOrder: idx,
  }));

  const goal = await prisma.goal.create({
    data: {
      userId,
      title: data.title.trim(),
      description: data.description?.trim() || null,
      category: data.category?.trim() || 'Personal',
      targetDate: data.targetDate ? new Date(data.targetDate) : null,
      color: data.color || '#4f46e5',
      ...(initialMilestones.length > 0 && {
        milestones: {
          create: initialMilestones,
        },
      }),
    },
    include: { milestones: { orderBy: { sortOrder: 'asc' } } },
  });

  return toGoalResponse(goal);
}

export async function listGoals(
  userId: string,
  query: GoalFilterQuery = {}
): Promise<GoalResponse[]> {
  const prisma = getPrismaClient();
  const where: Record<string, any> = { userId };
  if (query.status) where.status = query.status;
  if (query.category) where.category = { equals: query.category, mode: 'insensitive' };

  const goals = await prisma.goal.findMany({
    where,
    include: { milestones: { orderBy: { sortOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  });

  return goals.map(toGoalResponse);
}

export async function getGoalById(userId: string, goalId: string): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, userId },
    include: { milestones: { orderBy: { sortOrder: 'asc' } } },
  });
  if (!goal) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }
  return toGoalResponse(goal);
}

export async function updateGoal(
  userId: string,
  goalId: string,
  data: UpdateGoalRequest
): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.goal.findFirst({ where: { id: goalId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }

  const updated = await prisma.goal.update({
    where: { id: goalId },
    data: {
      ...(data.title !== undefined && { title: data.title.trim() }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.category !== undefined && { category: data.category.trim() }),
      ...(data.targetDate !== undefined && {
        targetDate: data.targetDate ? new Date(data.targetDate) : null,
      }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.color !== undefined && { color: data.color }),
    },
    include: { milestones: { orderBy: { sortOrder: 'asc' } } },
  });

  return toGoalResponse(updated);
}

export async function deleteGoal(userId: string, goalId: string): Promise<void> {
  const prisma = getPrismaClient();
  const existing = await prisma.goal.findFirst({ where: { id: goalId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }
  await prisma.goal.delete({ where: { id: goalId } });
}

export async function addMilestone(
  userId: string,
  goalId: string,
  data: CreateMilestoneRequest
): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const goal = await prisma.goal.findFirst({
    where: { id: goalId, userId },
    include: { milestones: true },
  });
  if (!goal) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }

  const nextOrder =
    data.sortOrder ??
    ((goal.milestones || []).reduce((max, m) => Math.max(max, m.sortOrder), -1) + 1);

  await prisma.goalMilestone.create({
    data: {
      goalId,
      title: data.title.trim(),
      sortOrder: nextOrder,
    },
  });

  // If goal was previously COMPLETED and a new incomplete milestone is added, reopen to ACTIVE
  if (goal.status === 'COMPLETED') {
    await prisma.goal.update({
      where: { id: goalId },
      data: { status: 'ACTIVE' },
    });
  }

  return getGoalById(userId, goalId);
}

export async function updateMilestone(
  userId: string,
  goalId: string,
  milestoneId: string,
  data: UpdateMilestoneRequest
): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId } });
  if (!goal) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }

  const existingMilestone = await prisma.goalMilestone.findFirst({
    where: { id: milestoneId, goalId },
  });
  if (!existingMilestone) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'MILESTONE_NOT_FOUND', 'Milestone not found');
  }

  const updateData: Record<string, any> = {};
  if (data.title !== undefined) updateData.title = data.title.trim();
  if (data.sortOrder !== undefined) updateData.sortOrder = data.sortOrder;
  if (data.isCompleted !== undefined) {
    updateData.isCompleted = data.isCompleted;
    updateData.completedAt = data.isCompleted ? new Date() : null;
  }

  await prisma.goalMilestone.update({
    where: { id: milestoneId },
    data: updateData,
  });

  // Auto-mark goal COMPLETED when all milestones are done (or reopen to ACTIVE if unchecked)
  const refreshed = await getGoalById(userId, goalId);
  if (
    refreshed.totalMilestones > 0 &&
    refreshed.completedMilestones === refreshed.totalMilestones &&
    refreshed.status === GoalStatus.ACTIVE
  ) {
    return updateGoal(userId, goalId, { status: GoalStatus.COMPLETED });
  }
  if (
    refreshed.completedMilestones < refreshed.totalMilestones &&
    refreshed.status === GoalStatus.COMPLETED
  ) {
    return updateGoal(userId, goalId, { status: GoalStatus.ACTIVE });
  }

  return refreshed;
}

export async function deleteMilestone(
  userId: string,
  goalId: string,
  milestoneId: string
): Promise<GoalResponse> {
  const prisma = getPrismaClient();
  const goal = await prisma.goal.findFirst({ where: { id: goalId, userId } });
  if (!goal) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'GOAL_NOT_FOUND', 'Goal not found');
  }

  const existingMilestone = await prisma.goalMilestone.findFirst({
    where: { id: milestoneId, goalId },
  });
  if (!existingMilestone) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'MILESTONE_NOT_FOUND', 'Milestone not found');
  }

  await prisma.goalMilestone.delete({ where: { id: milestoneId } });
  return getGoalById(userId, goalId);
}

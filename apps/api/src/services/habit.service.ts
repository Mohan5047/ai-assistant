import { getPrismaClient } from '../config/index.js';
import { AppError } from '../middleware/index.js';
import {
  HTTP_STATUS,
  HabitFrequency,
  type HabitResponse,
  type CreateHabitRequest,
  type UpdateHabitRequest,
  type CheckInHabitRequest,
  type HabitFilterQuery,
} from '@personal-ai-assistant/shared';
import type { Habit, HabitLog } from '@prisma/client';

type HabitWithLogs = Habit & { logs?: HabitLog[] };

function formatDayKey(date: Date, timezone = 'UTC'): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function addDaysToKey(dayKey: string, delta: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + delta));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns the Monday YYYY-MM-DD key representing the ISO week of a YYYY-MM-DD date.
 */
function getWeekStartKey(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!));
  const dow = dt.getUTCDay(); // 0=Sun..6=Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  dt.setUTCDate(dt.getUTCDate() + diffToMonday);
  return dt.toISOString().slice(0, 10);
}

export function computeHabitMetrics(
  dates: string[],
  frequency: HabitFrequency,
  targetPerPeriod: number,
  now: Date,
  timezone = 'UTC'
): {
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  periodCompletions: number;
  totalCompletions: number;
  recentDates: string[];
} {
  const uniqueDates = Array.from(new Set(dates)).sort();
  const dateSet = new Set(uniqueDates);
  const todayKey = formatDayKey(now, timezone);
  const completedToday = dateSet.has(todayKey);

  if (frequency === HabitFrequency.DAILY) {
    // Longest daily streak
    let longestStreak = 0;
    let run = 0;
    let prev: string | null = null;
    for (const d of uniqueDates) {
      if (prev && addDaysToKey(prev, 1) === d) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > longestStreak) longestStreak = run;
      prev = d;
    }

    // Current daily streak (today or yesterday anchor)
    let currentStreak = 0;
    let cursor = dateSet.has(todayKey)
      ? todayKey
      : dateSet.has(addDaysToKey(todayKey, -1))
      ? addDaysToKey(todayKey, -1)
      : null;

    while (cursor && dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysToKey(cursor, -1);
    }

    return {
      currentStreak,
      longestStreak,
      completedToday,
      periodCompletions: completedToday ? 1 : 0,
      totalCompletions: uniqueDates.length,
      recentDates: uniqueDates.slice(-14).reverse(),
    };
  }

  // WEEKLY frequency
  const weekCounts = new Map<string, number>();
  for (const d of uniqueDates) {
    const wk = getWeekStartKey(d);
    weekCounts.set(wk, (weekCounts.get(wk) || 0) + 1);
  }

  const qualifyingWeeks = Array.from(weekCounts.entries())
    .filter(([, count]) => count >= targetPerPeriod)
    .map(([wk]) => wk)
    .sort();
  const qualifyingSet = new Set(qualifyingWeeks);

  let longestStreak = 0;
  let run = 0;
  let prevWeek: string | null = null;
  for (const wk of qualifyingWeeks) {
    if (prevWeek && addDaysToKey(prevWeek, 7) === wk) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevWeek = wk;
  }

  const thisWeek = getWeekStartKey(todayKey);
  const lastWeek = addDaysToKey(thisWeek, -7);
  let currentStreak = 0;
  let weekCursor = qualifyingSet.has(thisWeek)
    ? thisWeek
    : qualifyingSet.has(lastWeek)
    ? lastWeek
    : null;

  while (weekCursor && qualifyingSet.has(weekCursor)) {
    currentStreak += 1;
    weekCursor = addDaysToKey(weekCursor, -7);
  }

  return {
    currentStreak,
    longestStreak,
    completedToday,
    periodCompletions: weekCounts.get(thisWeek) || 0,
    totalCompletions: uniqueDates.length,
    recentDates: uniqueDates.slice(-14).reverse(),
  };
}

function toHabitResponse(habit: HabitWithLogs, timezone = 'UTC'): HabitResponse {
  const dates = (habit.logs || []).map((l) => l.completedDate);
  const freq = habit.frequency as unknown as HabitFrequency;
  const metrics = computeHabitMetrics(dates, freq, habit.targetPerPeriod, new Date(), timezone);

  return {
    id: habit.id,
    userId: habit.userId,
    title: habit.title,
    description: habit.description,
    frequency: freq,
    targetPerPeriod: habit.targetPerPeriod,
    color: habit.color,
    isArchived: habit.isArchived,
    ...metrics,
    createdAt: habit.createdAt.toISOString(),
    updatedAt: habit.updatedAt.toISOString(),
  };
}

export async function createHabit(
  userId: string,
  data: CreateHabitRequest,
  timezone = 'UTC'
): Promise<HabitResponse> {
  const prisma = getPrismaClient();
  const habit = await prisma.habit.create({
    data: {
      userId,
      title: data.title.trim(),
      description: data.description?.trim() || null,
      frequency: data.frequency ?? 'DAILY',
      targetPerPeriod: data.frequency === HabitFrequency.DAILY ? 1 : data.targetPerPeriod ?? 1,
      color: data.color || '#4f46e5',
    },
    include: { logs: true },
  });
  return toHabitResponse(habit, timezone);
}

export async function listHabits(
  userId: string,
  query: HabitFilterQuery = {},
  timezone = 'UTC'
): Promise<HabitResponse[]> {
  const prisma = getPrismaClient();
  const where: Record<string, any> = { userId };
  if (!query.includeArchived) {
    where.isArchived = false;
  }
  if (query.frequency) {
    where.frequency = query.frequency;
  }

  const habits = await prisma.habit.findMany({
    where,
    include: { logs: true },
    orderBy: { createdAt: 'asc' },
  });

  return habits.map((h) => toHabitResponse(h, timezone));
}

export async function getHabitById(
  userId: string,
  habitId: string,
  timezone = 'UTC'
): Promise<HabitResponse> {
  const prisma = getPrismaClient();
  const habit = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    include: { logs: true },
  });
  if (!habit) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'HABIT_NOT_FOUND', 'Habit not found');
  }
  return toHabitResponse(habit, timezone);
}

export async function updateHabit(
  userId: string,
  habitId: string,
  data: UpdateHabitRequest,
  timezone = 'UTC'
): Promise<HabitResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'HABIT_NOT_FOUND', 'Habit not found');
  }

  const updated = await prisma.habit.update({
    where: { id: habitId },
    data: {
      ...(data.title !== undefined && { title: data.title.trim() }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.frequency !== undefined && { frequency: data.frequency }),
      ...(data.targetPerPeriod !== undefined && { targetPerPeriod: data.targetPerPeriod }),
      ...(data.color !== undefined && { color: data.color }),
      ...(data.isArchived !== undefined && { isArchived: data.isArchived }),
    },
    include: { logs: true },
  });
  return toHabitResponse(updated, timezone);
}

export async function deleteHabit(userId: string, habitId: string): Promise<void> {
  const prisma = getPrismaClient();
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'HABIT_NOT_FOUND', 'Habit not found');
  }
  await prisma.habit.delete({ where: { id: habitId } });
}

export async function checkInHabit(
  userId: string,
  habitId: string,
  data: CheckInHabitRequest,
  timezone = 'UTC'
): Promise<HabitResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'HABIT_NOT_FOUND', 'Habit not found');
  }

  const completedDate = data.date || formatDayKey(new Date(), timezone);

  await prisma.habitLog.upsert({
    where: {
      habitId_completedDate: {
        habitId,
        completedDate,
      },
    },
    create: {
      habitId,
      userId,
      completedDate,
      notes: data.notes?.trim() || null,
    },
    update: {
      notes: data.notes !== undefined ? data.notes.trim() || null : undefined,
    },
  });

  const refreshed = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    include: { logs: true },
  });
  return toHabitResponse(refreshed!, timezone);
}

export async function undoCheckInHabit(
  userId: string,
  habitId: string,
  date?: string,
  timezone = 'UTC'
): Promise<HabitResponse> {
  const prisma = getPrismaClient();
  const existing = await prisma.habit.findFirst({ where: { id: habitId, userId } });
  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'HABIT_NOT_FOUND', 'Habit not found');
  }

  const targetDate = date || formatDayKey(new Date(), timezone);

  await prisma.habitLog.deleteMany({
    where: {
      habitId,
      userId,
      completedDate: targetDate,
    },
  });

  const refreshed = await prisma.habit.findFirst({
    where: { id: habitId, userId },
    include: { logs: true },
  });
  return toHabitResponse(refreshed!, timezone);
}

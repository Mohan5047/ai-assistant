import { getPrismaClient } from '../config/index.js';
import { AppError } from '../middleware/index.js';
import {
  HTTP_STATUS,
  FocusMode,
  FocusSessionStatus,
  type FocusSessionResponse,
  type StartFocusSessionRequest,
  type CompleteFocusSessionRequest,
  type FocusFilterQuery,
  type ProductivityAnalyticsResponse,
  type DailyAnalyticsPoint,
} from '@personal-ai-assistant/shared';
import type { FocusSession, Task } from '@prisma/client';

type FocusSessionWithTask = FocusSession & {
  task?: Pick<Task, 'id' | 'title'> | null;
};

function toFocusSessionResponse(session: FocusSessionWithTask): FocusSessionResponse {
  return {
    id: session.id,
    userId: session.userId,
    taskId: session.taskId,
    taskTitle: session.task?.title ?? null,
    label: session.label,
    mode: session.mode as unknown as FocusMode,
    plannedMinutes: session.plannedMinutes,
    actualMinutes: session.actualMinutes,
    status: session.status as unknown as FocusSessionStatus,
    startedAt: session.startedAt.toISOString(),
    endedAt: session.endedAt?.toISOString() ?? null,
    notes: session.notes,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

/**
 * Formats a Date as YYYY-MM-DD in the given IANA timezone, falling back to UTC.
 */
function formatDayKey(date: Date, timezone: string): string {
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

/**
 * Computes consecutive streak days ending today (or yesterday if nothing logged yet today)
 * where the user completed at least one focus session or completed a task.
 */
export function calculateFocusStreak(activeDayKeys: Set<string>, now: Date, timezone: string): number {
  if (activeDayKeys.size === 0) return 0;

  const cursor = new Date(now);
  const todayKey = formatDayKey(cursor, timezone);
  if (!activeDayKeys.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
    const yesterdayKey = formatDayKey(cursor, timezone);
    if (!activeDayKeys.has(yesterdayKey)) {
      return 0;
    }
  }

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const key = formatDayKey(cursor, timezone);
    if (!activeDayKeys.has(key)) break;
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

/**
 * Start a new focus timer session. Any existing ACTIVE session for the user is
 * automatically marked INTERRUPTED so there is at most one active timer at a time.
 */
export async function startFocusSession(
  userId: string,
  data: StartFocusSessionRequest
): Promise<FocusSessionResponse> {
  const prisma = getPrismaClient();

  let resolvedLabel = data.label?.trim() || null;
  if (data.taskId) {
    const task = await prisma.task.findFirst({
      where: { id: data.taskId, userId },
    });
    if (!task) {
      throw new AppError(HTTP_STATUS.NOT_FOUND, 'TASK_NOT_FOUND', 'Linked task not found');
    }
    if (!resolvedLabel) {
      resolvedLabel = task.title;
    }
  }

  // Close any prior active timer gracefully
  const existingActive = await prisma.focusSession.findFirst({
    where: { userId, status: 'ACTIVE' },
    orderBy: { startedAt: 'desc' },
  });

  if (existingActive) {
    const now = new Date();
    const elapsed = Math.max(
      0,
      Math.min(720, Math.round((now.getTime() - existingActive.startedAt.getTime()) / 60000))
    );
    await prisma.focusSession.update({
      where: { id: existingActive.id },
      data: {
        status: 'INTERRUPTED',
        endedAt: now,
        actualMinutes: elapsed,
      },
    });
  }

  const created = await prisma.focusSession.create({
    data: {
      userId,
      taskId: data.taskId ?? null,
      label: resolvedLabel,
      mode: data.mode ?? 'POMODORO',
      plannedMinutes: data.plannedMinutes ?? 25,
      actualMinutes: 0,
      status: 'ACTIVE',
      startedAt: new Date(),
    },
    include: {
      task: { select: { id: true, title: true } },
    },
  });

  return toFocusSessionResponse(created);
}

/**
 * Return the currently running focus session for the user, if any.
 */
export async function getActiveFocusSession(userId: string): Promise<FocusSessionResponse | null> {
  const prisma = getPrismaClient();
  const active = await prisma.focusSession.findFirst({
    where: { userId, status: 'ACTIVE' },
    include: {
      task: { select: { id: true, title: true } },
    },
    orderBy: { startedAt: 'desc' },
  });

  return active ? toFocusSessionResponse(active) : null;
}

/**
 * Finish (COMPLETED) or cancel early (INTERRUPTED) an existing focus session.
 */
export async function completeFocusSession(
  userId: string,
  sessionId: string,
  data: CompleteFocusSessionRequest
): Promise<FocusSessionResponse> {
  const prisma = getPrismaClient();

  const existing = await prisma.focusSession.findFirst({
    where: { id: sessionId, userId },
  });

  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'FOCUS_SESSION_NOT_FOUND', 'Focus session not found');
  }

  const endedAt = new Date();
  const computedElapsed = Math.max(
    1,
    Math.min(720, Math.round((endedAt.getTime() - existing.startedAt.getTime()) / 60000))
  );

  const nextStatus = data.status ?? 'COMPLETED';
  const actualMinutes =
    data.actualMinutes !== undefined
      ? data.actualMinutes
      : nextStatus === 'COMPLETED'
      ? existing.plannedMinutes
      : Math.max(0, computedElapsed);

  const updated = await prisma.focusSession.update({
    where: { id: sessionId },
    data: {
      status: nextStatus,
      actualMinutes,
      endedAt,
      notes: data.notes !== undefined ? data.notes : existing.notes,
    },
    include: {
      task: { select: { id: true, title: true } },
    },
  });

  return toFocusSessionResponse(updated);
}

/**
 * List paginated focus session history for the user.
 */
export async function listFocusSessions(
  userId: string,
  query: FocusFilterQuery
): Promise<{
  sessions: FocusSessionResponse[];
  total: number;
  page: number;
  limit: number;
}> {
  const prisma = getPrismaClient();
  const page = query.page || 1;
  const limit = query.limit || 20;
  const skip = (page - 1) * limit;

  const where: Record<string, any> = { userId };
  if (query.status) where.status = query.status;
  if (query.mode) where.mode = query.mode;
  if (query.fromDate || query.toDate) {
    where.startedAt = {};
    if (query.fromDate) where.startedAt.gte = new Date(query.fromDate);
    if (query.toDate) where.startedAt.lte = new Date(query.toDate);
  }

  const [sessions, total] = await Promise.all([
    prisma.focusSession.findMany({
      where,
      include: { task: { select: { id: true, title: true } } },
      orderBy: { startedAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.focusSession.count({ where }),
  ]);

  return {
    sessions: sessions.map(toFocusSessionResponse),
    total,
    page,
    limit,
  };
}

/**
 * Delete a focus session owned by the user.
 */
export async function deleteFocusSession(userId: string, sessionId: string): Promise<void> {
  const prisma = getPrismaClient();
  const existing = await prisma.focusSession.findFirst({
    where: { id: sessionId, userId },
  });

  if (!existing) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'FOCUS_SESSION_NOT_FOUND', 'Focus session not found');
  }

  await prisma.focusSession.delete({ where: { id: sessionId } });
}

/**
 * Compute comprehensive focus and productivity analytics for the requested window.
 */
export async function getProductivityAnalytics(
  userId: string,
  days = 7,
  userTimezone = 'UTC'
): Promise<ProductivityAnalyticsResponse> {
  const prisma = getPrismaClient();
  const safeDays = Math.max(1, Math.min(90, days));

  const now = new Date();
  const rangeStart = new Date(now);
  rangeStart.setDate(rangeStart.getDate() - (safeDays - 1));
  rangeStart.setHours(0, 0, 0, 0);

  // Also fetch up to 90 days of completed sessions for accurate streak calculation
  const streakLookback = new Date(now);
  streakLookback.setDate(streakLookback.getDate() - 90);
  streakLookback.setHours(0, 0, 0, 0);

  const [sessionsInRange, streakSessions, completedTasksInRange, eventsCount] = await Promise.all([
    prisma.focusSession.findMany({
      where: {
        userId,
        startedAt: { gte: rangeStart, lte: now },
      },
      include: { task: { select: { id: true, title: true } } },
      orderBy: { startedAt: 'asc' },
      take: 1000,
    }),
    prisma.focusSession.findMany({
      where: {
        userId,
        status: 'COMPLETED',
        startedAt: { gte: streakLookback, lte: now },
      },
      take: 1000,
    }),
    prisma.task.findMany({
      where: {
        userId,
        status: 'DONE',
        completedAt: { gte: rangeStart, lte: now },
      },
      take: 1000,
    }),
    prisma.event.count({
      where: {
        userId,
        status: { not: 'CANCELLED' },
        startTime: { gte: rangeStart, lte: now },
      },
    }),
  ]);

  // Build daily map initialized for every day in range
  const dailyMap = new Map<string, DailyAnalyticsPoint>();
  for (let i = safeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const key = formatDayKey(d, userTimezone);
    dailyMap.set(key, {
      date: key,
      focusMinutes: 0,
      sessionsCompleted: 0,
      tasksCompleted: 0,
    });
  }

  let totalFocusMinutes = 0;
  let todayFocusMinutes = 0;
  let totalCompletedSessions = 0;
  let totalInterruptedSessions = 0;

  const todayKey = formatDayKey(now, userTimezone);
  const modeMap = new Map<FocusMode, { minutes: number; sessions: number }>();
  const taskMap = new Map<string, { taskId: string | null; title: string; minutes: number; sessions: number }>();

  for (const s of sessionsInRange) {
    const mode = s.mode as unknown as FocusMode;
    const dayKey = formatDayKey(s.startedAt, userTimezone);
    const dayEntry = dailyMap.get(dayKey);

    if (s.status === 'COMPLETED') {
      totalCompletedSessions++;
      totalFocusMinutes += s.actualMinutes;
      if (dayKey === todayKey) {
        todayFocusMinutes += s.actualMinutes;
      }
      if (dayEntry) {
        dayEntry.focusMinutes += s.actualMinutes;
        dayEntry.sessionsCompleted += 1;
      }

      const modeAgg = modeMap.get(mode) || { minutes: 0, sessions: 0 };
      modeAgg.minutes += s.actualMinutes;
      modeAgg.sessions += 1;
      modeMap.set(mode, modeAgg);

      const taskTitle = s.task?.title || s.label || 'Unassigned Focus';
      const taskKey = s.taskId || `label:${taskTitle}`;
      const taskAgg = taskMap.get(taskKey) || {
        taskId: s.taskId,
        title: taskTitle,
        minutes: 0,
        sessions: 0,
      };
      taskAgg.minutes += s.actualMinutes;
      taskAgg.sessions += 1;
      taskMap.set(taskKey, taskAgg);
    } else if (s.status === 'INTERRUPTED') {
      totalInterruptedSessions++;
      totalFocusMinutes += s.actualMinutes;
      if (dayKey === todayKey) {
        todayFocusMinutes += s.actualMinutes;
      }
      if (dayEntry) {
        dayEntry.focusMinutes += s.actualMinutes;
      }
    }
  }

  for (const task of completedTasksInRange) {
    if (!task.completedAt) continue;
    const dayKey = formatDayKey(task.completedAt, userTimezone);
    const dayEntry = dailyMap.get(dayKey);
    if (dayEntry) {
      dayEntry.tasksCompleted += 1;
    }
  }

  const finishedCount = totalCompletedSessions + totalInterruptedSessions;
  const completionRate =
    finishedCount > 0 ? Math.round((totalCompletedSessions / finishedCount) * 100) : 0;

  const activeDayKeys = new Set<string>();
  for (const s of streakSessions) {
    activeDayKeys.add(formatDayKey(s.startedAt, userTimezone));
  }
  const currentStreakDays = calculateFocusStreak(activeDayKeys, now, userTimezone);

  const modeBreakdown = Array.from(modeMap.entries()).map(([mode, stats]) => ({
    mode,
    minutes: stats.minutes,
    sessions: stats.sessions,
  }));

  const topFocusedTasks = Array.from(taskMap.values())
    .sort((a, b) => b.minutes - a.minutes)
    .slice(0, 5);

  return {
    rangeDays: safeDays,
    totalFocusMinutes,
    todayFocusMinutes,
    totalCompletedSessions,
    totalInterruptedSessions,
    completionRate,
    currentStreakDays,
    tasksCompletedInRange: completedTasksInRange.length,
    eventsAttendedInRange: eventsCount,
    dailyBreakdown: Array.from(dailyMap.values()),
    modeBreakdown,
    topFocusedTasks,
  };
}

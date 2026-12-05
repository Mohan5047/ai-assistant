export enum FocusMode {
  POMODORO = 'POMODORO',
  DEEP_WORK = 'DEEP_WORK',
  SHORT_BREAK = 'SHORT_BREAK',
  LONG_BREAK = 'LONG_BREAK',
}

export enum FocusSessionStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  INTERRUPTED = 'INTERRUPTED',
}

export interface FocusSessionResponse {
  id: string;
  userId: string;
  taskId: string | null;
  taskTitle?: string | null;
  label: string | null;
  mode: FocusMode;
  plannedMinutes: number;
  actualMinutes: number;
  status: FocusSessionStatus;
  startedAt: string;
  endedAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StartFocusSessionRequest {
  mode?: FocusMode;
  plannedMinutes?: number;
  taskId?: string;
  label?: string;
}

export interface CompleteFocusSessionRequest {
  status?: 'COMPLETED' | 'INTERRUPTED';
  actualMinutes?: number;
  notes?: string;
}

export interface FocusFilterQuery {
  page?: number;
  limit?: number;
  status?: FocusSessionStatus | string;
  mode?: FocusMode | string;
  fromDate?: string;
  toDate?: string;
}

export interface DailyAnalyticsPoint {
  date: string;
  focusMinutes: number;
  sessionsCompleted: number;
  tasksCompleted: number;
}

export interface ModeAnalyticsBreakdown {
  mode: FocusMode;
  minutes: number;
  sessions: number;
}

export interface TopFocusedTaskItem {
  taskId: string | null;
  title: string;
  minutes: number;
  sessions: number;
}

export interface ProductivityAnalyticsResponse {
  rangeDays: number;
  totalFocusMinutes: number;
  todayFocusMinutes: number;
  totalCompletedSessions: number;
  totalInterruptedSessions: number;
  completionRate: number;
  currentStreakDays: number;
  tasksCompletedInRange: number;
  eventsAttendedInRange: number;
  dailyBreakdown: DailyAnalyticsPoint[];
  modeBreakdown: ModeAnalyticsBreakdown[];
  topFocusedTasks: TopFocusedTaskItem[];
}

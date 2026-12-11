export enum HabitFrequency {
  DAILY = 'DAILY',
  WEEKLY = 'WEEKLY',
}

export interface HabitResponse {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  frequency: HabitFrequency;
  targetPerPeriod: number;
  color: string;
  isArchived: boolean;
  currentStreak: number;
  longestStreak: number;
  completedToday: boolean;
  periodCompletions: number;
  totalCompletions: number;
  recentDates: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateHabitRequest {
  title: string;
  description?: string;
  frequency?: HabitFrequency;
  targetPerPeriod?: number;
  color?: string;
}

export interface UpdateHabitRequest {
  title?: string;
  description?: string | null;
  frequency?: HabitFrequency;
  targetPerPeriod?: number;
  color?: string;
  isArchived?: boolean;
}

export interface CheckInHabitRequest {
  date?: string;
  notes?: string;
}

export interface HabitFilterQuery {
  includeArchived?: boolean;
  frequency?: HabitFrequency | string;
}

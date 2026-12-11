export enum GoalStatus {
  ACTIVE = 'ACTIVE',
  COMPLETED = 'COMPLETED',
  PAUSED = 'PAUSED',
  ARCHIVED = 'ARCHIVED',
}

export interface GoalMilestoneResponse {
  id: string;
  goalId: string;
  title: string;
  isCompleted: boolean;
  completedAt: string | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface GoalResponse {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  category: string;
  targetDate: string | null;
  status: GoalStatus;
  color: string;
  progressPercent: number;
  completedMilestones: number;
  totalMilestones: number;
  milestones: GoalMilestoneResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateGoalRequest {
  title: string;
  description?: string;
  category?: string;
  targetDate?: string;
  color?: string;
  milestones?: Array<{ title: string }>;
}

export interface UpdateGoalRequest {
  title?: string;
  description?: string | null;
  category?: string;
  targetDate?: string | null;
  status?: GoalStatus;
  color?: string;
}

export interface CreateMilestoneRequest {
  title: string;
  sortOrder?: number;
}

export interface UpdateMilestoneRequest {
  title?: string;
  isCompleted?: boolean;
  sortOrder?: number;
}

export interface GoalFilterQuery {
  status?: GoalStatus | string;
  category?: string;
}

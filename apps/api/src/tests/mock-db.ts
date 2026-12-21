import crypto from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

export interface MockUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string | null;
  googleId: string | null;
  timezone: string;
  preferredLanguage: string;
  notificationPreferences: Record<string, unknown>;
  accountStatus: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  createdAt: Date;
  updatedAt: Date;
}

export interface MockEventRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  location: string | null;
  startTime: Date;
  endTime: Date;
  timezone: string;
  isAllDay: boolean;
  source: 'MANUAL' | 'GOOGLE_CALENDAR' | 'AI_SUGGESTED';
  status: 'CONFIRMED' | 'TENTATIVE' | 'CANCELLED';
  googleEventId: string | null;
  calendarId: string | null;
  syncStatus: 'SYNCED' | 'PENDING' | 'FAILED' | 'NOT_APPLICABLE';
  lastSyncedAt: Date | null;
  recurrenceFrequency: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  recurrenceInterval: number;
  recurrenceEndDate: Date | null;
  recurrenceSeriesId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockTaskRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'TODO' | 'IN_PROGRESS' | 'DONE' | 'CANCELLED';
  dueDate: Date | null;
  scheduledStart: Date | null;
  scheduledEnd: Date | null;
  timezone: string;
  eventId: string | null;
  completedAt: Date | null;
  recurrenceFrequency: 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
  recurrenceInterval: number;
  recurrenceEndDate: Date | null;
  recurrenceSeriesId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockReminderRecord {
  id: string;
  userId: string;
  eventId: string | null;
  taskId: string | null;
  type: 'EMAIL' | 'PUSH' | 'BOTH';
  scheduledAt: Date;
  timezone: string;
  deliveryStatus: 'PENDING' | 'SENT' | 'FAILED' | 'CANCELLED';
  deliveredAt: Date | null;
  failureReason: string | null;
  attempts: number;
  createdAt: Date;
}

export interface MockCalendarConnRecord {
  id: string;
  userId: string;
  provider: string;
  accountEmail: string;
  calendarId: string | null;
  syncToken: string | null;
  encryptedTokens: string;
  tokenIv: string;
  grantedScopes: string[];
  isActive: boolean;
  lastSyncedAt: Date | null;
  lastSyncError: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockAiThreadRecord {
  id: string;
  userId: string;
  title: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockAiMessageRecord {
  id: string;
  threadId: string;
  role: 'USER' | 'ASSISTANT' | 'SYSTEM' | 'TOOL';
  content: string;
  toolCalls: any;
  toolResults: any;
  createdAt: Date;
}

export interface MockDeviceRecord {
  id: string;
  userId: string;
  token: string;
  platform: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockPasswordResetTokenRecord {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface MockFocusSessionRecord {
  id: string;
  userId: string;
  taskId: string | null;
  label: string | null;
  mode: 'POMODORO' | 'DEEP_WORK' | 'SHORT_BREAK' | 'LONG_BREAK';
  plannedMinutes: number;
  actualMinutes: number;
  status: 'ACTIVE' | 'COMPLETED' | 'INTERRUPTED';
  startedAt: Date;
  endedAt: Date | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockHabitRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  frequency: 'DAILY' | 'WEEKLY';
  targetPerPeriod: number;
  color: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockHabitLogRecord {
  id: string;
  habitId: string;
  userId: string;
  completedDate: string;
  notes: string | null;
  createdAt: Date;
}

export interface MockNoteRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  category: 'GENERAL' | 'JOURNAL' | 'IDEA' | 'MEETING';
  tags: string[];
  isPinned: boolean;
  mood: string | null;
  entryDate: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockGoalRecord {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  category: string;
  targetDate: Date | null;
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED' | 'ARCHIVED';
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockGoalMilestoneRecord {
  id: string;
  goalId: string;
  title: string;
  isCompleted: boolean;
  completedAt: Date | null;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MockAuditEventRecord {
  id: string;
  userId: string | null;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: Date;
}

export function createMockPrismaClient(): PrismaClient {
  const users: MockUserRecord[] = [];
  const events: MockEventRecord[] = [];
  const tasks: MockTaskRecord[] = [];
  const reminders: MockReminderRecord[] = [];
  const calendarConnections: MockCalendarConnRecord[] = [];
  const aiThreads: MockAiThreadRecord[] = [];
  const aiMessages: MockAiMessageRecord[] = [];
  const devices: MockDeviceRecord[] = [];
  const passwordResetTokens: MockPasswordResetTokenRecord[] = [];
  const focusSessions: MockFocusSessionRecord[] = [];
  const habits: MockHabitRecord[] = [];
  const habitLogs: MockHabitLogRecord[] = [];
  const notes: MockNoteRecord[] = [];
  const goals: MockGoalRecord[] = [];
  const goalMilestones: MockGoalMilestoneRecord[] = [];
  const auditEvents: MockAuditEventRecord[] = [];

  const mockClient = {
    $connect: async () => {},
    $disconnect: async () => {},
    $queryRaw: async () => [{ 1: 1 }],
    $executeRaw: async () => 0,

    user: {
      findUnique: async ({ where }: { where: { email?: string; id?: string; googleId?: string } }) => {
        return users.find((u) => {
          if (where.email && u.email === where.email.toLowerCase().trim()) return true;
          if (where.id && u.id === where.id) return true;
          if (where.googleId && u.googleId === where.googleId) return true;
          return false;
        }) || null;
      },
      create: async ({ data }: { data: Partial<MockUserRecord> }) => {
        const user: MockUserRecord = {
          id: data.id || crypto.randomUUID(),
          email: (data.email || '').toLowerCase().trim(),
          displayName: data.displayName || '',
          passwordHash: data.passwordHash || null,
          googleId: data.googleId || null,
          timezone: data.timezone || 'UTC',
          preferredLanguage: data.preferredLanguage || 'en',
          notificationPreferences: (data.notificationPreferences as Record<string, unknown>) || {
            email: true,
            push: true,
            reminderMinutesBefore: 15,
            quietHoursStart: '22:00',
            quietHoursEnd: '07:00',
          },
          accountStatus: data.accountStatus || 'ACTIVE',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        users.push(user);
        return user;
      },
      update: async ({ where, data }: { where: { id?: string; email?: string }; data: any }) => {
        const user = users.find((u) => (where.id && u.id === where.id) || (where.email && u.email === where.email.toLowerCase().trim()));
        if (!user) throw new Error('User not found');
        if (data.displayName !== undefined) user.displayName = data.displayName;
        if (data.timezone !== undefined) user.timezone = data.timezone;
        if (data.preferredLanguage !== undefined) user.preferredLanguage = data.preferredLanguage;
        if (data.passwordHash !== undefined) user.passwordHash = data.passwordHash;
        if (data.notificationPreferences !== undefined) {
          user.notificationPreferences = { ...user.notificationPreferences, ...data.notificationPreferences };
        }
        user.updatedAt = new Date();
        return user;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = users.findIndex((u) => u.id === where.id);
        if (index === -1) throw new Error('User not found');
        const deleted = users.splice(index, 1)[0]!;
        for (let i = events.length - 1; i >= 0; i--) if (events[i]!.userId === where.id) events.splice(i, 1);
        for (let i = tasks.length - 1; i >= 0; i--) if (tasks[i]!.userId === where.id) tasks.splice(i, 1);
        for (let i = reminders.length - 1; i >= 0; i--) if (reminders[i]!.userId === where.id) reminders.splice(i, 1);
        for (let i = calendarConnections.length - 1; i >= 0; i--) if (calendarConnections[i]!.userId === where.id) calendarConnections.splice(i, 1);
        for (let i = aiThreads.length - 1; i >= 0; i--) if (aiThreads[i]!.userId === where.id) aiThreads.splice(i, 1);
        for (let i = devices.length - 1; i >= 0; i--) if (devices[i]!.userId === where.id) devices.splice(i, 1);
        for (let i = passwordResetTokens.length - 1; i >= 0; i--) if (passwordResetTokens[i]!.userId === where.id) passwordResetTokens.splice(i, 1);
        for (let i = focusSessions.length - 1; i >= 0; i--) if (focusSessions[i]!.userId === where.id) focusSessions.splice(i, 1);
        for (let i = habits.length - 1; i >= 0; i--) if (habits[i]!.userId === where.id) habits.splice(i, 1);
        for (let i = habitLogs.length - 1; i >= 0; i--) if (habitLogs[i]!.userId === where.id) habitLogs.splice(i, 1);
        for (let i = notes.length - 1; i >= 0; i--) if (notes[i]!.userId === where.id) notes.splice(i, 1);
        for (let i = goals.length - 1; i >= 0; i--) {
          if (goals[i]!.userId === where.id) {
            const gid = goals[i]!.id;
            for (let j = goalMilestones.length - 1; j >= 0; j--) if (goalMilestones[j]!.goalId === gid) goalMilestones.splice(j, 1);
            goals.splice(i, 1);
          }
        }
        for (const ev of auditEvents) {
          if (ev.userId === where.id) ev.userId = null;
        }
        return deleted;
      },
    },

    event: {
      create: async ({ data }: { data: any }) => {
        const event: MockEventRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          description: data.description ?? null,
          location: data.location ?? null,
          startTime: new Date(data.startTime),
          endTime: new Date(data.endTime),
          timezone: data.timezone || 'UTC',
          isAllDay: data.isAllDay ?? false,
          source: data.source || 'MANUAL',
          status: data.status || 'CONFIRMED',
          googleEventId: data.googleEventId ?? null,
          calendarId: data.calendarId ?? null,
          syncStatus: data.syncStatus || 'NOT_APPLICABLE',
          lastSyncedAt: data.lastSyncedAt ? new Date(data.lastSyncedAt) : null,
          recurrenceFrequency: data.recurrenceFrequency || 'NONE',
          recurrenceInterval: data.recurrenceInterval ?? 1,
          recurrenceEndDate: data.recurrenceEndDate ? new Date(data.recurrenceEndDate) : null,
          recurrenceSeriesId: data.recurrenceSeriesId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        events.push(event);
        return event;
      },
      findFirst: async ({ where }: { where: { id?: string; userId?: string; googleEventId?: string } }) => {
        return events.find((e) => {
          if (where.id && e.id !== where.id) return false;
          if (where.userId && e.userId !== where.userId) return false;
          if (where.googleEventId && e.googleEventId !== where.googleEventId) return false;
          return true;
        }) || null;
      },
      findMany: async ({
        where = {},
        orderBy,
        skip = 0,
        take = 20,
      }: {
        where?: any;
        orderBy?: any;
        skip?: number;
        take?: number;
      }) => {
        let filtered = events.filter((e) => {
          if (where.userId && e.userId !== where.userId) return false;
          if (where.source && e.source !== where.source) return false;
          if (where.googleEventId === null && e.googleEventId !== null) return false;
          if (where.status) {
            if (typeof where.status === 'string' && e.status !== where.status) return false;
            if (where.status.not && e.status === where.status.not) return false;
          }
          if (where.startTime) {
            if (where.startTime.gte && e.startTime < new Date(where.startTime.gte)) return false;
            if (where.startTime.lte && e.startTime > new Date(where.startTime.lte)) return false;
            if (where.startTime.gt && e.startTime <= new Date(where.startTime.gt)) return false;
            if (where.startTime.lt && e.startTime >= new Date(where.startTime.lt)) return false;
          }
          if (where.endTime) {
            if (where.endTime.lte && e.endTime > new Date(where.endTime.lte)) return false;
            if (where.endTime.gt && e.endTime <= new Date(where.endTime.gt)) return false;
          }
          if (where.title && where.title.contains) {
            const search = where.title.contains.toLowerCase();
            if (!e.title.toLowerCase().includes(search)) return false;
          }
          return true;
        });

        if (orderBy) {
          const [field, dir] = Object.entries(Array.isArray(orderBy) ? orderBy[0] : orderBy)[0] || ['startTime', 'asc'];
          filtered.sort((a, b) => {
            const aVal = (a as any)[field];
            const bVal = (b as any)[field];
            if (aVal < bVal) return dir === 'asc' ? -1 : 1;
            if (aVal > bVal) return dir === 'asc' ? 1 : -1;
            return 0;
          });
        }

        return filtered.slice(skip, skip + take);
      },
      count: async ({ where }: { where: any }) => {
        const matching = await mockClient.event.findMany({ where, skip: 0, take: 999999 });
        return matching.length;
      },
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const index = events.findIndex((e) => e.id === where.id);
        if (index === -1) throw new Error('Record not found');
        const existing = events[index]!;
        const updated = {
          ...existing,
          ...data,
          updatedAt: new Date(),
        };
        events[index] = updated;
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = events.findIndex((e) => e.id === where.id);
        if (index === -1) throw new Error('Record not found');
        const removed = events.splice(index, 1)[0]!;
        return removed;
      },
      deleteMany: async ({ where = {} }: { where?: any }) => {
        let count = 0;
        for (let i = events.length - 1; i >= 0; i--) {
          const e = events[i]!;
          if (where.userId && e.userId !== where.userId) continue;
          if (where.recurrenceSeriesId && e.recurrenceSeriesId !== where.recurrenceSeriesId) continue;
          events.splice(i, 1);
          count++;
        }
        return { count };
      },
    },

    task: {
      create: async ({ data }: { data: any }) => {
        const task: MockTaskRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          description: data.description ?? null,
          priority: data.priority || 'MEDIUM',
          status: data.status || 'TODO',
          dueDate: data.dueDate ? new Date(data.dueDate) : null,
          scheduledStart: data.scheduledStart ? new Date(data.scheduledStart) : null,
          scheduledEnd: data.scheduledEnd ? new Date(data.scheduledEnd) : null,
          timezone: data.timezone || 'UTC',
          eventId: data.eventId ?? null,
          completedAt: data.completedAt ? new Date(data.completedAt) : null,
          recurrenceFrequency: data.recurrenceFrequency || 'NONE',
          recurrenceInterval: data.recurrenceInterval ?? 1,
          recurrenceEndDate: data.recurrenceEndDate ? new Date(data.recurrenceEndDate) : null,
          recurrenceSeriesId: data.recurrenceSeriesId ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        tasks.push(task);
        return task;
      },
      findFirst: async ({ where }: { where: any }) => {
        return tasks.find((t) => {
          if (where.id && t.id !== where.id) return false;
          if (where.userId && t.userId !== where.userId) return false;
          if (where.recurrenceSeriesId && t.recurrenceSeriesId !== where.recurrenceSeriesId) return false;
          if (where.status?.in && !where.status.in.includes(t.status)) return false;
          if (where.dueDate?.gt && (!t.dueDate || t.dueDate <= new Date(where.dueDate.gt))) return false;
          return true;
        }) || null;
      },
      findMany: async ({
        where = {},
        orderBy,
        skip = 0,
        take = 20,
      }: {
        where?: any;
        orderBy?: any;
        skip?: number;
        take?: number;
      }) => {
        let filtered = tasks.filter((t) => {
          if (where.userId && t.userId !== where.userId) return false;
          if (where.status) {
            if (typeof where.status === 'string' && t.status !== where.status) return false;
            if (where.status.notIn && where.status.notIn.includes(t.status)) return false;
          }
          if (where.priority && t.priority !== where.priority) return false;
          if (where.dueDate) {
            if (where.dueDate.gte && (!t.dueDate || t.dueDate < new Date(where.dueDate.gte))) return false;
            if (where.dueDate.lte && (!t.dueDate || t.dueDate > new Date(where.dueDate.lte))) return false;
            if (where.dueDate.lt && (!t.dueDate || t.dueDate >= new Date(where.dueDate.lt))) return false;
          }
          if (where.completedAt) {
            if (where.completedAt.gte && (!t.completedAt || t.completedAt < new Date(where.completedAt.gte))) return false;
            if (where.completedAt.lte && (!t.completedAt || t.completedAt > new Date(where.completedAt.lte))) return false;
          }
          if (where.search && where.title && where.title.contains) {
            if (!t.title.toLowerCase().includes(where.title.contains.toLowerCase())) return false;
          }
          return true;
        });

        return filtered.slice(skip, skip + take);
      },
      count: async ({ where }: { where: any }) => {
        const matching = await mockClient.task.findMany({ where, skip: 0, take: 999999 });
        return matching.length;
      },
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const index = tasks.findIndex((t) => t.id === where.id);
        if (index === -1) throw new Error('Task not found');
        const existing = tasks[index]!;
        const updated = { ...existing, ...data, updatedAt: new Date() };
        tasks[index] = updated;
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = tasks.findIndex((t) => t.id === where.id);
        if (index === -1) throw new Error('Task not found');
        return tasks.splice(index, 1)[0]!;
      },
    },

    reminder: {
      create: async ({ data, include }: { data: any; include?: any }) => {
        const reminder: MockReminderRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          eventId: data.eventId ?? null,
          taskId: data.taskId ?? null,
          type: data.type || 'BOTH',
          scheduledAt: new Date(data.scheduledAt),
          timezone: data.timezone || 'UTC',
          deliveryStatus: data.deliveryStatus || 'PENDING',
          deliveredAt: data.deliveredAt ? new Date(data.deliveredAt) : null,
          failureReason: data.failureReason ?? null,
          attempts: data.attempts || 0,
          createdAt: new Date(),
        };
        reminders.push(reminder);
        if (include) {
          const ev = reminder.eventId ? events.find((e) => e.id === reminder.eventId) ?? null : null;
          const t = reminder.taskId ? tasks.find((tk) => tk.id === reminder.taskId) ?? null : null;
          return { ...reminder, event: ev, task: t };
        }
        return reminder;
      },
      findUnique: async ({ where, include }: { where: { id: string }; include?: any }) => {
        const rem = reminders.find((r) => r.id === where.id);
        if (!rem) return null;
        if (include) {
          const u = users.find((u) => u.id === rem.userId);
          const ev = rem.eventId ? events.find((e) => e.id === rem.eventId) : null;
          const t = rem.taskId ? tasks.find((tk) => tk.id === rem.taskId) : null;
          return { ...rem, user: u, event: ev, task: t };
        }
        return rem;
      },
      findFirst: async ({ where, include }: { where: any; include?: any }) => {
        const found = reminders.find((r) => {
          if (where.id && r.id !== where.id) return false;
          if (where.userId && r.userId !== where.userId) return false;
          if (where.eventId !== undefined && r.eventId !== where.eventId) return false;
          if (where.taskId !== undefined && r.taskId !== where.taskId) return false;
          if (where.deliveryStatus && r.deliveryStatus !== where.deliveryStatus) return false;
          return true;
        }) || null;
        if (!found) return null;
        if (include) {
          const ev = found.eventId ? events.find((e) => e.id === found.eventId) ?? null : null;
          const t = found.taskId ? tasks.find((tk) => tk.id === found.taskId) ?? null : null;
          return { ...found, event: ev, task: t };
        }
        return found;
      },
      findMany: async ({ where = {}, include, orderBy, take }: { where?: any; include?: any; orderBy?: any; take?: number }) => {
        const filtered = reminders.filter((r) => {
          if (where.userId && r.userId !== where.userId) return false;
          if (where.deliveryStatus && r.deliveryStatus !== where.deliveryStatus) return false;
          return true;
        });
        if (orderBy?.scheduledAt === 'asc') {
          filtered.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime());
        } else if (orderBy?.scheduledAt === 'desc') {
          filtered.sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());
        }
        const sliced = take ? filtered.slice(0, take) : filtered;
        if (include) {
          return sliced.map((r) => ({
            ...r,
            event: r.eventId ? events.find((e) => e.id === r.eventId) ?? null : null,
            task: r.taskId ? tasks.find((tk) => tk.id === r.taskId) ?? null : null,
          }));
        }
        return sliced;
      },
      count: async ({ where = {} }: { where?: any }) => {
        return (await mockClient.reminder.findMany({ where })).length;
      },
      update: async ({ where, data, include }: { where: { id: string }; data: any; include?: any }) => {
        const index = reminders.findIndex((r) => r.id === where.id);
        if (index === -1) throw new Error('Reminder not found');
        const updated = {
          ...reminders[index]!,
          ...data,
          scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : reminders[index]!.scheduledAt,
          deliveredAt:
            data.deliveredAt !== undefined
              ? data.deliveredAt
                ? new Date(data.deliveredAt)
                : null
              : reminders[index]!.deliveredAt,
        };
        reminders[index] = updated;
        if (include) {
          const ev = updated.eventId ? events.find((e) => e.id === updated.eventId) ?? null : null;
          const t = updated.taskId ? tasks.find((tk) => tk.id === updated.taskId) ?? null : null;
          return { ...updated, event: ev, task: t };
        }
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = reminders.findIndex((r) => r.id === where.id);
        if (index === -1) throw new Error('Reminder not found');
        return reminders.splice(index, 1)[0]!;
      },
      updateMany: async ({ where, data }: { where: any; data: any }) => {
        let count = 0;
        for (let i = 0; i < reminders.length; i++) {
          const r = reminders[i]!;
          if (where.eventId && r.eventId === where.eventId) {
            reminders[i] = { ...r, ...data };
            count++;
          } else if (where.taskId && r.taskId === where.taskId) {
            reminders[i] = { ...r, ...data };
            count++;
          }
        }
        return { count };
      },
    },

    calendarConnection: {
      findFirst: async ({ where }: { where: any }) => {
        return calendarConnections.find((c) => {
          if (where.userId && c.userId !== where.userId) return false;
          if (where.provider && c.provider !== where.provider) return false;
          if (where.isActive !== undefined && c.isActive !== where.isActive) return false;
          return true;
        }) || null;
      },
      create: async ({ data }: { data: any }) => {
        const conn: MockCalendarConnRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          provider: data.provider || 'google',
          accountEmail: data.accountEmail,
          calendarId: data.calendarId ?? 'primary',
          syncToken: data.syncToken ?? null,
          encryptedTokens: data.encryptedTokens,
          tokenIv: data.tokenIv,
          grantedScopes: data.grantedScopes || [],
          isActive: data.isActive ?? true,
          lastSyncedAt: data.lastSyncedAt ? new Date(data.lastSyncedAt) : null,
          lastSyncError: data.lastSyncError ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        calendarConnections.push(conn);
        return conn;
      },
      upsert: async ({ where, update, create }: { where: any; update: any; create: any }) => {
        const index = calendarConnections.findIndex((c) => {
          if (where.userId_provider_accountEmail) {
            return (
              c.userId === where.userId_provider_accountEmail.userId &&
              c.provider === where.userId_provider_accountEmail.provider &&
              c.accountEmail === where.userId_provider_accountEmail.accountEmail
            );
          }
          return false;
        });

        if (index >= 0) {
          const updated = { ...calendarConnections[index]!, ...update, updatedAt: new Date() };
          calendarConnections[index] = updated;
          return updated;
        }

        return mockClient.calendarConnection.create({ data: create });
      },
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const index = calendarConnections.findIndex((c) => c.id === where.id);
        if (index === -1) throw new Error('Connection not found');
        const updated = { ...calendarConnections[index]!, ...data, updatedAt: new Date() };
        calendarConnections[index] = updated;
        return updated;
      },
    },

    aiThread: {
      create: async ({ data }: { data: any }) => {
        const thread: MockAiThreadRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        aiThreads.push(thread);
        return thread;
      },
      findFirst: async ({ where, include }: { where: any; include?: any }) => {
        const th = aiThreads.find((t) => {
          if (where.id && t.id !== where.id) return false;
          if (where.userId && t.userId !== where.userId) return false;
          return true;
        });
        if (!th) return null;
        if (include?.messages) {
          const msgs = aiMessages.filter((m) => m.threadId === th.id);
          return { ...th, messages: msgs };
        }
        return th;
      },
      findMany: async ({ where }: { where: any }) => {
        const ths = aiThreads.filter((t) => t.userId === where.userId);
        return ths.map((t) => {
          const msgs = aiMessages.filter((m) => m.threadId === t.id);
          return { ...t, messages: msgs.slice(-1) };
        });
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const index = aiThreads.findIndex((t) => t.id === where.id);
        if (index === -1) throw new Error('Thread not found');
        return aiThreads.splice(index, 1)[0]!;
      },
    },

    aiMessage: {
      create: async ({ data }: { data: any }) => {
        const msg: MockAiMessageRecord = {
          id: data.id || crypto.randomUUID(),
          threadId: data.threadId,
          role: data.role,
          content: data.content,
          toolCalls: data.toolCalls ?? null,
          toolResults: data.toolResults ?? null,
          createdAt: new Date(),
        };
        aiMessages.push(msg);
        return msg;
      },
      findMany: async ({ where }: { where: any }) => {
        return aiMessages.filter((m) => m.threadId === where.threadId);
      },
    },

    device: {
      create: async ({ data }: { data: any }) => {
        const dev: MockDeviceRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          token: data.token,
          platform: data.platform,
          isActive: data.isActive ?? true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        devices.push(dev);
        return dev;
      },
      upsert: async ({ where, create, update }: { where: { token: string }; create: any; update: any }) => {
        const existing = devices.find((d) => d.token === where.token);
        if (existing) {
          if (update.userId !== undefined) existing.userId = update.userId;
          if (update.platform !== undefined) existing.platform = update.platform;
          if (update.isActive !== undefined) existing.isActive = update.isActive;
          existing.updatedAt = new Date();
          return existing;
        }
        const dev: MockDeviceRecord = {
          id: create.id || crypto.randomUUID(),
          userId: create.userId,
          token: create.token,
          platform: create.platform,
          isActive: create.isActive ?? true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        devices.push(dev);
        return dev;
      },
      findUnique: async ({ where }: { where: { token?: string; id?: string } }) => {
        return devices.find((d) => (where.token && d.token === where.token) || (where.id && d.id === where.id)) || null;
      },
      findFirst: async ({ where }: { where: any }) => {
        return devices.find((d) => {
          if (where.userId && d.userId !== where.userId) return false;
          if (where.token && d.token !== where.token) return false;
          if (where.isActive !== undefined && d.isActive !== where.isActive) return false;
          return true;
        }) || null;
      },
      findMany: async ({ where }: { where?: any }) => {
        if (!where) return devices;
        return devices.filter((d) => {
          if (where.userId && d.userId !== where.userId) return false;
          if (where.isActive !== undefined && d.isActive !== where.isActive) return false;
          return true;
        });
      },
      update: async ({ where, data }: { where: { token?: string; id?: string }; data: any }) => {
        const dev = devices.find((d) => (where.token && d.token === where.token) || (where.id && d.id === where.id));
        if (!dev) throw new Error('Device not found');
        if (data.isActive !== undefined) dev.isActive = data.isActive;
        dev.updatedAt = new Date();
        return dev;
      },
      delete: async ({ where }: { where: { token?: string; id?: string } }) => {
        const idx = devices.findIndex((d) => (where.token && d.token === where.token) || (where.id && d.id === where.id));
        if (idx === -1) throw new Error('Device not found');
        return devices.splice(idx, 1)[0]!;
      },
      deleteMany: async ({ where }: { where?: any }) => {
        let count = 0;
        for (let i = devices.length - 1; i >= 0; i--) {
          const d = devices[i]!;
          if (!where || (where.userId && d.userId === where.userId) || (where.token && d.token === where.token)) {
            devices.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },

    passwordResetToken: {
      create: async ({ data }: { data: any }) => {
        const tokenRec: MockPasswordResetTokenRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          tokenHash: data.tokenHash,
          expiresAt: new Date(data.expiresAt),
          usedAt: data.usedAt ? new Date(data.usedAt) : null,
          createdAt: new Date(),
        };
        passwordResetTokens.push(tokenRec);
        return tokenRec;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        return passwordResetTokens.find((t) => t.tokenHash === where.tokenHash) || null;
      },
      update: async ({ where, data }: { where: { tokenHash: string }; data: any }) => {
        const tokenRec = passwordResetTokens.find((t) => t.tokenHash === where.tokenHash);
        if (!tokenRec) throw new Error('Password reset token not found');
        if (data.usedAt !== undefined) tokenRec.usedAt = data.usedAt ? new Date(data.usedAt) : null;
        return tokenRec;
      },
      deleteMany: async ({ where }: { where?: any }) => {
        let count = 0;
        for (let i = passwordResetTokens.length - 1; i >= 0; i--) {
          const t = passwordResetTokens[i]!;
          if (!where || (where.userId && t.userId === where.userId)) {
            passwordResetTokens.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },

    focusSession: {
      create: async ({ data, include }: { data: any; include?: any }) => {
        const rec: MockFocusSessionRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          taskId: data.taskId ?? null,
          label: data.label ?? null,
          mode: data.mode || 'POMODORO',
          plannedMinutes: data.plannedMinutes ?? 25,
          actualMinutes: data.actualMinutes ?? 0,
          status: data.status || 'ACTIVE',
          startedAt: data.startedAt ? new Date(data.startedAt) : new Date(),
          endedAt: data.endedAt ? new Date(data.endedAt) : null,
          notes: data.notes ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        focusSessions.push(rec);
        if (include?.task) {
          const t = rec.taskId ? tasks.find((tk) => tk.id === rec.taskId) || null : null;
          return { ...rec, task: t };
        }
        return rec;
      },
      findFirst: async ({ where = {}, include, orderBy }: { where?: any; include?: any; orderBy?: any }) => {
        const list = focusSessions.filter((s) => {
          if (where.id && s.id !== where.id) return false;
          if (where.userId && s.userId !== where.userId) return false;
          if (where.status && s.status !== where.status) return false;
          return true;
        });
        if (orderBy?.startedAt === 'desc') {
          list.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        }
        const found = list[0] || null;
        if (!found) return null;
        if (include?.task) {
          const t = found.taskId ? tasks.find((tk) => tk.id === found.taskId) || null : null;
          return { ...found, task: t };
        }
        return found;
      },
      findMany: async ({
        where = {},
        include,
        orderBy,
        skip = 0,
        take = 100,
      }: {
        where?: any;
        include?: any;
        orderBy?: any;
        skip?: number;
        take?: number;
      }) => {
        const filtered = focusSessions.filter((s) => {
          if (where.userId && s.userId !== where.userId) return false;
          if (where.status) {
            if (typeof where.status === 'string' && s.status !== where.status) return false;
            if (where.status.in && !where.status.in.includes(s.status)) return false;
          }
          if (where.mode && s.mode !== where.mode) return false;
          if (where.startedAt) {
            if (where.startedAt.gte && s.startedAt < new Date(where.startedAt.gte)) return false;
            if (where.startedAt.lte && s.startedAt > new Date(where.startedAt.lte)) return false;
          }
          return true;
        });

        if (orderBy?.startedAt === 'desc') {
          filtered.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
        } else if (orderBy?.startedAt === 'asc') {
          filtered.sort((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
        }

        const sliced = filtered.slice(skip, skip + take);
        if (include?.task) {
          return sliced.map((s) => ({
            ...s,
            task: s.taskId ? tasks.find((tk) => tk.id === s.taskId) || null : null,
          }));
        }
        return sliced;
      },
      count: async ({ where = {} }: { where?: any }) => {
        const list = await mockClient.focusSession.findMany({ where, skip: 0, take: 999999 });
        return list.length;
      },
      update: async ({ where, data, include }: { where: { id: string }; data: any; include?: any }) => {
        const idx = focusSessions.findIndex((s) => s.id === where.id);
        if (idx === -1) throw new Error('FocusSession not found');
        const existing = focusSessions[idx]!;
        const updated: MockFocusSessionRecord = {
          ...existing,
          ...data,
          endedAt: data.endedAt !== undefined ? (data.endedAt ? new Date(data.endedAt) : null) : existing.endedAt,
          updatedAt: new Date(),
        };
        focusSessions[idx] = updated;
        if (include?.task) {
          const t = updated.taskId ? tasks.find((tk) => tk.id === updated.taskId) || null : null;
          return { ...updated, task: t };
        }
        return updated;
      },
      updateMany: async ({ where = {}, data }: { where?: any; data: any }) => {
        let count = 0;
        for (const s of focusSessions) {
          if (where.userId && s.userId !== where.userId) continue;
          if (where.status && s.status !== where.status) continue;
          Object.assign(s, data, { updatedAt: new Date() });
          count++;
        }
        return { count };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = focusSessions.findIndex((s) => s.id === where.id);
        if (idx === -1) throw new Error('FocusSession not found');
        return focusSessions.splice(idx, 1)[0]!;
      },
      deleteMany: async ({ where = {} }: { where?: any }) => {
        let count = 0;
        for (let i = focusSessions.length - 1; i >= 0; i--) {
          const s = focusSessions[i]!;
          if (!where.userId || s.userId === where.userId) {
            focusSessions.splice(i, 1);
            count++;
          }
        }
        return { count };
      },
    },

    habit: {
      create: async ({ data, include }: { data: any; include?: any }) => {
        const rec: MockHabitRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          description: data.description ?? null,
          frequency: data.frequency || 'DAILY',
          targetPerPeriod: data.targetPerPeriod ?? 1,
          color: data.color || '#4f46e5',
          isArchived: data.isArchived ?? false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        habits.push(rec);
        if (include?.logs) {
          return { ...rec, logs: habitLogs.filter((l) => l.habitId === rec.id) };
        }
        return rec;
      },
      findFirst: async ({ where = {}, include }: { where?: any; include?: any }) => {
        const found = habits.find((h) => {
          if (where.id && h.id !== where.id) return false;
          if (where.userId && h.userId !== where.userId) return false;
          return true;
        }) || null;
        if (!found) return null;
        if (include?.logs) {
          return { ...found, logs: habitLogs.filter((l) => l.habitId === found.id) };
        }
        return found;
      },
      findMany: async ({ where = {}, include, orderBy }: { where?: any; include?: any; orderBy?: any }) => {
        const filtered = habits.filter((h) => {
          if (where.userId && h.userId !== where.userId) return false;
          if (where.isArchived !== undefined && h.isArchived !== where.isArchived) return false;
          if (where.frequency && h.frequency !== where.frequency) return false;
          return true;
        });
        if (orderBy?.createdAt === 'asc') {
          filtered.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        } else if (orderBy?.createdAt === 'desc') {
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        }
        if (include?.logs) {
          return filtered.map((h) => ({ ...h, logs: habitLogs.filter((l) => l.habitId === h.id) }));
        }
        return filtered;
      },
      count: async ({ where = {} }: { where?: any }) => {
        const list = await mockClient.habit.findMany({ where });
        return list.length;
      },
      update: async ({ where, data, include }: { where: { id: string }; data: any; include?: any }) => {
        const idx = habits.findIndex((h) => h.id === where.id);
        if (idx === -1) throw new Error('Habit not found');
        const updated = { ...habits[idx]!, ...data, updatedAt: new Date() };
        habits[idx] = updated;
        if (include?.logs) {
          return { ...updated, logs: habitLogs.filter((l) => l.habitId === updated.id) };
        }
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = habits.findIndex((h) => h.id === where.id);
        if (idx === -1) throw new Error('Habit not found');
        const deleted = habits.splice(idx, 1)[0]!;
        for (let i = habitLogs.length - 1; i >= 0; i--) {
          if (habitLogs[i]!.habitId === where.id) habitLogs.splice(i, 1);
        }
        return deleted;
      },
    },

    habitLog: {
      upsert: async ({ where, create, update }: { where: { habitId_completedDate: { habitId: string; completedDate: string } }; create: any; update: any }) => {
        const existing = habitLogs.find(
          (l) =>
            l.habitId === where.habitId_completedDate.habitId &&
            l.completedDate === where.habitId_completedDate.completedDate
        );
        if (existing) {
          if (update.notes !== undefined) existing.notes = update.notes;
          return existing;
        }
        const rec: MockHabitLogRecord = {
          id: create.id || crypto.randomUUID(),
          habitId: create.habitId,
          userId: create.userId,
          completedDate: create.completedDate,
          notes: create.notes ?? null,
          createdAt: new Date(),
        };
        habitLogs.push(rec);
        return rec;
      },
      findMany: async ({ where = {} }: { where?: any }) => {
        return habitLogs.filter((l) => {
          if (where.userId && l.userId !== where.userId) return false;
          if (where.habitId && l.habitId !== where.habitId) return false;
          if (where.completedDate && l.completedDate !== where.completedDate) return false;
          return true;
        });
      },
      deleteMany: async ({ where = {} }: { where?: any }) => {
        let count = 0;
        for (let i = habitLogs.length - 1; i >= 0; i--) {
          const l = habitLogs[i]!;
          if (where.habitId && l.habitId !== where.habitId) continue;
          if (where.userId && l.userId !== where.userId) continue;
          if (where.completedDate && l.completedDate !== where.completedDate) continue;
          habitLogs.splice(i, 1);
          count++;
        }
        return { count };
      },
    },

    note: {
      create: async ({ data }: { data: any }) => {
        const rec: MockNoteRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          content: data.content,
          category: data.category || 'GENERAL',
          tags: Array.isArray(data.tags) ? data.tags : [],
          isPinned: data.isPinned ?? false,
          mood: data.mood ?? null,
          entryDate: data.entryDate ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        notes.push(rec);
        return rec;
      },
      findFirst: async ({ where = {} }: { where?: any }) => {
        return notes.find((n) => {
          if (where.id && n.id !== where.id) return false;
          if (where.userId && n.userId !== where.userId) return false;
          return true;
        }) || null;
      },
      findMany: async ({
        where = {},
        skip = 0,
        take = 30,
      }: {
        where?: any;
        skip?: number;
        take?: number;
      }) => {
        const filtered = notes.filter((n) => {
          if (where.userId && n.userId !== where.userId) return false;
          if (where.category && n.category !== where.category) return false;
          if (where.isPinned !== undefined && n.isPinned !== where.isPinned) return false;
          if (where.tags?.has && !n.tags.includes(where.tags.has)) return false;
          if (where.OR && Array.isArray(where.OR)) {
            const matched = where.OR.some((clause: any) => {
              if (clause.title?.contains) {
                return n.title.toLowerCase().includes(clause.title.contains.toLowerCase());
              }
              if (clause.content?.contains) {
                return n.content.toLowerCase().includes(clause.content.contains.toLowerCase());
              }
              return false;
            });
            if (!matched) return false;
          }
          return true;
        });

        filtered.sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return b.updatedAt.getTime() - a.updatedAt.getTime();
        });

        return filtered.slice(skip, skip + take);
      },
      count: async ({ where = {} }: { where?: any }) => {
        const list = await mockClient.note.findMany({ where, skip: 0, take: 999999 });
        return list.length;
      },
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const idx = notes.findIndex((n) => n.id === where.id);
        if (idx === -1) throw new Error('Note not found');
        const updated = { ...notes[idx]!, ...data, updatedAt: new Date() };
        notes[idx] = updated;
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = notes.findIndex((n) => n.id === where.id);
        if (idx === -1) throw new Error('Note not found');
        return notes.splice(idx, 1)[0]!;
      },
    },

    goal: {
      create: async ({ data, include }: { data: any; include?: any }) => {
        const rec: MockGoalRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId,
          title: data.title,
          description: data.description ?? null,
          category: data.category || 'Personal',
          targetDate: data.targetDate ? new Date(data.targetDate) : null,
          status: data.status || 'ACTIVE',
          color: data.color || '#4f46e5',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        goals.push(rec);

        if (data.milestones?.create && Array.isArray(data.milestones.create)) {
          data.milestones.create.forEach((m: any, idx: number) => {
            goalMilestones.push({
              id: m.id || crypto.randomUUID(),
              goalId: rec.id,
              title: m.title,
              isCompleted: m.isCompleted ?? false,
              completedAt: m.completedAt ? new Date(m.completedAt) : null,
              sortOrder: m.sortOrder ?? idx,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          });
        }

        if (include?.milestones) {
          const ms = goalMilestones
            .filter((m) => m.goalId === rec.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          return { ...rec, milestones: ms };
        }
        return rec;
      },
      findFirst: async ({ where = {}, include }: { where?: any; include?: any }) => {
        const found = goals.find((g) => {
          if (where.id && g.id !== where.id) return false;
          if (where.userId && g.userId !== where.userId) return false;
          return true;
        }) || null;
        if (!found) return null;
        if (include?.milestones) {
          const ms = goalMilestones
            .filter((m) => m.goalId === found.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          return { ...found, milestones: ms };
        }
        return found;
      },
      findMany: async ({ where = {}, include }: { where?: any; include?: any }) => {
        const filtered = goals.filter((g) => {
          if (where.userId && g.userId !== where.userId) return false;
          if (where.status && g.status !== where.status) return false;
          if (where.category && g.category.toLowerCase() !== where.category.toLowerCase()) return false;
          return true;
        });
        filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        if (include?.milestones) {
          return filtered.map((g) => ({
            ...g,
            milestones: goalMilestones
              .filter((m) => m.goalId === g.id)
              .sort((a, b) => a.sortOrder - b.sortOrder),
          }));
        }
        return filtered;
      },
      update: async ({ where, data, include }: { where: { id: string }; data: any; include?: any }) => {
        const idx = goals.findIndex((g) => g.id === where.id);
        if (idx === -1) throw new Error('Goal not found');
        const updated = {
          ...goals[idx]!,
          ...data,
          targetDate: data.targetDate !== undefined ? (data.targetDate ? new Date(data.targetDate) : null) : goals[idx]!.targetDate,
          updatedAt: new Date(),
        };
        goals[idx] = updated;
        if (include?.milestones) {
          const ms = goalMilestones
            .filter((m) => m.goalId === updated.id)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          return { ...updated, milestones: ms };
        }
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = goals.findIndex((g) => g.id === where.id);
        if (idx === -1) throw new Error('Goal not found');
        const removed = goals.splice(idx, 1)[0]!;
        for (let i = goalMilestones.length - 1; i >= 0; i--) {
          if (goalMilestones[i]!.goalId === where.id) goalMilestones.splice(i, 1);
        }
        return removed;
      },
    },

    goalMilestone: {
      create: async ({ data }: { data: any }) => {
        const ms: MockGoalMilestoneRecord = {
          id: data.id || crypto.randomUUID(),
          goalId: data.goalId,
          title: data.title,
          isCompleted: data.isCompleted ?? false,
          completedAt: data.completedAt ? new Date(data.completedAt) : null,
          sortOrder: data.sortOrder ?? 0,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        goalMilestones.push(ms);
        return ms;
      },
      findFirst: async ({ where = {} }: { where?: any }) => {
        return goalMilestones.find((m) => {
          if (where.id && m.id !== where.id) return false;
          if (where.goalId && m.goalId !== where.goalId) return false;
          return true;
        }) || null;
      },
      update: async ({ where, data }: { where: { id: string }; data: any }) => {
        const idx = goalMilestones.findIndex((m) => m.id === where.id);
        if (idx === -1) throw new Error('Milestone not found');
        const updated = {
          ...goalMilestones[idx]!,
          ...data,
          completedAt:
            data.completedAt !== undefined
              ? data.completedAt
                ? new Date(data.completedAt)
                : null
              : goalMilestones[idx]!.completedAt,
          updatedAt: new Date(),
        };
        goalMilestones[idx] = updated;
        return updated;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = goalMilestones.findIndex((m) => m.id === where.id);
        if (idx === -1) throw new Error('Milestone not found');
        return goalMilestones.splice(idx, 1)[0]!;
      },
    },

    auditEvent: {
      create: async ({ data }: { data: any }) => {
        const rec: MockAuditEventRecord = {
          id: data.id || crypto.randomUUID(),
          userId: data.userId ?? null,
          action: data.action,
          entityType: data.entityType ?? null,
          entityId: data.entityId ?? null,
          metadata: data.metadata ?? {},
          ipAddress: data.ipAddress ?? null,
          createdAt: new Date(),
        };
        auditEvents.push(rec);
        return rec;
      },
      findMany: async ({
        where = {},
        orderBy,
        take = 50,
      }: {
        where?: any;
        orderBy?: any;
        take?: number;
      }) => {
        const filtered = auditEvents.filter((ev) => {
          if (where.userId !== undefined && ev.userId !== where.userId) return false;
          if (where.action && ev.action !== where.action) return false;
          return true;
        });
        if (orderBy?.createdAt === 'desc') {
          filtered.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
        } else if (orderBy?.createdAt === 'asc') {
          filtered.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
        }
        return filtered.slice(0, take);
      },
      count: async ({ where = {} }: { where?: any }) => {
        return (await mockClient.auditEvent.findMany({ where, take: 999999 })).length;
      },
    },

    __clearAll: () => {
      users.length = 0;
      events.length = 0;
      tasks.length = 0;
      reminders.length = 0;
      calendarConnections.length = 0;
      aiThreads.length = 0;
      aiMessages.length = 0;
      devices.length = 0;
      passwordResetTokens.length = 0;
      focusSessions.length = 0;
      habits.length = 0;
      habitLogs.length = 0;
      notes.length = 0;
      goals.length = 0;
      goalMilestones.length = 0;
      auditEvents.length = 0;
    },
  };

  return mockClient as unknown as PrismaClient & { __clearAll: () => void };
}

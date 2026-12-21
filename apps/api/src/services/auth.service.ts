import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { getPrismaClient, getEnv } from '../config/index.js';
import { AppError } from '../middleware/index.js';
import { generateToken } from '../utils/index.js';
import {
  HTTP_STATUS,
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_TIMEZONE,
  type UserProfile,
  type UpdateProfileRequest,
  type AccountExportResponse,
  type AuditEventResponse,
} from '@personal-ai-assistant/shared';
import { sendPasswordResetEmail } from '../jobs/email.service.js';

const SALT_ROUNDS = 12;

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

export async function recordAuditEvent(params: {
  userId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  const prisma = getPrismaClient();
  await prisma.auditEvent.create({
    data: {
      userId: params.userId ?? null,
      action: params.action,
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
      metadata: (params.metadata ?? {}) as any,
      ipAddress: params.ipAddress ?? null,
    },
  });
}

export async function listAuditEvents(
  userId: string,
  limit = 30
): Promise<AuditEventResponse[]> {
  const prisma = getPrismaClient();
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const records = await prisma.auditEvent.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: safeLimit,
  });

  return records.map((r) => ({
    id: r.id,
    userId: r.userId,
    action: r.action,
    entityType: r.entityType,
    entityId: r.entityId,
    metadata: ((r.metadata as Record<string, unknown> | null) || {}),
    ipAddress: r.ipAddress,
    createdAt: r.createdAt.toISOString(),
  }));
}

function toUserProfile(user: {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string | null;
  googleId: string | null;
  timezone: string;
  preferredLanguage: string;
  notificationPreferences: unknown;
  accountStatus: string;
  createdAt: Date;
  updatedAt: Date;
}): UserProfile {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    timezone: user.timezone,
    preferredLanguage: user.preferredLanguage,
    notificationPreferences: user.notificationPreferences as UserProfile['notificationPreferences'],
    accountStatus: user.accountStatus as UserProfile['accountStatus'],
    hasPassword: !!user.passwordHash,
    hasGoogleLinked: !!user.googleId,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

export async function registerUser(
  data: {
    email: string;
    password: string;
    displayName: string;
    timezone?: string;
  },
  ipAddress?: string | null
): Promise<{ user: UserProfile; token: string }> {
  const prisma = getPrismaClient();
  const email = normalizeEmail(data.email);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(HTTP_STATUS.CONFLICT, 'EMAIL_EXISTS', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(data.password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      email,
      displayName: data.displayName,
      passwordHash,
      timezone: data.timezone || DEFAULT_TIMEZONE,
      notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
    },
  });

  await recordAuditEvent({
    userId: user.id,
    action: 'AUTH_REGISTER',
    entityType: 'USER',
    entityId: user.id,
    metadata: { timezone: user.timezone },
    ipAddress,
  });

  const profile = toUserProfile(user);
  const token = generateToken(user.id, user.email);

  return { user: profile, token };
}

export async function loginUser(
  data: {
    email: string;
    password: string;
  },
  ipAddress?: string | null
): Promise<{ user: UserProfile; token: string }> {
  const prisma = getPrismaClient();
  const email = normalizeEmail(data.email);

  const user = await prisma.user.findUnique({ where: { email } });

  // Generic error to avoid account enumeration
  const genericError = new AppError(
    HTTP_STATUS.UNAUTHORIZED,
    'INVALID_CREDENTIALS',
    'Invalid email or password'
  );

  if (!user || !user.passwordHash) {
    // Perform a dummy hash comparison to prevent timing attacks
    await bcrypt.compare(data.password, '$2a$12$000000000000000000000000000000000000000000000000000000');
    throw genericError;
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(HTTP_STATUS.FORBIDDEN, 'ACCOUNT_INACTIVE', 'Account is not active');
  }

  const valid = await bcrypt.compare(data.password, user.passwordHash);
  if (!valid) {
    throw genericError;
  }

  await recordAuditEvent({
    userId: user.id,
    action: 'AUTH_LOGIN',
    entityType: 'USER',
    entityId: user.id,
    metadata: { method: 'password' },
    ipAddress,
  });

  const profile = toUserProfile(user);
  const token = generateToken(user.id, user.email);

  return { user: profile, token };
}

export async function authenticateWithGoogle(
  idToken: string,
  ipAddress?: string | null
): Promise<{ user: UserProfile; token: string }> {
  const env = getEnv();
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(HTTP_STATUS.INTERNAL_SERVER_ERROR, 'CONFIG_ERROR', 'Google sign-in is not configured');
  }

  const client = new OAuth2Client(env.GOOGLE_CLIENT_ID);

  let ticket;
  try {
    ticket = await client.verifyIdToken({
      idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
  } catch {
    throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'INVALID_TOKEN', 'Invalid Google ID token');
  }

  const payload = ticket.getPayload();
  if (!payload || !payload.sub || !payload.email) {
    throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'INVALID_TOKEN', 'Invalid Google ID token payload');
  }

  const prisma = getPrismaClient();
  const email = normalizeEmail(payload.email);

  // Find by Google ID first
  let user = await prisma.user.findUnique({ where: { googleId: payload.sub } });

  if (!user) {
    // Check if email exists without Google link
    const existingByEmail = await prisma.user.findUnique({ where: { email } });
    if (existingByEmail) {
      // Do NOT auto-link. Require explicit account linking.
      throw new AppError(
        HTTP_STATUS.CONFLICT,
        'ACCOUNT_EXISTS',
        'An account with this email already exists. Please log in with your password and link your Google account from settings.'
      );
    }

    // Create new user from Google
    user = await prisma.user.create({
      data: {
        email,
        displayName: payload.name || (email.split('@')[0] ?? 'User'),
        googleId: payload.sub,
        timezone: DEFAULT_TIMEZONE,
        notificationPreferences: DEFAULT_NOTIFICATION_PREFERENCES,
      },
    });
  }

  if (user.accountStatus !== 'ACTIVE') {
    throw new AppError(HTTP_STATUS.FORBIDDEN, 'ACCOUNT_INACTIVE', 'Account is not active');
  }

  await recordAuditEvent({
    userId: user.id,
    action: 'AUTH_GOOGLE',
    entityType: 'USER',
    entityId: user.id,
    metadata: { method: 'google' },
    ipAddress,
  });

  const profile = toUserProfile(user);
  const token = generateToken(user.id, user.email);

  return { user: profile, token };
}

export async function getCurrentUser(userId: string): Promise<UserProfile> {
  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    throw new AppError(HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND', 'User not found');
  }

  return toUserProfile(user);
}

/**
 * Initiate password recovery.
 * Generates an expiring single-use cryptographically secure token hash.
 * Always returns a generic message to prevent account enumeration.
 */
export async function forgotPassword(
  emailInput: string,
  ipAddress?: string | null
): Promise<{ success: boolean; message: string }> {
  const prisma = getPrismaClient();
  const email = normalizeEmail(emailInput);

  const user = await prisma.user.findUnique({ where: { email } });

  if (user) {
    // Generate secure single-use 32-byte hex token
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + 3600000); // 1 hour

    // Invalidate previous tokens
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });

    // Store hash
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    // Send email with plaintext token
    await sendPasswordResetEmail({
      to: user.email,
      token,
      displayName: user.displayName,
    });

    await recordAuditEvent({
      userId: user.id,
      action: 'AUTH_PASSWORD_RESET_REQUESTED',
      entityType: 'USER',
      entityId: user.id,
      ipAddress,
    });
  }

  return {
    success: true,
    message: 'If an account with that email exists, password reset instructions have been sent.',
  };
}

/**
 * Reset password using single-use token.
 */
export async function resetPassword(
  token: string,
  newPassword: string,
  ipAddress?: string | null
): Promise<{ success: boolean; message: string }> {
  const prisma = getPrismaClient();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const resetRecord = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
  });

  if (!resetRecord || resetRecord.usedAt || resetRecord.expiresAt < new Date()) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      'INVALID_RESET_TOKEN',
      'The password reset link is invalid or has expired. Please request a new one.'
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);

  await prisma.user.update({
    where: { id: resetRecord.userId },
    data: { passwordHash },
  });

  await prisma.passwordResetToken.update({
    where: { tokenHash },
    data: { usedAt: new Date() },
  });

  await recordAuditEvent({
    userId: resetRecord.userId,
    action: 'AUTH_PASSWORD_RESET_COMPLETED',
    entityType: 'USER',
    entityId: resetRecord.userId,
    ipAddress,
  });

  return {
    success: true,
    message: 'Your password has been successfully reset. You may now log in.',
  };
}

/**
 * Update authenticated user's profile details.
 */
export async function updateUserProfile(
  userId: string,
  data: UpdateProfileRequest,
  ipAddress?: string | null
): Promise<UserProfile> {
  const prisma = getPrismaClient();

  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      displayName: data.displayName,
      timezone: data.timezone,
      preferredLanguage: data.preferredLanguage,
    },
  });

  await recordAuditEvent({
    userId: user.id,
    action: 'PROFILE_UPDATED',
    entityType: 'USER',
    entityId: user.id,
    metadata: {
      updatedFields: Object.keys(data).filter((k) => (data as Record<string, unknown>)[k] !== undefined),
    },
    ipAddress,
  });

  return toUserProfile(user);
}

/**
 * Export all data associated with user account (GDPR & data portability compliance).
 */
export async function exportUserData(
  userId: string,
  ipAddress?: string | null
): Promise<AccountExportResponse> {
  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND', 'User not found');

  const events = await prisma.event.findMany({ where: { userId } });
  const tasks = await prisma.task.findMany({ where: { userId } });
  const reminders = await prisma.reminder.findMany({ where: { userId } });
  const focusSessions = await prisma.focusSession.findMany({ where: { userId } });
  const habits = await prisma.habit.findMany({ where: { userId }, include: { logs: true } });
  const notes = await prisma.note.findMany({ where: { userId } });
  const goals = await prisma.goal.findMany({ where: { userId }, include: { milestones: true } });

  await recordAuditEvent({
    userId,
    action: 'ACCOUNT_DATA_EXPORTED',
    entityType: 'USER',
    entityId: userId,
    metadata: {
      eventsCount: events.length,
      tasksCount: tasks.length,
      remindersCount: reminders.length,
      focusSessionsCount: focusSessions.length,
      habitsCount: habits.length,
      notesCount: notes.length,
      goalsCount: goals.length,
    },
    ipAddress,
  });

  return {
    user: toUserProfile(user),
    events: events.map((e) => ({
      id: e.id,
      userId: e.userId,
      title: e.title,
      description: e.description,
      location: e.location,
      startTime: e.startTime.toISOString(),
      endTime: e.endTime.toISOString(),
      timezone: e.timezone,
      isAllDay: e.isAllDay,
      source: e.source as any,
      status: e.status as any,
      googleEventId: e.googleEventId,
      calendarId: e.calendarId,
      syncStatus: e.syncStatus as any,
      lastSyncedAt: e.lastSyncedAt?.toISOString() || null,
      recurrenceFrequency: (e as any).recurrenceFrequency || 'NONE',
      recurrenceInterval: (e as any).recurrenceInterval ?? 1,
      recurrenceEndDate: (e as any).recurrenceEndDate?.toISOString() || null,
      recurrenceSeriesId: (e as any).recurrenceSeriesId ?? null,
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    })),
    tasks: tasks.map((t) => ({
      id: t.id,
      userId: t.userId,
      title: t.title,
      description: t.description,
      priority: t.priority as any,
      status: t.status as any,
      dueDate: t.dueDate?.toISOString() || null,
      scheduledStart: t.scheduledStart?.toISOString() || null,
      scheduledEnd: t.scheduledEnd?.toISOString() || null,
      timezone: t.timezone,
      eventId: t.eventId,
      completedAt: t.completedAt?.toISOString() || null,
      recurrenceFrequency: (t as any).recurrenceFrequency || 'NONE',
      recurrenceInterval: (t as any).recurrenceInterval ?? 1,
      recurrenceEndDate: (t as any).recurrenceEndDate?.toISOString() || null,
      recurrenceSeriesId: (t as any).recurrenceSeriesId ?? null,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    })),
    reminders: reminders.map((r) => ({
      id: r.id,
      userId: r.userId,
      eventId: r.eventId,
      taskId: r.taskId,
      type: r.type as any,
      scheduledAt: r.scheduledAt.toISOString(),
      timezone: r.timezone,
      deliveryStatus: r.deliveryStatus as any,
      deliveredAt: r.deliveredAt?.toISOString() || null,
      failureReason: r.failureReason,
      attempts: r.attempts,
      createdAt: r.createdAt.toISOString(),
    })),
    focusSessions: focusSessions.map((fs) => ({
      id: fs.id,
      userId: fs.userId,
      taskId: fs.taskId,
      label: fs.label,
      mode: fs.mode as any,
      plannedMinutes: fs.plannedMinutes,
      actualMinutes: fs.actualMinutes,
      status: fs.status as any,
      startedAt: fs.startedAt.toISOString(),
      endedAt: fs.endedAt?.toISOString() || null,
      notes: fs.notes,
      createdAt: fs.createdAt.toISOString(),
      updatedAt: fs.updatedAt.toISOString(),
    })),
    habits: habits.map((h) => ({
      id: h.id,
      userId: h.userId,
      title: h.title,
      description: h.description,
      frequency: h.frequency as any,
      targetPerPeriod: h.targetPerPeriod,
      color: h.color,
      isArchived: h.isArchived,
      currentStreak: 0,
      longestStreak: 0,
      completedToday: false,
      periodCompletions: 0,
      totalCompletions: h.logs?.length || 0,
      recentDates: (h.logs || []).map((l) => l.completedDate).sort().reverse(),
      createdAt: h.createdAt.toISOString(),
      updatedAt: h.updatedAt.toISOString(),
    })),
    notes: notes.map((n) => ({
      id: n.id,
      userId: n.userId,
      title: n.title,
      content: n.content,
      category: n.category as any,
      tags: n.tags || [],
      isPinned: n.isPinned,
      mood: n.mood,
      entryDate: n.entryDate,
      createdAt: n.createdAt.toISOString(),
      updatedAt: n.updatedAt.toISOString(),
    })),
    goals: goals.map((g) => ({
      id: g.id,
      userId: g.userId,
      title: g.title,
      description: g.description,
      category: g.category,
      targetDate: g.targetDate?.toISOString() || null,
      status: g.status as any,
      color: g.color,
      progressPercent: 0,
      completedMilestones: 0,
      totalMilestones: g.milestones?.length || 0,
      milestones: (g.milestones || []).map((m) => ({
        id: m.id,
        goalId: m.goalId,
        title: m.title,
        isCompleted: m.isCompleted,
        completedAt: m.completedAt?.toISOString() || null,
        sortOrder: m.sortOrder,
        createdAt: m.createdAt.toISOString(),
        updatedAt: m.updatedAt.toISOString(),
      })),
      createdAt: g.createdAt.toISOString(),
      updatedAt: g.updatedAt.toISOString(),
    })),
    preferences: (user.notificationPreferences as any) || DEFAULT_NOTIFICATION_PREFERENCES,
    exportedAt: new Date().toISOString(),
  };
}

/**
 * Permanently delete user account and all cascaded data.
 */
export async function deleteUserAccount(
  userId: string,
  confirmEmail: string,
  password?: string
): Promise<{ success: boolean; message: string }> {
  const prisma = getPrismaClient();

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError(HTTP_STATUS.NOT_FOUND, 'USER_NOT_FOUND', 'User not found');

  if (normalizeEmail(confirmEmail) !== user.email) {
    throw new AppError(
      HTTP_STATUS.BAD_REQUEST,
      'EMAIL_MISMATCH',
      'The confirmation email does not match your registered email address.'
    );
  }

  // If user has a password set, require password verification
  if (user.passwordHash) {
    if (!password) {
      throw new AppError(HTTP_STATUS.BAD_REQUEST, 'PASSWORD_REQUIRED', 'Password is required to confirm account deletion.');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError(HTTP_STATUS.UNAUTHORIZED, 'INVALID_PASSWORD', 'Invalid password.');
    }
  }

  // Delete user (Prisma cascade onDelete removes all related records)
  await prisma.user.delete({ where: { id: userId } });

  return {
    success: true,
    message: 'Your account and all associated data have been permanently deleted.',
  };
}

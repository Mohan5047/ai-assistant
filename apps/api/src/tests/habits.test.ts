import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaClient } from '../config/index.js';
import { createMockPrismaClient } from './mock-db.js';
import { computeHabitMetrics } from '../services/habit.service.js';
import { HabitFrequency } from '@personal-ai-assistant/shared';

describe('Habit Tracker & Streaks API', () => {
  let app: ReturnType<typeof createApp>;
  let mockDb: ReturnType<typeof createMockPrismaClient>;
  let authToken: string;
  let otherToken: string;

  beforeEach(async () => {
    mockDb = createMockPrismaClient();
    setPrismaClient(mockDb);
    app = createApp();

    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'habit-user@example.com',
        password: 'Password123!',
        displayName: 'Habit Tracker User',
        timezone: 'UTC',
      });
    authToken = regRes.body.data.token;

    const otherRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'habit-other@example.com',
        password: 'Password123!',
        displayName: 'Other User',
        timezone: 'UTC',
      });
    otherToken = otherRes.body.data.token;
  });

  it('creates, updates, lists, checks in, and undoes check-ins idempotently', async () => {
    const createRes = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Morning Meditation',
        description: '10 minutes of mindfulness',
        frequency: 'DAILY',
        color: '#10b981',
      });

    expect(createRes.status).toBe(201);
    const habitId = createRes.body.data.id;
    expect(createRes.body.data.completedToday).toBe(false);
    expect(createRes.body.data.currentStreak).toBe(0);

    // Check in today
    const checkRes = await request(app)
      .post(`/api/habits/${habitId}/check-in`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ notes: 'Felt great' });

    expect(checkRes.status).toBe(200);
    expect(checkRes.body.data.completedToday).toBe(true);
    expect(checkRes.body.data.currentStreak).toBe(1);
    expect(checkRes.body.data.totalCompletions).toBe(1);

    // Duplicate check-in on same date remains idempotent
    const dupRes = await request(app)
      .post(`/api/habits/${habitId}/check-in`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({});
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.totalCompletions).toBe(1);

    // Dashboard summary reflects completed habit
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${authToken}`);
    expect(dashRes.body.data.counts.habitsCompletedToday).toBe(1);
    expect(dashRes.body.data.counts.habitsTotalActive).toBe(1);

    // Undo check-in
    const undoRes = await request(app)
      .delete(`/api/habits/${habitId}/check-in`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(undoRes.status).toBe(200);
    expect(undoRes.body.data.completedToday).toBe(false);
    expect(undoRes.body.data.totalCompletions).toBe(0);

    // Update habit
    const patchRes = await request(app)
      .patch(`/api/habits/${habitId}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Mindful Breathing' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.title).toBe('Mindful Breathing');
  });

  it('enforces user isolation on habits and check-ins', async () => {
    const createRes = await request(app)
      .post('/api/habits')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Private Reading Habit' });

    const habitId = createRes.body.data.id;

    const getOther = await request(app)
      .get(`/api/habits/${habitId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(getOther.status).toBe(404);

    const checkOther = await request(app)
      .post(`/api/habits/${habitId}/check-in`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({});
    expect(checkOther.status).toBe(404);
  });

  it('supports AI assistant creating and listing habits', async () => {
    const chatCreate = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Create a daily habit to Drink 2L Water' });

    expect(chatCreate.status).toBe(200);
    expect(chatCreate.body.data.actionsExecuted[0].tool).toBe('create_habit');
    expect(chatCreate.body.data.actionsExecuted[0].success).toBe(true);

    const chatList = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Show my habits' });

    expect(chatList.status).toBe(200);
    expect(chatList.body.data.actionsExecuted[0].tool).toBe('list_habits');
    expect(chatList.body.data.actionsExecuted[0].data[0].title).toBe('Drink 2L Water');
  });

  it('computes daily and weekly streaks accurately', () => {
    const now = new Date('2026-12-11T12:00:00Z');
    const daily = computeHabitMetrics(
      ['2026-12-11', '2026-12-10', '2026-12-09', '2026-12-05', '2026-12-04'],
      HabitFrequency.DAILY,
      1,
      now,
      'UTC'
    );
    expect(daily.completedToday).toBe(true);
    expect(daily.currentStreak).toBe(3);
    expect(daily.longestStreak).toBe(3);

    // Weekly habit (target 2x/week): Dec 7-13 (this week) has 2, Nov 30-Dec 6 (last week) has 2
    const weekly = computeHabitMetrics(
      ['2026-12-08', '2026-12-11', '2026-12-01', '2026-12-04'],
      HabitFrequency.WEEKLY,
      2,
      now,
      'UTC'
    );
    expect(weekly.currentStreak).toBe(2);
    expect(weekly.longestStreak).toBe(2);
    expect(weekly.periodCompletions).toBe(2);
  });
});

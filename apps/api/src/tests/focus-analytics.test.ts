import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaClient } from '../config/index.js';
import { createMockPrismaClient } from './mock-db.js';
import { calculateFocusStreak } from '../services/focus.service.js';

describe('Focus Timer & Productivity Analytics API', () => {
  let app: ReturnType<typeof createApp>;
  let mockDb: ReturnType<typeof createMockPrismaClient>;
  let authToken: string;
  let otherToken: string;
  let userId: string;

  beforeEach(async () => {
    mockDb = createMockPrismaClient();
    setPrismaClient(mockDb);
    app = createApp();

    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'focus-test@example.com',
        password: 'Password123!',
        displayName: 'Focus Tester',
        timezone: 'UTC',
      });

    authToken = regRes.body.data.token;
    userId = regRes.body.data.user.id;

    const otherRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'other-focus@example.com',
        password: 'Password123!',
        displayName: 'Other User',
        timezone: 'UTC',
      });
    otherToken = otherRes.body.data.token;
  });

  it('starts a Pomodoro focus session linked to a user task and fetches it via /active', async () => {
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Write Focus API Tests',
        priority: 'HIGH',
      });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id;

    const startRes = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        mode: 'POMODORO',
        plannedMinutes: 25,
        taskId,
      });

    expect(startRes.status).toBe(201);
    expect(startRes.body.success).toBe(true);
    expect(startRes.body.data.status).toBe('ACTIVE');
    expect(startRes.body.data.taskId).toBe(taskId);
    expect(startRes.body.data.taskTitle).toBe('Write Focus API Tests');
    expect(startRes.body.data.label).toBe('Write Focus API Tests');

    const activeRes = await request(app)
      .get('/api/focus/active')
      .set('Authorization', `Bearer ${authToken}`);

    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.id).toBe(startRes.body.data.id);
  });

  it('prevents linking a focus session to another user task', async () => {
    const otherTask = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Secret Other Task' });

    const res = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        mode: 'DEEP_WORK',
        plannedMinutes: 50,
        taskId: otherTask.body.data.id,
      });

    expect(res.status).toBe(404);
  });

  it('auto-interrupts previous active session when starting a new session', async () => {
    const first = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ mode: 'POMODORO', plannedMinutes: 25, label: 'First Block' });

    const second = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ mode: 'DEEP_WORK', plannedMinutes: 50, label: 'Second Block' });

    expect(second.status).toBe(201);

    const listRes = await request(app)
      .get('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(2);
    const prev = listRes.body.data.find((s: any) => s.id === first.body.data.id);
    expect(prev.status).toBe('INTERRUPTED');
  });

  it('completes a focus session and computes productivity analytics accurately', async () => {
    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Build Analytics Charts', priority: 'URGENT' });
    const taskId = taskRes.body.data.id;

    // Complete task today
    await request(app)
      .post(`/api/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${authToken}`);

    // Create & complete a 25-min Pomodoro session
    const s1 = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ mode: 'POMODORO', plannedMinutes: 25, taskId });

    const comp1 = await request(app)
      .post(`/api/focus/sessions/${s1.body.data.id}/complete`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'COMPLETED', actualMinutes: 25, notes: 'Solid deep flow!' });

    expect(comp1.status).toBe(200);
    expect(comp1.body.data.status).toBe('COMPLETED');
    expect(comp1.body.data.actualMinutes).toBe(25);
    expect(comp1.body.data.notes).toBe('Solid deep flow!');

    // Create & interrupt a 50-min session after 10 minutes
    const s2 = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ mode: 'DEEP_WORK', plannedMinutes: 50, label: 'Architecture Review' });

    await request(app)
      .post(`/api/focus/sessions/${s2.body.data.id}/complete`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ status: 'INTERRUPTED', actualMinutes: 10 });

    const analyticsRes = await request(app)
      .get('/api/focus/analytics?days=7')
      .set('Authorization', `Bearer ${authToken}`);

    expect(analyticsRes.status).toBe(200);
    const stats = analyticsRes.body.data;
    expect(stats.rangeDays).toBe(7);
    expect(stats.totalFocusMinutes).toBe(35);
    expect(stats.todayFocusMinutes).toBe(35);
    expect(stats.totalCompletedSessions).toBe(1);
    expect(stats.totalInterruptedSessions).toBe(1);
    expect(stats.completionRate).toBe(50);
    expect(stats.currentStreakDays).toBe(1);
    expect(stats.tasksCompletedInRange).toBe(1);
    expect(stats.dailyBreakdown).toHaveLength(7);
    expect(stats.topFocusedTasks[0].title).toBe('Build Analytics Charts');
    expect(stats.topFocusedTasks[0].minutes).toBe(25);

    // Dashboard summary also includes today's focus metrics
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${authToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.counts.focusMinutesToday).toBe(35);
    expect(dashRes.body.data.counts.focusStreakDays).toBe(1);
  });

  it('deletes a focus session owned by the user', async () => {
    const startRes = await request(app)
      .post('/api/focus/sessions')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ mode: 'SHORT_BREAK', plannedMinutes: 5 });

    const delRes = await request(app)
      .delete(`/api/focus/sessions/${startRes.body.data.id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.status).toBe(204);

    const activeRes = await request(app)
      .get('/api/focus/active')
      .set('Authorization', `Bearer ${authToken}`);
    expect(activeRes.body.data).toBeNull();
  });

  it('allows AI assistant to start focus session and query productivity analytics', async () => {
    const startChat = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Start a 25 min pomodoro focus session on Coding Sprint' });

    expect(startChat.status).toBe(200);
    expect(startChat.body.data.actionsExecuted[0].tool).toBe('start_focus_session');
    expect(startChat.body.data.actionsExecuted[0].success).toBe(true);

    const activeRes = await request(app)
      .get('/api/focus/active')
      .set('Authorization', `Bearer ${authToken}`);
    expect(activeRes.body.data.label).toBe('Coding Sprint');

    const analyticsChat = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Show my focus analytics' });

    expect(analyticsChat.status).toBe(200);
    expect(analyticsChat.body.data.actionsExecuted[0].tool).toBe('get_productivity_analytics');
    expect(analyticsChat.body.data.actionsExecuted[0].success).toBe(true);
  });

  it('computes consecutive day streaks accurately', () => {
    const now = new Date('2026-12-05T10:00:00Z');
    const days = new Set(['2026-12-05', '2026-12-04', '2026-12-03', '2026-12-01']);
    expect(calculateFocusStreak(days, now, 'UTC')).toBe(3);

    const yesterdayOnly = new Set(['2026-12-04', '2026-12-03']);
    expect(calculateFocusStreak(yesterdayOnly, now, 'UTC')).toBe(2);

    const broken = new Set(['2026-12-02']);
    expect(calculateFocusStreak(broken, now, 'UTC')).toBe(0);
  });
});

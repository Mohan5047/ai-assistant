import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaClient } from '../config/index.js';
import { createMockPrismaClient } from './mock-db.js';
import { addRecurrenceStep, generateEventOccurrenceStarts } from '../services/recurrence.util.js';
import { RecurrenceFrequency } from '@personal-ai-assistant/shared';

describe('Recurring Events & Tasks API', () => {
  let app: ReturnType<typeof createApp>;
  let mockDb: ReturnType<typeof createMockPrismaClient>;
  let authToken: string;

  beforeEach(async () => {
    mockDb = createMockPrismaClient();
    setPrismaClient(mockDb);
    app = createApp();

    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'recur-user@example.com',
        password: 'Password123!',
        displayName: 'Recurrence Tester',
        timezone: 'UTC',
      });
    authToken = regRes.body.data.token;
  });

  it('creates a weekly recurring event series and deletes the full series when scope=series', async () => {
    const start = new Date('2026-12-14T09:00:00Z');
    const end = new Date('2026-12-14T10:00:00Z');

    const createRes = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Weekly Team Standup',
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        timezone: 'UTC',
        recurrenceFrequency: 'WEEKLY',
        recurrenceInterval: 1,
        recurrenceCount: 4,
      });

    expect(createRes.status).toBe(201);
    const primaryId = createRes.body.data.id;
    const seriesId = createRes.body.data.recurrenceSeriesId;
    expect(seriesId).toBeTruthy();

    const listRes = await request(app)
      .get('/api/events?limit=20')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.body.data).toHaveLength(4);
    expect(listRes.body.data.every((e: any) => e.recurrenceSeriesId === seriesId)).toBe(true);

    // Deleting with ?scope=series deletes all 4 occurrences
    const delSeries = await request(app)
      .delete(`/api/events/${primaryId}?scope=series`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delSeries.status).toBe(204);

    const afterList = await request(app)
      .get('/api/events?limit=20')
      .set('Authorization', `Bearer ${authToken}`);
    expect(afterList.body.data).toHaveLength(0);
  });

  it('automatically schedules the next occurrence when completing a recurring task', async () => {
    const firstDue = new Date('2026-12-15T17:00:00Z');

    const taskRes = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Submit Weekly Metrics',
        priority: 'HIGH',
        dueDate: firstDue.toISOString(),
        recurrenceFrequency: 'WEEKLY',
        recurrenceInterval: 1,
      });

    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.id;
    const seriesId = taskRes.body.data.recurrenceSeriesId;
    expect(seriesId).toBeTruthy();

    const completeRes = await request(app)
      .post(`/api/tasks/${taskId}/complete`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('DONE');

    const tasksRes = await request(app)
      .get('/api/tasks?limit=20')
      .set('Authorization', `Bearer ${authToken}`);
    expect(tasksRes.body.data).toHaveLength(2);

    const nextTask = tasksRes.body.data.find((t: any) => t.id !== taskId);
    expect(nextTask.status).toBe('TODO');
    expect(nextTask.recurrenceSeriesId).toBe(seriesId);
    expect(nextTask.dueDate).toBe('2026-12-22T17:00:00.000Z');
  });

  it('allows AI assistant to schedule recurring events', async () => {
    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Schedule a weekly Design Review for 3 times' });

    expect(chatRes.status).toBe(200);
    expect(chatRes.body.data.actionsExecuted[0].tool).toBe('create_event');
    expect(chatRes.body.data.actionsExecuted[0].success).toBe(true);

    const listRes = await request(app)
      .get('/api/events?limit=20')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.body.data).toHaveLength(3);
  });

  it('clamps month-end dates accurately when stepping monthly recurrence', () => {
    const jan31 = new Date('2026-01-31T09:00:00Z');
    const feb28 = addRecurrenceStep(jan31, RecurrenceFrequency.MONTHLY, 1);
    expect(feb28.toISOString().slice(0, 10)).toBe('2026-02-28');

    const starts = generateEventOccurrenceStarts(
      jan31,
      RecurrenceFrequency.MONTHLY,
      1,
      3
    );
    expect(starts.map((d) => d.toISOString().slice(0, 10))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
    ]);
  });
});

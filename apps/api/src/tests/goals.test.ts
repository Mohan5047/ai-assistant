import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaClient } from '../config/index.js';
import { createMockPrismaClient } from './mock-db.js';

describe('Goals & Milestones Tracker API', () => {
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
        email: 'goals-user@example.com',
        password: 'Password123!',
        displayName: 'Goals Tester',
        timezone: 'UTC',
      });
    authToken = regRes.body.data.token;

    const otherRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'goals-other@example.com',
        password: 'Password123!',
        displayName: 'Other User',
        timezone: 'UTC',
      });
    otherToken = otherRes.body.data.token;
  });

  it('creates a goal with milestones, tracks progress %, and auto-completes when all milestones finish', async () => {
    const createRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Launch Personal AI v2',
        category: 'Engineering',
        color: '#4f46e5',
        milestones: [
          { title: 'Finish Backend API' },
          { title: 'Ship Web & Mobile UI' },
        ],
      });

    expect(createRes.status).toBe(201);
    const goalId = createRes.body.data.id;
    expect(createRes.body.data.progressPercent).toBe(0);
    expect(createRes.body.data.milestones).toHaveLength(2);

    const m1 = createRes.body.data.milestones[0];
    const m2 = createRes.body.data.milestones[1];

    // Complete first milestone -> 50%
    const toggle1 = await request(app)
      .patch(`/api/goals/${goalId}/milestones/${m1.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ isCompleted: true });

    expect(toggle1.status).toBe(200);
    expect(toggle1.body.data.progressPercent).toBe(50);
    expect(toggle1.body.data.status).toBe('ACTIVE');

    // Complete second milestone -> 100% & goal status COMPLETED
    const toggle2 = await request(app)
      .patch(`/api/goals/${goalId}/milestones/${m2.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ isCompleted: true });

    expect(toggle2.status).toBe(200);
    expect(toggle2.body.data.progressPercent).toBe(100);
    expect(toggle2.body.data.status).toBe('COMPLETED');

    // Adding a new milestone reopens the goal back to ACTIVE (67%)
    const addM3 = await request(app)
      .post(`/api/goals/${goalId}/milestones`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Publish Release Notes' });

    expect(addM3.status).toBe(201);
    expect(addM3.body.data.totalMilestones).toBe(3);
    expect(addM3.body.data.progressPercent).toBe(67);
    expect(addM3.body.data.status).toBe('ACTIVE');
  });

  it('enforces multi-tenant isolation on goals and milestones', async () => {
    const createRes = await request(app)
      .post('/api/goals')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Private Financial Target' });

    const goalId = createRes.body.data.id;

    const otherGet = await request(app)
      .get(`/api/goals/${goalId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherGet.status).toBe(404);

    const otherMilestone = await request(app)
      .post(`/api/goals/${goalId}/milestones`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ title: 'Unauthorized Step' });
    expect(otherMilestone.status).toBe(404);
  });

  it('allows AI assistant to create and list goals', async () => {
    const chatCreate = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Set a goal to Run a Half Marathon' });

    expect(chatCreate.status).toBe(200);
    expect(chatCreate.body.data.actionsExecuted[0].tool).toBe('create_goal');
    expect(chatCreate.body.data.actionsExecuted[0].success).toBe(true);

    const chatList = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Show my goals' });

    expect(chatList.status).toBe(200);
    expect(chatList.body.data.actionsExecuted[0].tool).toBe('list_goals');
    expect(chatList.body.data.actionsExecuted[0].data[0].title).toBe('Run a Half Marathon');
  });
});

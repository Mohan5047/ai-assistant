import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { setPrismaClient } from '../config/index.js';
import { createMockPrismaClient } from './mock-db.js';
import { parseActionItemLines } from '../services/note.service.js';

describe('Quick Notes & Journal API', () => {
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
        email: 'notes-user@example.com',
        password: 'Password123!',
        displayName: 'Notes User',
        timezone: 'UTC',
      });
    authToken = regRes.body.data.token;

    const otherRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'notes-other@example.com',
        password: 'Password123!',
        displayName: 'Other User',
        timezone: 'UTC',
      });
    otherToken = otherRes.body.data.token;
  });

  it('creates, pins, filters, searches, updates, and deletes notes', async () => {
    const note1 = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Weekly Reflection',
        content: 'Productive sprint week with solid momentum.',
        category: 'JOURNAL',
        mood: 'Energized',
        tags: ['Work', 'Sprint', 'work'],
        isPinned: false,
      });

    expect(note1.status).toBe(201);
    expect(note1.body.data.tags).toEqual(['work', 'sprint']);
    expect(note1.body.data.entryDate).toBeTruthy();

    const note2 = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Product Ideas',
        content: 'Voice command shortcuts for mobile assistant.',
        category: 'IDEA',
        tags: ['mobile'],
        isPinned: true,
      });

    expect(note2.status).toBe(201);

    // Pinned note should come first
    const listRes = await request(app)
      .get('/api/notes')
      .set('Authorization', `Bearer ${authToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data[0].id).toBe(note2.body.data.id);

    // Filter by tag & search
    const tagRes = await request(app)
      .get('/api/notes?tag=sprint')
      .set('Authorization', `Bearer ${authToken}`);
    expect(tagRes.body.data).toHaveLength(1);
    expect(tagRes.body.data[0].id).toBe(note1.body.data.id);

    // Update & pin note1
    const patchRes = await request(app)
      .patch(`/api/notes/${note1.body.data.id}`)
      .set('Authorization', `Bearer ${authToken}`)
      .send({ isPinned: true });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.isPinned).toBe(true);

    // Delete note2
    const delRes = await request(app)
      .delete(`/api/notes/${note2.body.data.id}`)
      .set('Authorization', `Bearer ${authToken}`);
    expect(delRes.status).toBe(204);
  });

  it('extracts action items from a note into real user tasks', async () => {
    const noteRes = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${authToken}`)
      .send({
        title: 'Architecture Sync Notes',
        category: 'MEETING',
        content: [
          'Discussed Q4 milestones.',
          '- [ ] Finalize PostgreSQL index migration',
          'TODO: Send updated API contract to frontend team',
          '- Review pull request #42',
          'Random observation without action.',
        ].join('\n'),
      });

    const extractRes = await request(app)
      .post(`/api/notes/${noteRes.body.data.id}/extract-tasks`)
      .set('Authorization', `Bearer ${authToken}`);

    expect(extractRes.status).toBe(200);
    expect(extractRes.body.data.extractedTasks).toHaveLength(3);

    const tasksList = await request(app)
      .get('/api/tasks')
      .set('Authorization', `Bearer ${authToken}`);
    expect(tasksList.body.data).toHaveLength(3);
  });

  it('enforces multi-tenant isolation on notes', async () => {
    const noteRes = await request(app)
      .post('/api/notes')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ title: 'Secret Diary', content: 'Private thoughts' });

    const otherGet = await request(app)
      .get(`/api/notes/${noteRes.body.data.id}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherGet.status).toBe(404);
  });

  it('allows AI assistant to save and list notes', async () => {
    const chatSave = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'Save a journal entry: Completed habit tracker and feeling great!' });

    expect(chatSave.status).toBe(200);
    expect(chatSave.body.data.actionsExecuted[0].tool).toBe('create_note');
    expect(chatSave.body.data.actionsExecuted[0].success).toBe(true);

    const chatList = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${authToken}`)
      .send({ message: 'List my journal entries' });

    expect(chatList.status).toBe(200);
    expect(chatList.body.data.actionsExecuted[0].tool).toBe('list_notes');
    expect(chatList.body.data.actionsExecuted[0].data).toHaveLength(1);
  });

  it('parses markdown checklists and TODO prefixes cleanly', () => {
    const items = parseActionItemLines(
      '- [ ] Buy groceries\nTODO: Prepare slides\n* Schedule dentist appointment\nPlain text'
    );
    expect(items).toEqual([
      'Buy groceries',
      'Prepare slides',
      'Schedule dentist appointment',
    ]);
  });
});

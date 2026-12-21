import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TaskPriority } from '@personal-ai-assistant/shared';
import { apiClient, ApiError } from '../lib/api-client';

describe('Web ApiClient', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('includes credentials, serializes query params, and unwraps response data', async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            success: true,
            data: [{ id: 'ev-1', title: 'Standup' }],
            pagination: {
              page: 2,
              limit: 10,
              total: 1,
              totalPages: 1,
              hasNext: false,
              hasPrev: true,
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    globalThis.fetch = mockFetch;

    const res = await apiClient.events.list({
      page: 2,
      limit: 10,
      search: 'Standup',
      status: undefined,
    });

    expect(res.pagination.total).toBe(1);
    expect(res.data[0]!.title).toBe('Standup');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = mockFetch.mock.calls[0]!;
    expect(calledUrl).toContain('/events?page=2&limit=10&search=Standup');
    expect(calledUrl).not.toContain('status=');
    expect((calledInit as RequestInit).credentials).toBe('include');
    expect((calledInit as RequestInit).method).toBeUndefined();
  });

  it('returns undefined cleanly on 204 No Content', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));

    const result = await apiClient.notifications.deleteReminder('rem-123');
    expect(result).toBeUndefined();
  });

  it('throws typed ApiError on non-OK HTTP responses', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          error: {
            message: 'Validation failed',
            details: { field: 'title' },
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    await expect(
      apiClient.tasks.create({ title: '', priority: TaskPriority.MEDIUM })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 400,
      message: 'Validation failed',
      details: { field: 'title' },
    });

    expect(new ApiError(401, 'Unauthorized')).toBeInstanceOf(Error);
  });

  it('calls notification snooze and security audit log endpoints with expected payloads', async () => {
    const mockFetch = vi.fn().mockImplementation(
      async () =>
        new Response(JSON.stringify({ success: true, data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
    );
    globalThis.fetch = mockFetch;

    await apiClient.auth.getAuditLogs(15);
    expect(mockFetch.mock.calls[0]![0]).toContain('/auth/audit-logs?limit=15');

    await apiClient.notifications.snoozeReminder('rem-9', { minutes: 30 });
    expect(mockFetch.mock.calls[1]![0]).toContain('/notifications/reminders/rem-9/snooze');
    expect((mockFetch.mock.calls[1]![1] as RequestInit).method).toBe('POST');
    expect((mockFetch.mock.calls[1]![1] as RequestInit).body).toBe(JSON.stringify({ minutes: 30 }));
  });
});

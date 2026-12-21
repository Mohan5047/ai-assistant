import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockState = vi.hoisted(() => ({
  secureStoreMap: new Map<string, string>(),
  mockPermissionStatus: 'granted',
  failSecureStore: false,
  setChannelMock: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async (key: string) => {
    if (mockState.failSecureStore) throw new Error('Keychain unavailable');
    return mockState.secureStoreMap.get(key) ?? null;
  }),
  setItemAsync: vi.fn(async (key: string, value: string) => {
    mockState.secureStoreMap.set(key, value);
  }),
  deleteItemAsync: vi.fn(async (key: string) => {
    mockState.secureStoreMap.delete(key);
  }),
}));

vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(async () => ({ status: mockState.mockPermissionStatus })),
  requestPermissionsAsync: vi.fn(async () => ({ status: mockState.mockPermissionStatus })),
  getExpoPushTokenAsync: vi.fn(async () => ({ data: 'ExponentPushToken[test-token-123]' })),
  setNotificationChannelAsync: mockState.setChannelMock,
  AndroidImportance: { MAX: 5 },
}));

vi.mock('react-native', () => ({
  Platform: { OS: 'android' },
}));

import { authStorage } from '../lib/auth-storage';
import { registerForPushNotificationsAsync } from '../lib/notifications';
import { apiClient } from '../lib/api-client';

describe('Mobile core utilities & API client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockState.secureStoreMap.clear();
    mockState.failSecureStore = false;
    mockState.mockPermissionStatus = 'granted';
    mockState.setChannelMock.mockClear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('stores, reads, removes tokens safely via authStorage', async () => {
    expect(await authStorage.getToken()).toBeNull();
    await authStorage.setToken('jwt-mobile-abc');
    expect(await authStorage.getToken()).toBe('jwt-mobile-abc');

    mockState.failSecureStore = true;
    expect(await authStorage.getToken()).toBeNull();
    mockState.failSecureStore = false;

    await authStorage.removeToken();
    expect(await authStorage.getToken()).toBeNull();
  });

  it('requests notification permission and sets Android channel when granted', async () => {
    mockState.mockPermissionStatus = 'granted';
    const token = await registerForPushNotificationsAsync();
    expect(token).toBe('ExponentPushToken[test-token-123]');
    expect(mockState.setChannelMock).toHaveBeenCalledTimes(1);

    mockState.mockPermissionStatus = 'denied';
    const denied = await registerForPushNotificationsAsync();
    expect(denied).toBeNull();
  });

  it('attaches Bearer token from SecureStore and unwraps API data', async () => {
    await authStorage.setToken('mobile-secret-jwt');

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: [{ id: 'dev-1', platform: 'android' }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    globalThis.fetch = mockFetch;

    const devices = await apiClient.notifications.listDevices();
    expect(devices).toHaveLength(1);
    const [calledUrl, init] = mockFetch.mock.calls[0]!;
    expect(calledUrl).toContain('/notifications/devices');
    expect((init?.headers as Record<string, string>)['Authorization']).toBe('Bearer mobile-secret-jwt');
  });

  it('maps AbortError to 408 timeout ApiError', async () => {
    const abortErr = new Error('The operation was aborted');
    abortErr.name = 'AbortError';
    globalThis.fetch = vi.fn().mockRejectedValue(abortErr);

    await expect(apiClient.auth.getAuditLogs(10)).rejects.toMatchObject({
      name: 'ApiError',
      status: 408,
    });
  });
});

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../lib/api-client';
import { useAuth } from '../context/AuthContext';
import {
  DeliveryStatus,
  ReminderType,
  type ReminderResponse,
  type NotificationPreferences,
  type DeviceResponse,
  type EventResponse,
  type TaskResponse,
} from '@personal-ai-assistant/shared';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input, Select } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Skeleton } from '../components/ui/Skeleton';
import { formatDate, formatTime } from '../lib/date-utils';
import {
  Bell,
  Clock,
  CheckCircle,
  Trash2,
  Plus,
  Smartphone,
  Mail,
  BellOff,
  AlarmClock,
} from 'lucide-react';

export const Notifications: React.FC = () => {
  const { user } = useAuth();
  const [reminders, setReminders] = useState<ReminderResponse[]>([]);
  const [devices, setDevices] = useState<DeviceResponse[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    email: true,
    push: true,
    reminderMinutesBefore: 15,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  });

  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create Reminder Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [targetKind, setTargetKind] = useState<'task' | 'event'>('task');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [reminderType, setReminderType] = useState<ReminderType>(ReminderType.BOTH);
  const [scheduledLocal, setScheduledLocal] = useState(() => {
    const dt = new Date(Date.now() + 60 * 60 * 1000);
    dt.setMinutes(0, 0, 0);
    return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [creating, setCreating] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const [remList, devList, prefData] = await Promise.all([
        apiClient.notifications.listReminders(
          statusFilter === 'ALL' ? undefined : { status: statusFilter }
        ),
        apiClient.notifications.listDevices(),
        apiClient.notifications.getPreferences(),
      ]);
      setReminders(remList);
      setDevices(devList);
      setPrefs(prefData);
    } catch (err: any) {
      setError(err.message || 'Failed to load notification center');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateModal = async () => {
    setCreateOpen(true);
    try {
      const [evRes, tkRes] = await Promise.all([
        apiClient.events.list({ limit: 30 }),
        apiClient.tasks.list({ limit: 30 }),
      ]);
      setEvents(evRes.data || []);
      setTasks((tkRes.data || []).filter((t) => t.status !== 'DONE' && t.status !== 'CANCELLED'));
      const activeTasks = (tkRes.data || []).filter((t) => t.status !== 'DONE' && t.status !== 'CANCELLED');
      if (activeTasks.length > 0) {
        setTargetKind('task');
        setSelectedTargetId(activeTasks[0]!.id);
      } else if (evRes.data?.length) {
        setTargetKind('event');
        setSelectedTargetId(evRes.data[0]!.id);
      }
    } catch (err) {
      console.error('Failed to preload targets for reminder modal', err);
    }
  };

  const handleCreateReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTargetId || !scheduledLocal) return;
    try {
      setCreating(true);
      setError(null);
      await apiClient.notifications.createReminder({
        taskId: targetKind === 'task' ? selectedTargetId : undefined,
        eventId: targetKind === 'event' ? selectedTargetId : undefined,
        type: reminderType,
        scheduledAt: new Date(scheduledLocal).toISOString(),
        timezone: user?.timezone || 'UTC',
      });
      setCreateOpen(false);
      setFeedback('Reminder scheduled.');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to schedule reminder');
    } finally {
      setCreating(false);
    }
  };

  const handleSnooze = async (id: string, minutes: number) => {
    try {
      await apiClient.notifications.snoozeReminder(id, { minutes });
      setFeedback(`Reminder snoozed by ${minutes >= 60 ? `${minutes / 60}h` : `${minutes}m`}.`);
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to snooze reminder');
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      await apiClient.notifications.dismissReminder(id);
      setFeedback('Reminder dismissed.');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to dismiss reminder');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.notifications.deleteReminder(id);
      setFeedback('Reminder deleted.');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to delete reminder');
    }
  };

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingPrefs(true);
      setError(null);
      const updated = await apiClient.notifications.updatePreferences(prefs);
      setPrefs(updated);
      setFeedback('Notification & quiet-hours preferences saved.');
    } catch (err: any) {
      setError(err.message || 'Failed to save preferences');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleRemoveDevice = async (token: string) => {
    try {
      await apiClient.notifications.unregisterDevice(token);
      setFeedback('Device unregistered.');
      await loadAll();
    } catch (err: any) {
      setError(err.message || 'Failed to remove device');
    }
  };

  const pendingCount = reminders.filter((r) => r.deliveryStatus === DeliveryStatus.PENDING).length;
  const sentCount = reminders.filter((r) => r.deliveryStatus === DeliveryStatus.SENT).length;
  const failedCount = reminders.filter((r) => r.deliveryStatus === DeliveryStatus.FAILED).length;

  const statusVariant = (status: DeliveryStatus) => {
    switch (status) {
      case DeliveryStatus.SENT:
        return 'success' as const;
      case DeliveryStatus.FAILED:
        return 'danger' as const;
      case DeliveryStatus.CANCELLED:
        return 'neutral' as const;
      case DeliveryStatus.PENDING:
      default:
        return 'primary' as const;
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Bell size={22} color="var(--primary)" />
            <span>Notifications & Reminder Center</span>
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Manage scheduled alerts, snooze or dismiss reminders, and configure delivery channels & quiet hours.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={openCreateModal}>
          <Plus size={16} />
          <span>Schedule Reminder</span>
        </Button>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--primary-light)',
            color: 'var(--primary)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.85rem',
          }}
        >
          {error}
        </div>
      )}

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px' }}>
        <Card>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Pending Alerts</p>
          <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--primary)', marginTop: '4px' }}>{pendingCount}</h3>
        </Card>
        <Card>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Delivered</p>
          <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--success)', marginTop: '4px' }}>{sentCount}</h3>
        </Card>
        <Card>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Failed</p>
          <h3 style={{ fontSize: '1.6rem', fontWeight: 700, color: failedCount > 0 ? 'var(--danger)' : 'inherit', marginTop: '4px' }}>
            {failedCount}
          </h3>
        </Card>
        <Card>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Active Push Devices</p>
          <h3 style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '4px' }}>{devices.length}</h3>
        </Card>
      </div>

      {/* Main Content Split */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
        {/* Left: Reminder Queue */}
        <Card
          title="Scheduled & Past Reminders"
          action={
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {(['ALL', DeliveryStatus.PENDING, DeliveryStatus.SENT, DeliveryStatus.CANCELLED] as const).map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  style={{
                    padding: '4px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    borderRadius: '9999px',
                    backgroundColor: statusFilter === st ? 'var(--primary)' : 'var(--bg-secondary)',
                    color: statusFilter === st ? '#ffffff' : 'var(--text-secondary)',
                  }}
                >
                  {st}
                </button>
              ))}
            </div>
          }
        >
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Skeleton height="64px" />
              <Skeleton height="64px" />
            </div>
          ) : !reminders.length ? (
            <div style={{ textAlign: 'center', padding: '28px 12px', color: 'var(--text-muted)' }}>
              <BellOff size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.9rem' }}>No reminders match this filter.</p>
              <Button size="sm" variant="ghost" onClick={openCreateModal} style={{ marginTop: '8px' }}>
                + Schedule a reminder
              </Button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {reminders.map((rem) => (
                <div
                  key={rem.id}
                  style={{
                    padding: '12px 14px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                      <AlarmClock size={16} color="var(--primary)" />
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                        {rem.targetTitle || (rem.eventId ? 'Scheduled Event Reminder' : 'Task Reminder')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <Badge variant="secondary">{rem.type}</Badge>
                      <Badge variant={statusVariant(rem.deliveryStatus)}>{rem.deliveryStatus}</Badge>
                    </div>
                  </div>

                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Clock size={13} />
                    <span>
                      {formatDate(rem.scheduledAt, { month: 'short', day: 'numeric', year: 'numeric' })} at{' '}
                      {formatTime(rem.scheduledAt)} ({rem.timezone})
                    </span>
                  </div>

                  {rem.failureReason && (
                    <p style={{ fontSize: '0.75rem', color: 'var(--danger)' }}>Error: {rem.failureReason}</p>
                  )}

                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '2px' }}>
                    {rem.deliveryStatus !== DeliveryStatus.SENT && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => handleSnooze(rem.id, 15)}>
                          +15m
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleSnooze(rem.id, 60)}>
                          +1h
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleSnooze(rem.id, 1440)}>
                          +1d
                        </Button>
                      </>
                    )}
                    {rem.deliveryStatus === DeliveryStatus.PENDING && (
                      <Button size="sm" variant="ghost" onClick={() => handleDismiss(rem.id)}>
                        Dismiss
                      </Button>
                    )}
                    <Button size="sm" variant="ghost" onClick={() => handleDelete(rem.id)} aria-label="Delete reminder">
                      <Trash2 size={14} color="var(--danger)" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Right: Channel Preferences & Devices */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          <Card title="Channel & Quiet-Hours Preferences">
            <form onSubmit={handleSavePrefs} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={prefs.push}
                  onChange={(e) => setPrefs({ ...prefs, push: e.target.checked })}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                />
                <Smartphone size={16} color="var(--primary)" />
                <span>Mobile & device push notifications</span>
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.875rem' }}>
                <input
                  type="checkbox"
                  checked={prefs.email}
                  onChange={(e) => setPrefs({ ...prefs, email: e.target.checked })}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
                />
                <Mail size={16} color="var(--primary)" />
                <span>Email reminders for events & high-priority tasks</span>
              </label>

              <Select
                label="Default Advance Notice"
                value={String(prefs.reminderMinutesBefore)}
                onChange={(e) => setPrefs({ ...prefs, reminderMinutesBefore: Number(e.target.value) })}
                options={[
                  { value: '5', label: '5 minutes before' },
                  { value: '15', label: '15 minutes before' },
                  { value: '30', label: '30 minutes before' },
                  { value: '60', label: '1 hour before' },
                  { value: '1440', label: '1 day before' },
                ]}
              />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <Input
                  label="Quiet Hours Start"
                  type="time"
                  value={prefs.quietHoursStart || '22:00'}
                  onChange={(e) => setPrefs({ ...prefs, quietHoursStart: e.target.value })}
                />
                <Input
                  label="Quiet Hours End"
                  type="time"
                  value={prefs.quietHoursEnd || '07:00'}
                  onChange={(e) => setPrefs({ ...prefs, quietHoursEnd: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" size="sm" loading={savingPrefs}>
                  Save Preferences
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Registered Push Devices">
            {!devices.length ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No mobile push tokens registered yet. Sign in on the Expo mobile app to register a device automatically.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {devices.map((dev) => (
                  <div
                    key={dev.id}
                    style={{
                      padding: '10px 12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Badge variant="primary">{dev.platform}</Badge>
                        <Badge variant={dev.isActive ? 'success' : 'neutral'}>
                          {dev.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>
                      <p
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-muted)',
                          marginTop: '4px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          maxWidth: '240px',
                        }}
                      >
                        {dev.token}
                      </p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => handleRemoveDevice(dev.token)}>
                      <Trash2 size={14} color="var(--danger)" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Create Reminder Modal */}
      {createOpen && (
        <Modal isOpen={createOpen} onClose={() => setCreateOpen(false)} title="Schedule Reminder">
          <form onSubmit={handleCreateReminder} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <Select
              label="Target Type"
              value={targetKind}
              onChange={(e) => {
                const kind = e.target.value as 'task' | 'event';
                setTargetKind(kind);
                if (kind === 'task' && tasks.length > 0) setSelectedTargetId(tasks[0]!.id);
                if (kind === 'event' && events.length > 0) setSelectedTargetId(events[0]!.id);
              }}
              options={[
                { value: 'task', label: 'Task' },
                { value: 'event', label: 'Calendar Event' },
              ]}
            />

            {targetKind === 'task' ? (
              <Select
                label="Select Task"
                value={selectedTargetId}
                onChange={(e) => setSelectedTargetId(e.target.value)}
                options={
                  tasks.length
                    ? tasks.map((t) => ({ value: t.id, label: t.title }))
                    : [{ value: '', label: 'No active tasks available' }]
                }
              />
            ) : (
              <Select
                label="Select Event"
                value={selectedTargetId}
                onChange={(e) => setSelectedTargetId(e.target.value)}
                options={
                  events.length
                    ? events.map((ev) => ({ value: ev.id, label: ev.title }))
                    : [{ value: '', label: 'No events available' }]
                }
              />
            )}

            <Select
              label="Delivery Channel"
              value={reminderType}
              onChange={(e) => setReminderType(e.target.value as ReminderType)}
              options={[
                { value: ReminderType.BOTH, label: 'Push + Email' },
                { value: ReminderType.PUSH, label: 'Push Notification Only' },
                { value: ReminderType.EMAIL, label: 'Email Only' },
              ]}
            />

            <Input
              label="Remind At"
              type="datetime-local"
              value={scheduledLocal}
              onChange={(e) => setScheduledLocal(e.target.value)}
              required
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
              <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={creating} disabled={!selectedTargetId}>
                Create Reminder
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

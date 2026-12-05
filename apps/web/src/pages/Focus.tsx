import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FocusMode,
  FocusSessionStatus,
  TaskStatus,
  type FocusSessionResponse,
  type ProductivityAnalyticsResponse,
  type TaskResponse,
} from '@personal-ai-assistant/shared';
import { apiClient } from '../lib/api-client';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  Play,
  Square,
  CheckCircle2,
  Flame,
  Clock,
  Target,
  BarChart3,
  Trash2,
  Coffee,
  Brain,
} from 'lucide-react';

interface ModePreset {
  mode: FocusMode;
  label: string;
  defaultMinutes: number;
  accent: string;
}

const MODE_PRESETS: ModePreset[] = [
  { mode: FocusMode.POMODORO, label: 'Pomodoro', defaultMinutes: 25, accent: 'var(--primary)' },
  { mode: FocusMode.DEEP_WORK, label: 'Deep Work', defaultMinutes: 50, accent: '#8b5cf6' },
  { mode: FocusMode.SHORT_BREAK, label: 'Short Break', defaultMinutes: 5, accent: 'var(--success)' },
  { mode: FocusMode.LONG_BREAK, label: 'Long Break', defaultMinutes: 15, accent: '#0ea5e9' },
];

function formatDuration(seconds: number): string {
  const clamped = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatMinutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export const Focus: React.FC = () => {
  const [activeSession, setActiveSession] = useState<FocusSessionResponse | null>(null);
  const [sessions, setSessions] = useState<FocusSessionResponse[]>([]);
  const [analytics, setAnalytics] = useState<ProductivityAnalyticsResponse | null>(null);
  const [openTasks, setOpenTasks] = useState<TaskResponse[]>([]);
  const [rangeDays, setRangeDays] = useState<number>(7);

  // Timer configuration state
  const [selectedMode, setSelectedMode] = useState<FocusMode>(FocusMode.POMODORO);
  const [plannedMinutes, setPlannedMinutes] = useState<number>(25);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [customLabel, setCustomLabel] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    try {
      setError(null);
      const [activeRes, sessionsRes, analyticsRes, tasksRes] = await Promise.all([
        apiClient.focus.getActive(),
        apiClient.focus.listSessions({ page: 1, limit: 15 }),
        apiClient.focus.getAnalytics(rangeDays),
        apiClient.tasks.list({ page: 1, limit: 50 }),
      ]);

      setActiveSession(activeRes);
      const sessionItems = Array.isArray(sessionsRes)
        ? sessionsRes
        : (sessionsRes as any)?.data ?? [];
      setSessions(sessionItems);
      setAnalytics(analyticsRes);

      const taskItems: TaskResponse[] = Array.isArray(tasksRes)
        ? tasksRes
        : (tasksRes as any)?.data ?? [];
      setOpenTasks(
        taskItems.filter(
          (t) => t.status !== TaskStatus.DONE && t.status !== TaskStatus.CANCELLED
        )
      );
    } catch (err: any) {
      setError(err.message || 'Failed to load focus timer & analytics');
    } finally {
      setLoading(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  // Synchronize live countdown timer with activeSession.startedAt
  useEffect(() => {
    if (!activeSession) {
      setRemainingSeconds(plannedMinutes * 60);
      return;
    }

    const computeRemaining = () => {
      const endMs =
        new Date(activeSession.startedAt).getTime() +
        activeSession.plannedMinutes * 60 * 1000;
      return Math.max(0, Math.floor((endMs - Date.now()) / 1000));
    };

    setRemainingSeconds(computeRemaining());
    const interval = setInterval(() => {
      setRemainingSeconds(computeRemaining());
    }, 1000);

    return () => clearInterval(interval);
  }, [activeSession, plannedMinutes]);

  const handleSelectPreset = (preset: ModePreset) => {
    if (activeSession) return;
    setSelectedMode(preset.mode);
    setPlannedMinutes(preset.defaultMinutes);
    setRemainingSeconds(preset.defaultMinutes * 60);
  };

  const handleStart = async () => {
    try {
      setSubmitting(true);
      setError(null);
      const started = await apiClient.focus.start({
        mode: selectedMode,
        plannedMinutes,
        taskId: selectedTaskId || undefined,
        label: customLabel.trim() || undefined,
      });
      setActiveSession(started);
      setNotes('');
      await fetchAll();
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to start focus session');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFinish = async (status: 'COMPLETED' | 'INTERRUPTED') => {
    if (!activeSession) return;
    try {
      setSubmitting(true);
      setError(null);
      const elapsedMinutes = Math.max(
        status === 'COMPLETED' ? activeSession.plannedMinutes : 0,
        Math.round((Date.now() - new Date(activeSession.startedAt).getTime()) / 60000)
      );
      await apiClient.focus.complete(activeSession.id, {
        status,
        actualMinutes:
          status === 'COMPLETED'
            ? Math.max(1, Math.min(activeSession.plannedMinutes, elapsedMinutes || activeSession.plannedMinutes))
            : Math.max(0, elapsedMinutes),
        notes: notes.trim() || undefined,
      });
      setActiveSession(null);
      setNotes('');
      await fetchAll();
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to finalize focus session');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteSession = async (id: string) => {
    try {
      await apiClient.focus.delete(id);
      await fetchAll();
    } catch (err: any) {
      setError(err.message || 'Failed to delete session');
    }
  };

  // Ring progress calculation
  const totalSeconds = (activeSession ? activeSession.plannedMinutes : plannedMinutes) * 60;
  const progressRatio =
    totalSeconds > 0
      ? Math.min(1, Math.max(0, (totalSeconds - remainingSeconds) / totalSeconds))
      : 0;
  const radius = 84;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - progressRatio);

  const maxDailyMinutes = useMemo(() => {
    if (!analytics?.dailyBreakdown.length) return 60;
    return Math.max(30, ...analytics.dailyBreakdown.map((d) => d.focusMinutes));
  }, [analytics]);

  const activePreset = MODE_PRESETS.find(
    (p) => p.mode === (activeSession?.mode ?? selectedMode)
  ) ?? MODE_PRESETS[0]!;

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
        }}
      >
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Focus Timer & Productivity Analytics
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Run Pomodoro or Deep Work sprints linked to your tasks and track focus trends over time.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          {[7, 14, 30].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={rangeDays === d ? 'primary' : 'secondary'}
              onClick={() => setRangeDays(d)}
            >
              {d}D
            </Button>
          ))}
        </div>
      </div>

      {error && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem',
          }}
        >
          {error}
        </div>
      )}

      {/* Top Grid: Timer + KPI Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        {/* Left: Interactive Focus Timer */}
        <Card
          title={activeSession ? 'Active Focus Session' : 'Start Focus Timer'}
          action={
            activeSession ? (
              <Badge variant="success">Running</Badge>
            ) : (
              <Badge variant="primary">Ready</Badge>
            )
          }
        >
          {/* Mode Selector */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '20px' }}>
            {MODE_PRESETS.map((preset) => {
              const isCurrent = (activeSession?.mode ?? selectedMode) === preset.mode;
              return (
                <button
                  key={preset.mode}
                  type="button"
                  disabled={!!activeSession}
                  onClick={() => handleSelectPreset(preset)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '9999px',
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    border: `1px solid ${isCurrent ? preset.accent : 'var(--border-color)'}`,
                    backgroundColor: isCurrent ? 'var(--primary-light)' : 'transparent',
                    color: isCurrent ? 'var(--primary)' : 'var(--text-secondary)',
                    opacity: activeSession && !isCurrent ? 0.5 : 1,
                    cursor: activeSession ? 'not-allowed' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {preset.mode.includes('BREAK') ? <Coffee size={13} /> : <Brain size={13} />}
                  {preset.label} ({preset.defaultMinutes}m)
                </button>
              );
            })}
          </div>

          {/* Circular Progress Countdown */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', margin: '12px 0 20px' }}>
            <div style={{ position: 'relative', width: '200px', height: '200px' }}>
              <svg width="200" height="200" viewBox="0 0 200 200">
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke="var(--border-color)"
                  strokeWidth="10"
                />
                <circle
                  cx="100"
                  cy="100"
                  r={radius}
                  fill="none"
                  stroke={activePreset.accent}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  transform="rotate(-90 100 100)"
                  style={{ transition: 'stroke-dashoffset 0.5s ease' }}
                />
              </svg>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <span
                  style={{
                    fontSize: '2.4rem',
                    fontWeight: 800,
                    fontVariantNumeric: 'tabular-nums',
                    letterSpacing: '-0.03em',
                  }}
                >
                  {formatDuration(remainingSeconds)}
                </span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                  {activeSession
                    ? activeSession.label || activeSession.taskTitle || activePreset.label
                    : `${plannedMinutes} min planned`}
                </span>
              </div>
            </div>
          </div>

          {/* Configuration or Active Controls */}
          {!activeSession ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Link Task (Optional)
                  </label>
                  <select
                    value={selectedTaskId}
                    onChange={(e) => setSelectedTaskId(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-primary)',
                    }}
                  >
                    <option value="">No linked task</option>
                    {openTasks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                    Minutes
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={240}
                    value={plannedMinutes}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(240, Number(e.target.value) || 25));
                      setPlannedMinutes(val);
                      setRemainingSeconds(val * 60);
                    }}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '4px' }}>
                  Session Label (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Draft Q4 Strategy or Deep Refactor"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                  }}
                />
              </div>

              <Button
                variant="primary"
                onClick={handleStart}
                disabled={submitting}
                style={{ width: '100%', marginTop: '4px' }}
              >
                <Play size={16} />
                <span>{submitting ? 'Starting...' : 'Start Focus Session'}</span>
              </Button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <input
                type="text"
                placeholder="Session notes or reflection (optional)..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                style={{
                  width: '100%',
                  padding: '8px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-primary)',
                }}
              />
              <div style={{ display: 'flex', gap: '10px' }}>
                <Button
                  variant="primary"
                  onClick={() => handleFinish('COMPLETED')}
                  disabled={submitting}
                  style={{ flex: 1 }}
                >
                  <CheckCircle2 size={16} />
                  <span>Complete Session</span>
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleFinish('INTERRUPTED')}
                  disabled={submitting}
                  style={{ flex: 1 }}
                >
                  <Square size={16} />
                  <span>Stop Early</span>
                </Button>
              </div>
            </div>
          )}
        </Card>

        {/* Right: KPI Overview & Daily Chart */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(140px, 1fr))', gap: '14px' }}>
            <Card>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                    Focus ({rangeDays}D)
                  </p>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '4px' }}>
                    {loading ? <Skeleton width="60px" height="28px" /> : formatMinutesLabel(analytics?.totalFocusMinutes ?? 0)}
                  </h3>
                </div>
                <Clock size={22} color="var(--primary)" />
              </div>
            </Card>

            <Card>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                    Current Streak
                  </p>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '4px', color: '#f59e0b' }}>
                    {loading ? <Skeleton width="48px" height="28px" /> : `${analytics?.currentStreakDays ?? 0}d`}
                  </h3>
                </div>
                <Flame size={22} color="#f59e0b" />
              </div>
            </Card>

            <Card>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                    Completion Rate
                  </p>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>
                    {loading ? <Skeleton width="52px" height="28px" /> : `${analytics?.completionRate ?? 0}%`}
                  </h3>
                </div>
                <Target size={22} color="var(--success)" />
              </div>
            </Card>

            <Card>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                    Tasks Completed
                  </p>
                  <h3 style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '4px' }}>
                    {loading ? <Skeleton width="42px" height="28px" /> : analytics?.tasksCompletedInRange ?? 0}
                  </h3>
                </div>
                <BarChart3 size={22} color="#3b82f6" />
              </div>
            </Card>
          </div>

          {/* Daily Focus Bar Chart */}
          <Card title={`Daily Focus Minutes (${rangeDays}D)`}>
            {loading ? (
              <Skeleton height="160px" />
            ) : analytics && analytics.dailyBreakdown.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'flex-end',
                    gap: '6px',
                    height: '150px',
                    paddingTop: '16px',
                    borderBottom: '1px solid var(--border-color)',
                  }}
                >
                  {analytics.dailyBreakdown.map((pt) => {
                    const heightPct = Math.round((pt.focusMinutes / maxDailyMinutes) * 100);
                    return (
                      <div
                        key={pt.date}
                        title={`${pt.date}: ${pt.focusMinutes} min, ${pt.sessionsCompleted} sessions, ${pt.tasksCompleted} tasks done`}
                        style={{
                          flex: 1,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'flex-end',
                          height: '100%',
                          gap: '4px',
                        }}
                      >
                        <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {pt.focusMinutes > 0 ? `${pt.focusMinutes}m` : ''}
                        </span>
                        <div
                          style={{
                            width: '100%',
                            maxWidth: '28px',
                            height: `${Math.max(pt.focusMinutes > 0 ? 8 : 2, heightPct)}%`,
                            backgroundColor:
                              pt.focusMinutes > 0 ? 'var(--primary)' : 'var(--border-color)',
                            borderRadius: '4px 4px 0 0',
                            transition: 'height 0.3s ease',
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {analytics.dailyBreakdown.map((pt, idx) => (
                    <div
                      key={pt.date}
                      style={{
                        flex: 1,
                        textAlign: 'center',
                        fontSize: '0.65rem',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {analytics.dailyBreakdown.length <= 14 || idx % 3 === 0
                        ? pt.date.slice(5)
                        : ''}
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                Complete your first focus session to see daily productivity charts.
              </p>
            )}
          </Card>
        </div>
      </div>

      {/* Bottom Grid: Top Focused Tasks + Session History */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '24px' }}>
        <Card title="Top Focused Work">
          {loading ? (
            <Skeleton height="120px" />
          ) : analytics?.topFocusedTasks && analytics.topFocusedTasks.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {analytics.topFocusedTasks.map((item, idx) => (
                <div
                  key={`${item.taskId || item.title}-${idx}`}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    backgroundColor: 'var(--bg-secondary)',
                  }}
                >
                  <div>
                    <p style={{ fontSize: '0.9rem', fontWeight: 600 }}>{item.title}</p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {item.sessions} completed session{item.sessions === 1 ? '' : 's'}
                    </p>
                  </div>
                  <Badge variant="primary">{formatMinutesLabel(item.minutes)}</Badge>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              No completed focus sessions in this date range yet.
            </p>
          )}
        </Card>

        <Card title="Recent Focus Sessions">
          {loading ? (
            <Skeleton height="140px" />
          ) : sessions.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', maxHeight: '340px', overflowY: 'auto' }}>
              {sessions.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                  }}
                >
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
                        {s.label || s.taskTitle || s.mode.replace('_', ' ')}
                      </span>
                      <Badge
                        variant={
                          s.status === FocusSessionStatus.COMPLETED
                            ? 'success'
                            : s.status === FocusSessionStatus.ACTIVE
                            ? 'primary'
                            : 'warning'
                        }
                      >
                        {s.status}
                      </Badge>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                      {s.mode.replace('_', ' ')} • {s.actualMinutes}/{s.plannedMinutes} min •{' '}
                      {new Date(s.startedAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete focus session"
                    onClick={() => handleDeleteSession(s.id)}
                    style={{
                      padding: '6px',
                      color: 'var(--text-muted)',
                      borderRadius: 'var(--radius-sm)',
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>
              No sessions recorded yet. Start a Pomodoro timer to build momentum!
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};

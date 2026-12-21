import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../lib/api-client';
import { TaskStatus, type DashboardSummary, type TaskResponse, type EventResponse } from '@personal-ai-assistant/shared';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  Calendar,
  CheckSquare,
  Clock,
  AlertTriangle,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Plus,
  Flame,
  Target,
  FileText,
  Pin,
  Timer,
} from 'lucide-react';
import { formatTime, formatDate } from '../lib/date-utils';
import { Link } from 'react-router';
import { EventModal } from '../components/events/EventModal';
import { TaskModal } from '../components/tasks/TaskModal';

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [habitBusyId, setHabitBusyId] = useState<string | null>(null);

  const [addEventOpen, setAddEventOpen] = useState(false);
  const [addTaskOpen, setAddTaskOpen] = useState(false);

  const fetchDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await apiClient.dashboard.getSummary();
      setSummary(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();

    const handleRefresh = () => fetchDashboard();
    window.addEventListener('assistant:data-refresh', handleRefresh);
    return () => window.removeEventListener('assistant:data-refresh', handleRefresh);
  }, [fetchDashboard]);

  const handleToggleTask = async (task: TaskResponse) => {
    try {
      const nextStatus = task.status === TaskStatus.DONE ? TaskStatus.TODO : TaskStatus.DONE;
      await apiClient.tasks.update(task.id, { status: nextStatus });
      fetchDashboard();
    } catch (err) {
      console.error('Failed to update task status', err);
    }
  };

  const handleToggleHabit = async (habitId: string, completedToday: boolean) => {
    try {
      setHabitBusyId(habitId);
      if (completedToday) {
        await apiClient.habits.undoCheckIn(habitId);
      } else {
        await apiClient.habits.checkIn(habitId);
      }
      await fetchDashboard();
    } catch (err) {
      console.error('Failed to toggle habit check-in', err);
    } finally {
      setHabitBusyId(null);
    }
  };

  const todayStr = formatDate(new Date(), {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Greeting Banner */}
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
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            {user?.displayName || 'there'}!
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            {todayStr} • Timezone: {user?.timezone || 'UTC'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <Button size="sm" variant="secondary" onClick={() => setAddTaskOpen(true)}>
            <Plus size={16} />
            <span>Add Task</span>
          </Button>
          <Button size="sm" variant="primary" onClick={() => setAddEventOpen(true)}>
            <Plus size={16} />
            <span>Add Event</span>
          </Button>
        </div>
      </div>

        {error && (
        <div
          style={{
            padding: '14px',
            backgroundColor: 'var(--danger-light)',
            color: 'var(--danger)',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.875rem',
          }}
        >
          {error}
        </div>
      )}

      {/* Active Focus Banner */}
      {!loading && summary?.activeFocusSession && (
        <div
          style={{
            padding: '14px 20px',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--warning-light)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Timer size={18} color="var(--warning)" />
            <div>
              <p style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                Active Focus Session: {summary.activeFocusSession.label || summary.activeFocusSession.taskTitle || summary.activeFocusSession.mode}
              </p>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Started at {formatTime(summary.activeFocusSession.startedAt)} • Planned {summary.activeFocusSession.plannedMinutes} min
              </p>
            </div>
          </div>
          <Link to="/focus">
            <Button size="sm" variant="secondary">Open Focus Timer</Button>
          </Link>
        </div>
      )}

      {/* Daily AI Briefing Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.08) 0%, rgba(139, 92, 246, 0.08) 100%)',
          border: '1px solid rgba(99, 102, 241, 0.25)',
          borderRadius: 'var(--radius-md)',
          padding: '20px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} color="var(--primary)" />
            <h2 style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Daily AI Briefing
            </h2>
          </div>
          <Badge variant="primary">AI Generated</Badge>
        </div>
        {loading ? (
          <Skeleton height="36px" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            {summary?.dailyBriefing ? (
              <>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 500 }}>
                  {summary.dailyBriefing.greeting}
                </p>
                <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                  {summary.dailyBriefing.summary}
                </p>
                {summary.dailyBriefing.focusTip && (
                  <p style={{ fontSize: '0.85rem', color: 'var(--primary)', fontStyle: 'italic', marginTop: '4px' }}>
                    💡 Focus Tip: {summary.dailyBriefing.focusTip}
                  </p>
                )}
              </>
            ) : (
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                No daily briefing available yet. Create tasks or schedule events to get tailored insights!
              </p>
            )}
          </div>
        )}
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Today's Events
              </p>
              <h3 style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '4px' }}>
                {loading ? <Skeleton width="40px" height="32px" /> : summary?.todayEvents.length ?? 0}
              </h3>
            </div>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                color: 'var(--primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Calendar size={20} />
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Tasks Due Today
              </p>
              <h3 style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '4px' }}>
                {loading ? <Skeleton width="40px" height="32px" /> : summary?.todayTasks?.length ?? 0}
              </h3>
            </div>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(59, 130, 246, 0.12)',
                color: '#3b82f6',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckSquare size={20} />
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Overdue Tasks
              </p>
              <h3
                style={{
                  fontSize: '1.75rem',
                  fontWeight: 700,
                  marginTop: '4px',
                  color: (summary?.overdueTasks?.length ?? 0) > 0 ? 'var(--danger)' : 'inherit',
                }}
              >
                {loading ? <Skeleton width="40px" height="32px" /> : summary?.overdueTasks?.length ?? 0}
              </h3>
            </div>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(239, 68, 68, 0.12)',
                color: 'var(--danger)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AlertTriangle size={20} />
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Completed Today
              </p>
              <h3 style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>
                {loading ? <Skeleton width="40px" height="32px" /> : summary?.counts?.tasksCompletedToday ?? 0}
              </h3>
            </div>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(16, 185, 129, 0.12)',
                color: 'var(--success)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CheckCircle2 size={20} />
            </div>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                Focus Today / Streak
              </p>
              <h3 style={{ fontSize: '1.75rem', fontWeight: 700, marginTop: '4px', color: 'var(--warning)' }}>
                {loading ? (
                  <Skeleton width="60px" height="32px" />
                ) : (
                  `${summary?.counts?.focusMinutesToday ?? 0}m`
                )}
              </h3>
              {!loading && (
                <Link to="/focus" style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                  {summary?.counts?.focusStreakDays ?? 0}d streak • {summary?.counts?.habitsCompletedToday ?? 0}/{summary?.counts?.habitsTotalActive ?? 0} habits →
                </Link>
              )}
            </div>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-sm)',
                backgroundColor: 'rgba(245, 158, 11, 0.12)',
                color: 'var(--warning)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Flame size={20} />
            </div>
          </div>
        </Card>
      </div>

      {/* Main Two-Column Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '24px' }}>
        {/* Left Column: Today's Schedule & Upcoming Events */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Today's Schedule */}
          <Card
            title="Today's Schedule"
            action={
              <Link to="/calendar" style={{ fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
                Full Calendar <ArrowRight size={14} />
              </Link>
            }
          >
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Skeleton height="48px" />
                <Skeleton height="48px" />
              </div>
            ) : !summary?.todayEvents.length ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
                <Clock size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <p style={{ fontSize: '0.9rem' }}>No events scheduled for today.</p>
                <Button size="sm" variant="ghost" onClick={() => setAddEventOpen(true)} style={{ marginTop: '8px' }}>
                  + Schedule an event
                </Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {summary.todayEvents.map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      padding: '12px 14px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      borderLeft: '4px solid var(--primary)',
                    }}
                  >
                    <div>
                      <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>{evt.title}</h4>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {evt.isAllDay ? 'All Day' : `${formatTime(evt.startTime)} - ${formatTime(evt.endTime)}`}
                        {evt.location && ` • ${evt.location}`}
                      </p>
                    </div>
                    {evt.googleEventId && <Badge variant="secondary">Google Sync</Badge>}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Upcoming Events */}
          <Card title="Upcoming Next Few Days">
            {loading ? (
              <Skeleton height="48px" />
            ) : !summary?.upcomingEvents.length ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>No upcoming events in the next week.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {summary.upcomingEvents.slice(0, 4).map((evt) => (
                  <div
                    key={evt.id}
                    style={{
                      padding: '10px 12px',
                      borderBottom: '1px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <p style={{ fontSize: '0.875rem', fontWeight: 500 }}>{evt.title}</p>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatDate(evt.startTime, { month: 'short', day: 'numeric' })} at {formatTime(evt.startTime)}
                      </p>
                    </div>
                    <Badge variant="secondary">{evt.isAllDay ? 'All Day' : 'Timed'}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Overdue Tasks & Today's Tasks */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Overdue Tasks */}
          {(summary?.overdueTasks?.length ?? 0) > 0 && (
            <Card
              title="Overdue Tasks"
              action={<Badge variant="danger">{summary?.overdueTasks?.length} Overdue</Badge>}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {summary?.overdueTasks?.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: '10px 14px',
                      backgroundColor: 'var(--danger-light)',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="checkbox"
                        checked={task.status === TaskStatus.DONE}
                        onChange={() => handleToggleTask(task)}
                      />
                      <div>
                        <span style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--danger)' }}>
                          {task.title}
                        </span>
                        {task.dueDate && (
                          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            Due: {formatDate(task.dueDate)}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge variant="danger">{task.priority}</Badge>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Today's Tasks */}
          <Card
            title="Tasks Due Today"
            action={
              <Link to="/tasks" style={{ fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
                All Tasks <ArrowRight size={14} />
              </Link>
            }
          >
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <Skeleton height="40px" />
                <Skeleton height="40px" />
              </div>
            ) : !summary?.todayTasks?.length ? (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)' }}>
                <CheckSquare size={32} style={{ margin: '0 auto 8px', opacity: 0.4 }} />
                <p style={{ fontSize: '0.9rem' }}>No tasks scheduled for today.</p>
                <Button size="sm" variant="ghost" onClick={() => setAddTaskOpen(true)} style={{ marginTop: '8px' }}>
                  + Add your first task
                </Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {summary.todayTasks.map((task) => (
                  <div
                    key={task.id}
                    style={{
                      padding: '10px 12px',
                      backgroundColor: 'var(--bg-secondary)',
                      borderRadius: 'var(--radius-sm)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <input
                        type="checkbox"
                        checked={task.status === TaskStatus.DONE}
                        onChange={() => handleToggleTask(task)}
                      />
                      <span
                        style={{
                          fontSize: '0.875rem',
                          textDecoration: task.status === TaskStatus.DONE ? 'line-through' : 'none',
                          color: task.status === TaskStatus.DONE ? 'var(--text-muted)' : 'var(--text-primary)',
                        }}
                      >
                        {task.title}
                      </span>
                    </div>
                    <Badge
                      variant={
                        task.priority === 'URGENT' || task.priority === 'HIGH'
                          ? 'danger'
                          : task.priority === 'MEDIUM'
                          ? 'warning'
                          : 'secondary'
                      }
                    >
                      {task.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Integration Widgets Row: Habits, Active Goals, Recent Notes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '24px' }}>
        {/* Daily Habits Check-in */}
        <Card
          title="Today's Habits"
          action={
            <Link to="/habits" style={{ fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
              All Habits <ArrowRight size={14} />
            </Link>
          }
        >
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Skeleton height="42px" />
              <Skeleton height="42px" />
            </div>
          ) : !summary?.habitsSummary?.length ? (
            <div style={{ textAlign: 'center', padding: '18px 0', color: 'var(--text-muted)' }}>
              <Flame size={28} style={{ margin: '0 auto 6px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.85rem' }}>No active habits tracked yet.</p>
              <Link to="/habits" style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'inline-block', marginTop: '6px' }}>
                + Build a daily habit
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.habitsSummary.map((habit) => (
                <div
                  key={habit.id}
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-sm)',
                    borderLeft: `4px solid ${habit.color || 'var(--primary)'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <p
                      style={{
                        fontSize: '0.875rem',
                        fontWeight: 600,
                        textDecoration: habit.completedToday ? 'line-through' : 'none',
                        color: habit.completedToday ? 'var(--text-muted)' : 'var(--text-primary)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {habit.title}
                    </p>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {habit.currentStreak}d streak • {habit.frequency.toLowerCase()}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={habit.completedToday ? 'secondary' : 'primary'}
                    disabled={habitBusyId === habit.id}
                    onClick={() => handleToggleHabit(habit.id, habit.completedToday)}
                  >
                    {habit.completedToday ? 'Done' : 'Check in'}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Active Goals & Progress */}
        <Card
          title="Active Goals"
          action={
            <Link to="/goals" style={{ fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
              All Goals <ArrowRight size={14} />
            </Link>
          }
        >
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Skeleton height="48px" />
              <Skeleton height="48px" />
            </div>
          ) : !summary?.activeGoals?.length ? (
            <div style={{ textAlign: 'center', padding: '18px 0', color: 'var(--text-muted)' }}>
              <Target size={28} style={{ margin: '0 auto 6px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.85rem' }}>No active goals right now.</p>
              <Link to="/goals" style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'inline-block', marginTop: '6px' }}>
                + Set a milestone goal
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {summary.activeGoals.map((goal) => (
                <div
                  key={goal.id}
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600 }}>{goal.title}</span>
                    <Badge variant="primary">{goal.progressPercent}%</Badge>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: '6px',
                      borderRadius: '999px',
                      backgroundColor: 'var(--border-color)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${Math.min(100, Math.max(0, goal.progressPercent))}%`,
                        height: '100%',
                        backgroundColor: goal.color || 'var(--primary)',
                        transition: 'width 0.2s ease',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    <span>{goal.category}</span>
                    <span>
                      {goal.completedMilestones}/{goal.totalMilestones} milestones
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Pinned & Recent Notes */}
        <Card
          title="Pinned & Recent Notes"
          action={
            <Link to="/notes" style={{ fontSize: '0.8rem', color: 'var(--primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '4px' }}>
              Open Notes <ArrowRight size={14} />
            </Link>
          }
        >
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <Skeleton height="44px" />
              <Skeleton height="44px" />
            </div>
          ) : !summary?.recentNotes?.length ? (
            <div style={{ textAlign: 'center', padding: '18px 0', color: 'var(--text-muted)' }}>
              <FileText size={28} style={{ margin: '0 auto 6px', opacity: 0.4 }} />
              <p style={{ fontSize: '0.85rem' }}>Capture thoughts, journals, or action items.</p>
              <Link to="/notes" style={{ fontSize: '0.8rem', color: 'var(--primary)', display: 'inline-block', marginTop: '6px' }}>
                + Write a note
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {summary.recentNotes.map((note) => (
                <Link
                  key={note.id}
                  to="/notes"
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--bg-secondary)',
                    borderRadius: 'var(--radius-sm)',
                    textDecoration: 'none',
                    color: 'inherit',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '0.875rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {note.isPinned && <Pin size={12} color="var(--primary)" />}
                      {note.title}
                    </span>
                    <Badge variant="neutral">{note.category}</Badge>
                  </div>
                  <p
                    style={{
                      fontSize: '0.75rem',
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {note.content}
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {addEventOpen && (
        <EventModal
          isOpen={addEventOpen}
          onClose={() => setAddEventOpen(false)}
          onSubmit={async (data) => {
            await apiClient.events.create(data);
            fetchDashboard();
          }}
        />
      )}

      {addTaskOpen && (
        <TaskModal
          isOpen={addTaskOpen}
          onClose={() => setAddTaskOpen(false)}
          onSubmit={async (data) => {
            await apiClient.tasks.create(data);
            fetchDashboard();
          }}
        />
      )}
    </div>
  );
};

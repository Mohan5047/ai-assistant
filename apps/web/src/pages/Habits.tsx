import React, { useState, useEffect, useCallback } from 'react';
import {
  HabitFrequency,
  type HabitResponse,
} from '@personal-ai-assistant/shared';
import { apiClient } from '../lib/api-client';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  Flame,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Trophy,
  Repeat,
} from 'lucide-react';

const COLOR_SWATCHES = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#0ea5e9', '#8b5cf6'];

function getLast7DateKeys(): string[] {
  const keys: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    keys.push(d.toISOString().slice(0, 10));
  }
  return keys;
}

export const Habits: React.FC = () => {
  const [habits, setHabits] = useState<HabitResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>(HabitFrequency.DAILY);
  const [targetPerPeriod, setTargetPerPeriod] = useState<number>(1);
  const [color, setColor] = useState<string>('#4f46e5');

  const fetchHabits = useCallback(async () => {
    try {
      setError(null);
      const data = await apiClient.habits.list({ includeArchived: false });
      setHabits(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load habits');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHabits();
  }, [fetchHabits]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      setCreating(true);
      await apiClient.habits.create({
        title: title.trim(),
        description: description.trim() || undefined,
        frequency,
        targetPerPeriod: frequency === HabitFrequency.DAILY ? 1 : targetPerPeriod,
        color,
      });
      setTitle('');
      setDescription('');
      setShowForm(false);
      await fetchHabits();
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to create habit');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleToday = async (habit: HabitResponse) => {
    try {
      if (habit.completedToday) {
        await apiClient.habits.undoCheckIn(habit.id);
      } else {
        await apiClient.habits.checkIn(habit.id);
      }
      await fetchHabits();
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to update check-in');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.habits.delete(id);
      await fetchHabits();
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to delete habit');
    }
  };

  const last7Days = getLast7DateKeys();
  const completedCount = habits.filter((h) => h.completedToday).length;
  const bestStreak = habits.reduce((acc, h) => Math.max(acc, h.longestStreak), 0);

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Habit Tracker & Streaks
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Build lasting daily and weekly routines and monitor your 7-day consistency.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setShowForm((s) => !s)}>
          <Plus size={16} />
          <span>{showForm ? 'Close Form' : 'New Habit'}</span>
        </Button>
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

      {/* Summary Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Completed Today</p>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '4px', color: 'var(--success)' }}>
                {loading ? <Skeleton width="50px" height="28px" /> : `${completedCount} / ${habits.length}`}
              </h3>
            </div>
            <CheckCircle2 size={24} color="var(--success)" />
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Active Habits</p>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '4px' }}>
                {loading ? <Skeleton width="40px" height="28px" /> : habits.length}
              </h3>
            </div>
            <Repeat size={24} color="var(--primary)" />
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>All-Time Best Streak</p>
              <h3 style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '4px', color: 'var(--warning)' }}>
                {loading ? <Skeleton width="50px" height="28px" /> : `${bestStreak}`}
              </h3>
            </div>
            <Trophy size={24} color="var(--warning)" />
          </div>
        </Card>
      </div>

      {/* Create Habit Form */}
      {showForm && (
        <Card title="Create New Habit">
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  Habit Title *
                </label>
                <input
                  required
                  type="text"
                  placeholder="e.g., Morning Workout or Read 20 Pages"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                  Frequency
                </label>
                <select
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as HabitFrequency)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                  }}
                >
                  <option value={HabitFrequency.DAILY}>Daily</option>
                  <option value={HabitFrequency.WEEKLY}>Weekly</option>
                </select>
              </div>

              {frequency === HabitFrequency.WEEKLY && (
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                    Times per Week
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={targetPerPeriod}
                    onChange={(e) => setTargetPerPeriod(Math.max(1, Math.min(7, Number(e.target.value) || 1)))}
                    style={{
                      width: '100%',
                      padding: '9px 12px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-primary)',
                    }}
                  />
                </div>
              )}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '4px' }}>
                Description (Optional)
              </label>
              <input
                type="text"
                placeholder="Cue, goal, or reminder..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-primary)',
                }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Color:</span>
                {COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setColor(swatch)}
                    style={{
                      width: '24px',
                      height: '24px',
                      borderRadius: '50%',
                      backgroundColor: swatch,
                      border: color === swatch ? '3px solid var(--text-primary)' : '2px solid transparent',
                    }}
                  />
                ))}
              </div>
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? 'Creating...' : 'Save Habit'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Habits List */}
      {loading ? (
        <Skeleton height="160px" />
      ) : habits.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: '16px' }}>
          {habits.map((h) => {
            const recentSet = new Set(h.recentDates);
            return (
              <Card key={h.id}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', flex: 1 }}>
                    <button
                      type="button"
                      onClick={() => handleToggleToday(h)}
                      aria-label={`Check in ${h.title}`}
                      style={{ marginTop: '2px', color: h.completedToday ? h.color : 'var(--text-muted)' }}
                    >
                      {h.completedToday ? <CheckCircle2 size={24} color={h.color} /> : <Circle size={24} />}
                    </button>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{h.title}</h3>
                        <Badge variant="primary">
                          {h.frequency === HabitFrequency.WEEKLY
                            ? `${h.periodCompletions}/${h.targetPerPeriod} this wk`
                            : 'Daily'}
                        </Badge>
                      </div>
                      {h.description && (
                        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                          {h.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    aria-label="Delete habit"
                    onClick={() => handleDelete(h.id)}
                    style={{ color: 'var(--text-muted)', padding: '4px' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>

                {/* Streak & 7-day dots */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginTop: '16px',
                    paddingTop: '12px',
                    borderTop: '1px solid var(--border-color)',
                    gap: '12px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.82rem', fontWeight: 700, color: '#f59e0b' }}>
                      <Flame size={15} />
                      {h.currentStreak} {h.frequency === HabitFrequency.WEEKLY ? 'wk' : 'd'} streak
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Best: {h.longestStreak} • Total: {h.totalCompletions}
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: '4px' }} title="Last 7 days">
                    {last7Days.map((day) => {
                      const done = recentSet.has(day);
                      return (
                        <div
                          key={day}
                          title={day}
                          style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '3px',
                            backgroundColor: done ? h.color : 'var(--bg-secondary)',
                            border: '1px solid var(--border-color)',
                          }}
                        />
                      );
                    })}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 16px' }}>
            <Flame size={36} color="var(--primary)" style={{ margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>No Habits Tracked Yet</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '6px' }}>
              Create your first daily or weekly habit to start building streaks.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
};

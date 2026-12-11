import React, { useState, useEffect, useCallback } from 'react';
import {
  GoalStatus,
  type GoalResponse,
} from '@personal-ai-assistant/shared';
import { apiClient } from '../lib/api-client';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  Target,
  Plus,
  CheckCircle2,
  Circle,
  Trash2,
  Flag,
} from 'lucide-react';

export const Goals: React.FC = () => {
  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [statusFilter, setStatusFilter] = useState<'ALL' | GoalStatus>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Personal');
  const [description, setDescription] = useState('');
  const [milestonesText, setMilestonesText] = useState('');
  const [creating, setCreating] = useState(false);

  // Inline milestone add state
  const [newMilestoneMap, setNewMilestoneMap] = useState<Record<string, string>>({});

  const fetchGoals = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.goals.list(
        statusFilter === 'ALL' ? undefined : { status: statusFilter }
      );
      setGoals(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setError(err.message || 'Failed to load goals');
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const handleCreateGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      setCreating(true);
      const milestones = milestonesText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .map((mTitle) => ({ title: mTitle }));

      await apiClient.goals.create({
        title: title.trim(),
        category: category.trim() || 'Personal',
        description: description.trim() || undefined,
        milestones,
      });
      setTitle('');
      setDescription('');
      setMilestonesText('');
      setShowForm(false);
      await fetchGoals();
    } catch (err: any) {
      setError(err.message || 'Failed to create goal');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleMilestone = async (goalId: string, milestoneId: string, current: boolean) => {
    try {
      await apiClient.goals.updateMilestone(goalId, milestoneId, { isCompleted: !current });
      await fetchGoals();
    } catch (err: any) {
      setError(err.message || 'Failed to update milestone');
    }
  };

  const handleAddMilestone = async (goalId: string) => {
    const text = (newMilestoneMap[goalId] || '').trim();
    if (!text) return;
    try {
      await apiClient.goals.addMilestone(goalId, { title: text });
      setNewMilestoneMap((prev) => ({ ...prev, [goalId]: '' }));
      await fetchGoals();
    } catch (err: any) {
      setError(err.message || 'Failed to add milestone');
    }
  };

  const handleDeleteGoal = async (goalId: string) => {
    try {
      await apiClient.goals.delete(goalId);
      await fetchGoals();
    } catch (err: any) {
      setError(err.message || 'Failed to delete goal');
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Goals & Milestones
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Break big objectives into trackable milestones and monitor completion automatically.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setShowForm((s) => !s)}>
          <Plus size={16} />
          <span>{showForm ? 'Close Form' : 'New Goal'}</span>
        </Button>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}

      {showForm && (
        <Card title="Set a New Goal">
          <form onSubmit={handleCreateGoal} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
              <input
                required
                type="text"
                placeholder="Goal Title * (e.g., Launch SaaS MVP)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              />
              <input
                type="text"
                placeholder="Category (e.g., Career, Health)"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              />
            </div>

            <input
              type="text"
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
            />

            <textarea
              rows={3}
              placeholder="Initial milestones (one per line, optional)"
              value={milestonesText}
              onChange={(e) => setMilestonesText(e.target.value)}
              style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" disabled={creating}>
                {creating ? 'Creating...' : 'Save Goal'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filter pills */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {(['ALL', GoalStatus.ACTIVE, GoalStatus.COMPLETED, GoalStatus.PAUSED] as const).map((st) => (
          <Button
            key={st}
            size="sm"
            variant={statusFilter === st ? 'primary' : 'secondary'}
            onClick={() => setStatusFilter(st)}
          >
            {st}
          </Button>
        ))}
      </div>

      {/* Goals Grid */}
      {loading ? (
        <Skeleton height="180px" />
      ) : goals.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '16px' }}>
          {goals.map((g) => (
            <Card key={g.id}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <Badge variant={g.status === GoalStatus.COMPLETED ? 'success' : 'primary'}>
                      {g.status}
                    </Badge>
                    <Badge variant="neutral">{g.category}</Badge>
                  </div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '8px' }}>{g.title}</h3>
                  {g.description && (
                    <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                      {g.description}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="Delete goal"
                  onClick={() => handleDeleteGoal(g.id)}
                  style={{ color: 'var(--text-muted)', padding: '4px' }}
                >
                  <Trash2 size={16} />
                </button>
              </div>

              {/* Progress Bar */}
              <div style={{ marginTop: '14px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: '6px' }}>
                  <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                    Progress ({g.completedMilestones}/{g.totalMilestones} milestones)
                  </span>
                  <span style={{ fontWeight: 700, color: g.color }}>{g.progressPercent}%</span>
                </div>
                <div style={{ height: '8px', borderRadius: '9999px', backgroundColor: 'var(--bg-secondary)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${g.progressPercent}%`,
                      height: '100%',
                      backgroundColor: g.progressPercent === 100 ? 'var(--success)' : g.color,
                      transition: 'width 0.3s ease',
                    }}
                  />
                </div>
              </div>

              {/* Milestones List */}
              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {g.milestones.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleToggleMilestone(g.id, m.id, m.isCompleted)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      textAlign: 'left',
                      padding: '6px 8px',
                      borderRadius: 'var(--radius-sm)',
                      backgroundColor: 'var(--bg-primary)',
                      border: '1px solid var(--border-color)',
                    }}
                  >
                    {m.isCompleted ? (
                      <CheckCircle2 size={16} color="var(--success)" />
                    ) : (
                      <Circle size={16} color="var(--text-muted)" />
                    )}
                    <span
                      style={{
                        fontSize: '0.85rem',
                        textDecoration: m.isCompleted ? 'line-through' : 'none',
                        color: m.isCompleted ? 'var(--text-muted)' : 'var(--text-primary)',
                      }}
                    >
                      {m.title}
                    </span>
                  </button>
                ))}
              </div>

              {/* Add Milestone Input */}
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <input
                  type="text"
                  placeholder="Add milestone..."
                  value={newMilestoneMap[g.id] || ''}
                  onChange={(e) =>
                    setNewMilestoneMap((prev) => ({ ...prev, [g.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMilestone(g.id);
                    }
                  }}
                  style={{
                    flex: 1,
                    padding: '6px 10px',
                    fontSize: '0.84rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-color)',
                    backgroundColor: 'var(--bg-primary)',
                  }}
                />
                <Button size="sm" variant="secondary" onClick={() => handleAddMilestone(g.id)}>
                  <Flag size={13} />
                  <span>Add</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 16px' }}>
            <Target size={36} color="var(--primary)" style={{ margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>No Goals Found</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '6px' }}>
              Set your first long-term goal and add milestones to track your progress.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
};

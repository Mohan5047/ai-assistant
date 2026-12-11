import React, { useState, useEffect, useCallback } from 'react';
import {
  NoteCategory,
  type NoteResponse,
} from '@personal-ai-assistant/shared';
import { apiClient } from '../lib/api-client';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Skeleton } from '../components/ui/Skeleton';
import {
  StickyNote,
  Plus,
  Pin,
  Trash2,
  Sparkles,
  Search,
  BookOpen,
} from 'lucide-react';

const CATEGORIES: Array<{ value: 'ALL' | NoteCategory; label: string }> = [
  { value: 'ALL', label: 'All' },
  { value: NoteCategory.GENERAL, label: 'General' },
  { value: NoteCategory.JOURNAL, label: 'Journal' },
  { value: NoteCategory.IDEA, label: 'Ideas' },
  { value: NoteCategory.MEETING, label: 'Meetings' },
];

export const Notes: React.FC = () => {
  const [notes, setNotes] = useState<NoteResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NoteCategory>('ALL');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Composer state
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<NoteCategory>(NoteCategory.GENERAL);
  const [tagsInput, setTagsInput] = useState('');
  const [mood, setMood] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchNotes = useCallback(async () => {
    try {
      setError(null);
      const res = await apiClient.notes.list({
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        search: search.trim() || undefined,
        limit: 50,
      });
      const items = Array.isArray(res) ? res : (res as any)?.data ?? [];
      setNotes(items);
    } catch (err: any) {
      setError(err.message || 'Failed to load notes');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, search]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    try {
      setSaving(true);
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await apiClient.notes.create({
        title: title.trim(),
        content: content.trim(),
        category,
        tags,
        mood: mood.trim() || undefined,
      });
      setTitle('');
      setContent('');
      setTagsInput('');
      setMood('');
      setShowComposer(false);
      await fetchNotes();
    } catch (err: any) {
      setError(err.message || 'Failed to save note');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: NoteResponse) => {
    try {
      await apiClient.notes.update(note.id, { isPinned: !note.isPinned });
      await fetchNotes();
    } catch (err: any) {
      setError(err.message || 'Failed to update note');
    }
  };

  const handleExtractTasks = async (note: NoteResponse) => {
    try {
      setFeedback(null);
      const res = await apiClient.notes.extractTasks(note.id);
      setFeedback(res.summary);
      window.dispatchEvent(new Event('assistant:data-refresh'));
    } catch (err: any) {
      setError(err.message || 'Failed to extract tasks');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiClient.notes.delete(id);
      await fetchNotes();
    } catch (err: any) {
      setError(err.message || 'Failed to delete note');
    }
  };

  return (
    <div style={{ maxWidth: '1150px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '16px' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.02em' }}>
            Quick Notes & Journal
          </h1>
          <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '4px' }}>
            Capture ideas, meeting notes, and daily reflections — extract "- [ ] ..." or "TODO:" items directly into Tasks.
          </p>
        </div>

        <Button variant="primary" size="sm" onClick={() => setShowComposer((s) => !s)}>
          <Plus size={16} />
          <span>{showComposer ? 'Close Editor' : 'New Note'}</span>
        </Button>
      </div>

      {error && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--danger-light)', color: 'var(--danger)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem' }}>
          {error}
        </div>
      )}

      {feedback && (
        <div style={{ padding: '12px 16px', backgroundColor: 'var(--success-light)', color: 'var(--success)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', fontWeight: 500 }}>
          {feedback}
        </div>
      )}

      {/* Composer */}
      {showComposer && (
        <Card title="Write Note or Journal Entry">
          <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px' }}>
              <input
                required
                type="text"
                placeholder="Note Title *"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as NoteCategory)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              >
                <option value={NoteCategory.GENERAL}>General Note</option>
                <option value={NoteCategory.JOURNAL}>Journal Entry</option>
                <option value={NoteCategory.IDEA}>Idea</option>
                <option value={NoteCategory.MEETING}>Meeting Notes</option>
              </select>
              <input
                type="text"
                placeholder="Tags (comma-separated)"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
              />
              {category === NoteCategory.JOURNAL && (
                <input
                  type="text"
                  placeholder="Mood (e.g., Focused, Calm)"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  style={{ padding: '9px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)' }}
                />
              )}
            </div>

            <textarea
              required
              rows={5}
              placeholder="Write your thoughts or add lines like '- [ ] Follow up with design team' to auto-extract tasks..."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              style={{ padding: '10px 12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-primary)', resize: 'vertical' }}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Note'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Search & Category Filter */}
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
          {CATEGORIES.map((cat) => (
            <Button
              key={cat.value}
              size="sm"
              variant={categoryFilter === cat.value ? 'primary' : 'secondary'}
              onClick={() => setCategoryFilter(cat.value)}
            >
              {cat.label}
            </Button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '240px' }}>
          <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            type="text"
            placeholder="Search notes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', padding: '8px 12px 8px 32px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-surface)' }}
          />
        </div>
      </div>

      {/* Notes Grid */}
      {loading ? (
        <Skeleton height="180px" />
      ) : notes.length > 0 ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
          {notes.map((n) => (
            <Card key={n.id} style={{ borderColor: n.isPinned ? 'var(--primary)' : 'var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <Badge variant={n.category === NoteCategory.JOURNAL ? 'warning' : 'primary'}>
                      {n.category}
                    </Badge>
                    {n.mood && <Badge variant="success">{n.mood}</Badge>}
                    {n.isPinned && <Badge variant="primary">Pinned</Badge>}
                  </div>
                  <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '8px' }}>{n.title}</h3>
                </div>

                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    type="button"
                    aria-label="Pin note"
                    onClick={() => handleTogglePin(n)}
                    style={{ padding: '4px', color: n.isPinned ? 'var(--primary)' : 'var(--text-muted)' }}
                  >
                    <Pin size={16} />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete note"
                    onClick={() => handleDelete(n.id)}
                    style={{ padding: '4px', color: 'var(--text-muted)' }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', marginTop: '10px', whiteSpace: 'pre-line', lineHeight: 1.55 }}>
                {n.content}
              </p>

              {n.tags.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '12px' }}>
                  {n.tags.map((tag) => (
                    <span
                      key={tag}
                      style={{
                        fontSize: '0.72rem',
                        padding: '2px 8px',
                        borderRadius: '9999px',
                        backgroundColor: 'var(--bg-secondary)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginTop: '14px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {n.entryDate || new Date(n.updatedAt).toLocaleDateString()}
                </span>
                <Button size="sm" variant="secondary" onClick={() => handleExtractTasks(n)}>
                  <Sparkles size={13} />
                  <span>Extract Tasks</span>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <div style={{ textAlign: 'center', padding: '32px 16px' }}>
            {categoryFilter === NoteCategory.JOURNAL ? (
              <BookOpen size={36} color="var(--primary)" style={{ margin: '0 auto 12px' }} />
            ) : (
              <StickyNote size={36} color="var(--primary)" style={{ margin: '0 auto 12px' }} />
            )}
            <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>No Notes Found</h3>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '6px' }}>
              Create a quick note or journal entry to keep your thoughts organized.
            </p>
          </div>
        </Card>
      )}
    </div>
  );
};

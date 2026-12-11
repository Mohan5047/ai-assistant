import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NoteCategory, type NoteResponse } from '@personal-ai-assistant/shared';
import { useTheme } from '../src/context/ThemeContext';
import { apiClient } from '../src/lib/api-client';
import { Header } from '../src/components/ui/Header';
import { Card } from '../src/components/ui/Card';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';

const CATEGORIES: Array<'ALL' | NoteCategory> = [
  'ALL',
  NoteCategory.GENERAL,
  NoteCategory.JOURNAL,
  NoteCategory.IDEA,
  NoteCategory.MEETING,
];

export default function NotesScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [notes, setNotes] = useState<NoteResponse[]>([]);
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | NoteCategory>('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<NoteCategory>(NoteCategory.GENERAL);
  const [saving, setSaving] = useState(false);

  const fetchNotes = useCallback(async () => {
    try {
      const res = await apiClient.notes.list({
        category: categoryFilter === 'ALL' ? undefined : categoryFilter,
        search: search.trim() || undefined,
        limit: 50,
      });
      const items = Array.isArray(res) ? res : (res as any)?.data ?? [];
      setNotes(items);
    } catch (err) {
      console.warn('Failed to fetch notes:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [categoryFilter, search]);

  useEffect(() => {
    fetchNotes();
  }, [fetchNotes]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotes();
  };

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) {
      Alert.alert('Validation', 'Please enter both title and content.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.notes.create({
        title: title.trim(),
        content: content.trim(),
        category,
      });
      setTitle('');
      setContent('');
      setShowAdd(false);
      fetchNotes();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save note.');
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePin = async (note: NoteResponse) => {
    await apiClient.notes.update(note.id, { isPinned: !note.isPinned });
    fetchNotes();
  };

  const handleExtractTasks = async (note: NoteResponse) => {
    try {
      const res = await apiClient.notes.extractTasks(note.id);
      Alert.alert('Task Extraction', res.summary);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not extract tasks.');
    }
  };

  const handleDelete = (note: NoteResponse) => {
    Alert.alert('Delete Note', `Delete "${note.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await apiClient.notes.delete(note.id);
          fetchNotes();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Notes & Journal"
        canGoBack
        onBackPress={() => router.back()}
        rightAction={
          <Button
            title={showAdd ? 'Cancel' : '+ New'}
            size="sm"
            variant={showAdd ? 'outline' : 'primary'}
            onPress={() => setShowAdd((s) => !s)}
          />
        }
      />

      {/* Search */}
      <View style={[styles.searchBox, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          placeholder="Search notes..."
          placeholderTextColor={colors.textMuted}
          value={search}
          onChangeText={setSearch}
          style={[styles.searchInput, { color: colors.text }]}
        />
      </View>

      {/* Category Pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catRow}>
        {CATEGORIES.map((c) => {
          const active = categoryFilter === c;
          return (
            <TouchableOpacity
              key={c}
              onPress={() => setCategoryFilter(c)}
              style={[
                styles.catPill,
                { backgroundColor: active ? colors.primary : colors.surfaceSubtle },
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : colors.textSecondary }}>
                {c}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {showAdd && (
          <Card style={styles.formCard}>
            <Input label="Title" placeholder="Quick thought or daily journal" value={title} onChangeText={setTitle} />
            <Input
              label="Content"
              placeholder="Write note or '- [ ] Task item'..."
              value={content}
              onChangeText={setContent}
              multiline
              numberOfLines={4}
              style={{ height: 90, textAlignVertical: 'top' }}
            />
            <View style={styles.catPicker}>
              {[NoteCategory.GENERAL, NoteCategory.JOURNAL, NoteCategory.IDEA].map((c) => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setCategory(c)}
                  style={[
                    styles.catMini,
                    { backgroundColor: category === c ? colors.primaryLight : colors.surfaceSubtle },
                  ]}
                >
                  <Text style={{ fontSize: 11, fontWeight: '700', color: category === c ? colors.primary : colors.textSecondary }}>
                    {c}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Button title="Save Note" onPress={handleCreate} loading={saving} />
          </Card>
        )}

        {loading && !refreshing ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : notes.length > 0 ? (
          notes.map((n) => (
            <Card key={n.id} style={styles.noteCard}>
              <View style={styles.noteHeader}>
                <View style={styles.badgeGroup}>
                  <Badge label={n.category} variant={n.category === NoteCategory.JOURNAL ? 'warning' : 'info'} size="sm" />
                  {n.isPinned && <Badge label="Pinned" variant="success" size="sm" />}
                </View>
                <View style={styles.iconActions}>
                  <TouchableOpacity onPress={() => handleTogglePin(n)} style={{ padding: 4 }}>
                    <Ionicons name={n.isPinned ? 'pin' : 'pin-outline'} size={18} color={n.isPinned ? colors.primary : colors.textMuted} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => handleDelete(n)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>
              </View>

              <Text style={[styles.noteTitle, { color: colors.text }]}>{n.title}</Text>
              <Text style={[styles.noteBody, { color: colors.textSecondary }]}>{n.content}</Text>

              <View style={[styles.noteFooter, { borderTopColor: colors.border }]}>
                <Text style={{ fontSize: 11, color: colors.textMuted }}>
                  {n.entryDate || new Date(n.updatedAt).toLocaleDateString()}
                </Text>
                <Button title="Extract Tasks" size="sm" variant="outline" onPress={() => handleExtractTasks(n)} />
              </View>
            </Card>
          ))
        ) : (
          <EmptyState
            icon="document-text-outline"
            title="No Notes Yet"
            description="Capture quick thoughts, meeting summaries, or daily journal reflections."
            actionTitle="+ Write Note"
            onAction={() => setShowAdd(true)}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 46, borderBottomWidth: 1 },
  searchInput: { flex: 1, marginLeft: 8, fontSize: 14 },
  catRow: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, height: 52 },
  catPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 14, justifyContent: 'center' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  formCard: { padding: 16, marginBottom: 16 },
  catPicker: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  catMini: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  noteCard: { padding: 14, marginBottom: 12 },
  noteHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badgeGroup: { flexDirection: 'row', gap: 6 },
  iconActions: { flexDirection: 'row', gap: 8 },
  noteTitle: { fontSize: 16, fontWeight: '700', marginBottom: 6 },
  noteBody: { fontSize: 13, lineHeight: 19 },
  noteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, paddingTop: 10, borderTopWidth: 1 },
});

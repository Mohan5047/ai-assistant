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
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { HabitFrequency, type HabitResponse } from '@personal-ai-assistant/shared';
import { useTheme } from '../src/context/ThemeContext';
import { apiClient } from '../src/lib/api-client';
import { Header } from '../src/components/ui/Header';
import { Card } from '../src/components/ui/Card';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';

function getLast7Days(): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

export default function HabitsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [habits, setHabits] = useState<HabitResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [frequency, setFrequency] = useState<HabitFrequency>(HabitFrequency.DAILY);
  const [saving, setSaving] = useState(false);

  const fetchHabits = useCallback(async () => {
    try {
      const res = await apiClient.habits.list({ includeArchived: false });
      setHabits(Array.isArray(res) ? res : []);
    } catch (err) {
      console.warn('Failed to fetch habits:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchHabits();
  }, [fetchHabits]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHabits();
  };

  const handleCreate = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Please enter a habit title.');
      return;
    }
    setSaving(true);
    try {
      await apiClient.habits.create({
        title: title.trim(),
        frequency,
        targetPerPeriod: 1,
      });
      setTitle('');
      setShowAdd(false);
      fetchHabits();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not create habit.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleToday = async (habit: HabitResponse) => {
    try {
      if (habit.completedToday) {
        await apiClient.habits.undoCheckIn(habit.id);
      } else {
        await apiClient.habits.checkIn(habit.id);
      }
      fetchHabits();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to check in.');
    }
  };

  const handleDelete = (habit: HabitResponse) => {
    Alert.alert('Delete Habit', `Remove "${habit.title}" and its streak logs?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await apiClient.habits.delete(habit.id);
          fetchHabits();
        },
      },
    ]);
  };

  const last7 = getLast7Days();

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Habit Tracker"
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

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {showAdd && (
          <Card style={styles.formCard}>
            <Input
              label="Habit Title"
              placeholder="e.g., Meditate 10 min"
              value={title}
              onChangeText={setTitle}
            />
            <View style={styles.freqRow}>
              {[HabitFrequency.DAILY, HabitFrequency.WEEKLY].map((f) => {
                const active = frequency === f;
                return (
                  <TouchableOpacity
                    key={f}
                    onPress={() => setFrequency(f)}
                    style={[
                      styles.freqBtn,
                      {
                        backgroundColor: active ? colors.primary : colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: active ? '#FFFFFF' : colors.textSecondary,
                      }}
                    >
                      {f}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Button title="Create Habit" onPress={handleCreate} loading={saving} />
          </Card>
        )}

        {loading && !refreshing ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : habits.length > 0 ? (
          habits.map((h) => {
            const recentSet = new Set(h.recentDates);
            return (
              <Card key={h.id} style={styles.habitCard}>
                <View style={styles.habitTop}>
                  <TouchableOpacity style={styles.checkBtn} onPress={() => handleToggleToday(h)}>
                    <Ionicons
                      name={h.completedToday ? 'checkmark-circle' : 'ellipse-outline'}
                      size={26}
                      color={h.completedToday ? h.color : colors.primary}
                    />
                  </TouchableOpacity>

                  <View style={{ flex: 1 }}>
                    <Text style={[styles.habitTitle, { color: colors.text }]}>{h.title}</Text>
                    <View style={styles.metaRow}>
                      <Badge label={h.frequency} variant="info" size="sm" />
                      <View style={styles.streakTag}>
                        <Ionicons name="flame" size={14} color="#F59E0B" />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: '#F59E0B' }}>
                          {h.currentStreak}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11, color: colors.textMuted }}>
                        Best {h.longestStreak}
                      </Text>
                    </View>
                  </View>

                  <TouchableOpacity onPress={() => handleDelete(h)} style={{ padding: 4 }}>
                    <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.dotsRow, { borderTopColor: colors.border }]}>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>Last 7 days</Text>
                  <View style={styles.dotsGroup}>
                    {last7.map((d) => (
                      <View
                        key={d}
                        style={[
                          styles.dot,
                          {
                            backgroundColor: recentSet.has(d) ? h.color : colors.surfaceSubtle,
                            borderColor: colors.border,
                          },
                        ]}
                      />
                    ))}
                  </View>
                </View>
              </Card>
            );
          })
        ) : (
          <EmptyState
            icon="flame-outline"
            title="No Habits Yet"
            description="Start building daily or weekly routines to track your consistency."
            actionTitle="+ Create Habit"
            onAction={() => setShowAdd(true)}
          />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 40 },
  formCard: { padding: 16, marginBottom: 16 },
  freqRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  freqBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  habitCard: { padding: 14, marginBottom: 10 },
  habitTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  checkBtn: { padding: 2 },
  habitTitle: { fontSize: 16, fontWeight: '700' },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  streakTag: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  dotsGroup: { flexDirection: 'row', gap: 5 },
  dot: { width: 12, height: 12, borderRadius: 3, borderWidth: 1 },
});

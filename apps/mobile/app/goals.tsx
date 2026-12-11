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
import { GoalStatus, type GoalResponse } from '@personal-ai-assistant/shared';
import { useTheme } from '../src/context/ThemeContext';
import { apiClient } from '../src/lib/api-client';
import { Header } from '../src/components/ui/Header';
import { Card } from '../src/components/ui/Card';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';
import { EmptyState } from '../src/components/ui/EmptyState';

export default function GoalsScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [goals, setGoals] = useState<GoalResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Personal');
  const [milestonesInput, setMilestonesInput] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchGoals = useCallback(async () => {
    try {
      const res = await apiClient.goals.list();
      setGoals(Array.isArray(res) ? res : []);
    } catch (err) {
      console.warn('Failed to fetch goals:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchGoals();
  };

  const handleCreateGoal = async () => {
    if (!title.trim()) {
      Alert.alert('Validation', 'Please enter a goal title.');
      return;
    }
    setSaving(true);
    try {
      const milestones = milestonesInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((mTitle) => ({ title: mTitle }));

      await apiClient.goals.create({
        title: title.trim(),
        category: category.trim() || 'Personal',
        milestones,
      });
      setTitle('');
      setMilestonesInput('');
      setShowAdd(false);
      fetchGoals();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not create goal.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMilestone = async (goalId: string, milestoneId: string, isCompleted: boolean) => {
    await apiClient.goals.updateMilestone(goalId, milestoneId, { isCompleted: !isCompleted });
    fetchGoals();
  };

  const handleDeleteGoal = (goal: GoalResponse) => {
    Alert.alert('Delete Goal', `Delete "${goal.title}" and all its milestones?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await apiClient.goals.delete(goal.id);
          fetchGoals();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Goals & Milestones"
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
            <Input label="Goal Title" placeholder="e.g., Run 5K" value={title} onChangeText={setTitle} />
            <Input label="Category" placeholder="Personal / Health / Work" value={category} onChangeText={setCategory} />
            <Input
              label="Milestones (one per line)"
              placeholder={'Run 1K\nRun 3K\nRace Day'}
              value={milestonesInput}
              onChangeText={setMilestonesInput}
              multiline
              numberOfLines={3}
              style={{ height: 76, textAlignVertical: 'top' }}
            />
            <Button title="Create Goal" onPress={handleCreateGoal} loading={saving} />
          </Card>
        )}

        {loading && !refreshing ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
        ) : goals.length > 0 ? (
          goals.map((g) => (
            <Card key={g.id} style={styles.goalCard}>
              <View style={styles.goalHeader}>
                <View style={styles.badgeRow}>
                  <Badge
                    label={g.status}
                    variant={g.status === GoalStatus.COMPLETED ? 'success' : 'info'}
                    size="sm"
                  />
                  <Badge label={g.category} variant="default" size="sm" />
                </View>
                <TouchableOpacity onPress={() => handleDeleteGoal(g)} style={{ padding: 4 }}>
                  <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.goalTitle, { color: colors.text }]}>{g.title}</Text>

              {/* Progress Bar */}
              <View style={styles.progressSection}>
                <View style={styles.progressLabels}>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                    {g.completedMilestones}/{g.totalMilestones} milestones
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: g.color }}>
                    {g.progressPercent}%
                  </Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSubtle }]}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${g.progressPercent}%`,
                        backgroundColor: g.progressPercent === 100 ? '#10B981' : g.color,
                      },
                    ]}
                  />
                </View>
              </View>

              {/* Milestones */}
              {g.milestones.length > 0 && (
                <View style={styles.milestoneList}>
                  {g.milestones.map((m) => (
                    <TouchableOpacity
                      key={m.id}
                      style={[styles.milestoneRow, { borderColor: colors.border }]}
                      onPress={() => handleToggleMilestone(g.id, m.id, m.isCompleted)}
                    >
                      <Ionicons
                        name={m.isCompleted ? 'checkmark-circle' : 'ellipse-outline'}
                        size={20}
                        color={m.isCompleted ? '#10B981' : colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.milestoneText,
                          { color: m.isCompleted ? colors.textMuted : colors.text },
                          m.isCompleted ? { textDecorationLine: 'line-through' } : undefined,
                        ]}
                      >
                        {m.title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </Card>
          ))
        ) : (
          <EmptyState
            icon="trophy-outline"
            title="No Goals Set Yet"
            description="Set a long-term goal and track your progress milestone by milestone."
            actionTitle="+ Create Goal"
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
  goalCard: { padding: 16, marginBottom: 12 },
  goalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  badgeRow: { flexDirection: 'row', gap: 6 },
  goalTitle: { fontSize: 17, fontWeight: '700', marginBottom: 10 },
  progressSection: { marginBottom: 12 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: 4 },
  milestoneList: { gap: 8, marginTop: 4 },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  milestoneText: { fontSize: 13, flex: 1 },
});

import React, { useState, useEffect, useCallback, useMemo } from 'react';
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
import { useRouter, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  FocusMode,
  FocusSessionStatus,
  type FocusSessionResponse,
  type ProductivityAnalyticsResponse,
} from '@personal-ai-assistant/shared';
import { useTheme } from '../src/context/ThemeContext';
import { apiClient } from '../src/lib/api-client';
import { Header } from '../src/components/ui/Header';
import { Card } from '../src/components/ui/Card';
import { Badge } from '../src/components/ui/Badge';
import { Button } from '../src/components/ui/Button';
import { Input } from '../src/components/ui/Input';

interface ModePreset {
  mode: FocusMode;
  label: string;
  minutes: number;
}

const PRESETS: ModePreset[] = [
  { mode: FocusMode.POMODORO, label: 'Pomodoro', minutes: 25 },
  { mode: FocusMode.DEEP_WORK, label: 'Deep Work', minutes: 50 },
  { mode: FocusMode.SHORT_BREAK, label: 'Short Break', minutes: 5 },
  { mode: FocusMode.LONG_BREAK, label: 'Long Break', minutes: 15 },
];

function formatTimer(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export default function FocusScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ taskId?: string; taskTitle?: string }>();

  const [activeSession, setActiveSession] = useState<FocusSessionResponse | null>(null);
  const [sessions, setSessions] = useState<FocusSessionResponse[]>([]);
  const [analytics, setAnalytics] = useState<ProductivityAnalyticsResponse | null>(null);
  const [rangeDays, setRangeDays] = useState<number>(7);

  const [selectedMode, setSelectedMode] = useState<FocusMode>(FocusMode.POMODORO);
  const [plannedMinutes, setPlannedMinutes] = useState<number>(25);
  const [label, setLabel] = useState<string>(params.taskTitle || '');
  const [notes, setNotes] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(25 * 60);

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const fetchFocusData = useCallback(async () => {
    try {
      const [activeRes, sessionsRes, analyticsRes] = await Promise.all([
        apiClient.focus.getActive(),
        apiClient.focus.listSessions({ page: 1, limit: 10 }),
        apiClient.focus.getAnalytics(rangeDays),
      ]);
      setActiveSession(activeRes);
      const items = Array.isArray(sessionsRes)
        ? sessionsRes
        : (sessionsRes as any)?.data ?? [];
      setSessions(items);
      setAnalytics(analyticsRes);
    } catch (err: any) {
      console.warn('Failed to fetch focus data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [rangeDays]);

  useEffect(() => {
    fetchFocusData();
  }, [fetchFocusData]);

  useEffect(() => {
    if (!activeSession) {
      setRemainingSeconds(plannedMinutes * 60);
      return;
    }

    const updateTimer = () => {
      const endMs =
        new Date(activeSession.startedAt).getTime() +
        activeSession.plannedMinutes * 60 * 1000;
      setRemainingSeconds(Math.max(0, Math.floor((endMs - Date.now()) / 1000)));
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [activeSession, plannedMinutes]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchFocusData();
  };

  const handleStart = async () => {
    setSubmitting(true);
    try {
      const started = await apiClient.focus.start({
        mode: selectedMode,
        plannedMinutes,
        taskId: params.taskId || undefined,
        label: label.trim() || undefined,
      });
      setActiveSession(started);
      setNotes('');
      fetchFocusData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not start focus session.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (status: 'COMPLETED' | 'INTERRUPTED') => {
    if (!activeSession) return;
    setSubmitting(true);
    try {
      const elapsed = Math.round(
        (Date.now() - new Date(activeSession.startedAt).getTime()) / 60000
      );
      await apiClient.focus.complete(activeSession.id, {
        status,
        actualMinutes:
          status === 'COMPLETED'
            ? Math.max(1, Math.min(activeSession.plannedMinutes, elapsed || activeSession.plannedMinutes))
            : Math.max(0, elapsed),
        notes: notes.trim() || undefined,
      });
      setActiveSession(null);
      setNotes('');
      fetchFocusData();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not save focus session.');
    } finally {
      setSubmitting(false);
    }
  };

  const maxMinutes = useMemo(() => {
    if (!analytics?.dailyBreakdown?.length) return 30;
    return Math.max(30, ...analytics.dailyBreakdown.map((d) => d.focusMinutes));
  }, [analytics]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Focus & Analytics"
        canGoBack
        onBackPress={() => router.back()}
        rightAction={
          <View style={styles.rangeRow}>
            {[7, 14].map((d) => (
              <TouchableOpacity
                key={d}
                onPress={() => setRangeDays(d)}
                style={[
                  styles.rangePill,
                  {
                    backgroundColor: rangeDays === d ? colors.primary : colors.surfaceSubtle,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: rangeDays === d ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  {d}D
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Timer Card */}
        <Card style={styles.timerCard}>
          <View style={styles.timerHeader}>
            <Text style={[styles.cardHeading, { color: colors.text }]}>
              {activeSession ? 'Session In Progress' : 'Pomodoro & Deep Work'}
            </Text>
            <Badge
              label={activeSession ? 'RUNNING' : 'READY'}
              variant={activeSession ? 'success' : 'info'}
              size="sm"
            />
          </View>

          {/* Preset Pills */}
          <View style={styles.presetRow}>
            {PRESETS.map((p) => {
              const selected = (activeSession?.mode ?? selectedMode) === p.mode;
              return (
                <TouchableOpacity
                  key={p.mode}
                  disabled={!!activeSession}
                  onPress={() => {
                    setSelectedMode(p.mode);
                    setPlannedMinutes(p.minutes);
                    setRemainingSeconds(p.minutes * 60);
                  }}
                  style={[
                    styles.presetPill,
                    {
                      backgroundColor: selected ? colors.primaryLight : colors.surfaceSubtle,
                      borderColor: selected ? colors.primary : 'transparent',
                      opacity: activeSession && !selected ? 0.5 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '700',
                      color: selected ? colors.primary : colors.textSecondary,
                    }}
                  >
                    {p.label} ({p.minutes}m)
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Timer Readout */}
          <View style={[styles.clockRing, { borderColor: activeSession ? colors.success : colors.primary }]}>
            <Text style={[styles.clockText, { color: colors.text }]}>
              {formatTimer(remainingSeconds)}
            </Text>
            <Text style={[styles.clockSub, { color: colors.textSecondary }]} numberOfLines={1}>
              {activeSession
                ? activeSession.label || activeSession.taskTitle || activeSession.mode.replace('_', ' ')
                : `${plannedMinutes} min planned`}
            </Text>
          </View>

          {!activeSession ? (
            <>
              <Input
                label="Focus Label (Optional)"
                placeholder="What are you working on?"
                value={label}
                onChangeText={setLabel}
              />
              <Button
                title="Start Focus Session"
                icon={<Ionicons name="play" size={16} color="#FFFFFF" />}
                onPress={handleStart}
                loading={submitting}
                size="lg"
              />
            </>
          ) : (
            <>
              <Input
                label="Session Notes"
                placeholder="Reflection or progress note..."
                value={notes}
                onChangeText={setNotes}
              />
              <View style={styles.activeBtns}>
                <Button
                  title="Complete"
                  onPress={() => handleComplete('COMPLETED')}
                  loading={submitting}
                  style={{ flex: 1, marginRight: 6 }}
                />
                <Button
                  title="Stop Early"
                  variant="danger"
                  onPress={() => handleComplete('INTERRUPTED')}
                  loading={submitting}
                  style={{ flex: 1, marginLeft: 6 }}
                />
              </View>
            </>
          )}
        </Card>

        {/* Analytics KPI Grid */}
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          PRODUCTIVITY ANALYTICS ({rangeDays}D)
        </Text>

        {loading && !analytics ? (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginVertical: 20 }} />
        ) : (
          <>
            <View style={styles.kpiGrid}>
              <Card style={styles.kpiCard}>
                <Ionicons name="time-outline" size={20} color={colors.primary} />
                <Text style={[styles.kpiValue, { color: colors.text }]}>
                  {analytics?.totalFocusMinutes ?? 0}m
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>Total Focus</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <Ionicons name="flame-outline" size={20} color="#F59E0B" />
                <Text style={[styles.kpiValue, { color: '#F59E0B' }]}>
                  {analytics?.currentStreakDays ?? 0}d
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>Streak</Text>
              </Card>

              <Card style={styles.kpiCard}>
                <Ionicons name="checkmark-done-outline" size={20} color="#10B981" />
                <Text style={[styles.kpiValue, { color: '#10B981' }]}>
                  {analytics?.completionRate ?? 0}%
                </Text>
                <Text style={[styles.kpiLabel, { color: colors.textSecondary }]}>Completed</Text>
              </Card>
            </View>

            {/* Daily Bar Visualization */}
            <Card style={styles.chartCard}>
              <Text style={[styles.cardHeading, { color: colors.text, marginBottom: 14 }]}>
                Daily Focus Breakdown
              </Text>
              <View style={styles.barsRow}>
                {analytics?.dailyBreakdown.map((pt) => {
                  const pct = Math.round((pt.focusMinutes / maxMinutes) * 100);
                  return (
                    <View key={pt.date} style={styles.barCol}>
                      <Text style={[styles.barVal, { color: colors.textMuted }]}>
                        {pt.focusMinutes > 0 ? pt.focusMinutes : ''}
                      </Text>
                      <View
                        style={[
                          styles.barFill,
                          {
                            height: Math.max(4, (pct / 100) * 90),
                            backgroundColor:
                              pt.focusMinutes > 0 ? colors.primary : colors.border,
                          },
                        ]}
                      />
                      <Text style={[styles.barDate, { color: colors.textMuted }]}>
                        {pt.date.slice(8)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </Card>

            {/* Recent Sessions */}
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>RECENT SESSIONS</Text>
            {sessions.length > 0 ? (
              sessions.map((s) => (
                <Card key={s.id} style={styles.historyCard}>
                  <View style={styles.historyRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.historyTitle, { color: colors.text }]} numberOfLines={1}>
                        {s.label || s.taskTitle || s.mode.replace('_', ' ')}
                      </Text>
                      <Text style={[styles.historyMeta, { color: colors.textSecondary }]}>
                        {s.actualMinutes}/{s.plannedMinutes} min •{' '}
                        {new Date(s.startedAt).toLocaleDateString()}
                      </Text>
                    </View>
                    <Badge
                      label={s.status}
                      variant={
                        s.status === FocusSessionStatus.COMPLETED
                          ? 'success'
                          : s.status === FocusSessionStatus.ACTIVE
                          ? 'info'
                          : 'warning'
                      }
                      size="sm"
                    />
                  </View>
                </Card>
              ))
            ) : (
              <Card style={{ alignItems: 'center', paddingVertical: 20 }}>
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  No focus sessions recorded yet.
                </Text>
              </Card>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rangePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  timerCard: {
    padding: 18,
    marginBottom: 20,
  },
  timerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  cardHeading: {
    fontSize: 16,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  clockRing: {
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: 6,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  clockText: {
    fontSize: 36,
    fontWeight: '800',
  },
  clockSub: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
  activeBtns: {
    flexDirection: 'row',
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  kpiCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '800',
    marginTop: 4,
  },
  kpiLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  chartCard: {
    padding: 16,
    marginBottom: 18,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  barVal: {
    fontSize: 9,
    marginBottom: 3,
  },
  barFill: {
    width: 14,
    borderRadius: 4,
  },
  barDate: {
    fontSize: 10,
    marginTop: 4,
  },
  historyCard: {
    padding: 12,
    marginBottom: 8,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  historyMeta: {
    fontSize: 11,
    marginTop: 2,
  },
});

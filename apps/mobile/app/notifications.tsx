import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  ActivityIndicator,
  Alert,
  TouchableOpacity,
  RefreshControl,
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  DeliveryStatus,
  ReminderType,
  type NotificationPreferences,
  type ReminderResponse,
  type DeviceResponse,
  type TaskResponse,
  type EventResponse,
} from '@personal-ai-assistant/shared';
import { useAuth } from '../src/context/AuthContext';
import { useTheme } from '../src/context/ThemeContext';
import { apiClient } from '../src/lib/api-client';
import { Header } from '../src/components/ui/Header';
import { Card } from '../src/components/ui/Card';
import { Input } from '../src/components/ui/Input';
import { Button } from '../src/components/ui/Button';
import { Badge } from '../src/components/ui/Badge';

export default function NotificationsScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const router = useRouter();

  const [tab, setTab] = useState<'reminders' | 'preferences'>('reminders');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');
  const [reminders, setReminders] = useState<ReminderResponse[]>([]);
  const [devices, setDevices] = useState<DeviceResponse[]>([]);
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    email: true,
    push: true,
    reminderMinutesBefore: 15,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  // Quick Reminder Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [tasks, setTasks] = useState<TaskResponse[]>([]);
  const [events, setEvents] = useState<EventResponse[]>([]);
  const [targetKind, setTargetKind] = useState<'task' | 'event'>('task');
  const [selectedTargetId, setSelectedTargetId] = useState('');
  const [delayMinutes, setDelayMinutes] = useState<number>(60);
  const [creating, setCreating] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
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
      console.warn('Failed to load notification center:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  const openCreateModal = async () => {
    setCreateOpen(true);
    try {
      const [tkRes, evRes] = await Promise.all([
        apiClient.tasks.list({ limit: 20 }),
        apiClient.events.list({ limit: 20 }),
      ]);
      const activeTasks = (tkRes.data || []).filter((t) => t.status !== 'DONE' && t.status !== 'CANCELLED');
      setTasks(activeTasks);
      setEvents(evRes.data || []);
      if (activeTasks.length > 0) {
        setTargetKind('task');
        setSelectedTargetId(activeTasks[0]!.id);
      } else if (evRes.data?.length) {
        setTargetKind('event');
        setSelectedTargetId(evRes.data[0]!.id);
      }
    } catch (err) {
      console.warn('Failed to load tasks/events for reminder modal:', err);
    }
  };

  const handleCreateReminder = async () => {
    if (!selectedTargetId) {
      Alert.alert('Select Target', 'Please choose a task or event to attach the reminder to.');
      return;
    }
    setCreating(true);
    try {
      const scheduledAt = new Date(Date.now() + delayMinutes * 60 * 1000).toISOString();
      await apiClient.notifications.createReminder({
        taskId: targetKind === 'task' ? selectedTargetId : undefined,
        eventId: targetKind === 'event' ? selectedTargetId : undefined,
        type: ReminderType.BOTH,
        scheduledAt,
        timezone: user?.timezone || 'UTC',
      });
      setCreateOpen(false);
      await fetchAll();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create reminder.');
    } finally {
      setCreating(false);
    }
  };

  const handleSnooze = async (id: string, minutes: number) => {
    try {
      await apiClient.notifications.snoozeReminder(id, { minutes });
      await fetchAll();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to snooze reminder.');
    }
  };

  const handleDismiss = async (id: string) => {
    try {
      await apiClient.notifications.dismissReminder(id);
      await fetchAll();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to dismiss reminder.');
    }
  };

  const handleDeleteReminder = async (id: string) => {
    try {
      await apiClient.notifications.deleteReminder(id);
      await fetchAll();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to delete reminder.');
    }
  };

  const handleRemoveDevice = async (token: string) => {
    try {
      await apiClient.notifications.unregisterDevice(token);
      await fetchAll();
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to unregister device.');
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await apiClient.notifications.updatePreferences(prefs);
      setPrefs(updated);
      Alert.alert('Success', 'Notification preferences saved successfully.');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestPush = async () => {
    setTesting(true);
    try {
      const result = await apiClient.notifications.sendTestPush();
      Alert.alert(
        'Test Push Triggered',
        `Dispatched test notification to ${result.sent} active device(s).`
      );
    } catch (err: any) {
      Alert.alert('Notice', err.message || 'Failed to dispatch test notification.');
    } finally {
      setTesting(false);
    }
  };

  const getBadgeVariant = (status: DeliveryStatus) => {
    if (status === DeliveryStatus.SENT) return 'success' as const;
    if (status === DeliveryStatus.FAILED) return 'danger' as const;
    if (status === DeliveryStatus.CANCELLED) return 'default' as const;
    return 'info' as const;
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title="Notification Center"
        canGoBack
        onBackPress={() => router.back()}
        rightAction={
          tab === 'reminders' ? (
            <Button title="+ Remind" onPress={openCreateModal} size="sm" />
          ) : (
            <Button title="Save" onPress={handleSave} loading={saving} size="sm" />
          )
        }
      />

      {/* Segmented Switcher */}
      <View style={[styles.tabBar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            tab === 'reminders' ? { borderBottomColor: colors.primary, borderBottomWidth: 2 } : undefined,
          ]}
          onPress={() => setTab('reminders')}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: tab === 'reminders' ? colors.primary : colors.textSecondary },
            ]}
          >
            Reminders ({reminders.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[
            styles.tabBtn,
            tab === 'preferences' ? { borderBottomColor: colors.primary, borderBottomWidth: 2 } : undefined,
          ]}
          onPress={() => setTab('preferences')}
        >
          <Text
            style={[
              styles.tabLabel,
              { color: tab === 'preferences' ? colors.primary : colors.textSecondary },
            ]}
          >
            Preferences & Devices
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {tab === 'reminders' ? (
          <>
            {/* Status Filter Chips */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {(['ALL', DeliveryStatus.PENDING, DeliveryStatus.SENT, DeliveryStatus.CANCELLED] as const).map((st) => (
                <TouchableOpacity
                  key={st}
                  onPress={() => setStatusFilter(st)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: statusFilter === st ? colors.primary : colors.surface,
                      borderColor: statusFilter === st ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: statusFilter === st ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    {st}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {reminders.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Ionicons name="notifications-off-outline" size={32} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  No reminders found for this filter.
                </Text>
                <Button title="Schedule Reminder" onPress={openCreateModal} size="sm" style={{ marginTop: 12 }} />
              </Card>
            ) : (
              reminders.map((rem) => (
                <Card key={rem.id} style={styles.card}>
                  <View style={styles.remHeader}>
                    <Text style={[styles.remTitle, { color: colors.text }]} numberOfLines={1}>
                      {rem.targetTitle || (rem.eventId ? 'Event Reminder' : 'Task Reminder')}
                    </Text>
                    <Badge label={rem.deliveryStatus} variant={getBadgeVariant(rem.deliveryStatus)} size="sm" />
                  </View>

                  <Text style={[styles.remTime, { color: colors.textSecondary }]}>
                    {new Date(rem.scheduledAt).toLocaleString()} • {rem.type}
                  </Text>

                  {rem.failureReason && (
                    <Text style={{ color: colors.danger, fontSize: 12, marginTop: 4 }}>{rem.failureReason}</Text>
                  )}

                  <View style={styles.remActions}>
                    {rem.deliveryStatus !== DeliveryStatus.SENT && (
                      <>
                        <Button title="+15m" size="sm" variant="outline" onPress={() => handleSnooze(rem.id, 15)} />
                        <Button title="+1h" size="sm" variant="outline" onPress={() => handleSnooze(rem.id, 60)} />
                      </>
                    )}
                    {rem.deliveryStatus === DeliveryStatus.PENDING && (
                      <Button title="Dismiss" size="sm" variant="ghost" onPress={() => handleDismiss(rem.id)} />
                    )}
                    <TouchableOpacity onPress={() => handleDeleteReminder(rem.id)} style={{ padding: 6 }}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                </Card>
              ))
            )}
          </>
        ) : (
          <>
            {/* Delivery Channels */}
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>CHANNELS</Text>
            <Card style={styles.card}>
              <View style={[styles.row, { borderBottomColor: colors.border }]}>
                <View style={styles.rowTextCol}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>Push Notifications</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    Real-time reminders on your mobile device
                  </Text>
                </View>
                <Switch
                  value={prefs.push}
                  onValueChange={(val) => setPrefs({ ...prefs, push: val })}
                  trackColor={{ false: '#CBD5E1', true: colors.primary }}
                />
              </View>

              <View style={styles.row}>
                <View style={styles.rowTextCol}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>Email Reminders</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    Important schedule updates to your inbox
                  </Text>
                </View>
                <Switch
                  value={prefs.email}
                  onValueChange={(val) => setPrefs({ ...prefs, email: val })}
                  trackColor={{ false: '#CBD5E1', true: colors.primary }}
                />
              </View>
            </Card>

            {/* Quiet Hours */}
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>QUIET HOURS</Text>
            <Card style={styles.card}>
              <Text style={[styles.quietNote, { color: colors.textSecondary }]}>
                During quiet hours, push notifications will be silenced except for urgent alarms.
              </Text>

              <View style={styles.quietHoursRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Input
                    label="Start Time (HH:mm)"
                    placeholder="22:00"
                    value={prefs.quietHoursStart || '22:00'}
                    onChangeText={(val) => setPrefs({ ...prefs, quietHoursStart: val })}
                  />
                </View>
                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Input
                    label="End Time (HH:mm)"
                    placeholder="07:00"
                    value={prefs.quietHoursEnd || '07:00'}
                    onChangeText={(val) => setPrefs({ ...prefs, quietHoursEnd: val })}
                  />
                </View>
              </View>

              <Input
                label="Default Advance Notice (Minutes)"
                placeholder="15"
                keyboardType="number-pad"
                value={String(prefs.reminderMinutesBefore || 15)}
                onChangeText={(val) =>
                  setPrefs({ ...prefs, reminderMinutesBefore: parseInt(val, 10) || 15 })
                }
                helperText="Minutes before an event to receive your notification"
              />
            </Card>

            {/* Registered Devices */}
            <Text style={[styles.sectionHeading, { color: colors.textSecondary }]}>
              REGISTERED DEVICES ({devices.length})
            </Text>
            <Card style={styles.card}>
              {devices.length === 0 ? (
                <Text style={[styles.rowSub, { color: colors.textSecondary, marginBottom: 12 }]}>
                  No push tokens registered for this account yet.
                </Text>
              ) : (
                devices.map((dev) => (
                  <View key={dev.id} style={[styles.deviceRow, { borderBottomColor: colors.border }]}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', gap: 6, marginBottom: 4 }}>
                        <Badge label={dev.platform} variant="info" size="sm" />
                        <Badge label={dev.isActive ? 'Active' : 'Inactive'} variant={dev.isActive ? 'success' : 'default'} size="sm" />
                      </View>
                      <Text style={{ fontSize: 11, color: colors.textSecondary }} numberOfLines={1}>
                        {dev.token}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => handleRemoveDevice(dev.token)} style={{ padding: 6 }}>
                      <Ionicons name="trash-outline" size={18} color={colors.danger} />
                    </TouchableOpacity>
                  </View>
                ))
              )}

              <View style={[styles.testRow, { marginTop: 8 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: colors.text }]}>Test Push Notification</Text>
                  <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                    Verify that your device token is registered and active
                  </Text>
                </View>
                <Button
                  title="Send Test"
                  variant="outline"
                  size="sm"
                  loading={testing}
                  onPress={handleTestPush}
                />
              </View>
            </Card>

            <Button
              title="Save Preferences"
              onPress={handleSave}
              loading={saving}
              size="lg"
              style={{ marginTop: 8 }}
            />
          </>
        )}
      </ScrollView>

      {/* Schedule Reminder Modal */}
      <Modal visible={createOpen} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBody, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.text }]}>Schedule Quick Reminder</Text>

            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <Button
                title="Task"
                size="sm"
                variant={targetKind === 'task' ? 'primary' : 'outline'}
                onPress={() => {
                  setTargetKind('task');
                  setSelectedTargetId(tasks[0]?.id || '');
                }}
                style={{ flex: 1 }}
              />
              <Button
                title="Event"
                size="sm"
                variant={targetKind === 'event' ? 'primary' : 'outline'}
                onPress={() => {
                  setTargetKind('event');
                  setSelectedTargetId(events[0]?.id || '');
                }}
                style={{ flex: 1 }}
              />
            </View>

            <ScrollView style={{ maxHeight: 160, marginBottom: 12 }}>
              {(targetKind === 'task' ? tasks : events).map((item) => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => setSelectedTargetId(item.id)}
                  style={[
                    styles.selectOption,
                    {
                      borderColor: selectedTargetId === item.id ? colors.primary : colors.border,
                      backgroundColor: selectedTargetId === item.id ? colors.primaryLight : colors.background,
                    },
                  ]}
                >
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }} numberOfLines={1}>
                    {item.title}
                  </Text>
                </TouchableOpacity>
              ))}
              {(targetKind === 'task' ? tasks : events).length === 0 && (
                <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center', paddingVertical: 12 }}>
                  No {targetKind}s available to attach a reminder.
                </Text>
              )}
            </ScrollView>

            <Text style={[styles.rowTitle, { color: colors.text, marginBottom: 8 }]}>Remind In</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
              {[
                { label: '15m', val: 15 },
                { label: '1h', val: 60 },
                { label: '3h', val: 180 },
                { label: '24h', val: 1440 },
              ].map((opt) => (
                <Button
                  key={opt.val}
                  title={opt.label}
                  size="sm"
                  variant={delayMinutes === opt.val ? 'primary' : 'outline'}
                  onPress={() => setDelayMinutes(opt.val)}
                  style={{ flex: 1 }}
                />
              ))}
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button title="Cancel" variant="outline" onPress={() => setCreateOpen(false)} style={{ flex: 1 }} />
              <Button
                title="Schedule"
                variant="primary"
                loading={creating}
                onPress={handleCreateReminder}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '700',
  },
  chipRow: {
    gap: 8,
    paddingBottom: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionHeading: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
    marginTop: 12,
  },
  card: {
    padding: 16,
    marginBottom: 12,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyText: {
    fontSize: 13,
    marginTop: 8,
  },
  remHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  remTitle: {
    fontSize: 15,
    fontWeight: '700',
    flex: 1,
  },
  remTime: {
    fontSize: 12,
    marginTop: 4,
  },
  remActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  rowTextCol: {
    flex: 1,
    marginRight: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  quietNote: {
    fontSize: 12,
    marginBottom: 16,
    lineHeight: 18,
  },
  quietHoursRow: {
    flexDirection: 'row',
  },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalBody: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 14,
  },
  selectOption: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 6,
  },
});

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { apiClient } from '../lib/api-client';
import { Card } from '../components/ui/Card';
import { Input, Select } from '../components/ui/Input';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Modal } from '../components/ui/Modal';
import type {
  GoogleCalendarStatus,
  AuditEventResponse,
  AccountExportResponse,
} from '@personal-ai-assistant/shared';
import {
  Shield,
  LogOut,
  RefreshCw,
  CheckCircle,
  ExternalLink,
  Sun,
  Moon,
  Download,
  Trash2,
  Bell,
  History,
  AlertTriangle,
} from 'lucide-react';

const TIMEZONE_OPTIONS = [
  { value: 'UTC', label: 'UTC' },
  { value: 'America/New_York', label: 'Eastern Time (US & Canada)' },
  { value: 'America/Chicago', label: 'Central Time (US & Canada)' },
  { value: 'America/Denver', label: 'Mountain Time (US & Canada)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (US & Canada)' },
  { value: 'Europe/London', label: 'London, Edinburgh' },
  { value: 'Europe/Paris', label: 'Paris, Berlin, Rome' },
  { value: 'Asia/Tokyo', label: 'Tokyo, Osaka' },
  { value: 'Asia/Kolkata', label: 'India Standard Time' },
  { value: 'Asia/Singapore', label: 'Singapore' },
  { value: 'Australia/Sydney', label: 'Sydney, Melbourne' },
];

export const Settings: React.FC = () => {
  const { user, logout, refreshUser } = useAuth();
  const { theme, setTheme } = useTheme();

  // Profile Form
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [timezone, setTimezone] = useState(user?.timezone || 'UTC');
  const [language, setLanguage] = useState(user?.preferredLanguage || 'en');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Notification Preferences
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [pushNotifications, setPushNotifications] = useState(true);
  const [reminderOffset, setReminderOffset] = useState('15');
  const [notifSaving, setNotifSaving] = useState(false);
  const [notifSaved, setNotifSaved] = useState(false);

  // AI Preferences
  const [aiBriefingTime, setAiBriefingTime] = useState('08:00');
  const [aiTone, setAiTone] = useState('concise');

  // Google Calendar Connection
  const [calendarStatus, setCalendarStatus] = useState<GoogleCalendarStatus | null>(null);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [syncLoading, setSyncLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  // GDPR Data Export & Security Audit Log
  const [exporting, setExporting] = useState(false);
  const [exportSummary, setExportSummary] = useState<AccountExportResponse | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditEventResponse[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // Delete Account Modal
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setTimezone(user.timezone);
      setLanguage(user.preferredLanguage || 'en');
    }
  }, [user]);

  useEffect(() => {
    loadCalendarStatus();
    loadNotificationPrefs();
    loadAuditLogs();
  }, []);

  const loadNotificationPrefs = async () => {
    try {
      const prefs = await apiClient.notifications.getPreferences();
      setEmailNotifications(prefs.email);
      setPushNotifications(prefs.push);
      setReminderOffset(String(prefs.reminderMinutesBefore || 15));
    } catch (err) {
      console.error('Failed to load notification preferences', err);
    }
  };

  const loadAuditLogs = async () => {
    try {
      setAuditLoading(true);
      const logs = await apiClient.auth.getAuditLogs(25);
      setAuditLogs(logs);
    } catch (err) {
      console.error('Failed to load security audit logs', err);
    } finally {
      setAuditLoading(false);
    }
  };

  const loadCalendarStatus = async () => {
    try {
      setCalendarLoading(true);
      const res = await apiClient.calendar.getStatus();
      setCalendarStatus(res);
    } catch (err) {
      console.error('Failed to load calendar status', err);
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleConnectGoogle = async () => {
    try {
      setCalendarLoading(true);
      const res = await apiClient.calendar.getAuthUrl();
      if (res.authUrl) {
        window.location.href = res.authUrl;
      } else {
        setFeedback('Google Calendar OAuth is not configured on the server yet');
      }
    } catch (err: any) {
      setFeedback(err.message || 'Failed to initiate Google Calendar connection');
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    if (!window.confirm('Disconnect Google Calendar? Local events will remain intact.')) return;
    try {
      setCalendarLoading(true);
      await apiClient.calendar.disconnect();
      setCalendarStatus({ isConnected: false });
      setFeedback('Google Calendar successfully disconnected.');
    } catch (err: any) {
      setFeedback(err.message || 'Failed to disconnect');
    } finally {
      setCalendarLoading(false);
    }
  };

  const handleSyncNow = async () => {
    try {
      setSyncLoading(true);
      const res = await apiClient.calendar.sync();
      setFeedback(`Sync completed: ${res.importedCount} imported, ${res.updatedCount} updated, ${res.deletedCount} removed.`);
      await loadCalendarStatus();
    } catch (err: any) {
      setFeedback(err.message || 'Sync failed');
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) {
      setProfileError('Full name cannot be empty.');
      return;
    }
    try {
      setProfileSaving(true);
      setProfileError(null);
      await apiClient.auth.updateProfile({
        displayName: displayName.trim(),
        timezone,
        preferredLanguage: language,
      });
      await refreshUser();
      await loadAuditLogs();
      setProfileSaved(true);
      setTimeout(() => setProfileSaved(false), 3000);
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSaveNotificationPrefs = async () => {
    try {
      setNotifSaving(true);
      await apiClient.notifications.updatePreferences({
        email: emailNotifications,
        push: pushNotifications,
        reminderMinutesBefore: Number(reminderOffset) || 15,
      });
      setNotifSaved(true);
      setTimeout(() => setNotifSaved(false), 3000);
    } catch (err: any) {
      setFeedback(err.message || 'Failed to save notification preferences');
    } finally {
      setNotifSaving(false);
    }
  };

  const handleExportData = async () => {
    try {
      setExporting(true);
      const data = await apiClient.auth.exportData();
      setExportSummary(data);

      const json = JSON.stringify(data, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `personal-ai-assistant-backup-${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setFeedback('Account data archive generated and downloaded.');
      await loadAuditLogs();
    } catch (err: any) {
      setFeedback(err.message || 'Failed to export account data');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmEmail.trim().toLowerCase() !== (user?.email || '').toLowerCase()) {
      setDeleteError('Confirmation email does not match your account email.');
      return;
    }
    if (user?.hasPassword && !confirmPassword) {
      setDeleteError('Password is required to confirm account deletion.');
      return;
    }
    try {
      setDeletingAccount(true);
      setDeleteError(null);
      await apiClient.auth.deleteAccount({
        confirmEmail: confirmEmail.trim(),
        password: confirmPassword || undefined,
      });
      setShowDeleteModal(false);
      await logout();
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete account');
      setDeletingAccount(false);
    }
  };

  const isCalendarConnected = calendarStatus?.isConnected ?? false;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '24px' }}>
      <div>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700 }}>Settings & Preferences</h1>
        <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', marginTop: '2px' }}>
          Manage your account, calendar integrations, AI assistant behavior, and notification channels
        </p>
      </div>

      {feedback && (
        <div
          style={{
            padding: '12px 16px',
            backgroundColor: 'var(--primary-light)',
            color: 'var(--primary)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.85rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Profile Settings */}
      <Card title="User Profile & Timezone">
        <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <Input
              label="Full Name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
            />
            <Input
              label="Email Address"
              value={user?.email || ''}
              disabled
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <Select
              label="Primary Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              options={TIMEZONE_OPTIONS}
            />

            <Select
              label="Preferred Language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              options={[
                { value: 'en', label: 'English' },
                { value: 'es', label: 'Español' },
                { value: 'fr', label: 'Français' },
                { value: 'de', label: 'Deutsch' },
              ]}
            />
          </div>

          {profileError && (
            <p style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{profileError}</p>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '12px' }}>
            {profileSaved && (
              <span style={{ fontSize: '0.85rem', color: 'var(--success)', fontWeight: 500 }}>
                ✓ Preferences saved to your account
              </span>
            )}
            <Button type="submit" variant="primary" size="sm" loading={profileSaving}>
              Save Profile
            </Button>
          </div>
        </form>
      </Card>

      {/* Google Calendar Sync Card */}
      <Card
        title="Google Calendar Integration"
        action={
          isCalendarConnected ? (
            <Badge variant="success">Connected</Badge>
          ) : (
            <Badge variant="secondary">Not Connected</Badge>
          )
        }
      >
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.5 }}>
          Two-way incremental synchronization between Google Calendar and your Personal AI Life Assistant.
          Tokens are encrypted with AES-256-GCM.
        </p>

        {isCalendarConnected ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div
              style={{
                padding: '14px 16px',
                backgroundColor: 'var(--bg-secondary)',
                borderRadius: 'var(--radius-sm)',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
                fontSize: '0.8rem',
              }}
            >
              <div>
                <strong>Primary Calendar:</strong> {calendarStatus?.calendarId || 'primary'}
              </div>
              <div>
                <strong>Last Synced:</strong>{' '}
                {calendarStatus?.lastSyncedAt
                  ? new Date(calendarStatus.lastSyncedAt).toLocaleString()
                  : 'Never'}
              </div>
              {calendarStatus?.lastSyncError && (
                <div style={{ color: 'var(--danger)' }}>
                  <strong>Last Error:</strong> {calendarStatus.lastSyncError}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <Button
                variant="primary"
                size="sm"
                onClick={handleSyncNow}
                loading={syncLoading}
              >
                <RefreshCw size={15} />
                <span>Sync Now</span>
              </Button>

              <Button
                variant="danger"
                size="sm"
                onClick={handleDisconnectGoogle}
                loading={calendarLoading}
              >
                Disconnect Calendar
              </Button>
            </div>
          </div>
        ) : (
          <div>
            <Button
              variant="primary"
              size="sm"
              onClick={handleConnectGoogle}
              loading={calendarLoading}
            >
              <ExternalLink size={15} />
              <span>Connect Google Calendar</span>
            </Button>
          </div>
        )}
      </Card>

      {/* AI Assistant Preferences */}
      <Card title="AI Assistant Preferences">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
          <Select
            label="Assistant Tone & Style"
            value={aiTone}
            onChange={(e) => setAiTone(e.target.value)}
            options={[
              { value: 'concise', label: 'Concise & Action-Oriented' },
              { value: 'detailed', label: 'Detailed & Conversational' },
              { value: 'coach', label: 'Accountability Coach' },
            ]}
          />

          <Input
            label="Daily Briefing Delivery Time"
            type="time"
            value={aiBriefingTime}
            onChange={(e) => setAiBriefingTime(e.target.value)}
          />
        </div>
      </Card>

      {/* Appearance & Theme */}
      <Card title="Appearance">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 600 }}>Theme Mode</h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Choose between light cloud surfaces or dark contrast mode
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px' }}>
            <Button
              size="sm"
              variant={theme === 'light' ? 'primary' : 'secondary'}
              onClick={() => setTheme('light')}
            >
              <Sun size={15} /> Light
            </Button>
            <Button
              size="sm"
              variant={theme === 'dark' ? 'primary' : 'secondary'}
              onClick={() => setTheme('dark')}
            >
              <Moon size={15} /> Dark
            </Button>
          </div>
        </div>
      </Card>

      {/* Notification Preferences */}
      <Card
        title="Reminder & Notification Settings"
        action={
          <Link to="/notifications" style={{ textDecoration: 'none' }}>
            <Button variant="secondary" size="sm">
              <Bell size={14} />
              <span>Open Reminder Center</span>
            </Button>
          </Link>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={emailNotifications}
              onChange={(e) => setEmailNotifications(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
            />
            <span>Send email reminders for events and high-priority tasks</span>
          </label>

          <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem' }}>
            <input
              type="checkbox"
              checked={pushNotifications}
              onChange={(e) => setPushNotifications(e.target.checked)}
              style={{ width: '16px', height: '16px', accentColor: 'var(--primary)' }}
            />
            <span>Send push notifications to registered mobile devices</span>
          </label>

          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ minWidth: '240px' }}>
              <Select
                label="Default Reminder Notice"
                value={reminderOffset}
                onChange={(e) => setReminderOffset(e.target.value)}
                options={[
                  { value: '5', label: '5 minutes before' },
                  { value: '15', label: '15 minutes before' },
                  { value: '30', label: '30 minutes before' },
                  { value: '60', label: '1 hour before' },
                ]}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {notifSaved && (
                <span style={{ fontSize: '0.82rem', color: 'var(--success)', fontWeight: 500 }}>
                  ✓ Notification settings saved
                </span>
              )}
              <Button variant="primary" size="sm" onClick={handleSaveNotificationPrefs} loading={notifSaving}>
                Save Notification Settings
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Data Export & GDPR Portability */}
      <Card
        title="Data Export & Account Backup"
        action={<Badge variant="primary">GDPR Portable JSON</Badge>}
      >
        <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '16px', lineHeight: 1.5 }}>
          Download a complete JSON archive containing your profile, events, tasks, reminders, focus sessions, habits, notes, goals, and preferences.
        </p>

        {exportSummary && (
          <div
            style={{
              padding: '12px 14px',
              backgroundColor: 'var(--bg-secondary)',
              borderRadius: 'var(--radius-sm)',
              marginBottom: '14px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              fontSize: '0.8rem',
            }}
          >
            <span><strong>Events:</strong> {exportSummary.events.length}</span>
            <span><strong>Tasks:</strong> {exportSummary.tasks.length}</span>
            <span><strong>Reminders:</strong> {exportSummary.reminders.length}</span>
            <span><strong>Habits:</strong> {exportSummary.habits?.length ?? 0}</span>
            <span><strong>Notes:</strong> {exportSummary.notes?.length ?? 0}</span>
            <span><strong>Goals:</strong> {exportSummary.goals?.length ?? 0}</span>
            <span><strong>Focus:</strong> {exportSummary.focusSessions?.length ?? 0}</span>
          </div>
        )}

        <Button variant="secondary" size="sm" onClick={handleExportData} loading={exporting}>
          <Download size={15} />
          <span>Download Account Backup (.json)</span>
        </Button>
      </Card>

      {/* Security Activity Log */}
      <Card
        title="Security Activity Log"
        action={
          <Button variant="secondary" size="sm" onClick={loadAuditLogs} loading={auditLoading}>
            <RefreshCw size={14} />
            <span>Refresh</span>
          </Button>
        }
      >
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
          Recent authentication, profile, and data export events recorded on your account.
        </p>

        {auditLogs.length === 0 ? (
          <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            <History size={20} style={{ marginBottom: '6px', opacity: 0.7 }} />
            <div>No security events recorded yet.</div>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '280px', overflowY: 'auto' }}>
            {auditLogs.map((entry) => (
              <div
                key={entry.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '12px',
                  padding: '10px 12px',
                  borderRadius: 'var(--radius-sm)',
                  backgroundColor: 'var(--bg-secondary)',
                  fontSize: '0.8rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <Badge variant={entry.action.includes('RESET') ? 'warning' : 'neutral'}>
                    {entry.action}
                  </Badge>
                  {entry.ipAddress && (
                    <span style={{ color: 'var(--text-muted)' }}>IP: {entry.ipAddress}</span>
                  )}
                  {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {Object.entries(entry.metadata)
                        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
                        .join(' · ')}
                    </span>
                  )}
                </div>
                <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Security & Session */}
      <Card title="Account Security & Session">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
          <div>
            <h4 style={{ fontSize: '0.9rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Shield size={16} color="var(--primary)" />
              <span>Multi-Tenant Data Isolation</span>
            </h4>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Your calendar, tasks, and conversations are isolated by user ID with JWT token verification.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <Button variant="secondary" size="sm" onClick={() => logout()}>
              <LogOut size={15} />
              <span>Log out</span>
            </Button>
            <Button variant="danger" size="sm" onClick={() => setShowDeleteModal(true)}>
              <Trash2 size={15} />
              <span>Delete Account</span>
            </Button>
          </div>
        </div>
      </Card>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteError(null);
        }}
        title="Delete Account Permanently"
        maxWidth="460px"
      >
        <form onSubmit={handleDeleteAccount} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.25)',
              color: 'var(--danger)',
              fontSize: '0.82rem',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '8px',
            }}
          >
            <AlertTriangle size={18} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>
              This permanently removes your account and all events, tasks, habits, notes, goals, AI conversations, and Google Calendar connections.
            </span>
          </div>

          {deleteError && (
            <p style={{ fontSize: '0.82rem', color: 'var(--danger)' }}>{deleteError}</p>
          )}

          <Input
            label={`Confirm Email (${user?.email || ''})`}
            type="email"
            placeholder={user?.email || 'you@example.com'}
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            required
          />

          {user?.hasPassword && (
            <Input
              label="Account Password"
              type="password"
              placeholder="••••••••"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '6px' }}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteError(null);
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="danger" size="sm" loading={deletingAccount}>
              Permanently Delete Account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

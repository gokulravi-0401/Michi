import React, { useEffect, useState } from 'react';
import { Bell, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import { api, type Settings as SettingsType } from '../lib/api';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendBrowserNotification,
  type PermissionState,
} from '../lib/notifications';

interface Props {
  onSettingsUpdated: (s: SettingsType) => void;
}

export const Settings: React.FC<Props> = ({ onSettingsUpdated }) => {
  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [permission, setPermission] = useState<PermissionState>(getNotificationPermission());
  const [savedMsg, setSavedMsg] = useState('');
  const [testMsg, setTestMsg] = useState('');

  useEffect(() => {
    api.get<{ settings: SettingsType }>('/api/settings').then((res) => setSettings(res.settings));
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const res = await api.put<{ settings: SettingsType }>('/api/settings', settings);
    setSettings(res.settings);
    onSettingsUpdated(res.settings);
    setSavedMsg('Settings saved.');
    setTimeout(() => setSavedMsg(''), 3000);
  };

  const enableNotifications = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
  };

  const sendTest = async () => {
    const ok = await sendBrowserNotification(
      'Michi Test',
      'Browser/PWA notifications are active on this device.'
    );
    setTestMsg(
      ok
        ? 'Test notification dispatched.'
        : 'Permission not granted or blocked by browser/OS.'
    );
  };

  const exportBackup = () => {
    window.location.href = '/api/settings/export';
  };

  if (!settings) return <div className="text-sm text-slate-500">Loading settings...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings &amp; Reminders</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Configure study budgets, browser/PWA notifications, and data backups.
        </p>
      </div>

      {/* Browser / PWA Notification Permissions */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Bell className="w-4 h-4 text-sky-500" />
            <span>Notification Permissions &amp; PWA</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            {permission === 'granted' ? (
              <span className="inline-flex items-center gap-1 text-emerald-500 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> Granted
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-500 font-medium">
                <AlertCircle className="w-3.5 h-3.5" /> {permission}
              </span>
            )}
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Reminders use the Web Notifications API and Service Worker. Note: browser/PWA local timers fire while the
          browser or installed PWA is running; OS-level Do Not Disturb or closed-browser restrictions prevent local
          web apps from waking up without an external push server.
        </p>

        <div className="flex flex-wrap gap-2">
          {permission !== 'granted' && permission !== 'unsupported' && (
            <button
              type="button"
              onClick={enableNotifications}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
            >
              Enable Browser Notifications
            </button>
          )}
          <button
            type="button"
            onClick={sendTest}
            disabled={permission !== 'granted'}
            className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium disabled:opacity-50"
          >
            Send Test Notification
          </button>
          {testMsg && <span className="text-xs text-slate-500 self-center">{testMsg}</span>}
        </div>
      </section>

      {/* Study & Reminder Schedule */}
      <form
        onSubmit={save}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4 text-xs"
      >
        <h2 className="text-sm font-semibold">Study Budget &amp; Reminder Schedule</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-slate-500 mb-1">Daily Study Budget (minutes)</label>
            <input
              type="number"
              min={60}
              max={360}
              value={settings.daily_study_minutes}
              onChange={(e) => setSettings({ ...settings, daily_study_minutes: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Japanese Daily Target (minutes)</label>
            <input
              type="number"
              min={15}
              max={60}
              value={settings.japanese_daily_minutes}
              onChange={(e) => setSettings({ ...settings, japanese_daily_minutes: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block text-slate-500 mb-1">Deadline Lead Notice (days)</label>
            <input
              type="number"
              min={1}
              max={14}
              value={settings.deadline_lead_days}
              onChange={(e) => setSettings({ ...settings, deadline_lead_days: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.reminder_daily_enabled)}
                onChange={(e) => setSettings({ ...settings, reminder_daily_enabled: e.target.checked ? 1 : 0 })}
              />
              <span>Daily study reminder</span>
            </label>
            <input
              type="time"
              value={settings.reminder_daily_time}
              onChange={(e) => setSettings({ ...settings, reminder_daily_time: e.target.value })}
              className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.reminder_incomplete_enabled)}
                onChange={(e) =>
                  setSettings({ ...settings, reminder_incomplete_enabled: e.target.checked ? 1 : 0 })
                }
              />
              <span>Incomplete tasks reminder</span>
            </label>
            <input
              type="time"
              value={settings.reminder_incomplete_time}
              onChange={(e) => setSettings({ ...settings, reminder_incomplete_time: e.target.value })}
              className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.reminder_weekly_enabled)}
                onChange={(e) => setSettings({ ...settings, reminder_weekly_enabled: e.target.checked ? 1 : 0 })}
              />
              <span>Weekly review reminder</span>
            </label>
            <div className="flex items-center gap-2">
              <select
                value={settings.reminder_weekly_day}
                onChange={(e) => setSettings({ ...settings, reminder_weekly_day: Number(e.target.value) })}
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1"
              >
                <option value={0}>Sunday</option>
                <option value={5}>Friday</option>
                <option value={6}>Saturday</option>
              </select>
              <input
                type="time"
                value={settings.reminder_weekly_time}
                onChange={(e) => setSettings({ ...settings, reminder_weekly_time: e.target.value })}
                className="rounded border border-slate-300 dark:border-slate-700 bg-transparent px-2 py-1"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.reminder_monthly_enabled)}
                onChange={(e) => setSettings({ ...settings, reminder_monthly_enabled: e.target.checked ? 1 : 0 })}
              />
              <span>Monthly progress review reminder</span>
            </label>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(settings.reminder_deadline_enabled)}
                onChange={(e) => setSettings({ ...settings, reminder_deadline_enabled: e.target.checked ? 1 : 0 })}
              />
              <span>Upcoming deadline notifications</span>
            </label>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <span className="text-emerald-500">{savedMsg}</span>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium"
          >
            Save Settings
          </button>
        </div>
      </form>

      {/* Backup / Export */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold">Backup &amp; Export</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download a full JSON snapshot of your tasks, roadmap progress, MEXT, and Japanese data.
          </p>
        </div>
        <button
          type="button"
          onClick={exportBackup}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export JSON</span>
        </button>
      </section>
    </div>
  );
};

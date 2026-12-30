import { api, type Settings, type Task } from './api';

export type PermissionState = NotificationPermission | 'unsupported';

export function getNotificationPermission(): PermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch {
    return null;
  }
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  const result = await Notification.requestPermission();
  if (result === 'granted') {
    await registerServiceWorker();
  }
  return result;
}

export async function sendBrowserNotification(title: string, body: string): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false;
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body,
          icon: '/icon.svg',
          tag: `rc-${title}`,
        });
        return true;
      }
    }
    new Notification(title, { body, icon: '/icon.svg' });
    return true;
  } catch {
    return false;
  }
}

function localDateKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentHHMM(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function alreadySent(key: string): boolean {
  return localStorage.getItem(key) === '1';
}

function markSent(key: string) {
  localStorage.setItem(key, '1');
}

export async function checkAndTriggerReminders(settings: Settings) {
  if (getNotificationPermission() !== 'granted') return;

  const now = new Date();
  const today = localDateKey(now);
  const hhmm = currentHHMM(now);

  // 1. Daily study reminder
  if (settings.reminder_daily_enabled && hhmm >= settings.reminder_daily_time) {
    const key = `rc_rem_daily_${today}`;
    if (!alreadySent(key)) {
      await sendBrowserNotification(
        'Michi: Daily Study Block',
        'Time for your focused 2–3h Cybersecurity/DevOps & Japanese session.'
      );
      markSent(key);
    }
  }

  // 2. Incomplete tasks reminder
  if (settings.reminder_incomplete_enabled && hhmm >= settings.reminder_incomplete_time) {
    const key = `rc_rem_incomplete_${today}`;
    if (!alreadySent(key)) {
      const { tasks } = await api.get<{ tasks: Task[] }>(`/api/tasks?date=${today}`);
      const pending = tasks.filter((t) => t.completed === 0).length;
      if (pending > 0) {
        await sendBrowserNotification(
          'Roadmap Companion: Pending Tasks',
          `You still have ${pending} incomplete task(s) scheduled for today.`
        );
      }
      markSent(key);
    }
  }

  // 3. Weekly review reminder
  if (
    settings.reminder_weekly_enabled &&
    now.getDay() === settings.reminder_weekly_day &&
    hhmm >= settings.reminder_weekly_time
  ) {
    const key = `rc_rem_weekly_${today}`;
    if (!alreadySent(key)) {
      await sendBrowserNotification(
        'Roadmap Companion: Weekly Review',
        'Generate your end-of-week report and review areas to improve.'
      );
      markSent(key);
    }
  }

  // 4. Monthly review reminder (1st of month at >= 10:00)
  if (settings.reminder_monthly_enabled && now.getDate() === 1 && hhmm >= '10:00') {
    const key = `rc_rem_monthly_${today.slice(0, 7)}`;
    if (!alreadySent(key)) {
      await sendBrowserNotification(
        'Roadmap Companion: Monthly Review',
        'New month started — review last month’s report and refresh your monthly plan.'
      );
      markSent(key);
    }
  }

  // 5. Upcoming deadline notifications
  if (settings.reminder_deadline_enabled) {
    const key = `rc_rem_deadlines_${today}`;
    if (!alreadySent(key)) {
      const leadEnd = new Date(now);
      leadEnd.setDate(leadEnd.getDate() + (settings.deadline_lead_days || 3));
      const leadStr = localDateKey(leadEnd);
      const { tasks } = await api.get<{ tasks: Task[] }>('/api/tasks');
      const dueSoon = tasks.filter(
        (t) => t.completed === 0 && t.deadline && t.deadline >= today && t.deadline <= leadStr
      );
      if (dueSoon.length > 0) {
        await sendBrowserNotification(
          'Roadmap Companion: Upcoming Deadline',
          `${dueSoon[0].title} is due on ${dueSoon[0].deadline}.`
        );
      }
      markSent(key);
    }
  }
}

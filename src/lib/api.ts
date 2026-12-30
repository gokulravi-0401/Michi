export interface User {
  id: number;
  username: string;
}

export interface Task {
  id: number;
  title: string;
  instructions: string;
  expected_outcome: string;
  category: string;
  priority: 'low' | 'medium' | 'high';
  estimated_minutes: number;
  scheduled_date: string;
  deadline: string | null;
  completed: number;
  completed_at: string | null;
  postponed_count: number;
  notes: string;
  roadmap_topic_id: number | null;
  created_at: string;
}

export interface Settings {
  user_id: number;
  daily_study_minutes: number;
  japanese_daily_minutes: number;
  dark_mode: number;
  current_phase_id: number;
  reminder_daily_enabled: number;
  reminder_daily_time: string;
  reminder_incomplete_enabled: number;
  reminder_incomplete_time: string;
  reminder_weekly_enabled: number;
  reminder_weekly_day: number;
  reminder_weekly_time: string;
  reminder_monthly_enabled: number;
  reminder_deadline_enabled: number;
  deadline_lead_days: number;
  roadmap_pdf_name: string;
  roadmap_pdf_notes: string;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body !== undefined ? JSON.stringify(body) : undefined }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  put: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PUT', body: JSON.stringify(body) }),
  del: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

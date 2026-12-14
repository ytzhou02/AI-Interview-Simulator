import type { AppMode, InterviewRecord } from '../types/interview';

const RECORDS_KEY = 'mianshiban_records_v1';
const SETTINGS_KEY = 'mianshiban_settings_v1';
const VOICE_CONSENT_KEY = 'mianshiban_voice_consent_v1';

export interface AppSettings {
  mode: AppMode;
  apiBaseUrl: string;
}

export function loadRecords(): InterviewRecord[] {
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed as InterviewRecord[];
  } catch {
    return [];
  }
}

export function saveRecords(records: InterviewRecord[]): void {
  try {
    window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
  } catch {
    // 存储空间满或隐私模式禁用 localStorage 时静默降级
  }
}

export function addRecord(record: InterviewRecord): InterviewRecord[] {
  const existing = loadRecords().filter((r) => r.id !== record.id);
  const next = [record, ...existing];
  saveRecords(next);
  return next;
}

export function updateRecordReport(
  recordId: string,
  report: InterviewRecord['report'],
): InterviewRecord[] {
  const next = loadRecords().map((r) =>
    r.id === recordId ? { ...r, report } : r,
  );
  saveRecords(next);
  return next;
}

export function clearAllRecords(): void {
  try {
    window.localStorage.removeItem(RECORDS_KEY);
  } catch {
    // ignore
  }
}

export function loadSettings(): AppSettings {
  const envMode = import.meta.env.VITE_APP_MODE === 'api' ? 'api' : 'demo';
  const envUrl =
    typeof import.meta.env.VITE_API_BASE_URL === 'string' &&
    import.meta.env.VITE_API_BASE_URL.trim()
      ? import.meta.env.VITE_API_BASE_URL.trim()
      : 'http://127.0.0.1:8000';

  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { mode: envMode, apiBaseUrl: envUrl };
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      mode: parsed.mode === 'api' || parsed.mode === 'demo' ? parsed.mode : envMode,
      apiBaseUrl:
        typeof parsed.apiBaseUrl === 'string' && parsed.apiBaseUrl.trim()
          ? parsed.apiBaseUrl.trim()
          : envUrl,
    };
  } catch {
    return { mode: envMode, apiBaseUrl: envUrl };
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function hasVoiceConsented(): boolean {
  try {
    return window.localStorage.getItem(VOICE_CONSENT_KEY) === '1';
  } catch {
    return false;
  }
}

export function markVoiceConsented(): void {
  try {
    window.localStorage.setItem(VOICE_CONSENT_KEY, '1');
  } catch {
    // ignore
  }
}

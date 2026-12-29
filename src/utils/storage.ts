import {STORAGE_KEYS} from '../data/constants';
import {DEFAULT_SETTINGS, createSeedData} from '../data/seedData';
import {isNative, shareTextFile} from './nativeAlerts';
import {AppSettings, LessonGroup, SessionLog} from '../types';

export interface StoredAppData {
  groups: LessonGroup[];
  logs: Record<string, SessionLog>;
  settings: AppSettings;
}

export function loadAppData(): StoredAppData {
  try {
    const rawGroups = localStorage.getItem(STORAGE_KEYS.groups);
    const rawLogs = localStorage.getItem(STORAGE_KEYS.logs);
    const rawSettings = localStorage.getItem(STORAGE_KEYS.settings);

    if (!rawGroups) {
      const seed = createSeedData();
      const settings: AppSettings = rawSettings
        ? {...DEFAULT_SETTINGS, ...JSON.parse(rawSettings), currency: 'ج.م', isDemoData: true}
        : {...DEFAULT_SETTINGS, currency: 'ج.م'};
      saveGroups(seed.groups);
      saveLogs(seed.logs);
      saveSettings(settings);
      return {groups: seed.groups, logs: seed.logs, settings};
    }

    const groups = JSON.parse(rawGroups) as LessonGroup[];
    const logs = rawLogs ? (JSON.parse(rawLogs) as Record<string, SessionLog>) : {};
    const settings: AppSettings = rawSettings
      ? {...DEFAULT_SETTINGS, ...JSON.parse(rawSettings), currency: 'ج.م'}
      : {...DEFAULT_SETTINGS, currency: 'ج.م', isDemoData: false};

    return {
      groups: Array.isArray(groups) ? groups : [],
      logs: logs && typeof logs === 'object' ? logs : {},
      settings,
    };
  } catch {
    const seed = createSeedData();
    return {groups: seed.groups, logs: seed.logs, settings: {...DEFAULT_SETTINGS}};
  }
}

export function saveGroups(groups: LessonGroup[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.groups, JSON.stringify(groups));
  } catch {
    // Storage quota exceeded or restricted mode
  }
}

export function saveLogs(logs: Record<string, SessionLog>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs));
  } catch {
    // Storage quota exceeded or restricted mode
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
  } catch {
    // Storage quota exceeded or restricted mode
  }
}

export function loadDismissedAlerts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.dismissedAlerts);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    // Prune stale entries older than 3 days
    const cutoff = Date.now() - 3 * 24 * 60 * 60 * 1000;
    const cleaned: Record<string, number> = {};
    for (const [key, val] of Object.entries(parsed)) {
      if (typeof val === 'number' && val > cutoff) {
        cleaned[key] = val;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

export function saveDismissedAlerts(map: Record<string, number>): void {
  try {
    localStorage.setItem(STORAGE_KEYS.dismissedAlerts, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export function exportBackupJSON(data: StoredAppData): void {
  const payload = {
    app: 'hessati',
    version: 1,
    exportedAt: new Date().toISOString(),
    ...data,
  };
  if (isNative) {
    void shareTextFile(`hessati-backup-${Date.now()}.json`, JSON.stringify(payload, null, 2));
    return;
  }
  const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `hessati-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseBackupJSON(text: string): StoredAppData | null {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.groups)) return null;
    return {
      groups: parsed.groups as LessonGroup[],
      logs: parsed.logs && typeof parsed.logs === 'object' ? (parsed.logs as Record<string, SessionLog>) : {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
        currency: 'ج.م',
        isDemoData: false,
      },
    };
  } catch {
    return null;
  }
}

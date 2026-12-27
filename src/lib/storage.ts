import {
  DailyLogEntry,
  DEFAULT_GOALS,
  DEFAULT_PREFERENCES,
  DhikrCounts,
  MAX_GOAL_VALUE,
  MAX_SINGLE_COUNT,
  MIN_GOAL_VALUE,
  UserPreferences,
} from '../types/dhikr';
import { isGoalMetForCounts, sumCounts } from './dates';

const STORAGE_LOGS_KEY = 'tasbih_daily_logs_v1';
const STORAGE_GOALS_KEY = 'tasbih_goals_v1';
const STORAGE_PREFS_KEY = 'tasbih_prefs_v1';
const STORAGE_THEME_KEY = 'tasbih_theme';

export function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(MAX_SINGLE_COUNT, Math.floor(value)));
}

export function clampGoal(value: number): number {
  if (!Number.isFinite(value)) return MIN_GOAL_VALUE;
  return Math.max(MIN_GOAL_VALUE, Math.min(MAX_GOAL_VALUE, Math.floor(value)));
}

export function sanitizeCounts(raw: Partial<DhikrCounts> | undefined): DhikrCounts {
  return {
    subhanallah: clampCount(raw?.subhanallah ?? 0),
    alhamdulillah: clampCount(raw?.alhamdulillah ?? 0),
    allahuAkbar: clampCount(raw?.allahuAkbar ?? 0),
    astaghfirullah: clampCount(raw?.astaghfirullah ?? 0),
  };
}

export function sanitizeGoals(raw: Partial<DhikrCounts> | undefined): DhikrCounts {
  return {
    subhanallah: clampGoal(raw?.subhanallah ?? DEFAULT_GOALS.subhanallah),
    alhamdulillah: clampGoal(raw?.alhamdulillah ?? DEFAULT_GOALS.alhamdulillah),
    allahuAkbar: clampGoal(raw?.allahuAkbar ?? DEFAULT_GOALS.allahuAkbar),
    astaghfirullah: clampGoal(raw?.astaghfirullah ?? DEFAULT_GOALS.astaghfirullah),
  };
}

export function sanitizePrefs(raw: Partial<UserPreferences> | undefined): UserPreferences {
  return {
    soundEnabled:
      typeof raw?.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : DEFAULT_PREFERENCES.soundEnabled,
    hapticsEnabled:
      typeof raw?.hapticsEnabled === 'boolean'
        ? raw.hapticsEnabled
        : DEFAULT_PREFERENCES.hapticsEnabled,
    autoAdvance:
      typeof raw?.autoAdvance === 'boolean'
        ? raw.autoAdvance
        : DEFAULT_PREFERENCES.autoAdvance,
  };
}

export function buildDailyLogEntry(
  dateKey: string,
  counts: DhikrCounts,
  goals: DhikrCounts
): DailyLogEntry {
  const safe = sanitizeCounts(counts);
  return {
    dateKey,
    ...safe,
    totalCount: sumCounts(safe),
    goalMet: isGoalMetForCounts(safe, goals),
  };
}

export function loadLocalLogs(): Record<string, DailyLogEntry> {
  try {
    const raw = localStorage.getItem(STORAGE_LOGS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DailyLogEntry>>;
    const result: Record<string, DailyLogEntry> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(key)) continue;
      const counts = sanitizeCounts(entry);
      result[key] = {
        dateKey: key,
        ...counts,
        totalCount: sumCounts(counts),
        goalMet: Boolean(entry?.goalMet),
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveLocalLogs(logs: Record<string, DailyLogEntry>): void {
  try {
    localStorage.setItem(STORAGE_LOGS_KEY, JSON.stringify(logs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadLocalGoals(): DhikrCounts {
  try {
    const raw = localStorage.getItem(STORAGE_GOALS_KEY);
    if (!raw) return { ...DEFAULT_GOALS };
    return sanitizeGoals(JSON.parse(raw) as Partial<DhikrCounts>);
  } catch {
    return { ...DEFAULT_GOALS };
  }
}

export function saveLocalGoals(goals: DhikrCounts): void {
  try {
    localStorage.setItem(STORAGE_GOALS_KEY, JSON.stringify(sanitizeGoals(goals)));
  } catch {
    // Ignore
  }
}

export function loadLocalPrefs(): UserPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFERENCES };
    return sanitizePrefs(JSON.parse(raw) as Partial<UserPreferences>);
  } catch {
    return { ...DEFAULT_PREFERENCES };
  }
}

export function saveLocalPrefs(prefs: UserPreferences): void {
  try {
    localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(sanitizePrefs(prefs)));
  } catch {
    // Ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(STORAGE_THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(STORAGE_THEME_KEY, theme);
  } catch {
    // Ignore
  }
}

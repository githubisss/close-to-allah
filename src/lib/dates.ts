import {
  DailyLogEntry,
  DhikrCounts,
  DHIKR_LIST,
  StreakStats,
} from '../types/dhikr';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return toDateKey(dt);
}

export function getLastNDays(count: number, endKey: string = getTodayKey()): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    keys.push(addDays(endKey, -i));
  }
  return keys;
}

export function formatDisplayDate(dateKey: string): string {
  const today = getTodayKey();
  if (dateKey === today) return 'Today';
  if (dateKey === addDays(today, -1)) return 'Yesterday';
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatFullDate(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortWeekday(dateKey: string): string {
  return parseDateKey(dateKey).toLocaleDateString(undefined, { weekday: 'narrow' });
}

export function formatDayNumber(dateKey: string): string {
  return String(parseDateKey(dateKey).getDate());
}

export function sumCounts(counts: DhikrCounts): number {
  return (
    counts.subhanallah +
    counts.alhamdulillah +
    counts.allahuAkbar +
    counts.astaghfirullah
  );
}

export function isGoalMetForCounts(counts: DhikrCounts, goals: DhikrCounts): boolean {
  return (
    counts.subhanallah >= goals.subhanallah &&
    counts.alhamdulillah >= goals.alhamdulillah &&
    counts.allahuAkbar >= goals.allahuAkbar &&
    counts.astaghfirullah >= goals.astaghfirullah
  );
}

export function calculateStreaks(
  logsByDate: Record<string, DailyLogEntry>,
  todayKey: string = getTodayKey()
): StreakStats {
  const activeDates = Object.keys(logsByDate)
    .filter((k) => (logsByDate[k]?.totalCount || 0) > 0)
    .sort();

  // Lifetime total from logs
  let lifetimeTotal = 0;
  for (const key of Object.keys(logsByDate)) {
    lifetimeTotal += logsByDate[key]?.totalCount || 0;
  }

  // Current streak: counts consecutive days with any dhikr logged ending today (or yesterday if today is 0)
  let currentStreak = 0;
  const hasToday = (logsByDate[todayKey]?.totalCount || 0) > 0;
  let cursor = hasToday ? todayKey : addDays(todayKey, -1);
  while ((logsByDate[cursor]?.totalCount || 0) > 0) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
    if (currentStreak > 3650) break;
  }

  // Best streak across all recorded dates
  let bestStreak = 0;
  let running = 0;
  let prev: string | null = null;
  for (const key of activeDates) {
    if (prev && addDays(prev, 1) === key) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prev = key;
  }

  // Last 30 days stats
  const last30 = getLastNDays(30, todayKey);
  let activeDaysLast30 = 0;
  let goalsMetLast30 = 0;
  let sumLast30 = 0;
  for (const key of last30) {
    const entry = logsByDate[key];
    if (entry && entry.totalCount > 0) {
      activeDaysLast30 += 1;
      sumLast30 += entry.totalCount;
    }
    if (entry?.goalMet) {
      goalsMetLast30 += 1;
    }
  }

  return {
    currentStreak,
    bestStreak,
    activeDaysLast30,
    goalsMetLast30,
    averageLast30: Math.round(sumLast30 / 30),
    lifetimeTotal,
  };
}

export function exportLogsToCsv(logsByDate: Record<string, DailyLogEntry>): void {
  const keys = Object.keys(logsByDate).sort().reverse();
  const header = ['Date', ...DHIKR_LIST.map((d) => d.label), 'Total', 'Goal Met'];
  const rows = keys.map((key) => {
    const entry = logsByDate[key];
    return [
      entry.dateKey,
      String(entry.subhanallah),
      String(entry.alhamdulillah),
      String(entry.allahuAkbar),
      String(entry.astaghfirullah),
      String(entry.totalCount),
      entry.goalMet ? 'Yes' : 'No',
    ].join(',');
  });
  const csv = [header.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `tasbih-dhikr-log-${getTodayKey()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

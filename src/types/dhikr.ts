export type DhikrKey =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuAkbar'
  | 'astaghfirullah';

export type TabView = 'counter' | 'log' | 'streaks' | 'goals';

export interface DhikrMeta {
  key: DhikrKey;
  label: string;
  shortLabel: string;
  arabic: string;
  meaning: string;
  note: string;
  defaultGoal: number;
  accentLight: string;
  accentDark: string;
  softBgLight: string;
  softBgDark: string;
}

export interface DhikrCounts {
  subhanallah: number;
  alhamdulillah: number;
  allahuAkbar: number;
  astaghfirullah: number;
}

export interface DailyLogEntry extends DhikrCounts {
  dateKey: string;
  totalCount: number;
  goalMet: boolean;
}

export interface UserPreferences {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  autoAdvance: boolean;
}

export interface StreakStats {
  currentStreak: number;
  bestStreak: number;
  activeDaysLast30: number;
  goalsMetLast30: number;
  averageLast30: number;
  lifetimeTotal: number;
}

export const DHIKR_LIST: DhikrMeta[] = [
  {
    key: 'subhanallah',
    label: 'SubhanAllah',
    shortLabel: 'SubhanAllah',
    arabic: 'سُبْحَانَ ٱللَّٰهِ',
    meaning: 'Glory be to Allah',
    note: 'Light on the tongue, heavy on the scale.',
    defaultGoal: 33,
    accentLight: '#14533D',
    accentDark: '#3FA982',
    softBgLight: '#E8F0EC',
    softBgDark: 'rgba(63, 169, 130, 0.14)',
  },
  {
    key: 'alhamdulillah',
    label: 'Alhamdulillah',
    shortLabel: 'Alhamdulillah',
    arabic: 'ٱلْحَمْدُ لِلَّٰهِ',
    meaning: 'All praise is due to Allah',
    note: 'Gratitude fills the balance of remembrance.',
    defaultGoal: 33,
    accentLight: '#1F635E',
    accentDark: '#52B2AA',
    softBgLight: '#E6F0EF',
    softBgDark: 'rgba(82, 178, 170, 0.14)',
  },
  {
    key: 'allahuAkbar',
    label: 'Allahu Akbar',
    shortLabel: 'Allahu Akbar',
    arabic: 'ٱللَّٰهُ أَكْبَرُ',
    meaning: 'Allah is the Greatest',
    note: 'Magnifies the heart above every worry.',
    defaultGoal: 34,
    accentLight: '#8E6D2F',
    accentDark: '#C9A962',
    softBgLight: '#F4EEE0',
    softBgDark: 'rgba(201, 169, 98, 0.15)',
  },
  {
    key: 'astaghfirullah',
    label: 'Astaghfirullah',
    shortLabel: 'Astaghfirullah',
    arabic: 'أَسْتَغْفِرُ ٱللَّٰهَ',
    meaning: 'I seek forgiveness from Allah',
    note: 'Opens calm, relief, and renewal each day.',
    defaultGoal: 100,
    accentLight: '#3B5266',
    accentDark: '#7C9CB8',
    softBgLight: '#E9EEF2',
    softBgDark: 'rgba(124, 156, 184, 0.15)',
  },
];

export const DEFAULT_GOALS: DhikrCounts = {
  subhanallah: 33,
  alhamdulillah: 33,
  allahuAkbar: 34,
  astaghfirullah: 100,
};

export const EMPTY_COUNTS: DhikrCounts = {
  subhanallah: 0,
  alhamdulillah: 0,
  allahuAkbar: 0,
  astaghfirullah: 0,
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  soundEnabled: true,
  hapticsEnabled: true,
  autoAdvance: false,
};

export const MAX_SINGLE_COUNT = 100000;
export const MAX_GOAL_VALUE = 10000;
export const MIN_GOAL_VALUE = 1;
export const DATE_KEY_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
export const VALID_ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

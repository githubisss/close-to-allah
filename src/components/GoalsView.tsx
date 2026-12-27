import React, { useState } from 'react';
import {
  LogOut,
  Moon,
  RotateCcw,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import {
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
  MAX_GOAL_VALUE,
  MIN_GOAL_VALUE,
  UserPreferences,
} from '../types/dhikr';
import { sumCounts } from '../lib/dates';

interface GoalsViewProps {
  goals: DhikrCounts;
  onChangeGoal: (key: DhikrKey, value: number) => void;
  onApplyPreset: (preset: DhikrCounts) => void;
  preferences: UserPreferences;
  onTogglePref: (pref: keyof UserPreferences) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onResetToday: () => void;
  userEmail: string | null;
  userDisplayName: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
  authLoading: boolean;
}

const PRESETS: Array<{ label: string; description: string; values: DhikrCounts }> = [
  {
    label: 'Classic Sunnah',
    description: '33 · 33 · 34 · 100',
    values: { subhanallah: 33, alhamdulillah: 33, allahuAkbar: 34, astaghfirullah: 100 },
  },
  {
    label: '100 Each',
    description: '100 · 100 · 100 · 100',
    values: { subhanallah: 100, alhamdulillah: 100, allahuAkbar: 100, astaghfirullah: 100 },
  },
  {
    label: 'Gentle Start',
    description: '10 · 10 · 10 · 30',
    values: { subhanallah: 10, alhamdulillah: 10, allahuAkbar: 10, astaghfirullah: 30 },
  },
];

export function GoalsView({
  goals,
  onChangeGoal,
  onApplyPreset,
  preferences,
  onTogglePref,
  theme,
  onToggleTheme,
  onResetToday,
  userEmail,
  userDisplayName,
  onSignIn,
  onSignOut,
  authLoading,
}: GoalsViewProps) {
  const [confirmResetToday, setConfirmResetToday] = useState(false);

  const handleReset = () => {
    if (!confirmResetToday) {
      setConfirmResetToday(true);
      window.setTimeout(() => setConfirmResetToday(false), 3500);
      return;
    }
    setConfirmResetToday(false);
    onResetToday();
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">
          Daily targets, feedback &amp; cloud sync
        </p>
        <h1 className="font-display text-3xl font-medium text-[#17211d] dark:text-[#f5f3ec]">
          Goals &amp; settings
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Daily Targets */}
        <section className="lg:col-span-7 bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 sm:p-7 space-y-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-medium text-[#17211d] dark:text-[#f5f3ec]">
                Daily dhikr targets
              </h2>
              <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mt-0.5 tabular-nums">
                Combined goal: {sumCounts(goals).toLocaleString()} recitations per day
              </p>
            </div>
          </div>

          {/* Preset selector buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRESETS.map((preset) => {
              const isMatch =
                goals.subhanallah === preset.values.subhanallah &&
                goals.alhamdulillah === preset.values.alhamdulillah &&
                goals.allahuAkbar === preset.values.allahuAkbar &&
                goals.astaghfirullah === preset.values.astaghfirullah;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => onApplyPreset(preset.values)}
                  className={`min-h-[56px] px-3.5 py-2.5 rounded-2xl text-left border transition-colors cursor-pointer ${
                    isMatch
                      ? 'border-[#14533d] dark:border-[#3fa982] bg-[#e8f0ec] dark:bg-[#192c25]'
                      : 'border-[#e3e0d6] dark:border-[#24342e] hover:bg-[#f7f6f2] dark:hover:bg-[#17241f]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#17211d] dark:text-[#f5f3ec]">
                    {preset.label}
                  </p>
                  <p className="text-[11px] text-[#6e6c63] dark:text-[#96a39c] tabular-nums mt-0.5">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Individual goal inputs */}
          <div className="divide-y divide-[#efede6] dark:divide-[#1f2e28]">
            {DHIKR_LIST.map((item) => (
              <div
                key={item.key}
                className="py-4 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <span className="text-sm font-semibold text-[#17211d] dark:text-[#f5f3ec]">
                      {item.label}
                    </span>
                    <span
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-base text-[#6e6c63] dark:text-[#96a39c] hidden sm:inline"
                    >
                      {item.arabic}
                    </span>
                  </div>
                  <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
                    {item.meaning}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <label htmlFor={`goal-${item.key}`} className="sr-only">
                    Daily goal for {item.label}
                  </label>
                  <input
                    id={`goal-${item.key}`}
                    type="number"
                    min={MIN_GOAL_VALUE}
                    max={MAX_GOAL_VALUE}
                    value={goals[item.key]}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        onChangeGoal(
                          item.key,
                          Math.max(MIN_GOAL_VALUE, Math.min(MAX_GOAL_VALUE, val))
                        );
                      }
                    }}
                    className="w-24 min-h-[44px] px-3 rounded-xl bg-[#f7f6f2] dark:bg-[#0e1713] border border-[#e3e0d6] dark:border-[#24342e] text-right text-sm font-semibold tabular-nums text-[#17211d] dark:text-[#f5f3ec] focus:outline-2 focus:outline-[#14533d]"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Preferences */}
          <div className="pt-5 border-t border-[#ece9e1] dark:border-[#202e28] space-y-3">
            <h3 className="font-display text-lg font-medium text-[#17211d] dark:text-[#f5f3ec] mb-2">
              Counter preferences
            </h3>

            {(
              [
                {
                  key: 'soundEnabled' as const,
                  title: 'Wooden bead sound',
                  desc: 'Play a soft olive-wood click on every count and chime at goal.',
                },
                {
                  key: 'hapticsEnabled' as const,
                  title: 'Haptic vibration',
                  desc: 'Subtle vibration pulse on supported mobile browsers.',
                },
                {
                  key: 'autoAdvance' as const,
                  title: 'Auto-advance on goal',
                  desc: 'Move calmly to the next phrase once you reach its target.',
                },
              ]
            ).map((pref) => {
              const enabled = preferences[pref.key];
              return (
                <div
                  key={pref.key}
                  className="flex items-center justify-between gap-4 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#17211d] dark:text-[#f5f3ec]">
                      {pref.title}
                    </p>
                    <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
                      {pref.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => onTogglePref(pref.key)}
                    className={`w-12 h-7 rounded-full transition-colors p-1 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14533d] ${
                      enabled
                        ? 'bg-[#14533d] dark:bg-[#3fa982]'
                        : 'bg-[#dad6cb] dark:bg-[#26362f]'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}

            {/* Appearance Theme Toggle */}
            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <p className="text-sm font-medium text-[#17211d] dark:text-[#f5f3ec]">
                  Appearance
                </p>
                <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
                  Switch between daylight limestone and quiet night sanctuary.
                </p>
              </div>
              <button
                type="button"
                onClick={onToggleTheme}
                className="min-h-[44px] px-3.5 rounded-xl border border-[#e3e0d6] dark:border-[#24342e] bg-[#f7f6f2] dark:bg-[#0e1713] text-xs font-medium text-[#17211d] dark:text-[#f5f3ec] inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer hover:bg-[#efede6] dark:hover:bg-[#192621]"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 text-[#c9a962]" />
                    <span>Light mode</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[#3b5266]" />
                    <span>Dark mode</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Inline Reset Today */}
          <div className="pt-5 border-t border-[#ece9e1] dark:border-[#202e28] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-[#17211d] dark:text-[#f5f3ec]">
                Reset today&apos;s counts
              </p>
              <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
                Sets all four counters back to zero for today only.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className={`min-h-[44px] px-4 rounded-xl text-xs font-medium inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                confirmResetToday
                  ? 'bg-[#8e6d2f] text-white'
                  : 'border border-[#e3e0d6] dark:border-[#24342e] text-[#4a4942] dark:text-[#c7d1cb] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924]'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>{confirmResetToday ? 'Confirm reset today' : 'Reset today'}</span>
            </button>
          </div>
        </section>

        {/* Right: Sanctuary Photo & Account Sync Card */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl overflow-hidden">
          <div className="aspect-[4/3] w-full bg-[#eae7df] dark:bg-[#0e1713] overflow-hidden">
            <img
              src="/src/assets/images/tasbih_beads_stone_1798356921982.jpg"
              alt="Handcrafted olive wood tasbih prayer beads on warm travertine stone"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-6 sm:p-7">
            <h2 className="font-display text-xl font-medium text-[#17211d] dark:text-[#f5f3ec] mb-2">
              {userEmail ? 'Cloud sync active' : 'Sync across devices'}
            </h2>
            {userEmail ? (
              <>
                <p className="text-sm text-[#6e6c63] dark:text-[#96a39c] leading-relaxed mb-5">
                  Your daily counts, custom targets, and streak history are saved privately to your Google account.
                </p>
                <div className="flex items-center gap-3 py-3 px-3.5 rounded-2xl bg-[#f7f6f2] dark:bg-[#0e1713] mb-5">
                  <div className="w-9 h-9 rounded-full bg-[#14533d]/10 dark:bg-[#3fa982]/20 flex items-center justify-center text-[#14533d] dark:text-[#3fa982] shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#17211d] dark:text-[#f5f3ec] truncate">
                      {userDisplayName || 'Signed in'}
                    </p>
                    <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] truncate">
                      {userEmail}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] rounded-xl border border-[#e3e0d6] dark:border-[#24342e] text-xs font-medium text-[#4a4942] dark:text-[#c7d1cb] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign out</span>
                </button>
              </>
            ) : (
              <>
                <p className="text-sm text-[#6e6c63] dark:text-[#96a39c] leading-relaxed mb-5">
                  Your counts are currently stored locally in this browser. Sign in with Google to back up your streak history and continue from any device.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={authLoading}
                  className="w-full min-h-[46px] rounded-xl bg-[#14533d] dark:bg-[#3fa982] text-white dark:text-[#0d1512] text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
                >
                  {authLoading ? 'Connecting...' : 'Sign in with Google'}
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

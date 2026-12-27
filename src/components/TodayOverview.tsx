import React from 'react';
import { Check, ChevronRight, Flame } from 'lucide-react';
import {
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
  StreakStats,
  TabView,
} from '../types/dhikr';
import { formatFullDate, getTodayKey, sumCounts } from '../lib/dates';

interface TodayOverviewProps {
  activeKey: DhikrKey;
  onSelectKey: (key: DhikrKey) => void;
  counts: DhikrCounts;
  goals: DhikrCounts;
  stats: StreakStats;
  onNavigate: (tab: TabView) => void;
  isDark: boolean;
  isSignedIn: boolean;
  syncState: 'local' | 'saving' | 'synced';
}

export function TodayOverview({
  activeKey,
  onSelectKey,
  counts,
  goals,
  stats,
  onNavigate,
  isDark,
  isSignedIn,
  syncState,
}: TodayOverviewProps) {
  const totalToday = sumCounts(counts);
  const totalGoal = sumCounts(goals);
  const combinedPct = totalGoal > 0 ? Math.min(100, Math.round((totalToday / totalGoal) * 100)) : 0;
  const completedPhrases = DHIKR_LIST.filter((d) => counts[d.key] >= goals[d.key]).length;
  const allMet = completedPhrases === DHIKR_LIST.length;

  return (
    <aside className="flex flex-col gap-6 h-full">
      {/* Today's progress & Streak KPIs */}
      <div className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">
              {formatFullDate(getTodayKey())}
              {isSignedIn && (
                <span>
                  {' '}
                  · {syncState === 'saving' ? 'Saving...' : 'Saved to cloud'}
                </span>
              )}
            </p>
            <h2 className="font-display text-2xl font-medium text-[#17211d] dark:text-[#f5f3ec]">
              Daily progress
            </h2>
          </div>
          <div className="text-right tabular-nums shrink-0">
            <span className="font-display text-2xl font-medium text-[#14533d] dark:text-[#3fa982]">
              {combinedPct}%
            </span>
            <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
              {totalToday} / {totalGoal}
            </p>
          </div>
        </div>

        {/* Clean combined linear bar */}
        <div className="w-full h-2 bg-[#eeebe3] dark:bg-[#1d2b25] rounded-full overflow-hidden mb-2.5">
          <div
            className="h-full rounded-full transition-all duration-300 ease-out"
            style={{
              width: `${combinedPct}%`,
              backgroundColor: isDark ? '#3fa982' : '#14533d',
            }}
          />
        </div>
        <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-6">
          {allMet
            ? 'All four daily remembrances completed today.'
            : `${completedPhrases} of 4 daily goals reached today.`}
        </p>

        {/* Unboxed tabular KPI row separated by hairlines */}
        <div className="grid grid-cols-3 pt-5 border-t border-[#ece9e1] dark:border-[#202e28] divide-x divide-[#ece9e1] dark:divide-[#202e28]">
          <div className="pr-3">
            <div className="flex items-center gap-1.5 text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">
              <Flame className="w-3.5 h-3.5 text-[#8e6d2f] dark:text-[#c9a962]" aria-hidden="true" />
              <span>Streak</span>
            </div>
            <p className="font-display text-2xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
              {stats.currentStreak}
              <span className="text-xs font-sans font-normal text-[#6e6c63] dark:text-[#96a39c] ml-1">
                {stats.currentStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
          <div className="px-3">
            <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">Best</p>
            <p className="font-display text-2xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
              {stats.bestStreak}
              <span className="text-xs font-sans font-normal text-[#6e6c63] dark:text-[#96a39c] ml-1">
                {stats.bestStreak === 1 ? 'day' : 'days'}
              </span>
            </p>
          </div>
          <div className="pl-3">
            <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">Lifetime</p>
            <p className="font-display text-2xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
              {stats.lifetimeTotal.toLocaleString()}
            </p>
          </div>
        </div>
      </div>

      {/* The 4 Sacred Dhikr List */}
      <div className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 sm:p-7 flex-1 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-medium text-[#17211d] dark:text-[#f5f3ec]">
              Daily remembrance
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="text-xs font-medium text-[#14533d] dark:text-[#3fa982] hover:underline whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-0.5 min-h-[36px]"
            >
              <span>Edit goals</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#efede6] dark:divide-[#1f2e28]">
            {DHIKR_LIST.map((item) => {
              const count = counts[item.key];
              const goal = Math.max(1, goals[item.key]);
              const pct = Math.min(100, Math.round((count / goal) * 100));
              const done = count >= goal;
              const isSelected = item.key === activeKey;
              const accent = isDark ? item.accentDark : item.accentLight;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectKey(item.key)}
                  className={`w-full py-3.5 px-3 -mx-3 rounded-2xl text-left transition-colors cursor-pointer flex flex-col gap-2 focus-visible:outline-2 focus-visible:outline-[#14533d] ${
                    isSelected
                      ? 'bg-[#f6f5f0] dark:bg-[#182520]'
                      : 'hover:bg-[#faf9f5] dark:hover:bg-[#16221d]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span className="text-sm font-semibold text-[#17211d] dark:text-[#f5f3ec] truncate">
                          {item.label}
                        </span>
                        {done && (
                          <span
                            className="inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap shrink-0"
                            style={{ color: accent }}
                          >
                            <Check className="w-3.5 h-3.5" />
                            Done
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] truncate">
                        {item.meaning}
                      </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-xl text-[#17211d] dark:text-[#e6e3da] hidden sm:inline"
                      >
                        {item.arabic}
                      </span>
                      <span className="text-sm font-semibold tabular-nums text-[#17211d] dark:text-[#f5f3ec] min-w-[58px] text-right">
                        {count}
                        <span className="text-xs font-normal text-[#6e6c63] dark:text-[#96a39c]">
                          /{goal}
                        </span>
                      </span>
                    </div>
                  </div>

                  <div className="w-full h-1.5 bg-[#eae7df] dark:bg-[#1e2d27] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${pct}%`, backgroundColor: accent }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-4 mt-4 border-t border-[#efede6] dark:border-[#1f2e28] flex items-center justify-between gap-3">
          <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
            View your 98-day consistency map
          </p>
          <button
            type="button"
            onClick={() => onNavigate('streaks')}
            className="text-xs font-medium text-[#14533d] dark:text-[#3fa982] hover:underline whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-0.5 min-h-[36px]"
          >
            <span>Open streaks</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </aside>
  );
}

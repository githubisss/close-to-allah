import React, { useMemo, useState } from 'react';
import { Calendar, Check, Flame, TrendingUp } from 'lucide-react';
import {
  DailyLogEntry,
  DHIKR_LIST,
  DhikrCounts,
  StreakStats,
} from '../types/dhikr';
import {
  formatDisplayDate,
  formatFullDate,
  getLastNDays,
  getTodayKey,
  parseDateKey,
  sumCounts,
} from '../lib/dates';

interface StreaksViewProps {
  logsByDate: Record<string, DailyLogEntry>;
  goals: DhikrCounts;
  stats: StreakStats;
  isDark: boolean;
}

export function StreaksView({
  logsByDate,
  goals,
  stats,
  isDark,
}: StreaksViewProps) {
  const todayKey = getTodayKey();
  const totalGoal = Math.max(1, sumCounts(goals));

  // 14 weeks = 98 days ending today
  const heatmapDays = useMemo(() => getLastNDays(98, todayKey), [todayKey]);
  const last7Days = useMemo(() => getLastNDays(7, todayKey), [todayKey]);
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);

  // Organize into weeks (columns of 7 days)
  const weeks = useMemo(() => {
    const grouped: string[][] = [];
    for (let i = 0; i < heatmapDays.length; i += 7) {
      grouped.push(heatmapDays.slice(i, i + 7));
    }
    return grouped;
  }, [heatmapDays]);

  const maxBar = useMemo(() => {
    let maxVal = totalGoal;
    for (const key of last7Days) {
      const val = logsByDate[key]?.totalCount || 0;
      if (val > maxVal) maxVal = val;
    }
    return Math.max(10, maxVal);
  }, [last7Days, logsByDate, totalGoal]);

  const selectedEntry = logsByDate[selectedDate];

  const getTileColor = (entry: DailyLogEntry | undefined): string => {
    const count = entry?.totalCount || 0;
    if (count === 0) {
      return isDark ? '#1a2722' : '#eeebe3';
    }
    if (entry?.goalMet || count >= totalGoal) {
      return isDark ? '#3fa982' : '#14533d';
    }
    const ratio = count / totalGoal;
    if (ratio >= 0.6) {
      return isDark ? '#2c7e61' : '#3d8068';
    }
    if (ratio >= 0.25) {
      return isDark ? '#215846' : '#78aa96';
    }
    return isDark ? '#1b4034' : '#b4cfc4';
  };

  return (
    <div className="space-y-6">
      {/* Serene architectural sanctuary banner */}
      <div className="relative rounded-3xl overflow-hidden border border-[#e3e0d6] dark:border-[#22322c] min-h-[190px] flex items-end bg-[#17211d]">
        <img
          src="/src/assets/images/andalusian_light_arch_1798356923593.jpg"
          alt="Sunlit stone courtyard arch"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0d1512]/85 via-[#0d1512]/45 to-[#0d1512]/15" />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 w-full">
          <div>
            <p className="text-xs text-[#d6ded9] mb-1.5">Consistency &amp; rhythm</p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-white leading-tight">
              Your dhikr streak
            </h1>
          </div>
          <div className="sm:text-right text-white tabular-nums">
            <p className="font-display text-4xl font-medium leading-none">
              {stats.currentStreak}
              <span className="text-base font-sans font-normal text-[#d6ded9] ml-1.5">
                {stats.currentStreak === 1 ? 'day streak' : 'day streak'}
              </span>
            </p>
            <p className="text-xs text-[#d6ded9] mt-1">
              {stats.currentStreak > 0
                ? 'Keep the quiet habit alive today.'
                : 'Log a single remembrance to start a new streak.'}
            </p>
          </div>
        </div>
      </div>

      {/* 4-Column unboxed KPI strip */}
      <div className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-0 lg:divide-x divide-[#ece9e1] dark:divide-[#202e28]">
        <div className="lg:pr-6">
          <div className="flex items-center gap-1.5 text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1.5">
            <Flame className="w-3.5 h-3.5 text-[#8e6d2f] dark:text-[#c9a962]" aria-hidden="true" />
            <span>Current streak</span>
          </div>
          <p className="font-display text-3xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
            {stats.currentStreak}{' '}
            <span className="text-sm font-sans font-normal text-[#6e6c63] dark:text-[#96a39c]">
              days
            </span>
          </p>
        </div>
        <div className="lg:px-6">
          <div className="flex items-center gap-1.5 text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-[#14533d] dark:text-[#3fa982]" aria-hidden="true" />
            <span>Best streak</span>
          </div>
          <p className="font-display text-3xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
            {stats.bestStreak}{' '}
            <span className="text-sm font-sans font-normal text-[#6e6c63] dark:text-[#96a39c]">
              days
            </span>
          </p>
        </div>
        <div className="lg:px-6">
          <div className="flex items-center gap-1.5 text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1.5">
            <Calendar className="w-3.5 h-3.5 text-[#3b5266] dark:text-[#7c9cb8]" aria-hidden="true" />
            <span>Active (last 30d)</span>
          </div>
          <p className="font-display text-3xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
            {stats.activeDaysLast30}{' '}
            <span className="text-sm font-sans font-normal text-[#6e6c63] dark:text-[#96a39c]">
              / 30
            </span>
          </p>
        </div>
        <div className="lg:pl-6">
          <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1.5">Daily average (30d)</p>
          <p className="font-display text-3xl font-medium tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
            {stats.averageLast30}{' '}
            <span className="text-sm font-sans font-normal text-[#6e6c63] dark:text-[#96a39c]">
              / day
            </span>
          </p>
        </div>
      </div>

      {/* Main 2-column grid: 14-week Heatmap + 7-day Volume Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div>
                <h2 className="font-display text-xl font-medium text-[#17211d] dark:text-[#f5f3ec]">
                  98-day consistency map
                </h2>
                <p className="text-xs text-[#6e6c63] dark:text-[#96a39c]">
                  Select any square to inspect that day&apos;s counts
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-[#6e6c63] dark:text-[#96a39c]">
                <span>Less</span>
                {[
                  isDark ? '#1a2722' : '#eeebe3',
                  isDark ? '#1b4034' : '#b4cfc4',
                  isDark ? '#215846' : '#78aa96',
                  isDark ? '#2c7e61' : '#3d8068',
                  isDark ? '#3fa982' : '#14533d',
                ].map((c) => (
                  <span
                    key={c}
                    className="w-3 h-3 rounded-[4px] inline-block"
                    style={{ backgroundColor: c }}
                    aria-hidden="true"
                  />
                ))}
                <span>Goal</span>
              </div>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="inline-flex gap-1.5 min-w-max">
                {weeks.map((week, wIdx) => (
                  <div key={wIdx} className="flex flex-col gap-1.5">
                    {week.map((dateKey) => {
                      const entry = logsByDate[dateKey];
                      const isSelected = selectedDate === dateKey;
                      const isToday = dateKey === todayKey;
                      return (
                        <button
                          key={dateKey}
                          type="button"
                          onClick={() => setSelectedDate(dateKey)}
                          title={`${formatDisplayDate(dateKey)}: ${entry?.totalCount || 0} recitations`}
                          aria-label={`${formatFullDate(dateKey)}: ${entry?.totalCount || 0} recitations`}
                          className={`w-6 h-6 sm:w-7 sm:h-7 rounded-md transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14533d] ${
                            isSelected
                              ? 'ring-2 ring-[#8e6d2f] dark:ring-[#c9a962] scale-105'
                              : isToday
                                ? 'ring-1 ring-[#14533d]/50 dark:ring-[#3fa982]/60'
                                : 'hover:scale-105'
                          }`}
                          style={{ backgroundColor: getTileColor(entry) }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Selected Date Inspector */}
          <div className="mt-6 pt-5 border-t border-[#ece9e1] dark:border-[#202e28]">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-sm font-medium text-[#17211d] dark:text-[#f5f3ec]">
                {formatFullDate(selectedDate)}
              </p>
              <span className="text-xs tabular-nums text-[#6e6c63] dark:text-[#96a39c] flex items-center gap-1">
                {selectedEntry?.goalMet && (
                  <Check className="w-3.5 h-3.5 text-[#14533d] dark:text-[#3fa982]" />
                )}
                {selectedEntry?.totalCount || 0} total
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {DHIKR_LIST.map((item) => (
                <div
                  key={item.key}
                  className="bg-[#f7f6f2] dark:bg-[#0f1814] rounded-xl px-3 py-2.5"
                >
                  <p className="text-[11px] text-[#6e6c63] dark:text-[#96a39c] truncate">
                    {item.shortLabel}
                  </p>
                  <p className="text-base font-semibold tabular-nums text-[#17211d] dark:text-[#f5f3ec]">
                    {selectedEntry?.[item.key] || 0}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7-day volume chart */}
        <section className="lg:col-span-5 bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-6 sm:p-7 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-xl font-medium text-[#17211d] dark:text-[#f5f3ec] mb-1">
              Last 7 days
            </h2>
            <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-8 tabular-nums">
              Daily total vs {totalGoal} target
            </p>

            <div className="relative h-56 flex items-end justify-between gap-2.5 px-1">
              {/* Target reference dashed line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[#8e6d2f]/50 dark:border-[#c9a962]/45"
                style={{ bottom: `${Math.min(100, (totalGoal / maxBar) * 100)}%` }}
              >
                <span className="absolute -top-4 right-0 text-[10px] text-[#8e6d2f] dark:text-[#c9a962] tabular-nums">
                  Goal {totalGoal}
                </span>
              </div>

              {last7Days.map((key) => {
                const count = logsByDate[key]?.totalCount || 0;
                const heightPct = count > 0 ? Math.max(4, Math.round((count / maxBar) * 100)) : 2;
                const met = Boolean(logsByDate[key]?.goalMet) || count >= totalGoal;
                const dayLabel = parseDateKey(key).toLocaleDateString(undefined, {
                  weekday: 'short',
                });
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDate(key)}
                    className="flex-1 h-full flex flex-col items-center justify-end gap-2 group cursor-pointer"
                  >
                    <span className="text-[11px] tabular-nums text-[#6e6c63] dark:text-[#96a39c] group-hover:text-[#17211d] dark:group-hover:text-[#f5f3ec]">
                      {count}
                    </span>
                    <div className="w-full max-w-[36px] h-[160px] flex items-end">
                      <div
                        className="w-full rounded-t-xl transition-all duration-300 ease-out"
                        style={{
                          height: `${heightPct}%`,
                          backgroundColor: met
                            ? isDark
                              ? '#3fa982'
                              : '#14533d'
                            : count > 0
                              ? isDark
                                ? '#5e7e71'
                                : '#89b3a2'
                              : isDark
                                ? '#1c2a24'
                                : '#ebe8e0',
                        }}
                      />
                    </div>
                    <span
                      className={`text-xs ${
                        isToday
                          ? 'font-semibold text-[#17211d] dark:text-[#f5f3ec]'
                          : 'text-[#6e6c63] dark:text-[#96a39c]'
                      }`}
                    >
                      {dayLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 pt-5 border-t border-[#ece9e1] dark:border-[#202e28] text-xs text-[#6e6c63] dark:text-[#96a39c] leading-relaxed">
            Any day with at least one recorded remembrance keeps your streak active. Goal-met days appear in deep emerald.
          </p>
        </section>
      </div>
    </div>
  );
}

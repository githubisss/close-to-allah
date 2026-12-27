import React, { useMemo, useState } from 'react';
import { Check, Download, Minus, Plus } from 'lucide-react';
import {
  DailyLogEntry,
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
} from '../types/dhikr';
import {
  exportLogsToCsv,
  formatDayNumber,
  formatFullDate,
  formatShortWeekday,
  getLastNDays,
  getTodayKey,
  sumCounts,
} from '../lib/dates';

interface DailyLogViewProps {
  logsByDate: Record<string, DailyLogEntry>;
  goals: DhikrCounts;
  onUpdateDayCount: (dateKey: string, phraseKey: DhikrKey, nextValue: number) => void;
  isDark: boolean;
}

export function DailyLogView({
  logsByDate,
  goals,
  onUpdateDayCount,
  isDark,
}: DailyLogViewProps) {
  const todayKey = getTodayKey();
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const scrollerDays = useMemo(() => getLastNDays(14, todayKey), [todayKey]);
  const tableDays = useMemo(() => getLastNDays(14, todayKey).reverse(), [todayKey]);

  const selectedEntry = logsByDate[selectedDate];
  const totalGoal = sumCounts(goals);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mb-1">
            Physical beads or retroactive entry
          </p>
          <h1 className="font-display text-3xl font-medium text-[#17211d] dark:text-[#f5f3ec]">
            Daily log
          </h1>
        </div>
        <button
          type="button"
          onClick={() => exportLogsToCsv(logsByDate)}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#e3e0d6] dark:border-[#25362f] bg-white dark:bg-[#131e1a] text-xs font-medium text-[#17211d] dark:text-[#f5f3ec] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Horizontal 14-day date scroller */}
      <div className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-4 sm:p-5">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {scrollerDays.map((key) => {
            const active = key === selectedDate;
            const entry = logsByDate[key];
            const hasCount = (entry?.totalCount || 0) > 0;
            const goalMet = Boolean(entry?.goalMet);

            return (
              <button
                key={key}
                type="button"
                onClick={() => setSelectedDate(key)}
                className={`min-w-[52px] min-h-[68px] px-2.5 py-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer shrink-0 ${
                  active
                    ? 'bg-[#14533d] dark:bg-[#3fa982] text-white dark:text-[#0d1512]'
                    : 'hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] text-[#4a4942] dark:text-[#c7d1cb]'
                }`}
              >
                <span className="text-[11px] opacity-75">{formatShortWeekday(key)}</span>
                <span className="text-sm font-semibold tabular-nums">
                  {formatDayNumber(key)}
                </span>
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    backgroundColor: goalMet
                      ? active
                        ? '#ffffff'
                        : isDark
                          ? '#3fa982'
                          : '#14533d'
                      : hasCount
                        ? active
                          ? 'rgba(255,255,255,0.65)'
                          : isDark
                            ? '#c9a962'
                            : '#8e6d2f'
                        : 'transparent',
                  }}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* Direct editor for selected date */}
        <div className="mt-5 pt-5 border-t border-[#ece9e1] dark:border-[#202e28]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="font-display text-lg font-medium text-[#17211d] dark:text-[#f5f3ec]">
              {formatFullDate(selectedDate)}
            </h2>
            <span className="text-xs tabular-nums text-[#6e6c63] dark:text-[#96a39c]">
              {selectedEntry?.totalCount || 0} / {totalGoal} total
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {DHIKR_LIST.map((item) => {
              const current = selectedEntry?.[item.key] || 0;
              const goal = goals[item.key];
              const accent = isDark ? item.accentDark : item.accentLight;

              return (
                <div
                  key={item.key}
                  className="bg-[#f7f6f2] dark:bg-[#0e1713] rounded-2xl p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#17211d] dark:text-[#f5f3ec]">
                        {item.label}
                      </span>
                      <span
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-base text-[#6e6c63] dark:text-[#96a39c]"
                      >
                        {item.arabic}
                      </span>
                    </div>
                    <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] mt-0.5 tabular-nums">
                      Goal {goal}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDayCount(selectedDate, item.key, Math.max(0, current - 1))
                      }
                      disabled={current === 0}
                      aria-label={`Decrease ${item.label}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#17231e] border border-[#e3e0d6] dark:border-[#24342e] flex items-center justify-center text-[#17211d] dark:text-[#f5f3ec] disabled:opacity-35 cursor-pointer hover:bg-[#efede6] dark:hover:bg-[#1d2d26]"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      min={0}
                      max={100000}
                      value={current}
                      onChange={(e) => {
                        const parsed = parseInt(e.target.value, 10);
                        onUpdateDayCount(
                          selectedDate,
                          item.key,
                          Number.isNaN(parsed) ? 0 : Math.max(0, Math.min(100000, parsed))
                        );
                      }}
                      aria-label={`${item.label} count on ${selectedDate}`}
                      className="w-full min-h-[44px] rounded-xl bg-white dark:bg-[#17231e] border border-[#e3e0d6] dark:border-[#24342e] text-center text-sm font-semibold tabular-nums text-[#17211d] dark:text-[#f5f3ec] focus:outline-2 focus:outline-[#14533d]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateDayCount(
                          selectedDate,
                          item.key,
                          Math.min(100000, current + 1)
                        )
                      }
                      aria-label={`Increase ${item.label}`}
                      className="min-h-[44px] min-w-[44px] rounded-xl bg-white dark:bg-[#17231e] border border-[#e3e0d6] dark:border-[#24342e] flex items-center justify-center text-[#17211d] dark:text-[#f5f3ec] cursor-pointer hover:bg-[#efede6] dark:hover:bg-[#1d2d26]"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateDayCount(
                        selectedDate,
                        item.key,
                        Math.min(100000, current + goal)
                      )
                    }
                    className="w-full min-h-[38px] rounded-xl text-xs font-medium transition-opacity hover:opacity-85 cursor-pointer tabular-nums"
                    style={{
                      color: accent,
                      backgroundColor: isDark ? item.softBgDark : item.softBgLight,
                    }}
                  >
                    Add full round (+{goal})
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Ledger table of the last 14 days */}
      <div className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ece9e1] dark:border-[#202e28]">
          <h2 className="font-display text-lg font-medium text-[#17211d] dark:text-[#f5f3ec]">
            Recent ledger
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr className="text-left text-xs text-[#6e6c63] dark:text-[#96a39c] border-b border-[#ece9e1] dark:border-[#202e28]">
                <th className="py-3 px-6 font-medium whitespace-nowrap">Date</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">SubhanAllah</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Alhamdulillah</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Allahu Akbar</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Astaghfirullah</th>
                <th className="py-3 px-4 font-medium text-right whitespace-nowrap">Total</th>
                <th className="py-3 px-6 font-medium text-right whitespace-nowrap">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f0ea] dark:divide-[#1c2924]">
              {tableDays.map((key) => {
                const entry = logsByDate[key];
                const total = entry?.totalCount || 0;
                const met = Boolean(entry?.goalMet);
                const selected = key === selectedDate;
                return (
                  <tr
                    key={key}
                    onClick={() => setSelectedDate(key)}
                    className={`cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#f6f5f0] dark:bg-[#17241f]'
                        : 'hover:bg-[#faf9f6] dark:hover:bg-[#15201c]'
                    }`}
                  >
                    <td className="py-3.5 px-6 whitespace-nowrap font-medium text-[#17211d] dark:text-[#f5f3ec]">
                      {key === todayKey ? 'Today' : key}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#4a4942] dark:text-[#c7d1cb]">
                      {entry?.subhanallah || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#4a4942] dark:text-[#c7d1cb]">
                      {entry?.alhamdulillah || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#4a4942] dark:text-[#c7d1cb]">
                      {entry?.allahuAkbar || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#4a4942] dark:text-[#c7d1cb]">
                      {entry?.astaghfirullah || 0}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-[#17211d] dark:text-[#f5f3ec]">
                      {total}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap text-xs">
                      {met ? (
                        <span className="inline-flex items-center gap-1 font-medium text-[#14533d] dark:text-[#3fa982]">
                          <Check className="w-3.5 h-3.5" />
                          Goal met
                        </span>
                      ) : total > 0 ? (
                        <span className="text-[#8e6d2f] dark:text-[#c9a962]">In progress</span>
                      ) : (
                        <span className="text-[#8e8c82] dark:text-[#738079]">No entry</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

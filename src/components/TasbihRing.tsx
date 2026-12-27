import React, { useMemo, useState } from 'react';
import {
  Check,
  RotateCcw,
  Undo2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
  UserPreferences,
} from '../types/dhikr';

interface TasbihRingProps {
  activeKey: DhikrKey;
  onSelectKey: (key: DhikrKey) => void;
  counts: DhikrCounts;
  goals: DhikrCounts;
  onIncrement: (amount?: number) => void;
  onUndo: () => void;
  onResetPhrase: () => void;
  preferences: UserPreferences;
  onTogglePref: (pref: keyof UserPreferences) => void;
  isDark: boolean;
}

export function TasbihRing({
  activeKey,
  onSelectKey,
  counts,
  goals,
  onIncrement,
  onUndo,
  onResetPhrase,
  preferences,
  onTogglePref,
  isDark,
}: TasbihRingProps) {
  const [ripples, setRipples] = useState<number[]>([]);
  const [isPopping, setIsPopping] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const meta = useMemo(
    () => DHIKR_LIST.find((item) => item.key === activeKey) || DHIKR_LIST[0],
    [activeKey]
  );

  const count = counts[activeKey];
  const goal = Math.max(1, goals[activeKey]);
  const accent = isDark ? meta.accentDark : meta.accentLight;
  const softAccent = isDark ? meta.softBgDark : meta.softBgLight;

  // Progress inside current round
  const completedRounds = Math.floor(count / goal);
  const roundRemainder = count % goal;
  const displayRingCount = count > 0 && roundRemainder === 0 ? goal : roundRemainder;
  const progressFraction = Math.min(1, displayRingCount / goal);
  const isGoalMet = count >= goal;

  // Bead geometry: show exact bead count up to 50 beads (e.g. 33, 34), else 50 balanced tactile beads
  const beadCount = goal <= 50 ? goal : 50;
  const activeBeads = Math.round(progressFraction * beadCount);

  const size = 360;
  const center = size / 2;
  const beadRadius = 152;
  const arcRadius = 132;
  const circumference = 2 * Math.PI * arcRadius;
  const dashOffset = circumference * (1 - progressFraction);

  const beads = useMemo(() => {
    const items: Array<{ x: number; y: number; index: number; isMilestone: boolean }> = [];
    for (let i = 0; i < beadCount; i += 1) {
      const angle = (i / beadCount) * Math.PI * 2 - Math.PI / 2;
      const x = center + beadRadius * Math.cos(angle);
      const y = center + beadRadius * Math.sin(angle);
      const isMilestone =
        beadCount === 33
          ? (i + 1) % 11 === 0
          : beadCount === 34
            ? i === 10 || i === 21 || i === 33
            : (i + 1) % Math.max(1, Math.round(beadCount / 4)) === 0;
      items.push({ x, y, index: i, isMilestone });
    }
    return items;
  }, [beadCount]);

  const handleTap = () => {
    setConfirmReset(false);
    onIncrement(1);
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-2), id]);
    setIsPopping(true);
    window.setTimeout(() => setIsPopping(false), 180);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item !== id));
    }, 540);
  };

  const handleResetClick = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      window.setTimeout(() => setConfirmReset(false), 3500);
      return;
    }
    setConfirmReset(false);
    onResetPhrase();
  };

  return (
    <section
      aria-label="Interactive tasbih counter"
      className="bg-white dark:bg-[#131e1a] border border-[#e3e0d6] dark:border-[#22322c] rounded-3xl p-5 sm:p-8 flex flex-col items-center justify-between"
    >
      {/* 4-phrase interactive segmented switcher */}
      <div
        role="tablist"
        aria-label="Select dhikr phrase"
        className="w-full grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-[#f2f0ea] dark:bg-[#0d1512] rounded-2xl mb-6"
      >
        {DHIKR_LIST.map((item) => {
          const active = item.key === activeKey;
          const done = counts[item.key] >= goals[item.key];
          return (
            <button
              key={item.key}
              role="tab"
              aria-selected={active}
              type="button"
              onClick={() => {
                setConfirmReset(false);
                onSelectKey(item.key);
              }}
              className={`min-h-[44px] px-2.5 py-2 rounded-xl text-xs sm:text-[13px] font-medium transition-all whitespace-nowrap truncate flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#14533d] dark:focus-visible:outline-[#3fa982] ${
                active
                  ? 'bg-white dark:bg-[#1b2924] text-[#17211d] dark:text-[#f1f0eb] shadow-[0_1px_3px_rgba(23,33,29,0.08)]'
                  : 'text-[#6e6c63] dark:text-[#96a39c] hover:text-[#17211d] dark:hover:text-[#f1f0eb]'
              }`}
            >
              <span className="truncate">{item.shortLabel}</span>
              {done && (
                <Check
                  className="w-3.5 h-3.5 shrink-0"
                  style={{ color: isDark ? item.accentDark : item.accentLight }}
                  aria-label="Goal met"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Main tactile bead ring button */}
      <div className="relative flex flex-col items-center justify-center my-2 w-full max-w-[360px] aspect-square">
        {/* Expanding ripple feedback waves */}
        {ripples.map((id) => (
          <span
            key={id}
            aria-hidden="true"
            className="pointer-events-none absolute inset-6 rounded-full border-2 animate-tasbih-ripple"
            style={{ borderColor: accent }}
          />
        ))}

        <button
          type="button"
          onClick={handleTap}
          aria-label={`Count ${meta.label}. Current count ${count} of ${goal}. Tap or press Space to increment.`}
          className={`group relative w-full h-full rounded-full flex items-center justify-center select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#14533d] dark:focus-visible:outline-[#3fa982] transition-transform duration-150 active:scale-[0.985] ${
            isPopping ? 'animate-tasbih-pop' : ''
          }`}
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          {/* SVG Bead Ring + Progress Arc */}
          <svg
            viewBox={`0 0 ${size} ${size}`}
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Subtle base ring track */}
            <circle
              cx={center}
              cy={center}
              r={arcRadius}
              fill="none"
              stroke={isDark ? '#1e2c26' : '#ece9e1'}
              strokeWidth="2.5"
            />
            {/* Active smooth progress arc */}
            <circle
              cx={center}
              cy={center}
              r={arcRadius}
              fill="none"
              stroke={accent}
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              transform={`rotate(-90 ${center} ${center})`}
              className="transition-[stroke-dashoffset] duration-200 ease-out"
            />
            {/* Individual sculpted prayer beads */}
            {beads.map((bead) => {
              const lit = bead.index < activeBeads;
              const isLatest = bead.index === activeBeads - 1 && activeBeads > 0;
              const radius = isLatest ? 7 : bead.isMilestone ? 5.6 : 4.3;
              return (
                <circle
                  key={bead.index}
                  cx={bead.x}
                  cy={bead.y}
                  r={radius}
                  fill={
                    lit
                      ? accent
                      : bead.isMilestone
                        ? isDark
                          ? '#3a4a42'
                          : '#c9c4b7'
                        : isDark
                          ? '#26362f'
                          : '#dedad0'
                  }
                  className="transition-all duration-150 ease-out"
                />
              );
            })}
          </svg>

          {/* Soft inner circular surface */}
          <div
            className="relative w-[68%] h-[68%] rounded-full flex flex-col items-center justify-center text-center px-5 transition-colors duration-200"
            style={{ backgroundColor: softAccent }}
          >
            {/* Classical vocalized Arabic calligraphy */}
            <p
              dir="rtl"
              lang="ar"
              className="font-arabic text-3xl sm:text-[38px] font-bold text-[#17211d] dark:text-[#f5f3ec] tracking-normal mb-1.5 leading-snug"
            >
              {meta.arabic}
            </p>

            {/* English meaning */}
            <p className="text-xs sm:text-[13px] text-[#5c5a52] dark:text-[#b2beb7] mb-3 max-w-[190px] leading-snug">
              {meta.meaning}
            </p>

            {/* Giant tabular counter readout */}
            <div className="flex items-baseline justify-center gap-1.5 tabular-nums">
              <span
                className="font-display text-5xl sm:text-[58px] font-medium leading-none tracking-tight"
                style={{ color: accent }}
              >
                {count}
              </span>
              <span className="text-base sm:text-lg text-[#6e6c63] dark:text-[#96a39c] font-medium">
                / {goal}
              </span>
            </div>

            {/* Quiet unboxed round / goal status text */}
            <p className="mt-2.5 text-xs text-[#6e6c63] dark:text-[#96a39c] flex items-center gap-1.5">
              {isGoalMet ? (
                <>
                  <Check className="w-3.5 h-3.5" style={{ color: accent }} />
                  <span>
                    {completedRounds > 1
                      ? `Round ${completedRounds} complete`
                      : 'Daily goal met'}
                  </span>
                </>
              ) : (
                <span>Tap ring to count</span>
              )}
            </p>
          </div>
        </button>
      </div>

      {/* Quiet virtue line */}
      <p className="text-xs text-[#6e6c63] dark:text-[#96a39c] text-center max-w-xs mt-1 mb-5">
        {meta.note}
        <span className="hidden sm:inline"> · Press Space to count</span>
      </p>

      {/* Utility controls row */}
      <div className="w-full pt-4 border-t border-[#ece9e1] dark:border-[#202e28] flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={count === 0}
            className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#4a4942] dark:text-[#c7d1cb] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            title="Subtract 1"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={handleResetClick}
            disabled={count === 0}
            className={`min-h-[44px] px-3 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-35 disabled:pointer-events-none ${
              confirmReset
                ? 'bg-[#8e6d2f]/15 text-[#755822] dark:text-[#e3c67f]'
                : 'text-[#4a4942] dark:text-[#c7d1cb] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924]'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{confirmReset ? 'Tap to reset' : 'Reset'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onIncrement(goal)}
            className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#4a4942] dark:text-[#c7d1cb] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] whitespace-nowrap shrink-0 transition-colors cursor-pointer tabular-nums"
            title={`Add one full round (+${goal})`}
          >
            +{goal}
          </button>
          <button
            type="button"
            onClick={() => onTogglePref('soundEnabled')}
            aria-label={preferences.soundEnabled ? 'Mute bead sound' : 'Enable bead sound'}
            aria-pressed={preferences.soundEnabled}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              preferences.soundEnabled
                ? 'text-[#14533d] dark:text-[#3fa982] bg-[#e8f0ec] dark:bg-[#1b2e26]'
                : 'text-[#6e6c63] dark:text-[#899790] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924]'
            }`}
          >
            {preferences.soundEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onTogglePref('hapticsEnabled')}
            aria-label={
              preferences.hapticsEnabled ? 'Disable haptic feedback' : 'Enable haptic feedback'
            }
            aria-pressed={preferences.hapticsEnabled}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              preferences.hapticsEnabled
                ? 'text-[#14533d] dark:text-[#3fa982] bg-[#e8f0ec] dark:bg-[#1b2e26]'
                : 'text-[#6e6c63] dark:text-[#899790] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924]'
            }`}
          >
            <Vibrate className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CalendarDays,
  CircleDot,
  Flame,
  SlidersHorizontal,
} from 'lucide-react';
import {
  DailyLogEntry,
  DHIKR_LIST,
  DhikrCounts,
  DhikrKey,
  EMPTY_COUNTS,
  TabView,
  UserPreferences,
} from './types/dhikr';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './lib/firebase';
import {
  calculateStreaks,
  getTodayKey,
  isGoalMetForCounts,
  sumCounts,
} from './lib/dates';
import { playBeadClick, playBridgeStep, triggerHaptic } from './lib/sound';
import {
  buildDailyLogEntry,
  clampCount,
  loadLocalGoals,
  loadLocalLogs,
  loadLocalPrefs,
  loadTheme,
  sanitizeCounts,
  sanitizeGoals,
  sanitizePrefs,
  saveLocalGoals,
  saveLocalLogs,
  saveLocalPrefs,
  saveTheme,
} from './lib/storage';
import { DhikrRunner3D } from './components/DhikrRunner3D';
import { TasbihRing } from './components/TasbihRing';
import { TodayOverview } from './components/TodayOverview';
import { StreaksView } from './components/StreaksView';
import { DailyLogView } from './components/DailyLogView';
import { GoalsView } from './components/GoalsView';

const NAV_ITEMS: Array<{ id: TabView; label: string; shortLabel: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'counter', label: 'Counter', shortLabel: 'Counter', icon: CircleDot },
  { id: 'log', label: 'Daily Log', shortLabel: 'Log', icon: CalendarDays },
  { id: 'streaks', label: 'Streaks', shortLabel: 'Streaks', icon: Flame },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', icon: SlidersHorizontal },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabView>('counter');
  const [counterMode, setCounterMode] = useState<'runner' | 'ring'>('runner');
  const [activeKey, setActiveKey] = useState<DhikrKey>('subhanallah');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [logsByDate, setLogsByDate] = useState<Record<string, DailyLogEntry>>(() => loadLocalLogs());
  const [goals, setGoals] = useState<DhikrCounts>(() => loadLocalGoals());
  const [preferences, setPreferences] = useState<UserPreferences>(() => loadLocalPrefs());

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [syncState, setSyncState] = useState<'local' | 'saving' | 'synced'>('local');
  const [toast, setToast] = useState<string | null>(null);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const todayKey = getTodayKey();
  const isDark = theme === 'dark';

  // Track docs confirmed to exist in Firestore so we send create vs update cleanly
  const profileExistsRef = useRef(false);
  const existingLogDatesRef = useRef<Set<string>>(new Set());
  const pendingLogsRef = useRef<Map<string, DailyLogEntry>>(new Map());
  const pendingProfileRef = useRef(false);
  const flushTimerRef = useRef<number | null>(null);
  const latestGoalsRef = useRef(goals);
  const latestPrefsRef = useRef(preferences);
  const latestLogsRef = useRef(logsByDate);
  const toastTimerRef = useRef<number | null>(null);

  latestGoalsRef.current = goals;
  latestPrefsRef.current = preferences;
  latestLogsRef.current = logsByDate;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Keep <html> .dark class synchronized
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist local guest backup whenever state changes
  useEffect(() => {
    saveLocalLogs(logsByDate);
  }, [logsByDate]);

  useEffect(() => {
    saveLocalGoals(goals);
  }, [goals]);

  useEffect(() => {
    saveLocalPrefs(preferences);
  }, [preferences]);

  // Flush queued Firestore writes (debounced & coalesced for quota efficiency)
  const flushCloudWrites = useCallback(async (uid: string) => {
    if (!auth.currentUser || auth.currentUser.uid !== uid) return;
    if (!auth.currentUser.emailVerified) return;

    const logsToSave = Array.from(pendingLogsRef.current.entries());
    const shouldSaveProfile = pendingProfileRef.current;
    if (logsToSave.length === 0 && !shouldSaveProfile) return;

    pendingLogsRef.current.clear();
    pendingProfileRef.current = false;
    setSyncState('saving');

    try {
      const currentStats = calculateStreaks(latestLogsRef.current, getTodayKey());

      if (shouldSaveProfile) {
        const profilePath = `users/${uid}`;
        const profileRef = doc(db, 'users', uid);
        const displayName = (auth.currentUser.displayName || 'Member').trim().slice(0, 80) || 'Member';
        const safeGoals = sanitizeGoals(latestGoalsRef.current);
        const safePrefs = sanitizePrefs(latestPrefsRef.current);

        try {
          if (profileExistsRef.current) {
            await updateDoc(profileRef, {
              displayName,
              goals: safeGoals,
              preferences: safePrefs,
              lifetimeTotal: Math.min(100000000, currentStats.lifetimeTotal),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(profileRef, {
              ownerId: uid,
              displayName,
              goals: safeGoals,
              preferences: safePrefs,
              lifetimeTotal: Math.min(100000000, currentStats.lifetimeTotal),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            profileExistsRef.current = true;
          }
        } catch (err) {
          handleFirestoreError(
            err,
            profileExistsRef.current ? OperationType.UPDATE : OperationType.CREATE,
            profilePath
          );
        }
      }

      for (const [dateKey, entry] of logsToSave) {
        if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(dateKey)) continue;
        const safeCounts = sanitizeCounts(entry);
        const total = sumCounts(safeCounts);
        const logPath = `users/${uid}/dailyLogs/${dateKey}`;
        const logRef = doc(db, 'users', uid, 'dailyLogs', dateKey);

        try {
          if (existingLogDatesRef.current.has(dateKey)) {
            await updateDoc(logRef, {
              ...safeCounts,
              totalCount: total,
              goalMet: Boolean(entry.goalMet),
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(logRef, {
              ownerId: uid,
              dateKey,
              ...safeCounts,
              totalCount: total,
              goalMet: Boolean(entry.goalMet),
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            existingLogDatesRef.current.add(dateKey);
          }
        } catch (err) {
          handleFirestoreError(
            err,
            existingLogDatesRef.current.has(dateKey) ? OperationType.UPDATE : OperationType.CREATE,
            logPath
          );
        }
      }

      setSyncNotice(null);
      setSyncState('synced');
    } catch {
      setSyncNotice('Could not sync to cloud right now. Your counts are safe on this device.');
      setSyncState('local');
    }
  }, []);

  const scheduleCloudFlush = useCallback(
    (uid: string | undefined, includeProfile = false, logEntry?: DailyLogEntry) => {
      if (logEntry) {
        pendingLogsRef.current.set(logEntry.dateKey, logEntry);
      }
      if (includeProfile) {
        pendingProfileRef.current = true;
      }
      if (!uid) return;
      setSyncState('saving');
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
      flushTimerRef.current = window.setTimeout(() => {
        flushCloudWrites(uid).catch(() => {});
      }, 1500);
    },
    [flushCloudWrites]
  );

  // Flush on page hide / tab close
  useEffect(() => {
    const handleFlush = () => {
      if (user?.uid) {
        if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
        flushCloudWrites(user.uid).catch(() => {});
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') handleFlush();
    };
    window.addEventListener('beforeunload', handleFlush);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', handleFlush);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
    };
  }, [user, flushCloudWrites]);

  // Startup connectivity check + Firebase Auth listener
  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);

      if (!nextUser) {
        profileExistsRef.current = false;
        existingLogDatesRef.current.clear();
        pendingLogsRef.current.clear();
        pendingProfileRef.current = false;
        setSyncState('local');
        setSyncNotice(null);
        return;
      }

      if (!nextUser.emailVerified) {
        setSyncNotice('Please verify your Google email to enable cloud sync.');
        setSyncState('local');
        return;
      }

      // Load user's profile and last 120 daily logs
      const uid = nextUser.uid;
      try {
        const profileRef = doc(db, 'users', uid);
        let cloudGoals: DhikrCounts | null = null;
        let cloudPrefs: UserPreferences | null = null;

        try {
          const profileSnap = await getDoc(profileRef);
          if (profileSnap.exists()) {
            profileExistsRef.current = true;
            const data = profileSnap.data();
            cloudGoals = sanitizeGoals(data.goals as Partial<DhikrCounts>);
            cloudPrefs = sanitizePrefs(data.preferences as Partial<UserPreferences>);
            setGoals(cloudGoals);
            setPreferences(cloudPrefs);
          } else {
            profileExistsRef.current = false;
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        }

        const logsPath = `users/${uid}/dailyLogs`;
        const mergedLogs: Record<string, DailyLogEntry> = { ...loadLocalLogs() };
        const effectiveGoals = cloudGoals || latestGoalsRef.current;
        const datesToUpload: DailyLogEntry[] = [];
        const cloudKeys = new Set<string>();

        try {
          const q = query(
            collection(db, 'users', uid, 'dailyLogs'),
            where('ownerId', '==', uid),
            limit(120)
          );
          const snap = await getDocs(q);
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            const key = docSnap.id;
            cloudKeys.add(key);
            const cloudCounts = sanitizeCounts(d as Partial<DhikrCounts>);
            const localEntry = mergedLogs[key];

            // Keep whichever has more recorded counts during initial merge
            if (!localEntry || sumCounts(cloudCounts) >= localEntry.totalCount) {
              mergedLogs[key] = buildDailyLogEntry(key, cloudCounts, effectiveGoals);
            } else {
              datesToUpload.push(
                buildDailyLogEntry(key, localEntry, effectiveGoals)
              );
            }
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, logsPath);
        }

        existingLogDatesRef.current = cloudKeys;

        // Queue any local-only logs for upload so guest progress migrates cleanly
        for (const [key, entry] of Object.entries(mergedLogs)) {
          if (!cloudKeys.has(key) && entry.totalCount > 0) {
            datesToUpload.push(entry);
          }
        }

        setLogsByDate(mergedLogs);
        setSyncNotice(null);

        if (!profileExistsRef.current || datesToUpload.length > 0) {
          pendingProfileRef.current = true;
          datesToUpload.forEach((entry) => {
            pendingLogsRef.current.set(entry.dateKey, entry);
          });
          await flushCloudWrites(uid);
        } else {
          setSyncState('synced');
        }
      } catch {
        setSyncNotice('Cloud data could not be loaded. Working from local backup.');
        setSyncState('local');
      }
    });

    return () => unsub();
  }, [flushCloudWrites]);

  const todayCounts: DhikrCounts = useMemo(() => {
    const entry = logsByDate[todayKey];
    if (!entry) return { ...EMPTY_COUNTS };
    return {
      subhanallah: entry.subhanallah,
      alhamdulillah: entry.alhamdulillah,
      allahuAkbar: entry.allahuAkbar,
      astaghfirullah: entry.astaghfirullah,
    };
  }, [logsByDate, todayKey]);

  const stats = useMemo(
    () => calculateStreaks(logsByDate, todayKey),
    [logsByDate, todayKey]
  );

  const updateDayEntry = useCallback(
    (dateKey: string, nextCounts: DhikrCounts, nextGoals: DhikrCounts = goals) => {
      const entry = buildDailyLogEntry(dateKey, nextCounts, nextGoals);
      setLogsByDate((prev) => ({
        ...prev,
        [dateKey]: entry,
      }));
      scheduleCloudFlush(user?.uid, true, entry);
      return entry;
    },
    [goals, scheduleCloudFlush, user]
  );

  const handleIncrement = useCallback(
    (amount = 1, fromRunner = false) => {
      const prevCount = todayCounts[activeKey];
      const nextCount = clampCount(prevCount + amount);
      const goal = goals[activeKey];
      const reachedMilestone = prevCount < goal && nextCount >= goal;
      const meta = DHIKR_LIST.find((d) => d.key === activeKey);

      if (preferences.soundEnabled) {
        if (fromRunner) {
          playBridgeStep(reachedMilestone, nextCount);
        } else {
          playBeadClick(reachedMilestone);
        }
      }
      if (preferences.hapticsEnabled) triggerHaptic(reachedMilestone);

      const nextCounts: DhikrCounts = {
        ...todayCounts,
        [activeKey]: nextCount,
      };
      updateDayEntry(todayKey, nextCounts, goals);

      if (reachedMilestone && meta) {
        const allDone = isGoalMetForCounts(nextCounts, goals);
        showToast(
          allDone
            ? 'All four daily dhikr goals completed'
            : `${meta.label} goal reached · ${goal}`
        );

        if (preferences.autoAdvance && !allDone) {
          const idx = DHIKR_LIST.findIndex((d) => d.key === activeKey);
          for (let offset = 1; offset < DHIKR_LIST.length; offset += 1) {
            const candidate = DHIKR_LIST[(idx + offset) % DHIKR_LIST.length];
            if (nextCounts[candidate.key] < goals[candidate.key]) {
              window.setTimeout(() => setActiveKey(candidate.key), 550);
              break;
            }
          }
        }
      }
    },
    [activeKey, goals, preferences, showToast, todayCounts, todayKey, updateDayEntry]
  );

  const handleRunnerJumpCount = useCallback(() => {
    handleIncrement(1, true);
  }, [handleIncrement]);

  const handleUndo = useCallback(() => {
    const current = todayCounts[activeKey];
    if (current <= 0) return;
    updateDayEntry(
      todayKey,
      { ...todayCounts, [activeKey]: Math.max(0, current - 1) },
      goals
    );
  }, [activeKey, goals, todayCounts, todayKey, updateDayEntry]);

  const handleResetPhrase = useCallback(() => {
    const meta = DHIKR_LIST.find((d) => d.key === activeKey);
    updateDayEntry(todayKey, { ...todayCounts, [activeKey]: 0 }, goals);
    if (meta) showToast(`${meta.label} reset for today`);
  }, [activeKey, goals, showToast, todayCounts, todayKey, updateDayEntry]);

  const handleResetToday = useCallback(() => {
    updateDayEntry(todayKey, { ...EMPTY_COUNTS }, goals);
    showToast("Today's counts reset to zero");
  }, [goals, showToast, todayKey, updateDayEntry]);

  const handleUpdateDayCount = useCallback(
    (dateKey: string, phraseKey: DhikrKey, nextValue: number) => {
      const existing = logsByDate[dateKey];
      const base: DhikrCounts = existing
        ? {
            subhanallah: existing.subhanallah,
            alhamdulillah: existing.alhamdulillah,
            allahuAkbar: existing.allahuAkbar,
            astaghfirullah: existing.astaghfirullah,
          }
        : { ...EMPTY_COUNTS };
      updateDayEntry(dateKey, { ...base, [phraseKey]: clampCount(nextValue) }, goals);
    },
    [goals, logsByDate, updateDayEntry]
  );

  const handleChangeGoal = useCallback(
    (key: DhikrKey, value: number) => {
      const nextGoals = sanitizeGoals({ ...goals, [key]: value });
      setGoals(nextGoals);
      // Re-evaluate today's goalMet flag
      const updatedToday = buildDailyLogEntry(todayKey, todayCounts, nextGoals);
      setLogsByDate((prev) => ({ ...prev, [todayKey]: updatedToday }));
      scheduleCloudFlush(user?.uid, true, updatedToday);
    },
    [goals, scheduleCloudFlush, todayCounts, todayKey, user]
  );

  const handleApplyPreset = useCallback(
    (preset: DhikrCounts) => {
      const safe = sanitizeGoals(preset);
      setGoals(safe);
      const updatedToday = buildDailyLogEntry(todayKey, todayCounts, safe);
      setLogsByDate((prev) => ({ ...prev, [todayKey]: updatedToday }));
      scheduleCloudFlush(user?.uid, true, updatedToday);
      showToast('Daily targets updated');
    },
    [scheduleCloudFlush, showToast, todayCounts, todayKey, user]
  );

  const handleTogglePref = useCallback(
    (pref: keyof UserPreferences) => {
      const next = { ...preferences, [pref]: !preferences[pref] };
      setPreferences(next);
      latestPrefsRef.current = next;
      scheduleCloudFlush(user?.uid, true);
    },
    [preferences, scheduleCloudFlush, user]
  );

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSignIn = useCallback(async () => {
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google');
    } catch {
      showToast('Sign-in was canceled or unavailable');
    } finally {
      setAuthLoading(false);
    }
  }, [showToast]);

  const handleSignOut = useCallback(async () => {
    try {
      if (user?.uid) {
        if (flushTimerRef.current) window.clearTimeout(flushTimerRef.current);
        await flushCloudWrites(user.uid);
      }
      await signOut(auth);
      showToast('Signed out');
    } catch {
      showToast('Could not sign out right now');
    }
  }, [flushCloudWrites, showToast, user]);

  // Keyboard shortcut: Space / Enter increments on classic Bead Ring view (3D runner owns Space in runner mode)
  useEffect(() => {
    if (activeTab !== 'counter' || counterMode !== 'ring') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' && e.code !== 'Enter') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button' || tag === 'a' || tag === 'select') {
        return;
      }
      e.preventDefault();
      handleIncrement(1, false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, counterMode, handleIncrement]);

  const firstName = user?.displayName?.split(' ')[0] || 'Account';

  return (
    <div className="min-h-screen bg-[#f7f6f2] dark:bg-[#0d1512] text-[#17211d] dark:text-[#f1f0eb] sanctuary-backdrop flex flex-col">
      {/* Strict 3-Zone Top Bar Contract (Brand · 4 Nav Links · 1 Primary Action) */}
      <header className="sticky top-0 z-30 h-14 lg:h-16 bg-[#f7f6f2]/88 dark:bg-[#0d1512]/88 backdrop-blur-md border-b border-[#e5e2d9] dark:border-[#1d2b25]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('counter')}
            className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[#17211d] dark:text-[#f5f3ec] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#14533d]"
          >
            Tasbih
          </button>

          {/* Zone 2: 4 clean single-line nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#14533d] dark:text-[#3fa982] border-[#14533d] dark:border-[#3fa982]'
                      : 'text-[#5e5c54] dark:text-[#96a39c] border-transparent hover:text-[#17211d] dark:hover:text-[#f5f3ec]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setActiveTab('goals')}
                className="min-h-[38px] px-4 py-1.5 rounded-xl border border-[#dcd8cc] dark:border-[#24352e] bg-white dark:bg-[#131e1a] text-xs font-medium text-[#17211d] dark:text-[#f5f3ec] hover:bg-[#f2f0ea] dark:hover:bg-[#1a2722] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {firstName}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authLoading || !authReady}
                className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#14533d] dark:bg-[#3fa982] text-white dark:text-[#0d1512] text-xs font-medium hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0 transition-opacity cursor-pointer"
              >
                {authLoading ? 'Signing in...' : 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      {activeTab === 'counter' && counterMode === 'runner' ? (
        <main className="flex-1 w-full relative">
          <DhikrRunner3D
            activeKey={activeKey}
            onSelectKey={setActiveKey}
            counts={todayCounts}
            goals={goals}
            stats={stats}
            onJumpCount={handleRunnerJumpCount}
            onUndo={handleUndo}
            onSwitchToRing={() => setCounterMode('ring')}
            preferences={preferences}
            onTogglePref={handleTogglePref}
            isDark={isDark}
          />
        </main>
      ) : (
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 lg:pb-12">
          {syncNotice && (
            <div className="mb-5 px-4 py-3 rounded-2xl bg-[#f4eee0] dark:bg-[#232018] text-xs text-[#6d5424] dark:text-[#e3c67f] flex items-center justify-between gap-3">
              <span>{syncNotice}</span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeTab === 'counter' && (
            <div className="space-y-4">
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setCounterMode('runner')}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#e3e0d6] dark:border-[#24342e] bg-white dark:bg-[#131e1a] text-xs font-medium text-[#14533d] dark:text-[#3fa982] hover:bg-[#f2f0ea] dark:hover:bg-[#1b2924] transition-colors cursor-pointer"
                >
                  Open 3D Bridge Runner
                </button>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-7 flex flex-col">
                  <TasbihRing
                    activeKey={activeKey}
                    onSelectKey={setActiveKey}
                    counts={todayCounts}
                    goals={goals}
                    onIncrement={(amount) => handleIncrement(amount, false)}
                    onUndo={handleUndo}
                    onResetPhrase={handleResetPhrase}
                    preferences={preferences}
                    onTogglePref={handleTogglePref}
                    isDark={isDark}
                  />
                </div>
                <div className="lg:col-span-5 flex flex-col">
                  <TodayOverview
                    activeKey={activeKey}
                    onSelectKey={setActiveKey}
                    counts={todayCounts}
                    goals={goals}
                    stats={stats}
                    onNavigate={setActiveTab}
                    isDark={isDark}
                    isSignedIn={Boolean(user)}
                    syncState={syncState}
                  />
                </div>
              </div>
            </div>
          )}

        {activeTab === 'log' && (
          <DailyLogView
            logsByDate={logsByDate}
            goals={goals}
            onUpdateDayCount={handleUpdateDayCount}
            isDark={isDark}
          />
        )}

        {activeTab === 'streaks' && (
          <StreaksView
            logsByDate={logsByDate}
            goals={goals}
            stats={stats}
            isDark={isDark}
          />
        )}

        {activeTab === 'goals' && (
          <GoalsView
            goals={goals}
            onChangeGoal={handleChangeGoal}
            onApplyPreset={handleApplyPreset}
            preferences={preferences}
            onTogglePref={handleTogglePref}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onResetToday={handleResetToday}
            userEmail={user?.email || null}
            userDisplayName={user?.displayName || null}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            authLoading={authLoading}
          />
        )}
        </main>
      )}

      {/* Quiet Desktop Footer (hidden in full-viewport 3D runner mode) */}
      {!(activeTab === 'counter' && counterMode === 'runner') && (
        <footer className="hidden lg:block border-t border-[#e8e5dc] dark:border-[#1a2722] py-5">
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between text-xs text-[#6e6c63] dark:text-[#7c8a83]">
            <span>Tasbih · Daily Remembrance</span>
            <span>
              SubhanAllah · Alhamdulillah · Allahu Akbar · Astaghfirullah
            </span>
          </div>
        </footer>
      )}

      {/* Mobile Fixed Bottom Thumb-Zone Tab Bar (h-16 = 64px; combined sticky = 120px <= 15% of 844px) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-[#f7f6f2]/92 dark:bg-[#0d1512]/92 backdrop-blur-md border-t border-[#e5e2d9] dark:border-[#1d2b25]"
      >
        <div className="grid grid-cols-4 h-full">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#14533d] dark:text-[#3fa982]'
                    : 'text-[#6e6c63] dark:text-[#86948d]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium leading-none">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Quiet Milestone / Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-[#17211d] dark:bg-[#f1f0eb] text-[#f7f6f2] dark:text-[#0d1512] text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

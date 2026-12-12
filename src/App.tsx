import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CalendarCheck2,
  Home,
  IndianRupee,
  LogOut,
  Menu,
  NotebookPen,
  Plus,
  Search,
  Sparkles,
  Timer,
  X,
} from 'lucide-react';
import { AppToast, ShiftType, TabId } from './types/app';
import { useAppStorage } from './hooks/useAppStorage';
import { useRoutineTimers } from './hooks/useRoutineTimers';
import { useRoutineAlarms } from './hooks/useRoutineAlarms';
import {
  formatCountdown,
  getMoneyRecordSummary,
  getTodayKey,
} from './utils/dateAndMath';
import {
  cancelRoutineFollowup,
  grantNotificationPermission,
  initNotificationEngine,
  syncAllRoutineNotifications,
} from './utils/notificationManager';
import { HomeTab } from './components/HomeTab';
import { RoutineTab } from './components/RoutineTab';
import { NotesTab } from './components/NotesTab';
import { MoneyTab } from './components/MoneyTab';
import { ToastBanner } from './components/ToastBanner';
import { AlarmRingModal } from './components/AlarmRingModal';
import { LoginPage } from './components/LoginPage';
import {
  AuthUser,
  getCurrentUser,
  logoutUser,
} from './services/authService';

const NAV_TABS: {
  id: TabId;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'routine', label: 'Routine', Icon: CalendarCheck2 },
  { id: 'notes', label: 'Notes', Icon: NotebookPen },
  { id: 'money', label: 'Money', Icon: IndianRupee },
];

export default function App() {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(() =>
    getCurrentUser()
  );

  const handleLogin = useCallback((user: AuthUser) => {
    setCurrentUser(user);
  }, []);

  const handleLogout = useCallback(() => {
    logoutUser();
    setCurrentUser(null);
  }, []);

  if (!currentUser) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return <AuthenticatedApp user={currentUser} onLogout={handleLogout} />;
}

interface AuthenticatedAppProps {
  user: AuthUser;
  onLogout: () => void;
}

function AuthenticatedApp({ user, onLogout }: AuthenticatedAppProps) {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<AppToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [routineAddTrigger, setRoutineAddTrigger] = useState(0);
  const [notesAddTrigger, setNotesAddTrigger] = useState(0);
  const [notesSearchOpen, setNotesSearchOpen] = useState(false);
  const [moneyAddTrigger, setMoneyAddTrigger] = useState(0);

  const storage = useAppStorage();
  const todayKey = useMemo(() => getTodayKey(), []);
  const todayShift = storage.getShiftForDate(todayKey);

  const notify = useCallback(
    (
      title: string,
      message?: string,
      tone: 'neutral' | 'success' | 'warning' = 'neutral'
    ) => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: `${Date.now()}`,
        title,
        message,
        tone,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
      }, 3400);
    },
    []
  );

  // Startup: Create Android Max-Importance channels + register Mark Done / Snooze 10 Min action listeners
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    initNotificationEngine({
      onMarkDone: (routineId, dateKey, title) => {
        storage.markRoutineCompleted(dateKey, routineId);
        notify(
          'Marked Done from Alarm',
          `${title || 'Routine task'} completed · Follow-up alerts cancelled.`,
          'success'
        );
      },
      onSnooze10: (_routineId, title) => {
        notify(
          'Snoozed 10 Minutes',
          `${title} will ring again in 10 minutes.`,
          'neutral'
        );
      },
    })
      .then((unsub) => {
        cleanup = unsub;
      })
      .catch(() => {});

    return () => {
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const syncTodayAlarmsSilently = useCallback(
    async (shiftOverride?: ShiftType) => {
      const targetShift = shiftOverride || todayShift;
      const todayRoutines = storage.getRoutinesForDate(todayKey);
      const completedTodayIds = todayRoutines
        .filter((r) => storage.isRoutineCompleted(todayKey, r.id))
        .map((r) => r.id);

      return syncAllRoutineNotifications(
        storage.routines,
        targetShift,
        completedTodayIds
      );
    },
    [
      storage.routines,
      storage.getRoutinesForDate,
      storage.isRoutineCompleted,
      todayKey,
      todayShift,
    ]
  );

  const handleToggleTodayShift = useCallback(
    (shift: ShiftType) => {
      storage.setShiftForDate(todayKey, shift);
      syncTodayAlarmsSilently(shift).catch(() => {});
      notify(`Today set to Shift ${shift}`, 'Routines & alarms updated', 'success');
    },
    [storage.setShiftForDate, todayKey, syncTodayAlarmsSilently, notify]
  );

  const handleHomeToggleRoutine = useCallback(
    (dateKey: string, routineId: string) => {
      const nowCompleted = storage.toggleRoutineCompletion(dateKey, routineId);
      if (nowCompleted && dateKey === todayKey) {
        cancelRoutineFollowup(routineId).catch(() => {});
      }
    },
    [storage.toggleRoutineCompletion, todayKey]
  );

  const routineTimers = useRoutineTimers({
    routines: storage.routines,
    onCompleteRoutine: storage.markRoutineCompleted,
    onNotify: notify,
  });

  const routineAlarms = useRoutineAlarms({
    todayShift,
    getRoutinesForDate: storage.getRoutinesForDate,
    isRoutineCompleted: storage.isRoutineCompleted,
    onMarkCompleted: storage.markRoutineCompleted,
    onNotify: notify,
  });

  const handleQuickBellSync = useCallback(async () => {
    const perm = await grantNotificationPermission();
    const res = await syncTodayAlarmsSilently();

    if (perm === 'denied') {
      notify(
        'Notifications blocked',
        'Enable notifications in browser or Android settings.',
        'warning'
      );
      return;
    }

    notify(
      'Closed-App Alarms Synced',
      `${res.timedCount} exact alarm${
        res.timedCount === 1 ? '' : 's'
      } + ${res.followupCount} motivational (+15m & +45m) alert${
        res.followupCount === 1 ? '' : 's'
      } ready.`,
      'success'
    );
  }, [syncTodayAlarmsSilently, notify]);

  // Stable callbacks so React.memo on HomeTab / RoutineTab / NotesTab / MoneyTab never breaks
  const handleQuickAddRoutine = useCallback(() => {
    setActiveTab('routine');
    setRoutineAddTrigger((c) => c + 1);
  }, []);

  const handleCloseNotesSearch = useCallback(() => {
    setNotesSearchOpen(false);
  }, []);

  const handleOpenRoutineTab = useCallback(() => {
    setActiveTab('routine');
  }, []);

  const handleDismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const drawerStats = useMemo(() => {
    if (!drawerOpen) {
      return { completedCount: 0, totalToday: 0, notesCount: 0, totalRemaining: 0 };
    }
    const todayRoutines = storage.getRoutinesForDate(todayKey);
    const completedCount = todayRoutines.filter((r) =>
      storage.isRoutineCompleted(todayKey, r.id)
    ).length;
    const totalRemaining = storage.moneyRecords.reduce(
      (sum, rec) => sum + getMoneyRecordSummary(rec).remaining,
      0
    );
    return {
      completedCount,
      totalToday: todayRoutines.length,
      notesCount: storage.notes.length,
      totalRemaining,
    };
  }, [
    drawerOpen,
    storage.getRoutinesForDate,
    storage.isRoutineCompleted,
    storage.moneyRecords,
    storage.notes.length,
    todayKey,
  ]);

  const activeTabIndex = NAV_TABS.findIndex((t) => t.id === activeTab);

  return (
    <div className="sapphire-backdrop min-h-dvh text-white">
      <div className="flex min-h-dvh w-full flex-col">
        {/* Fast Zero-Blur Deep Sapphire Sticky Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-sky-400/20 bg-[#061336] px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5">
            {activeTab === 'home' || activeTab === 'routine' ? (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                aria-label="Open menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-sky-100 transition-colors hover:bg-white/10 active:scale-95"
              >
                <Menu className="h-5 w-5" />
              </button>
            ) : activeTab === 'notes' ? (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white">
                <NotebookPen className="h-4.5 w-4.5" />
              </div>
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white">
                <IndianRupee className="h-4.5 w-4.5" />
              </div>
            )}

            {(activeTab === 'notes' || activeTab === 'money') && (
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                {activeTab === 'notes' ? 'Notes' : 'Money'}
              </h1>
            )}
          </div>

          {(activeTab === 'home' || activeTab === 'routine') && (
            <h1 className="max-w-[200px] truncate text-base font-extrabold tracking-tight text-white sm:max-w-xs sm:text-lg">
              {activeTab === 'home'
                ? `Hi, ${user.name.split(/\s+/)[0]}`
                : 'Routine'}
            </h1>
          )}

          <div className="flex items-center gap-1">
            {activeTab === 'home' && (
              <>
                <button
                  type="button"
                  onClick={handleQuickBellSync}
                  aria-label="Sync routine notifications"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-sky-100 transition-colors hover:bg-white/10 hover:text-cyan-300 active:scale-95"
                >
                  <Bell className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Log out"
                  title="Switch account / Log out"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-sky-100 transition-colors hover:bg-white/10 hover:text-amber-300 active:scale-95"
                >
                  <LogOut className="h-4.5 w-4.5" />
                </button>
              </>
            )}

            {activeTab === 'routine' && (
              <button
                type="button"
                onClick={() => setRoutineAddTrigger((c) => c + 1)}
                aria-label="Add routine"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-cyan-300 transition-colors hover:bg-white/10 active:scale-95"
              >
                <Plus className="h-6 w-6 stroke-[2.5]" />
              </button>
            )}

            {activeTab === 'notes' && (
              <>
                <button
                  type="button"
                  onClick={() => setNotesSearchOpen((v) => !v)}
                  aria-label="Search notes"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-sky-100 transition-colors hover:bg-white/10 hover:text-white active:scale-95"
                >
                  <Search className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setNotesAddTrigger((c) => c + 1)}
                  aria-label="Add note"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-cyan-300 transition-colors hover:bg-white/10 active:scale-95"
                >
                  <Plus className="h-6 w-6 stroke-[2.5]" />
                </button>
              </>
            )}

            {activeTab === 'money' && (
              <button
                type="button"
                onClick={() => setMoneyAddTrigger((c) => c + 1)}
                aria-label="Add udhaar entry"
                className="flex h-10 w-10 items-center justify-center rounded-xl text-cyan-300 transition-colors hover:bg-white/10 active:scale-95"
              >
                <Plus className="h-6 w-6 stroke-[2.5]" />
              </button>
            )}
          </div>
        </header>

        {/* Full-Width Responsive Scrollable Main Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 sm:px-6 lg:px-8">
          {activeTab === 'home' && (
            <HomeTab
              todayShift={todayShift}
              onChangeTodayShift={handleToggleTodayShift}
              allRoutines={storage.routines}
              getShiftForDate={storage.getShiftForDate}
              getRoutinesForDate={storage.getRoutinesForDate}
              isRoutineCompleted={storage.isRoutineCompleted}
              onToggleRoutine={handleHomeToggleRoutine}
              onMarkRoutineCompleted={storage.markRoutineCompleted}
              getMissedReason={storage.getMissedReason}
              onSaveMissedReasonsBatch={storage.saveMissedReasonsBatch}
              dailySmallTaskDoneByDate={storage.dailySmallTaskDoneByDate}
              onToggleDailySmallTask={storage.toggleDailySmallTask}
              moneyRecords={storage.moneyRecords}
              onNavigateTab={setActiveTab}
              onQuickAddRoutine={handleQuickAddRoutine}
              onNotify={notify}
              getTimerState={routineTimers.getTimerState}
              onStartTimer={routineTimers.startTimer}
              onPauseTimer={routineTimers.pauseTimer}
              onResetTimer={routineTimers.resetTimer}
            />
          )}

          {activeTab === 'routine' && (
            <RoutineTab
              routines={storage.routines}
              getShiftForDate={storage.getShiftForDate}
              setShiftForDate={storage.setShiftForDate}
              getRoutinesForDate={storage.getRoutinesForDate}
              isRoutineCompleted={storage.isRoutineCompleted}
              toggleRoutineCompletion={storage.toggleRoutineCompletion}
              getMissedReason={storage.getMissedReason}
              saveMissedReason={storage.saveMissedReason}
              dailySmallTaskDoneByDate={storage.dailySmallTaskDoneByDate}
              onToggleDailySmallTask={storage.toggleDailySmallTask}
              saveRoutine={storage.saveRoutine}
              deleteRoutine={storage.deleteRoutine}
              onNotify={notify}
              externalAddTrigger={routineAddTrigger}
              getTimerState={routineTimers.getTimerState}
              onStartTimer={routineTimers.startTimer}
              onPauseTimer={routineTimers.pauseTimer}
              onResetTimer={routineTimers.resetTimer}
              onMarkRoutineCompleted={storage.markRoutineCompleted}
              onTestAlarm={routineAlarms.testAlarmPreview}
            />
          )}

          {activeTab === 'notes' && (
            <NotesTab
              notes={storage.notes}
              saveNote={storage.saveNote}
              toggleNoteImportant={storage.toggleNoteImportant}
              deleteNote={storage.deleteNote}
              onNotify={notify}
              externalAddTrigger={notesAddTrigger}
              externalSearchOpen={notesSearchOpen}
              onCloseSearch={handleCloseNotesSearch}
              getShiftForDate={storage.getShiftForDate}
              getRoutinesForDate={storage.getRoutinesForDate}
              isRoutineCompleted={storage.isRoutineCompleted}
              onOpenRoutine={handleOpenRoutineTab}
            />
          )}

          {activeTab === 'money' && (
            <MoneyTab
              records={storage.moneyRecords}
              saveMoneyRecord={storage.saveMoneyRecord}
              addMoneyPayment={storage.addMoneyPayment}
              deleteMoneyPayment={storage.deleteMoneyPayment}
              addMoneyLoan={storage.addMoneyLoan}
              deleteMoneyLoan={storage.deleteMoneyLoan}
              deleteMoneyRecord={storage.deleteMoneyRecord}
              onNotify={notify}
              externalAddTrigger={moneyAddTrigger}
            />
          )}
        </main>

        {/* Compact Floating Active Timer Bar when browsing Notes/Money */}
        {activeTab !== 'routine' &&
          activeTab !== 'home' &&
          routineTimers.activeTimersSummary.length > 0 && (
            <div className="fixed inset-x-0 bottom-[74px] z-35 px-4 sm:px-6">
              <button
                type="button"
                onClick={handleOpenRoutineTab}
                className="glass-panel-cyan mx-auto flex w-full max-w-xl items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-left transition-transform duration-150 active:scale-[0.98]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      routineTimers.activeTimersSummary[0].timer.status ===
                      'running'
                        ? 'bg-cyan-400/20 text-cyan-200'
                        : 'bg-amber-400/20 text-amber-200'
                    }`}
                  >
                    <Timer className="h-4.5 w-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {routineTimers.activeTimersSummary[0].title}
                    </p>
                    <p className="text-[11px] text-sky-200/85">
                      {routineTimers.activeTimersSummary[0].timer.status ===
                      'running'
                        ? 'Timer running · Tap to open'
                        : 'Timer paused · Tap to resume'}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-sm font-extrabold text-cyan-200 tabular-nums">
                  {formatCountdown(
                    routineTimers.activeTimersSummary[0].remainingSeconds
                  )}
                </span>
              </button>
            </div>
          )}

        {/* Fixed Zero-Blur Deep Sapphire 4-Tab Bottom Navigation Bar */}
        <nav
          aria-label="Primary navigation"
          className="pb-safe fixed inset-x-0 bottom-0 z-40 w-full border-t border-sky-400/25 bg-[#05102E] px-3 pt-1.5 pb-2 shadow-[0_-6px_20px_rgba(2,8,26,0.55)] sm:px-6"
        >
          <div className="relative mx-auto grid w-full max-w-3xl grid-cols-4 items-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0.5 bottom-0.5 left-0 flex w-1/4 items-center justify-center transition-transform duration-150 ease-out will-change-transform"
              style={{
                transform: `translate3d(${activeTabIndex * 100}%, 0, 0)`,
              }}
            >
              <div className="h-12 w-[78%] max-w-[120px] rounded-2xl bg-gradient-to-b from-blue-500/35 to-cyan-400/20 ring-1 ring-cyan-300/50" />
            </div>

            {NAV_TABS.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setActiveTab(id);
                    if (id !== 'notes') setNotesSearchOpen(false);
                  }}
                  aria-current={active ? 'page' : undefined}
                  className={`relative z-10 flex min-h-[54px] flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors duration-150 ${
                    active
                      ? 'text-white'
                      : 'text-sky-200/70 hover:text-white'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 ${
                      active
                        ? 'stroke-[2.3] text-cyan-200'
                        : 'stroke-[1.9]'
                    }`}
                  />
                  <span
                    className={`text-[11px] leading-none ${
                      active ? 'font-bold text-white' : 'font-medium'
                    }`}
                  >
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Deep Sapphire Slide-out Menu Drawer (zero backdrop-blur) */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex">
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-[#02081B]/75"
          />
          <aside className="animate-tab-enter relative z-10 flex h-full w-72 max-w-[82vw] flex-col border-r border-sky-400/30 bg-[#07163E] p-5 text-white shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="glow-pill-active flex h-10 w-10 items-center justify-center rounded-xl text-white">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-extrabold text-white">
                    MyLife Manager
                  </p>
                  <p className="text-[11px] text-sky-200/80">
                    Offline · LocalStorage Ready
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close drawer"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Today's Quick Shift Switcher */}
            <div className="glass-panel mt-5 rounded-2xl p-3.5">
              <p className="text-[11px] font-semibold text-sky-200/85">
                Today&apos;s Active Shift
              </p>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                {(['A', 'B', 'C'] as ShiftType[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => handleToggleTodayShift(s)}
                    className={`min-h-[36px] rounded-xl text-xs font-bold transition-colors ${
                      todayShift === s
                        ? 'glow-pill-active'
                        : 'glow-pill-idle'
                    }`}
                  >
                    Shift {s}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Snapshot */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="glass-panel rounded-xl p-3">
                <p className="text-[10px] font-semibold text-sky-200/80">Today</p>
                <p className="mt-0.5 font-mono text-base font-extrabold text-white tabular-nums">
                  {drawerStats.completedCount} / {drawerStats.totalToday}
                </p>
              </div>
              <div className="glass-panel rounded-xl p-3">
                <p className="text-[10px] font-semibold text-sky-200/80">Notes</p>
                <p className="mt-0.5 font-mono text-base font-extrabold text-white tabular-nums">
                  {drawerStats.notesCount} saved
                </p>
              </div>
            </div>

            {/* Quick Navigation Links */}
            <div className="mt-5 space-y-1.5">
              {NAV_TABS.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      setDrawerOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 text-sm font-bold transition-colors ${
                      active
                        ? 'glow-pill-active'
                        : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Signed-in Account & Logout */}
            <div className="glass-panel mt-auto space-y-3 rounded-2xl p-3.5">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {user.name}
                </p>
                <p className="truncate text-[11px] text-sky-200/80">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onLogout();
                }}
                className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-[#0A1F52] px-3 text-xs font-bold text-sky-100 transition-colors hover:bg-white/10 hover:text-amber-200 active:scale-95"
              >
                <LogOut className="h-4 w-4" />
                <span>Log Out / Switch Account</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Luminous Toast Banner */}
      <ToastBanner toast={toast} onDismiss={handleDismissToast} />

      {/* Full-Screen Ringing Routine Alarm Modal */}
      <AlarmRingModal
        alarm={routineAlarms.ringingAlarm}
        onStopAndComplete={routineAlarms.stopAndCompleteAlarm}
        onSnooze={routineAlarms.snoozeAlarm}
        onDismiss={routineAlarms.dismissAlarm}
      />
    </div>
  );
}

import React, { memo, useMemo, useState } from 'react';
import {
  Activity,
  AlarmClock,
  AlertCircle,
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Flame,
  IndianRupee,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Timer,
  TrendingUp,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ActiveTaskTimer,
  MoneyRecord,
  RoutineItem,
  ShiftType,
  TabId,
} from '../types/app';
import {
  SHIFT_DETAILS,
  formatCountdown,
  formatDayLabel,
  formatDurationLabel,
  formatINR,
  formatShortDate,
  formatTime12h,
  getLastNDays,
  getMoneyRecordSummary,
  getTodayKey,
  getYesterdayKey,
} from '../utils/dateAndMath';
import { getDailyMotivationPreview } from '../utils/motivationEngine';
import {
  getDailySmallTaskForDate,
  getDailySmallTaskHistory,
} from '../utils/dailySmallTasks';
import { cancelRoutineFollowup } from '../utils/notificationManager';
import { BottomSheet } from './BottomSheet';

interface HomeTabProps {
  todayShift: ShiftType;
  onChangeTodayShift: (shift: ShiftType) => void;
  allRoutines: RoutineItem[];
  getShiftForDate: (dateKey: string) => ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  onToggleRoutine: (dateKey: string, routineId: string) => void;
  onMarkRoutineCompleted: (dateKey: string, routineId: string) => void;
  getMissedReason: (dateKey: string, routineId: string) => string;
  onSaveMissedReasonsBatch: (
    dateKey: string,
    reasons: Record<string, string>
  ) => void;
  dailySmallTaskDoneByDate: Record<string, boolean>;
  onToggleDailySmallTask: (dateKey: string) => boolean;
  moneyRecords: MoneyRecord[];
  onNavigateTab: (tab: TabId) => void;
  onQuickAddRoutine: () => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
  getTimerState: (
    routineId: string
  ) => (ActiveTaskTimer & { elapsedPct: number }) | null;
  onStartTimer: (routine: RoutineItem, dateKey: string) => void;
  onPauseTimer: (routineId: string) => void;
  onResetTimer: (routineId: string) => void;
}

const SHIFTS: ShiftType[] = ['A', 'B', 'C'];

export const HomeTab = memo(function HomeTab({
  todayShift,
  onChangeTodayShift,
  allRoutines,
  getShiftForDate,
  getRoutinesForDate,
  isRoutineCompleted,
  onToggleRoutine,
  onMarkRoutineCompleted,
  getMissedReason,
  onSaveMissedReasonsBatch,
  dailySmallTaskDoneByDate,
  onToggleDailySmallTask,
  moneyRecords,
  onNavigateTab,
  onQuickAddRoutine,
  onNotify,
  getTimerState,
  onStartTimer,
  onPauseTimer,
  onResetTimer,
}: HomeTabProps) {
  const todayKey = getTodayKey();
  const yesterdayKey = getYesterdayKey();

  const [shiftMenuOpen, setShiftMenuOpen] = useState(false);
  const [spinAngle, setSpinAngle] = useState(0);
  const [reasonModalOpen, setReasonModalOpen] = useState(false);
  const [draftReasons, setDraftReasons] = useState<Record<string, string>>({});
  const [routineScope, setRoutineScope] = useState<'today' | 'all'>('today');

  const todayRoutines = useMemo(
    () => getRoutinesForDate(todayKey),
    [getRoutinesForDate, todayKey]
  );

  const sortedAllRoutines = useMemo(
    () =>
      [...allRoutines].sort((a, b) =>
        (a.time || '99:99').localeCompare(b.time || '99:99')
      ),
    [allRoutines]
  );

  const displayedHomeRoutines =
    routineScope === 'all' ? sortedAllRoutines : todayRoutines;

  const renderCategoryIcon = (routine: RoutineItem) => {
    if (routine.category === 'Investment') {
      return <TrendingUp className="h-5 w-5 text-cyan-300" />;
    }
    const lower = routine.title.toLowerCase();
    if (
      lower.includes('read') ||
      lower.includes('book') ||
      lower.includes('study')
    ) {
      return <BookOpen className="h-5 w-5 text-cyan-300" />;
    }
    return <Activity className="h-5 w-5 text-emerald-300" />;
  };

  const handleHomeTaskTap = (routine: RoutineItem) => {
    const wasDone = isRoutineCompleted(todayKey, routine.id);
    onToggleRoutine(todayKey, routine.id);
    if (!wasDone) {
      onResetTimer(routine.id);
      if (routine.time?.trim()) {
        onNotify(
          'Completed!',
          `${routine.title} done — 15m & 45m follow-up alerts cancelled.`,
          'success'
        );
      }
    }
  };

  const completedTodayCount = useMemo(
    () => todayRoutines.filter((r) => isRoutineCompleted(todayKey, r.id)).length,
    [todayRoutines, isRoutineCompleted, todayKey]
  );

  const totalTodayCount = todayRoutines.length;
  const completionPct =
    totalTodayCount > 0
      ? Math.round((completedTodayCount / totalTodayCount) * 100)
      : 0;

  const yesterdayMissedTasks = useMemo(() => {
    const yesterdayList = getRoutinesForDate(yesterdayKey);
    return yesterdayList.filter((r) => !isRoutineCompleted(yesterdayKey, r.id));
  }, [getRoutinesForDate, yesterdayKey, isRoutineCompleted]);

  const unloggedYesterdayTasks = useMemo(
    () =>
      yesterdayMissedTasks.filter(
        (r) => !getMissedReason(yesterdayKey, r.id).trim()
      ),
    [yesterdayMissedTasks, getMissedReason, yesterdayKey]
  );

  const openYesterdayReasonModal = () => {
    const initial: Record<string, string> = {};
    yesterdayMissedTasks.forEach((t) => {
      initial[t.id] = getMissedReason(yesterdayKey, t.id);
    });
    setDraftReasons(initial);
    setReasonModalOpen(true);
  };

  const handleSaveYesterdayReasons = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveMissedReasonsBatch(yesterdayKey, draftReasons);
    setReasonModalOpen(false);
    onNotify(
      'Missed reasons saved',
      `Stored in Monthly Tracker history for ${formatShortDate(yesterdayKey)}.`,
      'success'
    );
  };

  const chartData = useMemo(() => {
    const days = getLastNDays(7, todayKey);
    return days.map((dateKey) => {
      const shift = getShiftForDate(dateKey);
      const list = getRoutinesForDate(dateKey);
      const done = list.filter((r) => isRoutineCompleted(dateKey, r.id)).length;
      const pct = list.length > 0 ? Math.round((done / list.length) * 100) : 0;
      const { weekday, dayNum } = formatDayLabel(dateKey);
      return {
        dateKey,
        label: weekday,
        subLabel: `${weekday} ${dayNum}`,
        shift,
        done,
        total: list.length,
        percentage: pct,
        pctLabel: `${pct}%`,
        isToday: dateKey === todayKey,
      };
    });
  }, [todayKey, getShiftForDate, getRoutinesForDate, isRoutineCompleted]);

  const totalPendingRemaining = useMemo(
    () =>
      moneyRecords.reduce(
        (sum, rec) => sum + getMoneyRecordSummary(rec).remaining,
        0
      ),
    [moneyRecords]
  );

  const nextInvestment = useMemo(() => {
    const investments = todayRoutines.filter((r) => r.category === 'Investment');
    const pending = investments.find(
      (item) => !isRoutineCompleted(todayKey, item.id)
    );
    return pending || investments[0] || null;
  }, [todayRoutines, isRoutineCompleted, todayKey]);

  const handleCycleShift = () => {
    const idx = SHIFTS.indexOf(todayShift);
    const nextShift = SHIFTS[(idx + 1) % SHIFTS.length];
    setSpinAngle((a) => a + 180);
    onChangeTodayShift(nextShift);
  };

  const dailyMotivation = useMemo(
    () => getDailyMotivationPreview(todayKey),
    [todayKey]
  );

  const todaySmallTask = useMemo(
    () => getDailySmallTaskForDate(todayKey),
    [todayKey]
  );
  const isTodaySmallTaskDone = Boolean(dailySmallTaskDoneByDate[todayKey]);
  const smallTaskStreak = useMemo(
    () => getDailySmallTaskHistory(30, dailySmallTaskDoneByDate, todayKey).streak,
    [dailySmallTaskDoneByDate, todayKey]
  );

  const handleToggleTodaySmallTask = () => {
    const nowDone = onToggleDailySmallTask(todayKey);
    if (nowDone) {
      onNotify(
        'Small Improvement Done!',
        `${todaySmallTask.title} · Saved in Routine History.`,
        'success'
      );
    }
  };

  return (
    <div className="animate-tab-enter space-y-4">
      {/* Daily Small Improvement Task + Auto-Changing Daily Motivation Line */}
      <section
        aria-label="Today's small improvement task"
        className="glass-panel-cyan rounded-3xl p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-300/45">
              <Sparkles className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-extrabold tracking-tight text-white sm:text-base">
                Daily Small Improvement
              </h2>
              <p className="truncate text-xs text-sky-100/85">
                {todaySmallTask.category}
                {smallTaskStreak > 0 ? ` · ${smallTaskStreak} day streak` : ' · Changes daily'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('routine')}
            className="flex min-h-[36px] shrink-0 items-center gap-0.5 rounded-xl px-2.5 text-xs font-bold text-cyan-200 whitespace-nowrap transition-colors hover:bg-white/10 hover:text-white active:scale-95"
          >
            <span>History</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Tappable Small Improvement Task Row */}
        <button
          type="button"
          onClick={handleToggleTodaySmallTask}
          className={`mt-3.5 flex min-h-[56px] w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors active:scale-[0.99] ${
            isTodaySmallTaskDone
              ? 'border-emerald-400/45 bg-emerald-500/15'
              : 'border-sky-300/35 bg-[#07163E]'
          }`}
        >
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
              isTodaySmallTaskDone
                ? 'border-emerald-400 bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                : 'border-cyan-300/75 bg-[#0B2057] text-transparent'
            }`}
          >
            <Check className="h-4 w-4 stroke-[3]" />
          </span>

          <div className="min-w-0 flex-1">
            <p
              className={`text-sm font-bold leading-snug ${
                isTodaySmallTaskDone
                  ? 'text-emerald-100/80 line-through'
                  : 'text-white'
              }`}
            >
              {todaySmallTask.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-sky-200/80">
              {todaySmallTask.tip}
            </p>
          </div>

          <span
            className={`shrink-0 text-xs font-extrabold whitespace-nowrap ${
              isTodaySmallTaskDone ? 'text-emerald-300' : 'text-cyan-300'
            }`}
          >
            {isTodaySmallTaskDone ? 'Done' : 'Complete'}
          </span>
        </button>

        {/* Highlighted Daily Changing Motivation Line directly underneath */}
        <div className="motivation-spotlight mt-3.5 rounded-2xl px-3.5 py-3">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-400/25 text-amber-300 ring-1 ring-amber-300/50">
              <Flame className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-amber-300">
                Today&apos;s Motivation
              </p>
              <p className="mt-0.5 text-[13px] font-bold leading-snug text-white sm:text-sm">
                &ldquo;{dailyMotivation}&rdquo;
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Top Chart: Last 7 Days Performance (Screen 1 glowing blue bars) */}
      <section className="glass-panel rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-500/25 text-cyan-300 ring-1 ring-cyan-300/40">
              <BarChart3 className="h-4.5 w-4.5" />
            </div>
            <h2 className="text-sm font-extrabold tracking-tight text-white sm:text-base">
              Last 7 Days Performance
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-sky-200/85 tabular-nums">
            Shift {todayShift}
          </span>
        </div>

        <div className="mt-4 h-44 w-full sm:h-48">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 24, right: 6, left: 6, bottom: 2 }}
              barCategoryGap="22%"
            >
              <defs>
                <linearGradient id="homeBarGlow" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38BDF8" />
                  <stop offset="55%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
                <linearGradient id="homeBarToday" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22D3EE" />
                  <stop offset="60%" stopColor="#3B82F6" />
                  <stop offset="100%" stopColor="#1D4ED8" />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#BAE6FD', fontSize: 11, fontWeight: 600 }}
                dy={4}
              />
              <YAxis hide domain={[0, 108]} />
              <Tooltip
                cursor={{ fill: 'rgba(56, 189, 248, 0.1)', radius: 10 }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const d = payload[0].payload as (typeof chartData)[number];
                  return (
                    <div className="rounded-xl border border-sky-400/40 bg-[#081A46] px-3 py-2 text-xs text-white shadow-xl">
                      <p className="font-bold">
                        {d.subLabel} · Shift {d.shift}
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-cyan-300 tabular-nums">
                        {d.percentage}% ({d.done}/{d.total} done)
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="percentage"
                radius={[8, 8, 4, 4]}
                maxBarSize={32}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey="pctLabel"
                  position="top"
                  offset={8}
                  fill="#E0F2FE"
                  fontSize={10}
                  fontWeight={700}
                />
                {chartData.map((entry) => (
                  <Cell
                    key={entry.dateKey}
                    fill={
                      entry.isToday
                        ? 'url(#homeBarToday)'
                        : 'url(#homeBarGlow)'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Yesterday's Missed Tasks Alert Banner */}
      {yesterdayMissedTasks.length > 0 && unloggedYesterdayTasks.length > 0 && (
        <section className="glass-panel rounded-3xl border-amber-300/50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <p className="text-sm font-bold text-white">
                  {unloggedYesterdayTasks.length}{' '}
                  {unloggedYesterdayTasks.length === 1 ? 'task' : 'tasks'} missed
                  yesterday ({formatShortDate(yesterdayKey)})
                </p>
                <p className="mt-0.5 text-xs text-sky-100/85">
                  Log the reason why you missed yesterday&apos;s tasks to save it
                  in your Monthly Tracker history.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={openYesterdayReasonModal}
              className="glow-pill-active min-h-[42px] shrink-0 rounded-full px-4 text-xs font-bold text-white whitespace-nowrap transition-transform active:scale-95"
            >
              Log Reason
            </button>
          </div>
        </section>
      )}

      {/* Date/Shift + Progress Summary (Screen 1 top two cards) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Card 1: Today Date & Active Shift Toggle */}
        <section className="glass-panel rounded-3xl p-4 lg:col-span-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 text-white shadow-[0_0_12px_rgba(56,189,248,0.45)]">
              <Calendar className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-extrabold tracking-tight text-white">
                Today, {formatShortDate(todayKey)}
              </p>
              <p className="text-xs text-sky-200/80">
                {SHIFT_DETAILS[todayShift].window}
              </p>
            </div>
          </div>

          <div className="mt-3.5 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShiftMenuOpen((v) => !v)}
              aria-expanded={shiftMenuOpen}
              className="glow-pill-idle flex min-h-[46px] flex-1 items-center justify-between rounded-full px-4 transition-colors active:scale-[0.98]"
            >
              <span className="flex items-center gap-2 text-sm font-bold text-white">
                <Zap className="h-4 w-4 fill-amber-400 text-amber-400" />
                <span>Shift {todayShift}</span>
              </span>
              <ChevronDown
                className={`h-4 w-4 text-sky-200 transition-transform duration-200 ${
                  shiftMenuOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <button
              type="button"
              onClick={handleCycleShift}
              aria-label="Quick switch today's shift"
              title="Quick switch shift"
              className="glow-pill-active flex h-[46px] w-[46px] shrink-0 items-center justify-center rounded-full transition-transform duration-150 active:scale-90"
            >
              <RefreshCw
                className="h-4 w-4 transition-transform duration-300 ease-out"
                style={{ transform: `rotate(${spinAngle}deg)` }}
              />
            </button>
          </div>

          {shiftMenuOpen && (
            <div className="mt-3 grid grid-cols-3 gap-2 pt-1">
              {SHIFTS.map((shift) => {
                const active = todayShift === shift;
                return (
                  <button
                    key={shift}
                    type="button"
                    onClick={() => {
                      onChangeTodayShift(shift);
                      setShiftMenuOpen(false);
                    }}
                    className={`min-h-[44px] rounded-full text-xs font-bold transition-transform active:scale-95 ${
                      active ? 'glow-pill-active' : 'glow-pill-idle'
                    }`}
                  >
                    Shift {shift}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Card 2: Routine Completion Progress Card (Screen 1 glowing emerald-cyan progress) */}
        <section
          onClick={() => onNavigateTab('routine')}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onNavigateTab('routine');
            }
          }}
          className="glass-panel-cyan flex flex-col justify-between rounded-3xl p-4 text-left transition-transform duration-150 active:scale-[0.99] lg:col-span-6"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-500 text-white shadow-[0_0_16px_rgba(16,185,129,0.6)]">
              <Check className="h-6 w-6 stroke-[3]" />
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-2xl font-extrabold tracking-tight text-white tabular-nums">
                  {completedTodayCount} / {totalTodayCount}
                </span>
                <span className="text-sm font-semibold text-sky-100">
                  Completed
                </span>
              </div>
              <p className="text-xs text-sky-100/80">
                {totalTodayCount === 0
                  ? `Add routines for Shift ${todayShift}`
                  : completedTodayCount === totalTodayCount
                    ? 'All routines completed today!'
                    : `${totalTodayCount - completedTodayCount} remaining today · Tap to manage`}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-3">
            <div
              className="glow-bar-track h-2.5 flex-1 overflow-hidden rounded-full"
              role="progressbar"
              aria-valuenow={completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Today's routine completion"
            >
              <div
                className="glow-bar-fill h-full w-full origin-left rounded-full transition-transform duration-300 ease-out"
                style={{ transform: `scaleX(${completionPct / 100})` }}
              />
            </div>
            <span className="font-mono text-xs font-extrabold text-cyan-200 tabular-nums">
              {completionPct}%
            </span>
          </div>
        </section>
      </div>

      {/* Direct-Access Routine Tasks List right on Home Page (Frosted Ice-White Cards) */}
      <section className="space-y-3" aria-label="Home routine tasks">
        <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-white">
              {routineScope === 'all' ? 'All Routine Tasks' : "Today's Routines"}
            </h2>
            <p className="text-xs text-sky-200/80">
              {routineScope === 'all'
                ? `${sortedAllRoutines.length} total tasks across shifts`
                : `Shift ${todayShift} · Tap any task to mark Done`}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {sortedAllRoutines.length > todayRoutines.length && (
              <div className="flex items-center rounded-full border border-sky-400/35 bg-[#091C4A]/90 p-0.5">
                <button
                  type="button"
                  onClick={() => setRoutineScope('today')}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                    routineScope === 'today'
                      ? 'glow-pill-active'
                      : 'text-sky-200/80 hover:text-white'
                  }`}
                >
                  Shift {todayShift} ({todayRoutines.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRoutineScope('all')}
                  className={`min-h-[32px] rounded-full px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                    routineScope === 'all'
                      ? 'glow-pill-active'
                      : 'text-sky-200/80 hover:text-white'
                  }`}
                >
                  All ({sortedAllRoutines.length})
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onQuickAddRoutine}
              aria-label="Add new routine task"
              className="glow-pill-active flex min-h-[36px] items-center gap-1 rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-transform active:scale-95"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Add</span>
            </button>
          </div>
        </div>

        {displayedHomeRoutines.length > 0 ? (
          <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {displayedHomeRoutines.map((routine) => {
              const done = isRoutineCompleted(todayKey, routine.id);
              const hasTimer = Boolean(
                routine.durationMinutes && routine.durationMinutes > 0
              );
              const timerState = getTimerState(routine.id);
              const isTimerRunning = timerState?.status === 'running';
              const isTimerActive = Boolean(timerState);

              return (
                <li
                  key={routine.id}
                  className={`blue-item-card rounded-2xl p-3.5 transition-colors ${
                    isTimerRunning ? 'ring-2 ring-cyan-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleHomeTaskTap(routine)}
                      className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-150 active:scale-90 ${
                          done
                            ? 'border-emerald-400 bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                            : 'border-sky-300/60 bg-[#081A46] text-transparent'
                        }`}
                      >
                        <Check className="h-4 w-4 stroke-[3]" />
                      </span>

                      <div className="min-w-0 flex-1">
                        <p
                          className={`truncate text-sm font-bold ${
                            done
                              ? 'text-sky-200/55 line-through'
                              : 'text-white'
                          }`}
                        >
                          {routine.title}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-sky-200/80">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                          <span className="font-mono font-semibold text-white tabular-nums">
                            {routine.time?.trim() ? routine.time : 'Anytime'}
                          </span>
                          {routine.time?.trim() &&
                            routine.alertType === 'alarm' && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-0.5 font-bold text-amber-300">
                                  <AlarmClock className="h-3 w-3" />
                                  Alarm
                                </span>
                              </>
                            )}
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            {routine.shift === 'ALL'
                              ? 'All Shifts'
                              : `Shift ${routine.shift}`}
                          </span>
                          {hasTimer && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-0.5 font-bold text-cyan-300">
                                <Timer className="h-3 w-3" />
                                {formatDurationLabel(routine.durationMinutes)}
                              </span>
                            </>
                          )}
                          {routine.category === 'Investment' && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bold text-emerald-300">
                                Investment
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 flex-col items-center justify-center px-1">
                      {renderCategoryIcon(routine)}
                      {done && (
                        <span className="mt-1 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                          Done
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Inline Per-Task Countdown Timer */}
                  {hasTimer && (
                    <div className="mt-3 border-t border-sky-400/25 pt-2.5">
                      {isTimerActive && timerState ? (
                        <div className="rounded-xl border border-sky-400/30 bg-[#07163E] p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-lg font-extrabold tracking-wider text-white tabular-nums">
                                {formatCountdown(timerState.remainingSeconds)}
                              </span>
                              <span className="text-xs font-bold text-cyan-300">
                                {isTimerRunning ? 'Running' : 'Paused'}
                              </span>
                            </div>
                            <span className="font-mono text-xs font-bold text-sky-200 tabular-nums">
                              {timerState.elapsedPct}%
                            </span>
                          </div>

                          <div className="glow-bar-track mt-2 h-2 w-full overflow-hidden rounded-full">
                            <div
                              className="glow-bar-fill h-full w-full origin-left rounded-full transition-transform duration-300 ease-out"
                              style={{
                                transform: `scaleX(${Math.max(
                                  0.02,
                                  timerState.elapsedPct / 100
                                )})`,
                              }}
                            />
                          </div>

                          <div className="mt-2.5 flex items-center gap-2">
                            {isTimerRunning ? (
                              <button
                                type="button"
                                onClick={() => onPauseTimer(routine.id)}
                                className="flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-400/20 px-3 text-xs font-bold text-amber-200 hover:bg-amber-400/30 active:scale-95"
                              >
                                <Pause className="h-3.5 w-3.5" />
                                <span>Pause</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onStartTimer(routine, todayKey)}
                                className="glow-pill-active flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold active:scale-95"
                              >
                                <Play className="h-3.5 w-3.5 fill-white" />
                                <span>Resume</span>
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                onResetTimer(routine.id);
                                onNotify('Timer reset', routine.title, 'neutral');
                              }}
                              aria-label="Reset timer"
                              className="glow-pill-idle flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-3 text-xs font-semibold text-sky-100 active:scale-95"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reset</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                onResetTimer(routine.id);
                                onMarkRoutineCompleted(todayKey, routine.id);
                                cancelRoutineFollowup(routine.id).catch(() => {});
                                onNotify(
                                  'Task completed!',
                                  `${routine.title} marked Done.`,
                                  'success'
                                );
                              }}
                              className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl bg-emerald-500 px-3 text-xs font-bold text-white hover:bg-emerald-600 active:scale-95"
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              <span>Done</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-xs text-sky-200/85">
                            <Timer className="h-3.5 w-3.5 text-cyan-300" />
                            <span>
                              {formatDurationLabel(routine.durationMinutes)}{' '}
                              session · notifies on finish
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => onStartTimer(routine, todayKey)}
                            className="glow-pill-active flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap active:scale-95"
                          >
                            <Play className="h-3 w-3 fill-white" />
                            <span>{done ? 'Start Again' : 'Start Timer'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="glass-panel rounded-2xl p-5 text-center">
            <p className="text-sm font-bold text-white">
              No routines for Shift {todayShift} yet
            </p>
            <p className="mt-1 text-xs text-sky-200/80">
              Tap Add above to create your first daily or investment routine.
            </p>
          </div>
        )}
      </section>

      {/* Pending Money (Blue Glass) & Investment Reminder (Emerald Glass) Split matching Screen 1 */}
      <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
        <section className="glass-panel-cyan flex flex-col justify-between rounded-3xl p-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/45">
              <IndianRupee className="h-5 w-5 stroke-[2.5]" />
            </div>
            <p className="mt-3 text-xs font-semibold text-sky-100/90">
              Pending Money
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold tracking-tight text-white tabular-nums sm:text-2xl">
              {formatINR(totalPendingRemaining)}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('money')}
            className="glow-pill-active mt-3.5 flex min-h-[38px] w-full items-center justify-center gap-1 rounded-full px-3 text-xs font-bold whitespace-nowrap transition-transform duration-150 active:scale-95"
          >
            <span>View Details</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>

        <section className="glass-panel-emerald flex flex-col justify-between rounded-3xl p-4">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-400/25 text-emerald-200 ring-1 ring-emerald-300/45">
              <TrendingUp className="h-5 w-5 stroke-[2.5]" />
            </div>
            <p className="mt-3 text-xs font-semibold text-emerald-100/90">
              Investment Reminder
            </p>
            {nextInvestment ? (
              <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-white sm:text-base">
                {nextInvestment.title}
              </p>
            ) : (
              <p className="mt-1 text-sm font-bold text-white">
                No SIPs Scheduled
              </p>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            {nextInvestment ? (
              <button
                type="button"
                onClick={() => onToggleRoutine(todayKey, nextInvestment.id)}
                className="min-h-[36px] text-left font-mono text-xs font-bold text-emerald-200 underline-offset-2 hover:underline"
              >
                {isRoutineCompleted(todayKey, nextInvestment.id)
                  ? 'Completed ✓'
                  : `Due ${formatTime12h(nextInvestment.time)}`}
              </button>
            ) : (
              <span className="text-xs text-emerald-100/80">Add in Routine</span>
            )}

            <button
              type="button"
              onClick={() => onNavigateTab('routine')}
              aria-label="Manage investment reminders"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/25 text-amber-300 ring-1 ring-amber-300/45 transition-transform active:scale-90"
            >
              <Bell className="h-4 w-4" />
            </button>
          </div>
        </section>
      </div>

      {/* Yesterday Missed Task Reasons Modal */}
      <BottomSheet
        open={reasonModalOpen}
        title={`Missed Tasks · ${formatShortDate(yesterdayKey)}`}
        onClose={() => setReasonModalOpen(false)}
      >
        <form onSubmit={handleSaveYesterdayReasons} className="space-y-4">
          <p className="text-xs leading-relaxed text-sky-200/85">
            Enter why you missed yesterday&apos;s tasks. These reasons are saved
            in your Monthly Tracker history.
          </p>

          <div className="space-y-3">
            {yesterdayMissedTasks.map((task) => (
              <div
                key={task.id}
                className="rounded-2xl border border-amber-300/35 bg-[#0A1F52] p-3.5"
              >
                <p className="text-sm font-bold text-white">{task.title}</p>
                <p className="mt-0.5 text-xs text-sky-200/75">
                  {formatTime12h(task.time)} · {task.category}
                </p>
                <input
                  type="text"
                  value={draftReasons[task.id] || ''}
                  onChange={(e) =>
                    setDraftReasons((prev) => ({
                      ...prev,
                      [task.id]: e.target.value,
                    }))
                  }
                  placeholder="Why was this task missed? (e.g., Late shift, travel)"
                  className="mt-2.5 min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReasonModalOpen(false)}
              className="glow-pill-idle min-h-[46px] flex-1 rounded-xl text-sm font-bold"
            >
              Later
            </button>
            <button
              type="submit"
              className="glow-btn-primary min-h-[46px] flex-1 rounded-xl text-sm font-bold"
            >
              Save Reasons
            </button>
          </div>
        </form>
      </BottomSheet>
    </div>
  );
});

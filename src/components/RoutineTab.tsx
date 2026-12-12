import React, { memo, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlarmClock,
  Bell,
  BookOpen,
  Calendar as CalendarIcon,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  History,
  MessageSquareText,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Timer,
  Trash2,
  TrendingUp,
  Volume2,
} from 'lucide-react';
import {
  ActiveTaskTimer,
  RoutineAlertType,
  RoutineCategory,
  RoutineItem,
  ShiftAssignment,
  ShiftType,
} from '../types/app';
import {
  AlarmPermissionState,
  cancelRoutineAllNotifications,
  cancelRoutineFollowup,
  getAlarmPermissionStatus,
  grantNotificationPermission,
  scheduleSingleRoutineNotifications,
  syncAllRoutineNotifications,
} from '../utils/notificationManager';
import {
  EXTRAORDINARY_MOTIVATIONS,
  getDailyMotivationPreview,
} from '../utils/motivationEngine';
import {
  SHIFT_DETAILS,
  addDays,
  formatCountdown,
  formatDayLabel,
  formatDurationLabel,
  formatShortDate,
  formatTime12h,
  getMonthCalendarDays,
  getTodayKey,
  getYesterdayKey,
  parseDateKey,
} from '../utils/dateAndMath';
import { getDailySmallTaskHistory } from '../utils/dailySmallTasks';
import { BottomSheet } from './BottomSheet';
import { MonthlyTracker } from './MonthlyTracker';
import { GrowthProgressChart } from './GrowthProgressChart';
import { AlarmSetupBar } from './AlarmSetupBar';

interface RoutineTabProps {
  routines: RoutineItem[];
  getShiftForDate: (dateKey: string) => ShiftType;
  setShiftForDate: (dateKey: string, shift: ShiftType) => void;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  toggleRoutineCompletion: (dateKey: string, routineId: string) => boolean;
  getMissedReason: (dateKey: string, routineId: string) => string;
  saveMissedReason: (
    dateKey: string,
    routineId: string,
    reason: string
  ) => void;
  dailySmallTaskDoneByDate: Record<string, boolean>;
  onToggleDailySmallTask: (dateKey: string) => boolean;
  saveRoutine: (
    input: Omit<RoutineItem, 'id' | 'createdAt'> & { id?: string }
  ) => RoutineItem;
  deleteRoutine: (id: string) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
  externalAddTrigger?: number;
  getTimerState: (
    routineId: string
  ) => (ActiveTaskTimer & { elapsedPct: number }) | null;
  onStartTimer: (routine: RoutineItem, dateKey: string) => void;
  onPauseTimer: (routineId: string) => void;
  onResetTimer: (routineId: string) => void;
  onMarkRoutineCompleted: (dateKey: string, routineId: string) => void;
  onTestAlarm?: (title: string, time?: string) => void;
}

const SHIFTS: ShiftType[] = ['A', 'B', 'C'];
const SHIFT_OPTIONS: { value: ShiftAssignment; label: string }[] = [
  { value: 'A', label: 'Shift A' },
  { value: 'B', label: 'Shift B' },
  { value: 'C', label: 'Shift C' },
  { value: 'ALL', label: 'All Shifts' },
];
const DURATION_PRESETS: { label: string; minutes: number }[] = [
  { label: 'Off', minutes: 0 },
  { label: '15m', minutes: 15 },
  { label: '30m', minutes: 30 },
  { label: '45m', minutes: 45 },
  { label: '1 hr', minutes: 60 },
  { label: '1.5 hr', minutes: 90 },
  { label: '2 hr', minutes: 120 },
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export const RoutineTab = memo(function RoutineTab({
  routines,
  getShiftForDate,
  setShiftForDate,
  getRoutinesForDate,
  isRoutineCompleted,
  toggleRoutineCompletion,
  getMissedReason,
  saveMissedReason,
  dailySmallTaskDoneByDate,
  onToggleDailySmallTask,
  saveRoutine,
  deleteRoutine,
  onNotify,
  externalAddTrigger = 0,
  getTimerState,
  onStartTimer,
  onPauseTimer,
  onResetTimer,
  onMarkRoutineCompleted,
  onTestAlarm,
}: RoutineTabProps) {
  const todayKey = getTodayKey();
  const [subView, setSubView] = useState<'daily' | 'monthly'>('daily');
  const [selectedDate, setSelectedDate] = useState<string>(todayKey);
  const [calendarExpanded, setCalendarExpanded] = useState<boolean>(false);
  const [otherShiftsExpanded, setOtherShiftsExpanded] = useState<boolean>(false);

  const [calendarMonth, setCalendarMonth] = useState<{
    year: number;
    month: number;
  }>(() => {
    const d = parseDateKey(todayKey);
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const [notifPerm, setNotifPerm] = useState<AlarmPermissionState>('prompt');
  const [isSyncingNotifs, setIsSyncingNotifs] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RoutineCategory>('Daily Routine');
  const [time, setTime] = useState('');
  const [alertType, setAlertType] = useState<RoutineAlertType>('notification');
  const [durationHours, setDurationHours] = useState<string>('0');
  const [durationMins, setDurationMins] = useState<string>('0');
  const [shiftAssign, setShiftAssign] = useState<ShiftAssignment>('A');

  const [reasonTarget, setReasonTarget] = useState<RoutineItem | null>(null);
  const [reasonDraft, setReasonDraft] = useState('');

  useEffect(() => {
    getAlarmPermissionStatus()
      .then((s) => setNotifPerm(s.notifications))
      .catch(() => {});
  }, []);

  const activeShift = getShiftForDate(selectedDate);
  const activeRoutines = useMemo(
    () => getRoutinesForDate(selectedDate),
    [getRoutinesForDate, selectedDate]
  );

  const otherRoutines = useMemo(
    () =>
      routines
        .filter((r) => r.shift !== 'ALL' && r.shift !== activeShift)
        .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99')),
    [routines, activeShift]
  );

  useEffect(() => {
    if (externalAddTrigger > 0) {
      setEditingId(undefined);
      setTitle('');
      setCategory('Daily Routine');
      setTime('');
      setAlertType('notification');
      setDurationHours('0');
      setDurationMins('0');
      setShiftAssign(activeShift);
      setSheetOpen(true);
    }
  }, [externalAddTrigger, activeShift]);

  const stripDates = useMemo(
    () => [-4, -3, -2, -1, 0, 1, 2].map((offset) => addDays(todayKey, offset)),
    [todayKey]
  );

  const monthCells = useMemo(
    () => getMonthCalendarDays(calendarMonth.year, calendarMonth.month),
    [calendarMonth.year, calendarMonth.month]
  );

  const monthTitle = useMemo(() => {
    return new Date(
      calendarMonth.year,
      calendarMonth.month,
      1
    ).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  }, [calendarMonth.year, calendarMonth.month]);

  const completedTodayIds = useMemo(() => {
    return getRoutinesForDate(todayKey)
      .filter((r) => isRoutineCompleted(todayKey, r.id))
      .map((r) => r.id);
  }, [getRoutinesForDate, isRoutineCompleted, todayKey]);

  const setTotalMinutesInForm = (totalMinutes: number) => {
    const safe = Math.max(0, Math.round(totalMinutes));
    setDurationHours(String(Math.floor(safe / 60)));
    setDurationMins(String(safe % 60));
  };

  const formTotalDurationMinutes =
    Math.max(0, Number(durationHours) || 0) * 60 +
    Math.max(0, Number(durationMins) || 0);

  const openAddSheet = () => {
    setEditingId(undefined);
    setTitle('');
    setCategory('Daily Routine');
    setTime('');
    setAlertType('notification');
    setDurationHours('0');
    setDurationMins('0');
    setShiftAssign(activeShift);
    setSheetOpen(true);
  };

  const openEditSheet = (routine: RoutineItem) => {
    setEditingId(routine.id);
    setTitle(routine.title);
    setCategory(routine.category);
    setTime(routine.time || '');
    setAlertType(routine.alertType === 'alarm' ? 'alarm' : 'notification');
    setTotalMinutesInForm(routine.durationMinutes || 0);
    setShiftAssign(routine.shift);
    setSheetOpen(true);
  };

  const handleSaveRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;

    const totalDur =
      formTotalDurationMinutes > 0 ? formTotalDurationMinutes : undefined;
    const effectiveAlert: RoutineAlertType =
      time.trim() && alertType === 'alarm' ? 'alarm' : 'notification';

    const saved = saveRoutine({
      id: editingId,
      title: trimmed,
      category,
      time: time.trim(),
      alertType: effectiveAlert,
      durationMinutes: totalDur,
      shift: shiftAssign,
    });

    const isDoneToday = isRoutineCompleted(todayKey, saved.id);
    scheduleSingleRoutineNotifications(
      saved,
      getShiftForDate(todayKey),
      isDoneToday
    ).catch(() => {});

    setSheetOpen(false);
    const alertLabel = effectiveAlert === 'alarm' ? ' · Alarm Ring' : '';
    const durSuffix = totalDur ? ` · ${formatDurationLabel(totalDur)} timer` : '';
    onNotify(
      editingId ? 'Routine updated' : 'Routine added',
      `${trimmed} · ${formatTime12h(time)}${alertLabel}${durSuffix}`,
      'success'
    );
  };

  const handleOneTapToggle = async (routine: RoutineItem) => {
    const isNowDone = toggleRoutineCompletion(selectedDate, routine.id);
    if (isNowDone) {
      onResetTimer(routine.id);
      if (selectedDate === todayKey) {
        await cancelRoutineFollowup(routine.id);
        if (routine.time?.trim()) {
          onNotify(
            'Completed!',
            `${routine.title} done — 15m & 45m motivational alerts cancelled.`,
            'success'
          );
        }
      }
    }
  };

  const handleEnableNotifications = async () => {
    setIsSyncingNotifs(true);
    try {
      const result = await grantNotificationPermission();
      setNotifPerm(result);
      if (result === 'granted') {
        const res = await syncAllRoutineNotifications(
          routines,
          activeShift,
          completedTodayIds
        );
        onNotify(
          'Smart Notifications Active',
          `${res.timedCount} exact alarms + ${res.followupCount} motivational (+15m & +45m) alerts scheduled.`,
          'success'
        );
      } else {
        onNotify(
          'Permission not granted',
          'Enable notifications in browser or Android app settings.',
          'warning'
        );
      }
    } finally {
      setIsSyncingNotifs(false);
    }
  };

  const handleSyncAlarms = async () => {
    setIsSyncingNotifs(true);
    try {
      const res = await syncAllRoutineNotifications(
        routines,
        activeShift,
        completedTodayIds
      );
      onNotify(
        'Closed-App Alarms Synced',
        `${res.timedCount} exact alarms + ${res.followupCount} motivational (+15m & +45m) alerts set for Shift ${activeShift}.`,
        'success'
      );
    } finally {
      setIsSyncingNotifs(false);
    }
  };

  const handleShiftChangeForDate = (shift: ShiftType) => {
    setShiftForDate(selectedDate, shift);
    syncAllRoutineNotifications(routines, shift, completedTodayIds).catch(
      () => {}
    );
  };

  const stepMonth = (delta: number) => {
    setCalendarMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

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

  const activeShiftIdx = SHIFTS.indexOf(activeShift);
  const isSelectedDatePast = selectedDate < todayKey;
  const timedCount = activeRoutines.filter((r) => Boolean(r.time?.trim())).length;

  const yesterdayKey = getYesterdayKey();
  const [smallHistoryOpen, setSmallHistoryOpen] = useState(true);
  const [smallHistoryRange, setSmallHistoryRange] = useState<14 | 30>(14);

  const smallTaskHistory = useMemo(
    () =>
      getDailySmallTaskHistory(
        smallHistoryRange,
        dailySmallTaskDoneByDate,
        todayKey
      ),
    [smallHistoryRange, dailySmallTaskDoneByDate, todayKey]
  );

  const dailyQuote = useMemo(
    () => getDailyMotivationPreview(todayKey),
    [todayKey]
  );

  return (
    <div className="animate-tab-enter space-y-4">
      {/* Compact Closed-App Alarm Setup & 10-Sec Test Bar */}
      <AlarmSetupBar
        onNotify={onNotify}
        onSyncAll={async () => {
          await syncAllRoutineNotifications(
            routines,
            activeShift,
            completedTodayIds
          );
        }}
        onWebTestRing={(titleText) => onTestAlarm?.(titleText)}
      />

      {/* Sub-View Segmented Control: Daily Routine | Monthly Tracker */}
      <div
        role="tablist"
        aria-label="Routine view mode"
        className="relative grid grid-cols-2 rounded-full border border-sky-400/30 bg-[#091C4A]/90 p-1"
      >
        <div
          aria-hidden="true"
          className="glow-pill-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] rounded-full transition-transform duration-200 ease-out"
          style={{
            transform: `translate3d(${subView === 'monthly' ? 100 : 0}%, 0, 0)`,
          }}
        />
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'daily'}
          onClick={() => setSubView('daily')}
          className={`relative z-10 min-h-[40px] rounded-full text-xs font-bold transition-colors ${
            subView === 'daily'
              ? 'text-white'
              : 'text-sky-200/80 hover:text-white'
          }`}
        >
          Daily Routines
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'monthly'}
          onClick={() => setSubView('monthly')}
          className={`relative z-10 min-h-[40px] rounded-full text-xs font-bold transition-colors ${
            subView === 'monthly'
              ? 'text-white'
              : 'text-sky-200/80 hover:text-white'
          }`}
        >
          Monthly Tracker
        </button>
      </div>

      {subView === 'monthly' ? (
        <MonthlyTracker
          routines={routines}
          getShiftForDate={getShiftForDate}
          getRoutinesForDate={getRoutinesForDate}
          isRoutineCompleted={isRoutineCompleted}
          getMissedReason={getMissedReason}
          onSaveMissedReason={saveMissedReason}
          onNotify={onNotify}
        />
      ) : (
        <>
          {/* Select Date & Shift Header + Glowing Shift Pills + 7-Day Date Strip (Screen 2) */}
          <section className="glass-panel rounded-3xl p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-extrabold text-white">
                  Select Date &amp; Shift
                </h2>
                <p className="text-xs text-sky-200/80">
                  {SHIFT_DETAILS[activeShift].window}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setCalendarExpanded((v) => !v)}
                className="glow-pill-idle flex min-h-[40px] items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white transition-transform active:scale-95"
              >
                <CalendarIcon className="h-3.5 w-3.5 text-cyan-300" />
                <span>{formatShortDate(selectedDate)}</span>
                {calendarExpanded ? (
                  <ChevronUp className="h-3.5 w-3.5 text-sky-200" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-sky-200" />
                )}
              </button>
            </div>

            {/* 3 Shift Buttons with Glowing Blue-Cyan Indicator (Screen 2) */}
            <div
              role="group"
              aria-label="Assign shift for selected date"
              className="relative mt-3.5 grid grid-cols-3 rounded-full border border-sky-400/30 bg-[#081A46]/90 p-1"
            >
              <div
                aria-hidden="true"
                className="glow-pill-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-transform duration-200 ease-out"
                style={{
                  transform: `translate3d(${activeShiftIdx * 100}%, 0, 0)`,
                }}
              />
              {SHIFTS.map((shift) => {
                const active = activeShift === shift;
                return (
                  <button
                    key={shift}
                    type="button"
                    onClick={() => handleShiftChangeForDate(shift)}
                    className={`relative z-10 min-h-[40px] rounded-full text-xs font-bold whitespace-nowrap transition-colors duration-150 ${
                      active
                        ? 'text-white'
                        : 'text-sky-200/80 hover:text-white'
                    }`}
                  >
                    Shift {shift}
                  </button>
                );
              })}
            </div>

            {/* 7-Day Date Strip with Glowing Selected Date Circle */}
            <div className="mt-4 grid grid-cols-7 gap-1 border-t border-sky-400/20 pt-3.5 text-center">
              {stripDates.map((dateKey) => {
                const { weekday, dayNum } = formatDayLabel(dateKey);
                const shift = getShiftForDate(dateKey);
                const isSelected = dateKey === selectedDate;
                const isToday = dateKey === todayKey;

                return (
                  <button
                    key={dateKey}
                    type="button"
                    onClick={() => setSelectedDate(dateKey)}
                    className="flex min-h-[62px] flex-col items-center justify-center rounded-xl py-1 transition-transform duration-150 active:scale-90"
                  >
                    <span
                      className={`text-[11px] font-semibold ${
                        isSelected ? 'text-cyan-300' : 'text-sky-200/75'
                      }`}
                    >
                      {weekday}
                    </span>
                    <span
                      className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full font-mono text-xs font-bold tabular-nums transition-colors duration-150 ${
                        isSelected
                          ? 'glow-pill-active text-white'
                          : isToday
                            ? 'bg-blue-500/25 text-cyan-200 ring-1 ring-cyan-300/50'
                            : 'text-white hover:bg-white/10'
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span className="mt-0.5 font-mono text-[9px] font-semibold text-sky-300/70">
                      {shift}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Collapsible Month Shift Calendar */}
            {calendarExpanded && (
              <div className="mt-4 border-t border-sky-400/20 pt-4">
                <div className="mb-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => stepMonth(-1)}
                    aria-label="Previous month"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <p className="text-sm font-bold text-white">{monthTitle}</p>
                  <button
                    type="button"
                    onClick={() => stepMonth(1)}
                    aria-label="Next month"
                    className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center">
                  {WEEKDAYS.map((wd) => (
                    <div
                      key={wd}
                      className="py-1 text-[10px] font-semibold text-sky-300/70"
                    >
                      {wd}
                    </div>
                  ))}
                  {monthCells.map((cell, idx) => {
                    if (!cell) {
                      return (
                        <div key={`empty-${idx}`} className="min-h-[44px]" />
                      );
                    }
                    const dayNum = parseDateKey(cell).getDate();
                    const shift = getShiftForDate(cell);
                    const isSelected = cell === selectedDate;
                    const isToday = cell === todayKey;

                    return (
                      <button
                        key={cell}
                        type="button"
                        onClick={() => setSelectedDate(cell)}
                        className={`flex min-h-[44px] flex-col items-center justify-center rounded-xl text-xs transition-colors ${
                          isSelected
                            ? 'glow-pill-active text-white'
                            : isToday
                              ? 'bg-blue-500/25 text-cyan-200 ring-1 ring-cyan-300/45'
                              : 'text-sky-100 hover:bg-white/10'
                        }`}
                      >
                        <span className="font-mono font-semibold tabular-nums">
                          {dayNum}
                        </span>
                        <span
                          className={`font-mono text-[9px] font-bold ${
                            isSelected ? 'text-cyan-100' : 'text-sky-300/70'
                          }`}
                        >
                          {shift}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* 1% Daily Cumulative Growth Progress Chart */}
          <GrowthProgressChart
            getShiftForDate={getShiftForDate}
            getRoutinesForDate={getRoutinesForDate}
            isRoutineCompleted={isRoutineCompleted}
          />

          {/* Today's Routines Heading & Frosted Ice-White Task Cards (Screen 2) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between px-0.5">
              <h3 className="text-base font-extrabold text-white">
                {selectedDate === todayKey
                  ? "Today's Routines"
                  : `Routines · ${formatShortDate(selectedDate)}`}
              </h3>
              <span className="font-mono text-xs font-semibold text-sky-200/85 tabular-nums">
                Shift {activeShift} · {activeRoutines.length} tasks
              </span>
            </div>

            {activeRoutines.length > 0 ? (
              <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {activeRoutines.map((routine) => {
                  const done = isRoutineCompleted(selectedDate, routine.id);
                  const missedReason = getMissedReason(selectedDate, routine.id);
                  const showMissedBar = isSelectedDatePast && !done;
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
                          onClick={() => handleOneTapToggle(routine)}
                          className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-transform duration-150 active:scale-90 ${
                              done
                                ? 'border-emerald-400 bg-emerald-500 text-white shadow-[0_0_10px_rgba(16,185,129,0.5)]'
                                : showMissedBar
                                  ? 'border-amber-400 bg-amber-400/20 text-transparent'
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
                                {routine.time?.trim()
                                  ? routine.time
                                  : 'Anytime'}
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

                        <div className="flex shrink-0 items-center gap-0.5">
                          <div className="flex flex-col items-center justify-center px-1">
                            {renderCategoryIcon(routine)}
                            {done && (
                              <span className="mt-0.5 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                                Done
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openEditSheet(routine)}
                            aria-label={`Edit ${routine.title}`}
                            className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onResetTimer(routine.id);
                              cancelRoutineAllNotifications(routine.id).catch(
                                () => {}
                              );
                              deleteRoutine(routine.id);
                              onNotify('Routine deleted', routine.title);
                            }}
                            aria-label={`Delete ${routine.title}`}
                            className="flex min-h-[40px] min-w-[36px] items-center justify-center rounded-xl text-sky-200/80 hover:bg-amber-400/20 hover:text-amber-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Per-Task Countdown Timer Panel */}
                      {hasTimer && !isSelectedDatePast && (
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
                                    onClick={() =>
                                      onStartTimer(routine, selectedDate)
                                    }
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
                                    onNotify(
                                      'Timer reset',
                                      routine.title,
                                      'neutral'
                                    );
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
                                    onMarkRoutineCompleted(
                                      selectedDate,
                                      routine.id
                                    );
                                    cancelRoutineFollowup(routine.id).catch(
                                      () => {}
                                    );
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
                                onClick={() =>
                                  onStartTimer(routine, selectedDate)
                                }
                                className="glow-pill-active flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold whitespace-nowrap active:scale-95"
                              >
                                <Play className="h-3 w-3 fill-white" />
                                <span>
                                  {done ? 'Start Again' : 'Start Timer'}
                                </span>
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {showMissedBar && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-300/40 bg-amber-400/15 px-3 py-2 text-xs">
                          <span className="font-medium text-amber-100">
                            {missedReason
                              ? `Missed reason: ${missedReason}`
                              : 'Missed on this day — log why'}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setReasonTarget(routine);
                              setReasonDraft(missedReason);
                            }}
                            className="shrink-0 font-bold text-cyan-300 hover:underline"
                          >
                            {missedReason ? 'Edit' : 'Log Reason'}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="glass-panel rounded-2xl p-6 text-center">
                <p className="text-sm font-bold text-white">
                  No routines for Shift {activeShift} yet
                </p>
                <p className="mt-1 text-xs text-sky-200/80">
                  Tap &quot;+ Add Routine&quot; below to add timed or anytime tasks.
                </p>
              </div>
            )}
          </section>

          {/* Full-Width Glowing + Add Routine CTA Button */}
          <button
            type="button"
            onClick={openAddSheet}
            className="glow-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
          >
            <Plus className="h-5 w-5 stroke-[2.5]" />
            <span>Add Routine</span>
          </button>

          {/* Daily Small Improvement Tasks History Section */}
          <section className="glass-panel rounded-3xl overflow-hidden">
            <button
              type="button"
              onClick={() => setSmallHistoryOpen((v) => !v)}
              aria-expanded={smallHistoryOpen}
              className="flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-300/40">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="truncate text-sm font-extrabold text-white">
                    Daily Small Tasks History
                  </h3>
                  <p className="mt-0.5 truncate font-mono text-xs text-sky-200/85 tabular-nums">
                    {smallTaskHistory.completedCount}/{smallHistoryRange} done ·{' '}
                    {smallTaskHistory.streak}d streak
                  </p>
                </div>
              </div>

              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sky-200">
                {smallHistoryOpen ? (
                  <ChevronUp className="h-4.5 w-4.5" />
                ) : (
                  <ChevronDown className="h-4.5 w-4.5" />
                )}
              </span>
            </button>

            {smallHistoryOpen && (
              <div className="border-t border-sky-400/20 px-4 pt-3 pb-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-sky-200/85">
                    <History className="h-3.5 w-3.5 text-cyan-300" />
                    <span>Tap any day to mark Done</span>
                  </span>

                  <div className="flex items-center rounded-full border border-sky-400/30 bg-[#081A46] p-0.5">
                    {([14, 30] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setSmallHistoryRange(days)}
                        className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-bold whitespace-nowrap transition-colors ${
                          smallHistoryRange === days
                            ? 'glow-pill-active text-white'
                            : 'text-sky-200/80 hover:text-white'
                        }`}
                      >
                        {days} Days
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="max-h-80 space-y-2 overflow-y-auto pr-0.5">
                  {smallTaskHistory.entries.map((entry) => {
                    const dateLabel = entry.isToday
                      ? 'Today'
                      : entry.dateKey === yesterdayKey
                        ? 'Yesterday'
                        : formatShortDate(entry.dateKey);

                    return (
                      <li key={entry.dateKey}>
                        <button
                          type="button"
                          onClick={() => {
                            const nowDone = onToggleDailySmallTask(
                              entry.dateKey
                            );
                            onNotify(
                              nowDone
                                ? 'Small task marked Done'
                                : 'Marked incomplete',
                              `${dateLabel} · ${entry.task.title}`,
                              nowDone ? 'success' : 'neutral'
                            );
                          }}
                          className={`flex min-h-[52px] w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-colors active:scale-[0.99] ${
                            entry.completed
                              ? 'border-emerald-400/35 bg-emerald-500/10'
                              : 'border-sky-400/25 bg-[#07163E]'
                          }`}
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
                              entry.completed
                                ? 'border-emerald-400 bg-emerald-500 text-white'
                                : entry.isToday
                                  ? 'border-cyan-300/75 bg-[#0B2057] text-transparent'
                                  : 'border-amber-300/55 bg-amber-400/10 text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>

                          <div className="min-w-0 flex-1">
                            <p
                              className={`truncate text-xs font-bold sm:text-sm ${
                                entry.completed
                                  ? 'text-emerald-100/85'
                                  : 'text-white'
                              }`}
                            >
                              {entry.task.title}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-sky-200/75">
                              {dateLabel} · {entry.task.category}
                            </p>
                          </div>

                          <span
                            className={`shrink-0 text-[11px] font-bold whitespace-nowrap ${
                              entry.completed
                                ? 'text-emerald-300'
                                : entry.isToday
                                  ? 'text-cyan-300'
                                  : 'text-amber-300'
                            }`}
                          >
                            {entry.completed
                              ? 'Done'
                              : entry.isToday
                                ? 'Pending'
                                : 'Missed'}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </section>

          {/* Smart Closed-App Motivation & Escalation Engine Card (Screen 2 bottom card) */}
          <section className="glass-panel rounded-3xl p-4">
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/45 shadow-[0_0_14px_rgba(251,191,36,0.28)]">
                <Bell className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-extrabold text-white">
                  {notifPerm === 'granted'
                    ? 'Closed-App Motivation Engine Active'
                    : 'Enable Notifications'}
                </h3>
                <p className="mt-0.5 text-xs leading-relaxed text-sky-100/85">
                  Exact alarm + 15m follow-up + 45m second escalation from{' '}
                  <span className="font-semibold text-cyan-200">
                    {EXTRAORDINARY_MOTIVATIONS.length} zero-repeat
                  </span>{' '}
                  Hinglish &amp; English quotes (auto-cancelled on Done).
                </p>
              </div>
            </div>

            <div className="motivation-spotlight mt-3 rounded-2xl px-3.5 py-2.5">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-bold text-amber-300">
                    Daily Motivation
                  </p>
                  <p className="mt-0.5 text-[13px] font-bold leading-snug text-white">
                    &ldquo;{dailyQuote}&rdquo;
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSyncingNotifs}
                onClick={handleEnableNotifications}
                className="glow-pill-active min-h-[44px] flex-1 rounded-full px-4 text-xs font-bold transition-transform duration-150 active:scale-95 disabled:opacity-60"
              >
                {notifPerm === 'granted'
                  ? 'Re-check Permission'
                  : 'Request Permission'}
              </button>

              <button
                type="button"
                disabled={isSyncingNotifs}
                onClick={handleSyncAlarms}
                className="glow-pill-idle min-h-[44px] flex-1 rounded-full px-4 text-xs font-bold text-cyan-200 transition-transform active:scale-95 disabled:opacity-60"
              >
                {isSyncingNotifs
                  ? 'Scheduling...'
                  : `Sync ${timedCount} Timed Alarms`}
              </button>
            </div>
          </section>

          {/* Collapsible Other Shift Routines */}
          {otherRoutines.length > 0 && (
            <section className="glass-panel rounded-2xl">
              <button
                type="button"
                onClick={() => setOtherShiftsExpanded((v) => !v)}
                className="flex min-h-[50px] w-full items-center justify-between px-4 py-3 text-left"
              >
                <span className="text-xs font-bold text-sky-100">
                  Other Shift Routines ({otherRoutines.length})
                </span>
                {otherShiftsExpanded ? (
                  <ChevronUp className="h-4 w-4 text-sky-200" />
                ) : (
                  <ChevronDown className="h-4 w-4 text-sky-200" />
                )}
              </button>

              {otherShiftsExpanded && (
                <ul className="divide-y divide-sky-400/20 border-t border-sky-400/20 px-4 pb-2">
                  {otherRoutines.map((routine) => (
                    <li
                      key={routine.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-white">
                          {routine.title}
                        </p>
                        <p className="text-xs text-sky-200/75">
                          <span className="font-mono tabular-nums">
                            {formatTime12h(routine.time)}
                          </span>
                          {' · '}
                          {routine.category}
                          {' · '}
                          Shift {routine.shift}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center">
                        <button
                          type="button"
                          onClick={() => openEditSheet(routine)}
                          aria-label={`Edit ${routine.title}`}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            cancelRoutineAllNotifications(routine.id).catch(
                              () => {}
                            );
                            deleteRoutine(routine.id);
                            onNotify('Routine deleted', routine.title);
                          }}
                          aria-label={`Delete ${routine.title}`}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-amber-300/80 hover:bg-amber-400/20 hover:text-amber-200"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </>
      )}

      {/* Add / Edit Routine Sheet */}
      <BottomSheet
        open={sheetOpen}
        title={editingId ? 'Edit Routine' : 'Add Routine'}
        onClose={() => setSheetOpen(false)}
      >
        <form onSubmit={handleSaveRoutine} className="space-y-4">
          <div>
            <label
              htmlFor="routine-title"
              className="block text-xs font-semibold text-sky-200"
            >
              Task Title
            </label>
            <input
              id="routine-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Morning Exercise or SIP Investment"
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-sky-200">
              Category
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {(['Daily Routine', 'Investment'] as RoutineCategory[]).map(
                (cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors ${
                      category === cat ? 'glow-pill-active' : 'glow-pill-idle'
                    }`}
                  >
                    {cat}
                  </button>
                )
              )}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="routine-time"
                className="block text-xs font-semibold text-sky-200"
              >
                Reminder Time (Optional)
              </label>
              {time && (
                <button
                  type="button"
                  onClick={() => setTime('')}
                  className="text-xs font-semibold text-cyan-300 hover:underline"
                >
                  Clear (Anytime)
                </button>
              )}
            </div>
            <input
              id="routine-time"
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="mt-1.5 min-h-[46px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 font-mono text-sm text-white focus:border-cyan-400 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-sky-200/75">
              Leave blank for anytime tasks. Timed tasks schedule an exact alert
              + 15m follow-up + 45m escalation automatically.
            </p>
          </div>

          {/* Alert Mode: Notification vs Full Ringing Alarm */}
          <div className="rounded-2xl border border-sky-400/30 bg-[#0A1F52] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">
                Alert Mode at Scheduled Time
              </span>
              {alertType === 'alarm' && onTestAlarm && (
                <button
                  type="button"
                  onClick={() => onTestAlarm(title || 'Routine Alarm', time)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300/45 bg-amber-400/20 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-400/30 active:scale-95"
                >
                  <Volume2 className="h-3 w-3" />
                  <span>Test Alarm</span>
                </button>
              )}
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAlertType('notification')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                  alertType === 'notification'
                    ? 'glow-pill-active'
                    : 'glow-pill-idle'
                }`}
              >
                <Bell className="h-4 w-4" />
                <span>Notification</span>
              </button>

              <button
                type="button"
                onClick={() => setAlertType('alarm')}
                className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors ${
                  alertType === 'alarm'
                    ? 'border border-amber-300 bg-amber-500 text-[#050F2B] shadow-[0_0_14px_rgba(245,158,11,0.45)]'
                    : 'glow-pill-idle'
                }`}
              >
                <AlarmClock className="h-4 w-4" />
                <span>Full Alarm Ring</span>
              </button>
            </div>

            <p className="mt-2 text-[11px] text-sky-200/80">
              {alertType === 'alarm'
                ? time.trim()
                  ? `Rings continuously like a phone alarm at ${formatTime12h(
                      time
                    )} with Stop & 10-min Snooze controls.`
                  : 'Please select a Reminder Time above so the alarm knows when to ring.'
                : 'Sends a high-priority notification + 15m & 45m extraordinary motivation alerts.'}
            </p>
          </div>

          {/* Optional Task Timer Duration Picker */}
          <div className="rounded-2xl border border-sky-400/30 bg-[#0A1F52] p-3.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                <Timer className="h-4 w-4 text-cyan-300" />
                <span>Task Timer Duration (Optional)</span>
              </span>
              <span className="font-mono text-xs font-bold text-cyan-300 tabular-nums">
                {formTotalDurationMinutes > 0
                  ? formatDurationLabel(formTotalDurationMinutes)
                  : 'No Timer'}
              </span>
            </div>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {DURATION_PRESETS.map((preset) => {
                const active = formTotalDurationMinutes === preset.minutes;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setTotalMinutesInForm(preset.minutes)}
                    className={`min-h-[34px] rounded-xl px-3 text-xs font-bold transition-colors ${
                      active ? 'glow-pill-active' : 'glow-pill-idle'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="routine-duration-hours"
                  className="mb-1 block text-[11px] font-semibold text-sky-200"
                >
                  Hours
                </label>
                <input
                  id="routine-duration-hours"
                  type="number"
                  min={0}
                  max={12}
                  value={durationHours}
                  onChange={(e) => setDurationHours(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="routine-duration-mins"
                  className="mb-1 block text-[11px] font-semibold text-sky-200"
                >
                  Minutes
                </label>
                <input
                  id="routine-duration-mins"
                  type="number"
                  min={0}
                  max={59}
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 font-mono text-sm text-white tabular-nums focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <p className="mt-2 text-[11px] text-sky-200/75">
              Start this timer when you begin the task — it notifies you &amp;
              marks Done automatically when time ends.
            </p>
          </div>

          <div>
            <span className="block text-xs font-semibold text-sky-200">
              Shift Assignment
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SHIFT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setShiftAssign(opt.value)}
                  className={`min-h-[44px] rounded-xl px-2 text-xs font-bold whitespace-nowrap transition-colors ${
                    shiftAssign === opt.value
                      ? 'glow-pill-active'
                      : 'glow-pill-idle'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setSheetOpen(false)}
              className="glow-pill-idle min-h-[48px] flex-1 rounded-xl text-sm font-bold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="glow-btn-primary min-h-[48px] flex-1 rounded-xl text-sm font-bold"
            >
              {editingId ? 'Save Changes' : 'Add Routine'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Missed Task Reason Sheet */}
      <BottomSheet
        open={Boolean(reasonTarget)}
        title="Log Missed Task Reason"
        onClose={() => setReasonTarget(null)}
      >
        {reasonTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMissedReason(selectedDate, reasonTarget.id, reasonDraft);
              setReasonTarget(null);
              onNotify(
                'Reason saved',
                `${reasonTarget.title} · ${formatShortDate(selectedDate)}`,
                'success'
              );
            }}
            className="space-y-4"
          >
            <div className="rounded-2xl border border-amber-300/40 bg-[#0A1F52] p-3.5">
              <p className="text-sm font-bold text-white">
                {reasonTarget.title}
              </p>
              <p className="mt-0.5 text-xs text-amber-200">
                Date: {formatShortDate(selectedDate)} ·{' '}
                {formatTime12h(reasonTarget.time)}
              </p>
            </div>
            <div>
              <label
                htmlFor="daily-missed-reason"
                className="flex items-center gap-1.5 text-xs font-semibold text-sky-200"
              >
                <MessageSquareText className="h-3.5 w-3.5 text-cyan-300" />
                <span>Why was this task missed?</span>
              </label>
              <textarea
                id="daily-missed-reason"
                rows={3}
                required
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value)}
                placeholder="e.g., Overtime shift, travel, headache..."
                className="mt-1.5 w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 py-2.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setReasonTarget(null)}
                className="glow-pill-idle min-h-[48px] flex-1 rounded-xl text-sm font-bold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="glow-btn-primary min-h-[48px] flex-1 rounded-xl text-sm font-bold"
              >
                Save Reason
              </button>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
});

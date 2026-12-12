import React, { memo, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquareText,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RoutineItem, ShiftType } from '../types/app';
import {
  formatShortDate,
  formatTime12h,
  getDaysInMonth,
  getTodayKey,
  parseDateKey,
} from '../utils/dateAndMath';
import { BottomSheet } from './BottomSheet';

interface MonthlyTrackerProps {
  routines: RoutineItem[];
  getShiftForDate: (dateKey: string) => ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  getMissedReason: (dateKey: string, routineId: string) => string;
  onSaveMissedReason: (
    dateKey: string,
    routineId: string,
    reason: string
  ) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
}

export const MonthlyTracker = memo(function MonthlyTracker({
  routines,
  getShiftForDate,
  getRoutinesForDate,
  isRoutineCompleted,
  getMissedReason,
  onSaveMissedReason,
  onNotify,
}: MonthlyTrackerProps) {
  const todayKey = getTodayKey();
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(
    () => {
      const d = parseDateKey(todayKey);
      return { year: d.getFullYear(), month: d.getMonth() };
    }
  );

  const [selectedMissedCell, setSelectedMissedCell] = useState<{
    dateKey: string;
    routine: RoutineItem;
  } | null>(null);
  const [reasonDraft, setReasonDraft] = useState('');

  const monthDays = useMemo(
    () => getDaysInMonth(monthCursor.year, monthCursor.month),
    [monthCursor.year, monthCursor.month]
  );

  const monthLabel = useMemo(() => {
    return new Date(monthCursor.year, monthCursor.month, 1).toLocaleDateString(
      'en-IN',
      { month: 'long', year: 'numeric' }
    );
  }, [monthCursor.year, monthCursor.month]);

  const stepMonth = (delta: number) => {
    setMonthCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const chartData = useMemo(() => {
    let totalCompleted = 0;
    let totalMissed = 0;
    let pctSum = 0;
    let countedDays = 0;

    const daysData = monthDays.map((dateKey) => {
      const dayNum = Number(dateKey.slice(-2));
      const shift = getShiftForDate(dateKey);
      const applicable = getRoutinesForDate(dateKey);
      const done = applicable.filter((r) =>
        isRoutineCompleted(dateKey, r.id)
      ).length;
      const isPast = dateKey < todayKey;
      const isFuture = dateKey > todayKey;
      const pct =
        applicable.length > 0 && !isFuture
          ? Math.round((done / applicable.length) * 100)
          : 0;

      if (!isFuture && applicable.length > 0) {
        totalCompleted += done;
        if (isPast) {
          totalMissed += applicable.length - done;
        }
        pctSum += pct;
        countedDays += 1;
      }

      return {
        dateKey,
        dayNum: String(dayNum),
        shift,
        done,
        total: applicable.length,
        percentage: pct,
        isToday: dateKey === todayKey,
        isFuture,
      };
    });

    const monthlyAvg = countedDays > 0 ? Math.round(pctSum / countedDays) : 0;
    return { daysData, monthlyAvg, totalCompleted, totalMissed };
  }, [
    monthDays,
    getShiftForDate,
    getRoutinesForDate,
    isRoutineCompleted,
    todayKey,
  ]);

  const openMissedReasonModal = (dateKey: string, routine: RoutineItem) => {
    setSelectedMissedCell({ dateKey, routine });
    setReasonDraft(getMissedReason(dateKey, routine.id));
  };

  const handleSaveReason = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMissedCell) return;
    onSaveMissedReason(
      selectedMissedCell.dateKey,
      selectedMissedCell.routine.id,
      reasonDraft
    );
    setSelectedMissedCell(null);
    onNotify(
      'Reason updated',
      `${selectedMissedCell.routine.title} · ${formatShortDate(
        selectedMissedCell.dateKey
      )}`,
      'success'
    );
  };

  return (
    <div className="space-y-4">
      {/* Month Navigator & Recharts Monthly % Chart */}
      <section className="glass-panel rounded-3xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => stepMonth(-1)}
            aria-label="Previous month"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <div className="text-center">
            <h2 className="text-base font-extrabold text-white">
              {monthLabel}
            </h2>
            <p className="text-xs text-sky-200/80">
              Avg{' '}
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {chartData.monthlyAvg}%
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono font-semibold text-emerald-300 tabular-nums">
                {chartData.totalCompleted} done
              </span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono font-semibold text-amber-300 tabular-nums">
                {chartData.totalMissed} missed
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => stepMonth(1)}
            aria-label="Next month"
            className="flex min-h-[42px] min-w-[42px] items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData.daysData}
              margin={{ top: 8, right: 4, left: -24, bottom: 0 }}
            >
              <XAxis
                dataKey="dayNum"
                interval={2}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#BAE6FD', fontSize: 10, fontWeight: 600 }}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 50, 100]}
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#BAE6FD', fontSize: 10 }}
                tickFormatter={(v) => `${v}%`}
              />
              <Tooltip
                cursor={{ fill: 'rgba(56, 189, 248, 0.12)' }}
                content={({ active, payload }) => {
                  if (!active || !payload || !payload.length) return null;
                  const d = payload[0]
                    .payload as (typeof chartData.daysData)[number];
                  return (
                    <div className="rounded-xl border border-sky-400/40 bg-[#081A46] px-3 py-2 text-xs text-white shadow-xl">
                      <p className="font-bold">
                        {formatShortDate(d.dateKey)} · Shift {d.shift}
                      </p>
                      <p className="mt-0.5 font-mono font-semibold text-cyan-300 tabular-nums">
                        {d.isFuture
                          ? 'Upcoming'
                          : `${d.percentage}% (${d.done}/${d.total} completed)`}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="percentage"
                radius={[4, 4, 2, 2]}
                isAnimationActive={false}
              >
                {chartData.daysData.map((entry) => (
                  <Cell
                    key={entry.dateKey}
                    fill={
                      entry.isToday
                        ? '#22D3EE'
                        : entry.isFuture
                          ? 'rgba(148, 197, 255, 0.2)'
                          : entry.percentage >= 80
                            ? '#10B981'
                            : entry.percentage >= 50
                              ? '#38BDF8'
                              : '#F59E0B'
                    }
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Full Month Interactive Matrix */}
      <section className="glass-panel rounded-3xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-extrabold text-white">
              Monthly Task Matrix
            </h3>
            <p className="mt-0.5 text-xs text-sky-200/80">
              Tap any amber missed cell to view or log its reason
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-sky-100">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-emerald-400" />
              Done
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" />
              Missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-sky-900 ring-1 ring-sky-400/40" />
              Pending
            </span>
          </div>
        </div>

        {routines.length > 0 ? (
          <div className="mt-4 overflow-x-auto pb-2">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-sky-400/25">
                  <th className="sticky left-0 z-10 min-w-[138px] bg-[#0B2256] py-2 pr-3 text-xs font-bold text-sky-200">
                    Routine
                  </th>
                  {monthDays.map((dateKey) => {
                    const dayNum = Number(dateKey.slice(-2));
                    const isToday = dateKey === todayKey;
                    const shift = getShiftForDate(dateKey);
                    return (
                      <th
                        key={dateKey}
                        className="px-1 py-2 text-center font-mono text-[10px] font-bold text-sky-100 tabular-nums"
                      >
                        <div
                          className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full ${
                            isToday ? 'glow-pill-active text-white' : ''
                          }`}
                        >
                          {dayNum}
                        </div>
                        <div className="mt-0.5 text-[9px] font-normal text-sky-300/70">
                          {shift}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-sky-400/15">
                {routines.map((routine) => (
                  <tr key={routine.id}>
                    <td className="sticky left-0 z-10 bg-[#0B2256] py-2.5 pr-3">
                      <p className="max-w-[132px] truncate text-xs font-bold text-white">
                        {routine.title}
                      </p>
                      <p className="text-[10px] text-sky-200/75">
                        {routine.shift === 'ALL'
                          ? 'All Shifts'
                          : `Shift ${routine.shift}`}
                        {' · '}
                        {formatTime12h(routine.time)}
                      </p>
                    </td>
                    {monthDays.map((dateKey) => {
                      const shift = getShiftForDate(dateKey);
                      const applies =
                        routine.shift === 'ALL' || routine.shift === shift;

                      if (!applies) {
                        return (
                          <td key={dateKey} className="px-1 py-2 text-center">
                            <span className="text-xs text-sky-400/35">·</span>
                          </td>
                        );
                      }

                      const done = isRoutineCompleted(dateKey, routine.id);
                      const isPast = dateKey < todayKey;
                      const savedReason = getMissedReason(dateKey, routine.id);

                      if (done) {
                        return (
                          <td key={dateKey} className="px-1 py-2 text-center">
                            <span
                              title={`${routine.title} · Completed on ${formatShortDate(
                                dateKey
                              )}`}
                              className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500 text-white shadow-[0_0_8px_rgba(16,185,129,0.45)]"
                            >
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                            </span>
                          </td>
                        );
                      }

                      if (isPast) {
                        return (
                          <td key={dateKey} className="px-1 py-2 text-center">
                            <button
                              type="button"
                              onClick={() =>
                                openMissedReasonModal(dateKey, routine)
                              }
                              title={
                                savedReason
                                  ? `Missed · Reason: ${savedReason}`
                                  : 'Missed · Tap to log reason'
                              }
                              className="relative mx-auto flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500 text-[#050F2B] transition-transform duration-150 hover:bg-amber-400 active:scale-90"
                            >
                              <X className="h-3.5 w-3.5 stroke-[3]" />
                              {savedReason && (
                                <span
                                  aria-label="Reason recorded"
                                  className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-cyan-300 ring-1 ring-[#050F2B]"
                                />
                              )}
                            </button>
                          </td>
                        );
                      }

                      return (
                        <td key={dateKey} className="px-1 py-2 text-center">
                          <span
                            title={`${routine.title} · Pending on ${formatShortDate(
                              dateKey
                            )}`}
                            className="mx-auto flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/25 bg-[#091C4A] text-sky-300/70"
                          >
                            <Clock className="h-3 w-3" />
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 text-center text-xs text-sky-200/80">
            Add routines in Daily view to track monthly consistency.
          </p>
        )}
      </section>

      {/* Missed Reason Inspection & Edit Modal */}
      <BottomSheet
        open={Boolean(selectedMissedCell)}
        title="Missed Task Reason"
        onClose={() => setSelectedMissedCell(null)}
      >
        {selectedMissedCell && (
          <form onSubmit={handleSaveReason} className="space-y-4">
            <div className="rounded-2xl border border-amber-300/40 bg-[#0A1F52] p-3.5">
              <p className="text-sm font-bold text-white">
                {selectedMissedCell.routine.title}
              </p>
              <p className="mt-0.5 text-xs text-amber-200">
                Missed on {formatShortDate(selectedMissedCell.dateKey)} ·{' '}
                {formatTime12h(selectedMissedCell.routine.time)}
              </p>
            </div>

            <div>
              <label
                htmlFor="matrix-missed-reason"
                className="flex items-center gap-1.5 text-xs font-semibold text-sky-200"
              >
                <MessageSquareText className="h-3.5 w-3.5 text-cyan-300" />
                <span>Reason why it was missed</span>
              </label>
              <textarea
                id="matrix-missed-reason"
                rows={3}
                value={reasonDraft}
                onChange={(e) => setReasonDraft(e.target.value)}
                placeholder="Write a short note on why this task was missed..."
                className="mt-1.5 w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 py-2.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSelectedMissedCell(null)}
                className="glow-pill-idle min-h-[46px] flex-1 rounded-xl text-sm font-bold"
              >
                Close
              </button>
              <button
                type="submit"
                className="glow-btn-primary min-h-[46px] flex-1 rounded-xl text-sm font-bold"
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

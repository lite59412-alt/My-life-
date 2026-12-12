import React, { memo, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Flame,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RoutineItem, ShiftType } from '../types/app';
import { getTodayKey } from '../utils/dateAndMath';
import {
  GrowthChartPoint,
  computeGrowthSummary,
} from '../utils/growthStats';

interface GrowthProgressChartProps {
  getShiftForDate: (dateKey: string) => ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
}

type RangeWindow = 7 | 14 | 30;
const RANGE_OPTIONS: { value: RangeWindow; label: string }[] = [
  { value: 7, label: '7D' },
  { value: 14, label: '14D' },
  { value: 30, label: '30D' },
];

export const GrowthProgressChart = memo(function GrowthProgressChart({
  getShiftForDate,
  getRoutinesForDate,
  isRoutineCompleted,
}: GrowthProgressChartProps) {
  const [rangeDays, setRangeDays] = useState<RangeWindow>(14);
  const [expanded, setExpanded] = useState<boolean>(true);
  const todayKey = getTodayKey();

  const summary = useMemo(
    () =>
      computeGrowthSummary({
        rangeDays,
        getShiftForDate,
        getRoutinesForDate,
        isRoutineCompleted,
        todayKey,
      }),
    [
      rangeDays,
      todayKey,
      getRoutinesForDate,
      isRoutineCompleted,
      getShiftForDate,
    ]
  );

  const {
    points,
    totalGrowth,
    todayGain,
    todayDone,
    todayTotal,
    todayCompletionPct,
    perfectDays,
    strongStreakDays,
    currentLowStreak,
    todayWasReset,
    resetCount,
    nextMilestone,
    toNextMilestone,
    motivation,
  } = summary;

  const maxSeriesValue = points.reduce(
    (max, pt) => Math.max(max, pt.cumulative),
    totalGrowth
  );
  const yMax = Math.max(2, Math.ceil(maxSeriesValue + 1));
  const todayFillRatio = Math.min(1, Math.max(0, todayGain));

  const cardSurfaceClass =
    motivation.urgency === 'surge'
      ? 'glass-panel-emerald'
      : motivation.urgency === 'reset' || motivation.urgency === 'warning'
        ? 'glass-panel border-amber-300/55'
        : 'glass-panel-cyan';

  const heroPercentColor =
    motivation.urgency === 'reset' || motivation.urgency === 'warning'
      ? 'text-amber-300'
      : 'text-emerald-300';

  return (
    <section className={`${cardSurfaceClass} rounded-3xl p-4 sm:p-5`}>
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-[#05102E] shadow-[0_0_14px_rgba(34,211,238,0.5)]">
            <TrendingUp className="h-5 w-5 stroke-[2.5]" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-extrabold text-white">
              1% Daily Improvement Score
            </h3>
            <p className="truncate text-xs font-medium text-sky-100/80">
              {motivation.statusLabel} · 3 days &lt;50% resets to 0%
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={
            expanded ? 'Collapse progress chart' : 'Expand progress chart'
          }
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Highlighted Hero Improvement % Readout */}
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span
              className={`${heroPercentColor} font-mono text-4xl font-black tracking-tight tabular-nums sm:text-5xl`}
            >
              {todayWasReset ? '0.00%' : `+${totalGrowth.toFixed(2)}%`}
            </span>
            <span className="text-xs font-bold text-sky-100/80">
              {rangeDays}D Total
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-sky-300/30 bg-[#06163E]/85 px-3.5 py-2 text-right">
          <div className="flex items-center justify-end gap-1 text-[11px] font-semibold text-sky-200/85">
            <Target className="h-3.5 w-3.5 text-cyan-300" />
            <span>Next Target</span>
          </div>
          <p className="mt-0.5 font-mono text-base font-extrabold text-white tabular-nums">
            +{nextMilestone}%
          </p>
          <p className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
            +{toNextMilestone.toFixed(2)}% left
          </p>
        </div>
      </div>

      {/* Highlighted Motivational Push Line */}
      <div className="motivation-spotlight mt-3 rounded-2xl px-3.5 py-2.5">
        <p className="text-xs font-extrabold text-amber-200 sm:text-[13px]">
          {motivation.headline}
        </p>
        <p className="mt-0.5 text-xs font-semibold leading-snug text-white">
          {motivation.message}
        </p>
      </div>

      {/* 3-Day <50% Reset Alert or Streak Warning */}
      {todayWasReset ? (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300/45 bg-[#06153C]/85 px-3 py-2.5 text-xs text-amber-100">
          <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="leading-snug">
            <span className="font-bold text-amber-200">
              Progress reset to 0%:
            </span>{' '}
            3 lagataar din 50% se kam tasks hue. Aaj 50%+ complete karo ya kal
            se phir 0% se fresh start karo!
          </p>
        </div>
      ) : currentLowStreak === 2 ? (
        <div className="mt-3 flex items-start gap-2 rounded-2xl border border-amber-300/45 bg-[#06153C]/85 px-3 py-2.5 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="leading-snug">
            <span className="font-bold text-amber-200">
              Streak Risk (2/3 low days):
            </span>{' '}
            Lagataar 2 din &lt;50% rahe — agla din bhi 50% se kam hua toh
            progress 0% par reset ho jaayega!
          </p>
        </div>
      ) : null}

      {/* Today's +1.00% Live Goal Bar */}
      <div className="mt-3 rounded-2xl border border-sky-300/25 bg-[#06163E]/80 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-sky-100">
            Today&apos;s Gain ·{' '}
            <span className="font-mono text-sky-200/80 tabular-nums">
              {todayDone}/{todayTotal} ({todayCompletionPct}%)
            </span>
          </span>
          <span
            className={`font-mono font-extrabold tabular-nums ${
              todayWasReset ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {todayWasReset
              ? 'Reset → 0.00%'
              : `+${todayGain.toFixed(2)}% / +1.00%`}
          </span>
        </div>
        <div className="glow-bar-track mt-1.5 h-2 w-full overflow-hidden rounded-full">
          <div
            className="glow-bar-fill h-full w-full origin-left rounded-full transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${Math.max(0.02, todayFillRatio)})` }}
          />
        </div>
      </div>

      {expanded && (
        <div className="mt-3.5 space-y-3">
          {/* Unboxed Clean Stats & Timeframe Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-sky-100/85">
              <span className="inline-flex items-center gap-1 text-white tabular-nums">
                <Flame className="h-3.5 w-3.5 text-amber-300" />
                {perfectDays} full +1% {perfectDays === 1 ? 'day' : 'days'}
              </span>
              {strongStreakDays > 0 && (
                <>
                  <span aria-hidden="true" className="text-sky-300/50">
                    ·
                  </span>
                  <span className="font-mono text-emerald-300 tabular-nums">
                    {strongStreakDays}d streak
                  </span>
                </>
              )}
              {currentLowStreak === 1 && (
                <>
                  <span aria-hidden="true" className="text-sky-300/50">
                    ·
                  </span>
                  <span className="text-amber-200">1/3 day &lt;50%</span>
                </>
              )}
              {resetCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-sky-300/50">
                    ·
                  </span>
                  <span className="font-mono text-amber-300 tabular-nums">
                    {resetCount} {resetCount === 1 ? 'reset' : 'resets'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-full border border-sky-400/30 bg-[#081A46]/90 p-0.5">
              {RANGE_OPTIONS.map((opt) => {
                const active = rangeDays === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setRangeDays(opt.value)}
                    className={`min-h-[30px] rounded-full px-2.5 text-xs font-bold transition-colors ${
                      active
                        ? 'glow-pill-active'
                        : 'text-sky-200/80 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cumulative Growth Area Chart */}
          <div className="h-44 w-full rounded-2xl border border-sky-400/25 bg-[#06153C]/85 p-2 sm:h-48">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={points}
                margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
              >
                <defs>
                  <linearGradient
                    id="growthAreaFillSapphire"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#22D3EE" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient
                    id="growthLineStrokeSapphire"
                    x1="0"
                    y1="0"
                    x2="1"
                    y2="0"
                  >
                    <stop offset="0%" stopColor="#38BDF8" />
                    <stop offset="100%" stopColor="#34D399" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(148, 197, 255, 0.14)"
                  strokeDasharray="3 3"
                  vertical={false}
                />
                <XAxis
                  dataKey="axisLabel"
                  axisLine={false}
                  tickLine={false}
                  interval={rangeDays === 30 ? 4 : rangeDays === 14 ? 1 : 0}
                  tick={{ fill: '#BAE6FD', fontSize: 10, fontWeight: 600 }}
                  dy={4}
                />
                <YAxis
                  domain={[0, yMax]}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v: number) => `+${v}%`}
                  tick={{ fill: '#BAE6FD', fontSize: 10, fontWeight: 600 }}
                />
                <Tooltip
                  cursor={{
                    stroke: '#38BDF8',
                    strokeWidth: 1,
                    strokeDasharray: '3 3',
                  }}
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const row = payload[0].payload as GrowthChartPoint;
                    return (
                      <div className="rounded-xl border border-sky-400/40 bg-[#081A46] px-3 py-2 text-xs text-white shadow-xl">
                        <p className="font-bold">
                          {row.fullDate} · Shift {row.shift}
                        </p>
                        <p className="mt-1 font-mono text-[11px] text-sky-200 tabular-nums">
                          Tasks: {row.done}/{row.total} ({row.completionPct}%)
                        </p>
                        {row.wasReset ? (
                          <p className="mt-0.5 font-mono text-[11px] font-extrabold text-amber-300">
                            Reset to 0.00% (3 days &lt;50%)
                          </p>
                        ) : (
                          <>
                            <p className="font-mono text-[11px] font-bold text-cyan-300 tabular-nums">
                              Day Gain: +{row.dailyGain.toFixed(2)}%
                            </p>
                            <p className="font-mono text-[11px] font-extrabold text-emerald-300 tabular-nums">
                              Total Progress: +{row.cumulative.toFixed(2)}%
                            </p>
                          </>
                        )}
                      </div>
                    );
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  stroke="url(#growthLineStrokeSapphire)"
                  strokeWidth={2.5}
                  fill="url(#growthAreaFillSapphire)"
                  dot={(dotProps) => {
                    const { cx, cy, payload } = dotProps as {
                      cx?: number;
                      cy?: number;
                      payload?: GrowthChartPoint;
                    };
                    if (cx === undefined || cy === undefined || !payload) {
                      return <g key="empty" />;
                    }
                    if (payload.wasReset) {
                      return (
                        <circle
                          key={payload.dateKey}
                          cx={cx}
                          cy={cy}
                          r={4.5}
                          fill="#F59E0B"
                          stroke="#ffffff"
                          strokeWidth={1.5}
                        />
                      );
                    }
                    if (rangeDays <= 14) {
                      return (
                        <circle
                          key={payload.dateKey}
                          cx={cx}
                          cy={cy}
                          r={3}
                          fill="#22D3EE"
                          stroke="#06153C"
                          strokeWidth={1.5}
                        />
                      );
                    }
                    return <g key={payload.dateKey} />;
                  }}
                  activeDot={{
                    r: 5,
                    fill: '#34D399',
                    stroke: '#ffffff',
                    strokeWidth: 2,
                  }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
  );
});

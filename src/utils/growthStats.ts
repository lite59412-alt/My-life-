import { RoutineItem, ShiftType } from '../types/app';
import {
  formatShortDate,
  getLastNDays,
  getTodayKey,
  parseDateKey,
} from './dateAndMath';

export interface GrowthChartPoint {
  dateKey: string;
  axisLabel: string;
  fullDate: string;
  shift: ShiftType;
  done: number;
  total: number;
  completionPct: number;
  dailyGain: number;
  cumulative: number;
  isToday: boolean;
  wasReset: boolean;
  lowStreakCount: number;
}

export type MotivationUrgency = 'surge' | 'push' | 'warning' | 'reset';

export interface GrowthMotivation {
  statusLabel: string;
  headline: string;
  message: string;
  ctaLabel: string;
  urgency: MotivationUrgency;
}

export interface GrowthSummary {
  points: GrowthChartPoint[];
  totalGrowth: number;
  todayGain: number;
  todayDone: number;
  todayTotal: number;
  todayCompletionPct: number;
  tasksRemainingToday: number;
  perfectDays: number;
  strongStreakDays: number;
  currentLowStreak: number;
  todayWasReset: boolean;
  resetCount: number;
  prevMilestone: number;
  nextMilestone: number;
  milestoneProgressRatio: number;
  toNextMilestone: number;
  motivation: GrowthMotivation;
}

const MILESTONES = [1, 3, 5, 10, 15, 25, 35, 50, 75, 100];

function getMilestonesFor(totalGrowth: number): {
  prevMilestone: number;
  nextMilestone: number;
  milestoneProgressRatio: number;
  toNextMilestone: number;
} {
  let nextMilestone = MILESTONES.find((m) => totalGrowth < m);
  let prevMilestone = 0;

  if (nextMilestone === undefined) {
    const step = 25;
    prevMilestone = Math.floor(totalGrowth / step) * step;
    nextMilestone = prevMilestone + step;
  } else {
    const idx = MILESTONES.indexOf(nextMilestone);
    prevMilestone = idx > 0 ? MILESTONES[idx - 1] : 0;
  }

  const span = Math.max(0.01, nextMilestone - prevMilestone);
  const milestoneProgressRatio = Math.min(
    1,
    Math.max(0, (totalGrowth - prevMilestone) / span)
  );
  const toNextMilestone = Math.max(
    0,
    Number((nextMilestone - totalGrowth).toFixed(2))
  );

  return {
    prevMilestone,
    nextMilestone,
    milestoneProgressRatio,
    toNextMilestone,
  };
}

function buildMotivation(params: {
  totalGrowth: number;
  todayGain: number;
  todayDone: number;
  todayTotal: number;
  todayCompletionPct: number;
  tasksRemainingToday: number;
  currentLowStreak: number;
  todayWasReset: boolean;
  nextMilestone: number;
  toNextMilestone: number;
}): GrowthMotivation {
  const {
    totalGrowth,
    todayDone,
    todayTotal,
    todayCompletionPct,
    tasksRemainingToday,
    currentLowStreak,
    todayWasReset,
    nextMilestone,
    toNextMilestone,
  } = params;

  if (todayWasReset) {
    return {
      statusLabel: 'Reset · Comeback Mode',
      headline: '0% se phir se aag lagani hai!',
      message:
        '3 lagataar din 50% se kam hone par score 0% par aaya. Haar mat maan — abhi ek-ek task khatam kar aur comeback prove kar!',
      ctaLabel: 'Start Comeback Now',
      urgency: 'reset',
    };
  }

  if (currentLowStreak === 2) {
    return {
      statusLabel: 'Danger · 2/3 Low Days',
      headline: 'Score bachane ka aakhri mauka!',
      message: `Aaj 50% cross nahi kiya toh +${totalGrowth.toFixed(2)}% seedha 0% par gir jaayega. Abhi uth aur remaining tasks complete kar!`,
      ctaLabel: 'Save My Score Now',
      urgency: 'warning',
    };
  }

  if (todayTotal > 0 && todayDone === todayTotal) {
    return {
      statusLabel: 'Full +1.00% Locked Today',
      headline: 'Unstoppable! Aaj ka poora +1.00% tere naam!',
      message: `Next target +${nextMilestone}% sirf +${toNextMilestone.toFixed(2)}% door hai. Kal phir isi level ka discipline rakhna hai!`,
      ctaLabel: 'View Routine & Chart',
      urgency: 'surge',
    };
  }

  if (todayCompletionPct >= 50) {
    return {
      statusLabel: 'Climbing · Push for +1%',
      headline: `Sirf ${tasksRemainingToday} ${tasksRemainingToday === 1 ? 'task' : 'tasks'} aur — poora +1.00% leke ruk!`,
      message: `Aaj ${todayCompletionPct}% ho gaya hai. Aadhe par mat ruk — jitna zyada aaj kheenchega, +${nextMilestone}% utna jaldi hit hoga!`,
      ctaLabel: 'Finish Remaining Tasks',
      urgency: 'push',
    };
  }

  if (todayDone > 0) {
    return {
      statusLabel: 'Needs Push Today',
      headline: 'Graph ko upar kheench — neeche mat girne de!',
      message: `Abhi sirf ${todayDone}/${todayTotal} (${todayCompletionPct}%) hua hai. ${tasksRemainingToday} tasks bache hain — kaise bhi karke aaj +1.00% ke kareeb pahunch!`,
      ctaLabel: 'Boost Improvement Now',
      urgency: 'warning',
    };
  }

  return {
    statusLabel: 'Action Required · 0% Today',
    headline: 'Aaj ka +1.00% abhi 0% par ruka hai!',
    message: `Bahane chhod — pehla task abhi tick kar. Har 1% improvement tujhe kal se behtar banata hai, +${nextMilestone}% tak pahunchna hi hai!`,
    ctaLabel: 'Complete First Task',
    urgency: 'warning',
  };
}

export function computeGrowthSummary(options: {
  rangeDays: number;
  getShiftForDate: (dateKey: string) => ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  todayKey?: string;
}): GrowthSummary {
  const {
    rangeDays,
    getShiftForDate,
    getRoutinesForDate,
    isRoutineCompleted,
    todayKey = getTodayKey(),
  } = options;

  const days = getLastNDays(rangeDays, todayKey);
  let cumulative = 0;
  let lowStreak = 0;
  let strongStreak = 0;
  let fullDays = 0;
  let resets = 0;
  let tGain = 0;
  let tDone = 0;
  let tTotal = 0;
  let tPct = 0;
  let tWasReset = false;

  const rows: GrowthChartPoint[] = days.map((dateKey) => {
    const list = getRoutinesForDate(dateKey);
    const total = list.length;
    const done = list.filter((r) => isRoutineCompleted(dateKey, r.id)).length;
    const completionRatio = total > 0 ? done / total : 0;
    const completionPct = Math.round(completionRatio * 100);
    // 100% tasks done = +1.00% progress increase; proportional otherwise
    const dailyGain = Number((completionRatio * 1).toFixed(2));

    let wasReset = false;

    if (total > 0 && completionPct < 50) {
      lowStreak += 1;
      strongStreak = 0;
      if (lowStreak >= 3) {
        cumulative = 0;
        wasReset = true;
        resets += 1;
        lowStreak = 0;
      } else {
        cumulative = Number((cumulative + dailyGain).toFixed(2));
      }
    } else if (total > 0) {
      lowStreak = 0;
      strongStreak += 1;
      cumulative = Number((cumulative + dailyGain).toFixed(2));
    }

    if (total > 0 && done === total) {
      fullDays += 1;
    }

    if (dateKey === todayKey) {
      tGain = wasReset ? 0 : dailyGain;
      tDone = done;
      tTotal = total;
      tPct = completionPct;
      tWasReset = wasReset;
    }

    const d = parseDateKey(dateKey);
    const shortAxis = d.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: rangeDays === 7 ? 'short' : undefined,
    });

    return {
      dateKey,
      axisLabel: shortAxis,
      fullDate: formatShortDate(dateKey),
      shift: getShiftForDate(dateKey),
      done,
      total,
      completionPct,
      dailyGain,
      cumulative,
      isToday: dateKey === todayKey,
      wasReset,
      lowStreakCount: wasReset ? 3 : lowStreak,
    };
  });

  const milestones = getMilestonesFor(cumulative);
  const tasksRemainingToday = Math.max(0, tTotal - tDone);

  const motivation = buildMotivation({
    totalGrowth: cumulative,
    todayGain: tGain,
    todayDone: tDone,
    todayTotal: tTotal,
    todayCompletionPct: tPct,
    tasksRemainingToday,
    currentLowStreak: lowStreak,
    todayWasReset: tWasReset,
    nextMilestone: milestones.nextMilestone,
    toNextMilestone: milestones.toNextMilestone,
  });

  return {
    points: rows,
    totalGrowth: cumulative,
    todayGain: tGain,
    todayDone: tDone,
    todayTotal: tTotal,
    todayCompletionPct: tPct,
    tasksRemainingToday,
    perfectDays: fullDays,
    strongStreakDays: strongStreak,
    currentLowStreak: lowStreak,
    todayWasReset: tWasReset,
    resetCount: resets,
    ...milestones,
    motivation,
  };
}

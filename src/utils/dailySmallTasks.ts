import { getLastNDays, getTodayKey } from './dateAndMath';

export interface DailySmallTask {
  id: string;
  title: string;
  tip: string;
  category: 'Health' | 'Focus' | 'Discipline' | 'Mindset' | 'Finance' | 'Growth';
}

/**
 * 40 bite-sized daily self-improvement tasks (2–15 minutes each).
 * Rotates deterministically by calendar date so every day brings a fresh small win
 * and past days remain consistent in Routine History.
 */
export const DAILY_SMALL_TASKS: readonly DailySmallTask[] = [
  {
    id: 'dst-01',
    title: 'Drink 2 extra glasses of water before noon',
    tip: 'Hydrate early to boost alertness and avoid afternoon fatigue.',
    category: 'Health',
  },
  {
    id: 'dst-02',
    title: '10-minute walk without looking at your phone',
    tip: 'Keep your phone in your pocket and let your mind reset.',
    category: 'Focus',
  },
  {
    id: 'dst-03',
    title: 'Clean & organize your desk or bed in 5 minutes',
    tip: 'A tidy space removes visual noise and builds instant discipline.',
    category: 'Discipline',
  },
  {
    id: 'dst-04',
    title: 'Do 20 pushups or 5 minutes of full-body stretching',
    tip: 'Break physical laziness right away with a quick movement burst.',
    category: 'Health',
  },
  {
    id: 'dst-05',
    title: 'Read 5 pages of any non-fiction or skill book',
    tip: 'Just 5 pages a day adds up to 1,800+ pages in a year.',
    category: 'Growth',
  },
  {
    id: 'dst-06',
    title: 'Write 3 things you are grateful for today',
    tip: 'Train your mind to notice progress instead of only stress.',
    category: 'Mindset',
  },
  {
    id: 'dst-07',
    title: 'Zero reels or shorts for the next 3 hours',
    tip: 'Protect your attention span and use that time for real work.',
    category: 'Focus',
  },
  {
    id: 'dst-08',
    title: 'Skip one unnecessary spend & save ₹50–₹100 today',
    tip: 'Small daily money discipline quietly builds your safety fund.',
    category: 'Finance',
  },
  {
    id: 'dst-09',
    title: 'Practice 5 minutes of slow deep breathing',
    tip: 'Inhale 4 sec, hold 4 sec, exhale 6 sec to calm your nervous system.',
    category: 'Mindset',
  },
  {
    id: 'dst-10',
    title: 'Call or message one family member to check in',
    tip: 'A 2-minute genuine check-in strengthens your closest bonds.',
    category: 'Mindset',
  },
  {
    id: 'dst-11',
    title: 'Finish one small pending task you kept delaying',
    tip: 'Clear that 5-minute annoyance off your mental to-do list today.',
    category: 'Discipline',
  },
  {
    id: 'dst-12',
    title: 'Delete 10 unused screenshots, photos, or apps',
    tip: 'Declutter your phone so only useful tools stay in front of you.',
    category: 'Focus',
  },
  {
    id: 'dst-13',
    title: 'No sugar or junk snacks for the rest of today',
    tip: 'One clean eating day proves you control your cravings.',
    category: 'Health',
  },
  {
    id: 'dst-14',
    title: 'Plan tomorrow’s top 3 priorities before sleeping',
    tip: 'Wake up with clarity instead of wasting the first hour deciding.',
    category: 'Discipline',
  },
  {
    id: 'dst-15',
    title: 'Learn 1 new useful tip or concept in 10 minutes',
    tip: 'Invest 10 focused minutes in your career, health, or finance skill.',
    category: 'Growth',
  },
  {
    id: 'dst-16',
    title: 'Put your phone away 30 minutes before bed',
    tip: 'Better sleep tonight creates 2x better focus tomorrow morning.',
    category: 'Health',
  },
  {
    id: 'dst-17',
    title: 'Sit straight & fix your posture for 15 minutes',
    tip: 'Check your shoulders and neck right now — posture shapes energy.',
    category: 'Health',
  },
  {
    id: 'dst-18',
    title: 'Review today’s expenses & pending udhaar list',
    tip: 'Know exactly where every rupee went today.',
    category: 'Finance',
  },
  {
    id: 'dst-19',
    title: 'Work 25 minutes straight with zero distractions',
    tip: 'Silence notifications for one focused sprint and finish strong.',
    category: 'Focus',
  },
  {
    id: 'dst-20',
    title: 'Eat one fresh fruit or healthy homemade snack',
    tip: 'Fuel your body with real nutrition instead of packaged food.',
    category: 'Health',
  },
  {
    id: 'dst-21',
    title: 'Spend 5 minutes in morning or evening sunlight',
    tip: 'Natural light resets your sleep rhythm and lifts your mood.',
    category: 'Health',
  },
  {
    id: 'dst-22',
    title: 'Give a genuine compliment or thank someone today',
    tip: 'Appreciating others builds confidence and positive energy.',
    category: 'Mindset',
  },
  {
    id: 'dst-23',
    title: 'Write down 1 mistake from this week & its lesson',
    tip: 'Every setback becomes growth the moment you extract the lesson.',
    category: 'Growth',
  },
  {
    id: 'dst-24',
    title: 'Drink 1 glass of warm water right after waking or now',
    tip: 'A simple refresh that kickstarts digestion and alertness.',
    category: 'Health',
  },
  {
    id: 'dst-25',
    title: 'Unfollow or mute 3 distracting social accounts',
    tip: 'Curate your feed so it inspires action instead of wasting time.',
    category: 'Focus',
  },
  {
    id: 'dst-26',
    title: 'Do 30 squats or climb stairs instead of the lift',
    tip: 'Add quick strength to your day in under 3 minutes.',
    category: 'Health',
  },
  {
    id: 'dst-27',
    title: 'Check your monthly savings or SIP target progress',
    tip: 'Track your wealth goal for 2 minutes to stay financially sharp.',
    category: 'Finance',
  },
  {
    id: 'dst-28',
    title: 'Keep your workspace & bag ready for tomorrow',
    tip: 'Remove morning friction by preparing essentials tonight.',
    category: 'Discipline',
  },
  {
    id: 'dst-29',
    title: 'Listen to 10 minutes of an educational podcast/video',
    tip: 'Swap entertainment noise for one practical idea you can apply.',
    category: 'Growth',
  },
  {
    id: 'dst-30',
    title: 'Avoid complaining for the entire day',
    tip: 'Notice complaints early and switch straight to finding a solution.',
    category: 'Mindset',
  },
  {
    id: 'dst-31',
    title: 'Walk 1,000 extra steps after your main meal',
    tip: 'A short 10-minute post-meal walk improves digestion and energy.',
    category: 'Health',
  },
  {
    id: 'dst-32',
    title: 'Organize your Notes & delete outdated clutter',
    tip: 'Keep only actionable notes and reminders in front of you.',
    category: 'Discipline',
  },
  {
    id: 'dst-33',
    title: 'Practice 2 minutes of eye relaxation (20-20-20 rule)',
    tip: 'Look 20 feet away and rest your eyes from screen strain.',
    category: 'Health',
  },
  {
    id: 'dst-34',
    title: 'Write 1 clear goal you want to achieve this month',
    tip: 'Written goals stay real; vague wishes fade away.',
    category: 'Growth',
  },
  {
    id: 'dst-35',
    title: 'Eat your next meal slowly without any screen',
    tip: 'Focus on your food for 10 minutes for better mindful health.',
    category: 'Focus',
  },
  {
    id: 'dst-36',
    title: 'Do a 1-minute cold water face splash to reset energy',
    tip: 'Instant alertness when laziness tries to pull you down.',
    category: 'Discipline',
  },
  {
    id: 'dst-37',
    title: 'Review one skill you want to improve this quarter',
    tip: 'Pick one tiny practice drill you can do for 10 minutes today.',
    category: 'Growth',
  },
  {
    id: 'dst-38',
    title: 'Set a clear screen-time limit for tonight',
    tip: 'Protect your sleep and guard your morning energy.',
    category: 'Focus',
  },
  {
    id: 'dst-39',
    title: 'Tidy up your clothes or shoes in 3 minutes',
    tip: 'Small order in small things builds big self-respect.',
    category: 'Discipline',
  },
  {
    id: 'dst-40',
    title: 'Celebrate 1 win from today before you sleep',
    tip: 'Acknowledge your effort so your brain loves showing up tomorrow.',
    category: 'Mindset',
  },
];

function hashDateKey(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

/**
 * Returns a deterministic daily small improvement task for any YYYY-MM-DD date.
 * Automatically changes every calendar day while remaining stable in history.
 */
export function getDailySmallTaskForDate(
  dateKey: string = getTodayKey()
): DailySmallTask {
  // Use continuous day number so consecutive days NEVER repeat the same task
  const parts = dateKey.split('-').map(Number);
  const utcDay = Math.floor(
    Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1) / 86400000
  );
  const idx =
    ((utcDay % DAILY_SMALL_TASKS.length) + DAILY_SMALL_TASKS.length) %
    DAILY_SMALL_TASKS.length;
  // Tie-break fallback if dateKey was somehow invalid
  const safeIdx = Number.isNaN(idx)
    ? hashDateKey(dateKey) % DAILY_SMALL_TASKS.length
    : idx;
  return DAILY_SMALL_TASKS[safeIdx];
}

export interface DailySmallTaskHistoryEntry {
  dateKey: string;
  task: DailySmallTask;
  completed: boolean;
  isToday: boolean;
}

/**
 * Builds reverse-chronological history (Today first) + completion streak & stats.
 */
export function getDailySmallTaskHistory(
  daysCount: number,
  doneByDate: Record<string, boolean>,
  todayKey: string = getTodayKey()
): {
  entries: DailySmallTaskHistoryEntry[];
  completedCount: number;
  streak: number;
} {
  const chronological = getLastNDays(daysCount, todayKey);
  const reversed = [...chronological].reverse();

  let completedCount = 0;
  const entries: DailySmallTaskHistoryEntry[] = reversed.map((dateKey) => {
    const completed = Boolean(doneByDate[dateKey]);
    if (completed) completedCount += 1;
    return {
      dateKey,
      task: getDailySmallTaskForDate(dateKey),
      completed,
      isToday: dateKey === todayKey,
    };
  });

  // Compute current consecutive streak (counting today if done, or starting from yesterday if today still in progress)
  let streak = 0;
  const startIdx = entries[0]?.completed ? 0 : 1;
  for (let i = startIdx; i < entries.length; i++) {
    if (entries[i].completed) {
      streak += 1;
    } else {
      break;
    }
  }

  return { entries, completedCount, streak };
}

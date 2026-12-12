import { MoneyRecord, MoneyStatus, ShiftType } from '../types/app';

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayKey(): string {
  return toDateKey(new Date());
}

export function getYesterdayKey(): string {
  return addDays(getTodayKey(), -1);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(dateKey: string, delta: number): string {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

export function formatLongDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDayLabel(dateKey: string): { weekday: string; dayNum: string } {
  const d = parseDateKey(dateKey);
  return {
    weekday: d.toLocaleDateString('en-IN', { weekday: 'short' }),
    dayNum: String(d.getDate()),
  };
}

export function formatTime12h(hhmm?: string): string {
  if (!hhmm || !hhmm.trim()) return 'Anytime';
  const [hRaw, mRaw] = hhmm.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDurationLabel(totalMinutes?: number): string {
  if (!totalMinutes || totalMinutes <= 0) return '';
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs} hr${hrs > 1 ? 's' : ''}`;
  return `${mins} min`;
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.ceil(totalSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function getDaysInMonth(year: number, monthIndex: number): string[] {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const keys: string[] = [];
  for (let day = 1; day <= lastDay; day++) {
    keys.push(toDateKey(new Date(year, monthIndex, day)));
  }
  return keys;
}

export function getLastNDays(count: number, endDateKey = getTodayKey()): string[] {
  const keys: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    keys.push(addDays(endDateKey, -i));
  }
  return keys;
}

export function getMonthCalendarDays(year: number, monthIndex: number): (string | null)[] {
  const firstDay = new Date(year, monthIndex, 1);
  const lastDay = new Date(year, monthIndex + 1, 0);
  const startWeekday = firstDay.getDay();
  const cells: (string | null)[] = [];

  for (let i = 0; i < startWeekday; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= lastDay.getDate(); day++) {
    cells.push(toDateKey(new Date(year, monthIndex, day)));
  }
  return cells;
}

export const SHIFT_DETAILS: Record<ShiftType, { label: string; window: string }> = {
  A: { label: 'Shift A', window: 'Morning · 6:00 AM – 2:00 PM' },
  B: { label: 'Shift B', window: 'Afternoon · 2:00 PM – 10:00 PM' },
  C: { label: 'Shift C', window: 'Night · 10:00 PM – 6:00 AM' },
};

export function getMoneyRecordSummary(record: MoneyRecord): {
  totalGiven: number;
  totalPaid: number;
  remaining: number;
  status: MoneyStatus;
  paidPct: number;
} {
  const totalGiven = Math.max(0, record.totalAmount);
  const totalPaid = record.payments.reduce((sum, p) => sum + p.amount, 0);
  const remaining = Math.max(0, totalGiven - totalPaid);
  const status: MoneyStatus = remaining <= 0 ? 'Settled' : 'Pending';
  const paidPct =
    totalGiven > 0 ? Math.min(100, Math.round((totalPaid / totalGiven) * 100)) : 100;
  return { totalGiven, totalPaid, remaining, status, paidPct };
}

/**
 * Haversine formula: computes great-circle distance between two GPS coordinates in meters.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(2)} km`;
}

/**
 * 24 rotating Hinglish & English motivational push lines for 15-min follow-up reminders.
 */
export const MOTIVATIONAL_QUOTES: string[] = [
  'Abhi nahi toh kabhi nahi! 5 minute lagao aur task khatam karo.',
  'Small daily wins build massive life changes. Finish it now!',
  'Aaj ka discipline kal ki freedom banata hai. Chalo complete karo!',
  'Excuses don’t build your future — action does. Tap Done soon!',
  'Bas start karne ki der hai, aadha kaam wahin ho jaata hai!',
  'Your future self is thanking you for not skipping today.',
  'Ek aur tick complete karo — apni streak tootne mat do!',
  'Consistency beats intensity every single time. Let’s go!',
  'Kal pe mat taalo — 15 minute pehle ka task abhi complete karo.',
  'Champions finish what they schedule, even on busy shifts.',
  'Thoda sa effort abhi, aur shaam ko sukoon hi sukoon!',
  'Momentum comes from finishing. Knock this one off your list!',
  'Khud se kiya hua promise sabse important hota hai. Complete it!',
  'Don’t break the chain — one task done keeps the whole day strong.',
  'Har shift mein apna best version dikhao. You’ve got this!',
  'Progress > perfection. Just start and finish this task now.',
  'Aaj ka ek missed task kal ki aadat ban sakta hai — finish strong!',
  'Focus for 10 minutes and watch how good checking it off feels.',
  'Sapne bade hain toh daily routine bhi solid hona chahiye!',
  'Discipline is choosing what you want most over what you want now.',
  'Bas ek step aur! Complete karke green tick le lo.',
  'Success hides inside your everyday routine. Don’t skip it!',
  'Koi aur nahi karega — ye tumhara goal hai, abhi finish karo!',
  'Stay sharp, stay consistent. Finish this task and level up!',
];

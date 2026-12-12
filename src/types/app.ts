export type TabId = 'home' | 'routine' | 'notes' | 'money';

export type ShiftType = 'A' | 'B' | 'C';

export type ShiftAssignment = ShiftType | 'ALL';

export type RoutineCategory = 'Daily Routine' | 'Investment';

export type RoutineAlertType = 'notification' | 'alarm';

export interface RoutineItem {
  id: string;
  title: string;
  category: RoutineCategory;
  /** Optional 24-hour HH:MM string; empty/undefined means anytime */
  time?: string;
  /** Normal notification vs continuous ringing alarm at scheduled time */
  alertType?: RoutineAlertType;
  /** Optional countdown timer duration in minutes (e.g., 60 for 1 hour) */
  durationMinutes?: number;
  shift: ShiftAssignment;
  createdAt: number;
}

export interface ActiveTaskTimer {
  routineId: string;
  dateKey: string;
  totalSeconds: number;
  /** Remaining seconds captured when started or paused */
  remainingSeconds: number;
  /** Epoch timestamp (ms) when timer finishes while running */
  endAt?: number;
  status: 'running' | 'paused';
}

/** dateKey (YYYY-MM-DD) -> routineId -> missed reason text */
export type MissedReasonsByDate = Record<string, Record<string, string>>;

export interface LocationReminder {
  enabled: boolean;
  label: string;
  lat: number;
  lng: number;
  radiusMeters: number;
}

export interface NoteItem {
  id: string;
  title: string;
  description: string;
  updatedAt: number;
  important?: boolean;
  locationReminder?: LocationReminder;
}

export interface PaymentEntry {
  id: string;
  amount: number;
  /** YYYY-MM-DD */
  date: string;
  note?: string;
}

export type MoneyStatus = 'Pending' | 'Settled';

export interface MoneyRecord {
  id: string;
  personName: string;
  totalAmount: number;
  /** YYYY-MM-DD */
  dateGiven: string;
  reason: string;
  payments: PaymentEntry[];
  /** Additional times the same person borrowed more money */
  extraLoans?: PaymentEntry[];
}

export interface Coordinates {
  lat: number;
  lng: number;
  accuracy?: number;
}

export interface AppToast {
  id: string;
  title: string;
  message?: string;
  tone?: 'neutral' | 'success' | 'warning';
}

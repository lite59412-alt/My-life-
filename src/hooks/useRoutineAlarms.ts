import { useCallback, useEffect, useRef, useState } from 'react';
import { RoutineItem, ShiftType } from '../types/app';
import {
  startAlarmRingtone,
  stopAlarmRingtone,
  triggerLocalAlert,
} from '../services/native';
import {
  cancelRoutineFollowup,
  snoozeRoutineNotification,
} from '../utils/notificationManager';
import { formatTime12h, getTodayKey } from '../utils/dateAndMath';

export interface RingingAlarm {
  routine: RoutineItem;
  dateKey: string;
  isTest?: boolean;
  isSnooze?: boolean;
}

interface SnoozeEntry {
  routine: RoutineItem;
  dateKey: string;
  ringAtMs: number;
}

interface UseRoutineAlarmsOptions {
  todayShift: ShiftType;
  getRoutinesForDate: (dateKey: string) => RoutineItem[];
  isRoutineCompleted: (dateKey: string, routineId: string) => boolean;
  onMarkCompleted: (dateKey: string, routineId: string) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
}

function getCurrentHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
}

export function useRoutineAlarms({
  todayShift,
  getRoutinesForDate,
  isRoutineCompleted,
  onMarkCompleted,
  onNotify,
}: UseRoutineAlarmsOptions) {
  const [ringingAlarm, setRingingAlarm] = useState<RingingAlarm | null>(null);
  const [snoozedList, setSnoozedList] = useState<SnoozeEntry[]>([]);

  // Prevents the same routine from re-triggering repeatedly within the same date+minute
  const triggeredSlotsRef = useRef<Set<string>>(new Set());

  const ringingRef = useRef(ringingAlarm);
  ringingRef.current = ringingAlarm;
  const snoozedRef = useRef(snoozedList);
  snoozedRef.current = snoozedList;
  const getRoutinesRef = useRef(getRoutinesForDate);
  getRoutinesRef.current = getRoutinesForDate;
  const isCompletedRef = useRef(isRoutineCompleted);
  isCompletedRef.current = isRoutineCompleted;
  const lastScannedMinuteRef = useRef<string>('');

  const fireAlarm = useCallback((alarm: RingingAlarm) => {
    setRingingAlarm(alarm);
    startAlarmRingtone();
    if (!alarm.isTest) {
      triggerLocalAlert(
        `ALARM: ${alarm.routine.title}`,
        `${formatTime12h(alarm.routine.time)} — Time for your routine!`
      ).catch(() => {});
    }
  }, []);

  // Reset minute cache if today's shift changes so newly active shift alarms are caught immediately
  useEffect(() => {
    lastScannedMinuteRef.current = '';
  }, [todayShift]);

  // Lightweight alarm checker: checks snoozes every 4s and scans scheduled routines only on minute boundaries
  useEffect(() => {
    const checkAlarms = () => {
      if (ringingRef.current) return;

      const nowMs = Date.now();
      // 1) Check any snoozed alarm ready to ring again
      if (snoozedRef.current.length > 0) {
        const dueSnooze = snoozedRef.current.find((s) => nowMs >= s.ringAtMs);
        if (dueSnooze) {
          setSnoozedList((prev) =>
            prev.filter((s) => s.routine.id !== dueSnooze.routine.id)
          );
          fireAlarm({
            routine: dueSnooze.routine,
            dateKey: dueSnooze.dateKey,
            isSnooze: true,
          });
          return;
        }
      }

      // 2) Scan scheduled alarms only once per HH:MM change (avoids repetitive allocations)
      const todayKey = getTodayKey();
      const currentHHMM = getCurrentHHMM();
      const minuteStamp = `${todayKey}|${currentHHMM}`;
      if (lastScannedMinuteRef.current === minuteStamp) return;
      lastScannedMinuteRef.current = minuteStamp;

      const todaysRoutines = getRoutinesRef.current(todayKey);

      for (const routine of todaysRoutines) {
        if (routine.alertType !== 'alarm') continue;
        const routineTime = routine.time?.trim();
        if (!routineTime || routineTime !== currentHHMM) continue;
        if (isCompletedRef.current(todayKey, routine.id)) continue;

        const slotKey = `${todayKey}|${routine.id}|${currentHHMM}`;
        if (triggeredSlotsRef.current.has(slotKey)) continue;

        triggeredSlotsRef.current.add(slotKey);
        fireAlarm({ routine, dateKey: todayKey });
        break;
      }
    };

    checkAlarms();
    const timerId = window.setInterval(checkAlarms, 4000);
    return () => window.clearInterval(timerId);
  }, [fireAlarm]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      stopAlarmRingtone();
    };
  }, []);

  const dismissAlarm = useCallback(() => {
    stopAlarmRingtone();
    setRingingAlarm(null);
  }, []);

  const stopAndCompleteAlarm = useCallback(() => {
    const current = ringingRef.current;
    stopAlarmRingtone();
    setRingingAlarm(null);
    if (current && !current.isTest) {
      onMarkCompleted(current.dateKey, current.routine.id);
      cancelRoutineFollowup(current.routine.id).catch(() => {});
      onNotify(
        'Alarm stopped & Done!',
        `${current.routine.title} marked completed.`,
        'success'
      );
    }
  }, [onMarkCompleted, onNotify]);

  const snoozeAlarm = useCallback(
    (minutes = 5) => {
      const current = ringingRef.current;
      stopAlarmRingtone();
      setRingingAlarm(null);
      if (!current) return;

      const ringAtMs = Date.now() + minutes * 60 * 1000;
      setSnoozedList((prev) => [
        ...prev.filter((s) => s.routine.id !== current.routine.id),
        {
          routine: current.routine,
          dateKey: current.dateKey,
          ringAtMs,
        },
      ]);
      if (!current.isTest) {
        snoozeRoutineNotification(
          current.routine.id,
          current.routine.title,
          todayShift,
          minutes
        ).catch(() => {});
      }
      onNotify(
        `Snoozed for ${minutes} min`,
        `${current.routine.title} will ring again shortly.`,
        'neutral'
      );
    },
    [onNotify, todayShift]
  );

  const testAlarmPreview = useCallback(
    (routineTitle: string, routineTime?: string) => {
      fireAlarm({
        routine: {
          id: 'preview-alarm',
          title: routineTitle.trim() || 'Routine Alarm Preview',
          category: 'Daily Routine',
          time: routineTime || getCurrentHHMM(),
          alertType: 'alarm',
          shift: 'ALL',
          createdAt: Date.now(),
        },
        dateKey: getTodayKey(),
        isTest: true,
      });
    },
    [fireAlarm]
  );

  return {
    ringingAlarm,
    dismissAlarm,
    stopAndCompleteAlarm,
    snoozeAlarm,
    testAlarmPreview,
  };
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveTaskTimer, RoutineItem } from '../types/app';
import {
  cancelTimerCompletionNotification,
  playTimerChime,
  scheduleTimerCompletionNotification,
  triggerLocalAlert,
} from '../services/native';
import {
  cancelRoutineFollowup,
  grantNotificationPermission,
} from '../utils/notificationManager';
import { formatDurationLabel } from '../utils/dateAndMath';

const TIMER_STORAGE_KEY = 'mylife_routine_timers_v1';

function loadTimers(): Record<string, ActiveTaskTimer> {
  try {
    const raw = localStorage.getItem(TIMER_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ActiveTaskTimer>;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

interface UseRoutineTimersOptions {
  routines: RoutineItem[];
  onCompleteRoutine: (dateKey: string, routineId: string) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
}

export function useRoutineTimers({
  routines,
  onCompleteRoutine,
  onNotify,
}: UseRoutineTimersOptions) {
  const [timers, setTimers] = useState<Record<string, ActiveTaskTimer>>(() =>
    loadTimers()
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const routinesRef = useRef(routines);
  routinesRef.current = routines;
  const onCompleteRef = useRef(onCompleteRoutine);
  onCompleteRef.current = onCompleteRoutine;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_STORAGE_KEY, JSON.stringify(timers));
    } catch {
      // Safe storage fallback
    }
  }, [timers]);

  const hasRunningTimer = useMemo(
    () => Object.values(timers).some((t) => t.status === 'running'),
    [timers]
  );

  // Tick once per second ONLY while at least one timer is actively running
  useEffect(() => {
    if (!hasRunningTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, [hasRunningTimer]);

  // Detect any running timer that has reached 0 and trigger completion + notification
  useEffect(() => {
    const finished: ActiveTaskTimer[] = [];
    Object.values(timers).forEach((t) => {
      if (t.status === 'running' && t.endAt && nowMs >= t.endAt) {
        finished.push(t);
      }
    });

    if (finished.length === 0) return;

    setTimers((prev) => {
      const next = { ...prev };
      finished.forEach((f) => {
        delete next[f.routineId];
      });
      return next;
    });

    finished.forEach((f) => {
      const routine = routinesRef.current.find((r) => r.id === f.routineId);
      const title = routine?.title || 'Routine Task';
      const durLabel = formatDurationLabel(
        routine?.durationMinutes || Math.round(f.totalSeconds / 60)
      );

      onCompleteRef.current(f.dateKey, f.routineId);
      cancelRoutineFollowup(f.routineId).catch(() => {});
      cancelTimerCompletionNotification(f.routineId).catch(() => {});
      playTimerChime();
      triggerLocalAlert(
        `Timer Complete: ${title}`,
        `${durLabel || 'Task'} session complete! Marked as Done.`
      ).catch(() => {});
      onNotifyRef.current(
        `Timer Complete: ${title}!`,
        `${durLabel ? `${durLabel} finished · ` : ''}Task automatically marked Completed.`,
        'success'
      );
    });
  }, [timers, nowMs]);

  const startTimer = useCallback(
    async (routine: RoutineItem, dateKey: string) => {
      const durationMin = routine.durationMinutes || 0;
      if (durationMin <= 0) return;

      // Politely ensure browser/native notification permission is requested when starting first timer
      grantNotificationPermission().catch(() => {});

      const existing = timers[routine.id];
      const totalSeconds = durationMin * 60;
      const baseRemaining =
        existing && existing.status === 'paused' && existing.remainingSeconds > 0
          ? existing.remainingSeconds
          : totalSeconds;

      const startNow = Date.now();
      const endAt = startNow + baseRemaining * 1000;

      setNowMs(startNow);
      setTimers((prev) => ({
        ...prev,
        [routine.id]: {
          routineId: routine.id,
          dateKey,
          totalSeconds,
          remainingSeconds: baseRemaining,
          endAt,
          status: 'running',
        },
      }));

      await scheduleTimerCompletionNotification(
        routine.id,
        routine.title,
        formatDurationLabel(durationMin),
        endAt
      );

      onNotifyRef.current(
        existing?.status === 'paused' ? 'Timer resumed' : 'Timer started',
        `${routine.title} · ${formatDurationLabel(durationMin)} — notification set on finish.`,
        'success'
      );
    },
    [timers]
  );

  const pauseTimer = useCallback((routineId: string) => {
    const now = Date.now();
    setNowMs(now);
    setTimers((prev) => {
      const current = prev[routineId];
      if (!current || current.status !== 'running') return prev;
      const remaining = current.endAt
        ? Math.max(1, Math.ceil((current.endAt - now) / 1000))
        : current.remainingSeconds;
      return {
        ...prev,
        [routineId]: {
          ...current,
          remainingSeconds: remaining,
          endAt: undefined,
          status: 'paused',
        },
      };
    });
    cancelTimerCompletionNotification(routineId).catch(() => {});
  }, []);

  const resetTimer = useCallback((routineId: string) => {
    setTimers((prev) => {
      if (!prev[routineId]) return prev;
      const next = { ...prev };
      delete next[routineId];
      return next;
    });
    cancelTimerCompletionNotification(routineId).catch(() => {});
  }, []);

  const getTimerState = useCallback(
    (routineId: string) => {
      const t = timers[routineId];
      if (!t) return null;
      const remainingSeconds =
        t.status === 'running' && t.endAt
          ? Math.max(0, Math.ceil((t.endAt - nowMs) / 1000))
          : t.remainingSeconds;
      const elapsedPct =
        t.totalSeconds > 0
          ? Math.min(
              100,
              Math.max(
                0,
                Math.round(((t.totalSeconds - remainingSeconds) / t.totalSeconds) * 100)
              )
            )
          : 0;
      return {
        ...t,
        remainingSeconds,
        elapsedPct,
      };
    },
    [timers, nowMs]
  );

  const activeTimersSummary = useMemo(() => {
    return Object.values(timers).map((t) => {
      const routine = routines.find((r) => r.id === t.routineId);
      const remainingSeconds =
        t.status === 'running' && t.endAt
          ? Math.max(0, Math.ceil((t.endAt - nowMs) / 1000))
          : t.remainingSeconds;
      return {
        timer: t,
        title: routine?.title || 'Routine Task',
        remainingSeconds,
      };
    });
  }, [timers, routines, nowMs]);

  return {
    timers,
    activeTimersSummary,
    startTimer,
    pauseTimer,
    resetTimer,
    getTimerState,
  };
}

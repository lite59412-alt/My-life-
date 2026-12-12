import { Capacitor } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Coordinates, RoutineItem, ShiftType } from '../types/app';
import { MOTIVATIONAL_QUOTES, formatTime12h } from '../utils/dateAndMath';

export type PermissionState = 'granted' | 'denied' | 'prompt';

const QUOTE_INDEX_KEY = 'mylife_quote_rotation_idx';
const webFollowupTimers = new Map<string, number>();

function isNative(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function stableNumericId(input: string, offset = 0): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs((hash + offset) % 1000000000) + 100 + offset;
}

export function getPrimaryNotificationId(routineId: string): number {
  return stableNumericId(routineId, 1000);
}

export function getFollowupNotificationId(routineId: string): number {
  return stableNumericId(routineId, 500000);
}

export function getTimerNotificationId(routineId: string): number {
  return stableNumericId(routineId, 900000);
}

export function getNextMotivationalQuote(seedOffset = 0): string {
  try {
    const raw = localStorage.getItem(QUOTE_INDEX_KEY);
    const current = raw ? Number(raw) || 0 : 0;
    const idx = (current + seedOffset) % MOTIVATIONAL_QUOTES.length;
    localStorage.setItem(
      QUOTE_INDEX_KEY,
      String((current + 1) % MOTIVATIONAL_QUOTES.length)
    );
    return MOTIVATIONAL_QUOTES[idx];
  } catch {
    return MOTIVATIONAL_QUOTES[seedOffset % MOTIVATIONAL_QUOTES.length];
  }
}

export async function checkNotificationPermission(): Promise<PermissionState> {
  try {
    if (isNative()) {
      const result = await LocalNotifications.checkPermissions();
      if (result.display === 'granted') return 'granted';
      if (result.display === 'denied') return 'denied';
      return 'prompt';
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = window.Notification.permission;
      if (perm === 'granted') return 'granted';
      if (perm === 'denied') return 'denied';
      return 'prompt';
    }
    return 'prompt';
  } catch {
    return 'prompt';
  }
}

export async function requestNotificationPermission(): Promise<PermissionState> {
  try {
    if (isNative()) {
      const result = await LocalNotifications.requestPermissions();
      if (result.display === 'granted') return 'granted';
      if (result.display === 'denied') return 'denied';
      return 'prompt';
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      if (perm === 'granted') return 'granted';
      if (perm === 'denied') return 'denied';
      return 'prompt';
    }
    return 'granted';
  } catch {
    return 'granted';
  }
}

/**
 * Cancels the 15-minute motivational follow-up notification for a routine when marked completed.
 */
export async function cancelMotivationalFollowup(
  routineId: string
): Promise<boolean> {
  const timer = webFollowupTimers.get(routineId);
  if (timer) {
    window.clearTimeout(timer);
    webFollowupTimers.delete(routineId);
  }

  try {
    if (isNative()) {
      await LocalNotifications.cancel({
        notifications: [{ id: getFollowupNotificationId(routineId) }],
      });
      return true;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Schedules an exact native notification (allowWhileIdle: true) for when a task countdown timer finishes.
 */
export async function scheduleTimerCompletionNotification(
  routineId: string,
  title: string,
  durationLabel: string,
  endAtMs: number
): Promise<void> {
  try {
    if (isNative()) {
      const id = getTimerNotificationId(routineId);
      await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});
      await LocalNotifications.schedule({
        notifications: [
          {
            id,
            title: `Timer Complete: ${title}`,
            body: `${durationLabel} session finished! Great job — task marked done.`,
            schedule: {
              at: new Date(Math.max(Date.now() + 1000, endAtMs)),
              allowWhileIdle: true,
            },
          },
        ],
      });
    }
  } catch {
    // Safe fallback for web preview
  }
}

/**
 * Cancels a previously scheduled native timer completion notification.
 */
export async function cancelTimerCompletionNotification(
  routineId: string
): Promise<void> {
  try {
    if (isNative()) {
      await LocalNotifications.cancel({
        notifications: [{ id: getTimerNotificationId(routineId) }],
      });
    }
  } catch {
    // Safe fallback
  }
}

/**
 * Plays a crisp, pleasant 3-note chime using Web Audio API when a task timer completes.
 */
export function playTimerChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [587.33, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.18, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.38);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.4);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore autoplay restriction silently
  }
}

let alarmAudioCtx: AudioContext | null = null;
let alarmLoopTimer: number | null = null;

function playAlarmBurst(ctx: AudioContext): void {
  try {
    // Classic bright 4-beep alarm clock burst
    const pattern = [
      { offset: 0, freq: 880, dur: 0.14 },
      { offset: 0.18, freq: 1174.66, dur: 0.14 },
      { offset: 0.36, freq: 880, dur: 0.14 },
      { offset: 0.54, freq: 1174.66, dur: 0.24 },
    ];
    pattern.forEach(({ offset, freq, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const start = ctx.currentTime + offset;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.26, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    });
  } catch {
    // Safe fallback
  }
}

/**
 * Starts a continuous alarm-clock ringtone + vibration loop until stopAlarmRingtone() is called.
 */
export function startAlarmRingtone(): void {
  stopAlarmRingtone();
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      alarmAudioCtx = new AudioCtx();
      if (alarmAudioCtx.state === 'suspended') {
        alarmAudioCtx.resume().catch(() => {});
      }
      playAlarmBurst(alarmAudioCtx);
    }

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([450, 220, 450, 220]);
    }

    alarmLoopTimer = window.setInterval(() => {
      if (alarmAudioCtx) {
        if (alarmAudioCtx.state === 'suspended') {
          alarmAudioCtx.resume().catch(() => {});
        }
        playAlarmBurst(alarmAudioCtx);
      }
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([450, 220, 450, 220]);
      }
    }, 1450);
  } catch {
    // Safe fallback
  }
}

/**
 * Immediately stops the ringing alarm tone and vibration.
 */
export function stopAlarmRingtone(): void {
  if (alarmLoopTimer) {
    window.clearInterval(alarmLoopTimer);
    alarmLoopTimer = null;
  }
  if (alarmAudioCtx) {
    alarmAudioCtx.close().catch(() => {});
    alarmAudioCtx = null;
  }
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }
  } catch {
    // Safe fallback
  }
}

/**
 * Ensures a high-importance Android notification channel exists for Alarm routines in Capacitor APK.
 */
export async function ensureAlarmChannel(): Promise<void> {
  try {
    if (!isNative()) return;
    await LocalNotifications.createChannel({
      id: 'mylife_alarm_channel',
      name: 'MyLife Routine Alarms',
      description: 'High-priority ringing alarms for scheduled routines',
      importance: 5,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // Safe fallback on web or unsupported OS
  }
}

/**
 * Schedules exact local notifications (allowWhileIdle: true) for every timed task in activeShift/ALL,
 * PLUS a 15-minute follow-up motivational notification using rotating Hinglish/English quotes.
 */
export async function scheduleRoutineNotifications(
  routines: RoutineItem[],
  activeShift: ShiftType,
  completedTodayIds: string[] = []
): Promise<{
  timedCount: number;
  followupCount: number;
  mode: 'native' | 'web';
}> {
  const timedEligible = routines.filter(
    (r) =>
      Boolean(r.time && r.time.trim()) &&
      (r.shift === 'ALL' || r.shift === activeShift)
  );

  // Clear existing web fallback timers before rescheduling
  webFollowupTimers.forEach((t) => window.clearTimeout(t));
  webFollowupTimers.clear();

  let followupCount = 0;

  try {
    if (isNative()) {
      await ensureAlarmChannel();
      const pending = await LocalNotifications.getPending();
      if (pending.notifications.length > 0) {
        await LocalNotifications.cancel({
          notifications: pending.notifications.map((n) => ({ id: n.id })),
        });
      }

      const now = new Date();
      const toSchedule: Array<{
        id: number;
        title: string;
        body: string;
        channelId?: string;
        ongoing?: boolean;
        autoCancel?: boolean;
        schedule: { at: Date; allowWhileIdle: boolean };
      }> = [];

      timedEligible.forEach((routine, idx) => {
        const [hour, minute] = (routine.time || '08:00').split(':').map(Number);
        const taskAt = new Date();
        taskAt.setHours(hour || 8, minute || 0, 0, 0);
        if (taskAt.getTime() <= now.getTime()) {
          taskAt.setDate(taskAt.getDate() + 1);
        }

        const isAlarm = routine.alertType === 'alarm';

        // 1) Exact task-time notification or high-priority alarm
        toSchedule.push({
          id: getPrimaryNotificationId(routine.id),
          title: isAlarm
            ? `ALARM: ${routine.title}`
            : routine.category === 'Investment'
              ? `Investment: ${routine.title}`
              : routine.title,
          body: `${formatTime12h(routine.time)} · Shift ${activeShift} (${
            isAlarm ? 'Alarm Ring' : routine.category
          })`,
          ...(isAlarm
            ? {
                channelId: 'mylife_alarm_channel',
                ongoing: true,
                autoCancel: false,
              }
            : {}),
          schedule: {
            at: taskAt,
            allowWhileIdle: true,
          },
        });

        // 2) 15-minute follow-up motivational notification (only if not yet completed today)
        if (!completedTodayIds.includes(routine.id)) {
          const followupAt = new Date(taskAt.getTime() + 15 * 60 * 1000);
          const quote = getNextMotivationalQuote(idx);
          toSchedule.push({
            id: getFollowupNotificationId(routine.id),
            title: `Pending: ${routine.title}`,
            body: quote,
            schedule: {
              at: followupAt,
              allowWhileIdle: true,
            },
          });
          followupCount += 1;
        }
      });

      if (toSchedule.length > 0) {
        await LocalNotifications.schedule({ notifications: toSchedule });
      }

      return {
        timedCount: timedEligible.length,
        followupCount,
        mode: 'native',
      };
    }

    // Safe Web preview fallback: schedule lightweight in-tab timers for upcoming today tasks
    const nowMs = Date.now();
    timedEligible.forEach((routine, idx) => {
      if (completedTodayIds.includes(routine.id)) return;
      followupCount += 1;
      const [hour, minute] = (routine.time || '').split(':').map(Number);
      if (Number.isNaN(hour) || Number.isNaN(minute)) return;
      const followupDate = new Date();
      followupDate.setHours(hour, minute + 15, 0, 0);
      const delay = followupDate.getTime() - nowMs;
      if (delay > 0 && delay < 12 * 60 * 60 * 1000) {
        const quote = getNextMotivationalQuote(idx);
        const timerId = window.setTimeout(() => {
          triggerLocalAlert(`Pending: ${routine.title}`, quote).catch(() => {});
        }, delay);
        webFollowupTimers.set(routine.id, timerId);
      }
    });

    return {
      timedCount: timedEligible.length,
      followupCount,
      mode: 'web',
    };
  } catch {
    return {
      timedCount: timedEligible.length,
      followupCount: timedEligible.filter((r) => !completedTodayIds.includes(r.id))
        .length,
      mode: 'web',
    };
  }
}

export async function triggerLocalAlert(title: string, body: string): Promise<void> {
  try {
    if (isNative()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Math.random() * 900000) + 100000,
            title,
            body,
            schedule: {
              at: new Date(Date.now() + 500),
              allowWhileIdle: true,
            },
          },
        ],
      });
      return;
    }

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      window.Notification.permission === 'granted'
    ) {
      new window.Notification(title, { body });
    }
  } catch {
    // Safe fallback
  }
}

export async function getCurrentCoordinates(): Promise<Coordinates> {
  try {
    if (isNative()) {
      await Geolocation.requestPermissions();
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 12000,
      });
      return {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: pos.coords.accuracy,
      };
    }
  } catch {
    // Fall through to browser navigator.geolocation
  }

  return new Promise<Coordinates>((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('GPS is not supported in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        reject(new Error(err.message || 'Unable to access GPS location.'));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 }
    );
  });
}

export async function startLocationWatcher(
  onPosition: (coords: Coordinates) => void,
  onError: (message: string) => void
): Promise<() => void> {
  try {
    if (isNative()) {
      await Geolocation.requestPermissions();
      const watchId = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 15000 },
        (pos, err) => {
          if (err) {
            onError(err.message || 'Location watcher error.');
            return;
          }
          if (pos) {
            onPosition({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            });
          }
        }
      );
      return () => {
        try {
          Geolocation.clearWatch({ id: watchId });
        } catch {
          // Safe cleanup
        }
      };
    }
  } catch {
    // Fall back to browser geolocation watcher
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError('Geolocation is unavailable in this browser.');
    return () => {};
  }

  try {
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        onPosition({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        });
      },
      (err) => {
        onError(err.message || 'Location permission denied or unavailable.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 }
    );

    return () => {
      try {
        navigator.geolocation.clearWatch(watchId);
      } catch {
        // Safe cleanup
      }
    };
  } catch {
    onError('Could not start GPS watcher.');
    return () => {};
  }
}

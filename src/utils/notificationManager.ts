import { Capacitor } from '@capacitor/core';
import {
  ActionPerformed,
  LocalNotifications,
  LocalNotificationSchema,
} from '@capacitor/local-notifications';
import { RoutineItem, ShiftType } from '../types/app';
import { formatTime12h, getTodayKey } from './dateAndMath';
import { getNextMotivation } from './motivationEngine';

export type AlarmPermissionState = 'granted' | 'denied' | 'prompt';

export const CHANNEL_ROUTINE_ALARM = 'routine-alarm';
export const CHANNEL_ROUTINE_MOTIVATION = 'routine-motivation';

export const ACTION_TYPE_ROUTINE = 'ROUTINE_ALARM_ACTIONS';
export const ACTION_MARK_DONE = 'MARK_DONE';
export const ACTION_SNOOZE_10 = 'SNOOZE_10';

const TEST_ALARM_NOTIFICATION_ID = 999901;

const webMainTimers = new Map<string, number>();
const webFollowup15Timers = new Map<string, number>();
const webEscalation45Timers = new Map<string, number>();
let webTestAlarmTimer: number | null = null;
let engineInitialized = false;

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Deterministic 32-bit positive integer ID per routine + slot so notifications
 * can be cleanly updated or cancelled without duplicates.
 */
function deterministicId(routineId: string, baseOffset: number): number {
  let hash = 2166136261;
  for (let i = 0; i < routineId.length; i++) {
    hash ^= routineId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const positive = Math.abs(hash) % 200000;
  return baseOffset + positive + 1;
}

export function getMainAlarmId(routineId: string): number {
  return deterministicId(routineId, 100000);
}

export function getMotivationFollowupId(routineId: string): number {
  return deterministicId(routineId, 350000);
}

export function getMotivationEscalationId(routineId: string): number {
  return deterministicId(routineId, 600000);
}

export function getSnoozeAlarmId(routineId: string): number {
  return deterministicId(routineId, 820000);
}

function normalizePermission(raw?: string): AlarmPermissionState {
  if (raw === 'granted') return 'granted';
  if (raw === 'denied') return 'denied';
  return 'prompt';
}

function computeNextDateForHHMM(hhmm: string): Date | null {
  const parts = hhmm.trim().split(':');
  if (parts.length < 2) return null;
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;

  const target = new Date();
  target.setHours(hour, minute, 0, 0);
  if (target.getTime() <= Date.now()) {
    target.setDate(target.getDate() + 1);
  }
  return target;
}

function fireWebBrowserNotification(title: string, body: string): void {
  try {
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

export interface NotificationActionHandlers {
  onMarkDone: (routineId: string, dateKey: string, title?: string) => void;
  onSnooze10: (routineId: string, title: string, shift: ShiftType) => void;
}

/**
 * 1. Startup setup:
 * - Creates Android Max-Importance channels (`routine-alarm` importance 5 & `routine-motivation` importance 5)
 * - Registers notification action buttons (`Mark Done` and `Snooze 10 Min`)
 * - Subscribes to `localNotificationActionPerformed`
 */
export async function initNotificationEngine(
  handlers: NotificationActionHandlers
): Promise<() => void> {
  if (!isNativePlatform()) {
    return () => {};
  }

  let listenerHandle: { remove: () => Promise<void> } | null = null;

  try {
    if (!engineInitialized) {
      await LocalNotifications.createChannel({
        id: CHANNEL_ROUTINE_ALARM,
        name: 'Routine Alarms',
        description: 'Exact-time high-priority routine alarms',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
        lights: true,
        lightColor: '#2563EB',
      });

      await LocalNotifications.createChannel({
        id: CHANNEL_ROUTINE_MOTIVATION,
        name: 'Extraordinary Motivation Alerts',
        description:
          'High-priority 15-min & 45-min motivational push alerts for missed routines',
        importance: 5,
        visibility: 1,
        sound: 'default',
        vibration: true,
        lights: true,
        lightColor: '#F59E0B',
      });

      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ACTION_TYPE_ROUTINE,
            actions: [
              {
                id: ACTION_MARK_DONE,
                title: 'Mark Done',
                foreground: false,
              },
              {
                id: ACTION_SNOOZE_10,
                title: 'Snooze 10 Min',
                foreground: false,
              },
            ],
          },
        ],
      });

      engineInitialized = true;
    }

    listenerHandle = await LocalNotifications.addListener(
      'localNotificationActionPerformed',
      async (event: ActionPerformed) => {
        try {
          const extra = (event.notification.extra || {}) as {
            routineId?: string;
            dateKey?: string;
            title?: string;
            shift?: ShiftType;
          };
          const routineId = extra.routineId;
          const title = extra.title || event.notification.title || 'Routine Task';
          const dateKey = extra.dateKey || getTodayKey();
          const shift: ShiftType = extra.shift || 'A';

          if (event.actionId === ACTION_MARK_DONE && routineId) {
            await cancelRoutineFollowup(routineId);
            handlers.onMarkDone(routineId, dateKey, title);
          } else if (event.actionId === ACTION_SNOOZE_10 && routineId) {
            await snoozeRoutineNotification(routineId, title, shift, 10);
            handlers.onSnooze10(routineId, title, shift);
          }
        } catch {
          // Never crash on malformed payload
        }
      }
    );
  } catch {
    // Safe fallback if native plugin unavailable
  }

  return () => {
    try {
      listenerHandle?.remove().catch(() => {});
    } catch {
      // Safe cleanup
    }
  };
}

export interface AlarmPermissionStatus {
  notifications: AlarmPermissionState;
  exactAlarm: AlarmPermissionState;
  isNative: boolean;
}

export async function getAlarmPermissionStatus(): Promise<AlarmPermissionStatus> {
  const native = isNativePlatform();
  try {
    if (native) {
      const [notifRes, exactRes] = await Promise.all([
        LocalNotifications.checkPermissions(),
        LocalNotifications.checkExactNotificationSetting().catch(() => ({
          exact_alarm: 'prompt' as const,
        })),
      ]);
      return {
        notifications: normalizePermission(notifRes.display),
        exactAlarm: normalizePermission(exactRes.exact_alarm),
        isNative: true,
      };
    }

    const webPerm: AlarmPermissionState =
      typeof window !== 'undefined' && 'Notification' in window
        ? normalizePermission(window.Notification.permission)
        : 'prompt';

    return {
      notifications: webPerm,
      exactAlarm: webPerm === 'granted' ? 'granted' : 'prompt',
      isNative: false,
    };
  } catch {
    return {
      notifications: 'prompt',
      exactAlarm: 'prompt',
      isNative: native,
    };
  }
}

export async function grantNotificationPermission(): Promise<AlarmPermissionState> {
  try {
    if (isNativePlatform()) {
      const res = await LocalNotifications.requestPermissions();
      return normalizePermission(res.display);
    }
    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      return normalizePermission(perm);
    }
    return 'granted';
  } catch {
    return 'prompt';
  }
}

export async function requestExactAlarmPermission(): Promise<AlarmPermissionState> {
  try {
    if (isNativePlatform()) {
      const current = await LocalNotifications.checkExactNotificationSetting();
      if (current.exact_alarm === 'granted') {
        return 'granted';
      }
      const updated = await LocalNotifications.changeExactNotificationSetting();
      return normalizePermission(updated.exact_alarm);
    }
    return await grantNotificationPermission();
  } catch {
    return 'prompt';
  }
}

/**
 * Immediately cancels ALL pending motivational follow-up notifications
 * (both the 15-min follow-up AND 45-min second escalation alert) for a task.
 */
export async function cancelRoutineFollowup(routineId: string): Promise<void> {
  const timer15 = webFollowup15Timers.get(routineId);
  if (timer15) {
    window.clearTimeout(timer15);
    webFollowup15Timers.delete(routineId);
  }

  const timer45 = webEscalation45Timers.get(routineId);
  if (timer45) {
    window.clearTimeout(timer45);
    webEscalation45Timers.delete(routineId);
  }

  try {
    if (isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: [
          { id: getMotivationFollowupId(routineId) },
          { id: getMotivationEscalationId(routineId) },
        ],
      });
    }
  } catch {
    // Safe fallback
  }
}

/**
 * Cancels the main alarm, 15-min follow-up, 45-min escalation, and snooze alerts for a task.
 */
export async function cancelRoutineAllNotifications(
  routineId: string
): Promise<void> {
  await cancelRoutineFollowup(routineId);
  const mainTimer = webMainTimers.get(routineId);
  if (mainTimer) {
    window.clearTimeout(mainTimer);
    webMainTimers.delete(routineId);
  }

  try {
    if (isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: [
          { id: getMainAlarmId(routineId) },
          { id: getMotivationFollowupId(routineId) },
          { id: getMotivationEscalationId(routineId) },
          { id: getSnoozeAlarmId(routineId) },
        ],
      });
    }
  } catch {
    // Safe fallback
  }
}

/**
 * Reschedules a routine alarm 10 minutes later on the high-priority `routine-alarm` channel.
 */
export async function snoozeRoutineNotification(
  routineId: string,
  title: string,
  shift: ShiftType,
  minutes = 10
): Promise<void> {
  const snoozeAt = new Date(Date.now() + minutes * 60 * 1000);

  try {
    if (isNativePlatform()) {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: getSnoozeAlarmId(routineId),
            title: `Snoozed Alarm: ${title}`,
            body: `Time's up! Complete "${title}" now (Shift ${shift}).`,
            channelId: CHANNEL_ROUTINE_ALARM,
            actionTypeId: ACTION_TYPE_ROUTINE,
            foreground: true,
            isExactNotification: true,
            schedule: {
              at: snoozeAt,
              allowWhileIdle: true,
            },
            extra: {
              routineId,
              title,
              shift,
              dateKey: getTodayKey(),
              kind: 'snooze',
            },
          },
        ],
      });
      return;
    }

    window.setTimeout(() => {
      fireWebBrowserNotification(
        `Snoozed Alarm: ${title}`,
        `${minutes} minutes up! Complete "${title}" now.`
      );
    }, minutes * 60 * 1000);
  } catch {
    // Safe fallback
  }
}

function buildNotificationsForRoutine(
  routine: RoutineItem,
  activeShift: ShiftType,
  isCompletedToday: boolean
): LocalNotificationSchema[] {
  if (!routine.time || !routine.time.trim()) return [];
  if (routine.shift !== 'ALL' && routine.shift !== activeShift) return [];

  const mainAt = computeNextDateForHHMM(routine.time);
  if (!mainAt) return [];

  const todayKey = getTodayKey();
  const isFullAlarm = routine.alertType === 'alarm';

  // (a) Main Exact-Time Alert on `routine-alarm`
  const notifications: LocalNotificationSchema[] = [
    {
      id: getMainAlarmId(routine.id),
      title: isFullAlarm
        ? `ALARM: ${routine.title}`
        : routine.category === 'Investment'
          ? `Investment: ${routine.title}`
          : routine.title,
      body: `${formatTime12h(routine.time)} · Shift ${activeShift} (${
        isFullAlarm ? 'Routine Alarm' : routine.category
      })`,
      channelId: CHANNEL_ROUTINE_ALARM,
      actionTypeId: ACTION_TYPE_ROUTINE,
      foreground: true,
      isExactNotification: true,
      ongoing: isFullAlarm,
      autoCancel: !isFullAlarm,
      schedule: {
        at: mainAt,
        allowWhileIdle: true,
      },
      extra: {
        routineId: routine.id,
        title: routine.title,
        shift: activeShift,
        dateKey: todayKey,
        category: routine.category,
        kind: 'main',
      },
    },
  ];

  if (!isCompletedToday) {
    // (b) Follow-up Missed-Task Motivational Alert (+15 minutes) — fresh unique quote from Zero-Repeat Shuffle Queue
    const followup15At = new Date(mainAt.getTime() + 15 * 60 * 1000);
    const firstMotivation = getNextMotivation(routine.title);
    notifications.push({
      id: getMotivationFollowupId(routine.id),
      title: `Missed 15m · ${routine.title}`,
      body: firstMotivation.body,
      channelId: CHANNEL_ROUTINE_MOTIVATION,
      actionTypeId: ACTION_TYPE_ROUTINE,
      foreground: true,
      isExactNotification: true,
      schedule: {
        at: followup15At,
        allowWhileIdle: true,
      },
      extra: {
        routineId: routine.id,
        title: routine.title,
        shift: activeShift,
        dateKey: todayKey,
        category: routine.category,
        kind: 'motivation-15',
      },
    });

    // (c) Second Escalation Motivational Alert (+45 minutes) — another guaranteed different quote
    const escalation45At = new Date(mainAt.getTime() + 45 * 60 * 1000);
    const secondMotivation = getNextMotivation(routine.title);
    notifications.push({
      id: getMotivationEscalationId(routine.id),
      title: `Final Push (+45m) · ${routine.title}`,
      body: secondMotivation.body,
      channelId: CHANNEL_ROUTINE_MOTIVATION,
      actionTypeId: ACTION_TYPE_ROUTINE,
      foreground: true,
      isExactNotification: true,
      schedule: {
        at: escalation45At,
        allowWhileIdle: true,
      },
      extra: {
        routineId: routine.id,
        title: routine.title,
        shift: activeShift,
        dateKey: todayKey,
        category: routine.category,
        kind: 'motivation-45',
      },
    });
  }

  return notifications;
}

function scheduleWebFallbackTimers(items: LocalNotificationSchema[]): void {
  const nowMs = Date.now();
  items.forEach((item) => {
    const at = item.schedule?.at;
    const extra = item.extra as
      | { routineId?: string; kind?: string }
      | undefined;
    const routineId = extra?.routineId;
    const kind = extra?.kind;
    if (!at || !routineId) return;

    const delay = at.getTime() - nowMs;
    if (delay > 0 && delay < 12 * 60 * 60 * 1000) {
      const timerId = window.setTimeout(() => {
        fireWebBrowserNotification(item.title, item.body);
      }, delay);

      if (kind === 'motivation-15') {
        webFollowup15Timers.set(routineId, timerId);
      } else if (kind === 'motivation-45') {
        webEscalation45Timers.set(routineId, timerId);
      } else {
        webMainTimers.set(routineId, timerId);
      }
    }
  });
}

/**
 * Immediately schedules (or updates) a single timed routine's exact main alarm,
 * 15-minute motivation follow-up, and 45-minute escalation motivation alert.
 */
export async function scheduleSingleRoutineNotifications(
  routine: RoutineItem,
  activeShift: ShiftType,
  isCompletedToday = false
): Promise<{ scheduledMain: boolean; scheduledFollowups: number }> {
  await cancelRoutineAllNotifications(routine.id);

  const items = buildNotificationsForRoutine(
    routine,
    activeShift,
    isCompletedToday
  );
  if (items.length === 0) {
    return { scheduledMain: false, scheduledFollowups: 0 };
  }

  try {
    if (isNativePlatform()) {
      await LocalNotifications.schedule({ notifications: items });
      return {
        scheduledMain: true,
        scheduledFollowups: Math.max(0, items.length - 1),
      };
    }

    scheduleWebFallbackTimers(items);
    return {
      scheduledMain: true,
      scheduledFollowups: Math.max(0, items.length - 1),
    };
  } catch {
    return {
      scheduledMain: true,
      scheduledFollowups: Math.max(0, items.length - 1),
    };
  }
}

/**
 * Bulk-syncs all timed routines for the active shift onto `routine-alarm` and
 * `routine-motivation` channels with `allowWhileIdle: true` (Main + 15m + 45m).
 */
export async function syncAllRoutineNotifications(
  routines: RoutineItem[],
  activeShift: ShiftType,
  completedTodayIds: string[] = []
): Promise<{
  timedCount: number;
  followupCount: number;
  mode: 'native' | 'web';
}> {
  webMainTimers.forEach((t) => window.clearTimeout(t));
  webMainTimers.clear();
  webFollowup15Timers.forEach((t) => window.clearTimeout(t));
  webFollowup15Timers.clear();
  webEscalation45Timers.forEach((t) => window.clearTimeout(t));
  webEscalation45Timers.clear();

  const allItems: LocalNotificationSchema[] = [];
  let timedCount = 0;
  let followupCount = 0;

  routines.forEach((routine) => {
    const built = buildNotificationsForRoutine(
      routine,
      activeShift,
      completedTodayIds.includes(routine.id)
    );
    if (built.length > 0) {
      timedCount += 1;
      followupCount += Math.max(0, built.length - 1);
      allItems.push(...built);
    }
  });

  try {
    if (isNativePlatform()) {
      const pending = await LocalNotifications.getPending();
      const routinePending = pending.notifications.filter(
        (n) => n.id !== TEST_ALARM_NOTIFICATION_ID
      );
      if (routinePending.length > 0) {
        await LocalNotifications.cancel({
          notifications: routinePending.map((n) => ({ id: n.id })),
        });
      }
      if (allItems.length > 0) {
        await LocalNotifications.schedule({ notifications: allItems });
      }
      return { timedCount, followupCount, mode: 'native' };
    }

    scheduleWebFallbackTimers(allItems);
    return { timedCount, followupCount, mode: 'web' };
  } catch {
    return { timedCount, followupCount, mode: 'web' };
  }
}

/**
 * Schedules a real local alarm notification exactly 10 seconds from now on the
 * `routine-alarm` channel with a fresh quote from the Zero-Repeat Motivation Engine
 * so the user can close the app and verify it rings.
 */
export async function scheduleTestAlarm10Sec(
  onWebDelivered?: () => void
): Promise<{ mode: 'native' | 'web'; fireAt: Date; quote: string }> {
  const fireAt = new Date(Date.now() + 10 * 1000);
  const sample = getNextMotivation('Test Routine Alarm');

  if (webTestAlarmTimer) {
    window.clearTimeout(webTestAlarmTimer);
    webTestAlarmTimer = null;
  }

  try {
    if (isNativePlatform()) {
      await LocalNotifications.cancel({
        notifications: [{ id: TEST_ALARM_NOTIFICATION_ID }],
      }).catch(() => {});

      await LocalNotifications.schedule({
        notifications: [
          {
            id: TEST_ALARM_NOTIFICATION_ID,
            title: 'MyLife Test Alarm (10s)',
            body: sample.quote,
            channelId: CHANNEL_ROUTINE_ALARM,
            actionTypeId: ACTION_TYPE_ROUTINE,
            foreground: true,
            isExactNotification: true,
            schedule: {
              at: fireAt,
              allowWhileIdle: true,
            },
            extra: {
              routineId: 'test-alarm',
              title: 'MyLife Test Alarm',
              shift: 'A',
              dateKey: getTodayKey(),
              kind: 'test',
            },
          },
        ],
      });
      return { mode: 'native', fireAt, quote: sample.quote };
    }

    webTestAlarmTimer = window.setTimeout(() => {
      fireWebBrowserNotification('MyLife Test Alarm (10s)', sample.quote);
      onWebDelivered?.();
    }, 10 * 1000);

    return { mode: 'web', fireAt, quote: sample.quote };
  } catch {
    return { mode: 'web', fireAt, quote: sample.quote };
  }
}

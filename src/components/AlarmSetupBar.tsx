import React, { memo, useCallback, useEffect, useState } from 'react';
import {
  AlarmClock,
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Play,
  ShieldCheck,
} from 'lucide-react';
import {
  AlarmPermissionStatus,
  getAlarmPermissionStatus,
  grantNotificationPermission,
  requestExactAlarmPermission,
  scheduleTestAlarm10Sec,
} from '../utils/notificationManager';

interface AlarmSetupBarProps {
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
  onSyncAll?: () => Promise<void> | void;
  onWebTestRing?: (title: string) => void;
}

export const AlarmSetupBar = memo(function AlarmSetupBar({
  onNotify,
  onSyncAll,
  onWebTestRing,
}: AlarmSetupBarProps) {
  const [status, setStatus] = useState<AlarmPermissionStatus>({
    notifications: 'prompt',
    exactAlarm: 'prompt',
    isNative: false,
  });
  const [expanded, setExpanded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testCountdown, setTestCountdown] = useState<number>(0);

  const refreshStatus = useCallback(async () => {
    const next = await getAlarmPermissionStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    refreshStatus();
    const onFocus = () => {
      refreshStatus();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshStatus]);

  useEffect(() => {
    if (testCountdown <= 0) return;
    const id = window.setInterval(() => {
      setTestCountdown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [testCountdown]);

  const handleGrantNotifications = async () => {
    setBusy(true);
    try {
      const perm = await grantNotificationPermission();
      await refreshStatus();
      if (perm === 'granted') {
        await onSyncAll?.();
        onNotify(
          'Notification Permission Granted',
          'Exact alarms + 15m & 45m extraordinary motivation alerts are now active.',
          'success'
        );
      } else {
        onNotify(
          'Notification Permission Required',
          'Please allow notifications in Android or browser settings.',
          'warning'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEnableExactAlarms = async () => {
    setBusy(true);
    try {
      const perm = await requestExactAlarmPermission();
      await refreshStatus();
      if (perm === 'granted') {
        await onSyncAll?.();
        onNotify(
          'Exact Alarms Enabled',
          'Alarms will fire on exact time even in Android Doze mode.',
          'success'
        );
      } else {
        onNotify(
          'Enable Exact Alarms in Settings',
          'Turn on "Alarms & reminders" for MyLife Manager in Android Settings.',
          'warning'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleTestAlarm10s = async () => {
    setBusy(true);
    try {
      const perm = await grantNotificationPermission();
      await refreshStatus();
      if (perm === 'denied') {
        onNotify(
          'Notifications Blocked',
          'Allow notifications first to test the 10-second alarm.',
          'warning'
        );
        return;
      }

      const res = await scheduleTestAlarm10Sec(() => {
        onWebTestRing?.('MyLife Test Alarm (10s)');
      });

      setTestCountdown(10);
      onNotify(
        'Test Alarm Scheduled (10s)',
        res.mode === 'native'
          ? 'Close or lock your phone now — alarm will ring in 10 seconds!'
          : `Test alarm will fire in 10s · "${res.quote}"`,
        'success'
      );
    } finally {
      setBusy(false);
    }
  };

  const allReady =
    status.notifications === 'granted' && status.exactAlarm === 'granted';

  return (
    <section className="glass-panel rounded-2xl px-3.5 py-2.5">
      {/* Compact Header Strip */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-h-[40px] min-w-0 flex-1 items-center gap-2.5 text-left"
        >
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              allReady
                ? 'bg-emerald-400/20 text-emerald-300 ring-1 ring-emerald-300/40'
                : 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40'
            }`}
          >
            {allReady ? (
              <ShieldCheck className="h-4.5 w-4.5" />
            ) : (
              <AlarmClock className="h-4.5 w-4.5" />
            )}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-1.5 text-xs">
              <span className="font-bold text-white">Alarm Setup</span>
              <span aria-hidden="true" className="text-sky-300/50">
                ·
              </span>
              <span
                className={`font-semibold ${
                  allReady ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {allReady ? 'Closed-App Ready' : 'Action Needed'}
              </span>
            </div>
            <p className="truncate text-[11px] text-sky-200/80">
              Notifications: {status.notifications} · Exact Alarm:{' '}
              {status.exactAlarm}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={handleTestAlarm10s}
            className="glow-pill-active flex min-h-[36px] items-center gap-1.5 rounded-full px-3 text-xs font-bold whitespace-nowrap transition-transform active:scale-95 disabled:opacity-60"
          >
            <Play className="h-3 w-3 fill-white" />
            <span>
              {testCountdown > 0 ? `Rings in ${testCountdown}s` : 'Test (10s)'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-label={
              expanded ? 'Hide alarm setup controls' : 'Show alarm setup controls'
            }
            className="flex h-9 w-9 items-center justify-center rounded-xl text-sky-200 hover:bg-white/10 hover:text-white"
          >
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible 3-Button Setup Controls */}
      {(expanded || !allReady) && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-sky-400/20 pt-2.5 sm:grid-cols-3">
          <button
            type="button"
            disabled={busy}
            onClick={handleGrantNotifications}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-transform active:scale-95 disabled:opacity-60 ${
              status.notifications === 'granted'
                ? 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                : 'glow-pill-active'
            }`}
          >
            {status.notifications === 'granted' ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <Bell className="h-3.5 w-3.5" />
            )}
            <span>
              {status.notifications === 'granted'
                ? 'Permission Granted'
                : 'Grant Permission'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleEnableExactAlarms}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold whitespace-nowrap transition-transform active:scale-95 disabled:opacity-60 ${
              status.exactAlarm === 'granted'
                ? 'border border-emerald-400/45 bg-emerald-500/20 text-emerald-200'
                : 'border border-amber-400/45 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
            }`}
          >
            <AlarmClock className="h-3.5 w-3.5" />
            <span>
              {status.exactAlarm === 'granted'
                ? 'Exact Alarms On'
                : 'Enable Exact Alarms'}
            </span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleTestAlarm10s}
            className="glow-pill-idle flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-cyan-200 whitespace-nowrap transition-transform active:scale-95 disabled:opacity-60"
          >
            <Play className="h-3.5 w-3.5 fill-cyan-300 text-cyan-300" />
            <span>
              {testCountdown > 0
                ? `Test Alarm (${testCountdown}s)...`
                : 'Test Alarm (10 sec)'}
            </span>
          </button>
        </div>
      )}
    </section>
  );
});

import React, { useEffect, useState } from 'react';
import { AlarmClock, BellOff, Check, Clock, Volume2 } from 'lucide-react';
import { RingingAlarm } from '../hooks/useRoutineAlarms';
import { formatTime12h } from '../utils/dateAndMath';

interface AlarmRingModalProps {
  alarm: RingingAlarm | null;
  onStopAndComplete: () => void;
  onSnooze: (minutes?: number) => void;
  onDismiss: () => void;
}

export function AlarmRingModal({
  alarm,
  onStopAndComplete,
  onSnooze,
  onDismiss,
}: AlarmRingModalProps) {
  const [clockText, setClockText] = useState('');

  useEffect(() => {
    if (!alarm) return;
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    };
    updateClock();
    const id = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(id);
  }, [alarm]);

  if (!alarm) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={`Alarm ringing for ${alarm.routine.title}`}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#02081B]/86 p-5"
    >
      <div className="glass-panel-cyan animate-sheet-enter relative w-full max-w-md overflow-hidden rounded-[28px] p-6 text-center text-white shadow-2xl">
        {/* Pulsing alarm emblem */}
        <div className="relative mx-auto mt-2 flex h-28 w-28 items-center justify-center">
          <span
            aria-hidden="true"
            className="animate-radar-active absolute h-24 w-24 rounded-full border-2 border-cyan-300/75"
          />
          <span
            aria-hidden="true"
            className="absolute h-20 w-20 rounded-full border border-amber-300/70"
          />
          <div className="relative z-10 flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-amber-400 to-amber-500 text-white shadow-[0_0_24px_rgba(251,191,36,0.65)]">
            <AlarmClock className="h-10 w-10 animate-bounce" />
          </div>
        </div>

        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-amber-200">
          <Volume2 className="h-3.5 w-3.5" />
          <span>
            {alarm.isTest
              ? 'Alarm Sound Preview'
              : alarm.isSnooze
                ? 'Snoozed Alarm Ringing'
                : 'Routine Alarm Ringing'}
          </span>
        </div>

        <p className="mt-2 font-mono text-3xl font-extrabold tracking-tight text-white tabular-nums">
          {clockText || formatTime12h(alarm.routine.time)}
        </p>

        <h2 className="mt-1.5 text-xl font-extrabold text-cyan-200">
          {alarm.routine.title}
        </h2>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-medium text-sky-100/85">
          <Clock className="h-3.5 w-3.5 text-cyan-300" />
          <span>
            Scheduled: {formatTime12h(alarm.routine.time)} ·{' '}
            {alarm.routine.category}
          </span>
        </p>

        <div className="mt-6 space-y-2.5">
          {!alarm.isTest && (
            <button
              type="button"
              onClick={onStopAndComplete}
              className="glow-btn-primary flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-extrabold transition-transform duration-150 active:scale-[0.98]"
            >
              <Check className="h-5 w-5 stroke-[3]" />
              <span>Stop Alarm &amp; Mark Done</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            {!alarm.isTest ? (
              <button
                type="button"
                onClick={() => onSnooze(10)}
                className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl border border-amber-300/50 bg-amber-400/20 text-xs font-bold text-amber-100 transition-transform hover:bg-amber-400/30 active:scale-95"
              >
                <AlarmClock className="h-4 w-4" />
                <span>Snooze 10 Min</span>
              </button>
            ) : (
              <div className="col-span-2">
                <button
                  type="button"
                  onClick={onDismiss}
                  className="glow-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
                >
                  <BellOff className="h-4 w-4" />
                  <span>Stop Alarm Preview</span>
                </button>
              </div>
            )}

            {!alarm.isTest && (
              <button
                type="button"
                onClick={onDismiss}
                className="glow-pill-idle flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl text-xs font-bold text-sky-100 transition-transform active:scale-95"
              >
                <BellOff className="h-4 w-4" />
                <span>Dismiss</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MissedReasonsByDate,
  MoneyRecord,
  NoteItem,
  PaymentEntry,
  RoutineItem,
  ShiftType,
} from '../types/app';
import { addDays, getTodayKey } from '../utils/dateAndMath';

const STORAGE_KEY = 'mylife_manager_state_v2';

interface PersistedState {
  routines: RoutineItem[];
  shiftByDate: Record<string, ShiftType>;
  completionsByDate: Record<string, string[]>;
  missedReasonsByDate: MissedReasonsByDate;
  dailySmallTaskDoneByDate: Record<string, boolean>;
  notes: NoteItem[];
  moneyRecords: MoneyRecord[];
}

function createInitialState(): PersistedState {
  const today = getTodayKey();
  const routines: RoutineItem[] = [
    {
      id: 'rt-1',
      title: 'Morning Exercise',
      category: 'Daily Routine',
      time: '08:00',
      alertType: 'alarm',
      durationMinutes: 60,
      shift: 'ALL',
      createdAt: Date.now() - 86400000 * 14,
    },
    {
      id: 'rt-2',
      title: 'SIP Investment Check',
      category: 'Investment',
      time: '21:00',
      durationMinutes: 15,
      shift: 'ALL',
      createdAt: Date.now() - 86400000 * 14,
    },
    {
      id: 'rt-3',
      title: 'Evening Walk (30 mins)',
      category: 'Daily Routine',
      time: '18:00',
      durationMinutes: 30,
      shift: 'A',
      createdAt: Date.now() - 86400000 * 12,
    },
    {
      id: 'rt-4',
      title: 'Read Book (Anytime)',
      category: 'Daily Routine',
      time: '',
      durationMinutes: 25,
      shift: 'ALL',
      createdAt: Date.now() - 86400000 * 12,
    },
    {
      id: 'rt-5',
      title: 'Daily Expense & Savings Log',
      category: 'Investment',
      time: '21:30',
      shift: 'ALL',
      createdAt: Date.now() - 86400000 * 10,
    },
    {
      id: 'rt-6',
      title: 'Morning Gym Session',
      category: 'Daily Routine',
      time: '08:30',
      durationMinutes: 60,
      shift: 'B',
      createdAt: Date.now() - 86400000 * 10,
    },
    {
      id: 'rt-7',
      title: 'Post-Night-Shift Recovery Sleep',
      category: 'Daily Routine',
      time: '07:15',
      shift: 'C',
      createdAt: Date.now() - 86400000 * 8,
    },
  ];

  const shiftByDate: Record<string, ShiftType> = {
    [addDays(today, -6)]: 'A',
    [addDays(today, -5)]: 'A',
    [addDays(today, -4)]: 'B',
    [addDays(today, -3)]: 'B',
    [addDays(today, -2)]: 'C',
    [addDays(today, -1)]: 'A',
    [today]: 'A',
    [addDays(today, 1)]: 'A',
    [addDays(today, 2)]: 'B',
  };

  const completionsByDate: Record<string, string[]> = {
    [addDays(today, -6)]: ['rt-1', 'rt-2', 'rt-3', 'rt-4', 'rt-5'],
    [addDays(today, -5)]: ['rt-1', 'rt-2', 'rt-4', 'rt-5'],
    [addDays(today, -4)]: ['rt-1', 'rt-6', 'rt-2', 'rt-4'],
    [addDays(today, -3)]: ['rt-1', 'rt-6', 'rt-2', 'rt-5'],
    [addDays(today, -2)]: ['rt-1', 'rt-7', 'rt-2', 'rt-4', 'rt-5'],
    [addDays(today, -1)]: ['rt-1', 'rt-2', 'rt-4', 'rt-5'],
    [today]: ['rt-1', 'rt-2', 'rt-4'],
  };

  const missedReasonsByDate: MissedReasonsByDate = {
    [addDays(today, -5)]: {
      'rt-3': 'Heavy rain after shift ended',
    },
    [addDays(today, -3)]: {
      'rt-4': 'Stayed late for handover',
    },
  };

  const notes: NoteItem[] = [
    {
      id: 'nt-1',
      title: 'Shopping List',
      description: 'Milk, Bread, Fruits, Spinach, and 250g paneer.',
      updatedAt: Date.now() - 3600000 * 3,
      important: true,
      locationReminder: {
        enabled: true,
        label: 'Sabji Market',
        lat: 28.6315,
        lng: 77.2167,
        radiusMeters: 200,
      },
    },
    {
      id: 'nt-2',
      title: 'Investment Plan',
      description: 'Check SIP this month and step up Nifty 50 Index by 10%.',
      updatedAt: Date.now() - 86400000 * 1,
      important: false,
    },
    {
      id: 'nt-3',
      title: 'Office Work',
      description: 'Submit weekly handover report and roster updates.',
      updatedAt: Date.now() - 86400000 * 3,
      important: false,
    },
  ];

  const moneyRecords: MoneyRecord[] = [
    {
      id: 'mn-1',
      personName: 'Rohit Sharma',
      totalAmount: 1000,
      dateGiven: addDays(today, -6),
      reason: 'Friend Help',
      payments: [
        {
          id: 'pay-1',
          amount: 500,
          date: addDays(today, -2),
          note: 'UPI partial return',
        },
      ],
    },
    {
      id: 'mn-2',
      personName: 'Suresh Patel',
      totalAmount: 2000,
      dateGiven: addDays(today, -9),
      reason: 'Work',
      payments: [],
    },
    {
      id: 'mn-3',
      personName: 'Amit Kumar',
      totalAmount: 1500,
      dateGiven: addDays(today, -12),
      reason: 'Loan',
      payments: [
        {
          id: 'pay-2',
          amount: 1000,
          date: addDays(today, -7),
          note: 'Cash',
        },
        {
          id: 'pay-3',
          amount: 500,
          date: addDays(today, -3),
          note: 'Final balance via UPI',
        },
      ],
    },
    {
      id: 'mn-4',
      personName: 'Rahul Das',
      totalAmount: 2000,
      dateGiven: addDays(today, -15),
      reason: 'Emergency',
      payments: [
        {
          id: 'pay-4',
          amount: 2000,
          date: addDays(today, -6),
          note: 'Full return',
        },
      ],
    },
  ];

  const dailySmallTaskDoneByDate: Record<string, boolean> = {
    [addDays(today, -3)]: true,
    [addDays(today, -2)]: true,
    [addDays(today, -1)]: true,
  };

  return {
    routines,
    shiftByDate,
    completionsByDate,
    missedReasonsByDate,
    dailySmallTaskDoneByDate,
    notes,
    moneyRecords,
  };
}

function loadState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded = createInitialState();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      routines: Array.isArray(parsed.routines) ? parsed.routines : [],
      shiftByDate:
        parsed.shiftByDate && typeof parsed.shiftByDate === 'object'
          ? parsed.shiftByDate
          : {},
      completionsByDate:
        parsed.completionsByDate && typeof parsed.completionsByDate === 'object'
          ? parsed.completionsByDate
          : {},
      missedReasonsByDate:
        parsed.missedReasonsByDate &&
        typeof parsed.missedReasonsByDate === 'object'
          ? parsed.missedReasonsByDate
          : {},
      dailySmallTaskDoneByDate:
        parsed.dailySmallTaskDoneByDate &&
        typeof parsed.dailySmallTaskDoneByDate === 'object'
          ? parsed.dailySmallTaskDoneByDate
          : {},
      notes: Array.isArray(parsed.notes) ? parsed.notes : [],
      moneyRecords: Array.isArray(parsed.moneyRecords)
        ? parsed.moneyRecords.map((m) => ({
            ...m,
            payments: Array.isArray(m.payments) ? m.payments : [],
            extraLoans: Array.isArray(m.extraLoans) ? m.extraLoans : [],
          }))
        : [],
    };
  } catch {
    return createInitialState();
  }
}

export function useAppStorage() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const latestStateRef = useRef(state);
  latestStateRef.current = state;

  // Debounced localStorage writes keep taps 60fps without synchronous JSON serialization jank
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Safe storage fallback
      }
    }, 150);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    const flushNow = () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(latestStateRef.current));
      } catch {
        // Safe storage fallback
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('beforeunload', flushNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('beforeunload', flushNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushNow();
    };
  }, []);

  // Pre-sorted O(1) routine lists per shift (avoids filtering+sorting 30x per chart render)
  const routinesByShift = useMemo(() => {
    const sorted = [...state.routines].sort((a, b) => {
      const aTime = a.time?.trim() || '99:99';
      const bTime = b.time?.trim() || '99:99';
      return aTime.localeCompare(bTime);
    });
    return {
      A: sorted.filter((r) => r.shift === 'ALL' || r.shift === 'A'),
      B: sorted.filter((r) => r.shift === 'ALL' || r.shift === 'B'),
      C: sorted.filter((r) => r.shift === 'ALL' || r.shift === 'C'),
    };
  }, [state.routines]);

  // O(1) completion lookup Sets per date
  const completionsSetByDate = useMemo(() => {
    const map: Record<string, Set<string>> = {};
    for (const [dateKey, ids] of Object.entries(state.completionsByDate)) {
      map[dateKey] = new Set(ids);
    }
    return map;
  }, [state.completionsByDate]);

  const getShiftForDate = useCallback(
    (dateKey: string): ShiftType => state.shiftByDate[dateKey] || 'A',
    [state.shiftByDate]
  );

  const setShiftForDate = useCallback((dateKey: string, shift: ShiftType) => {
    setState((prev) => ({
      ...prev,
      shiftByDate: { ...prev.shiftByDate, [dateKey]: shift },
    }));
  }, []);

  const getRoutinesForDate = useCallback(
    (dateKey: string): RoutineItem[] => {
      const shift = state.shiftByDate[dateKey] || 'A';
      return routinesByShift[shift];
    },
    [routinesByShift, state.shiftByDate]
  );

  const isRoutineCompleted = useCallback(
    (dateKey: string, routineId: string): boolean => {
      return Boolean(completionsSetByDate[dateKey]?.has(routineId));
    },
    [completionsSetByDate]
  );

  const toggleRoutineCompletion = useCallback(
    (dateKey: string, routineId: string): boolean => {
      let nowCompleted = false;
      setState((prev) => {
        const current = prev.completionsByDate[dateKey] || [];
        const exists = current.includes(routineId);
        nowCompleted = !exists;
        const updated = exists
          ? current.filter((id) => id !== routineId)
          : [...current, routineId];
        return {
          ...prev,
          completionsByDate: {
            ...prev.completionsByDate,
            [dateKey]: updated,
          },
        };
      });
      return nowCompleted;
    },
    []
  );

  const markRoutineCompleted = useCallback(
    (dateKey: string, routineId: string) => {
      setState((prev) => {
        const current = prev.completionsByDate[dateKey] || [];
        if (current.includes(routineId)) return prev;
        return {
          ...prev,
          completionsByDate: {
            ...prev.completionsByDate,
            [dateKey]: [...current, routineId],
          },
        };
      });
    },
    []
  );

  const getMissedReason = useCallback(
    (dateKey: string, routineId: string): string => {
      return state.missedReasonsByDate[dateKey]?.[routineId] || '';
    },
    [state.missedReasonsByDate]
  );

  const saveMissedReason = useCallback(
    (dateKey: string, routineId: string, reason: string) => {
      setState((prev) => ({
        ...prev,
        missedReasonsByDate: {
          ...prev.missedReasonsByDate,
          [dateKey]: {
            ...(prev.missedReasonsByDate[dateKey] || {}),
            [routineId]: reason.trim(),
          },
        },
      }));
    },
    []
  );

  const saveMissedReasonsBatch = useCallback(
    (dateKey: string, reasonsMap: Record<string, string>) => {
      setState((prev) => {
        const existing = { ...(prev.missedReasonsByDate[dateKey] || {}) };
        Object.entries(reasonsMap).forEach(([routineId, text]) => {
          if (text.trim()) {
            existing[routineId] = text.trim();
          }
        });
        return {
          ...prev,
          missedReasonsByDate: {
            ...prev.missedReasonsByDate,
            [dateKey]: existing,
          },
        };
      });
    },
    []
  );

  const saveRoutine = useCallback(
    (
      input: Omit<RoutineItem, 'id' | 'createdAt'> & { id?: string }
    ): RoutineItem => {
      const cleanTime = input.time?.trim() || '';
      const cleanDuration =
        input.durationMinutes && input.durationMinutes > 0
          ? Math.round(input.durationMinutes)
          : undefined;
      const cleanAlertType =
        input.alertType === 'alarm' ? 'alarm' : 'notification';

      const savedId =
        input.id ||
        `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const savedRoutine: RoutineItem = {
        id: savedId,
        title: input.title,
        category: input.category,
        time: cleanTime,
        alertType: cleanAlertType,
        durationMinutes: cleanDuration,
        shift: input.shift,
        createdAt: Date.now(),
      };

      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            routines: prev.routines.map((r) =>
              r.id === input.id
                ? {
                    ...r,
                    title: savedRoutine.title,
                    category: savedRoutine.category,
                    time: savedRoutine.time,
                    alertType: savedRoutine.alertType,
                    durationMinutes: savedRoutine.durationMinutes,
                    shift: savedRoutine.shift,
                  }
                : r
            ),
          };
        }
        return {
          ...prev,
          routines: [...prev.routines, savedRoutine],
        };
      });

      return savedRoutine;
    },
    []
  );

  const deleteRoutine = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      routines: prev.routines.filter((r) => r.id !== id),
    }));
  }, []);

  const saveNote = useCallback(
    (input: Omit<NoteItem, 'id' | 'updatedAt'> & { id?: string }) => {
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            notes: prev.notes.map((n) =>
              n.id === input.id
                ? {
                    ...n,
                    title: input.title,
                    description: input.description,
                    important: input.important ?? n.important,
                    locationReminder: input.locationReminder,
                    updatedAt: Date.now(),
                  }
                : n
            ),
          };
        }
        const created: NoteItem = {
          id: `nt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: input.title,
          description: input.description,
          important: Boolean(input.important),
          locationReminder: input.locationReminder,
          updatedAt: Date.now(),
        };
        return {
          ...prev,
          notes: [created, ...prev.notes],
        };
      });
    },
    []
  );

  const toggleNoteImportant = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.map((n) =>
        n.id === id
          ? { ...n, important: !n.important, updatedAt: Date.now() }
          : n
      ),
    }));
  }, []);

  const deleteNote = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notes: prev.notes.filter((n) => n.id !== id),
    }));
  }, []);

  const saveMoneyRecord = useCallback(
    (
      input: Omit<MoneyRecord, 'id' | 'payments'> & {
        id?: string;
        payments?: PaymentEntry[];
      }
    ) => {
      setState((prev) => {
        if (input.id) {
          return {
            ...prev,
            moneyRecords: prev.moneyRecords.map((m) =>
              m.id === input.id
                ? {
                    ...m,
                    personName: input.personName,
                    totalAmount: input.totalAmount,
                    dateGiven: input.dateGiven,
                    reason: input.reason,
                  }
                : m
            ),
          };
        }
        const created: MoneyRecord = {
          id: `mn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          personName: input.personName,
          totalAmount: input.totalAmount,
          dateGiven: input.dateGiven,
          reason: input.reason,
          payments: input.payments || [],
          extraLoans: [],
        };
        return {
          ...prev,
          moneyRecords: [created, ...prev.moneyRecords],
        };
      });
    },
    []
  );

  const addMoneyPayment = useCallback(
    (recordId: string, payment: Omit<PaymentEntry, 'id'>) => {
      setState((prev) => ({
        ...prev,
        moneyRecords: prev.moneyRecords.map((m) => {
          if (m.id !== recordId) return m;
          const entry: PaymentEntry = {
            id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            amount: payment.amount,
            date: payment.date,
            note: payment.note?.trim() || undefined,
          };
          return {
            ...m,
            payments: [entry, ...m.payments],
          };
        }),
      }));
    },
    []
  );

  const deleteMoneyPayment = useCallback((recordId: string, paymentId: string) => {
    setState((prev) => ({
      ...prev,
      moneyRecords: prev.moneyRecords.map((m) =>
        m.id === recordId
          ? { ...m, payments: m.payments.filter((p) => p.id !== paymentId) }
          : m
      ),
    }));
  }, []);

  const addMoneyLoan = useCallback(
    (recordId: string, loan: Omit<PaymentEntry, 'id'>) => {
      setState((prev) => ({
        ...prev,
        moneyRecords: prev.moneyRecords.map((m) => {
          if (m.id !== recordId) return m;
          const entry: PaymentEntry = {
            id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            amount: loan.amount,
            date: loan.date,
            note: loan.note?.trim() || undefined,
          };
          return {
            ...m,
            totalAmount: m.totalAmount + loan.amount,
            extraLoans: [entry, ...(m.extraLoans || [])],
          };
        }),
      }));
    },
    []
  );

  const deleteMoneyLoan = useCallback((recordId: string, loanId: string) => {
    setState((prev) => ({
      ...prev,
      moneyRecords: prev.moneyRecords.map((m) => {
        if (m.id !== recordId) return m;
        const currentLoans = m.extraLoans || [];
        const target = currentLoans.find((l) => l.id === loanId);
        if (!target) return m;
        return {
          ...m,
          totalAmount: Math.max(0, m.totalAmount - target.amount),
          extraLoans: currentLoans.filter((l) => l.id !== loanId),
        };
      }),
    }));
  }, []);

  const isDailySmallTaskCompleted = useCallback(
    (dateKey: string): boolean => Boolean(state.dailySmallTaskDoneByDate[dateKey]),
    [state.dailySmallTaskDoneByDate]
  );

  const toggleDailySmallTask = useCallback((dateKey: string): boolean => {
    let nowDone = false;
    setState((prev) => {
      const wasDone = Boolean(prev.dailySmallTaskDoneByDate[dateKey]);
      nowDone = !wasDone;
      const nextMap = { ...prev.dailySmallTaskDoneByDate };
      if (nowDone) {
        nextMap[dateKey] = true;
      } else {
        delete nextMap[dateKey];
      }
      return {
        ...prev,
        dailySmallTaskDoneByDate: nextMap,
      };
    });
    return nowDone;
  }, []);

  const deleteMoneyRecord = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      moneyRecords: prev.moneyRecords.filter((m) => m.id !== id),
    }));
  }, []);

  return {
    routines: state.routines,
    shiftByDate: state.shiftByDate,
    completionsByDate: state.completionsByDate,
    missedReasonsByDate: state.missedReasonsByDate,
    dailySmallTaskDoneByDate: state.dailySmallTaskDoneByDate,
    notes: state.notes,
    moneyRecords: state.moneyRecords,
    getShiftForDate,
    setShiftForDate,
    getRoutinesForDate,
    isRoutineCompleted,
    toggleRoutineCompletion,
    markRoutineCompleted,
    getMissedReason,
    saveMissedReason,
    saveMissedReasonsBatch,
    isDailySmallTaskCompleted,
    toggleDailySmallTask,
    saveRoutine,
    deleteRoutine,
    saveNote,
    toggleNoteImportant,
    deleteNote,
    saveMoneyRecord,
    addMoneyPayment,
    deleteMoneyPayment,
    addMoneyLoan,
    deleteMoneyLoan,
    deleteMoneyRecord,
  };
}

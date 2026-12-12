import React, { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  History,
  IndianRupee,
  Pencil,
  Plus,
  PlusCircle,
  Trash2,
  Wallet,
} from 'lucide-react';
import { MoneyRecord, MoneyStatus, PaymentEntry } from '../types/app';
import {
  formatINR,
  formatShortDate,
  getMoneyRecordSummary,
  getTodayKey,
} from '../utils/dateAndMath';
import { BottomSheet } from './BottomSheet';

interface MoneyTabProps {
  records: MoneyRecord[];
  saveMoneyRecord: (
    input: Omit<MoneyRecord, 'id' | 'payments'> & {
      id?: string;
      payments?: PaymentEntry[];
    }
  ) => void;
  addMoneyPayment: (recordId: string, payment: Omit<PaymentEntry, 'id'>) => void;
  deleteMoneyPayment: (recordId: string, paymentId: string) => void;
  addMoneyLoan: (recordId: string, loan: Omit<PaymentEntry, 'id'>) => void;
  deleteMoneyLoan: (recordId: string, loanId: string) => void;
  deleteMoneyRecord: (id: string) => void;
  onNotify: (
    title: string,
    message?: string,
    tone?: 'neutral' | 'success' | 'warning'
  ) => void;
  externalAddTrigger?: number;
}

type MoneyFilter = 'All' | MoneyStatus;

const FILTERS: MoneyFilter[] = ['All', 'Pending', 'Settled'];

const AVATAR_GRADIENTS = [
  'from-blue-500 to-blue-700',
  'from-blue-600 to-cyan-500',
  'from-sky-500 to-blue-700',
  'from-blue-500 to-indigo-600',
];

const QUICK_ADD_AMOUNTS = [200, 500, 1000];

export const MoneyTab = memo(function MoneyTab({
  records,
  saveMoneyRecord,
  addMoneyPayment,
  deleteMoneyPayment,
  addMoneyLoan,
  deleteMoneyLoan,
  deleteMoneyRecord,
  onNotify,
  externalAddTrigger = 0,
}: MoneyTabProps) {
  const [filter, setFilter] = useState<MoneyFilter>('All');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState<
    Record<string, boolean>
  >({});

  // Add/Edit Udhaar record modal
  const [recordSheetOpen, setRecordSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [personName, setPersonName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [dateGiven, setDateGiven] = useState(getTodayKey());
  const [reason, setReason] = useState('');

  // Partial Payment modal
  const [paymentRecordId, setPaymentRecordId] = useState<string | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(getTodayKey());
  const [paymentNote, setPaymentNote] = useState('');

  // Add More Money (Repeat Udhaar to same person) modal
  const [loanRecordId, setLoanRecordId] = useState<string | null>(null);
  const [loanAmount, setLoanAmount] = useState('');
  const [loanDate, setLoanDate] = useState(getTodayKey());
  const [loanNote, setLoanNote] = useState('');

  const lastAddTriggerRef = useRef(externalAddTrigger);

  useEffect(() => {
    if (externalAddTrigger > lastAddTriggerRef.current) {
      lastAddTriggerRef.current = externalAddTrigger;
      openAddRecord();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalAddTrigger]);

  const enrichedRecords = useMemo(() => {
    return records.map((record) => ({
      record,
      ...getMoneyRecordSummary(record),
    }));
  }, [records]);

  const totals = useMemo(() => {
    return enrichedRecords.reduce(
      (acc, item) => {
        acc.totalRemaining += item.remaining;
        acc.totalCollected += item.totalPaid;
        if (item.status === 'Pending') acc.pendingCount += 1;
        return acc;
      },
      { totalRemaining: 0, totalCollected: 0, pendingCount: 0 }
    );
  }, [enrichedRecords]);

  const filtered = useMemo(() => {
    if (filter === 'All') return enrichedRecords;
    return enrichedRecords.filter((item) => item.status === filter);
  }, [enrichedRecords, filter]);

  const activePaymentTarget = useMemo(() => {
    if (!paymentRecordId) return null;
    return enrichedRecords.find((r) => r.record.id === paymentRecordId) || null;
  }, [enrichedRecords, paymentRecordId]);

  const activeLoanTarget = useMemo(() => {
    if (!loanRecordId) return null;
    return enrichedRecords.find((r) => r.record.id === loanRecordId) || null;
  }, [enrichedRecords, loanRecordId]);

  // Detect if typed name in "Add Udhaar Entry" matches an existing person
  const matchingExistingPerson = useMemo(() => {
    if (editingId) return null;
    const typed = personName.trim().toLowerCase();
    if (typed.length < 2) return null;
    return (
      enrichedRecords.find(
        (item) => item.record.personName.trim().toLowerCase() === typed
      ) || null
    );
  }, [editingId, personName, enrichedRecords]);

  const openAddRecord = () => {
    setEditingId(null);
    setPersonName('');
    setTotalAmount('');
    setDateGiven(getTodayKey());
    setReason('');
    setRecordSheetOpen(true);
  };

  const openEditRecord = (record: MoneyRecord) => {
    setEditingId(record.id);
    setPersonName(record.personName);
    setTotalAmount(String(record.totalAmount));
    setDateGiven(record.dateGiven);
    setReason(record.reason);
    setRecordSheetOpen(true);
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = personName.trim();
    const numericAmount = Number(totalAmount);
    if (!cleanName || Number.isNaN(numericAmount) || numericAmount <= 0) return;

    saveMoneyRecord({
      id: editingId || undefined,
      personName: cleanName,
      totalAmount: Math.round(numericAmount),
      dateGiven,
      reason: reason.trim() || 'Personal',
    });

    setRecordSheetOpen(false);
    onNotify(
      editingId ? 'Entry updated' : 'Udhaar entry saved',
      `${cleanName} · ${formatINR(numericAmount)}`,
      'success'
    );
  };

  const handleMergeIntoExisting = () => {
    if (!matchingExistingPerson) return;
    const numericAmount = Number(totalAmount);
    if (!Number.isNaN(numericAmount) && numericAmount > 0) {
      const cleanAdd = Math.round(numericAmount);
      addMoneyLoan(matchingExistingPerson.record.id, {
        amount: cleanAdd,
        date: dateGiven,
        note: reason.trim() || 'Added more udhaar',
      });
      setRecordSheetOpen(false);
      onNotify(
        `Added to ${matchingExistingPerson.record.personName}`,
        `+${formatINR(cleanAdd)} added · New remaining: ${formatINR(
          matchingExistingPerson.remaining + cleanAdd
        )}`,
        'success'
      );
      return;
    }

    // If amount wasn't typed yet, switch smoothly to the Add More modal for that person
    setRecordSheetOpen(false);
    openAddLoanModal(matchingExistingPerson.record.id);
  };

  const openPaymentModal = (recordId: string, remaining: number) => {
    setPaymentRecordId(recordId);
    setPaymentAmount(remaining > 0 ? String(Math.min(remaining, 500)) : '');
    setPaymentDate(getTodayKey());
    setPaymentNote('');
  };

  const handleSubmitPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaymentTarget) return;
    const numeric = Number(paymentAmount);
    if (Number.isNaN(numeric) || numeric <= 0) return;

    const cleanPay = Math.round(numeric);
    const nextRemaining = Math.max(
      0,
      activePaymentTarget.remaining - cleanPay
    );

    addMoneyPayment(activePaymentTarget.record.id, {
      amount: cleanPay,
      date: paymentDate,
      note: paymentNote.trim() || undefined,
    });

    setPaymentRecordId(null);
    onNotify(
      nextRemaining === 0
        ? `${activePaymentTarget.record.personName} Settled!`
        : 'Partial payment logged',
      nextRemaining === 0
        ? `Received ${formatINR(cleanPay)} · Balance is now ₹0`
        : `Received ${formatINR(cleanPay)} · ${formatINR(
            nextRemaining
          )} remaining`,
      'success'
    );
  };

  const openAddLoanModal = (recordId: string) => {
    setLoanRecordId(recordId);
    setLoanAmount('');
    setLoanDate(getTodayKey());
    setLoanNote('');
  };

  const handleSubmitAddLoan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLoanTarget) return;
    const numeric = Number(loanAmount);
    if (Number.isNaN(numeric) || numeric <= 0) return;

    const cleanAdd = Math.round(numeric);
    const nextRemaining = activeLoanTarget.remaining + cleanAdd;

    addMoneyLoan(activeLoanTarget.record.id, {
      amount: cleanAdd,
      date: loanDate,
      note: loanNote.trim() || undefined,
    });

    setLoanRecordId(null);
    onNotify(
      `More money added · ${activeLoanTarget.record.personName}`,
      `+${formatINR(cleanAdd)} lent · Total remaining: ${formatINR(
        nextRemaining
      )}`,
      'success'
    );
  };

  const toggleHistory = (id: string) => {
    setExpandedHistoryIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeFilterIdx = FILTERS.indexOf(filter);
  const parsedLoanPreview =
    loanAmount && !Number.isNaN(Number(loanAmount)) && Number(loanAmount) > 0
      ? Math.round(Number(loanAmount))
      : 0;

  return (
    <div className="animate-tab-enter space-y-4">
      {/* Top 2-Column Glowing Summary Cards */}
      <section className="grid grid-cols-2 gap-3">
        <div className="glass-panel-cyan rounded-[22px] p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-cyan-200 shadow-inner">
            <IndianRupee className="h-4 w-4" />
          </div>
          <p className="mt-2.5 text-[11px] font-semibold text-sky-100/90">
            Total Remaining
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-white tabular-nums">
            {formatINR(totals.totalRemaining)}
          </p>
        </div>

        <div className="glass-panel-emerald rounded-[22px] p-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-300/20 text-emerald-200 shadow-inner">
            <Check className="h-4 w-4 stroke-[3]" />
          </div>
          <p className="mt-2.5 text-[11px] font-semibold text-emerald-100/90">
            Total Collected
          </p>
          <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-white tabular-nums">
            {formatINR(totals.totalCollected)}
          </p>
        </div>
      </section>

      {/* Filter Pills: All | Pending | Settled */}
      <div className="relative grid grid-cols-3 rounded-full border border-sky-400/30 bg-[#091C4A]/90 p-1">
        <div
          aria-hidden="true"
          className="glow-pill-active pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-full transition-transform duration-200 ease-out"
          style={{
            transform: `translate3d(${activeFilterIdx * 100}%, 0, 0)`,
          }}
        />
        {FILTERS.map((f) => {
          const active = filter === f;
          return (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`relative z-10 min-h-[38px] rounded-full text-xs font-bold transition-colors ${
                active ? 'text-white' : 'text-sky-200/80 hover:text-white'
              }`}
            >
              {f}
            </button>
          );
        })}
      </div>

      {/* Person Cards List (Deep Sapphire Blue Cards) */}
      <section className="grid grid-cols-1 items-start gap-3 md:grid-cols-2">
        {filtered.length === 0 ? (
          <div className="glass-panel rounded-2xl p-6 text-center md:col-span-2">
            <p className="text-sm font-bold text-white">
              No {filter.toLowerCase()} records
            </p>
            <p className="mt-1 text-xs text-sky-200/80">
              Tap + Add Udhaar Entry below to log money lent to someone.
            </p>
          </div>
        ) : (
          filtered.map(
            (
              { record, totalPaid, remaining, status, paidPct },
              idx
            ) => {
              const initial =
                record.personName.trim().charAt(0).toUpperCase() || 'U';
              const isSettled = status === 'Settled';
              const historyOpen = Boolean(expandedHistoryIds[record.id]);
              const avatarGrad =
                AVATAR_GRADIENTS[idx % AVATAR_GRADIENTS.length];
              const extraLoans = record.extraLoans || [];
              const totalHistoryCount =
                record.payments.length + extraLoans.length;

              return (
                <article
                  key={record.id}
                  className="blue-item-card rounded-[20px] p-3.5"
                >
                  <div className="flex items-start gap-3">
                    {/* Circular Glowing Blue Initial Avatar */}
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${avatarGrad} text-base font-extrabold text-white shadow-md`}
                    >
                      {initial}
                    </div>

                    <div className="min-w-0 flex-1">
                      {/* Row 1: Name + Highlight Amount */}
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="truncate text-[15px] font-bold text-white">
                          {record.personName}
                        </h3>
                        <span className="shrink-0 text-[15px] font-extrabold text-cyan-200 tabular-nums">
                          {formatINR(
                            isSettled ? record.totalAmount : remaining
                          )}
                        </span>
                      </div>

                      {/* Row 2: Date + Reason + Repeat Times */}
                      <p className="mt-0.5 truncate text-xs text-sky-200/80">
                        {formatShortDate(record.dateGiven)} · {record.reason}
                        {extraLoans.length > 0 && (
                          <span className="text-cyan-300">
                            {' '}
                            · {extraLoans.length + 1} times
                          </span>
                        )}
                      </p>

                      {/* Row 3: Given / Paid / Remaining Mini Breakdown */}
                      <div className="mt-2.5 rounded-xl border border-sky-400/25 bg-[#07163E] px-2.5 py-2">
                        <div className="grid grid-cols-3 gap-1 text-[11px] tabular-nums">
                          <div>
                            <span className="block text-[10px] font-medium text-sky-300/75">
                              Given
                            </span>
                            <span className="font-bold text-white">
                              {formatINR(record.totalAmount)}
                            </span>
                          </div>
                          <div>
                            <span className="block text-[10px] font-medium text-sky-300/75">
                              Paid
                            </span>
                            <span className="font-bold text-emerald-300">
                              {formatINR(totalPaid)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="block text-[10px] font-medium text-sky-300/75">
                              Remaining
                            </span>
                            <span
                              className={`font-bold ${
                                isSettled
                                  ? 'text-emerald-300'
                                  : 'text-amber-300'
                              }`}
                            >
                              {formatINR(remaining)}
                            </span>
                          </div>
                        </div>

                        {/* Repayment Progress Bar */}
                        <div className="glow-bar-track mt-1.5 h-1.5 w-full overflow-hidden rounded-full">
                          <div
                            className={`h-full w-full origin-left rounded-full transition-transform duration-300 ease-out ${
                              isSettled
                                ? 'bg-gradient-to-r from-emerald-400 to-teal-300'
                                : 'bg-gradient-to-r from-blue-500 to-cyan-300'
                            }`}
                            style={{
                              transform: `scaleX(${Math.max(
                                0,
                                Math.min(1, paidPct / 100)
                              )})`,
                            }}
                          />
                        </div>
                      </div>

                      {/* Row 4: Status + Add More + Add Payment + Edit/Delete */}
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isSettled ? (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/45 bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-200">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              <span>Settled</span>
                            </span>
                          ) : (
                            <span className="rounded-lg border border-amber-300/40 bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-200">
                              Pending
                            </span>
                          )}

                          {/* Add More Money (2nd / repeat borrowing) button */}
                          <button
                            type="button"
                            onClick={() => openAddLoanModal(record.id)}
                            className="glow-pill-idle flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-cyan-200 whitespace-nowrap transition-transform duration-150 active:scale-95"
                          >
                            <PlusCircle className="h-3.5 w-3.5 text-cyan-300" />
                            <span>Add More</span>
                          </button>

                          {!isSettled && (
                            <button
                              type="button"
                              onClick={() =>
                                openPaymentModal(record.id, remaining)
                              }
                              className="glow-pill-active flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 text-xs font-bold text-white whitespace-nowrap transition-transform duration-150 active:scale-95"
                            >
                              <Wallet className="h-3.5 w-3.5" />
                              <span>Add Payment</span>
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditRecord(record)}
                            aria-label={`Edit ${record.personName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteMoneyRecord(record.id);
                              onNotify(
                                'Record removed',
                                record.personName,
                                'neutral'
                              );
                            }}
                            aria-label={`Delete ${record.personName}`}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-sky-200/80 hover:bg-amber-400/20 hover:text-amber-200"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Collapsible Transaction History (Extra Udhaar Added + Payments Received) */}
                  {totalHistoryCount > 0 && (
                    <div className="mt-3 border-t border-sky-400/25 pt-2">
                      <button
                        type="button"
                        onClick={() => toggleHistory(record.id)}
                        className="flex min-h-[34px] w-full items-center justify-between text-xs font-bold text-cyan-300"
                      >
                        <span className="flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5" />
                          <span>History ({totalHistoryCount})</span>
                        </span>
                        {historyOpen ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      {historyOpen && (
                        <ul className="mt-2 space-y-1.5">
                          {/* Additional Borrowings (Lent Again) */}
                          {extraLoans.map((loan) => (
                            <li
                              key={loan.id}
                              className="flex items-center justify-between rounded-xl border border-amber-300/30 bg-[#07163E] px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-amber-300 tabular-nums">
                                  +{formatINR(loan.amount)} Given
                                </span>
                                <span className="mx-1.5 text-sky-300/60">·</span>
                                <span className="text-sky-100">
                                  {formatShortDate(loan.date)}
                                </span>
                                {loan.note && (
                                  <p className="truncate text-[11px] text-sky-200/75">
                                    {loan.note}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteMoneyLoan(record.id, loan.id);
                                  onNotify(
                                    'Added amount removed',
                                    `${formatINR(loan.amount)} deducted from total`,
                                    'neutral'
                                  );
                                }}
                                aria-label="Delete added money entry"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sky-200/80 hover:bg-amber-400/20 hover:text-amber-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          ))}

                          {/* Repayments Received */}
                          {record.payments.map((p) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between rounded-xl border border-sky-400/25 bg-[#07163E] px-2.5 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-emerald-300 tabular-nums">
                                  +{formatINR(p.amount)} Paid
                                </span>
                                <span className="mx-1.5 text-sky-300/60">·</span>
                                <span className="text-sky-100">
                                  {formatShortDate(p.date)}
                                </span>
                                {p.note && (
                                  <p className="truncate text-[11px] text-sky-200/75">
                                    {p.note}
                                  </p>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  deleteMoneyPayment(record.id, p.id);
                                  onNotify(
                                    'Installment removed',
                                    `${formatINR(p.amount)} reverted`,
                                    'neutral'
                                  );
                                }}
                                aria-label="Delete payment entry"
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sky-200/80 hover:bg-amber-400/20 hover:text-amber-200"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </article>
              );
            }
          )
        )}
      </section>

      {/* Full-Width Glowing Add Entry Button */}
      <button
        type="button"
        onClick={openAddRecord}
        className="glow-btn-primary flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
      >
        <Plus className="h-5 w-5" />
        <span>Add Udhaar Entry</span>
      </button>

      {/* Add / Edit Udhaar Bottom Sheet */}
      <BottomSheet
        open={recordSheetOpen}
        onClose={() => setRecordSheetOpen(false)}
        title={editingId ? 'Edit Udhaar Record' : 'Add Udhaar Entry'}
      >
        <form onSubmit={handleSaveRecord} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-sky-200">
              Person Name
            </label>
            <input
              type="text"
              required
              value={personName}
              onChange={(e) => setPersonName(e.target.value)}
              placeholder="e.g., Rohit Sharma"
              className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
            />

            {/* Smart duplicate detector: one-tap merge into same person */}
            {matchingExistingPerson && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cyan-400/40 bg-blue-500/15 px-3 py-2 text-xs">
                <span className="text-sky-100">
                  <strong className="text-white">
                    {matchingExistingPerson.record.personName}
                  </strong>{' '}
                  already exists (Remaining:{' '}
                  <strong className="font-mono text-cyan-300 tabular-nums">
                    {formatINR(matchingExistingPerson.remaining)}
                  </strong>
                  )
                </span>
                <button
                  type="button"
                  onClick={handleMergeIntoExisting}
                  className="glow-pill-active min-h-[32px] shrink-0 rounded-lg px-2.5 text-[11px] font-bold text-white whitespace-nowrap active:scale-95"
                >
                  Add to Existing
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                Total Amount (₹)
              </label>
              <input
                type="number"
                required
                min={1}
                step="1"
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                placeholder="1000"
                className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white tabular-nums placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                Date Given
              </label>
              <input
                type="date"
                required
                value={dateGiven}
                onChange={(e) => setDateGiven(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-sky-200">
              Reason / Note (Kyun diya)
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g., Friend Help, Medical, Rent"
              className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="glow-btn-primary min-h-[46px] w-full rounded-xl text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
          >
            {editingId ? 'Save Changes' : 'Save Udhaar Entry'}
          </button>
        </form>
      </BottomSheet>

      {/* Add More Money (Same Person Borrows Again) Bottom Sheet */}
      <BottomSheet
        open={Boolean(activeLoanTarget)}
        onClose={() => setLoanRecordId(null)}
        title={
          activeLoanTarget
            ? `Add More · ${activeLoanTarget.record.personName}`
            : 'Add More Money'
        }
      >
        {activeLoanTarget && (
          <form onSubmit={handleSubmitAddLoan} className="space-y-4">
            <div className="rounded-xl border border-cyan-400/35 bg-[#0B2256] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sky-200">
                  Current Remaining
                </span>
                <span className="text-base font-extrabold text-amber-300 tabular-nums">
                  {formatINR(activeLoanTarget.remaining)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-sky-200/80">
                Given so far: {formatINR(activeLoanTarget.record.totalAmount)} ·
                Paid: {formatINR(activeLoanTarget.totalPaid)}
              </p>
              {parsedLoanPreview > 0 && (
                <p className="mt-1.5 border-t border-sky-400/20 pt-1.5 text-xs font-bold text-cyan-200 tabular-nums">
                  New Remaining Balance:{' '}
                  {formatINR(activeLoanTarget.remaining + parsedLoanPreview)}
                </p>
              )}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-sky-200">
                  Extra Amount Given (₹)
                </label>
                <div className="flex gap-1.5">
                  {QUICK_ADD_AMOUNTS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setLoanAmount(String(amt))}
                      className="glow-pill-idle rounded-lg px-2 py-1 text-[11px] font-bold text-sky-100 tabular-nums active:scale-95"
                    >
                      +₹{amt}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                required
                min={1}
                step="1"
                autoFocus
                value={loanAmount}
                onChange={(e) => setLoanAmount(e.target.value)}
                placeholder="Enter extra amount lent"
                className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white tabular-nums placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                  Date Given
                </label>
                <input
                  type="date"
                  required
                  value={loanDate}
                  onChange={(e) => setLoanDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                  Reason (Optional)
                </label>
                <input
                  type="text"
                  value={loanNote}
                  onChange={(e) => setLoanNote(e.target.value)}
                  placeholder="e.g., 2nd time, Petrol"
                  className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="glow-btn-primary min-h-[46px] w-full rounded-xl text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
            >
              {parsedLoanPreview > 0
                ? `Add ${formatINR(parsedLoanPreview)} to ${
                    activeLoanTarget.record.personName
                  }`
                : 'Add Money'}
            </button>
          </form>
        )}
      </BottomSheet>

      {/* Partial Payment Installment Bottom Sheet */}
      <BottomSheet
        open={Boolean(activePaymentTarget)}
        onClose={() => setPaymentRecordId(null)}
        title={
          activePaymentTarget
            ? `Add Payment · ${activePaymentTarget.record.personName}`
            : 'Add Payment'
        }
      >
        {activePaymentTarget && (
          <form onSubmit={handleSubmitPayment} className="space-y-4">
            <div className="rounded-xl border border-cyan-400/35 bg-[#0B2256] p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sky-200">
                  Remaining Balance
                </span>
                <span className="text-base font-extrabold text-cyan-300 tabular-nums">
                  {formatINR(activePaymentTarget.remaining)}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-sky-200/80">
                Total Given: {formatINR(activePaymentTarget.record.totalAmount)} ·
                Paid so far: {formatINR(activePaymentTarget.totalPaid)}
              </p>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-semibold text-sky-200">
                  Received Amount (₹)
                </label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentAmount(
                        String(
                          Math.max(
                            1,
                            Math.round(activePaymentTarget.remaining / 2)
                          )
                        )
                      )
                    }
                    className="glow-pill-idle rounded-lg px-2.5 py-1 text-[11px] font-bold text-sky-100"
                  >
                    50%
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentAmount(
                        String(activePaymentTarget.remaining)
                      )
                    }
                    className="rounded-lg border border-emerald-400/45 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-bold text-emerald-100"
                  >
                    Full ({formatINR(activePaymentTarget.remaining)})
                  </button>
                </div>
              </div>
              <input
                type="number"
                required
                min={1}
                max={activePaymentTarget.remaining}
                step="1"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="Enter amount received"
                className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3.5 text-sm text-white tabular-nums placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-sky-200">
                  Note (Optional)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="UPI / Cash"
                  className="min-h-[44px] w-full rounded-xl border border-sky-400/35 bg-[#0B2256] px-3 text-sm text-white placeholder:text-sky-300/50 focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              className="glow-btn-primary min-h-[46px] w-full rounded-xl text-sm font-bold transition-transform duration-150 active:scale-[0.98]"
            >
              Confirm Payment
            </button>
          </form>
        )}
      </BottomSheet>
    </div>
  );
});

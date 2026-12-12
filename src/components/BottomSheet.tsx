import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, X } from 'lucide-react';

interface BottomSheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function BottomSheet({ open, title, onClose, children }: BottomSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end justify-center pt-[max(20px,env(safe-area-inset-top))] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Translucent deep navy backdrop */}
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-[#02081A]/82"
      />

      {/* Sapphire Glass Sheet strictly bounded inside viewport */}
      <div className="animate-sheet-enter relative z-10 flex max-h-[calc(100dvh-28px)] w-full flex-col overflow-hidden rounded-t-3xl border border-sky-400/35 bg-[#071844] text-white shadow-[0_-10px_40px_rgba(2,8,26,0.75)] sm:max-h-[88dvh] sm:max-w-lg sm:rounded-3xl">
        {/* Always-visible Sticky Top Bar with Back & Close buttons */}
        <div className="relative z-30 shrink-0 border-b border-sky-400/25 bg-[#081C4F]">
          <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
            <div className="h-1 w-10 rounded-full bg-sky-300/45" />
          </div>
          <div className="flex items-center justify-between gap-2 px-4 py-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Go back"
              className="glow-pill-idle flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold text-white transition-transform active:scale-95"
            >
              <ArrowLeft className="h-4 w-4 text-cyan-300" />
              <span>Back</span>
            </button>

            <h2 className="min-w-0 flex-1 truncate text-center text-sm font-bold tracking-tight text-white sm:text-base">
              {title}
            </h2>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="glow-pill-idle flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sky-100 transition-transform active:scale-90"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Independently scrollable body isolated below sticky header */}
        <div className="pb-safe relative z-10 min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#071844] px-4 py-4 pb-8 sm:px-5 sm:py-5 sm:pb-6">
          {children}
        </div>
      </div>
    </div>,
    document.body
  );
}

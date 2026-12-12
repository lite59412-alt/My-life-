import { CheckCircle2, Info, MapPin, X } from 'lucide-react';
import { AppToast } from '../types/app';

interface ToastBannerProps {
  toast: AppToast | null;
  onDismiss: () => void;
}

export function ToastBanner({ toast, onDismiss }: ToastBannerProps) {
  if (!toast) return null;

  const surfaceTone =
    toast.tone === 'success'
      ? 'glass-panel-emerald'
      : toast.tone === 'warning'
        ? 'glass-panel border-amber-300/60'
        : 'glass-panel-cyan';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`animate-tab-enter fixed top-4 left-1/2 z-[95] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 rounded-2xl ${surfaceTone} px-4 py-3 text-white shadow-[0_12px_32px_rgba(2,8,26,0.65)]`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5">
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-300" />
          ) : toast.tone === 'warning' ? (
            <MapPin className="h-4.5 w-4.5 shrink-0 text-amber-300" />
          ) : (
            <Info className="h-4.5 w-4.5 shrink-0 text-cyan-300" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-white">{toast.title}</p>
          {toast.message && (
            <p className="mt-0.5 text-xs leading-relaxed text-sky-100/90">
              {toast.message}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="flex min-h-[36px] min-w-[36px] -mr-1.5 -mt-1 items-center justify-center rounded-lg text-sky-200 hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

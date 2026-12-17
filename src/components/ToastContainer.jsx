import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

const ICON_MAP = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info
};

const STYLE_MAP = {
  success:
    'border-emerald-500/35 bg-white dark:bg-[#0D0D14] text-emerald-700 dark:text-emerald-300',
  error:
    'border-rose-500/35 bg-white dark:bg-[#0D0D14] text-rose-700 dark:text-rose-300',
  info:
    'border-indigo-500/35 bg-white dark:bg-[#0D0D14] text-indigo-700 dark:text-indigo-300'
};

export function ToastContainer({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-3 top-16 z-50 flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-2"
    >
      <AnimatePresence>
        {toasts.map((toast) => {
          const Icon = ICON_MAP[toast.type] || Info;
          const cardClass = STYLE_MAP[toast.type] || STYLE_MAP.info;
          return (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.16 }}
              className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs shadow-xl ${cardClass}`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                <p className="leading-relaxed text-slate-800 dark:text-[#F4F4F6] break-words">
                  {toast.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                aria-label="Dismiss notification"
                className="inline-flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}

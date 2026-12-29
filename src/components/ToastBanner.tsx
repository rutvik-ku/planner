import { memo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Trophy, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { SILK_EASE } from '../lib/motion';

export const ToastBanner = memo(function ToastBanner() {
  const { toasts, dismissToast } = useApp();

  return (
    <div className="fixed bottom-24 md:bottom-6 left-1/2 z-50 flex w-[calc(100%-2rem)] max-w-md -translate-x-1/2 flex-col gap-2 pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.97 }}
            transition={{ duration: 0.2, ease: SILK_EASE }}
            className="pointer-events-auto flex items-center justify-between gap-3 rounded-full border border-white/12 bg-[#0a0b0a]/92 px-4 py-2.5 text-xs sm:text-sm text-[#f3f1ec]"
          >
            <div className="flex items-center gap-2 min-w-0">
              {t.message.toLowerCase().includes('new best') ? (
                <Trophy className="h-3.5 w-3.5 shrink-0 text-[#34d399]" />
              ) : (
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    t.tone === 'amber'
                      ? 'bg-[#e8b86d]'
                      : t.tone === 'error'
                        ? 'bg-rose-400'
                        : 'bg-[#34d399]'
                  }`}
                />
              )}
              <span className="truncate font-medium">{t.message}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {t.onUndo && (
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => {
                    t.onUndo?.();
                    dismissToast(t.id);
                  }}
                  className="rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold text-[#f3f1ec] hover:bg-white/20 transition-colors"
                >
                  {t.undoLabel ?? 'Undo'}
                </motion.button>
              )}
              <button
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="rounded-full p-1 text-[#a3a097] hover:text-[#f3f1ec]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
});

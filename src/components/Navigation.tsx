import { memo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  BookOpen,
  CalendarRange,
  CheckCircle2,
  Dumbbell,
  Flame,
  MoreHorizontal,
  Settings,
  Target,
  Timer,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INDICATOR_SPRING, SILK_EASE } from '../lib/motion';
import type { ViewId } from '../types';

interface NavItem {
  id: ViewId;
  label: string;
  icon: typeof CheckCircle2;
}

const PRIMARY_NAV: NavItem[] = [
  { id: 'today', label: 'Today', icon: CheckCircle2 },
  { id: 'week', label: 'Week', icon: CalendarRange },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'habits', label: 'Habits', icon: Flame },
  { id: 'workout', label: 'Workout', icon: Dumbbell },
  { id: 'focus', label: 'Focus', icon: Timer },
  { id: 'journal', label: 'Journal', icon: BookOpen },
];

const MOBILE_MAIN: ViewId[] = ['today', 'week', 'workout', 'habits'];

export const Navigation = memo(function Navigation() {
  const { activeView, setActiveView, syncMode, syncStatus, focusTimer } = useApp();
  const [moreOpen, setMoreOpen] = useState(false);

  const handleSelect = (id: ViewId) => {
    setActiveView(id);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const syncLabel =
    syncMode === 'd1'
      ? syncStatus === 'syncing'
        ? 'Sync'
        : syncStatus === 'offline' || syncStatus === 'error'
          ? 'Offline'
          : 'Synced'
      : 'Local';

  const syncDotClass =
    syncMode === 'd1'
      ? syncStatus === 'syncing'
        ? 'bg-[#e8b86d] animate-pulse'
        : syncStatus === 'offline' || syncStatus === 'error'
          ? 'bg-rose-400'
          : 'bg-[#34d399]'
      : 'bg-[#e8b86d]/85';

  const isSecondaryActive = !MOBILE_MAIN.includes(activeView);

  return (
    <>
      {/* Desktop Left Rail (84px width, 20px icons, crisp 12px labels) */}
      <motion.aside
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.42, ease: SILK_EASE }}
        className="hidden md:flex fixed left-4 top-4 bottom-4 z-30 w-[84px] flex-col items-center justify-between rounded-[22px] glass-rail py-4 px-1.5"
      >
        <div className="flex flex-col items-center gap-1.5 w-full">
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => handleSelect('today')}
            title="Lockin"
            aria-label="Home"
            className="mb-3 flex h-10 w-10 items-center justify-center text-[#e8b86d] opacity-90 hover:opacity-100 transition-opacity"
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 28 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M3.5 18.5L10.5 9.5L15 15L19 10.5L24.5 18.5" />
              <line x1="2.5" y1="21.5" x2="25.5" y2="21.5" />
            </svg>
          </motion.button>

          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const showDot = item.id === 'focus' && focusTimer.running;
            return (
              <motion.button
                key={item.id}
                whileTap={{ scale: 0.96 }}
                onClick={() => handleSelect(item.id)}
                className={`relative flex w-full flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 px-1 transition-colors ${
                  active ? 'text-[#f3f1ec]' : 'text-[#a3a097] hover:text-[#f3f1ec]'
                }`}
              >
                {active && (
                  <>
                    <motion.span
                      layoutId="rail-active-bg"
                      transition={INDICATOR_SPRING}
                      className="absolute inset-0 rounded-xl bg-white/[0.08]"
                    />
                    <motion.span
                      layoutId="rail-active-bar"
                      transition={INDICATOR_SPRING}
                      className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[2px] rounded-full bg-[#e8b86d]"
                    />
                  </>
                )}
                <Icon
                  className={`relative z-10 h-5 w-5 ${active ? 'text-[#e8b86d]' : ''}`}
                  strokeWidth={active ? 2 : 1.7}
                />
                <span className="relative z-10 text-[12px] font-medium leading-none">{item.label}</span>
                {showDot && (
                  <span className="absolute right-2.5 top-2 z-10 h-1.5 w-1.5 rounded-full bg-[#e8b86d]" />
                )}
              </motion.button>
            );
          })}
        </div>

        <div className="flex flex-col items-center gap-2.5 w-full">
          <div
            title={syncMode === 'd1' ? 'Synced with Cloudflare D1' : 'Local preview storage'}
            className="flex flex-col items-center gap-1 py-0.5"
          >
            <span className={`h-1.5 w-1.5 rounded-full ${syncDotClass}`} />
            <span className="text-[10px] text-[#a3a097] font-medium">{syncLabel}</span>
          </div>

          <motion.button
            whileTap={{ scale: 0.96 }}
            onClick={() => handleSelect('settings')}
            className={`relative flex w-full flex-col items-center justify-center gap-1.5 rounded-xl py-2.5 px-1 transition-colors ${
              activeView === 'settings' ? 'text-[#f3f1ec]' : 'text-[#a3a097] hover:text-[#f3f1ec]'
            }`}
          >
            {activeView === 'settings' && (
              <>
                <motion.span
                  layoutId="rail-active-bg"
                  transition={INDICATOR_SPRING}
                  className="absolute inset-0 rounded-xl bg-white/[0.08]"
                />
                <motion.span
                  layoutId="rail-active-bar"
                  transition={INDICATOR_SPRING}
                  className="absolute left-0 top-1/2 -translate-y-1/2 h-5 w-[2px] rounded-full bg-[#e8b86d]"
                />
              </>
            )}
            <Settings
              className={`relative z-10 h-5 w-5 ${activeView === 'settings' ? 'text-[#e8b86d]' : ''}`}
              strokeWidth={activeView === 'settings' ? 2 : 1.7}
            />
            <span className="relative z-10 text-[12px] font-medium leading-none">Settings</span>
          </motion.button>
        </div>
      </motion.aside>

      {/* Mobile Bottom Nav with sliding layoutId highlight */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-safe pt-1">
        <div className="mx-auto flex max-w-md items-center justify-around rounded-[22px] glass-rail px-1.5 py-1.5">
          {MOBILE_MAIN.map((id) => {
            const item = PRIMARY_NAV.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activeView === id;
            return (
              <motion.button
                key={id}
                whileTap={{ scale: 0.94 }}
                onClick={() => handleSelect(id)}
                className={`relative flex min-h-[46px] min-w-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-2 transition-colors ${
                  active ? 'text-[#f3f1ec]' : 'text-[#a3a097]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-bg"
                    transition={INDICATOR_SPRING}
                    className="absolute inset-0 rounded-2xl bg-white/[0.09]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-[19px] w-[19px] ${active ? 'text-[#e8b86d]' : ''}`}
                  strokeWidth={active ? 2 : 1.7}
                />
                <span className="relative z-10 text-[10px] font-medium">{item.label}</span>
              </motion.button>
            );
          })}
          <motion.button
            whileTap={{ scale: 0.94 }}
            onClick={() => setMoreOpen((v) => !v)}
            className={`relative flex min-h-[46px] min-w-[58px] flex-col items-center justify-center gap-1 rounded-2xl px-2 transition-colors ${
              moreOpen || isSecondaryActive ? 'text-[#f3f1ec]' : 'text-[#a3a097]'
            }`}
          >
            {(moreOpen || isSecondaryActive) && (
              <motion.span
                layoutId="mobile-tab-bg"
                transition={INDICATOR_SPRING}
                className="absolute inset-0 rounded-2xl bg-white/[0.09]"
              />
            )}
            {moreOpen ? (
              <X className="relative z-10 h-[19px] w-[19px]" />
            ) : (
              <MoreHorizontal className="relative z-10 h-[19px] w-[19px]" />
            )}
            <span className="relative z-10 text-[10px] font-medium">More</span>
          </motion.button>
        </div>
      </nav>

      {/* Mobile More Drawer with silky AnimatePresence slide */}
      <AnimatePresence>
        {moreOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="md:hidden fixed inset-0 z-50 flex items-end bg-black/50"
            onClick={() => setMoreOpen(false)}
          >
            <motion.div
              initial={{ y: 40, opacity: 0.8 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.22, ease: SILK_EASE }}
              className="w-full rounded-t-[26px] glass-rail p-5 pb-8"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-white/15" />
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-medium text-[#f3f1ec]">More</span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a3a097]">
                  <span className={`h-1.5 w-1.5 rounded-full ${syncDotClass}`} />
                  {syncMode === 'd1' ? syncLabel : 'Local preview'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'goals', label: 'Goals', icon: Target },
                    { id: 'focus', label: 'Focus', icon: Timer },
                    { id: 'journal', label: 'Journal', icon: BookOpen },
                    { id: 'settings', label: 'Settings', icon: Settings },
                  ] as NavItem[]
                ).map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <motion.button
                      key={item.id}
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleSelect(item.id)}
                      className={`inner-row flex min-h-[50px] items-center gap-3 rounded-2xl px-4 text-left ${
                        active ? 'border-[#e8b86d]/40 bg-white/[0.08]' : ''
                      }`}
                    >
                      <Icon className={`h-[18px] w-[18px] ${active ? 'text-[#e8b86d]' : 'text-[#a3a097]'}`} />
                      <span className="text-sm font-medium text-[#f3f1ec]">{item.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
});

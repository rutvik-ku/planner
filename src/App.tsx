import { lazy, Suspense } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AuroraBackground } from './components/AuroraBackground';
import { Navigation } from './components/Navigation';
import { PasscodeGate } from './components/PasscodeGate';
import { SmoothScroll } from './components/SmoothScroll';
import { ToastBanner } from './components/ToastBanner';
import { AppProvider, useApp } from './context/AppContext';
import { VIEW_TRANSITION } from './lib/motion';
import { TodayView } from './views/TodayView';

// Lazy-load secondary views so Today renders instantaneously on first paint
const WeekView = lazy(() => import('./views/WeekView').then((m) => ({ default: m.WeekView })));
const GoalsView = lazy(() => import('./views/GoalsView').then((m) => ({ default: m.GoalsView })));
const HabitsView = lazy(() => import('./views/HabitsView').then((m) => ({ default: m.HabitsView })));
const WorkoutView = lazy(() => import('./views/WorkoutView').then((m) => ({ default: m.WorkoutView })));
const FocusView = lazy(() => import('./views/FocusView').then((m) => ({ default: m.FocusView })));
const JournalView = lazy(() => import('./views/JournalView').then((m) => ({ default: m.JournalView })));
const NotesView = lazy(() => import('./views/NotesView').then((m) => ({ default: m.NotesView })));
const SettingsView = lazy(() => import('./views/SettingsView').then((m) => ({ default: m.SettingsView })));

function ViewFallback() {
  return (
    <div className="mx-auto w-full max-w-[1440px] xl:w-[92%] py-10 flex items-center justify-center">
      <div className="h-5 w-5 rounded-full border-2 border-white/15 border-t-[#e8b86d] animate-spin" />
    </div>
  );
}

function AppShell() {
  const { activeView, unlocked, data } = useApp();

  if (data.settings.hasPasscode && data.settings.passcodeHash && !unlocked) {
    return (
      <>
        <AuroraBackground />
        <PasscodeGate />
        <ToastBanner />
      </>
    );
  }

  const renderView = () => {
    switch (activeView) {
      case 'today':
        return <TodayView />;
      case 'week':
        return <WeekView />;
      case 'goals':
        return <GoalsView />;
      case 'habits':
        return <HabitsView />;
      case 'workout':
        return <WorkoutView />;
      case 'focus':
        return <FocusView />;
      case 'journal':
        return <JournalView />;
      case 'notes':
        return <NotesView />;
      case 'settings':
        return <SettingsView />;
      default:
        return <TodayView />;
    }
  };

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <SmoothScroll />
      <AuroraBackground />
      <Navigation />
      <main className="relative z-10 min-h-screen px-4 pt-5 sm:px-6 md:pl-[116px] md:pr-6 md:pt-6">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeView}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={VIEW_TRANSITION}
          >
            <Suspense fallback={<ViewFallback />}>{renderView()}</Suspense>
          </motion.div>
        </AnimatePresence>
      </main>
      <ToastBanner />
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <AppShell />
      </AppProvider>
    </MotionConfig>
  );
}

export const SILK_EASE = [0.22, 1, 0.36, 1] as const;

export const INDICATOR_SPRING = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 32,
  mass: 0.9,
};

export const CHECK_SPRING = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 26,
  mass: 0.7,
};

export const VIEW_TRANSITION = {
  duration: 0.2,
  ease: SILK_EASE,
};

export const TAP_SCALE = { scale: 0.97 };

export const CARD_HOVER = {
  y: -1.5,
  transition: { duration: 0.2, ease: SILK_EASE },
};

export const DECK_STAGGER = {
  hidden: {},
  visible: {
    transition: {
      delayChildren: 0.22,
      staggerChildren: 0.09,
    },
  },
};

export const CARD_ENTRANCE = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.48, ease: SILK_EASE },
  },
};

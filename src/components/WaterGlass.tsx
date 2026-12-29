import { useId } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

interface WaterGlassProps {
  currentMl: number;
  targetMl: number;
}

/**
 * Sleek tapered frosted-glass water tumbler (~62×82px) with subtle inner rim,
 * vertical glass sheen streaks, and animated muted steel-blue liquid wave.
 */
export function WaterGlass({ currentMl, targetMl }: WaterGlassProps) {
  const uid = useId().replace(/:/g, '');
  const reduceMotion = useReducedMotion();
  const pct = Math.max(0, Math.min(1, targetMl > 0 ? currentMl / targetMl : 0));

  // Inner glass bounds in viewBox (0 0 80 104): top rim y=16, bottom floor y=91
  const topY = 17;
  const botY = 93;
  // Sit completely below the clipped floor when 0 ml so no stray liquid line shows
  const targetFillY = pct <= 0 ? botY + 8 : botY - (botY - topY) * (0.04 + pct * 0.92);

  const clipId = `${uid}-clip`;
  const glassBodyGrad = `${uid}-body`;
  const liquidGrad = `${uid}-liq`;
  const liquidTopGrad = `${uid}-liq-top`;
  const sheenLeft = `${uid}-sheen-l`;
  const sheenRight = `${uid}-sheen-r`;

  return (
    <div
      className="relative h-[76px] w-[58px] shrink-0 select-none"
      aria-label={`Water glass ${Math.round(pct * 100)}% full`}
    >
      <svg viewBox="0 0 80 104" className="h-full w-full overflow-visible">
        <defs>
          {/* Tapered tumbler inner cavity clip path */}
          <clipPath id={clipId}>
            <path d="M11 14 L69 14 L60.5 89 C60 92.6 52 95.5 40 95.5 C28 95.5 20 92.6 19.5 89 Z" />
          </clipPath>

          {/* Smoked translucent frosted glass shell */}
          <linearGradient id={glassBodyGrad} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d8e0e4" stopOpacity="0.28" />
            <stop offset="14%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="50%" stopColor="#14181b" stopOpacity="0.22" />
            <stop offset="86%" stopColor="#d8e0e4" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#e6ecef" stopOpacity="0.26" />
          </linearGradient>

          {/* Calm muted steel-blue liquid gradient (#60a5c8 -> #3c7ca0) */}
          <linearGradient id={liquidGrad} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#6eb4d6" stopOpacity="0.82" />
            <stop offset="48%" stopColor="#4f92b5" stopOpacity="0.68" />
            <stop offset="100%" stopColor="#356f90" stopOpacity="0.84" />
          </linearGradient>

          {/* Soft translucent meniscus crest */}
          <linearGradient id={liquidTopGrad} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#9cd2eb" stopOpacity="0.58" />
            <stop offset="50%" stopColor="#b5e0f4" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#88c4e2" stopOpacity="0.54" />
          </linearGradient>

          {/* Vertical glass sheen highlight streaks */}
          <linearGradient id={sheenLeft} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={sheenRight} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#e8f1f5" stopOpacity="0.26" />
          </linearGradient>
        </defs>

        {/* Back rim half ellipse for 3D depth */}
        <ellipse
          cx="40"
          cy="14"
          rx="30.5"
          ry="5.8"
          fill="rgba(255, 255, 255, 0.05)"
          stroke="rgba(235, 240, 242, 0.28)"
          strokeWidth="1.2"
        />

        {/* Glass interior shadow cavity */}
        <path
          d="M9.5 14 L70.5 14 L61.5 90 C61 94.5 52 97.5 40 97.5 C28 97.5 19 94.5 18.5 90 Z"
          fill={`url(#${glassBodyGrad})`}
        />

        {/* Animated steel-blue liquid clipped to glass cavity */}
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            initial={false}
            animate={{ y: targetFillY }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 110, damping: 18, mass: 0.9 }
            }
            style={{ opacity: pct > 0 ? 1 : 0 }}
          >
            {/* Subtle back meniscus wave for natural 3D water surface */}
            <path
              className="water-wave-back"
              d="M-80 2 Q -60 -5, -40 2 T 0 2 T 40 2 T 80 2 T 120 2 T 160 2 L160 95 L-80 95 Z"
              fill={`url(#${liquidTopGrad})`}
              opacity="0.62"
            />
            {/* Primary steel-blue liquid body with gentle sculpted wave crest */}
            <path
              className="water-wave-front"
              d="M-80 4 Q -60 12, -40 4 T 0 4 T 40 4 T 80 4 T 120 4 T 160 4 L160 95 L-80 95 Z"
              fill={`url(#${liquidGrad})`}
            />
            {/* Crisp pale top lip highlight along wave crest */}
            <path
              className="water-wave-front"
              d="M-80 4 Q -60 12, -40 4 T 0 4 T 40 4 T 80 4 T 120 4 T 160 4"
              fill="none"
              stroke="rgba(220, 242, 252, 0.62)"
              strokeWidth="1.4"
            />
          </motion.g>
        </g>

        {/* Thick frosted glass base refraction disc */}
        <ellipse
          cx="40"
          cy="91.5"
          rx="19.5"
          ry="3.6"
          fill="rgba(255, 255, 255, 0.08)"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="1"
        />

        {/* Subtle vertical glass sheen streaks */}
        <path d="M16 19 L23.5 87 L27.5 87 L21 19 Z" fill={`url(#${sheenLeft})`} opacity="0.7" />
        <path d="M56.5 87 L62.5 19 L65 19 L59 87 Z" fill={`url(#${sheenRight})`} opacity="0.85" />
        <path d="M27 22 L31.5 85 L33.5 85 L29.5 22 Z" fill="#ffffff" opacity="0.06" />

        {/* Outer tapered glass contour stroke (frosted edge, zero harsh black outline) */}
        <path
          d="M9.5 14 L18.5 90 C19 94.5 28 97.5 40 97.5 C52 97.5 61 94.5 61.5 90 L70.5 14"
          fill="none"
          stroke="rgba(235, 240, 242, 0.42)"
          strokeWidth="1.45"
          strokeLinecap="round"
        />

        {/* Inner rim ellipse highlight */}
        <ellipse
          cx="40"
          cy="14"
          rx="30.5"
          ry="5.8"
          fill="none"
          stroke="rgba(248, 250, 252, 0.52)"
          strokeWidth="1.35"
        />
        <ellipse
          cx="40"
          cy="14.3"
          rx="27.2"
          ry="4.2"
          fill="none"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth="0.9"
        />
      </svg>
    </div>
  );
}

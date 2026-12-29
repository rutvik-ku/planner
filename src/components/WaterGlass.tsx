interface WaterGlassProps {
  currentMl: number;
  targetMl: number;
}

export function WaterGlass({ currentMl, targetMl }: WaterGlassProps) {
  const pct = Math.max(0, Math.min(1, targetMl > 0 ? currentMl / targetMl : 0));
  // Glass inner bounds in viewBox (0 0 120 156)
  const topY = 20;
  const botY = 140;
  const fillHeight = (botY - topY) * pct;
  const fillY = botY - fillHeight;

  return (
    <div className="relative mx-auto flex h-[142px] w-[112px] items-center justify-center">
      {/* Subtle blue aquatic glow behind glass */}
      <div
        className="absolute inset-x-4 bottom-2 h-20 rounded-full blur-2xl transition-opacity duration-500"
        style={{
          background: 'radial-gradient(circle, rgba(56, 189, 248, 0.45), rgba(14, 165, 233, 0))',
          opacity: 0.25 + pct * 0.65,
        }}
      />
      <svg viewBox="0 0 120 156" className="relative h-full w-full overflow-visible">
        <defs>
          <clipPath id="waterGlassClip">
            <path d="M22 18 L98 18 L89 138 C88.5 142 85 144 81 144 L39 144 C35 144 31.5 142 31 138 Z" />
          </clipPath>
          <linearGradient id="liquidGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.92" />
            <stop offset="40%" stopColor="#38bdf8" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.92" />
          </linearGradient>
          <linearGradient id="glassShine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="18%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="76%" stopColor="#e0f2fe" stopOpacity="0.02" />
            <stop offset="94%" stopColor="#e0f2fe" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Glass interior background */}
        <path
          d="M20 16 L100 16 L90 139 C89.4 144 85.4 146 81 146 L39 146 C34.6 146 30.6 144 30 139 Z"
          fill="rgba(12, 34, 46, 0.42)"
        />

        {/* Animated Liquid inside clipPath */}
        <g clipPath="url(#waterGlassClip)">
          <g
            style={{
              transform: `translateY(${fillY}px)`,
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            {/* Wave meniscus */}
            <path
              className="water-wave-anim"
              d="M0 4 Q 15 -2, 30 4 T 60 4 T 90 4 T 120 4 T 150 4 T 180 4 T 210 4 T 240 4 L240 150 L0 150 Z"
              fill="url(#liquidGrad)"
            />
            {/* Top bright highlight lip */}
            <path
              className="water-wave-anim"
              d="M0 4 Q 15 -2, 30 4 T 60 4 T 90 4 T 120 4 T 150 4 T 180 4 T 210 4 T 240 4"
              fill="none"
              stroke="rgba(224, 242, 254, 0.78)"
              strokeWidth="2"
            />
            {/* Subtle bubbles */}
            <circle cx="44" cy="24" r="2.2" fill="rgba(255,255,255,0.45)" />
            <circle cx="72" cy="40" r="1.7" fill="rgba(255,255,255,0.38)" />
            <circle cx="56" cy="58" r="2.6" fill="rgba(255,255,255,0.28)" />
          </g>
        </g>

        {/* Glossy specular sheen */}
        <path
          d="M22 18 L98 18 L89 138 C88.5 142 85 144 81 144 L39 144 C35 144 31.5 142 31 138 Z"
          fill="url(#glassShine)"
        />
        {/* Crisp glass outline */}
        <path
          d="M20 16 L100 16 L90 139 C89.4 144 85.4 146 81 146 L39 146 C34.6 146 30.6 144 30 139 Z"
          fill="none"
          stroke="rgba(186, 230, 253, 0.45)"
          strokeWidth="2"
        />
        {/* Rim ellipse */}
        <ellipse
          cx="60"
          cy="16"
          rx="40"
          ry="4.5"
          fill="rgba(224, 242, 254, 0.08)"
          stroke="rgba(224, 242, 254, 0.42)"
          strokeWidth="1.4"
        />
        {/* Measurement tick marks */}
        <line x1="78" y1="50" x2="86" y2="50" stroke="rgba(224,242,254,0.3)" strokeWidth="1.2" />
        <line x1="76" y1="80" x2="84" y2="80" stroke="rgba(224,242,254,0.3)" strokeWidth="1.2" />
        <line x1="74" y1="110" x2="82" y2="110" stroke="rgba(224,242,254,0.3)" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

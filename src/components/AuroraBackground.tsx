import { memo } from 'react';
import { useApp } from '../context/AppContext';

export const AuroraBackground = memo(function AuroraBackground() {
  const { data } = useApp();
  // Very light top scrim (0.20) & gentle bottom vignette (0.55) only; zero blur or re-encoding
  const scrimBoost = (100 - Math.max(0, Math.min(100, data.settings.auroraIntensity))) / 100;
  const topAlpha = (0.2 + scrimBoost * 0.14).toFixed(2);
  const bottomAlpha = (0.55 + scrimBoost * 0.16).toFixed(2);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-[#060807]"
      aria-hidden="true"
    >
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: 'url("/background.png")',
          backgroundSize: 'cover',
          backgroundPosition: 'center 55%',
          backgroundRepeat: 'no-repeat',
        }}
      />

      <div
        className="absolute inset-0"
        style={{
          background: `linear-gradient(180deg, rgba(6, 8, 7, ${topAlpha}) 0%, rgba(6, 8, 7, 0.02) 22%, rgba(6, 8, 7, 0.02) 60%, rgba(6, 8, 7, 0.24) 80%, rgba(6, 8, 7, ${bottomAlpha}) 100%)`,
        }}
      />
    </div>
  );
});

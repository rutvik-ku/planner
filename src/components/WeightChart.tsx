import type { UnitSystem, WeightLog } from '../types';
import { formatMonthDay } from '../lib/date';
import { weightUnitLabel, weightValue } from '../lib/units';

interface WeightChartProps {
  logs: WeightLog[];
  goalKg?: number;
  unit: UnitSystem;
}

export function WeightChart({ logs, goalKg = 60, unit }: WeightChartProps) {
  if (logs.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-slate-400">
        No weigh-ins logged yet.
      </div>
    );
  }

  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const vals = sorted.map((l) => weightValue(l.weightKg, unit));
  const goalVal = weightValue(goalKg, unit);
  const minV = Math.floor(Math.min(...vals) - 1);
  const maxV = Math.ceil(Math.max(...vals, Math.min(goalVal, Math.max(...vals) + 2)) + 0.5);
  const range = Math.max(1, maxV - minV);

  const W = 520;
  const H = 175;
  const padL = 42;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (i: number) => (sorted.length === 1 ? padL + plotW / 2 : padL + (i / (sorted.length - 1)) * plotW);
  const yOf = (v: number) => padT + (1 - (v - minV) / range) * plotH;

  const pts = sorted.map((l, i) => ({
    x: xOf(i),
    y: yOf(vals[i]),
    label: formatMonthDay(l.date),
    val: vals[i],
  }));

  const lineD = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)} ${(H - padB).toFixed(1)} L ${pts[0].x.toFixed(1)} ${(H - padB).toFixed(1)} Z`;

  return (
    <div className="w-full overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[300px]">
        <defs>
          <linearGradient id="wtArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e8b86d" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#e8b86d" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        {[0, 0.5, 1].map((t) => {
          const val = minV + t * range;
          const y = yOf(val);
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.09)" strokeDasharray="3 4" />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#a3a097"
                className="tabular-nums"
              >
                {val.toFixed(0)}
              </text>
            </g>
          );
        })}

        {/* Goal target line if inside range */}
        {goalVal <= maxV && goalVal >= minV && (
          <g>
            <line
              x1={padL}
              y1={yOf(goalVal)}
              x2={W - padR}
              y2={yOf(goalVal)}
              stroke="#e8b86d"
              strokeDasharray="5 5"
              strokeOpacity="0.55"
            />
            <text
              x={W - padR}
              y={yOf(goalVal) - 5}
              textAnchor="end"
              fontSize="10"
              fill="#e8b86d"
            >
              Goal {goalVal} {weightUnitLabel(unit)}
            </text>
          </g>
        )}

        <path d={areaD} fill="url(#wtArea)" />
        <path d={lineD} fill="none" stroke="#e8b86d" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

        {pts.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="#0a0b0a" stroke="#e8b86d" strokeWidth="2" />
            <text
              x={p.x}
              y={p.y - 10}
              textAnchor="middle"
              fontSize="10"
              fill="#f3f1ec"
              className="tabular-nums font-medium"
            >
              {p.val}
            </text>
            {(idx === 0 || idx === pts.length - 1 || sorted.length <= 7 || idx % Math.ceil(sorted.length / 5) === 0) && (
              <text x={p.x} y={H - 8} textAnchor="middle" fontSize="10" fill="#94a3b8">
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

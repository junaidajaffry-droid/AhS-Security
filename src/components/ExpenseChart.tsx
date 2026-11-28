import { useState } from 'react';
import { MONTHLY_EXPENSES } from '../data/seedData';
import { formatGBP } from '../utils/operations';

export function ExpenseChart() {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const W = 620;
  const H = 260;
  const padL = 50;
  const padR = 16;
  const padT = 16;
  const padB = 46;
  const min = 2000;
  const max = 10000;

  const getX = (i: number) =>
    padL + (i / (MONTHLY_EXPENSES.length - 1)) * (W - padL - padR);
  const getY = (v: number) =>
    padT + (1 - (v - min) / (max - min)) * (H - padT - padB);

  let pathD = `M ${getX(0)} ${getY(MONTHLY_EXPENSES[0].amount)}`;
  for (let i = 1; i < MONTHLY_EXPENSES.length; i++) {
    const cx = (getX(i - 1) + getX(i)) / 2;
    pathD += ` C ${cx} ${getY(MONTHLY_EXPENSES[i - 1].amount)}, ${cx} ${getY(
      MONTHLY_EXPENSES[i].amount
    )}, ${getX(i)} ${getY(MONTHLY_EXPENSES[i].amount)}`;
  }

  const areaD = `${pathD} L ${getX(MONTHLY_EXPENSES.length - 1)} ${H - padB} L ${getX(
    0
  )} ${H - padB} Z`;

  const gridValues = [2000, 4000, 6000, 8000, 10000];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-[250px] block overflow-visible"
        role="img"
        aria-label="2026 monthly expense overview chart"
      >
        <defs>
          <linearGradient id="expenseFill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </linearGradient>
        </defs>

        {gridValues.map((val) => (
          <g key={val}>
            <line
              x1={padL}
              x2={W - padR}
              y1={getY(val)}
              y2={getY(val)}
              stroke="#E2E8F0"
              strokeDasharray="3 3"
            />
            <text
              x={padL - 8}
              y={getY(val) + 4}
              textAnchor="end"
              className="fill-slate-500 text-[11px] font-mono tabular-nums"
            >
              £{(val / 1000).toFixed(0)}k
            </text>
          </g>
        ))}

        <path d={areaD} fill="url(#expenseFill)" />
        <path d={pathD} fill="none" stroke="#F97316" strokeWidth="2.8" />

        {MONTHLY_EXPENSES.map((item, i) => {
          const cx = getX(i);
          const cy = getY(item.amount);
          const isHovered = hoveredIdx === i;
          return (
            <g
              key={item.month}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <circle cx={cx} cy={cy} r={14} fill="transparent" />
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                fill="#FFFFFF"
                stroke="#EA580C"
                strokeWidth={isHovered ? 2.8 : 2.2}
              />
              <text
                transform={`translate(${cx}, ${H - padB + 16}) rotate(-35)`}
                textAnchor="end"
                className="fill-slate-500 text-[10px]"
              >
                {item.month}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && (
        <div
          className="tactile-panel pointer-events-none absolute top-2 right-2 rounded-xl px-3 py-1.5 text-xs text-[#111827] tabular-nums"
          aria-live="polite"
        >
          <span className="text-slate-600 mr-2">
            {MONTHLY_EXPENSES[hoveredIdx].month}
          </span>
          <span className="font-mono font-bold text-orange-700">
            {formatGBP(MONTHLY_EXPENSES[hoveredIdx].amount)}
          </span>
        </div>
      )}
    </div>
  );
}

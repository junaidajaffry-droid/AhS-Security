import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

export type StatusTone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  solid?: boolean;
}

const TONE_STYLES: Record<StatusTone, string> = {
  ok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  warn: 'bg-amber-50 text-amber-800 border-amber-200',
  bad: 'bg-rose-50 text-rose-800 border-rose-200',
  info: 'bg-orange-50 text-orange-800 border-orange-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
};

const SOLID_STYLES: Record<StatusTone, string> = {
  ok: 'bg-emerald-600 text-white border-emerald-700 shadow-[0_4px_10px_rgba(16,185,129,0.25)]',
  warn: 'bg-amber-500 text-slate-950 border-amber-600 shadow-[0_4px_10px_rgba(245,158,11,0.25)]',
  bad: 'bg-rose-600 text-white border-rose-700 shadow-[0_4px_10px_rgba(239,68,68,0.28)]',
  info: 'bg-orange-500 text-white border-orange-600 shadow-[0_4px_10px_rgba(249,115,22,0.28)]',
  neutral: 'bg-slate-800 text-white border-slate-900',
};

export function StatusBadge({ label, tone, solid = false }: StatusBadgeProps) {
  const Icon =
    tone === 'ok'
      ? CheckCircle2
      : tone === 'warn'
        ? AlertTriangle
        : tone === 'bad'
          ? XCircle
          : tone === 'info'
            ? Info
            : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
        solid ? SOLID_STYLES[tone] : TONE_STYLES[tone]
      }`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

import { AlertTriangle, CheckCircle2, Clock, Info, XCircle } from 'lucide-react';

export type StatusTone = 'ok' | 'warn' | 'bad' | 'info' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone: StatusTone;
  solid?: boolean;
}

const TONE_STYLES: Record<StatusTone, string> = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warn: 'bg-amber-50 text-amber-800 border-amber-200',
  bad: 'bg-red-50 text-red-700 border-red-200',
  info: 'bg-sky-50 text-sky-700 border-sky-200',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
};

const SOLID_STYLES: Record<StatusTone, string> = {
  ok: 'bg-emerald-600 text-white border-emerald-600',
  warn: 'bg-amber-600 text-white border-amber-600',
  bad: 'bg-red-600 text-white border-red-600',
  info: 'bg-sky-600 text-white border-sky-600',
  neutral: 'bg-slate-700 text-white border-slate-700',
};

export function StatusBadge({ label, tone, solid = false }: StatusBadgeProps) {
  const Icon =
    tone === 'ok'
      ? CheckCircle2
      : tone === 'warn'
        ? Clock
        : tone === 'bad'
          ? XCircle
          : tone === 'info'
            ? Info
            : AlertTriangle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
        solid ? SOLID_STYLES[tone] : TONE_STYLES[tone]
      }`}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

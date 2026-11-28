interface TactileToggleProps {
  checked: boolean;
  onChange: (nextValue: boolean) => void;
  label: string;
  compact?: boolean;
  ariaLabel?: string;
}

export function TactileToggle({
  checked,
  onChange,
  label,
  compact = false,
  ariaLabel,
}: TactileToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel ?? label}
      onClick={() => onChange(!checked)}
      className={`group inline-flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-all whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 active:translate-y-[1px] ${
        checked
          ? 'border-orange-300 bg-orange-50/90 text-orange-950 shadow-[0_6px_16px_-6px_rgba(249,115,22,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]'
          : 'border-slate-200 bg-slate-100/90 text-slate-700 shadow-[inset_0_2px_5px_rgba(15,23,42,0.06)] hover:border-slate-300 hover:bg-white'
      } ${compact ? 'px-2.5 text-xs' : 'text-xs'}`}
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-all ${
          checked
            ? 'border-orange-600 bg-gradient-to-b from-orange-400 to-orange-600 shadow-[0_2px_8px_rgba(234,88,12,0.35),inset_0_1px_1px_rgba(255,255,255,0.45)]'
            : 'border-slate-300 bg-slate-300/85 shadow-[inset_0_2px_4px_rgba(15,23,42,0.16)]'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow-[0_2px_5px_rgba(15,23,42,0.28)] transition-transform duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </span>
      <span className="font-semibold tracking-tight">{label}</span>
    </button>
  );
}

import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Clock,
  FileText,
  PoundSterling,
  RotateCcw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { PERF_BY_RANGE, TODAY_ISO } from '../data/seedData';
import type {
  AttentionItem,
  ClientAccount,
  ComplaintRecord,
  ContractRecord,
  IncidentRecord,
  LeaveRecord,
  NavSection,
  Officer,
  RosterShift,
} from '../types/security';
import {
  addDaysIso,
  formatDateGB,
  formatGBP,
  getSiaStatus,
} from '../utils/operations';
import { ExpenseChart } from './ExpenseChart';
import { StatusBadge } from './StatusBadge';

interface DashboardViewProps {
  officers: Officer[];
  clients: ClientAccount[];
  shifts: RosterShift[];
  leaves: LeaveRecord[];
  incidents: IncidentRecord[];
  complaints: ComplaintRecord[];
  contracts: ContractRecord[];
  attentionItems: AttentionItem[];
  onNavigate: (section: NavSection) => void;
  onSelectOfficer: (officerId: string) => void;
  onSelectShift: (shift: RosterShift) => void;
  onReviewAttention: (item: AttentionItem) => void;
}

export function DashboardView({
  officers,
  clients,
  shifts,
  leaves,
  incidents,
  complaints,
  contracts,
  attentionItems,
  onNavigate,
  onSelectOfficer,
  onSelectShift,
  onReviewAttention,
}: DashboardViewProps) {
  const [range, setRange] = useState<7 | 30 | 90>(30);
  const perf = PERF_BY_RANGE[range];

  const todayShifts = shifts.filter((s) => s.date === TODAY_ISO);
  const onDutyCount = todayShifts.filter((s) => s.status === 'On duty').length;

  const tomorrowIso = addDaysIso(TODAY_ISO, 1);
  const upcomingLeaves = leaves.filter(
    (l) =>
      (l.startDate <= TODAY_ISO && l.endDate >= TODAY_ISO) ||
      l.startDate === tomorrowIso
  );

  // Ending soon: SIA licences or certifications expiring within 30 days
  const endingSoonItems = officers
    .flatMap((officer) => {
      const items: {
        key: string;
        officerId: string;
        title: string;
        subtitle: string;
        days: number;
      }[] = [];

      const sia = getSiaStatus(officer.sia.expiryDate, TODAY_ISO);
      if (sia.daysRemaining <= 30) {
        items.push({
          key: `sia-${officer.id}`,
          officerId: officer.id,
          title: `SIA licence · ${officer.name}`,
          subtitle:
            sia.daysRemaining < 0
              ? `Expired ${formatDateGB(officer.sia.expiryDate)}`
              : `Expires ${formatDateGB(officer.sia.expiryDate)}`,
          days: sia.daysRemaining,
        });
      }

      for (const cert of officer.certifications) {
        const certStatus = getSiaStatus(cert.expiryDate, TODAY_ISO);
        if (certStatus.daysRemaining <= 30) {
          items.push({
            key: `cert-${cert.id}`,
            officerId: officer.id,
            title: `${cert.name} · ${officer.name}`,
            subtitle: `Expires ${formatDateGB(cert.expiryDate)}`,
            days: certStatus.daysRemaining,
          });
        }
      }
      return items;
    })
    .sort((a, b) => a.days - b.days);

  const activeOfficers = officers.filter((o) => o.status === 'Active').length;
  const inactiveOfficers = officers.length - activeOfficers;
  const maxClientHours = Math.max(...clients.map((c) => c.hours30d), 1);
  const openShiftsCount = shifts.filter((s) => s.status === 'Open').length;

  const officerMap = new Map(officers.map((o) => [o.id, o]));

  const hour = new Date().getHours();
  const greetingPart =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const todayLabel = new Date().toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-5">
      {/* Breadcrumb bar */}
      <div className="tactile-panel flex items-center justify-between rounded-2xl px-5 py-3.5">
        <h1 className="font-display text-base font-bold text-[#111827]">Control Overview</h1>
        <span className="text-xs font-medium text-slate-500">
          24/7 UK Control Room · Operations Summary
        </span>
      </div>

      {/* Greeting & Date Range */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#111827]">
            {greetingPart}, Admin
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">{todayLabel}</p>
        </div>

        <div className="tactile-well inline-flex rounded-xl p-1">
          {([7, 30, 90] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setRange(days)}
              className={`min-h-[44px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                range === days
                  ? 'bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_3px_10px_rgba(234,88,12,0.3)]'
                  : 'text-slate-600 hover:text-[#111827] hover:bg-white/70'
              }`}
            >
              Last {days} days
            </button>
          ))}
        </div>
      </div>

      {/* Needs Your Attention */}
      <section aria-labelledby="attn-heading">
        <div
          id="attn-heading"
          className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500"
        >
          Needs your attention
        </div>
        <div className="tactile-panel rounded-2xl p-4">
          {attentionItems.length === 0 ? (
            <div className="py-4 text-center text-sm text-slate-500">
              All licences, shifts, and invoices are up to date.
            </div>
          ) : (
            <div className="space-y-2.5">
              {attentionItems.map((item) => (
                <div
                  key={item.id}
                  className="tactile-well flex flex-wrap items-center justify-between gap-3 rounded-xl px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-sm font-bold ${
                        item.severity === 'bad'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : 'border-orange-200 bg-orange-50 text-orange-700'
                      }`}
                    >
                      {item.severity === 'bad' ? '!' : 'i'}
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111827] truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-600 truncate">{item.subtitle}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReviewAttention(item)}
                    className="btn-tactile rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                  >
                    Review
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Performance KPIs */}
      <section aria-labelledby="perf-heading">
        <div
          id="perf-heading"
          className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500"
        >
          Performance · last {range} days
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Hours worked</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {perf.hours.toLocaleString('en-GB')} h
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">{perf.hoursSub}</div>
          </div>

          <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <PoundSterling className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Payments received</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {formatGBP(perf.pay)}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs font-semibold text-emerald-700">{perf.paySub}</div>
          </div>

          <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Incidents</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {perf.inc}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">{perf.incSub}</div>
          </div>

          <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-700">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Money owed to you</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {formatGBP(perf.owed)}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs font-semibold text-rose-700">{perf.owedSub}</div>
          </div>
        </div>
      </section>

      {/* Today's Roster & Ending Soon */}
      <section aria-labelledby="today-heading">
        <div
          id="today-heading"
          className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 tabular-nums"
        >
          Today · {onDutyCount} of {todayShifts.length} shifts on duty now
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="tactile-panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111827]">
                <CalendarDays className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <span>Today&apos;s Roster</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('roster')}
                className="btn-tactile rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                Open Roster
              </button>
            </div>

            <div className="divide-y divide-slate-200/80">
              {todayShifts.map((shift) => {
                const officer = shift.officerId ? officerMap.get(shift.officerId) : undefined;
                return (
                  <div
                    key={shift.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      {officer ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(officer.id)}
                          className="text-sm font-semibold text-[#111827] hover:text-orange-700 hover:underline text-left truncate block"
                        >
                          {officer.name}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSelectShift(shift)}
                          className="text-sm font-semibold text-rose-700 hover:underline text-left truncate block"
                        >
                          Open shift · Assign officer
                        </button>
                      )}
                      <div className="text-xs text-slate-500 truncate">
                        {shift.site} ·{' '}
                        <span className="font-mono tabular-nums">
                          {shift.startTime}–{shift.endTime}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectShift(shift)}
                      className="shrink-0 min-h-[44px] inline-flex items-center"
                    >
                      <StatusBadge
                        label={shift.status}
                        tone={
                          shift.status === 'On duty'
                            ? 'ok'
                            : shift.status === 'Open'
                              ? 'bad'
                              : 'info'
                        }
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="tactile-panel rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200/80">
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111827]">
                <ShieldAlert className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>Compliance Ending Soon</span>
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('staff')}
                className="btn-tactile rounded-xl px-3 py-1.5 text-xs font-semibold"
              >
                Staff Directory
              </button>
            </div>

            {endingSoonItems.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-500">
                No SIA licences or trainings expiring within 30 days.
              </div>
            ) : (
              <div className="divide-y divide-slate-200/80">
                {endingSoonItems.map((item) => (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectOfficer(item.officerId)}
                        className="text-sm font-semibold text-[#111827] hover:text-orange-700 hover:underline text-left truncate block"
                      >
                        {item.title}
                      </button>
                      <div className="text-xs text-slate-500">{item.subtitle}</div>
                    </div>
                    <StatusBadge
                      label={item.days < 0 ? `${Math.abs(item.days)}d overdue` : `${item.days} days`}
                      tone={item.days <= 7 ? 'bad' : 'warn'}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Busiest Clients & Recent Incidents */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="tactile-panel rounded-2xl p-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111827]">
              <Building2 className="h-4 w-4 text-orange-600" aria-hidden="true" />
              <span>Busiest Clients · Last 30 Days</span>
            </h3>
          </div>
          <div className="mt-3 space-y-3">
            {clients.map((c) => {
              const pct = Math.round((c.hours30d / maxClientHours) * 100);
              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span>
                      <strong className="font-semibold text-[#111827]">{c.name}</strong>{' '}
                      <span className="font-mono text-slate-500">{c.ref}</span>
                    </span>
                    <span className="font-mono font-semibold text-orange-700 tabular-nums">
                      {c.hours30d} h
                    </span>
                  </div>
                  <div className="tactile-well h-2.5 w-full rounded-full overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-orange-500 to-amber-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="tactile-panel rounded-2xl p-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-[#111827]">
              <AlertTriangle className="h-4 w-4 text-rose-600" aria-hidden="true" />
              <span>Recent Incidents</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('incident')}
              className="btn-tactile rounded-xl px-3 py-1.5 text-xs font-semibold"
            >
              All Incidents
            </button>
          </div>
          <div className="divide-y divide-slate-200/80">
            {incidents.slice(0, 4).map((inc) => {
              const reporter = officerMap.get(inc.reportedByOfficerId);
              return (
                <div
                  key={inc.id}
                  className="flex items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111827] truncate">
                      {inc.type}
                    </div>
                    <div className="text-xs text-slate-500 truncate">
                      {inc.site} ·{' '}
                      {reporter ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(reporter.id)}
                          className="text-orange-700 hover:underline font-medium"
                        >
                          {reporter.name}
                        </button>
                      ) : (
                        'Officer'
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs text-slate-500">{inc.ref}</span>
                    <StatusBadge
                      label={inc.severity}
                      tone={
                        inc.severity === 'High'
                          ? 'bad'
                          : inc.severity === 'Medium'
                            ? 'warn'
                            : 'ok'
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Overview Strip */}
      <section aria-labelledby="ov-heading">
        <div
          id="ov-heading"
          className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500"
        >
          Overview
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('staff')}
            className="tactile-panel tactile-card-3d min-h-[44px] rounded-2xl p-4 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                <Users className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Total Officers</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {officers.length}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">
              Active: <strong className="text-[#111827]">{activeOfficers}</strong> · Inactive:{' '}
              <strong className="text-[#111827]">{inactiveOfficers}</strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('roster')}
            className="tactile-panel tactile-card-3d min-h-[44px] rounded-2xl p-4 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-200 bg-orange-50 text-orange-600">
                <CalendarDays className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Roster Shifts</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {shifts.length}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">
              Open cover needed:{' '}
              <strong className={openShiftsCount > 0 ? 'text-rose-700' : 'text-[#111827]'}>
                {openShiftsCount}
              </strong>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('leave')}
            className="tactile-panel tactile-card-3d min-h-[44px] rounded-2xl p-4 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700">
                <RotateCcw className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Active Leaves</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {leaves.length}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">
              Today &amp; Tomorrow:{' '}
              <strong className="text-[#111827]">{upcomingLeaves.length}</strong>
            </div>
          </button>

          <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
                <FileText className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Contracts</div>
                <div className="font-display text-2xl font-extrabold text-[#111827] tabular-nums">
                  {contracts.length}
                </div>
              </div>
            </div>
            <div className="mt-2.5 text-xs text-slate-600">
              Expiring soon:{' '}
              <strong className="text-[#111827]">
                {contracts.filter((c) => c.status === 'Expiring').length}
              </strong>{' '}
              · Running:{' '}
              <strong className="text-[#111827]">
                {contracts.filter((c) => c.status === 'Running').length}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Operational Tables & Expense Chart */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="tactile-panel rounded-2xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <h3 className="font-display text-sm font-bold text-[#111827]">
                Today &amp; Tomorrow Leaves
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('leave')}
                className="min-h-[44px] inline-flex items-center px-2 text-xs font-semibold text-orange-700 hover:underline"
              >
                Manage Leave
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-3">Officer</th>
                    <th className="py-2.5 pr-3">Start</th>
                    <th className="py-2.5 pr-3">End</th>
                    <th className="py-2.5">When</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {upcomingLeaves.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-4 text-center text-slate-500">
                        No leaves scheduled for today or tomorrow.
                      </td>
                    </tr>
                  ) : (
                    upcomingLeaves.map((lv) => {
                      const off = officerMap.get(lv.officerId);
                      const isToday = lv.startDate <= TODAY_ISO && lv.endDate >= TODAY_ISO;
                      return (
                        <tr key={lv.id} className="hover:bg-slate-50">
                          <td className="py-2.5 pr-3 font-semibold text-[#111827]">
                            {off ? (
                              <button
                                type="button"
                                onClick={() => onSelectOfficer(off.id)}
                                className="hover:text-orange-700 hover:underline"
                              >
                                {off.name}
                              </button>
                            ) : (
                              'Officer'
                            )}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                            {formatDateGB(lv.startDate)}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                            {formatDateGB(lv.endDate)}
                          </td>
                          <td className="py-2.5">
                            <StatusBadge
                              label={isToday ? 'Today' : 'Tomorrow'}
                              tone={isToday ? 'bad' : 'info'}
                              solid={isToday}
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="tactile-panel rounded-2xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <h3 className="font-display text-sm font-bold text-[#111827]">
                Contract Expiry Overview
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-3">Contract</th>
                    <th className="py-2.5 pr-3">Client</th>
                    <th className="py-2.5 pr-3">End date</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {contracts.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#111827]">
                        {c.contractNo}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600">{c.client}</td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                        {formatDateGB(c.endDate)}
                      </td>
                      <td className="py-2.5">
                        <StatusBadge
                          label={c.status}
                          tone={c.status === 'Expiring' ? 'warn' : 'ok'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="tactile-panel rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
            <div>
              <h3 className="font-display text-sm font-bold text-[#111827]">Analysis Report</h3>
              <p className="text-xs text-slate-500">Expense overview · 2026</p>
            </div>
            <span className="text-xs font-medium text-slate-500">Hover points for exact GBP</span>
          </div>
          <div className="pt-4">
            <ExpenseChart />
          </div>
        </div>
      </div>

      {/* Today Complaints */}
      <div className="tactile-panel rounded-2xl p-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
          <h3 className="font-display text-sm font-bold text-[#111827]">Today Complaints</h3>
          <button
            type="button"
            onClick={() => onNavigate('complainant')}
            className="min-h-[44px] inline-flex items-center px-2 text-xs font-semibold text-orange-700 hover:underline"
          >
            View All
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Title</th>
                <th className="py-2.5 pr-3">Reported by</th>
                <th className="py-2.5 pr-3">Officer</th>
                <th className="py-2.5 pr-3">Priority</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {complaints.map((cmp) => (
                <tr key={cmp.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-semibold text-[#111827]">{cmp.title}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{cmp.reportedBy}</td>
                  <td className="py-2.5 pr-3">
                    {cmp.againstOfficerId ? (
                      <button
                        type="button"
                        onClick={() => onSelectOfficer(cmp.againstOfficerId!)}
                        className="font-medium text-orange-700 hover:underline"
                      >
                        {cmp.againstName}
                      </button>
                    ) : (
                      <span className="text-slate-600">{cmp.againstName}</span>
                    )}
                  </td>
                  <td className="py-2.5 pr-3">
                    <StatusBadge
                      label={cmp.priority}
                      tone={cmp.priority === 'High' ? 'bad' : 'warn'}
                    />
                  </td>
                  <td className="py-2.5">
                    <StatusBadge
                      label={cmp.status}
                      tone={cmp.status === 'Closed' ? 'ok' : 'info'}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

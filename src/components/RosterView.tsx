import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  Search,
  Sun,
  Video,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { ALL_SITES, TODAY_ISO } from '../data/seedData';
import type { LeaveRecord, Officer, RosterShift, ShiftType } from '../types/security';
import {
  addDaysIso,
  calculateOfficerRosterStats,
  calculateShiftHours,
  formatDateGB,
  formatShortDayGB,
  getInitials,
  getMondayOfWeek,
  getWeekDays,
  isOfficerOnLeave,
  parseIsoDate,
  toIsoDate,
} from '../utils/operations';
import { StatusBadge } from './StatusBadge';

type RosterMode = 'matrix' | 'month' | 'list';

interface RosterViewProps {
  officers: Officer[];
  shifts: RosterShift[];
  leaves: LeaveRecord[];
  initialSiteFilter?: string;
  onSelectOfficer: (officerId: string) => void;
  onSelectShift: (shift: RosterShift) => void;
  onCreateShift: (prefill?: { officerId?: string | null; date?: string; site?: string }) => void;
  onStartVideoCall?: (officer: Officer) => void;
}

export function RosterView({
  officers,
  shifts,
  leaves,
  initialSiteFilter = 'ALL',
  onSelectOfficer,
  onSelectShift,
  onCreateShift,
  onStartVideoCall,
}: RosterViewProps) {
  const [mode, setMode] = useState<RosterMode>('matrix');
  const [anchorIso, setAnchorIso] = useState<string>(TODAY_ISO);
  const [siteFilter, setSiteFilter] = useState<string>(initialSiteFilter);
  const [typeFilter, setTypeFilter] = useState<'ALL' | ShiftType | 'OPEN'>('ALL');
  const [officerSearch, setOfficerSearch] = useState('');

  const weekMonday = getMondayOfWeek(anchorIso);
  const weekDays = useMemo(() => getWeekDays(weekMonday), [weekMonday]);
  const weekSunday = weekDays[6];

  const anchorDate = parseIsoDate(anchorIso);
  const currentMonth = anchorDate.getMonth();
  const currentYear = anchorDate.getFullYear();

  const filteredShifts = useMemo(() => {
    return shifts.filter((s) => {
      if (siteFilter !== 'ALL' && s.site !== siteFilter) return false;
      if (typeFilter === 'OPEN' && s.status !== 'Open') return false;
      if ((typeFilter === 'Day' || typeFilter === 'Night') && s.shiftType !== typeFilter)
        return false;
      return true;
    });
  }, [shifts, siteFilter, typeFilter]);

  const activeOfficers = useMemo(() => {
    const q = officerSearch.trim().toLowerCase();
    return officers.filter((o) => {
      if (o.status !== 'Active') return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.employeeCode.toLowerCase().includes(q) ||
        o.primarySite.toLowerCase().includes(q)
      );
    });
  }, [officers, officerSearch]);

  const weekShifts = useMemo(
    () => filteredShifts.filter((s) => s.date >= weekMonday && s.date <= weekSunday),
    [filteredShifts, weekMonday, weekSunday]
  );

  const openWeekShifts = weekShifts.filter((s) => s.status === 'Open');
  const totalWeekHours = Math.round(
    weekShifts.reduce((sum, s) => sum + calculateShiftHours(s.startTime, s.endTime), 0)
  );
  const onLeaveThisWeek = officers.filter((o) =>
    weekDays.some((d) => isOfficerOnLeave(leaves, o.id, d))
  ).length;

  const officerMap = useMemo(
    () => new Map(officers.map((o) => [o.id, o])),
    [officers]
  );

  const stepPeriod = (dir: -1 | 1) => {
    if (mode === 'matrix') {
      setAnchorIso(addDaysIso(anchorIso, dir * 7));
    } else {
      const next = new Date(currentYear, currentMonth + dir, 1);
      setAnchorIso(toIsoDate(next));
    }
  };

  const monthCells = useMemo(() => {
    const first = new Date(currentYear, currentMonth, 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(start.getDate() - offset);
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return {
        iso: toIsoDate(d),
        dayNum: d.getDate(),
        inMonth: d.getMonth() === currentMonth,
      };
    });
  }, [currentMonth, currentYear]);

  const periodLabel =
    mode === 'matrix'
      ? `${formatDateGB(weekMonday)} – ${formatDateGB(weekSunday)}`
      : anchorDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="tactile-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#111827]">
            Security Roster &amp; Scheduling
          </h1>
          <p className="text-xs text-slate-600">
            Assign guards to posts, fill open shifts, and inspect officer weekly hours
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            onCreateShift({
              date: TODAY_ISO,
              site: siteFilter !== 'ALL' ? siteFilter : undefined,
            })
          }
          className="btn-tactile-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Assign Shift</span>
        </button>
      </div>

      {/* Summary KPI Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="tactile-panel tactile-card-3d rounded-2xl px-4 py-3.5">
          <div className="text-xs text-slate-500">Shifts This Week</div>
          <div className="mt-1 font-display text-xl font-extrabold text-[#111827] tabular-nums">
            {weekShifts.length}
          </div>
        </div>
        <div className="tactile-panel tactile-card-3d rounded-2xl px-4 py-3.5">
          <div className="text-xs text-slate-500">Rostered Hours</div>
          <div className="mt-1 font-display text-xl font-extrabold text-orange-700 tabular-nums">
            {totalWeekHours} h
          </div>
        </div>
        <div className="tactile-panel tactile-card-3d rounded-2xl px-4 py-3.5">
          <div className="text-xs text-slate-500">Open Shifts (Cover Needed)</div>
          <div
            className={`mt-1 font-display text-xl font-extrabold tabular-nums ${
              openWeekShifts.length > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {openWeekShifts.length}
          </div>
        </div>
        <div className="tactile-panel tactile-card-3d rounded-2xl px-4 py-3.5">
          <div className="text-xs text-slate-500">Officers With Leave</div>
          <div className="mt-1 font-display text-xl font-extrabold text-amber-700 tabular-nums">
            {onLeaveThisWeek}
          </div>
        </div>
      </div>

      {/* Toolbar & Roster Board */}
      <div className="tactile-panel rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="tactile-well inline-flex rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => stepPeriod(-1)}
                aria-label="Previous period"
                className="grid h-11 w-11 place-items-center text-slate-600 hover:bg-white hover:text-orange-700"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setAnchorIso(TODAY_ISO)}
                className="border-x border-slate-200 px-3.5 min-h-[44px] text-xs font-semibold text-[#111827] hover:bg-white"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => stepPeriod(1)}
                aria-label="Next period"
                className="grid h-11 w-11 place-items-center text-slate-600 hover:bg-white hover:text-orange-700"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <span className="font-display text-sm font-bold text-[#111827] px-1.5 tabular-nums">
              {periodLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={officerSearch}
                onChange={(e) => setOfficerSearch(e.target.value)}
                placeholder="Filter officer..."
                aria-label="Filter roster by officer"
                className="tactile-well min-h-[44px] rounded-xl py-2 pl-8 pr-3 text-xs text-[#111827] placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              aria-label="Filter roster by site"
              className="tactile-well min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-[#111827] focus:border-orange-400 focus:bg-white focus:outline-none"
            >
              <option value="ALL" className="bg-white text-[#111827]">
                All Sites
              </option>
              {ALL_SITES.map((s) => (
                <option key={s} value={s} className="bg-white text-[#111827]">
                  {s}
                </option>
              ))}
            </select>

            <div className="tactile-well inline-flex rounded-xl p-1">
              {(['ALL', 'Day', 'Night', 'OPEN'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === t
                      ? 'bg-white border border-orange-200 text-orange-800 shadow-xs'
                      : 'text-slate-600 hover:text-[#111827]'
                  }`}
                >
                  {t === 'ALL' ? 'All' : t === 'OPEN' ? 'Open' : t}
                </button>
              ))}
            </div>

            <div className="tactile-well inline-flex rounded-xl p-1">
              {(
                [
                  { id: 'matrix', label: 'Weekly Roster' },
                  { id: 'month', label: 'Month' },
                  { id: 'list', label: 'Shift List' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMode(tab.id)}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    mode === tab.id
                      ? 'bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_3px_10px_rgba(234,88,12,0.3)]'
                      : 'text-slate-600 hover:text-[#111827]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* WEEKLY ROSTER MATRIX */}
        {mode === 'matrix' && (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
            <table className="w-full min-w-[780px] xl:table-fixed border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="w-56 px-3 py-3 font-bold uppercase tracking-wider text-slate-500">
                    Officer / Post
                  </th>
                  {weekDays.map((dayIso) => {
                    const { weekday, dayNum, month } = formatShortDayGB(dayIso);
                    const isToday = dayIso === TODAY_ISO;
                    return (
                      <th
                        key={dayIso}
                        className={`px-1.5 py-2.5 text-center border-l border-slate-200 ${
                          isToday ? 'bg-orange-50/80' : ''
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase text-slate-500">
                          {weekday}
                        </div>
                        <div
                          className={`mt-1 inline-flex items-center justify-center rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold tabular-nums whitespace-nowrap ${
                            isToday
                              ? 'bg-orange-500 text-white shadow-[0_3px_10px_rgba(249,115,22,0.35)]'
                              : 'text-[#111827]'
                          }`}
                        >
                          {dayNum} {month}
                        </div>
                      </th>
                    );
                  })}
                  <th className="w-16 border-l border-slate-200 px-2 py-3 text-right font-bold uppercase tracking-wider text-slate-500">
                    Hours
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200">
                {/* Unassigned / Open Shifts Row */}
                <tr className="bg-rose-50/40">
                  <td className="px-3 py-3 align-top">
                    <div className="flex items-center gap-1.5 font-semibold text-rose-700">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Open Shifts</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Click chip to assign
                    </div>
                  </td>
                  {weekDays.map((dayIso) => {
                    const dayOpen = filteredShifts.filter(
                      (s) => s.date === dayIso && (s.status === 'Open' || !s.officerId)
                    );
                    return (
                      <td
                        key={dayIso}
                        className={`border-l border-slate-200 p-1 align-top ${
                          dayIso === TODAY_ISO ? 'bg-orange-50/40' : ''
                        }`}
                      >
                        <div className="space-y-1">
                          {dayOpen.map((shift) => (
                            <button
                              key={shift.id}
                              type="button"
                              onClick={() => onSelectShift(shift)}
                              className="w-full min-h-[44px] rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-left hover:border-rose-300 hover:bg-rose-100/80 transition-colors"
                            >
                              <div className="text-[11px] font-semibold text-rose-900 truncate">
                                {shift.site}
                              </div>
                              <div className="font-mono text-[10px] text-rose-700 tabular-nums truncate">
                                {shift.startTime}–{shift.endTime}
                              </div>
                            </button>
                          ))}
                          {dayOpen.length === 0 && (
                            <div className="py-2.5 text-center text-[11px] text-slate-400">—</div>
                          )}
                        </div>
                      </td>
                    );
                  })}
                  <td className="border-l border-slate-200 px-2 py-3 text-right font-mono text-[11px] font-bold text-rose-700 tabular-nums">
                    {openWeekShifts.length} open
                  </td>
                </tr>

                {/* Officer Rows */}
                {activeOfficers.map((officer) => {
                  const weekStats = calculateOfficerRosterStats(
                    shifts,
                    officer,
                    weekMonday,
                    weekSunday
                  );

                  return (
                    <tr key={officer.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-orange-200 bg-orange-50 text-[11px] font-bold text-orange-800">
                            {getInitials(officer.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() => onSelectOfficer(officer.id)}
                              className="font-semibold text-[#111827] hover:text-orange-700 hover:underline text-left truncate block w-full"
                            >
                              {officer.name}
                            </button>
                            <div className="text-[10px] text-slate-500 truncate">
                              {officer.employeeCode} · {officer.primarySite}
                            </div>
                          </div>
                          {onStartVideoCall && (
                            <button
                              type="button"
                              onClick={() => onStartVideoCall(officer)}
                              title={`Video Call ${officer.name}`}
                              aria-label={`Video Call ${officer.name}`}
                              className="btn-tactile grid h-11 w-11 shrink-0 place-items-center rounded-xl text-orange-600"
                            >
                              <Video className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>

                      {weekDays.map((dayIso) => {
                        const dayShifts = filteredShifts.filter(
                          (s) => s.officerId === officer.id && s.date === dayIso
                        );
                        const leave = isOfficerOnLeave(leaves, officer.id, dayIso);
                        const isToday = dayIso === TODAY_ISO;

                        return (
                          <td
                            key={dayIso}
                            className={`group border-l border-slate-200 p-1 align-top ${
                              isToday ? 'bg-orange-50/40' : ''
                            }`}
                          >
                            {leave ? (
                              <div className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[10px]">
                                <div className="font-semibold text-amber-900 truncate">
                                  On {leave.type}
                                </div>
                                <div className="text-amber-700 truncate">Leave</div>
                              </div>
                            ) : dayShifts.length > 0 ? (
                              <div className="space-y-1">
                                {dayShifts.map((shift) => {
                                  const isNight = shift.shiftType === 'Night';
                                  return (
                                    <button
                                      key={shift.id}
                                      type="button"
                                      onClick={() => onSelectShift(shift)}
                                      className={`w-full min-h-[44px] rounded-lg border px-2 py-1.5 text-left transition-all active:translate-y-[1px] ${
                                        isNight
                                          ? 'border-slate-800 bg-gradient-to-b from-slate-800 to-slate-900 text-white shadow-[0_4px_10px_-3px_rgba(17,24,39,0.28)] hover:brightness-110'
                                          : 'border-orange-200 bg-orange-50 text-orange-950 shadow-[0_3px_8px_-3px_rgba(249,115,22,0.2)] hover:border-orange-300 hover:bg-orange-100/80'
                                      }`}
                                    >
                                      <div className="flex items-center justify-between gap-1">
                                        <span className="text-[11px] font-semibold truncate">
                                          {shift.site}
                                        </span>
                                        {isNight ? (
                                          <Moon className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                                        ) : (
                                          <Sun className="h-3 w-3 shrink-0 text-orange-600" aria-hidden="true" />
                                        )}
                                      </div>
                                      <div
                                        className={`mt-0.5 font-mono text-[10px] tabular-nums truncate ${
                                          isNight ? 'text-slate-300' : 'text-orange-800'
                                        }`}
                                      >
                                        {shift.startTime}–{shift.endTime}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  onCreateShift({
                                    officerId: officer.id,
                                    date: dayIso,
                                    site:
                                      siteFilter !== 'ALL' ? siteFilter : officer.primarySite,
                                  })
                                }
                                aria-label={`Assign shift to ${officer.name} on ${formatDateGB(dayIso)}`}
                                className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-dashed border-transparent text-slate-300 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-600 transition-colors"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </td>
                        );
                      })}

                      <td className="border-l border-slate-200 px-2 py-2.5 text-right align-top">
                        <div className="font-mono font-bold text-[#111827] tabular-nums">
                          {weekStats.totalHours} h
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          {weekStats.shiftCount} sh
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* MONTH CALENDAR VIEW */}
        {mode === 'month' && (
          <div className="mt-4 grid grid-cols-7 border-t border-l border-slate-200 rounded-2xl overflow-hidden bg-white">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <div
                key={d}
                className="border-r border-b border-slate-200 bg-slate-50 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-slate-500"
              >
                {d}
              </div>
            ))}
            {monthCells.map((cell) => {
              const dayShifts = filteredShifts.filter((s) => s.date === cell.iso);
              const isToday = cell.iso === TODAY_ISO;
              return (
                <div
                  key={cell.iso}
                  className={`min-h-[108px] border-r border-b border-slate-200 p-1.5 text-xs ${
                    cell.inMonth ? 'bg-white' : 'bg-slate-50 text-slate-400'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span
                      className={`inline-grid h-6 w-6 place-items-center rounded-full font-mono text-xs font-semibold tabular-nums ${
                        isToday
                          ? 'bg-orange-500 text-white shadow-[0_2px_8px_rgba(249,115,22,0.4)]'
                          : 'text-[#111827]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    <button
                      type="button"
                      onClick={() => onCreateShift({ date: cell.iso })}
                      aria-label={`Add shift on ${formatDateGB(cell.iso)}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-orange-50 hover:text-orange-600"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {dayShifts.slice(0, 3).map((s) => {
                      const officer = s.officerId ? officerMap.get(s.officerId) : undefined;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => onSelectShift(s)}
                          className={`block w-full truncate rounded-md border px-1.5 py-1 text-left text-[11px] font-semibold ${
                            s.status === 'Open'
                              ? 'border-rose-200 bg-rose-50 text-rose-800'
                              : s.shiftType === 'Night'
                                ? 'border-slate-800 bg-slate-800 text-white'
                                : 'border-orange-200 bg-orange-50 text-orange-900'
                          }`}
                        >
                          {officer ? officer.name.split(' ')[0] : 'OPEN'} · {s.site}
                        </button>
                      );
                    })}
                    {dayShifts.length > 3 && (
                      <div className="text-[10px] font-medium text-slate-500 pl-1">
                        +{dayShifts.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* CHRONOLOGICAL SHIFT LIST VIEW */}
        {mode === 'list' && (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-2.5 pr-3">Date</th>
                  <th className="py-2.5 pr-3">Officer</th>
                  <th className="py-2.5 pr-3">Site</th>
                  <th className="py-2.5 pr-3">Client</th>
                  <th className="py-2.5 pr-3">Shift Time</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredShifts
                  .slice()
                  .sort((a, b) => a.date.localeCompare(b.date))
                  .map((shift) => {
                    const officer = shift.officerId ? officerMap.get(shift.officerId) : undefined;
                    return (
                      <tr key={shift.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-medium text-[#111827] tabular-nums">
                          {formatDateGB(shift.date)}
                        </td>
                        <td className="py-2.5 pr-3">
                          {officer ? (
                            <button
                              type="button"
                              onClick={() => onSelectOfficer(officer.id)}
                              className="font-semibold text-orange-700 hover:underline"
                            >
                              {officer.name}
                            </button>
                          ) : (
                            <span className="font-semibold text-rose-700">Unassigned</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3 text-[#111827]">{shift.site}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{shift.client}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-700 tabular-nums">
                          {shift.startTime}–{shift.endTime} ({shift.shiftType})
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge
                            label={shift.status}
                            tone={
                              shift.status === 'On duty'
                                ? 'ok'
                                : shift.status === 'Open'
                                  ? 'bad'
                                  : shift.status === 'Completed'
                                    ? 'neutral'
                                    : 'info'
                            }
                          />
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => onSelectShift(shift)}
                            className="btn-tactile rounded-xl px-3.5 py-2 font-semibold"
                          >
                            {officer ? 'Manage' : 'Assign'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

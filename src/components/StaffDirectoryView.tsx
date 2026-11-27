import { Plus, Search, ShieldCheck, UserCheck, Users, Video } from 'lucide-react';
import { useMemo, useState } from 'react';
import { TODAY_ISO } from '../data/seedData';
import type { Officer } from '../types/security';
import { formatDateGB, formatGBPExact, getInitials, getSiaStatus } from '../utils/operations';
import { StatusBadge } from './StatusBadge';

interface StaffDirectoryViewProps {
  officers: Officer[];
  onSelectOfficer: (officerId: string) => void;
  onAddOfficer: () => void;
  onToggleCanCommunicate?: (officerId: string, nextValue: boolean) => void;
  onStartVideoCall?: (officer: Officer) => void;
}

export function StaffDirectoryView({
  officers,
  onSelectOfficer,
  onAddOfficer,
  onToggleCanCommunicate,
  onStartVideoCall,
}: StaffDirectoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'Active' | 'Inactive'>('ALL');
  const [siaFilter, setSiaFilter] = useState<'ALL' | 'Valid' | 'Expiring' | 'Expired'>('ALL');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return officers.filter((o) => {
      if (statusFilter !== 'ALL' && o.status !== statusFilter) return false;
      const sia = getSiaStatus(o.sia.expiryDate, TODAY_ISO);
      if (siaFilter !== 'ALL' && sia.state !== siaFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.employeeCode.toLowerCase().includes(q) ||
        o.primarySite.toLowerCase().includes(q) ||
        o.role.toLowerCase().includes(q) ||
        o.sia.licenceNumber.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
      );
    });
  }, [officers, search, statusFilter, siaFilter]);

  const activeCount = officers.filter((o) => o.status === 'Active').length;
  const siaAlertCount = officers.filter((o) => {
    const s = getSiaStatus(o.sia.expiryDate, TODAY_ISO);
    return s.state === 'Expiring' || s.state === 'Expired';
  }).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h1 className="font-display text-base font-bold text-slate-900">
            Staff Management &amp; Officer Directory
          </h1>
          <p className="text-xs text-slate-500">
            Select any officer to view their SIA compliance, roster schedule, and full profile
          </p>
        </div>
        <button
          type="button"
          onClick={onAddOfficer}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a1628] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Officer</span>
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 text-sky-700">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Officers</div>
            <div className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
              {officers.length}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-slate-500">Active &amp; Rosterable</div>
            <div className="font-display text-xl font-extrabold text-slate-900 tabular-nums">
              {activeCount}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs text-slate-500">SIA Expiring / Expired</div>
            <div
              className={`font-display text-xl font-extrabold tabular-nums ${
                siaAlertCount > 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {siaAlertCount}
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Directory Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, site, or SIA number..."
              aria-label="Search officers"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-sky-400 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(['ALL', 'Active', 'Inactive'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All Status' : st}
                </button>
              ))}
            </div>

            <select
              value={siaFilter}
              onChange={(e) =>
                setSiaFilter(e.target.value as 'ALL' | 'Valid' | 'Expiring' | 'Expired')
              }
              aria-label="Filter by SIA compliance"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-sky-400 focus:outline-none"
            >
              <option value="ALL">All SIA Compliance</option>
              <option value="Valid">SIA Valid</option>
              <option value="Expiring">SIA Expiring (&le;30d)</option>
              <option value="Expired">SIA Expired</option>
            </select>
          </div>
        </div>

        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3 pr-3">Officer</th>
                <th className="py-3 pr-3">Role &amp; Primary Site</th>
                <th className="py-3 pr-3">SIA Licence</th>
                <th className="py-3 pr-3">SIA Expiry</th>
                <th className="py-3 pr-3 text-right">Rate</th>
                <th className="py-3 pr-3">Status</th>
                <th className="py-3 text-right">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No officers match your current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((officer) => {
                  const sia = getSiaStatus(officer.sia.expiryDate, TODAY_ISO);
                  return (
                    <tr key={officer.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(officer.id)}
                          className="flex items-center gap-2.5 text-left group"
                        >
                          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">
                            {getInitials(officer.name)}
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-slate-900 group-hover:text-sky-700 group-hover:underline">
                              {officer.name}
                            </div>
                            <div className="font-mono text-[11px] text-slate-500">
                              {officer.employeeCode}
                            </div>
                          </div>
                        </button>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-800">{officer.role}</div>
                        <div className="text-slate-500">{officer.primarySite}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-mono text-slate-800">{officer.sia.licenceNumber}</div>
                        <div className="text-slate-500">{officer.sia.sector}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="tabular-nums text-slate-700">
                            {formatDateGB(officer.sia.expiryDate)}
                          </span>
                          <StatusBadge
                            label={
                              sia.state === 'Valid'
                                ? 'Valid'
                                : sia.state === 'Expiring'
                                  ? `${sia.daysRemaining}d left`
                                  : 'Expired'
                            }
                            tone={
                              sia.state === 'Valid'
                                ? 'ok'
                                : sia.state === 'Expiring'
                                  ? 'warn'
                                  : 'bad'
                            }
                          />
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-semibold text-slate-800 tabular-nums">
                        {formatGBPExact(officer.payRate)}/hr
                      </td>
                      <td className="py-3 pr-3">
                        <StatusBadge
                          label={officer.status}
                          tone={officer.status === 'Active' ? 'ok' : 'neutral'}
                        />
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {onToggleCanCommunicate && (
                            <label
                              title="Allow Communication (Chat, Voice & Call)"
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700"
                            >
                              <input
                                type="checkbox"
                                checked={officer.canCommunicate}
                                onChange={(e) =>
                                  onToggleCanCommunicate(officer.id, e.target.checked)
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300 text-sky-600"
                              />
                              <span>Comms</span>
                            </label>
                          )}
                          {onStartVideoCall && (
                            <button
                              type="button"
                              onClick={() => onStartVideoCall(officer)}
                              aria-label={`Video Call ${officer.name}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 font-semibold text-sky-800 hover:bg-sky-100 transition-colors whitespace-nowrap"
                            >
                              <Video className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Call</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectOfficer(officer.id)}
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 transition-colors whitespace-nowrap"
                          >
                            View Profile
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

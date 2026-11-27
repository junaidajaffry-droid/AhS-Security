import { Plus } from 'lucide-react';
import type {
  AttendanceRecord,
  ComplaintRecord,
  DutyPattern,
  ExtraCoverRequest,
  IncidentRecord,
  LeaveRecord,
  Officer,
} from '../types/security';
import { formatDateGB, formatGBPExact } from '../utils/operations';
import { StatusBadge } from './StatusBadge';

type OperationsModule =
  | 'attendance'
  | 'extra'
  | 'leave'
  | 'incident'
  | 'complainant'
  | 'duty';

interface OperationsModuleViewProps {
  module: OperationsModule;
  officers: Officer[];
  attendance: AttendanceRecord[];
  extraCover: ExtraCoverRequest[];
  leaves: LeaveRecord[];
  incidents: IncidentRecord[];
  complaints: ComplaintRecord[];
  dutyPatterns: DutyPattern[];
  onSelectOfficer: (officerId: string) => void;
  onLogLeave: () => void;
  onAssignExtraCover: (req: ExtraCoverRequest) => void;
  onToggleIncidentStatus: (incidentId: string) => void;
}

const MODULE_META: Record<OperationsModule, { title: string; subtitle: string }> = {
  attendance: {
    title: 'Attendance',
    subtitle: 'Real-time check-in and check-out logs across active sites',
  },
  extra: {
    title: 'Extra Cover',
    subtitle: 'Ad-hoc client requests for additional guard deployment',
  },
  leave: {
    title: 'Leave',
    subtitle: 'Approved holiday and absence records synced with the roster',
  },
  incident: {
    title: 'Incident Log',
    subtitle: 'Field security incident reports and resolution status',
  },
  complainant: {
    title: 'Complainant',
    subtitle: 'Client and public complaints linked to officer records',
  },
  duty: {
    title: 'Duty Times',
    subtitle: 'Standard post patterns, billable hours, and hourly guard rates',
  },
};

export function OperationsModuleView({
  module,
  officers,
  attendance,
  extraCover,
  leaves,
  incidents,
  complaints,
  dutyPatterns,
  onSelectOfficer,
  onLogLeave,
  onAssignExtraCover,
  onToggleIncidentStatus,
}: OperationsModuleViewProps) {
  const officerMap = new Map(officers.map((o) => [o.id, o]));
  const meta = MODULE_META[module];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5">
        <div>
          <h1 className="font-display text-base font-bold text-slate-900">{meta.title}</h1>
          <p className="text-xs text-slate-500">{meta.subtitle}</p>
        </div>

        {module === 'leave' && (
          <button
            type="button"
            onClick={onLogLeave}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0a1628] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Log Leave</span>
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 overflow-x-auto">
        {module === 'attendance' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Officer</th>
                <th className="py-2.5 pr-3">Site</th>
                <th className="py-2.5 pr-3">Scheduled</th>
                <th className="py-2.5 pr-3">Check-in</th>
                <th className="py-2.5 pr-3">Check-out</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {attendance.map((att) => {
                const off = officerMap.get(att.officerId);
                return (
                  <tr key={att.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 tabular-nums text-slate-700">
                      {formatDateGB(att.date)}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {off ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(off.id)}
                          className="text-sky-700 hover:underline"
                        >
                          {off.name}
                        </button>
                      ) : (
                        'Officer'
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{att.site}</td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600">
                      {att.scheduledStart}–{att.scheduledEnd}
                    </td>
                    <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-slate-900">
                      {att.checkIn ?? '—'}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600">
                      {att.checkOut ?? '—'}
                    </td>
                    <td className="py-2.5">
                      <StatusBadge
                        label={att.status}
                        tone={
                          att.status === 'On site' || att.status === 'Completed'
                            ? 'ok'
                            : att.status === 'Late'
                              ? 'warn'
                              : att.status === 'Missed'
                                ? 'bad'
                                : 'info'
                        }
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {module === 'extra' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Site</th>
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Hours</th>
                <th className="py-2.5 pr-3">Requested By</th>
                <th className="py-2.5 pr-3">Assigned Officer</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {extraCover.map((req) => {
                const off = req.assignedOfficerId
                  ? officerMap.get(req.assignedOfficerId)
                  : undefined;
                return (
                  <tr key={req.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">{req.site}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-700">
                      {formatDateGB(req.date)}
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-700">
                      {req.startTime}–{req.endTime}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{req.requestedBy}</td>
                    <td className="py-2.5 pr-3">
                      {off ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(off.id)}
                          className="font-semibold text-sky-700 hover:underline"
                        >
                          {off.name}
                        </button>
                      ) : (
                        <span className="text-red-600 font-medium">Unassigned</span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        label={req.status}
                        tone={req.status === 'Filled' ? 'ok' : 'bad'}
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      {req.status === 'Open' ? (
                        <button
                          type="button"
                          onClick={() => onAssignExtraCover(req)}
                          className="rounded-md bg-[#0a1628] px-3 py-1 font-semibold text-white hover:bg-slate-800"
                        >
                          Assign Officer
                        </button>
                      ) : (
                        <span className="text-slate-400">Covered</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {module === 'leave' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Officer</th>
                <th className="py-2.5 pr-3">Start Date</th>
                <th className="py-2.5 pr-3">End Date</th>
                <th className="py-2.5 pr-3">Type</th>
                <th className="py-2.5 pr-3">Reason</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaves.map((lv) => {
                const off = officerMap.get(lv.officerId);
                return (
                  <tr key={lv.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-semibold">
                      {off ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(off.id)}
                          className="text-sky-700 hover:underline"
                        >
                          {off.name}
                        </button>
                      ) : (
                        'Officer'
                      )}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-700">
                      {formatDateGB(lv.startDate)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-700">
                      {formatDateGB(lv.endDate)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{lv.type}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{lv.reason ?? '—'}</td>
                    <td className="py-2.5">
                      <StatusBadge
                        label={lv.status}
                        tone={lv.status === 'Approved' ? 'ok' : 'warn'}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {module === 'incident' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Ref</th>
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Site</th>
                <th className="py-2.5 pr-3">Type &amp; Summary</th>
                <th className="py-2.5 pr-3">Reported By</th>
                <th className="py-2.5 pr-3">Severity</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {incidents.map((inc) => {
                const off = officerMap.get(inc.reportedByOfficerId);
                return (
                  <tr key={inc.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono font-semibold text-slate-800">
                      {inc.ref}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                      {formatDateGB(inc.date)}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-800">{inc.site}</td>
                    <td className="py-2.5 pr-3 max-w-xs">
                      <div className="font-semibold text-slate-900">{inc.type}</div>
                      <div className="text-slate-500 truncate">{inc.summary}</div>
                    </td>
                    <td className="py-2.5 pr-3">
                      {off ? (
                        <button
                          type="button"
                          onClick={() => onSelectOfficer(off.id)}
                          className="font-semibold text-sky-700 hover:underline"
                        >
                          {off.name}
                        </button>
                      ) : (
                        'Officer'
                      )}
                    </td>
                    <td className="py-2.5 pr-3">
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
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge
                        label={inc.status}
                        tone={inc.status === 'Closed' ? 'ok' : 'bad'}
                      />
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleIncidentStatus(inc.id)}
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:border-sky-300 hover:text-sky-700"
                      >
                        {inc.status === 'Open' ? 'Mark Closed' : 'Reopen'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {module === 'complainant' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Title</th>
                <th className="py-2.5 pr-3">Date</th>
                <th className="py-2.5 pr-3">Reported By</th>
                <th className="py-2.5 pr-3">Officer</th>
                <th className="py-2.5 pr-3">Priority</th>
                <th className="py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {complaints.map((cmp) => (
                <tr key={cmp.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{cmp.title}</td>
                  <td className="py-2.5 pr-3 tabular-nums text-slate-600">
                    {formatDateGB(cmp.date)}
                  </td>
                  <td className="py-2.5 pr-3 text-slate-700">{cmp.reportedBy}</td>
                  <td className="py-2.5 pr-3">
                    {cmp.againstOfficerId ? (
                      <button
                        type="button"
                        onClick={() => onSelectOfficer(cmp.againstOfficerId!)}
                        className="font-semibold text-sky-700 hover:underline"
                      >
                        {cmp.againstName}
                      </button>
                    ) : (
                      cmp.againstName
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
        )}

        {module === 'duty' && (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-2.5 pr-3">Duty Pattern</th>
                <th className="py-2.5 pr-3">Standard Hours</th>
                <th className="py-2.5 pr-3">Hourly Rate</th>
                <th className="py-2.5">Guards Per Post</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {dutyPatterns.map((dp) => (
                <tr key={dp.id} className="hover:bg-slate-50">
                  <td className="py-2.5 pr-3 font-semibold text-slate-900">{dp.duty}</td>
                  <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-700">
                    {dp.hours} h
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums text-slate-900">
                    {formatGBPExact(dp.rate)}/hr
                  </td>
                  <td className="py-2.5 font-mono tabular-nums text-slate-700">
                    {dp.guardsPerPost}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

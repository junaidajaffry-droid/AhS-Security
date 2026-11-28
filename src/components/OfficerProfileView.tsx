import {
  ArrowLeft,
  Award,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit3,
  FileCheck2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { TODAY_ISO } from '../data/seedData';
import type {
  AttendanceRecord,
  ComplaintRecord,
  IncidentRecord,
  LeaveRecord,
  Officer,
  OperationalNote,
  RosterShift,
} from '../types/security';
import {
  addDaysIso,
  calculateOfficerRosterStats,
  calculateShiftHours,
  formatDateGB,
  formatGBPExact,
  getInitials,
  getMondayOfWeek,
  getSiaStatus,
} from '../utils/operations';
import { StatusBadge } from './StatusBadge';
import { TactileToggle } from './TactileToggle';

type ProfileTab = 'overview' | 'schedule' | 'attendance' | 'history' | 'notes';

const AHS_ACCREDITATIONS = [
  'SIA Licensed',
  'BS7858 Vetted',
  'NASDU',
  'SafeContractor',
  'Constructionline Gold',
  'ICO Registered',
];

interface OfficerProfileViewProps {
  officer: Officer;
  allOfficers: Officer[];
  shifts: RosterShift[];
  attendance: AttendanceRecord[];
  leaves: LeaveRecord[];
  incidents: IncidentRecord[];
  complaints: ComplaintRecord[];
  onBack: () => void;
  onSelectOfficer: (officerId: string) => void;
  onEditProfile: (officer: Officer) => void;
  onRenewSia: (officer: Officer) => void;
  onAddCertification: (officer: Officer) => void;
  onAssignShift: (officerId: string) => void;
  onSelectShift: (shift: RosterShift) => void;
  onLogLeave: (officerId: string) => void;
  onAddNote: (officerId: string, note: Omit<OperationalNote, 'id' | 'createdAt'>) => void;
  onToggleCanCommunicate?: (officerId: string, nextValue: boolean) => void;
  onOpenChat?: (officer: Officer) => void;
  onStartVideoCall?: (officer: Officer) => void;
}

export function OfficerProfileView({
  officer,
  allOfficers,
  shifts,
  attendance,
  leaves,
  incidents,
  complaints,
  onBack,
  onSelectOfficer,
  onEditProfile,
  onRenewSia,
  onAddCertification,
  onAssignShift,
  onSelectShift,
  onLogLeave,
  onAddNote,
  onToggleCanCommunicate,
  onOpenChat,
  onStartVideoCall,
}: OfficerProfileViewProps) {
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [noteCategory, setNoteCategory] = useState<OperationalNote['category']>('General');
  const [noteText, setNoteText] = useState('');

  const siaStatus = getSiaStatus(officer.sia.expiryDate, TODAY_ISO);
  const weekMonday = getMondayOfWeek(TODAY_ISO);
  const weekSunday = addDaysIso(weekMonday, 6);
  const weekStats = calculateOfficerRosterStats(shifts, officer, weekMonday, weekSunday);

  const officerShifts = shifts
    .filter((s) => s.officerId === officer.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const officerAttendance = attendance
    .filter((a) => a.officerId === officer.id)
    .sort((a, b) => b.date.localeCompare(a.date));
  const officerLeaves = leaves.filter((l) => l.officerId === officer.id);
  const officerIncidents = incidents.filter((i) => i.reportedByOfficerId === officer.id);
  const officerComplaints = complaints.filter((c) => c.againstOfficerId === officer.id);

  const handleNoteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(officer.id, {
      author: 'Admin',
      category: noteCategory,
      text: noteText.trim(),
    });
    setNoteText('');
  };

  const tabs: { id: ProfileTab; label: string }[] = [
    { id: 'overview', label: 'Overview & Compliance' },
    { id: 'schedule', label: `Schedule & Shifts (${officerShifts.length})` },
    { id: 'attendance', label: `Attendance Log (${officerAttendance.length})` },
    {
      id: 'history',
      label: `Leave & Incidents (${officerLeaves.length + officerIncidents.length})`,
    },
    { id: 'notes', label: `Vetting & Notes (${officer.notes.length})` },
  ];

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb + Officer Switcher */}
      <div className="tactile-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#111827]"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Staff</span>
          </button>
          <div className="text-xs text-slate-500">
            <span>Staff Management</span>
            <span className="mx-1.5">/</span>
            <span className="font-semibold text-[#111827]">{officer.name}</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="switch-officer" className="text-xs font-medium text-slate-500">
            Switch officer:
          </label>
          <select
            id="switch-officer"
            value={officer.id}
            onChange={(e) => onSelectOfficer(e.target.value)}
            className="tactile-well min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold text-[#111827] focus:border-orange-400 focus:outline-none"
          >
            {allOfficers.map((o) => (
              <option key={o.id} value={o.id} className="bg-white text-[#111827]">
                {o.name} ({o.employeeCode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Officer Identity Hero Panel */}
      <div className="tactile-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div
              className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 font-display text-xl font-extrabold text-white shadow-[0_8px_20px_-4px_rgba(249,115,22,0.4)] ${
                officer.status === 'Active' ? 'guard-ring-active' : 'guard-ring-idle'
              }`}
            >
              {getInitials(officer.name)}
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-xl font-extrabold text-[#111827]">
                  {officer.name}
                </h1>
                <StatusBadge
                  label={officer.status}
                  tone={officer.status === 'Active' ? 'ok' : 'neutral'}
                />
                <StatusBadge
                  label={
                    siaStatus.state === 'Valid'
                      ? 'SIA Valid'
                      : siaStatus.state === 'Expiring'
                        ? `SIA Expiring (${siaStatus.daysRemaining}d)`
                        : 'SIA Expired'
                  }
                  tone={
                    siaStatus.state === 'Valid'
                      ? 'ok'
                      : siaStatus.state === 'Expiring'
                        ? 'warn'
                        : 'bad'
                  }
                />
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="font-mono font-bold text-orange-700">
                  {officer.employeeCode}
                </span>
                <span>·</span>
                <span className="font-medium text-slate-800">{officer.role}</span>
                <span>·</span>
                <span>Joined {formatDateGB(officer.joinedDate)}</span>
                <span>·</span>
                <span className="font-mono font-bold text-emerald-700 tabular-nums">
                  {formatGBPExact(officer.payRate)}/hr
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-700">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  <span>Primary post: {officer.primarySite}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Phone className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>{officer.phone}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  <span>{officer.email}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onToggleCanCommunicate && (
              <TactileToggle
                checked={officer.canCommunicate}
                onChange={(next) => onToggleCanCommunicate(officer.id, next)}
                label="Allow Communication"
                ariaLabel={`Allow Communication for ${officer.name}`}
              />
            )}
            {onOpenChat && (
              <button
                type="button"
                onClick={() => onOpenChat(officer)}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-[#111827]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                <span>Message</span>
              </button>
            )}
            {onStartVideoCall && (
              <button
                type="button"
                onClick={() => onStartVideoCall(officer)}
                className="btn-tactile-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
              >
                <Video className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Video Call</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onEditProfile(officer)}
              className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#111827]"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit Profile</span>
            </button>
            <button
              type="button"
              onClick={() => onAssignShift(officer.id)}
              className="btn-tactile-emerald inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assign Shift</span>
            </button>
          </div>
        </div>

        {/* 4-Metric Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 lg:grid-cols-4">
          <div className="tactile-well rounded-xl px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Hours Worked (30d)</div>
            <div className="mt-1 font-display text-xl font-extrabold text-[#111827] tabular-nums">
              {officer.hoursLast30Days} h
            </div>
          </div>
          <div className="tactile-well rounded-xl px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Scheduled This Week</div>
            <div className="mt-1 font-display text-xl font-extrabold text-orange-700 tabular-nums">
              {weekStats.totalHours} h{' '}
              <span className="text-xs font-normal text-slate-500">
                ({weekStats.shiftCount} shifts)
              </span>
            </div>
          </div>
          <div className="tactile-well rounded-xl px-4 py-3">
            <div className="text-xs font-medium text-slate-500">Punctuality Rate</div>
            <div className="mt-1 font-display text-xl font-extrabold text-emerald-700 tabular-nums">
              {officer.punctualityRate.toFixed(1)}%
            </div>
          </div>
          <div className="tactile-well rounded-xl px-4 py-3">
            <div className="text-xs font-medium text-slate-500">SIA Licence Remaining</div>
            <div
              className={`mt-1 font-display text-xl font-extrabold tabular-nums ${
                siaStatus.state === 'Expired'
                  ? 'text-rose-700'
                  : siaStatus.state === 'Expiring'
                    ? 'text-amber-700'
                    : 'text-[#111827]'
              }`}
            >
              {siaStatus.daysRemaining < 0
                ? `${Math.abs(siaStatus.daysRemaining)}d overdue`
                : `${siaStatus.daysRemaining} days`}
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="tactile-panel rounded-2xl px-3 py-2 flex flex-wrap gap-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-all whitespace-nowrap ${
              tab === t.id
                ? 'border border-orange-300 bg-orange-50 text-orange-950 shadow-[0_4px_10px_rgba(249,115,22,0.14)]'
                : 'text-slate-600 hover:bg-slate-100 hover:text-[#111827]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & COMPLIANCE */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* SIA & Vetting Panel */}
          <div className="lg:col-span-2 space-y-4">
            <div className="tactile-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-orange-600" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-[#111827]">
                    SIA Licence &amp; Regulatory Vetting
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onRenewSia(officer)}
                  className="btn-tactile-primary rounded-xl px-3.5 py-2 text-xs font-semibold"
                >
                  Renew / Update SIA
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2 text-xs">
                <div className="tactile-well rounded-xl p-3.5">
                  <div className="text-slate-500">16-Digit SIA Licence Number</div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#111827] tracking-wide">
                    {officer.sia.licenceNumber}
                  </div>
                </div>
                <div className="tactile-well rounded-xl p-3.5">
                  <div className="text-slate-500">Licence Sector</div>
                  <div className="mt-1 text-sm font-semibold text-[#111827]">
                    {officer.sia.sector}
                  </div>
                </div>
                <div className="tactile-well rounded-xl p-3.5">
                  <div className="text-slate-500">Issue &amp; Expiry Dates</div>
                  <div className="mt-1 font-medium text-slate-800 tabular-nums">
                    {formatDateGB(officer.sia.issueDate)} → {formatDateGB(officer.sia.expiryDate)}
                  </div>
                </div>
                <div className="tactile-well rounded-xl p-3.5">
                  <div className="text-slate-500">BS 7858 Vetting &amp; Right to Work</div>
                  <div className="mt-1 font-semibold text-slate-800">
                    {officer.vettingStatus} · {officer.rightToWork}
                  </div>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-200 pt-3.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  AHS Group Standards &amp; Accreditations
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {AHS_ACCREDITATIONS.map((badge) => (
                    <span
                      key={badge}
                      className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2.5 py-1 text-[11px] font-semibold text-orange-800"
                    >
                      <CheckCircle2 className="h-3 w-3 text-orange-600" aria-hidden="true" />
                      {badge}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Certifications */}
            <div className="tactile-panel rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
                <div className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-orange-600" aria-hidden="true" />
                  <h2 className="font-display text-sm font-bold text-[#111827]">
                    Training &amp; Certifications
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onAddCertification(officer)}
                  className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#111827]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add Certification</span>
                </button>
              </div>

              {officer.certifications.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No additional training certifications recorded.
                </div>
              ) : (
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        <th className="py-2.5 pr-3">Qualification</th>
                        <th className="py-2.5 pr-3">Issuer</th>
                        <th className="py-2.5 pr-3">Expiry</th>
                        <th className="py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {officer.certifications.map((cert) => {
                        const st = getSiaStatus(cert.expiryDate, TODAY_ISO);
                        return (
                          <tr key={cert.id} className="hover:bg-slate-50">
                            <td className="py-2.5 pr-3 font-semibold text-[#111827]">
                              {cert.name}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-600">{cert.issuer}</td>
                            <td className="py-2.5 pr-3 tabular-nums text-slate-700">
                              {formatDateGB(cert.expiryDate)}
                            </td>
                            <td className="py-2.5">
                              <StatusBadge
                                label={
                                  st.state === 'Valid'
                                    ? 'Valid'
                                    : st.state === 'Expiring'
                                      ? `${st.daysRemaining}d left`
                                      : 'Expired'
                                }
                                tone={
                                  st.state === 'Valid'
                                    ? 'ok'
                                    : st.state === 'Expiring'
                                      ? 'warn'
                                      : 'bad'
                                }
                              />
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

          {/* Right Column: Emergency Contact & Uniform */}
          <div className="space-y-4">
            <div className="tactile-panel rounded-2xl p-5">
              <h2 className="font-display text-sm font-bold text-[#111827] pb-3 border-b border-slate-200">
                Emergency Contact
              </h2>
              <dl className="mt-3 space-y-2.5 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Contact Name</dt>
                  <dd className="font-semibold text-[#111827]">{officer.emergencyContact.name}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Relationship</dt>
                  <dd className="text-slate-700">{officer.emergencyContact.relation}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Phone</dt>
                  <dd className="font-mono font-bold text-orange-700">
                    {officer.emergencyContact.phone}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="tactile-panel rounded-2xl p-5">
              <h2 className="font-display text-sm font-bold text-[#111827] pb-3 border-b border-slate-200">
                Issued Equipment &amp; Uniform
              </h2>
              <ul className="mt-3 space-y-2 text-xs">
                {officer.uniformIssued.map((item) => (
                  <li key={item} className="flex items-center gap-2 text-slate-700">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCHEDULE & SHIFTS */}
      {tab === 'schedule' && (
        <div className="tactile-panel rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div>
              <h2 className="font-display text-sm font-bold text-[#111827]">
                Assigned Roster Shifts
              </h2>
              <p className="text-xs text-slate-500">
                This week:{' '}
                <strong className="text-[#111827] tabular-nums">{weekStats.totalHours} h</strong> ·
                Estimated gross pay:{' '}
                <strong className="font-mono text-emerald-700 tabular-nums">
                  {formatGBPExact(weekStats.estimatedPay)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => onAssignShift(officer.id)}
              className="btn-tactile-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assign Shift to {officer.name.split(' ')[0]}</span>
            </button>
          </div>

          {officerShifts.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No shifts currently scheduled for this officer.
            </div>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Site</th>
                    <th className="py-2.5 pr-3">Client</th>
                    <th className="py-2.5 pr-3">Shift Time</th>
                    <th className="py-2.5 pr-3 text-right">Hours</th>
                    <th className="py-2.5 pr-3">Status</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {officerShifts.map((shift) => {
                    const hrs = calculateShiftHours(shift.startTime, shift.endTime);
                    return (
                      <tr key={shift.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-medium text-[#111827] tabular-nums">
                          {formatDateGB(shift.date)}
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-800">{shift.site}</td>
                        <td className="py-2.5 pr-3 text-slate-600">{shift.client}</td>
                        <td className="py-2.5 pr-3 font-mono text-slate-700 tabular-nums">
                          {shift.startTime}–{shift.endTime} ({shift.shiftType})
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-bold text-orange-700 tabular-nums">
                          {hrs} h
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge
                            label={shift.status}
                            tone={
                              shift.status === 'On duty'
                                ? 'ok'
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
                            className="btn-tactile rounded-xl px-3.5 py-2 font-semibold text-[#111827]"
                          >
                            Manage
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
      )}

      {/* TAB 3: ATTENDANCE LOG */}
      {tab === 'attendance' && (
        <div className="tactile-panel rounded-2xl p-5">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
            <Clock className="h-4 w-4 text-orange-600" aria-hidden="true" />
            <h2 className="font-display text-sm font-bold text-[#111827]">
              Check-In &amp; Check-Out History
            </h2>
          </div>
          {officerAttendance.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No recent attendance records logged for this officer.
            </div>
          ) : (
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 pr-3">Date</th>
                    <th className="py-2.5 pr-3">Site</th>
                    <th className="py-2.5 pr-3">Scheduled</th>
                    <th className="py-2.5 pr-3">Check-In</th>
                    <th className="py-2.5 pr-3">Check-Out</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {officerAttendance.map((att) => (
                    <tr key={att.id} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3 tabular-nums font-medium text-[#111827]">
                        {formatDateGB(att.date)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700">{att.site}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-500 tabular-nums">
                        {att.scheduledStart}–{att.scheduledEnd}
                      </td>
                      <td className="py-2.5 pr-3 font-mono font-bold text-emerald-700 tabular-nums">
                        {att.checkIn ?? '—'}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-700 tabular-nums">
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: LEAVE & INCIDENTS */}
      {tab === 'history' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="tactile-panel rounded-2xl p-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[#111827]">Leave History</h2>
              </div>
              <button
                type="button"
                onClick={() => onLogLeave(officer.id)}
                className="btn-tactile inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-semibold text-[#111827]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log Leave</span>
              </button>
            </div>
            {officerLeaves.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No leave records for this officer.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 text-xs">
                {officerLeaves.map((lv) => (
                  <div key={lv.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-semibold text-[#111827]">
                        {lv.type} · {lv.reason ?? 'Scheduled absence'}
                      </div>
                      <div className="text-slate-500 tabular-nums">
                        {formatDateGB(lv.startDate)} – {formatDateGB(lv.endDate)}
                      </div>
                    </div>
                    <StatusBadge
                      label={lv.status}
                      tone={lv.status === 'Approved' ? 'ok' : 'warn'}
                    />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="tactile-panel rounded-2xl p-5">
            <h2 className="font-display text-sm font-bold text-[#111827] pb-3 border-b border-slate-200">
              Incidents Reported &amp; Complaints
            </h2>
            {officerIncidents.length === 0 && officerComplaints.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No incidents or complaints linked to this officer.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 text-xs">
                {officerIncidents.map((inc) => (
                  <div key={inc.id} className="py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827]">
                        {inc.ref} · {inc.type}
                      </span>
                      <StatusBadge
                        label={inc.severity}
                        tone={inc.severity === 'High' ? 'bad' : inc.severity === 'Medium' ? 'warn' : 'ok'}
                      />
                    </div>
                    <p className="mt-1 text-slate-600">{inc.summary}</p>
                  </div>
                ))}
                {officerComplaints.map((cmp) => (
                  <div key={cmp.id} className="py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[#111827]">
                        Complaint: {cmp.title}
                      </span>
                      <StatusBadge
                        label={cmp.status}
                        tone={cmp.status === 'Closed' ? 'ok' : 'warn'}
                      />
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      Reported by {cmp.reportedBy} · {formatDateGB(cmp.date)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: VETTING & NOTES */}
      {tab === 'notes' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="tactile-panel rounded-2xl p-5 space-y-4">
            <div>
              <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
                <FileCheck2 className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[#111827]">
                  Compliance Checklist
                </h2>
              </div>
              <ul className="mt-3 space-y-2.5 text-xs">
                <li className="flex items-center justify-between">
                  <span className="text-slate-700">BS 7858 5-Year Screening</span>
                  <StatusBadge
                    label={officer.vettingStatus}
                    tone={officer.vettingStatus === 'BS 7858 Cleared' ? 'ok' : 'warn'}
                  />
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-slate-700">Right to Work Check</span>
                  <StatusBadge label={officer.rightToWork} tone="ok" />
                </li>
                <li className="flex items-center justify-between">
                  <span className="text-slate-700">Signed Guard Handbook</span>
                  <StatusBadge label="Signed" tone="ok" />
                </li>
              </ul>
            </div>

            <div className="border-t border-slate-200 pt-3.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                AHS Group Accreditations
              </div>
              <div className="flex flex-wrap gap-1.5">
                {AHS_ACCREDITATIONS.map((badge) => (
                  <span
                    key={badge}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700"
                  >
                    {badge}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 tactile-panel rounded-2xl p-5">
            <h2 className="font-display text-sm font-bold text-[#111827] pb-3 border-b border-slate-200">
              Operational &amp; HR Notes
            </h2>

            <form onSubmit={handleNoteSubmit} className="mt-3 flex flex-wrap gap-2">
              <select
                value={noteCategory}
                onChange={(e) => setNoteCategory(e.target.value as OperationalNote['category'])}
                aria-label="Note category"
                className="tactile-well min-h-[44px] rounded-xl px-3 py-2 text-xs font-medium text-[#111827] focus:border-orange-400 focus:outline-none"
              >
                <option value="General" className="bg-white text-[#111827]">
                  General
                </option>
                <option value="Performance" className="bg-white text-[#111827]">
                  Performance
                </option>
                <option value="Compliance" className="bg-white text-[#111827]">
                  Compliance
                </option>
                <option value="Uniform" className="bg-white text-[#111827]">
                  Uniform
                </option>
              </select>
              <input
                type="text"
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                placeholder="Add operational or compliance note..."
                aria-label="Operational note text"
                className="tactile-well flex-1 min-w-[200px] min-h-[44px] rounded-xl px-3 py-2 text-xs text-[#111827] placeholder:text-slate-400 focus:border-orange-400 focus:outline-none"
              />
              <button
                type="submit"
                className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
              >
                Add Note
              </button>
            </form>

            <div className="mt-4 divide-y divide-slate-200">
              {officer.notes.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No operational notes recorded yet.
                </div>
              ) : (
                officer.notes.map((note) => (
                  <div key={note.id} className="py-3 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span className="font-semibold text-[#111827]">
                        {note.category} · {note.author}
                      </span>
                      <span className="tabular-nums">{formatDateGB(note.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-slate-700">{note.text}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

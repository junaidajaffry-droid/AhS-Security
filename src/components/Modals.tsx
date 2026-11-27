import { AlertTriangle, X } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { ALL_SITES, SITE_TO_CLIENT, TODAY_ISO } from '../data/seedData';
import type {
  Certification,
  InvoiceAlert,
  LeaveRecord,
  Officer,
  RosterShift,
  ShiftStatus,
  ShiftType,
  SiaSector,
} from '../types/security';
import {
  calculateShiftHours,
  formatDateGB,
  formatGBP,
  validateShiftAssignment,
} from '../utils/operations';
import { StatusBadge } from './StatusBadge';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

function ModalFrame({ title, subtitle, onClose, children }: ModalFrameProps) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/50 p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3.5">
          <div>
            <h2 id="modal-heading" className="font-display text-base font-bold text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

/* ---------- Assign / Edit Shift Modal ---------- */
interface AssignShiftModalProps {
  officers: Officer[];
  shifts: RosterShift[];
  leaves: LeaveRecord[];
  initialOfficerId?: string | null;
  initialDate?: string;
  initialSite?: string;
  editingShift?: RosterShift | null;
  onClose: () => void;
  onSave: (shift: Omit<RosterShift, 'id'>, existingId?: string) => void;
}

export function AssignShiftModal({
  officers,
  shifts,
  leaves,
  initialOfficerId = null,
  initialDate = TODAY_ISO,
  initialSite = ALL_SITES[0],
  editingShift = null,
  onClose,
  onSave,
}: AssignShiftModalProps) {
  const [officerId, setOfficerId] = useState<string>(
    editingShift ? editingShift.officerId ?? '' : initialOfficerId ?? ''
  );
  const [site, setSite] = useState<string>(editingShift?.site ?? initialSite);
  const [date, setDate] = useState<string>(editingShift?.date ?? initialDate);
  const [shiftType, setShiftType] = useState<ShiftType>(editingShift?.shiftType ?? 'Day');
  const [startTime, setStartTime] = useState<string>(editingShift?.startTime ?? '06:00');
  const [endTime, setEndTime] = useState<string>(editingShift?.endTime ?? '18:00');
  const [status, setStatus] = useState<ShiftStatus>(
    editingShift?.status ?? (initialOfficerId ? 'Scheduled' : 'Open')
  );
  const [notes, setNotes] = useState<string>(editingShift?.notes ?? '');
  const [error, setError] = useState<string>('');
  const [pendingOverride, setPendingOverride] = useState<boolean>(false);

  const handleTypeChange = (type: ShiftType) => {
    setShiftType(type);
    if (type === 'Day') {
      setStartTime('06:00');
      setEndTime('18:00');
    } else {
      setStartTime('18:00');
      setEndTime('06:00');
    }
  };

  const conflicts = validateShiftAssignment(
    shifts,
    leaves,
    officerId || null,
    date,
    editingShift?.id
  );
  const hasConflicts = conflicts.length > 0;

  const hours = calculateShiftHours(startTime, endTime);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!site || !date || !startTime || !endTime) {
      setError('Site, date, and shift start/end times are required.');
      return;
    }
    setError('');

    if (hasConflicts && !pendingOverride) {
      setPendingOverride(true);
      return;
    }

    const assignedId = officerId || null;
    const resolvedStatus: ShiftStatus =
      !assignedId ? 'Open' : status === 'Open' ? 'Scheduled' : status;

    onSave(
      {
        date,
        startTime,
        endTime,
        shiftType,
        site,
        client: SITE_TO_CLIENT[site] ?? 'Northbridge Estates',
        officerId: assignedId,
        status: resolvedStatus,
        notes: notes.trim() || undefined,
      },
      editingShift?.id
    );
  };

  return (
    <ModalFrame
      title={editingShift ? 'Edit Roster Shift' : 'Assign Roster Shift'}
      subtitle={
        editingShift
          ? `Shift at ${editingShift.site} on ${formatDateGB(editingShift.date)}`
          : 'Schedule an officer or create an open shift'
      }
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="shift-site" className="block text-xs font-semibold text-slate-700 mb-1">
              Site
            </label>
            <select
              id="shift-site"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
            >
              {ALL_SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="shift-date" className="block text-xs font-semibold text-slate-700 mb-1">
              Shift Date
            </label>
            <input
              id="shift-date"
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPendingOverride(false);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="shift-officer" className="block text-xs font-semibold text-slate-700 mb-1">
            Assigned Officer
          </label>
          <select
            id="shift-officer"
            value={officerId}
            onChange={(e) => {
              const val = e.target.value;
              setOfficerId(val);
              setPendingOverride(false);
              if (!val) {
                setStatus('Open');
              } else if (status === 'Open') {
                setStatus('Scheduled');
              }
            }}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          >
            <option value="">Unassigned (Open shift needing cover)</option>
            {officers
              .filter((o) => o.status === 'Active')
              .map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.employeeCode} · {o.primarySite})
                </option>
              ))}
          </select>
        </div>

        {hasConflicts && (
          <div
            role="alert"
            className={`rounded-lg border px-3.5 py-2.5 text-xs ${
              pendingOverride
                ? 'border-red-300 bg-red-50 text-red-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  pendingOverride ? 'text-red-600' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <div className="space-y-1">
                <div className="font-semibold">
                  {pendingOverride
                    ? 'Confirm before saving: officer has a scheduling conflict'
                    : 'Scheduling conflict detected'}
                </div>
                <ul className="list-disc pl-4 space-y-0.5">
                  {conflicts.map((conflict, idx) => (
                    <li key={`${conflict.kind}-${idx}`}>{conflict.message}</li>
                  ))}
                </ul>
                {pendingOverride && (
                  <p className="pt-0.5 font-medium">
                    Choose another officer or date, or click &ldquo;Confirm &amp; Save Anyway&rdquo; to override.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-3 gap-3">
          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-1">Pattern</span>
            <div className="grid grid-cols-2 rounded-lg border border-slate-200 p-0.5 bg-slate-50">
              {(['Day', 'Night'] as ShiftType[]).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => handleTypeChange(type)}
                  className={`rounded-md py-1.5 text-xs font-semibold transition-colors ${
                    shiftType === type
                      ? 'bg-[#0a1628] text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {type}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="shift-start" className="block text-xs font-semibold text-slate-700 mb-1">
              Start
            </label>
            <input
              id="shift-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-mono tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="shift-end" className="block text-xs font-semibold text-slate-700 mb-1">
              End
            </label>
            <input
              id="shift-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-mono tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="shift-status" className="block text-xs font-semibold text-slate-700 mb-1">
              Shift Status
            </label>
            <select
              id="shift-status"
              value={!officerId ? 'Open' : status}
              disabled={!officerId}
              onChange={(e) => setStatus(e.target.value as ShiftStatus)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-500 focus:border-sky-500 focus:outline-none"
            >
              <option value="Scheduled">Scheduled</option>
              <option value="On duty">On duty</option>
              <option value="Completed">Completed</option>
              {!officerId && <option value="Open">Open</option>}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
              <span>Shift duration</span>
              <span className="font-mono font-bold text-slate-900 tabular-nums">{hours} h</span>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="shift-notes" className="block text-xs font-semibold text-slate-700 mb-1">
            Post Instructions (optional)
          </label>
          <input
            id="shift-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Gatehouse keys handover at 17:45"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors ${
              pendingOverride
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-sky-600 hover:bg-sky-700'
            }`}
          >
            {pendingOverride
              ? 'Confirm & Save Anyway'
              : editingShift
                ? 'Save Changes'
                : 'Save Shift'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- Shift Quick Detail Modal ---------- */
interface ShiftDetailModalProps {
  shift: RosterShift;
  officer: Officer | undefined;
  onClose: () => void;
  onEdit: (shift: RosterShift) => void;
  onDelete: (shiftId: string) => void;
  onOpenOfficerProfile: (officerId: string) => void;
}

export function ShiftDetailModal({
  shift,
  officer,
  onClose,
  onEdit,
  onDelete,
  onOpenOfficerProfile,
}: ShiftDetailModalProps) {
  const hours = calculateShiftHours(shift.startTime, shift.endTime);

  return (
    <ModalFrame
      title="Shift Details"
      subtitle={`${shift.site} · ${formatDateGB(shift.date)}`}
      onClose={onClose}
    >
      <div className="space-y-3 text-sm">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Status</span>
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
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Assigned Officer</span>
          {officer ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOfficerProfile(officer.id);
              }}
              className="font-semibold text-sky-700 hover:underline"
            >
              {officer.name} ({officer.employeeCode})
            </button>
          ) : (
            <span className="font-semibold text-red-600">Unassigned · Cover Needed</span>
          )}
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Client</span>
          <span className="font-medium text-slate-900">{shift.client}</span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Shift Time</span>
          <span className="font-mono font-medium text-slate-900 tabular-nums">
            {shift.startTime}–{shift.endTime} ({hours} h · {shift.shiftType})
          </span>
        </div>
        {shift.notes && (
          <div className="rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-700">
            {shift.notes}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={() => onDelete(shift.id)}
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
        >
          Remove Shift
        </button>

        <div className="flex items-center gap-2">
          {officer && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOfficerProfile(officer.id);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Officer Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(shift)}
            className="rounded-lg bg-[#0a1628] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            {officer ? 'Edit / Reassign' : 'Assign Officer'}
          </button>
        </div>
      </div>
    </ModalFrame>
  );
}

/* ---------- Renew / Update SIA Modal ---------- */
interface RenewSiaModalProps {
  officer: Officer;
  onClose: () => void;
  onSave: (sia: Officer['sia'], activateOfficer: boolean) => void;
}

export function RenewSiaModal({ officer, onClose, onSave }: RenewSiaModalProps) {
  const [licenceNumber, setLicenceNumber] = useState(officer.sia.licenceNumber);
  const [sector, setSector] = useState<SiaSector>(officer.sia.sector);
  const [issueDate, setIssueDate] = useState(TODAY_ISO);
  const [expiryDate, setExpiryDate] = useState(officer.sia.expiryDate);
  const [activate, setActivate] = useState(officer.status === 'Active');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!licenceNumber.trim() || !issueDate || !expiryDate) {
      setError('Please complete SIA licence number, issue date, and expiry date.');
      return;
    }
    if (expiryDate <= issueDate) {
      setError('Expiry date must be later than the issue date.');
      return;
    }
    onSave(
      {
        licenceNumber: licenceNumber.trim(),
        sector,
        issueDate,
        expiryDate,
      },
      activate
    );
  };

  return (
    <ModalFrame
      title="Update SIA Licence"
      subtitle={`${officer.name} · ${officer.employeeCode}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="sia-num" className="block text-xs font-semibold text-slate-700 mb-1">
            16-Digit SIA Licence Number
          </label>
          <input
            id="sia-num"
            type="text"
            value={licenceNumber}
            onChange={(e) => setLicenceNumber(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="sia-sector" className="block text-xs font-semibold text-slate-700 mb-1">
            Licence Sector
          </label>
          <select
            id="sia-sector"
            value={sector}
            onChange={(e) => setSector(e.target.value as SiaSector)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-sky-500 focus:outline-none"
          >
            <option value="Door Supervision">Door Supervision</option>
            <option value="Security Guarding">Security Guarding</option>
            <option value="CCTV (PSS)">CCTV (PSS)</option>
            <option value="Close Protection">Close Protection</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sia-issue" className="block text-xs font-semibold text-slate-700 mb-1">
              Issue Date
            </label>
            <input
              id="sia-issue"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="sia-expiry" className="block text-xs font-semibold text-slate-700 mb-1">
              Expiry Date
            </label>
            <input
              id="sia-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={activate}
            onChange={(e) => setActivate(e.target.checked)}
            className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
          />
          <span>Ensure officer status is set to Active for rostering</span>
        </label>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Save Licence
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- Edit or Add Officer Modal ---------- */
interface OfficerFormModalProps {
  editingOfficer?: Officer | null;
  onClose: () => void;
  onSave: (
    data: {
      name: string;
      role: string;
      primarySite: string;
      phone: string;
      email: string;
      payRate: number;
      status: 'Active' | 'Inactive';
      siaNumber: string;
      siaSector: SiaSector;
      siaExpiry: string;
    },
    existingId?: string
  ) => void;
}

export function OfficerFormModal({ editingOfficer, onClose, onSave }: OfficerFormModalProps) {
  const [name, setName] = useState(editingOfficer?.name ?? '');
  const [role, setRole] = useState(editingOfficer?.role ?? 'Security Officer');
  const [primarySite, setPrimarySite] = useState(editingOfficer?.primarySite ?? ALL_SITES[0]);
  const [phone, setPhone] = useState(editingOfficer?.phone ?? '');
  const [email, setEmail] = useState(editingOfficer?.email ?? '');
  const [payRate, setPayRate] = useState(String(editingOfficer?.payRate ?? '18.50'));
  const [status, setStatus] = useState<'Active' | 'Inactive'>(editingOfficer?.status ?? 'Active');
  const [siaNumber, setSiaNumber] = useState(editingOfficer?.sia.licenceNumber ?? '');
  const [siaSector, setSiaSector] = useState<SiaSector>(
    editingOfficer?.sia.sector ?? 'Security Guarding'
  );
  const [siaExpiry, setSiaExpiry] = useState(editingOfficer?.sia.expiryDate ?? '2028-11-27');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const rate = parseFloat(payRate);
    if (!name.trim() || !phone.trim() || !email.trim() || !siaNumber.trim() || Number.isNaN(rate) || rate <= 0) {
      setError('Please complete all required officer details and a valid hourly rate.');
      return;
    }
    onSave(
      {
        name: name.trim(),
        role: role.trim(),
        primarySite,
        phone: phone.trim(),
        email: email.trim(),
        payRate: rate,
        status,
        siaNumber: siaNumber.trim(),
        siaSector,
        siaExpiry,
      },
      editingOfficer?.id
    );
  };

  return (
    <ModalFrame
      title={editingOfficer ? 'Edit Officer Profile' : 'Add Security Officer'}
      subtitle={editingOfficer ? editingOfficer.employeeCode : 'Onboard a new SIA-licensed officer'}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="off-name" className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="off-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Marcus Bennett"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="off-role" className="block text-xs font-semibold text-slate-700 mb-1">
              Role
            </label>
            <input
              id="off-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="off-site" className="block text-xs font-semibold text-slate-700 mb-1">
              Primary Site
            </label>
            <select
              id="off-site"
              value={primarySite}
              onChange={(e) => setPrimarySite(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            >
              {ALL_SITES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="off-rate" className="block text-xs font-semibold text-slate-700 mb-1">
              Hourly Rate (£)
            </label>
            <input
              id="off-rate"
              type="number"
              step="0.25"
              value={payRate}
              onChange={(e) => setPayRate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="off-phone" className="block text-xs font-semibold text-slate-700 mb-1">
              Mobile Phone
            </label>
            <input
              id="off-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07700 900000"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="off-email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <input
              id="off-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@ahssecurity.co.uk"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="off-sia" className="block text-xs font-semibold text-slate-700 mb-1">
              SIA Number
            </label>
            <input
              id="off-sia"
              type="text"
              value={siaNumber}
              onChange={(e) => setSiaNumber(e.target.value)}
              placeholder="1042 0000 0000 0000"
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 font-mono text-xs focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="off-sector" className="block text-xs font-semibold text-slate-700 mb-1">
              SIA Sector
            </label>
            <select
              id="off-sector"
              value={siaSector}
              onChange={(e) => setSiaSector(e.target.value as SiaSector)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs focus:border-sky-500 focus:outline-none"
            >
              <option value="Security Guarding">Security Guarding</option>
              <option value="Door Supervision">Door Supervision</option>
              <option value="CCTV (PSS)">CCTV (PSS)</option>
              <option value="Close Protection">Close Protection</option>
            </select>
          </div>
          <div>
            <label htmlFor="off-exp" className="block text-xs font-semibold text-slate-700 mb-1">
              SIA Expiry
            </label>
            <input
              id="off-exp"
              type="date"
              value={siaExpiry}
              onChange={(e) => setSiaExpiry(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="off-status" className="block text-xs font-semibold text-slate-700 mb-1">
            Employment Status
          </label>
          <select
            id="off-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          >
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {error && <p className="text-xs font-medium text-red-600">{error}</p>}

        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            {editingOfficer ? 'Save Profile' : 'Add Officer'}
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- Add Certification Modal ---------- */
interface AddCertificationModalProps {
  officerName: string;
  onClose: () => void;
  onSave: (cert: Omit<Certification, 'id'>) => void;
}

export function AddCertificationModal({
  officerName,
  onClose,
  onSave,
}: AddCertificationModalProps) {
  const [name, setName] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(TODAY_ISO);
  const [expiryDate, setExpiryDate] = useState('2028-11-27');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !issuer.trim() || !issueDate || !expiryDate) {
      setError('All certification fields are required.');
      return;
    }
    onSave({ name: name.trim(), issuer: issuer.trim(), issueDate, expiryDate });
  };

  return (
    <ModalFrame
      title="Add Training Certification"
      subtitle={`Compliance record for ${officerName}`}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="cert-name" className="block text-xs font-semibold text-slate-700 mb-1">
            Qualification / Course Name
          </label>
          <input
            id="cert-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., First Aid at Work (Level 3)"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="cert-issuer" className="block text-xs font-semibold text-slate-700 mb-1">
            Awarding Body / Issuer
          </label>
          <input
            id="cert-issuer"
            type="text"
            value={issuer}
            onChange={(e) => setIssuer(e.target.value)}
            placeholder="e.g., St John Ambulance"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cert-issue" className="block text-xs font-semibold text-slate-700 mb-1">
              Issue Date
            </label>
            <input
              id="cert-issue"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="cert-exp" className="block text-xs font-semibold text-slate-700 mb-1">
              Expiry Date
            </label>
            <input
              id="cert-exp"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Add Certification
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- Log Leave Modal ---------- */
interface LogLeaveModalProps {
  officers: Officer[];
  initialOfficerId?: string;
  onClose: () => void;
  onSave: (leave: Omit<LeaveRecord, 'id'>) => void;
}

export function LogLeaveModal({
  officers,
  initialOfficerId,
  onClose,
  onSave,
}: LogLeaveModalProps) {
  const [officerId, setOfficerId] = useState(initialOfficerId ?? officers[0]?.id ?? '');
  const [startDate, setStartDate] = useState(TODAY_ISO);
  const [endDate, setEndDate] = useState(TODAY_ISO);
  const [type, setType] = useState<LeaveRecord['type']>('Holiday');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!officerId || !startDate || !endDate || endDate < startDate) {
      setError('Select an officer and a valid start/end date range.');
      return;
    }
    onSave({
      officerId,
      startDate,
      endDate,
      type,
      status: 'Approved',
      reason: reason.trim() || undefined,
    });
  };

  return (
    <ModalFrame title="Log Officer Leave" subtitle="Approved leave blocks double-rostering" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="lv-officer" className="block text-xs font-semibold text-slate-700 mb-1">
            Officer
          </label>
          <select
            id="lv-officer"
            value={officerId}
            onChange={(e) => setOfficerId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          >
            {officers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({o.employeeCode})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="lv-start" className="block text-xs font-semibold text-slate-700 mb-1">
              Start Date
            </label>
            <input
              id="lv-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="lv-end" className="block text-xs font-semibold text-slate-700 mb-1">
              End Date
            </label>
            <input
              id="lv-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>
        <div>
          <label htmlFor="lv-type" className="block text-xs font-semibold text-slate-700 mb-1">
            Leave Type
          </label>
          <select
            id="lv-type"
            value={type}
            onChange={(e) => setType(e.target.value as LeaveRecord['type'])}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          >
            <option value="Holiday">Holiday</option>
            <option value="Sick">Sick</option>
            <option value="Emergency">Emergency</option>
            <option value="Unpaid">Unpaid</option>
          </select>
        </div>
        <div>
          <label htmlFor="lv-reason" className="block text-xs font-semibold text-slate-700 mb-1">
            Note (optional)
          </label>
          <input
            id="lv-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Annual holiday"
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none"
          />
        </div>
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}
        <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700"
          >
            Save Leave
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/* ---------- Invoice Review Modal ---------- */
interface InvoiceModalProps {
  invoice: InvoiceAlert;
  onClose: () => void;
  onMarkPaid: (invoiceId: string) => void;
}

export function InvoiceModal({ invoice, onClose, onMarkPaid }: InvoiceModalProps) {
  return (
    <ModalFrame
      title={`Invoice ${invoice.invoiceNo}`}
      subtitle={invoice.client}
      onClose={onClose}
    >
      <div className="space-y-3 text-sm">
        <div className="flex justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Amount Due</span>
          <span className="font-mono font-bold text-slate-900 tabular-nums">
            {formatGBP(invoice.amount)}
          </span>
        </div>
        <div className="flex justify-between border-b border-slate-100 pb-2.5">
          <span className="text-slate-500">Overdue By</span>
          <StatusBadge label={`${invoice.daysOverdue} days overdue`} tone="bad" />
        </div>
        <div className="flex justify-between pb-1">
          <span className="text-slate-500">Client Account</span>
          <span className="font-medium text-slate-900">{invoice.client}</span>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2.5 border-t border-slate-100 pt-3">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => onMarkPaid(invoice.id)}
          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          Mark Payment Received
        </button>
      </div>
    </ModalFrame>
  );
}

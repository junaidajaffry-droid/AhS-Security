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

const INPUT_CLASS =
  'tactile-well w-full min-h-[44px] rounded-xl px-3 py-2 text-sm text-[#111827] placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:outline-none disabled:opacity-60';
const OPTION_CLASS = 'bg-white text-[#111827]';
const LABEL_CLASS = 'block text-xs font-semibold text-slate-700 mb-1';

interface ModalFrameProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}

function ModalFrame({ title, subtitle, onClose, children }: ModalFrameProps) {
  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-900/45 p-4 backdrop-blur-sm overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-heading"
        className="tactile-panel w-full max-w-lg rounded-2xl p-5"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3.5">
          <div>
            <h2 id="modal-heading" className="font-display text-base font-bold text-[#111827]">
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="btn-tactile grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-600 hover:text-[#111827]"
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
            <label htmlFor="shift-site" className={LABEL_CLASS}>
              Site
            </label>
            <select
              id="shift-site"
              value={site}
              onChange={(e) => setSite(e.target.value)}
              className={INPUT_CLASS}
            >
              {ALL_SITES.map((s) => (
                <option key={s} value={s} className={OPTION_CLASS}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="shift-date" className={LABEL_CLASS}>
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
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="shift-officer" className={LABEL_CLASS}>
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
            className={INPUT_CLASS}
          >
            <option value="" className={OPTION_CLASS}>
              Unassigned (Open shift needing cover)
            </option>
            {officers
              .filter((o) => o.status === 'Active')
              .map((o) => (
                <option key={o.id} value={o.id} className={OPTION_CLASS}>
                  {o.name} ({o.employeeCode} · {o.primarySite})
                </option>
              ))}
          </select>
        </div>

        {hasConflicts && (
          <div
            role="alert"
            className={`rounded-xl border px-3.5 py-2.5 text-xs ${
              pendingOverride
                ? 'border-rose-200 bg-rose-50 text-rose-950'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className={`h-4 w-4 shrink-0 mt-0.5 ${
                  pendingOverride ? 'text-rose-600' : 'text-amber-600'
                }`}
                aria-hidden="true"
              />
              <div className="space-y-1">
                <div className="font-bold">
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
                  <p className="pt-0.5 font-semibold">
                    Choose another officer or date, or click &ldquo;Confirm &amp; Save Anyway&rdquo; to override.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <span className={LABEL_CLASS}>Pattern</span>
            <div className="tactile-well grid grid-cols-2 gap-1 rounded-xl p-1 min-h-[44px]">
              {(['Day', 'Night'] as ShiftType[]).map((type) => {
                const isActive = shiftType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleTypeChange(type)}
                    className={`rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                      isActive
                        ? type === 'Day'
                          ? 'bg-orange-500 text-white shadow-sm'
                          : 'bg-slate-800 text-white shadow-sm'
                        : 'text-slate-600 hover:bg-white hover:text-[#111827]'
                    }`}
                  >
                    {type}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="shift-start" className={LABEL_CLASS}>
              Start
            </label>
            <input
              id="shift-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label htmlFor="shift-end" className={LABEL_CLASS}>
              End
            </label>
            <input
              id="shift-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="shift-status" className={LABEL_CLASS}>
              Shift Status
            </label>
            <select
              id="shift-status"
              value={!officerId ? 'Open' : status}
              disabled={!officerId}
              onChange={(e) => setStatus(e.target.value as ShiftStatus)}
              className={INPUT_CLASS}
            >
              <option value="Scheduled" className={OPTION_CLASS}>
                Scheduled
              </option>
              <option value="On duty" className={OPTION_CLASS}>
                On duty
              </option>
              <option value="Completed" className={OPTION_CLASS}>
                Completed
              </option>
              {!officerId && (
                <option value="Open" className={OPTION_CLASS}>
                  Open
                </option>
              )}
            </select>
          </div>

          <div className="flex flex-col justify-end">
            <div className="tactile-well min-h-[44px] rounded-xl px-3 py-2 text-xs text-slate-600 flex items-center justify-between">
              <span>Shift duration</span>
              <span className="font-mono font-bold text-orange-700 tabular-nums">{hours} h</span>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="shift-notes" className={LABEL_CLASS}>
            Post Instructions (optional)
          </label>
          <input
            id="shift-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Gatehouse keys handover at 17:45"
            className={INPUT_CLASS}
          />
        </div>

        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className={`rounded-xl px-4 py-2 text-xs font-semibold ${
              pendingOverride ? 'btn-tactile-rose' : 'btn-tactile-primary'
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
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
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
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <span className="text-slate-500">Assigned Officer</span>
          {officer ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOfficerProfile(officer.id);
              }}
              className="font-semibold text-orange-700 hover:underline"
            >
              {officer.name} ({officer.employeeCode})
            </button>
          ) : (
            <span className="font-semibold text-rose-700">Unassigned · Cover Needed</span>
          )}
        </div>
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <span className="text-slate-500">Client</span>
          <span className="font-medium text-[#111827]">{shift.client}</span>
        </div>
        <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
          <span className="text-slate-500">Shift Time</span>
          <span className="font-mono font-medium text-slate-800 tabular-nums">
            {shift.startTime}–{shift.endTime} ({hours} h · {shift.shiftType})
          </span>
        </div>
        {shift.notes && (
          <div className="tactile-well rounded-xl px-3 py-2.5 text-xs text-slate-700">
            {shift.notes}
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3.5">
        <button
          type="button"
          onClick={() => onDelete(shift.id)}
          className="btn-tactile-rose rounded-xl px-3.5 py-2 text-xs font-semibold"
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
              className="btn-tactile rounded-xl px-3.5 py-2 text-xs font-semibold text-[#111827]"
            >
              Officer Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onEdit(shift)}
            className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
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
          <label htmlFor="sia-num" className={LABEL_CLASS}>
            16-Digit SIA Licence Number
          </label>
          <input
            id="sia-num"
            type="text"
            value={licenceNumber}
            onChange={(e) => setLicenceNumber(e.target.value)}
            className={`${INPUT_CLASS} font-mono`}
          />
        </div>

        <div>
          <label htmlFor="sia-sector" className={LABEL_CLASS}>
            Licence Sector
          </label>
          <select
            id="sia-sector"
            value={sector}
            onChange={(e) => setSector(e.target.value as SiaSector)}
            className={INPUT_CLASS}
          >
            <option value="Door Supervision" className={OPTION_CLASS}>
              Door Supervision
            </option>
            <option value="Security Guarding" className={OPTION_CLASS}>
              Security Guarding
            </option>
            <option value="CCTV (PSS)" className={OPTION_CLASS}>
              CCTV (PSS)
            </option>
            <option value="Close Protection" className={OPTION_CLASS}>
              Close Protection
            </option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="sia-issue" className={LABEL_CLASS}>
              Issue Date
            </label>
            <input
              id="sia-issue"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="sia-expiry" className={LABEL_CLASS}>
              Expiry Date
            </label>
            <input
              id="sia-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>

        <label className="flex min-h-[44px] items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
          <input
            type="checkbox"
            checked={activate}
            onChange={(e) => setActivate(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 bg-white text-orange-600 focus:ring-orange-500 accent-orange-600"
          />
          <span>Ensure officer status is set to Active for rostering</span>
        </label>

        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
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
            <label htmlFor="off-name" className={LABEL_CLASS}>
              Full Name
            </label>
            <input
              id="off-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Marcus Bennett"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="off-role" className={LABEL_CLASS}>
              Role
            </label>
            <input
              id="off-role"
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="off-site" className={LABEL_CLASS}>
              Primary Site
            </label>
            <select
              id="off-site"
              value={primarySite}
              onChange={(e) => setPrimarySite(e.target.value)}
              className={INPUT_CLASS}
            >
              {ALL_SITES.map((s) => (
                <option key={s} value={s} className={OPTION_CLASS}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="off-rate" className={LABEL_CLASS}>
              Hourly Rate (£)
            </label>
            <input
              id="off-rate"
              type="number"
              step="0.25"
              value={payRate}
              onChange={(e) => setPayRate(e.target.value)}
              className={`${INPUT_CLASS} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="off-phone" className={LABEL_CLASS}>
              Mobile Phone
            </label>
            <input
              id="off-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="07700 900000"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="off-email" className={LABEL_CLASS}>
              Email
            </label>
            <input
              id="off-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@ahsgroup.co.uk"
              className={INPUT_CLASS}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="off-sia" className={LABEL_CLASS}>
              SIA Number
            </label>
            <input
              id="off-sia"
              type="text"
              value={siaNumber}
              onChange={(e) => setSiaNumber(e.target.value)}
              placeholder="1042 0000 0000 0000"
              className={`${INPUT_CLASS} font-mono text-xs`}
            />
          </div>
          <div>
            <label htmlFor="off-sector" className={LABEL_CLASS}>
              SIA Sector
            </label>
            <select
              id="off-sector"
              value={siaSector}
              onChange={(e) => setSiaSector(e.target.value as SiaSector)}
              className={`${INPUT_CLASS} text-xs`}
            >
              <option value="Security Guarding" className={OPTION_CLASS}>
                Security Guarding
              </option>
              <option value="Door Supervision" className={OPTION_CLASS}>
                Door Supervision
              </option>
              <option value="CCTV (PSS)" className={OPTION_CLASS}>
                CCTV (PSS)
              </option>
              <option value="Close Protection" className={OPTION_CLASS}>
                Close Protection
              </option>
            </select>
          </div>
          <div>
            <label htmlFor="off-exp" className={LABEL_CLASS}>
              SIA Expiry
            </label>
            <input
              id="off-exp"
              type="date"
              value={siaExpiry}
              onChange={(e) => setSiaExpiry(e.target.value)}
              className={`${INPUT_CLASS} text-xs tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="off-status" className={LABEL_CLASS}>
            Employment Status
          </label>
          <select
            id="off-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as 'Active' | 'Inactive')}
            className={INPUT_CLASS}
          >
            <option value="Active" className={OPTION_CLASS}>
              Active
            </option>
            <option value="Inactive" className={OPTION_CLASS}>
              Inactive
            </option>
          </select>
        </div>

        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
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
          <label htmlFor="cert-name" className={LABEL_CLASS}>
            Qualification / Course Name
          </label>
          <input
            id="cert-name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., First Aid at Work (Level 3)"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label htmlFor="cert-issuer" className={LABEL_CLASS}>
            Awarding Body / Issuer
          </label>
          <input
            id="cert-issuer"
            type="text"
            value={issuer}
            onChange={(e) => setIssuer(e.target.value)}
            placeholder="e.g., St John Ambulance"
            className={INPUT_CLASS}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="cert-issue" className={LABEL_CLASS}>
              Issue Date
            </label>
            <input
              id="cert-issue"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="cert-exp" className={LABEL_CLASS}>
              Expiry Date
            </label>
            <input
              id="cert-exp"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>
        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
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
          <label htmlFor="lv-officer" className={LABEL_CLASS}>
            Officer
          </label>
          <select
            id="lv-officer"
            value={officerId}
            onChange={(e) => setOfficerId(e.target.value)}
            className={INPUT_CLASS}
          >
            {officers.map((o) => (
              <option key={o.id} value={o.id} className={OPTION_CLASS}>
                {o.name} ({o.employeeCode})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="lv-start" className={LABEL_CLASS}>
              Start Date
            </label>
            <input
              id="lv-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="lv-end" className={LABEL_CLASS}>
              End Date
            </label>
            <input
              id="lv-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`${INPUT_CLASS} tabular-nums`}
            />
          </div>
        </div>
        <div>
          <label htmlFor="lv-type" className={LABEL_CLASS}>
            Leave Type
          </label>
          <select
            id="lv-type"
            value={type}
            onChange={(e) => setType(e.target.value as LeaveRecord['type'])}
            className={INPUT_CLASS}
          >
            <option value="Holiday" className={OPTION_CLASS}>
              Holiday
            </option>
            <option value="Sick" className={OPTION_CLASS}>
              Sick
            </option>
            <option value="Emergency" className={OPTION_CLASS}>
              Emergency
            </option>
            <option value="Unpaid" className={OPTION_CLASS}>
              Unpaid
            </option>
          </select>
        </div>
        <div>
          <label htmlFor="lv-reason" className={LABEL_CLASS}>
            Note (optional)
          </label>
          <input
            id="lv-reason"
            type="text"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g., Annual holiday"
            className={INPUT_CLASS}
          />
        </div>
        {error && <p className="text-xs font-semibold text-rose-700">{error}</p>}
        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-tactile-primary rounded-xl px-4 py-2 text-xs font-semibold"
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
        <div className="flex justify-between border-b border-slate-200 pb-2.5">
          <span className="text-slate-500">Amount Due</span>
          <span className="font-mono font-bold text-[#111827] tabular-nums">
            {formatGBP(invoice.amount)}
          </span>
        </div>
        <div className="flex justify-between border-b border-slate-200 pb-2.5">
          <span className="text-slate-500">Overdue By</span>
          <StatusBadge label={`${invoice.daysOverdue} days overdue`} tone="bad" />
        </div>
        <div className="flex justify-between pb-1">
          <span className="text-slate-500">Client Account</span>
          <span className="font-medium text-[#111827]">{invoice.client}</span>
        </div>
      </div>
      <div className="mt-5 flex justify-end gap-2.5 border-t border-slate-200 pt-3.5">
        <button
          type="button"
          onClick={onClose}
          className="btn-tactile rounded-xl px-4 py-2 text-xs font-semibold text-slate-700"
        >
          Close
        </button>
        <button
          type="button"
          onClick={() => onMarkPaid(invoice.id)}
          className="btn-tactile-emerald rounded-xl px-4 py-2 text-xs font-bold"
        >
          Mark Payment Received
        </button>
      </div>
    </ModalFrame>
  );
}

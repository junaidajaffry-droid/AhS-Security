import type {
  AttentionItem,
  InvoiceAlert,
  LeaveRecord,
  Officer,
  RosterShift,
} from '../types/security';

export interface SiaStatusResult {
  state: 'Valid' | 'Expiring' | 'Expired';
  daysRemaining: number;
}

export function parseIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

export function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = parseIsoDate(isoDate);
  d.setDate(d.getDate() + days);
  return toIsoDate(d);
}

export function getMondayOfWeek(isoDate: string): string {
  const d = parseIsoDate(isoDate);
  const day = d.getDay(); // 0 = Sun, 1 = Mon ...
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  return toIsoDate(d);
}

export function getWeekDays(mondayIso: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysIso(mondayIso, i));
}

export function getSiaStatus(expiryIso: string, refIso: string): SiaStatusResult {
  const exp = parseIsoDate(expiryIso).getTime();
  const ref = parseIsoDate(refIso).getTime();
  const daysRemaining = Math.round((exp - ref) / (1000 * 60 * 60 * 24));
  if (daysRemaining < 0) {
    return { state: 'Expired', daysRemaining };
  }
  if (daysRemaining <= 30) {
    return { state: 'Expiring', daysRemaining };
  }
  return { state: 'Valid', daysRemaining };
}

export function calculateShiftHours(startTime: string, endTime: string): number {
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startMins = (sh || 0) * 60 + (sm || 0);
  let endMins = (eh || 0) * 60 + (em || 0);
  if (endMins <= startMins) {
    endMins += 24 * 60;
  }
  return Math.round(((endMins - startMins) / 60) * 100) / 100;
}

export function calculateOfficerRosterStats(
  shifts: RosterShift[],
  officer: Officer,
  weekStartIso: string,
  weekEndIso: string
): { shiftCount: number; totalHours: number; estimatedPay: number } {
  const matching = shifts.filter(
    (s) =>
      s.officerId === officer.id &&
      s.date >= weekStartIso &&
      s.date <= weekEndIso
  );
  const totalHours = matching.reduce(
    (acc, s) => acc + calculateShiftHours(s.startTime, s.endTime),
    0
  );
  const roundedHours = Math.round(totalHours * 10) / 10;
  const estimatedPay = Math.round(roundedHours * officer.payRate * 100) / 100;
  return {
    shiftCount: matching.length,
    totalHours: roundedHours,
    estimatedPay,
  };
}

export function isOfficerOnLeave(
  leaves: LeaveRecord[],
  officerId: string,
  dateIso: string
): LeaveRecord | undefined {
  return leaves.find(
    (l) =>
      l.officerId === officerId &&
      l.status === 'Approved' &&
      dateIso >= l.startDate &&
      dateIso <= l.endDate
  );
}

export interface ShiftConflict {
  kind: 'leave' | 'double-booked';
  message: string;
}

export function validateShiftAssignment(
  shifts: RosterShift[],
  leaves: LeaveRecord[],
  officerId: string | null | undefined,
  dateIso: string,
  excludeShiftId?: string
): ShiftConflict[] {
  if (!officerId || !dateIso) return [];

  const conflicts: ShiftConflict[] = [];

  const matchingLeaves = leaves.filter(
    (l) =>
      l.officerId === officerId &&
      dateIso >= l.startDate &&
      dateIso <= l.endDate
  );
  for (const leave of matchingLeaves) {
    const statusLabel = leave.status === 'Approved' ? 'approved' : 'pending';
    conflicts.push({
      kind: 'leave',
      message: `Officer has ${statusLabel} ${leave.type.toLowerCase()} leave on ${formatDateGB(dateIso)}.`,
    });
  }

  const overlappingShifts = shifts.filter(
    (s) =>
      s.officerId === officerId &&
      s.date === dateIso &&
      s.id !== excludeShiftId
  );
  for (const existing of overlappingShifts) {
    conflicts.push({
      kind: 'double-booked',
      message: `Double-booked: already assigned to ${existing.site} (${existing.startTime}–${existing.endTime}) on ${formatDateGB(dateIso)}.`,
    });
  }

  return conflicts;
}

export function detectShiftConflicts(
  shifts: RosterShift[],
  leaves: LeaveRecord[],
  officerId: string,
  dateIso: string,
  excludeShiftId?: string
): string | null {
  const conflicts = validateShiftAssignment(
    shifts,
    leaves,
    officerId,
    dateIso,
    excludeShiftId
  );
  return conflicts.length > 0 ? conflicts[0].message : null;
}

export function formatDateGB(isoDate: string): string {
  if (!isoDate) return '—';
  const d = parseIsoDate(isoDate);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDayGB(isoDate: string): { weekday: string; dayNum: string; month: string } {
  const d = parseIsoDate(isoDate);
  return {
    weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
    dayNum: String(d.getDate()).padStart(2, '0'),
    month: d.toLocaleDateString('en-GB', { month: 'short' }),
  };
}

export function formatGBP(amount: number): string {
  return '£' + Math.round(amount).toLocaleString('en-GB');
}

export function formatGBPExact(amount: number): string {
  return '£' + amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function computeAttentionItems(
  officers: Officer[],
  shifts: RosterShift[],
  invoices: InvoiceAlert[],
  todayIso: string
): AttentionItem[] {
  const items: AttentionItem[] = [];

  for (const officer of officers) {
    const sia = getSiaStatus(officer.sia.expiryDate, todayIso);
    if (sia.state === 'Expired' && officer.status === 'Active') {
      items.push({
        id: `sia-${officer.id}`,
        kind: 'sia',
        severity: 'bad',
        title: `SIA expired: ${officer.name}`,
        subtitle: `Expired ${formatDateGB(officer.sia.expiryDate)} · Renew licence immediately`,
        officerId: officer.id,
      });
    } else if (sia.state === 'Expiring' && sia.daysRemaining <= 14) {
      items.push({
        id: `sia-${officer.id}`,
        kind: 'sia',
        severity: 'bad',
        title: `SIA expiring: ${officer.name}`,
        subtitle: `Expires ${formatDateGB(officer.sia.expiryDate)} (${sia.daysRemaining}d) · Renew before next rota`,
        officerId: officer.id,
      });
    }
  }

  const tomorrowIso = addDaysIso(todayIso, 1);
  for (const shift of shifts) {
    if (shift.status === 'Open' && (shift.date === todayIso || shift.date === tomorrowIso)) {
      const whenLabel = shift.date === todayIso ? 'today' : 'tomorrow';
      items.push({
        id: `open-${shift.id}`,
        kind: 'open-shift',
        severity: 'bad',
        title: `Open ${shift.shiftType.toLowerCase()} shift: ${shift.site}`,
        subtitle: `Cover needed ${whenLabel} ${shift.startTime}–${shift.endTime}`,
        shiftId: shift.id,
      });
    }
  }

  for (const inv of invoices) {
    if (inv.status === 'Overdue') {
      items.push({
        id: `inv-${inv.id}`,
        kind: 'invoice',
        severity: 'info',
        title: `Client invoice overdue: ${inv.client}`,
        subtitle: `${formatGBP(inv.amount)} · ${inv.daysOverdue} days late (${inv.invoiceNo})`,
        invoiceId: inv.id,
      });
    }
  }

  return items;
}

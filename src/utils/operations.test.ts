import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDaysIso,
  calculateOfficerRosterStats,
  calculateShiftHours,
  computeAttentionItems,
  detectShiftConflicts,
  getMondayOfWeek,
  getSiaStatus,
  getWeekDays,
  validateShiftAssignment,
} from './operations';
import type { InvoiceAlert, LeaveRecord, Officer, RosterShift } from '../types/security';

const sampleOfficer: Officer = {
  id: 'off-1',
  employeeCode: 'AHS-1001',
  name: 'Priya Sharma',
  role: 'Security Officer',
  status: 'Active',
  primarySite: 'Birmingham Hospital',
  phone: '07700 900123',
  email: 'priya@ahssecurity.co.uk',
  payRate: 18.5,
  joinedDate: '2024-03-10',
  emergencyContact: { name: 'Raj Sharma', relation: 'Spouse', phone: '07700 900999' },
  sia: {
    licenceNumber: '1042 8831 9920 4412',
    sector: 'Security Guarding',
    issueDate: '2023-12-03',
    expiryDate: '2026-12-02',
  },
  vettingStatus: 'BS 7858 Cleared',
  rightToWork: 'Verified (UK/Settled)',
  uniformIssued: ['High-Vis Jacket', 'Body Worn Camera'],
  punctualityRate: 98.4,
  hoursLast30Days: 168,
  canCommunicate: true,
  certifications: [],
  notes: [],
};

test('getSiaStatus evaluates Valid, Expiring, and Expired accurately', () => {
  assert.deepEqual(getSiaStatus('2026-12-02', '2026-11-27'), {
    state: 'Expiring',
    daysRemaining: 5,
  });
  assert.deepEqual(getSiaStatus('2026-11-20', '2026-11-27'), {
    state: 'Expired',
    daysRemaining: -7,
  });
  assert.deepEqual(getSiaStatus('2027-06-15', '2026-11-27'), {
    state: 'Valid',
    daysRemaining: 200,
  });
});

test('calculateShiftHours handles day and overnight shifts', () => {
  assert.equal(calculateShiftHours('06:00', '18:00'), 12);
  assert.equal(calculateShiftHours('18:00', '06:00'), 12);
  assert.equal(calculateShiftHours('08:30', '17:00'), 8.5);
});

test('getMondayOfWeek and getWeekDays return Monday-Sunday range', () => {
  // 2026-11-27 is a Friday -> Monday is 2026-11-23
  const monday = getMondayOfWeek('2026-11-27');
  assert.equal(monday, '2026-11-23');
  const days = getWeekDays(monday);
  assert.equal(days.length, 7);
  assert.equal(days[0], '2026-11-23');
  assert.equal(days[6], '2026-11-29');
  assert.equal(addDaysIso('2026-11-27', 1), '2026-11-28');
});

test('calculateOfficerRosterStats totals hours and GBP pay for a week', () => {
  const shifts: RosterShift[] = [
    {
      id: 's1',
      date: '2026-11-23',
      startTime: '06:00',
      endTime: '18:00',
      shiftType: 'Day',
      site: 'Birmingham Hospital',
      client: 'Midland Health Trust',
      officerId: 'off-1',
      status: 'Completed',
    },
    {
      id: 's2',
      date: '2026-11-25',
      startTime: '18:00',
      endTime: '06:00',
      shiftType: 'Night',
      site: 'Birmingham Hospital',
      client: 'Midland Health Trust',
      officerId: 'off-1',
      status: 'Scheduled',
    },
    {
      id: 's3',
      date: '2026-12-05',
      startTime: '06:00',
      endTime: '18:00',
      shiftType: 'Day',
      site: 'Birmingham Hospital',
      client: 'Midland Health Trust',
      officerId: 'off-1',
      status: 'Scheduled',
    },
  ];
  const stats = calculateOfficerRosterStats(shifts, sampleOfficer, '2026-11-23', '2026-11-29');
  assert.equal(stats.shiftCount, 2);
  assert.equal(stats.totalHours, 24);
  assert.equal(stats.estimatedPay, 444);
});

test('detectShiftConflicts flags approved leave and duplicate daily shifts', () => {
  const shifts: RosterShift[] = [
    {
      id: 's1',
      date: '2026-11-27',
      startTime: '06:00',
      endTime: '18:00',
      shiftType: 'Day',
      site: 'Canary Wharf Tower',
      client: 'Northbridge Estates',
      officerId: 'off-1',
      status: 'Scheduled',
    },
  ];
  const leaves: LeaveRecord[] = [
    {
      id: 'l1',
      officerId: 'off-1',
      startDate: '2026-11-28',
      endDate: '2026-11-29',
      type: 'Holiday',
      status: 'Approved',
    },
  ];

  assert.match(
    detectShiftConflicts(shifts, leaves, 'off-1', '2026-11-27') ?? '',
    /Double-booked/
  );
  assert.equal(detectShiftConflicts(shifts, leaves, 'off-1', '2026-11-27', 's1'), null);
  assert.match(
    detectShiftConflicts(shifts, leaves, 'off-1', '2026-11-28') ?? '',
    /approved holiday leave/
  );
  assert.equal(detectShiftConflicts(shifts, leaves, 'off-1', '2026-11-30'), null);
});

test('validateShiftAssignment returns all leave and double-booking conflicts', () => {
  const shifts: RosterShift[] = [
    {
      id: 's1',
      date: '2026-11-28',
      startTime: '06:00',
      endTime: '18:00',
      shiftType: 'Day',
      site: 'London Estate',
      client: 'Northbridge Estates',
      officerId: 'off-1',
      status: 'Scheduled',
    },
  ];
  const leaves: LeaveRecord[] = [
    {
      id: 'l1',
      officerId: 'off-1',
      startDate: '2026-11-28',
      endDate: '2026-11-29',
      type: 'Sick',
      status: 'Pending',
    },
  ];

  const both = validateShiftAssignment(shifts, leaves, 'off-1', '2026-11-28');
  assert.equal(both.length, 2);
  assert.equal(both[0].kind, 'leave');
  assert.equal(both[1].kind, 'double-booked');

  assert.deepEqual(validateShiftAssignment(shifts, leaves, null, '2026-11-28'), []);
  assert.deepEqual(validateShiftAssignment(shifts, leaves, 'off-1', '2026-11-30'), []);
});

test('computeAttentionItems surfaces SIA expiry, open shifts, and overdue invoices', () => {
  const shifts: RosterShift[] = [
    {
      id: 's-open',
      date: '2026-11-27',
      startTime: '18:00',
      endTime: '06:00',
      shiftType: 'Night',
      site: 'Manchester Retail Park',
      client: 'Oakline Retail',
      officerId: null,
      status: 'Open',
    },
  ];
  const invoices: InvoiceAlert[] = [
    { id: 'inv-1', client: 'Oakline Retail', invoiceNo: 'INV-882', amount: 6190, daysOverdue: 14, status: 'Overdue' },
  ];
  const items = computeAttentionItems([sampleOfficer], shifts, invoices, '2026-11-27');
  assert.equal(items.length, 3);
  assert.equal(items[0].kind, 'sia');
  assert.equal(items[1].kind, 'open-shift');
  assert.equal(items[2].kind, 'invoice');
});

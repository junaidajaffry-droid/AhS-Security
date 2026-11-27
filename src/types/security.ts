export type NavSection =
  | 'dashboard'
  | 'roster'
  | 'staff'
  | 'officer-profile'
  | 'attendance'
  | 'extra'
  | 'leave'
  | 'incident'
  | 'complainant'
  | 'duty';

export type OfficerStatus = 'Active' | 'Inactive';

export type SiaSector =
  | 'Door Supervision'
  | 'Security Guarding'
  | 'CCTV (PSS)'
  | 'Close Protection';

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  issueDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
}

export interface OperationalNote {
  id: string;
  author: string;
  createdAt: string; // YYYY-MM-DD
  category: 'Compliance' | 'Performance' | 'Uniform' | 'General';
  text: string;
}

export interface Officer {
  id: string;
  employeeCode: string;
  name: string;
  role: string;
  status: OfficerStatus;
  primarySite: string;
  phone: string;
  email: string;
  payRate: number; // GBP per hour
  joinedDate: string; // YYYY-MM-DD
  emergencyContact: {
    name: string;
    relation: string;
    phone: string;
  };
  sia: {
    licenceNumber: string;
    sector: SiaSector;
    issueDate: string; // YYYY-MM-DD
    expiryDate: string; // YYYY-MM-DD
  };
  vettingStatus: 'BS 7858 Cleared' | 'Pending Review' | 'Renewal Due';
  rightToWork: 'Verified (UK/Settled)' | 'Visa Checked';
  uniformIssued: string[];
  punctualityRate: number; // 0 - 100
  hoursLast30Days: number;
  certifications: Certification[];
  notes: OperationalNote[];
}

export type ShiftType = 'Day' | 'Night';
export type ShiftStatus = 'On duty' | 'Scheduled' | 'Open' | 'Completed';

export interface RosterShift {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  shiftType: ShiftType;
  site: string;
  client: string;
  officerId: string | null; // null when Open / unassigned
  status: ShiftStatus;
  notes?: string;
}

export interface ClientAccount {
  id: string;
  name: string;
  ref: string;
  sites: string[];
  hours30d: number;
  status: 'Active' | 'Inactive';
}

export interface LeaveRecord {
  id: string;
  officerId: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  type: 'Holiday' | 'Sick' | 'Emergency' | 'Unpaid';
  status: 'Approved' | 'Pending';
  reason?: string;
}

export interface IncidentRecord {
  id: string;
  ref: string;
  date: string; // YYYY-MM-DD
  site: string;
  client: string;
  type: string;
  reportedByOfficerId: string;
  severity: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Closed';
  summary: string;
}

export interface ComplaintRecord {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  reportedBy: string;
  againstOfficerId: string | null;
  againstName: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Open' | 'Closed';
}

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  officerId: string;
  site: string;
  scheduledStart: string;
  scheduledEnd: string;
  checkIn: string | null;
  checkOut: string | null;
  status: 'On site' | 'Completed' | 'Late' | 'Missed' | 'Scheduled';
}

export interface ExtraCoverRequest {
  id: string;
  site: string;
  client: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
  requestedBy: string;
  status: 'Open' | 'Filled';
  assignedOfficerId: string | null;
}

export interface ContractRecord {
  id: string;
  contractNo: string;
  client: string;
  startDate: string;
  endDate: string;
  status: 'Running' | 'Pending' | 'Expiring';
}

export interface InvoiceAlert {
  id: string;
  client: string;
  invoiceNo: string;
  amount: number;
  daysOverdue: number;
  status: 'Overdue' | 'Paid';
}

export interface DutyPattern {
  id: string;
  duty: string;
  hours: number;
  rate: number;
  guardsPerPost: number;
}

export interface AttentionItem {
  id: string;
  kind: 'sia' | 'open-shift' | 'invoice';
  severity: 'bad' | 'info';
  title: string;
  subtitle: string;
  officerId?: string;
  shiftId?: string;
  invoiceId?: string;
}

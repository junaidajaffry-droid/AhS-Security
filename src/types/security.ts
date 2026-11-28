export type NavSection =
  | 'dashboard'
  | 'roster'
  | 'live-map'
  | 'staff'
  | 'communications'
  | 'officer-profile'
  | 'officer-dashboard'
  | 'attendance'
  | 'extra'
  | 'leave'
  | 'incident'
  | 'complainant'
  | 'duty';

export type UserRole = 'admin' | 'officer';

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
  canCommunicate: boolean;
  ownerUid?: string;
  certifications: Certification[];
  notes: OperationalNote[];
}

export type DutyStatus = 'On Duty' | 'Off Duty' | 'Break';
export type GpsStatus = 'Active' | 'Permission Denied' | 'Signal Unavailable' | 'Off Duty';

export interface GuardLocation {
  officerId: string;
  officerUid: string;
  officerName: string;
  site: string;
  lat: number;
  lng: number;
  accuracy: number;
  heading?: number | null;
  speed?: number | null;
  dutyStatus: DutyStatus;
  gpsStatus: GpsStatus;
  updatedAt: string; // ISO timestamp
  lastCheckInAt?: string; // ISO timestamp
}

export interface LocationBreadcrumb {
  id: string;
  officerId: string;
  site: string;
  lat: number;
  lng: number;
  accuracy: number;
  recordedAt: string;
}

export interface ChatMessage {
  id: string;
  officerId: string;
  senderRole: UserRole;
  senderName: string;
  type: 'text' | 'voice';
  text?: string;
  audioUrl?: string;
  audioMimeType?: string;
  audioDurationSec?: number;
  readByAdmin: boolean;
  readByOfficer: boolean;
  createdAt: string; // ISO timestamp
}

export type VideoCallStatus =
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'ended'
  | 'declined'
  | 'missed';

export interface VideoCallSession {
  id: string;
  officerId: string;
  officerUid: string;
  officerName: string;
  adminUid: string;
  adminName: string;
  status: VideoCallStatus;
  offerSdp?: string;
  answerSdp?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IceCandidatePayload {
  id?: string;
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  senderUid: string;
  officerUid: string;
}

export interface AuthSessionState {
  mode: 'firebase' | 'demo';
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  officerId?: string;
  emailVerified: boolean;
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

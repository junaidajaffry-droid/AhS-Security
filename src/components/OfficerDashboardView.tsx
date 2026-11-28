import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  LocateFixed,
  MapPin,
  Navigation,
  PhoneIncoming,
  PhoneOff,
  Power,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { TODAY_ISO } from '../data/seedData';
import { useGuardGeolocation, type GeolocationSample } from '../hooks/useGuardGeolocation';
import type {
  ChatMessage,
  DutyStatus,
  GpsStatus,
  GuardLocation,
  Officer,
  RosterShift,
  VideoCallSession,
} from '../types/security';
import {
  SITE_COORDINATES,
  evaluateGuardLocationStatus,
} from '../utils/geolocation';
import {
  calculateShiftHours,
  formatDateGB,
  formatShortDayGB,
  getInitials,
  getSiaStatus,
} from '../utils/operations';
import { CommunicationsPanel } from './CommunicationsPanel';
import { StatusBadge } from './StatusBadge';

interface OfficerDashboardViewProps {
  officer: Officer;
  allOfficers: Officer[];
  shifts: RosterShift[];
  location: GuardLocation | undefined;
  messages: ChatMessage[];
  incomingCall: VideoCallSession | null;
  onSelectOfficerAccount: (officerId: string) => void;
  onSetDutyStatus: (officerId: string, dutyStatus: DutyStatus) => void;
  onPublishLocation: (
    officerId: string,
    sample: GeolocationSample,
    dutyStatus: DutyStatus
  ) => void;
  onUpdateGpsStatus: (officerId: string, gpsStatus: GpsStatus) => void;
  onSendText: (officerId: string, text: string) => void;
  onSendVoice: (
    officerId: string,
    blob: Blob,
    mimeType: string,
    durationSec: number
  ) => Promise<void>;
  onMarkRead: (officerId: string) => void;
  onAcceptCall: (call: VideoCallSession) => void;
  onDeclineCall: (callId: string) => void;
}

export function OfficerDashboardView({
  officer,
  allOfficers,
  shifts,
  location,
  messages,
  incomingCall,
  onSelectOfficerAccount,
  onSetDutyStatus,
  onPublishLocation,
  onUpdateGpsStatus,
  onSendText,
  onSendVoice,
  onMarkRead,
  onAcceptCall,
  onDeclineCall,
}: OfficerDashboardViewProps) {
  const dutyStatus: DutyStatus = location?.dutyStatus ?? 'Off Duty';

  const { gpsStatus, errorMsg, checkingIn, manualCheckIn } = useGuardGeolocation({
    enabled: true,
    dutyStatus,
    onPublishLocation: (sample) => onPublishLocation(officer.id, sample, dutyStatus),
    onStatusChange: (nextGps) => onUpdateGpsStatus(officer.id, nextGps),
  });

  const officerShifts = shifts
    .filter((s) => s.officerId === officer.id)
    .sort((a, b) => a.date.localeCompare(b.date));
  const todayShift = officerShifts.find((s) => s.date === TODAY_ISO) ?? officerShifts[0];
  const sia = getSiaStatus(officer.sia.expiryDate, TODAY_ISO);
  const siteInfo = SITE_COORDINATES[todayShift?.site ?? officer.primarySite];

  const evalStatus = location
    ? evaluateGuardLocationStatus(location, officer.primarySite)
    : null;

  const statusBarLabel =
    dutyStatus !== 'On Duty'
      ? 'Off Duty'
      : gpsStatus === 'Permission Denied'
        ? 'GPS Permission Required'
        : gpsStatus === 'Active'
          ? 'On Duty - Location Shared'
          : 'On Duty - Acquiring GPS';

  const statusBarTone =
    dutyStatus !== 'On Duty'
      ? 'neutral'
      : gpsStatus === 'Permission Denied'
        ? 'bad'
        : gpsStatus === 'Active'
          ? 'ok'
          : 'warn';

  return (
    <div className="space-y-5">
      {/* Incoming Video Call 3D Alert Banner */}
      {incomingCall && incomingCall.status === 'ringing' && (
        <div
          role="alert"
          className="tactile-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl border-orange-300 bg-gradient-to-r from-orange-50 via-white to-emerald-50 px-5 py-4 shadow-[0_18px_40px_-10px_rgba(249,115,22,0.25)]"
        >
          <div className="flex items-center gap-3.5">
            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-100 border border-orange-300 text-orange-700 guard-ring-active">
              <PhoneIncoming className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#111827]">
                Incoming Video Call from {incomingCall.adminName}
              </div>
              <div className="text-xs text-slate-600">
                AHS 24/7 Control Room is requesting a live 1-on-1 field check-in
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onDeclineCall(incomingCall.id)}
              className="btn-tactile-rose inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold"
            >
              <PhoneOff className="h-4 w-4" aria-hidden="true" />
              <span>Decline</span>
            </button>
            <button
              type="button"
              onClick={() => onAcceptCall(incomingCall)}
              className="btn-tactile-emerald inline-flex min-h-[48px] items-center gap-2 rounded-2xl px-6 py-2.5 text-sm font-bold"
            >
              <Video className="h-4 w-4" aria-hidden="true" />
              <span>Accept Video Call</span>
            </button>
          </div>
        </div>
      )}

      {/* Duty & Location Status Bar */}
      <div className="tactile-panel rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={`grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange-50 border border-orange-200 font-display text-sm font-extrabold text-[#111827] ${
                dutyStatus === 'On Duty'
                  ? gpsStatus === 'Permission Denied'
                    ? 'guard-ring-alert'
                    : 'guard-ring-active'
                  : 'guard-ring-idle'
              }`}
            >
              {getInitials(officer.name)}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-base font-bold text-[#111827]">
                  Officer Duty Portal · {officer.name}
                </h1>
                <StatusBadge label={statusBarLabel} tone={statusBarTone} />
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="font-mono font-semibold text-orange-700">
                  {officer.employeeCode}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                  {officer.primarySite}
                </span>
                {location && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {location.lat.toFixed(5)}, {location.lng.toFixed(5)} (±{location.accuracy} m) ·{' '}
                    {evalStatus?.relativeAgeLabel}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={officer.id}
              onChange={(e) => onSelectOfficerAccount(e.target.value)}
              aria-label="Preview active officer account"
              className="tactile-well min-h-[48px] rounded-xl px-3 py-2 text-xs font-semibold text-[#111827] focus:border-orange-400 focus:bg-white focus:outline-none"
            >
              {allOfficers.map((o) => (
                <option key={o.id} value={o.id} className="bg-white text-[#111827]">
                  {o.name} ({o.employeeCode})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onSetDutyStatus(
                  officer.id,
                  dutyStatus === 'On Duty' ? 'Off Duty' : 'On Duty'
                )
              }
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap ${
                dutyStatus === 'On Duty'
                  ? 'btn-tactile'
                  : 'btn-tactile-emerald'
              }`}
            >
              <Power className="h-4 w-4" aria-hidden="true" />
              <span>{dutyStatus === 'On Duty' ? 'Go Off Duty' : 'Start Shift (On Duty)'}</span>
            </button>

            <button
              type="button"
              onClick={manualCheckIn}
              disabled={checkingIn}
              className="btn-tactile-primary inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold whitespace-nowrap disabled:opacity-60"
            >
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              <span>{checkingIn ? 'Locating…' : 'Check-In Location'}</span>
            </button>
          </div>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
            <button
              type="button"
              onClick={manualCheckIn}
              className="btn-tactile min-h-[44px] rounded-xl px-3.5 py-1.5 text-xs font-semibold"
            >
              Retry GPS
            </button>
          </div>
        )}
      </div>

      {/* Main 2-Column Layout */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7 space-y-5">
          {/* Today's Assigned Post & SIA Summary */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  Current Site Post
                </span>
                <Navigation className="h-4 w-4 text-orange-600" aria-hidden="true" />
              </div>
              <div className="mt-2 font-display text-base font-bold text-[#111827]">
                {todayShift?.site ?? officer.primarySite}
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                {siteInfo?.address ?? 'Assigned security post'}
              </p>
              {todayShift && (
                <div className="tactile-well mt-3 rounded-xl px-3.5 py-2.5 text-xs">
                  <div className="font-mono font-semibold text-orange-700 tabular-nums">
                    {formatDateGB(todayShift.date)} · {todayShift.startTime}–{todayShift.endTime} (
                    {calculateShiftHours(todayShift.startTime, todayShift.endTime)} h)
                  </div>
                  {todayShift.notes && (
                    <p className="mt-1 text-slate-600">{todayShift.notes}</p>
                  )}
                </div>
              )}
            </div>

            <div className="tactile-panel tactile-card-3d rounded-2xl p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">
                  SIA &amp; AHS Accreditation
                </span>
                <ShieldCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              </div>
              <div className="mt-2 flex items-center gap-2">
                <span className="font-mono text-sm font-bold text-[#111827]">
                  {officer.sia.licenceNumber}
                </span>
              </div>
              <div className="mt-1 text-xs text-slate-600">
                {officer.sia.sector} · Expires {formatDateGB(officer.sia.expiryDate)}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={
                    sia.state === 'Valid'
                      ? `Valid (${sia.daysRemaining}d)`
                      : sia.state === 'Expiring'
                        ? `Expiring (${sia.daysRemaining}d)`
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
                <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  {officer.vettingStatus}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-200/80 pt-2.5 text-[10px] font-semibold text-slate-600">
                <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5">SIA Licensed</span>
                <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5">BS7858 Vetted</span>
                <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5">SafeContractor</span>
                <span className="rounded-md bg-slate-100 border border-slate-200 px-2 py-0.5">NASDU</span>
              </div>
            </div>
          </div>

          {/* Assigned Shifts List */}
          <div className="tactile-panel rounded-2xl p-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-orange-600" aria-hidden="true" />
                <h2 className="font-display text-sm font-bold text-[#111827]">
                  My Assigned Roster ({officerShifts.length})
                </h2>
              </div>
              <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums">
                {officer.punctualityRate.toFixed(1)}% punctuality
              </span>
            </div>

            <div className="mt-2 divide-y divide-slate-200/80">
              {officerShifts.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500">
                  No shifts currently assigned.
                </div>
              ) : (
                officerShifts.map((sh) => {
                  const { weekday, dayNum, month } = formatShortDayGB(sh.date);
                  return (
                    <div
                      key={sh.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-16 font-mono font-semibold text-orange-700 tabular-nums">
                          {weekday} {dayNum} {month}
                        </div>
                        <div>
                          <div className="font-semibold text-[#111827]">{sh.site}</div>
                          <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                            {sh.startTime}–{sh.endTime} · {sh.shiftType} Shift
                          </div>
                        </div>
                      </div>
                      <StatusBadge
                        label={sh.status}
                        tone={
                          sh.status === 'On duty'
                            ? 'ok'
                            : sh.status === 'Completed'
                              ? 'neutral'
                              : 'info'
                        }
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Communications Panel */}
        <div className="xl:col-span-5">
          <CommunicationsPanel
            officer={officer}
            viewerRole="officer"
            messages={messages}
            onSendText={onSendText}
            onSendVoice={onSendVoice}
            onMarkRead={(offId) => onMarkRead(offId)}
          />
        </div>
      </div>
    </div>
  );
}

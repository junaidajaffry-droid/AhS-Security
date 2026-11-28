import { MessageSquare, Video } from 'lucide-react';
import { useState } from 'react';
import type { ChatMessage, GuardLocation, Officer, UserRole } from '../types/security';
import { getInitials } from '../utils/operations';
import { CommunicationsPanel } from './CommunicationsPanel';
import { StatusBadge } from './StatusBadge';
import { TactileToggle } from './TactileToggle';

interface CommunicationsHubViewProps {
  officers: Officer[];
  locations: GuardLocation[];
  messagesByOfficer: Record<string, ChatMessage[]>;
  onSendText: (officerId: string, text: string) => void;
  onSendVoice: (
    officerId: string,
    blob: Blob,
    mimeType: string,
    durationSec: number
  ) => Promise<void>;
  onToggleCanCommunicate: (officerId: string, nextValue: boolean) => void;
  onStartVideoCall: (officer: Officer) => void;
  onMarkRead: (officerId: string, role: UserRole) => void;
}

export function CommunicationsHubView({
  officers,
  locations,
  messagesByOfficer,
  onSendText,
  onSendVoice,
  onToggleCanCommunicate,
  onStartVideoCall,
  onMarkRead,
}: CommunicationsHubViewProps) {
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(
    officers[0]?.id ?? ''
  );

  const activeOfficer =
    officers.find((o) => o.id === selectedOfficerId) ?? officers[0] ?? null;
  const locationByOfficer = new Map(locations.map((l) => [l.officerId, l]));

  return (
    <div className="space-y-5">
      <div className="tactile-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-4">
        <div>
          <h1 className="font-display text-lg font-bold text-[#111827]">
            Dispatch Communications Console
          </h1>
          <p className="text-xs text-slate-600">
            One-tap officer permission switches, voice notes, text dispatch, and instant video calling
          </p>
        </div>
        {activeOfficer && (
          <button
            type="button"
            onClick={() => onStartVideoCall(activeOfficer)}
            className="btn-tactile-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap"
          >
            <Video className="h-4 w-4" aria-hidden="true" />
            <span>Video Call {activeOfficer.name.split(' ')[0]}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Officer Dispatch Rail */}
        <div className="lg:col-span-5 space-y-3">
          {officers.map((officer) => {
            const loc = locationByOfficer.get(officer.id);
            const isOnDuty = loc?.dutyStatus === 'On Duty';
            const thread = messagesByOfficer[officer.id] ?? [];
            const unreadCount = thread.filter(
              (m) => m.senderRole === 'officer' && !m.readByAdmin
            ).length;
            const isSelected = activeOfficer?.id === officer.id;

            return (
              <div
                key={officer.id}
                className={`tactile-panel tactile-card-3d rounded-2xl p-3.5 ${
                  isSelected ? 'border-orange-300 ring-1 ring-orange-300/70' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedOfficerId(officer.id)}
                    className="flex min-h-[44px] flex-1 items-center gap-3 text-left min-w-0"
                  >
                    <div
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 border border-slate-200 text-xs font-extrabold text-[#111827] ${
                        isOnDuty ? 'guard-ring-active' : 'guard-ring-idle'
                      }`}
                    >
                      {getInitials(officer.name)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-display text-sm font-bold text-[#111827] truncate">
                          {officer.name}
                        </span>
                        <StatusBadge
                          label={loc?.dutyStatus ?? officer.status}
                          tone={isOnDuty ? 'ok' : 'neutral'}
                        />
                        {unreadCount > 0 && (
                          <span className="rounded-full bg-orange-500 px-2 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                            {unreadCount} new
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500 truncate">
                        {officer.employeeCode} · {officer.primarySite}
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartVideoCall(officer)}
                    aria-label={`Video Call ${officer.name}`}
                    className="btn-tactile-primary grid h-11 w-11 shrink-0 place-items-center rounded-full"
                  >
                    <Video className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5">
                  <TactileToggle
                    checked={officer.canCommunicate}
                    onChange={(next) => onToggleCanCommunicate(officer.id, next)}
                    label="Allow Comms"
                    compact
                    ariaLabel={`Allow Communication for ${officer.name}`}
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedOfficerId(officer.id)}
                    className="btn-tactile inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                    <span>Open Thread ({thread.length})</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Thread */}
        <div className="lg:col-span-7">
          {activeOfficer && (
            <CommunicationsPanel
              officer={activeOfficer}
              viewerRole="admin"
              messages={messagesByOfficer[activeOfficer.id] ?? []}
              onSendText={onSendText}
              onSendVoice={onSendVoice}
              onToggleCanCommunicate={onToggleCanCommunicate}
              onStartVideoCall={onStartVideoCall}
              onMarkRead={onMarkRead}
            />
          )}
        </div>
      </div>
    </div>
  );
}

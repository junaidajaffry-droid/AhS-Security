import { LogIn, LogOut, Menu, Search, Shield, UserCheck } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  AuthSessionState,
  ClientAccount,
  IncidentRecord,
  Officer,
  UserRole,
} from '../types/security';
import { getInitials } from '../utils/operations';

interface TopbarProps {
  officers: Officer[];
  clients: ClientAccount[];
  incidents: IncidentRecord[];
  session: AuthSessionState;
  firebaseAvailable: boolean;
  onToggleSidebar: () => void;
  onSelectOfficer: (officerId: string) => void;
  onOpenRosterSite: (site: string) => void;
  onOpenIncidents: () => void;
  onSwitchRole: (role: UserRole) => void;
  onSignInGoogle: () => void;
  onSignOut: () => void;
}

export function Topbar({
  officers,
  clients,
  incidents,
  session,
  firebaseAvailable,
  onToggleSidebar,
  onSelectOfficer,
  onOpenRosterSite,
  onOpenIncidents,
  onSwitchRole,
  onSignInGoogle,
  onSignOut,
}: TopbarProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const q = query.trim().toLowerCase();
  const matchedOfficers =
    session.role === 'admin' && q
      ? officers.filter(
          (o) =>
            o.name.toLowerCase().includes(q) ||
            o.employeeCode.toLowerCase().includes(q) ||
            o.primarySite.toLowerCase().includes(q) ||
            o.sia.licenceNumber.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))
        )
      : [];

  const matchedSites =
    session.role === 'admin' && q
      ? Array.from(new Set(clients.flatMap((c) => c.sites))).filter((site) =>
          site.toLowerCase().includes(q)
        )
      : [];

  const matchedIncidents =
    session.role === 'admin' && q
      ? incidents.filter(
          (inc) =>
            inc.ref.toLowerCase().includes(q) ||
            inc.type.toLowerCase().includes(q) ||
            inc.site.toLowerCase().includes(q)
        )
      : [];

  const hasResults =
    matchedOfficers.length > 0 || matchedSites.length > 0 || matchedIncidents.length > 0;

  return (
    <header className="relative lg:sticky lg:top-3 z-30 mx-3 sm:mx-5 mt-3 rounded-2xl tactile-panel px-3.5 py-2.5 sm:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation sidebar"
          className="btn-tactile grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-700"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>

        {session.role === 'admin' ? (
          <div ref={containerRef} className="relative flex-1 min-w-[180px] max-w-md">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder="Search officers, SIA licence, sites, or incidents..."
              aria-label="Search officers, sites, or incidents"
              className="tactile-well min-h-[44px] w-full rounded-xl py-2 pl-10 pr-3 text-sm text-[#111827] placeholder:text-slate-400 focus:border-orange-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />

            {open && q.length > 0 && (
              <div className="tactile-panel absolute left-0 right-0 top-full mt-2 z-40 rounded-2xl overflow-hidden">
                {!hasResults ? (
                  <div className="px-4 py-3 text-xs text-slate-600">
                    No matching officers, sites, or incidents for &ldquo;{query}&rdquo;.
                  </div>
                ) : (
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-200/80">
                    {matchedOfficers.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Officers
                        </div>
                        {matchedOfficers.map((officer) => (
                          <button
                            key={officer.id}
                            type="button"
                            onClick={() => {
                              onSelectOfficer(officer.id);
                              setOpen(false);
                              setQuery('');
                            }}
                            className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-orange-50/80 transition-colors"
                          >
                            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-orange-100 border border-orange-200 text-xs font-bold text-orange-800">
                              {getInitials(officer.name)}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-semibold text-[#111827] truncate">
                                {officer.name}
                              </div>
                              <div className="text-xs text-slate-500 truncate">
                                {officer.employeeCode} · {officer.primarySite}
                              </div>
                            </div>
                            <span className="text-xs font-semibold text-orange-700 shrink-0">
                              Profile
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {matchedSites.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Sites
                        </div>
                        {matchedSites.map((site) => (
                          <button
                            key={site}
                            type="button"
                            onClick={() => {
                              onOpenRosterSite(site);
                              setOpen(false);
                              setQuery('');
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm hover:bg-orange-50/80 transition-colors"
                          >
                            <span className="font-medium text-[#111827]">{site}</span>
                            <span className="text-xs font-semibold text-orange-700">Open roster</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {matchedIncidents.length > 0 && (
                      <div className="p-2">
                        <div className="px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                          Incidents
                        </div>
                        {matchedIncidents.map((inc) => (
                          <button
                            key={inc.id}
                            type="button"
                            onClick={() => {
                              onOpenIncidents();
                              setOpen(false);
                              setQuery('');
                            }}
                            className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-sm hover:bg-orange-50/80 transition-colors"
                          >
                            <div>
                              <span className="font-mono text-xs font-semibold text-orange-700 mr-2">
                                {inc.ref}
                              </span>
                              <span className="text-[#111827]">{inc.type}</span>
                            </div>
                            <span className="text-xs text-slate-500">{inc.site}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 min-w-[160px] truncate">
            <div className="font-display text-sm font-bold text-[#111827] truncate">
              AHS Group — Officer Duty Portal
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              24/7 UK Control Room • Brentwood, Essex • SIA &amp; BS7858 Vetted Operations
            </div>
          </div>
        )}

        <div className="ml-auto flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="hidden xl:block text-right pr-2 border-r border-slate-200">
            <div className="text-[11px] font-bold text-[#111827] whitespace-nowrap">
              AHS Group — Security Operations
            </div>
            <div className="text-[10px] text-slate-500 whitespace-nowrap">
              24/7 UK Control Room • Brentwood, Essex
            </div>
          </div>

          {/* Role View Switcher */}
          <div
            role="group"
            aria-label="Switch portal role"
            className="tactile-well inline-flex rounded-xl p-1"
          >
            <button
              type="button"
              onClick={() => onSwitchRole('admin')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                session.role === 'admin'
                  ? 'bg-gradient-to-b from-orange-500 to-orange-600 text-white shadow-[0_3px_10px_rgba(234,88,12,0.35),inset_0_1px_0_rgba(255,255,255,0.3)]'
                  : 'text-slate-600 hover:text-[#111827]'
              }`}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('officer')}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                session.role === 'officer'
                  ? 'bg-gradient-to-b from-slate-800 to-slate-900 text-white shadow-[0_3px_10px_rgba(17,24,39,0.28),inset_0_1px_0_rgba(255,255,255,0.2)]'
                  : 'text-slate-600 hover:text-[#111827]'
              }`}
            >
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Officer Portal</span>
            </button>
          </div>

          {/* Auth Button */}
          {firebaseAvailable &&
            (session.mode === 'firebase' ? (
              <button
                type="button"
                onClick={onSignOut}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="btn-tactile inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <LogIn className="h-3.5 w-3.5 text-orange-600" aria-hidden="true" />
                <span className="hidden sm:inline">Google Sign-In</span>
              </button>
            ))}

          <div className="hidden sm:flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white/80 py-1.5 pl-2 pr-3.5 shadow-xs">
            <div className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-orange-500 to-orange-700 text-xs font-bold text-white guard-ring-active">
              {getInitials(session.displayName)}
            </div>
            <span className="text-xs font-semibold text-[#111827] whitespace-nowrap">
              {session.role === 'admin' ? 'Admin' : session.displayName}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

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
    <header className="sticky top-0 z-30 flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
      <button
        type="button"
        onClick={onToggleSidebar}
        aria-label="Toggle navigation sidebar"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700 transition-colors"
      >
        <Menu className="h-4 w-4" aria-hidden="true" />
      </button>

      {session.role === 'admin' ? (
        <div ref={containerRef} className="relative flex-1 min-w-[180px] max-w-md">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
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
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-100"
          />

          {open && q.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
              {!hasResults ? (
                <div className="px-4 py-3 text-xs text-slate-500">
                  No matching officers, sites, or incidents for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                  {matchedOfficers.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                          className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-sky-50 transition-colors"
                        >
                          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">
                            {getInitials(officer.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 truncate">
                              {officer.name}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {officer.employeeCode} · {officer.primarySite}
                            </div>
                          </div>
                          <span className="text-xs font-medium text-sky-700 shrink-0">
                            View profile
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedSites.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                          className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-sky-50 transition-colors"
                        >
                          <span className="font-medium text-slate-900">{site}</span>
                          <span className="text-xs font-medium text-sky-700">Open roster</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {matchedIncidents.length > 0 && (
                    <div className="p-2">
                      <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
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
                          className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-sky-50 transition-colors"
                        >
                          <div>
                            <span className="font-mono text-xs font-semibold text-slate-700 mr-2">
                              {inc.ref}
                            </span>
                            <span className="text-slate-900">{inc.type}</span>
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
        <div className="flex-1 text-xs font-semibold text-slate-600">
          Officer Duty Portal · Real-Time GPS &amp; Dispatch Link
        </div>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2 shrink-0">
        {/* Role View Switcher */}
        <div
          role="group"
          aria-label="Switch portal role"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
        >
          <button
            type="button"
            onClick={() => onSwitchRole('admin')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              session.role === 'admin'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield className="h-3 w-3 text-sky-600" aria-hidden="true" />
            <span>Admin</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchRole('officer')}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              session.role === 'officer'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserCheck className="h-3 w-3 text-emerald-600" aria-hidden="true" />
            <span>Officer Portal</span>
          </button>
        </div>

        {/* Auth Button */}
        {firebaseAvailable &&
          (session.mode === 'firebase' ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-800 hover:bg-sky-100"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Google Sign-In</span>
            </button>
          ))}

        <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-3">
          <div className="grid h-7 w-7 place-items-center rounded-full bg-gradient-to-br from-sky-400 to-sky-700 text-xs font-bold text-white">
            {getInitials(session.displayName)}
          </div>
          <span className="text-xs font-semibold text-slate-800">
            {session.role === 'admin' ? 'Admin' : session.displayName}
          </span>
        </div>
      </div>
    </header>
  );
}

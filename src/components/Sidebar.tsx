import {
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Clock,
  FileWarning,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  MessageSquareWarning,
  PhoneCall,
  PlusSquare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { NavSection, UserRole } from '../types/security';
import { resolveAssetPath } from '../utils/routing';

interface SidebarProps {
  activeSection: NavSection;
  viewerRole: UserRole;
  collapsed: boolean;
  mobileOpen: boolean;
  openShiftCount: number;
  liveAlertCount?: number;
  unreadMessageCount?: number;
  onNavigate: (section: NavSection) => void;
  onSwitchRole: (role: UserRole) => void;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  badge?: number;
  badgeTone?: 'rose' | 'orange';
}

export function Sidebar({
  activeSection,
  viewerRole,
  collapsed,
  mobileOpen,
  openShiftCount,
  liveAlertCount = 0,
  unreadMessageCount = 0,
  onNavigate,
  onSwitchRole,
  onCloseMobile,
}: SidebarProps) {
  const [opsExpanded, setOpsExpanded] = useState(false);
  const [logoError, setLogoError] = useState(false);

  const primaryTabs: NavItemConfig[] =
    viewerRole === 'officer'
      ? [
          {
            id: 'officer-dashboard',
            label: 'Officer Portal',
            shortLabel: 'Officer',
            icon: ShieldCheck,
          },
        ]
      : [
          {
            id: 'live-map',
            label: 'Live Map',
            shortLabel: 'Map',
            icon: MapPin,
            badge: liveAlertCount > 0 ? liveAlertCount : undefined,
            badgeTone: 'rose',
          },
          {
            id: 'roster',
            label: 'Roster & Shifts',
            shortLabel: 'Roster',
            icon: CalendarDays,
            badge: openShiftCount > 0 ? openShiftCount : undefined,
            badgeTone: 'rose',
          },
          {
            id: 'staff',
            label: 'Staff Directory',
            shortLabel: 'Staff',
            icon: Users,
          },
          {
            id: 'communications',
            label: 'Communications',
            shortLabel: 'Comms',
            icon: MessageSquare,
            badge: unreadMessageCount > 0 ? unreadMessageCount : undefined,
            badgeTone: 'orange',
          },
          {
            id: 'officer-dashboard',
            label: 'Officer Portal',
            shortLabel: 'Officer',
            icon: ShieldCheck,
          },
        ];

  const secondaryOpsItems: NavItemConfig[] =
    viewerRole === 'officer'
      ? []
      : [
          { id: 'dashboard', label: 'Control Overview', shortLabel: 'Overview', icon: LayoutDashboard },
          { id: 'attendance', label: 'Attendance', shortLabel: 'Attend', icon: CheckSquare },
          { id: 'extra', label: 'Extra Cover', shortLabel: 'Cover', icon: PlusSquare },
          { id: 'leave', label: 'Leave', shortLabel: 'Leave', icon: UserCheck },
          { id: 'incident', label: 'Incident Log', shortLabel: 'Incidents', icon: ShieldAlert },
          { id: 'complainant', label: 'Complainant', shortLabel: 'Reports', icon: MessageSquareWarning },
          { id: 'duty', label: 'Duty Times', shortLabel: 'Duty', icon: Clock },
        ];

  const isNavActive = (id: NavSection) => {
    if (id === 'staff' && activeSection === 'officer-profile') return true;
    return activeSection === id;
  };

  const handleSelectNav = (id: NavSection) => {
    if (id === 'officer-dashboard') {
      onSwitchRole('officer');
    } else {
      onNavigate(id);
    }
    onCloseMobile();
  };

  const isSecondaryActive = secondaryOpsItems.some((item) => isNavActive(item.id));

  const renderDockButton = (item: NavItemConfig) => {
    const Icon = item.icon;
    const active = isNavActive(item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectNav(item.id)}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.label : undefined}
        className={`group flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition-all whitespace-nowrap active:translate-y-[1px] ${
          active
            ? 'border border-orange-200 bg-gradient-to-b from-orange-50 to-orange-100/70 text-orange-950 font-semibold shadow-[0_6px_16px_-6px_rgba(249,115,22,0.28),inset_0_1px_0_rgba(255,255,255,0.95)]'
            : 'border border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-[#111827]'
        } ${collapsed ? 'justify-center px-2' : ''}`}
      >
        <Icon
          className={`h-4 w-4 shrink-0 ${
            active ? 'text-orange-600' : 'text-slate-400 group-hover:text-orange-600'
          }`}
          aria-hidden="true"
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {!collapsed && item.badge !== undefined && (
          <span
            className={`ml-auto rounded-lg border px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
              item.badgeTone === 'orange'
                ? 'border-orange-200 bg-orange-50 text-orange-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {item.badge}
          </span>
        )}
      </button>
    );
  };

  const sidebarBody = (
    <div className="tactile-panel flex h-full flex-col rounded-none lg:rounded-2xl px-3 py-4">
      {/* Official AHS Group Brand Lockup */}
      <div
        className={`flex items-center pb-3.5 px-1 border-b border-slate-200/80 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onNavigate(viewerRole === 'officer' ? 'officer-dashboard' : 'live-map');
            onCloseMobile();
          }}
          className="flex min-h-[44px] items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-xl"
        >
          {collapsed ? (
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-600 bg-gradient-to-br from-orange-400 to-orange-600 font-display text-sm font-extrabold text-white shadow-[0_6px_14px_-4px_rgba(234,88,12,0.45),inset_0_1px_0_rgba(255,255,255,0.4)]">
              A
            </div>
          ) : !logoError ? (
            <img
              src={resolveAssetPath('ahs-group-logo.svg')}
              alt="AHS Group — Security Operations"
              onError={() => setLogoError(true)}
              className="h-11 w-auto max-w-[198px] object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-orange-600 bg-gradient-to-br from-orange-400 to-orange-600 font-display text-sm font-extrabold text-white">
                A
              </div>
              <div>
                <div className="font-display text-base font-extrabold tracking-tight text-[#111827] whitespace-nowrap">
                  AHS <span className="text-orange-600">GROUP</span>
                </div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                  Security Operations
                </div>
              </div>
            </div>
          )}
        </button>

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden btn-tactile grid h-11 w-11 place-items-center rounded-xl text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Primary 5-Tab 3D Dock */}
      <nav aria-label="Primary navigation" className="mt-4 flex-1 overflow-y-auto space-y-4">
        <div>
          {!collapsed && (
            <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {viewerRole === 'officer' ? 'Field Terminal' : 'Control Dock'}
            </div>
          )}
          <div className="space-y-1.5">{primaryTabs.map(renderDockButton)}</div>
        </div>

        {viewerRole === 'admin' && (
          <div className="border-t border-slate-200/80 pt-3">
            {!collapsed ? (
              <>
                <button
                  type="button"
                  onClick={() => setOpsExpanded((prev) => !prev)}
                  aria-expanded={opsExpanded || isSecondaryActive}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100/80 hover:text-[#111827] transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <LayoutDashboard className="h-4 w-4 text-orange-600" aria-hidden="true" />
                    <span>Overview &amp; Logs</span>
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-400 transition-transform ${
                      opsExpanded || isSecondaryActive ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {(opsExpanded || isSecondaryActive) && (
                  <div className="mt-1 space-y-1 pl-1">
                    {secondaryOpsItems.map(renderDockButton)}
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-1">
                {renderDockButton(secondaryOpsItems[0])}
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Open Shifts & 24/7 Control Room Footer */}
      {!collapsed && (
        <div className="mt-4 border-t border-slate-200/80 pt-3 space-y-2.5">
          {viewerRole === 'admin' && (
            <button
              type="button"
              onClick={() => {
                onNavigate('roster');
                onCloseMobile();
              }}
              className="btn-tactile flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs"
            >
              <span className="flex items-center gap-2 font-semibold text-[#111827]">
                <FileWarning className="h-4 w-4 text-amber-600" aria-hidden="true" />
                <span>Open shifts</span>
              </span>
              <span className="rounded-md bg-rose-50 border border-rose-200 px-2 py-0.5 font-mono font-bold text-rose-700 tabular-nums">
                {openShiftCount}
              </span>
            </button>
          )}

          <div className="tactile-well rounded-xl px-3 py-2.5 text-[11px] text-slate-600">
            <div className="flex items-center gap-1.5 font-semibold text-[#111827]">
              <PhoneCall className="h-3.5 w-3.5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>24/7 UK Control Room</span>
            </div>
            <div className="mt-0.5 font-mono font-semibold text-orange-700 tabular-nums">
              +44 7450 230 344
            </div>
            <div className="mt-0.5 text-[10px] text-slate-500">
              Brentwood, Essex · SIA &amp; BS7858
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Floating Light-Glass 3D Dock Sidebar */}
      <aside
        className={`hidden lg:block sticky top-3 h-[calc(100vh-1.5rem)] my-3 ml-3 shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[78px]' : 'w-[264px]'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[280px] max-w-[86vw] h-full">
            {sidebarBody}
          </div>
        </div>
      )}

      {/* Mobile Bottom Floating Light-Glass 3D Thumb Dock (compact <= 64px height) */}
      {viewerRole === 'admin' && (
        <nav
          aria-label="Mobile quick dock"
          className="fixed bottom-2 left-2 right-2 z-40 lg:hidden tactile-panel rounded-2xl px-1.5 py-1.5"
        >
          <div className="grid grid-cols-5 gap-1">
            {primaryTabs.map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-xl px-1 py-1 text-[10px] font-semibold transition-all active:translate-y-[1px] ${
                    active
                      ? 'border border-orange-200 bg-orange-50 text-orange-900 shadow-[0_4px_12px_-4px_rgba(249,115,22,0.3)]'
                      : 'text-slate-500 hover:text-[#111827]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-orange-600' : 'text-slate-500'}`}
                    aria-hidden="true"
                  />
                  <span className="mt-0.5 truncate max-w-full">{item.shortLabel}</span>
                  {item.badge !== undefined && (
                    <span className="absolute right-1.5 top-1 rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}

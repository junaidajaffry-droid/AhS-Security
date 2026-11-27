import {
  CalendarDays,
  CheckSquare,
  Clock,
  FileWarning,
  LayoutDashboard,
  MapPin,
  MessageSquareWarning,
  PlusSquare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { NavSection, UserRole } from '../types/security';

interface SidebarProps {
  activeSection: NavSection;
  viewerRole: UserRole;
  collapsed: boolean;
  mobileOpen: boolean;
  openShiftCount: number;
  liveAlertCount?: number;
  onNavigate: (section: NavSection) => void;
  onCloseMobile: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: number;
}

export function Sidebar({
  activeSection,
  viewerRole,
  collapsed,
  mobileOpen,
  openShiftCount,
  liveAlertCount = 0,
  onNavigate,
  onCloseMobile,
}: SidebarProps) {
  const homeItems: NavItemConfig[] =
    viewerRole === 'officer'
      ? [{ id: 'officer-dashboard', label: 'Officer Portal', icon: ShieldCheck }]
      : [
          { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'staff', label: 'Staff Management', icon: Users },
        ];

  const operationItems: NavItemConfig[] =
    viewerRole === 'officer'
      ? []
      : [
          {
            id: 'roster',
            label: 'Roster',
            icon: CalendarDays,
            badge: openShiftCount > 0 ? openShiftCount : undefined,
          },
          {
            id: 'live-map',
            label: 'Live Map',
            icon: MapPin,
            badge: liveAlertCount > 0 ? liveAlertCount : undefined,
          },
          { id: 'attendance', label: 'Attendance', icon: CheckSquare },
          { id: 'extra', label: 'Extra Cover', icon: PlusSquare },
          { id: 'leave', label: 'Leave', icon: UserCheck },
          { id: 'incident', label: 'Incident', icon: ShieldAlert },
          { id: 'complainant', label: 'Complainant', icon: MessageSquareWarning },
          { id: 'duty', label: 'Duty Times', icon: Clock },
        ];

  const isNavActive = (id: NavSection) => {
    if (id === 'staff' && activeSection === 'officer-profile') return true;
    return activeSection === id;
  };

  const renderGroup = (title: string, items: NavItemConfig[]) => {
    if (items.length === 0) return null;
    return (
      <div className="mb-4">
        {!collapsed && (
          <div className="px-3 pb-1.5 pt-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            {title}
          </div>
        )}
        <div className="space-y-0.5">
          {items.map((item) => {
            const Icon = item.icon;
            const active = isNavActive(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile();
                }}
                aria-current={active ? 'page' : undefined}
                title={collapsed ? item.label : undefined}
                className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-50 text-sky-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                } ${collapsed ? 'justify-center px-2' : ''}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-sky-600' : 'text-slate-400 group-hover:text-slate-600'
                  }`}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
                {!collapsed && item.badge !== undefined && (
                  <span className="ml-auto rounded-md bg-red-50 border border-red-200 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-red-700 tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-white border-r border-slate-200 px-3 py-4">
      <div
        className={`flex items-center pb-5 px-2 ${
          collapsed ? 'justify-center' : 'justify-between'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onNavigate(viewerRole === 'officer' ? 'officer-dashboard' : 'dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 rounded-lg"
        >
          <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-sky-600 to-sky-400 font-display text-sm font-extrabold text-white">
            A
          </div>
          {!collapsed && (
            <span className="font-display text-base font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
              AHS <span className="text-sky-600">Security</span>
            </span>
          )}
        </button>
        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="lg:hidden rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 overflow-y-auto">
        {renderGroup(viewerRole === 'officer' ? 'Officer' : 'Home', homeItems)}
        {renderGroup('Operations', operationItems)}
      </nav>

      {!collapsed && viewerRole === 'admin' && (
        <div className="mt-4 border-t border-slate-200 pt-3 px-2">
          <button
            type="button"
            onClick={() => {
              onNavigate('roster');
              onCloseMobile();
            }}
            className="flex w-full items-center justify-between rounded-lg bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:border-sky-300 hover:text-sky-700 transition-colors"
          >
            <span className="flex items-center gap-2 font-medium">
              <FileWarning className="h-3.5 w-3.5 text-sky-600" aria-hidden="true" />
              <span>Open shifts</span>
            </span>
            <span className="font-mono font-bold text-slate-900 tabular-nums">
              {openShiftCount}
            </span>
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[244px]'
        }`}
      >
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-[260px] max-w-[85vw] h-full">
            {sidebarBody}
          </div>
        </div>
      )}
    </>
  );
}

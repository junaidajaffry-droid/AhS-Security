import {
  CalendarDays,
  CheckSquare,
  ChevronDown,
  Clock,
  FileWarning,
  Folder,
  LayoutDashboard,
  MapPin,
  MessageSquare,
  MessageSquareWarning,
  PanelLeft,
  PhoneCall,
  PlusSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useId, useState } from 'react';
import type { NavSection, UserRole } from '../types/security';

/*
 * Navy sidebar palette (sampled from the client reference, public/screenshot/sidebar.png):
 *   surface      #203255   active / hover  #2F416B   borders / dividers  #4D5A7C
 *   text         #BBC4D7   active text     #F7F7F7   muted icon          #8B97B0
 *   placeholder  #768095   accent          #5160EA   group badge         #5C2D9B
 * Top-level icons each carry their own colour, like the reference.
 */
const ICON_COLORS = {
  blue: '#5774F7',
  pink: '#E63071',
  purple: '#9C44E2',
  orange: '#E98909',
  gold: '#DFB30F',
} as const;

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
  onToggleCollapse?: () => void;
}

interface NavItemConfig {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  iconColor?: string;
  badge?: number;
  badgeTone?: 'rose' | 'orange';
}

function BrandEmblem({ className }: { className?: string }) {
  const gradientId = `ahs-emblem-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg viewBox="4 6 52 52" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FB923C" />
          <stop offset="50%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#EA580C" />
        </linearGradient>
      </defs>
      <rect x="4" y="6" width="52" height="52" rx="12" fill={`url(#${gradientId})`} />
      <path
        d="M30 14L44 20.5V31.2C44 39.8 38.1 46.8 30 49.5C21.9 46.8 16 39.8 16 31.2V20.5L30 14Z"
        fill="#111827"
        fillOpacity="0.18"
      />
      <path
        d="M21.5 41L28.2 21H32L38.7 41H34.4L33 36.4H27.1L25.7 41H21.5ZM28.2 32.8H32L30.1 26.2L28.2 32.8Z"
        fill="#FFFFFF"
      />
      <circle cx="44" cy="18" r="3.2" fill="#FFFFFF" />
    </svg>
  );
}

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5774F7] focus-visible:ring-offset-0';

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
  onToggleCollapse,
}: SidebarProps) {
  const [opsExpanded, setOpsExpanded] = useState(true);
  const [query, setQuery] = useState('');

  const primaryTabs: NavItemConfig[] =
    viewerRole === 'officer'
      ? [
          {
            id: 'officer-dashboard',
            label: 'Officer Portal',
            shortLabel: 'Officer',
            icon: ShieldCheck,
            iconColor: ICON_COLORS.gold,
          },
        ]
      : [
          {
            id: 'live-map',
            label: 'Live Map',
            shortLabel: 'Map',
            icon: MapPin,
            iconColor: ICON_COLORS.blue,
            badge: liveAlertCount > 0 ? liveAlertCount : undefined,
            badgeTone: 'rose',
          },
          {
            id: 'roster',
            label: 'Roster & Shifts',
            shortLabel: 'Roster',
            icon: CalendarDays,
            iconColor: ICON_COLORS.pink,
            badge: openShiftCount > 0 ? openShiftCount : undefined,
            badgeTone: 'rose',
          },
          {
            id: 'staff',
            label: 'Staff Directory',
            shortLabel: 'Staff',
            icon: Users,
            iconColor: ICON_COLORS.purple,
          },
          {
            id: 'communications',
            label: 'Communications',
            shortLabel: 'Comms',
            icon: MessageSquare,
            iconColor: ICON_COLORS.orange,
            badge: unreadMessageCount > 0 ? unreadMessageCount : undefined,
            badgeTone: 'orange',
          },
          {
            id: 'officer-dashboard',
            label: 'Officer Portal',
            shortLabel: 'Officer',
            icon: ShieldCheck,
            iconColor: ICON_COLORS.gold,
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

  const normalizedQuery = query.trim().toLowerCase();
  const visibleOpsItems = normalizedQuery
    ? secondaryOpsItems.filter((item) => item.label.toLowerCase().includes(normalizedQuery))
    : secondaryOpsItems;
  const isSecondaryActive = secondaryOpsItems.some((item) => isNavActive(item.id));
  const opsGroupOpen = opsExpanded || isSecondaryActive || normalizedQuery.length > 0;

  const renderBadge = (item: NavItemConfig) =>
    item.badge === undefined ? null : collapsed ? (
      <span
        className={`absolute right-2.5 top-1.5 h-2 w-2 rounded-full ring-2 ring-[#203255] ${
          item.badgeTone === 'orange' ? 'bg-[#E98909]' : 'bg-[#E63071]'
        }`}
        aria-hidden="true"
      />
    ) : (
      <span
        className={`ml-auto min-w-[20px] rounded-full px-1.5 py-px text-center text-[11px] font-semibold leading-[18px] text-white tabular-nums ${
          item.badgeTone === 'orange' ? 'bg-[#E98909]' : 'bg-[#E63071]'
        }`}
      >
        {item.badge}
      </span>
    );

  const navItemClass = (active: boolean) =>
    `group relative flex w-full items-center gap-3 rounded-md text-left text-[15px] transition-colors whitespace-nowrap ${focusRing} ${
      active
        ? 'bg-[#2F416B] font-semibold text-[#F7F7F7]'
        : 'font-medium text-[#BBC4D7] hover:bg-[#2F416B]/60 hover:text-[#F7F7F7]'
    }`;

  /* Top-level item: coloured outline icon (Home / Reports / Analytics style). */
  const renderPrimaryItem = (item: NavItemConfig) => {
    const Icon = item.icon;
    const active = isNavActive(item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectNav(item.id)}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.label : undefined}
        className={`${navItemClass(active)} h-9 ${collapsed ? 'justify-center' : 'px-2.5'}`}
      >
        <Icon
          className="h-[18px] w-[18px] shrink-0"
          strokeWidth={1.75}
          style={{ color: item.iconColor }}
          aria-hidden="true"
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
        {renderBadge(item)}
      </button>
    );
  };

  /* Nested item: muted outline icon, indented under its group (Leads / Contacts style). */
  const renderSubItem = (item: NavItemConfig) => {
    const Icon = item.icon;
    const active = isNavActive(item.id);
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelectNav(item.id)}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.label : undefined}
        className={`${navItemClass(active)} h-8 ${collapsed ? 'justify-center' : 'pl-10 pr-2.5'}`}
      >
        <Icon
          className={`h-[18px] w-[18px] shrink-0 ${
            active ? 'text-[#F7F7F7]' : 'text-[#8B97B0] group-hover:text-[#BBC4D7]'
          }`}
          strokeWidth={1.75}
          aria-hidden="true"
        />
        {!collapsed && <span className="truncate">{item.label}</span>}
      </button>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#203255] text-[#BBC4D7]">
      {/* Brand row */}
      <div
        className={`flex h-[52px] shrink-0 items-center px-2.5 ${
          collapsed ? 'justify-center' : 'justify-between gap-2'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onNavigate(viewerRole === 'officer' ? 'officer-dashboard' : 'live-map');
            onCloseMobile();
          }}
          aria-label="AHS Group — Security Operations home"
          className={`flex min-w-0 items-center gap-2.5 rounded-md px-1 py-1 text-left ${focusRing}`}
        >
          <BrandEmblem className="h-[30px] w-[30px] shrink-0" />
          {!collapsed && (
            <span className="truncate font-display text-[17px] font-semibold tracking-tight text-[#F7F7F7]">
              AHS Group
            </span>
          )}
        </button>

        {!collapsed && onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className={`hidden lg:grid h-8 w-8 shrink-0 place-items-center rounded-md text-[#BBC4D7] transition-colors hover:bg-[#2F416B]/60 hover:text-[#F7F7F7] ${focusRing}`}
          >
            <PanelLeft className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </button>
        )}

        {mobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className={`lg:hidden grid h-10 w-10 shrink-0 place-items-center rounded-md text-[#BBC4D7] transition-colors hover:bg-[#2F416B]/60 hover:text-[#F7F7F7] ${focusRing}`}
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        )}
      </div>

      <nav
        aria-label="Primary navigation"
        className="flex-1 overflow-y-auto overflow-x-hidden pb-3 [scrollbar-color:#4D5A7C_transparent] [scrollbar-width:thin]"
      >
        <div className="space-y-0.5 px-2.5 pt-1">{primaryTabs.map(renderPrimaryItem)}</div>

        {viewerRole === 'admin' && (
          <>
            <div className="my-3 border-t border-[#4D5A7C]" />

            <div className="px-2.5">
              {/* Workspace header */}
              <div className={`flex items-center gap-2 pb-2.5 ${collapsed ? 'justify-center' : 'px-0.5'}`}>
                <span
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[#5C2D9B] text-[10px] font-extrabold tracking-tight text-white"
                  title={collapsed ? 'Operations' : undefined}
                  aria-hidden={collapsed ? undefined : 'true'}
                >
                  OP
                </span>
                {!collapsed && (
                  <span className="truncate text-[16px] font-semibold text-[#BBC4D7]">Operations</span>
                )}
              </div>

              {!collapsed && (
                <label className="relative mb-3 block">
                  <span className="sr-only">Search modules</span>
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#768095]"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search"
                    className="h-[30px] w-full rounded-md border border-[#4D5A7C] bg-transparent pl-8 pr-2.5 text-[14px] text-[#F7F7F7] placeholder:text-[#768095] transition-colors focus:border-[#5160EA] focus:outline-none"
                  />
                </label>
              )}

              {!collapsed ? (
                <>
                  <button
                    type="button"
                    onClick={() => setOpsExpanded((prev) => !prev)}
                    aria-expanded={opsGroupOpen}
                    className={`flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-left text-[15px] font-medium text-[#BBC4D7] transition-colors hover:bg-[#2F416B]/60 hover:text-[#F7F7F7] ${focusRing}`}
                  >
                    <Folder
                      className="h-[18px] w-[18px] shrink-0 text-[#5160EA]"
                      fill="currentColor"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span className="truncate">Overview &amp; Logs</span>
                    <ChevronDown
                      className={`ml-auto h-4 w-4 shrink-0 text-[#BBC4D7] transition-transform ${
                        opsGroupOpen ? 'rotate-180' : ''
                      }`}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                  {opsGroupOpen && (
                    <div className="mt-0.5 space-y-0.5">
                      {visibleOpsItems.map(renderSubItem)}
                      {visibleOpsItems.length === 0 && (
                        <p className="py-1.5 pl-10 pr-2.5 text-[13px] text-[#768095]">No matching modules</p>
                      )}
                    </div>
                  )}
                </>
              ) : (
                <div className="space-y-0.5">{secondaryOpsItems.map(renderSubItem)}</div>
              )}
            </div>
          </>
        )}
      </nav>

      {/* Open shifts & 24/7 control room */}
      {!collapsed && (
        <div className="shrink-0 space-y-2 border-t border-[#4D5A7C] px-2.5 pb-3 pt-2.5">
          {viewerRole === 'admin' && (
            <button
              type="button"
              onClick={() => {
                onNavigate('roster');
                onCloseMobile();
              }}
              className={`flex h-9 w-full items-center gap-3 rounded-md px-2.5 text-left text-[15px] font-medium text-[#BBC4D7] transition-colors hover:bg-[#2F416B]/60 hover:text-[#F7F7F7] ${focusRing}`}
            >
              <FileWarning
                className="h-[18px] w-[18px] shrink-0"
                strokeWidth={1.75}
                style={{ color: ICON_COLORS.orange }}
                aria-hidden="true"
              />
              <span className="truncate">Open shifts</span>
              <span className="ml-auto min-w-[20px] rounded-full bg-[#E63071] px-1.5 py-px text-center text-[11px] font-semibold leading-[18px] text-white tabular-nums">
                {openShiftCount}
              </span>
            </button>
          )}

          <div className="rounded-md border border-[#4D5A7C] bg-[#2F416B]/40 px-3 py-2.5 text-[11px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#F7F7F7]">
              <PhoneCall
                className="h-3.5 w-3.5 shrink-0"
                strokeWidth={1.75}
                style={{ color: ICON_COLORS.orange }}
                aria-hidden="true"
              />
              <span>24/7 UK Control Room</span>
            </div>
            <div className="mt-0.5 font-mono text-[12px] font-semibold text-[#F7F7F7] tabular-nums">
              +44 7450 230 344
            </div>
            <div className="mt-0.5 text-[10px] text-[#8B97B0]">Brentwood, Essex · SIA &amp; BS7858</div>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop navy sidebar, flush full-height */}
      <aside
        className={`hidden lg:block sticky top-0 h-screen shrink-0 transition-[width] duration-200 ${
          collapsed ? 'w-[68px]' : 'w-[240px]'
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-[260px] max-w-[86vw] shadow-2xl">{sidebarBody}</div>
        </div>
      )}

      {/* Mobile bottom quick dock */}
      {viewerRole === 'admin' && (
        <nav
          aria-label="Mobile quick dock"
          className="fixed bottom-2 left-2 right-2 z-40 rounded-xl border border-[#4D5A7C] bg-[#203255] px-1.5 py-1.5 shadow-[0_12px_28px_-10px_rgba(15,23,42,0.55)] lg:hidden"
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
                  className={`relative flex min-h-[44px] flex-col items-center justify-center rounded-md px-1 py-1 text-[10px] font-semibold transition-colors ${focusRing} ${
                    active ? 'bg-[#2F416B] text-[#F7F7F7]' : 'text-[#BBC4D7] hover:text-[#F7F7F7]'
                  }`}
                >
                  <Icon
                    className="h-[18px] w-[18px]"
                    strokeWidth={1.75}
                    style={{ color: item.iconColor }}
                    aria-hidden="true"
                  />
                  <span className="mt-0.5 max-w-full truncate">{item.shortLabel}</span>
                  {item.badge !== undefined && (
                    <span
                      className={`absolute right-1.5 top-1 rounded-full px-1 text-[9px] font-bold text-white tabular-nums ${
                        item.badgeTone === 'orange' ? 'bg-[#E98909]' : 'bg-[#E63071]'
                      }`}
                    >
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

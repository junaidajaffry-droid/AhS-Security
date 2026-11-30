import { X } from 'lucide-react';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import {
  INITIAL_ATTENDANCE,
  INITIAL_CLIENTS,
  INITIAL_COMPLAINTS,
  INITIAL_CONTRACTS,
  INITIAL_DUTY_PATTERNS,
  INITIAL_EXTRA_COVER,
  INITIAL_GUARD_LOCATIONS,
  INITIAL_INCIDENTS,
  INITIAL_INVOICES,
  INITIAL_LEAVES,
  INITIAL_MESSAGES,
  INITIAL_OFFICERS,
  INITIAL_SHIFTS,
  TODAY_ISO,
} from './data/seedData';
import type { GeolocationSample } from './hooks/useGuardGeolocation';
import {
  getFirebaseDbSync,
  isFirebaseConfigured,
  signInWithGooglePopup,
  signOutFirebase,
  subscribeToFirebaseAuth,
  testFirestoreConnection,
  uploadVoiceMessageAudio,
} from './services/firebase';
import {
  addIceCandidateInFirebase,
  createDemoRealtimeBridge,
  createVideoCallInFirebase,
  markChatMessagesReadInFirebase,
  publishChatMessageToFirebase,
  publishGuardLocationToFirebase,
  resolveFirebaseUserSession,
  subscribeCallsFromFirebase,
  subscribeConversationFromFirebase,
  subscribeGuardLocationsFromFirebase,
  subscribeIceCandidatesFromFirebase,
  subscribeOfficerPermissionsFromFirebase,
  syncOfficerCanCommunicateToFirebase,
  updateVideoCallInFirebase,
} from './services/realtimeBridge';
import type {
  AttentionItem,
  AuthSessionState,
  Certification,
  ChatMessage,
  DutyStatus,
  ExtraCoverRequest,
  GpsStatus,
  GuardLocation,
  IceCandidatePayload,
  InvoiceAlert,
  LeaveRecord,
  NavSection,
  Officer,
  OperationalNote,
  RosterShift,
  SiaSector,
  UserRole,
  VideoCallSession,
} from './types/security';
import { evaluateGuardLocationStatus } from './utils/geolocation';
import { lazyWithRetry } from './utils/lazyWithRetry';
import { computeAttentionItems } from './utils/operations';
import { buildAppHash, parseAppRoute } from './utils/routing';

const DashboardView = lazyWithRetry(() =>
  import('./components/DashboardView').then((m) => ({ default: m.DashboardView }))
);
const RosterView = lazyWithRetry(() =>
  import('./components/RosterView').then((m) => ({ default: m.RosterView }))
);
const LiveMapView = lazyWithRetry(() =>
  import('./components/LiveMapView').then((m) => ({ default: m.LiveMapView }))
);
const StaffDirectoryView = lazyWithRetry(() =>
  import('./components/StaffDirectoryView').then((m) => ({ default: m.StaffDirectoryView }))
);
const OfficerProfileView = lazyWithRetry(() =>
  import('./components/OfficerProfileView').then((m) => ({ default: m.OfficerProfileView }))
);
const OfficerDashboardView = lazyWithRetry(() =>
  import('./components/OfficerDashboardView').then((m) => ({
    default: m.OfficerDashboardView,
  }))
);
const OperationsModuleView = lazyWithRetry(() =>
  import('./components/OperationsModuleView').then((m) => ({
    default: m.OperationsModuleView,
  }))
);
const CommunicationsPanel = lazyWithRetry(() =>
  import('./components/CommunicationsPanel').then((m) => ({
    default: m.CommunicationsPanel,
  }))
);
const CommunicationsHubView = lazyWithRetry(() =>
  import('./components/CommunicationsHubView').then((m) => ({
    default: m.CommunicationsHubView,
  }))
);
const VideoCallModal = lazyWithRetry(() =>
  import('./components/VideoCallModal').then((m) => ({ default: m.VideoCallModal }))
);

const AssignShiftModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.AssignShiftModal }))
);
const ShiftDetailModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.ShiftDetailModal }))
);
const RenewSiaModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.RenewSiaModal }))
);
const OfficerFormModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.OfficerFormModal }))
);
const AddCertificationModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.AddCertificationModal }))
);
const LogLeaveModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.LogLeaveModal }))
);
const InvoiceModal = lazyWithRetry(() =>
  import('./components/Modals').then((m) => ({ default: m.InvoiceModal }))
);

const DEMO_ADMIN_SESSION: AuthSessionState = {
  mode: 'demo',
  uid: 'demo-admin',
  email: 'ops@ahssecurity.co.uk',
  displayName: 'Admin Control',
  role: 'admin',
  emailVerified: true,
};

function ViewLoadingFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="tactile-panel space-y-4 rounded-2xl p-6"
    >
      <div className="h-5 w-48 animate-pulse rounded-lg bg-slate-200/80" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-100" />
      </div>
      <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
      <span className="sr-only">Loading view…</span>
    </div>
  );
}

export default function App() {
  const initialRoute = useMemo(
    () =>
      parseAppRoute(
        typeof window !== 'undefined'
          ? {
              hash: window.location.hash,
              pathname: window.location.pathname,
              search: window.location.search,
            }
          : { hash: '', pathname: '/' }
      ),
    []
  );

  const [section, setSection] = useState<NavSection>(initialRoute.section);
  const [selectedOfficerId, setSelectedOfficerId] = useState<string>(
    initialRoute.officerId ?? INITIAL_OFFICERS[0]?.id ?? ''
  );
  const [rosterSiteFilter, setRosterSiteFilter] = useState<string>(
    initialRoute.rosterSiteFilter ?? 'ALL'
  );
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [officers, setOfficers] = useState<Officer[]>(INITIAL_OFFICERS);
  const [shifts, setShifts] = useState<RosterShift[]>(INITIAL_SHIFTS);
  const [leaves, setLeaves] = useState<LeaveRecord[]>(INITIAL_LEAVES);
  const [incidents, setIncidents] = useState(INITIAL_INCIDENTS);
  const [extraCover, setExtraCover] = useState(INITIAL_EXTRA_COVER);
  const [invoices, setInvoices] = useState<InvoiceAlert[]>(INITIAL_INVOICES);

  // Realtime Auth, Locations, Comms & Video Call State
  const [session, setSession] = useState<AuthSessionState>(() =>
    initialRoute.section === 'officer-dashboard'
      ? {
          mode: 'demo',
          uid: `demo-${INITIAL_OFFICERS[0]?.id ?? 'off-james'}`,
          email: INITIAL_OFFICERS[0]?.email ?? 'officer@ahssecurity.co.uk',
          displayName: INITIAL_OFFICERS[0]?.name ?? 'Officer',
          role: 'officer',
          officerId: INITIAL_OFFICERS[0]?.id ?? 'off-james',
          emailVerified: true,
        }
      : DEMO_ADMIN_SESSION
  );
  const [firebaseUserRole, setFirebaseUserRole] = useState<UserRole | null>(null);
  const [activeOfficerPortalId, setActiveOfficerPortalId] = useState<string>(
    INITIAL_OFFICERS[0]?.id ?? 'off-james'
  );
  const [guardLocations, setGuardLocations] = useState<GuardLocation[]>(
    INITIAL_GUARD_LOCATIONS
  );
  const [messagesByOfficer, setMessagesByOfficer] =
    useState<Record<string, ChatMessage[]>>(INITIAL_MESSAGES);
  const [calls, setCalls] = useState<VideoCallSession[]>([]);
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [remoteCandidatesByCall, setRemoteCandidatesByCall] = useState<
    Record<string, IceCandidatePayload[]>
  >({});

  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const demoBridgeRef = useRef<ReturnType<typeof createDemoRealtimeBridge> | null>(null);
  const lastBreadcrumbMsRef = useRef<Record<string, number>>({});

  // Modal state
  const [assignShiftModal, setAssignShiftModal] = useState<{
    officerId?: string | null;
    date?: string;
    site?: string;
    editingShift?: RosterShift | null;
    extraCoverId?: string;
  } | null>(null);
  const [detailShift, setDetailShift] = useState<RosterShift | null>(null);
  const [renewSiaOfficer, setRenewSiaOfficer] = useState<Officer | null>(null);
  const [officerFormModal, setOfficerFormModal] = useState<{
    editingOfficer?: Officer | null;
  } | null>(null);
  const [certOfficer, setCertOfficer] = useState<Officer | null>(null);
  const [logLeaveOfficerId, setLogLeaveOfficerId] = useState<string | undefined>(undefined);
  const [showLogLeaveModal, setShowLogLeaveModal] = useState(false);
  const [reviewInvoice, setReviewInvoice] = useState<InvoiceAlert | null>(null);
  const [chatModal, setChatModal] = useState<{
    officerId: string;
    focusMic?: boolean;
  } | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMsg(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 3200);
  }, []);

  const navigateTo = useCallback(
    (nextSection: NavSection, options?: { officerId?: string; site?: string }) => {
      const nextSite =
        nextSection === 'roster' ? (options?.site ?? 'ALL') : rosterSiteFilter;

      if (nextSection === 'roster') {
        setRosterSiteFilter(nextSite);
      }
      if (options?.officerId) {
        setSelectedOfficerId(options.officerId);
      }
      setSection(nextSection);

      if (typeof window !== 'undefined') {
        const targetHash = buildAppHash(nextSection, {
          officerId: options?.officerId ?? selectedOfficerId,
          site: nextSite,
        });
        if (window.location.hash !== targetHash) {
          window.location.hash = targetHash;
        }
      }
    },
    [rosterSiteFilter, selectedOfficerId]
  );

  // Hash route sync
  useEffect(() => {
    const handleRouteSync = () => {
      const parsed = parseAppRoute({
        hash: window.location.hash,
        pathname: window.location.pathname,
        search: window.location.search,
      });
      setSection(parsed.section);
      if (parsed.officerId) {
        setSelectedOfficerId(parsed.officerId);
      }
      if (parsed.section === 'roster') {
        setRosterSiteFilter(parsed.rosterSiteFilter ?? 'ALL');
      }
      setAssignShiftModal(null);
      setDetailShift(null);
      setRenewSiaOfficer(null);
      setOfficerFormModal(null);
      setCertOfficer(null);
      setShowLogLeaveModal(false);
      setReviewInvoice(null);
      setChatModal(null);
      setSession((prev) => {
        if (prev.mode !== 'demo') return prev;
        if (parsed.section === 'officer-dashboard' && prev.role !== 'officer') {
          const targetOff =
            INITIAL_OFFICERS.find((o) => o.id === activeOfficerPortalId) ?? INITIAL_OFFICERS[0];
          return {
            ...prev,
            role: 'officer',
            officerId: targetOff?.id,
            uid: `demo-${targetOff?.id ?? 'off-james'}`,
            email: targetOff?.email ?? 'officer@ahssecurity.co.uk',
            displayName: targetOff?.name ?? 'Officer',
          };
        }
        if (parsed.section !== 'officer-dashboard' && prev.role === 'officer') {
          return DEMO_ADMIN_SESSION;
        }
        return prev;
      });
    };

    window.addEventListener('hashchange', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);
    return () => {
      window.removeEventListener('hashchange', handleRouteSync);
      window.removeEventListener('popstate', handleRouteSync);
      window.clearTimeout(toastTimerRef.current);
    };
  }, [activeOfficerPortalId]);

  // Firebase Auth listener
  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const unsub = subscribeToFirebaseAuth(async (user) => {
      if (!user) {
        setFirebaseUserRole(null);
        setSession((prev) => (prev.mode === 'firebase' ? DEMO_ADMIN_SESSION : prev));
        return;
      }
      try {
        await testFirestoreConnection();
        const db = getFirebaseDbSync();
        const resolved = await resolveFirebaseUserSession(db, user, INITIAL_OFFICERS);
        setFirebaseUserRole(resolved.role);
        setSession(resolved);
        if (resolved.officerId) {
          setActiveOfficerPortalId(resolved.officerId);
        }
        if (resolved.role === 'officer') {
          navigateTo('officer-dashboard');
        }
      } catch (err) {
        console.warn('Firebase session resolution failed; staying in Demo Mode:', err);
        setFirebaseUserRole(null);
        setSession(DEMO_ADMIN_SESSION);
      }
    });
    return unsub;
  }, [navigateTo]);

  // Demo Mode BroadcastChannel sync across browser tabs
  useEffect(() => {
    if (session.mode !== 'demo') return;
    const bridge = createDemoRealtimeBridge((ev) => {
      if (ev.kind === 'officer-comms') {
        setOfficers((prev) =>
          prev.map((o) =>
            o.id === ev.officerId ? { ...o, canCommunicate: ev.canCommunicate } : o
          )
        );
      } else if (ev.kind === 'guard-location') {
        setGuardLocations((prev) => {
          const exists = prev.some((l) => l.officerId === ev.location.officerId);
          return exists
            ? prev.map((l) =>
                l.officerId === ev.location.officerId ? ev.location : l
              )
            : [...prev, ev.location];
        });
      } else if (ev.kind === 'chat-message') {
        setMessagesByOfficer((prev) => {
          const list = prev[ev.message.officerId] ?? [];
          if (list.some((m) => m.id === ev.message.id)) return prev;
          return {
            ...prev,
            [ev.message.officerId]: [...list, ev.message],
          };
        });
      } else if (ev.kind === 'mark-read') {
        setMessagesByOfficer((prev) => {
          const list = prev[ev.officerId];
          if (!list) return prev;
          return {
            ...prev,
            [ev.officerId]: list.map((m) =>
              ev.readerRole === 'admin'
                ? { ...m, readByAdmin: true }
                : { ...m, readByOfficer: true }
            ),
          };
        });
      } else if (ev.kind === 'call-upsert') {
        setCalls((prev) => {
          const exists = prev.some((c) => c.id === ev.call.id);
          return exists
            ? prev.map((c) => (c.id === ev.call.id ? ev.call : c))
            : [ev.call, ...prev];
        });
      } else if (ev.kind === 'ice-candidate') {
        if (ev.fromRole === session.role) return;
        setRemoteCandidatesByCall((prev) => ({
          ...prev,
          [ev.callId]: [...(prev[ev.callId] ?? []), ev.candidate],
        }));
      }
    });
    demoBridgeRef.current = bridge;
    return () => {
      bridge.close();
      demoBridgeRef.current = null;
    };
  }, [session.mode, session.role]);

  // Firebase Live Listeners when signed into Firebase
  useEffect(() => {
    const db = getFirebaseDbSync();
    if (session.mode !== 'firebase' || !db) return;

    const unsubLocations = subscribeGuardLocationsFromFirebase(
      db,
      session,
      (remoteLocs) => {
        if (remoteLocs.length === 0) return;
        setGuardLocations((prev) => {
          const map = new Map(prev.map((l) => [l.officerId, l]));
          remoteLocs.forEach((loc) => map.set(loc.officerId, loc));
          return Array.from(map.values());
        });
      }
    );

    const unsubPerms = subscribeOfficerPermissionsFromFirebase(
      db,
      session,
      (permMap) => {
        setOfficers((prev) =>
          prev.map((o) =>
            o.id in permMap ? { ...o, canCommunicate: permMap[o.id] } : o
          )
        );
      }
    );

    const unsubCalls = subscribeCallsFromFirebase(db, session, (remoteCalls) => {
      setCalls(remoteCalls);
    });

    return () => {
      unsubLocations();
      unsubPerms();
      unsubCalls();
    };
  }, [session]);

  const activeChatOfficerId =
    session.role === 'officer'
      ? activeOfficerPortalId
      : chatModal?.officerId ?? null;

  useEffect(() => {
    const db = getFirebaseDbSync();
    if (session.mode !== 'firebase' || !db || !activeChatOfficerId) return;
    return subscribeConversationFromFirebase(
      db,
      activeChatOfficerId,
      session,
      (offId, msgs) => {
        setMessagesByOfficer((prev) => ({
          ...prev,
          [offId]: msgs,
        }));
      }
    );
  }, [session, activeChatOfficerId]);

  useEffect(() => {
    const db = getFirebaseDbSync();
    if (session.mode !== 'firebase' || !db || !activeCallId) return;
    return subscribeIceCandidatesFromFirebase(
      db,
      activeCallId,
      session.role,
      session,
      (cands) => {
        setRemoteCandidatesByCall((prev) => ({
          ...prev,
          [activeCallId]: cands,
        }));
      }
    );
  }, [session, activeCallId]);

  // Auto-dismiss modal if remote party ends/declines active call
  const activeCall = useMemo(
    () => calls.find((c) => c.id === activeCallId) ?? null,
    [calls, activeCallId]
  );

  useEffect(() => {
    if (
      activeCall &&
      (activeCall.status === 'ended' || activeCall.status === 'declined')
    ) {
      setActiveCallId(null);
      notify(
        activeCall.status === 'declined'
          ? 'Video call was declined.'
          : 'Video call ended.'
      );
    }
  }, [activeCall, notify]);

  const activeOfficer = useMemo(
    () =>
      officers.find((o) => o.id === activeOfficerPortalId) ?? officers[0],
    [officers, activeOfficerPortalId]
  );

  const activeOfficerLocation = useMemo(
    () => guardLocations.find((l) => l.officerId === activeOfficer?.id),
    [guardLocations, activeOfficer]
  );

  const incomingOfficerCall = useMemo(() => {
    if (!activeOfficer) return null;
    return (
      calls.find(
        (c) => c.officerId === activeOfficer.id && c.status === 'ringing'
      ) ?? null
    );
  }, [calls, activeOfficer]);

  const attentionItems = useMemo(
    () => computeAttentionItems(officers, shifts, invoices, TODAY_ISO),
    [officers, shifts, invoices]
  );

  const openShiftCount = useMemo(
    () => shifts.filter((s) => s.status === 'Open').length,
    [shifts]
  );

  const liveAlertCount = useMemo(() => {
    const byId = new Map(officers.map((o) => [o.id, o]));
    return guardLocations.filter((loc) => {
      const off = byId.get(loc.officerId);
      if (!off) return false;
      const res = evaluateGuardLocationStatus(loc, off.primarySite);
      return res.isStale || res.isOutsideGeofence;
    }).length;
  }, [guardLocations, officers]);

  const unreadMessageCount = useMemo(
    () =>
      Object.values(messagesByOfficer).reduce(
        (sum, list) =>
          sum + list.filter((m) => m.senderRole === 'officer' && !m.readByAdmin).length,
        0
      ),
    [messagesByOfficer]
  );

  const selectedOfficer =
    officers.find((o) => o.id === selectedOfficerId) ?? officers[0] ?? null;

  const chatModalOfficer = chatModal
    ? officers.find((o) => o.id === chatModal.officerId) ?? null
    : null;

  const handleOpenOfficerProfile = (officerId: string) => {
    navigateTo('officer-profile', { officerId });
  };

  const handleOpenRosterSite = (site: string) => {
    navigateTo('roster', { site });
  };

  const handleToggleSidebar = () => {
    if (window.innerWidth < 1024) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  const handleSwitchRole = (nextRole: UserRole) => {
    if (session.mode === 'firebase' && firebaseUserRole === 'officer' && nextRole === 'admin') {
      notify('Admin privileges are required to open the Admin Console.');
      return;
    }

    if (nextRole === 'officer') {
      const targetOff =
        officers.find((o) => o.id === activeOfficerPortalId) ?? officers[0];
      setSession((prev) => ({
        ...prev,
        role: 'officer',
        officerId: targetOff?.id,
        uid: prev.mode === 'demo' ? `demo-${targetOff?.id ?? 'off-james'}` : prev.uid,
        displayName:
          prev.mode === 'demo' ? (targetOff?.name ?? 'Officer') : prev.displayName,
      }));
      navigateTo('officer-dashboard');
    } else {
      setSession((prev) =>
        prev.mode === 'demo'
          ? DEMO_ADMIN_SESSION
          : { ...prev, role: 'admin' }
      );
      navigateTo('dashboard');
    }
  };

  const handleSelectOfficerAccount = (officerId: string) => {
    setActiveOfficerPortalId(officerId);
    const off = officers.find((o) => o.id === officerId);
    if (off && session.mode === 'demo' && session.role === 'officer') {
      setSession((prev) => ({
        ...prev,
        uid: `demo-${off.id}`,
        email: off.email,
        displayName: off.name,
        officerId: off.id,
      }));
    }
  };

  const handleSignInGoogle = async () => {
    try {
      await signInWithGooglePopup();
      notify('Signed in with Google');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Sign-In cancelled');
    }
  };

  const handleSignOut = async () => {
    await signOutFirebase();
    setFirebaseUserRole(null);
    setSession(DEMO_ADMIN_SESSION);
    navigateTo('dashboard');
    notify('Signed out to Demo Admin preview');
  };

  // Admin toggle: Allow Communication
  const handleToggleCanCommunicate = async (officerId: string, nextValue: boolean) => {
    const target = officers.find((o) => o.id === officerId);
    setOfficers((prev) =>
      prev.map((o) => (o.id === officerId ? { ...o, canCommunicate: nextValue } : o))
    );
    demoBridgeRef.current?.publish({
      kind: 'officer-comms',
      officerId,
      canCommunicate: nextValue,
    });
    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db && target) {
      await syncOfficerCanCommunicateToFirebase(db, target, nextValue);
    }
    notify(
      `${target?.name ?? 'Officer'} communication ${nextValue ? 'enabled' : 'locked'}`
    );
  };

  // Duty Status & GPS Geolocation publishing
  const upsertGuardLocation = useCallback(
    async (nextLoc: GuardLocation, recordBreadcrumb: boolean) => {
      setGuardLocations((prev) => {
        const exists = prev.some((l) => l.officerId === nextLoc.officerId);
        return exists
          ? prev.map((l) => (l.officerId === nextLoc.officerId ? nextLoc : l))
          : [...prev, nextLoc];
      });
      demoBridgeRef.current?.publish({ kind: 'guard-location', location: nextLoc });
      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await publishGuardLocationToFirebase(db, nextLoc, recordBreadcrumb);
      }
    },
    [session.mode]
  );

  const handleSetDutyStatus = async (officerId: string, dutyStatus: DutyStatus) => {
    const off = officers.find((o) => o.id === officerId);
    if (!off) return;
    const existing = guardLocations.find((l) => l.officerId === officerId);
    const nextLoc: GuardLocation = {
      officerId,
      officerUid:
        session.mode === 'firebase' && session.role === 'officer'
          ? session.uid
          : existing?.officerUid ?? off.ownerUid ?? `demo-${officerId}`,
      officerName: off.name,
      site: off.primarySite,
      lat: existing?.lat ?? 51.5054,
      lng: existing?.lng ?? -0.0235,
      accuracy: existing?.accuracy ?? 20,
      heading: existing?.heading ?? null,
      speed: existing?.speed ?? null,
      dutyStatus,
      gpsStatus: dutyStatus === 'On Duty' ? 'Active' : 'Off Duty',
      updatedAt: new Date().toISOString(),
      lastCheckInAt:
        dutyStatus === 'On Duty'
          ? new Date().toISOString()
          : existing?.lastCheckInAt,
    };
    await upsertGuardLocation(nextLoc, false);
    notify(`${off.name} is now ${dutyStatus}`);
  };

  const handlePublishLocation = useCallback(
    async (officerId: string, sample: GeolocationSample, dutyStatus: DutyStatus) => {
      const off = officers.find((o) => o.id === officerId);
      if (!off) return;
      const nowIso = sample.updatedAt;
      const sampleMs = Date.parse(sample.updatedAt) || Date.now();
      const existing = guardLocations.find((l) => l.officerId === officerId);
      const nextLoc: GuardLocation = {
        officerId,
        officerUid:
          session.mode === 'firebase' && session.role === 'officer'
            ? session.uid
            : existing?.officerUid ?? off.ownerUid ?? `demo-${officerId}`,
        officerName: off.name,
        site: off.primarySite,
        lat: sample.lat,
        lng: sample.lng,
        accuracy: sample.accuracy,
        heading: sample.heading,
        speed: sample.speed,
        dutyStatus,
        gpsStatus: 'Active',
        updatedAt: nowIso,
        lastCheckInAt: sample.isManualCheckIn ? nowIso : existing?.lastCheckInAt ?? nowIso,
      };

      const lastCrumb = lastBreadcrumbMsRef.current[officerId] ?? 0;
      const shouldCrumb =
        sample.isManualCheckIn || sampleMs - lastCrumb >= 120_000;
      if (shouldCrumb) {
        lastBreadcrumbMsRef.current[officerId] = sampleMs;
      }

      await upsertGuardLocation(nextLoc, shouldCrumb);
      if (sample.isManualCheckIn) {
        notify(`Checked in GPS location for ${off.name}`);
      }
    },
    [guardLocations, notify, officers, session.mode, session.role, session.uid, upsertGuardLocation]
  );

  const handleUpdateGpsStatus = useCallback(
    async (officerId: string, gpsStatus: GpsStatus) => {
      const off = officers.find((o) => o.id === officerId);
      const existing = guardLocations.find((l) => l.officerId === officerId);
      if (!off || !existing || existing.gpsStatus === gpsStatus) return;
      await upsertGuardLocation(
        {
          ...existing,
          gpsStatus,
          updatedAt: new Date().toISOString(),
        },
        false
      );
    },
    [guardLocations, officers, upsertGuardLocation]
  );

  // Messaging (Text + Voice Notes)
  const handleSendTextMessage = async (officerId: string, text: string) => {
    const targetOfficer = officers.find((o) => o.id === officerId);
    if (!targetOfficer) return;
    if (session.role === 'officer' && !targetOfficer.canCommunicate) {
      notify('Communication is currently disabled by Admin.');
      return;
    }

    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      officerId,
      senderRole: session.role,
      senderName:
        session.role === 'admin' ? session.displayName : targetOfficer.name,
      type: 'text',
      text,
      readByAdmin: session.role === 'admin',
      readByOfficer: session.role === 'officer',
      createdAt: new Date().toISOString(),
    };

    setMessagesByOfficer((prev) => ({
      ...prev,
      [officerId]: [...(prev[officerId] ?? []), msg],
    }));
    demoBridgeRef.current?.publish({ kind: 'chat-message', message: msg });

    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db) {
      await publishChatMessageToFirebase(
        db,
        msg,
        session.uid,
        targetOfficer.ownerUid ?? targetOfficer.id
      );
    }
  };

  const handleSendVoiceMessage = async (
    officerId: string,
    blob: Blob,
    mimeType: string,
    durationSec: number
  ) => {
    const targetOfficer = officers.find((o) => o.id === officerId);
    if (!targetOfficer) return;
    if (session.role === 'officer' && !targetOfficer.canCommunicate) {
      notify('Communication is currently disabled by Admin.');
      return;
    }

    const msgId = `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const audioUrl = await uploadVoiceMessageAudio(officerId, msgId, blob, mimeType);

    const msg: ChatMessage = {
      id: msgId,
      officerId,
      senderRole: session.role,
      senderName:
        session.role === 'admin' ? session.displayName : targetOfficer.name,
      type: 'voice',
      audioUrl,
      audioMimeType: mimeType,
      audioDurationSec: durationSec,
      readByAdmin: session.role === 'admin',
      readByOfficer: session.role === 'officer',
      createdAt: new Date().toISOString(),
    };

    setMessagesByOfficer((prev) => ({
      ...prev,
      [officerId]: [...(prev[officerId] ?? []), msg],
    }));
    demoBridgeRef.current?.publish({ kind: 'chat-message', message: msg });

    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db) {
      await publishChatMessageToFirebase(
        db,
        msg,
        session.uid,
        targetOfficer.ownerUid ?? targetOfficer.id
      );
    }
    notify('Voice note sent');
  };

  const handleMarkMessagesRead = useCallback(
    async (officerId: string, readerRole: UserRole) => {
      const list = messagesByOfficer[officerId];
      if (!list || list.length === 0) return;
      const hasUnread = list.some((m) =>
        readerRole === 'admin' ? !m.readByAdmin : !m.readByOfficer
      );
      if (!hasUnread) return;

      setMessagesByOfficer((prev) => ({
        ...prev,
        [officerId]: (prev[officerId] ?? []).map((m) =>
          readerRole === 'admin'
            ? { ...m, readByAdmin: true }
            : { ...m, readByOfficer: true }
        ),
      }));
      demoBridgeRef.current?.publish({ kind: 'mark-read', officerId, readerRole });

      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await markChatMessagesReadInFirebase(db, officerId, list, readerRole);
      }
    },
    [messagesByOfficer, session.mode]
  );

  // WebRTC Video Calling
  const handleStartVideoCall = async (officer: Officer) => {
    const nowIso = new Date().toISOString();
    const call: VideoCallSession = {
      id: `call-${Date.now()}`,
      officerId: officer.id,
      officerUid: officer.ownerUid ?? `demo-${officer.id}`,
      officerName: officer.name,
      adminUid: session.uid,
      adminName: session.displayName || 'Admin Control',
      status: 'ringing',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setCalls((prev) => [call, ...prev]);
    setActiveCallId(call.id);
    demoBridgeRef.current?.publish({ kind: 'call-upsert', call });

    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db) {
      await createVideoCallInFirebase(db, call);
    }
    notify(`Calling ${officer.name}…`);
  };

  const handleAcceptIncomingCall = async (call: VideoCallSession) => {
    const updated: VideoCallSession = {
      ...call,
      status: 'connecting',
      updatedAt: new Date().toISOString(),
    };
    setCalls((prev) => prev.map((c) => (c.id === call.id ? updated : c)));
    setActiveCallId(call.id);
    demoBridgeRef.current?.publish({ kind: 'call-upsert', call: updated });

    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db) {
      await updateVideoCallInFirebase(db, call.id, { status: 'connecting' });
    }
  };

  const handleDeclineIncomingCall = async (callId: string) => {
    const existing = calls.find((c) => c.id === callId);
    if (!existing) return;
    const updated: VideoCallSession = {
      ...existing,
      status: 'declined',
      updatedAt: new Date().toISOString(),
    };
    setCalls((prev) => prev.map((c) => (c.id === callId ? updated : c)));
    demoBridgeRef.current?.publish({ kind: 'call-upsert', call: updated });

    const db = getFirebaseDbSync();
    if (session.mode === 'firebase' && db) {
      await updateVideoCallInFirebase(db, callId, { status: 'declined' });
    }
    notify('Call declined');
  };

  const handlePublishOffer = useCallback(
    async (callId: string, offerSdp: string) => {
      let nextCall: VideoCallSession | null = null;
      setCalls((prev) =>
        prev.map((c) => {
          if (c.id !== callId) return c;
          nextCall = {
            ...c,
            offerSdp,
            updatedAt: new Date().toISOString(),
          };
          return nextCall;
        })
      );
      if (nextCall) {
        demoBridgeRef.current?.publish({ kind: 'call-upsert', call: nextCall });
      }
      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await updateVideoCallInFirebase(db, callId, { offerSdp });
      }
    },
    [session.mode]
  );

  const handlePublishAnswer = useCallback(
    async (callId: string, answerSdp: string) => {
      let nextCall: VideoCallSession | null = null;
      setCalls((prev) =>
        prev.map((c) => {
          if (c.id !== callId) return c;
          nextCall = {
            ...c,
            answerSdp,
            status: 'connected',
            updatedAt: new Date().toISOString(),
          };
          return nextCall;
        })
      );
      if (nextCall) {
        demoBridgeRef.current?.publish({ kind: 'call-upsert', call: nextCall });
      }
      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await updateVideoCallInFirebase(db, callId, {
          answerSdp,
          status: 'connected',
        });
      }
    },
    [session.mode]
  );

  const handlePublishIceCandidate = useCallback(
    async (callId: string, role: UserRole, candidate: RTCIceCandidateInit) => {
      const targetCall = calls.find((c) => c.id === callId);
      if (!targetCall || !candidate.candidate) return;
      const payload: IceCandidatePayload = {
        candidate: candidate.candidate,
        sdpMid: candidate.sdpMid ?? null,
        sdpMLineIndex: candidate.sdpMLineIndex ?? null,
        senderUid: session.uid,
        officerUid: targetCall.officerUid,
      };
      demoBridgeRef.current?.publish({
        kind: 'ice-candidate',
        callId,
        fromRole: role,
        candidate: payload,
      });
      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await addIceCandidateInFirebase(
          db,
          callId,
          role,
          candidate,
          session.uid,
          targetCall.officerUid
        );
      }
    },
    [calls, session.mode, session.uid]
  );

  const handleEndCall = useCallback(
    async (callId: string, finalStatus: 'ended' | 'declined') => {
      let nextCall: VideoCallSession | null = null;
      setCalls((prev) =>
        prev.map((c) => {
          if (c.id !== callId) return c;
          nextCall = {
            ...c,
            status: finalStatus,
            updatedAt: new Date().toISOString(),
          };
          return nextCall;
        })
      );
      setActiveCallId(null);
      if (nextCall) {
        demoBridgeRef.current?.publish({ kind: 'call-upsert', call: nextCall });
      }
      const db = getFirebaseDbSync();
      if (session.mode === 'firebase' && db) {
        await updateVideoCallInFirebase(db, callId, { status: finalStatus });
      }
    },
    [session.mode]
  );

  const closeAllModals = () => {
    setAssignShiftModal(null);
    setDetailShift(null);
    setRenewSiaOfficer(null);
    setOfficerFormModal(null);
    setCertOfficer(null);
    setShowLogLeaveModal(false);
    setReviewInvoice(null);
    setChatModal(null);
  };

  const handleSaveShift = (shiftData: Omit<RosterShift, 'id'>, existingId?: string) => {
    if (existingId) {
      setShifts((prev) =>
        prev.map((s) => (s.id === existingId ? { ...shiftData, id: existingId } : s))
      );
      notify(`Updated shift at ${shiftData.site}`);
    } else {
      const newShift: RosterShift = {
        ...shiftData,
        id: `sh-${Date.now()}`,
      };
      setShifts((prev) => [...prev, newShift]);

      if (assignShiftModal?.extraCoverId && shiftData.officerId) {
        setExtraCover((prev) =>
          prev.map((ec) =>
            ec.id === assignShiftModal.extraCoverId
              ? { ...ec, status: 'Filled', assignedOfficerId: shiftData.officerId }
              : ec
          )
        );
      }
      notify(`Shift assigned at ${shiftData.site}`);
    }
    setAssignShiftModal(null);
  };

  const handleDeleteShift = (shiftId: string) => {
    setShifts((prev) => prev.filter((s) => s.id !== shiftId));
    setDetailShift(null);
    notify('Shift removed from roster');
  };

  const handleSaveSia = (sia: Officer['sia'], activateOfficer: boolean) => {
    if (!renewSiaOfficer) return;
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === renewSiaOfficer.id
          ? {
              ...o,
              sia,
              status: activateOfficer ? 'Active' : o.status,
              vettingStatus: 'BS 7858 Cleared',
            }
          : o
      )
    );
    notify(`SIA licence updated for ${renewSiaOfficer.name}`);
    setRenewSiaOfficer(null);
  };

  const handleSaveOfficer = (
    data: {
      name: string;
      role: string;
      primarySite: string;
      phone: string;
      email: string;
      payRate: number;
      status: 'Active' | 'Inactive';
      siaNumber: string;
      siaSector: SiaSector;
      siaExpiry: string;
    },
    existingId?: string
  ) => {
    if (existingId) {
      setOfficers((prev) =>
        prev.map((o) =>
          o.id === existingId
            ? {
                ...o,
                name: data.name,
                role: data.role,
                primarySite: data.primarySite,
                phone: data.phone,
                email: data.email,
                payRate: data.payRate,
                status: data.status,
                sia: {
                  ...o.sia,
                  licenceNumber: data.siaNumber,
                  sector: data.siaSector,
                  expiryDate: data.siaExpiry,
                },
              }
            : o
        )
      );
      notify(`Profile updated for ${data.name}`);
    } else {
      const nextNum = 1056 + officers.length;
      const newOfficer: Officer = {
        id: `off-${Date.now()}`,
        employeeCode: `AHS-${nextNum}`,
        name: data.name,
        role: data.role,
        status: data.status,
        primarySite: data.primarySite,
        phone: data.phone,
        email: data.email,
        payRate: data.payRate,
        joinedDate: TODAY_ISO,
        emergencyContact: {
          name: 'To be confirmed',
          relation: 'Next of kin',
          phone: data.phone,
        },
        sia: {
          licenceNumber: data.siaNumber,
          sector: data.siaSector,
          issueDate: TODAY_ISO,
          expiryDate: data.siaExpiry,
        },
        vettingStatus: 'BS 7858 Cleared',
        rightToWork: 'Verified (UK/Settled)',
        uniformIssued: ['High-Vis Jacket', 'ID Badge'],
        punctualityRate: 100,
        hoursLast30Days: 0,
        canCommunicate: true,
        certifications: [],
        notes: [],
      };
      setOfficers((prev) => [newOfficer, ...prev]);
      navigateTo('officer-profile', { officerId: newOfficer.id });
      notify(`Added officer ${newOfficer.name}`);
    }
    setOfficerFormModal(null);
  };

  const handleAddCertification = (cert: Omit<Certification, 'id'>) => {
    if (!certOfficer) return;
    const newCert: Certification = { ...cert, id: `cert-${Date.now()}` };
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === certOfficer.id
          ? { ...o, certifications: [...o.certifications, newCert] }
          : o
      )
    );
    notify(`Certification added for ${certOfficer.name}`);
    setCertOfficer(null);
  };

  const handleAddNote = (
    officerId: string,
    note: Omit<OperationalNote, 'id' | 'createdAt'>
  ) => {
    const newNote: OperationalNote = {
      ...note,
      id: `note-${Date.now()}`,
      createdAt: TODAY_ISO,
    };
    setOfficers((prev) =>
      prev.map((o) =>
        o.id === officerId ? { ...o, notes: [newNote, ...o.notes] } : o
      )
    );
    notify('Operational note added');
  };

  const handleSaveLeave = (leave: Omit<LeaveRecord, 'id'>) => {
    setLeaves((prev) => [...prev, { ...leave, id: `lv-${Date.now()}` }]);
    setShowLogLeaveModal(false);
    notify('Leave record saved');
  };

  const handleReviewAttention = (item: AttentionItem) => {
    if (item.kind === 'sia' && item.officerId) {
      handleOpenOfficerProfile(item.officerId);
    } else if (item.kind === 'open-shift' && item.shiftId) {
      const target = shifts.find((s) => s.id === item.shiftId);
      navigateTo('roster');
      if (target) {
        setAssignShiftModal({ editingShift: target });
      }
    } else if (item.kind === 'invoice' && item.invoiceId) {
      const inv = invoices.find((i) => i.id === item.invoiceId);
      if (inv) setReviewInvoice(inv);
    }
  };

  const handleMarkInvoicePaid = (invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === invoiceId ? { ...inv, status: 'Paid' } : inv))
    );
    setReviewInvoice(null);
    notify('Invoice marked as paid');
  };

  const handleAssignExtraCover = (req: ExtraCoverRequest) => {
    setAssignShiftModal({
      date: req.date,
      site: req.site,
      extraCoverId: req.id,
    });
  };

  const handleToggleIncidentStatus = (incidentId: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? { ...inc, status: inc.status === 'Open' ? 'Closed' : 'Open' }
          : inc
      )
    );
  };

  const hasActiveModal = Boolean(
    assignShiftModal ||
      detailShift ||
      renewSiaOfficer ||
      officerFormModal ||
      certOfficer ||
      showLogLeaveModal ||
      reviewInvoice ||
      chatModalOfficer ||
      activeCall
  );

  const effectiveSection: NavSection =
    session.role === 'officer' ? 'officer-dashboard' : section;

  return (
    <div className="min-h-screen flex bg-[#F6F7F9] text-[#111827]">
      <Sidebar
        activeSection={effectiveSection}
        viewerRole={session.role}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        openShiftCount={openShiftCount}
        liveAlertCount={liveAlertCount}
        unreadMessageCount={unreadMessageCount}
        onNavigate={(next) => {
          navigateTo(next, next === 'roster' ? { site: 'ALL' } : undefined);
        }}
        onSwitchRole={handleSwitchRole}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onToggleCollapse={handleToggleSidebar}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar
          officers={officers}
          clients={INITIAL_CLIENTS}
          incidents={incidents}
          session={session}
          firebaseAvailable={isFirebaseConfigured}
          onToggleSidebar={handleToggleSidebar}
          onSelectOfficer={handleOpenOfficerProfile}
          onOpenRosterSite={handleOpenRosterSite}
          onOpenIncidents={() => navigateTo('incident')}
          onSwitchRole={handleSwitchRole}
          onSignInGoogle={handleSignInGoogle}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 px-3 py-4 pb-24 sm:px-5 lg:py-5 lg:pb-6">
          <ErrorBoundary
            key={`${effectiveSection}-${selectedOfficerId}-${activeOfficer?.id ?? ''}`}
            variant="section"
            onReset={() =>
              navigateTo(session.role === 'officer' ? 'officer-dashboard' : 'dashboard')
            }
          >
            <Suspense fallback={<ViewLoadingFallback />}>
              {effectiveSection === 'officer-dashboard' && activeOfficer && (
                <OfficerDashboardView
                  officer={activeOfficer}
                  allOfficers={officers}
                  shifts={shifts}
                  location={activeOfficerLocation}
                  messages={messagesByOfficer[activeOfficer.id] ?? []}
                  incomingCall={incomingOfficerCall}
                  onSelectOfficerAccount={handleSelectOfficerAccount}
                  onSetDutyStatus={handleSetDutyStatus}
                  onPublishLocation={handlePublishLocation}
                  onUpdateGpsStatus={handleUpdateGpsStatus}
                  onSendText={handleSendTextMessage}
                  onSendVoice={handleSendVoiceMessage}
                  onMarkRead={(offId) => handleMarkMessagesRead(offId, 'officer')}
                  onAcceptCall={handleAcceptIncomingCall}
                  onDeclineCall={handleDeclineIncomingCall}
                />
              )}

              {effectiveSection === 'dashboard' && (
                <DashboardView
                  officers={officers}
                  clients={INITIAL_CLIENTS}
                  shifts={shifts}
                  leaves={leaves}
                  incidents={incidents}
                  complaints={INITIAL_COMPLAINTS}
                  contracts={INITIAL_CONTRACTS}
                  attentionItems={attentionItems}
                  onNavigate={(next) => navigateTo(next)}
                  onSelectOfficer={handleOpenOfficerProfile}
                  onSelectShift={(shift) => setDetailShift(shift)}
                  onReviewAttention={handleReviewAttention}
                />
              )}

              {effectiveSection === 'roster' && (
                <RosterView
                  key={rosterSiteFilter}
                  officers={officers}
                  shifts={shifts}
                  leaves={leaves}
                  initialSiteFilter={rosterSiteFilter}
                  onSelectOfficer={handleOpenOfficerProfile}
                  onSelectShift={(shift) => setDetailShift(shift)}
                  onCreateShift={(prefill) =>
                    setAssignShiftModal({
                      officerId: prefill?.officerId,
                      date: prefill?.date,
                      site: prefill?.site,
                    })
                  }
                  onStartVideoCall={handleStartVideoCall}
                />
              )}

              {effectiveSection === 'live-map' && (
                <LiveMapView
                  officers={officers}
                  locations={guardLocations}
                  onSelectOfficer={handleOpenOfficerProfile}
                  onOpenChat={(off, focusMic) =>
                    setChatModal({ officerId: off.id, focusMic })
                  }
                  onStartVideoCall={handleStartVideoCall}
                  onToggleCanCommunicate={handleToggleCanCommunicate}
                />
              )}

              {effectiveSection === 'communications' && (
                <CommunicationsHubView
                  officers={officers}
                  locations={guardLocations}
                  messagesByOfficer={messagesByOfficer}
                  onSendText={handleSendTextMessage}
                  onSendVoice={handleSendVoiceMessage}
                  onToggleCanCommunicate={handleToggleCanCommunicate}
                  onStartVideoCall={handleStartVideoCall}
                  onMarkRead={handleMarkMessagesRead}
                />
              )}

              {effectiveSection === 'staff' && (
                <StaffDirectoryView
                  officers={officers}
                  onSelectOfficer={handleOpenOfficerProfile}
                  onAddOfficer={() => setOfficerFormModal({ editingOfficer: null })}
                  onToggleCanCommunicate={handleToggleCanCommunicate}
                  onStartVideoCall={handleStartVideoCall}
                />
              )}

              {effectiveSection === 'officer-profile' &&
                (selectedOfficer ? (
                  <OfficerProfileView
                    officer={selectedOfficer}
                    allOfficers={officers}
                    shifts={shifts}
                    attendance={INITIAL_ATTENDANCE}
                    leaves={leaves}
                    incidents={incidents}
                    complaints={INITIAL_COMPLAINTS}
                    onBack={() => navigateTo('staff')}
                    onSelectOfficer={handleOpenOfficerProfile}
                    onEditProfile={(off) => setOfficerFormModal({ editingOfficer: off })}
                    onRenewSia={(off) => setRenewSiaOfficer(off)}
                    onAddCertification={(off) => setCertOfficer(off)}
                    onAssignShift={(offId) =>
                      setAssignShiftModal({
                        officerId: offId,
                        date: TODAY_ISO,
                        site: selectedOfficer.primarySite,
                      })
                    }
                    onSelectShift={(shift) => setDetailShift(shift)}
                    onLogLeave={(offId) => {
                      setLogLeaveOfficerId(offId);
                      setShowLogLeaveModal(true);
                    }}
                    onAddNote={handleAddNote}
                    onToggleCanCommunicate={handleToggleCanCommunicate}
                    onOpenChat={(off) =>
                      setChatModal({ officerId: off.id, focusMic: false })
                    }
                    onStartVideoCall={handleStartVideoCall}
                  />
                ) : (
                  <div className="tactile-panel rounded-2xl p-8 text-center">
                    <h2 className="font-display text-base font-bold text-[#111827]">
                      Officer profile unavailable
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      No officer records are currently loaded.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigateTo('staff')}
                      className="btn-tactile-primary mt-4 rounded-xl px-4 py-2 text-xs font-semibold"
                    >
                      Open Staff Directory
                    </button>
                  </div>
                ))}

              {(effectiveSection === 'attendance' ||
                effectiveSection === 'extra' ||
                effectiveSection === 'leave' ||
                effectiveSection === 'incident' ||
                effectiveSection === 'complainant' ||
                effectiveSection === 'duty') && (
                <OperationsModuleView
                  module={effectiveSection}
                  officers={officers}
                  attendance={INITIAL_ATTENDANCE}
                  extraCover={extraCover}
                  leaves={leaves}
                  incidents={incidents}
                  complaints={INITIAL_COMPLAINTS}
                  dutyPatterns={INITIAL_DUTY_PATTERNS}
                  onSelectOfficer={handleOpenOfficerProfile}
                  onLogLeave={() => {
                    setLogLeaveOfficerId(undefined);
                    setShowLogLeaveModal(true);
                  }}
                  onAssignExtraCover={handleAssignExtraCover}
                  onToggleIncidentStatus={handleToggleIncidentStatus}
                />
              )}
            </Suspense>
          </ErrorBoundary>
        </main>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-white/85 backdrop-blur-md px-6 py-4 pb-24 lg:pb-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-[#111827]">
              2026 © AHS Group — Security Operations • Brentwood, Essex
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="text-slate-500">
              SIA Licensed · BS7858 Vetted · NASDU · SafeContractor · Constructionline Gold · ICO Registered
            </span>
            <span className="hidden sm:inline text-slate-300">|</span>
            <span className="font-mono font-semibold text-orange-700">
              24/7 Control Room: +44 7450 230 344
            </span>
          </div>
          {session.role === 'admin' && (
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigateTo('live-map')}
                className="font-medium hover:text-orange-600 transition-colors"
              >
                Live Map
              </button>
              <button
                type="button"
                onClick={() => navigateTo('roster', { site: 'ALL' })}
                className="font-medium hover:text-orange-600 transition-colors"
              >
                Roster
              </button>
              <button
                type="button"
                onClick={() => navigateTo('staff')}
                className="font-medium hover:text-orange-600 transition-colors"
              >
                Staff Directory
              </button>
              <button
                type="button"
                onClick={() => navigateTo('communications')}
                className="font-medium hover:text-orange-600 transition-colors"
              >
                Communications
              </button>
              <button
                type="button"
                onClick={() => navigateTo('dashboard')}
                className="font-medium hover:text-orange-600 transition-colors"
              >
                Overview
              </button>
            </div>
          )}
        </footer>
      </div>

      {/* Modals */}
      {hasActiveModal && (
        <ErrorBoundary variant="inline" onReset={closeAllModals}>
          <Suspense fallback={null}>
            {assignShiftModal && (
              <AssignShiftModal
                officers={officers}
                shifts={shifts}
                leaves={leaves}
                initialOfficerId={assignShiftModal.officerId}
                initialDate={assignShiftModal.date}
                initialSite={assignShiftModal.site}
                editingShift={assignShiftModal.editingShift}
                onClose={() => setAssignShiftModal(null)}
                onSave={handleSaveShift}
              />
            )}

            {detailShift && (
              <ShiftDetailModal
                shift={detailShift}
                officer={
                  detailShift.officerId
                    ? officers.find((o) => o.id === detailShift.officerId)
                    : undefined
                }
                onClose={() => setDetailShift(null)}
                onEdit={(s) => {
                  setDetailShift(null);
                  setAssignShiftModal({ editingShift: s });
                }}
                onDelete={handleDeleteShift}
                onOpenOfficerProfile={handleOpenOfficerProfile}
              />
            )}

            {renewSiaOfficer && (
              <RenewSiaModal
                officer={renewSiaOfficer}
                onClose={() => setRenewSiaOfficer(null)}
                onSave={handleSaveSia}
              />
            )}

            {officerFormModal && (
              <OfficerFormModal
                editingOfficer={officerFormModal.editingOfficer}
                onClose={() => setOfficerFormModal(null)}
                onSave={handleSaveOfficer}
              />
            )}

            {certOfficer && (
              <AddCertificationModal
                officerName={certOfficer.name}
                onClose={() => setCertOfficer(null)}
                onSave={handleAddCertification}
              />
            )}

            {showLogLeaveModal && (
              <LogLeaveModal
                officers={officers}
                initialOfficerId={logLeaveOfficerId}
                onClose={() => setShowLogLeaveModal(false)}
                onSave={handleSaveLeave}
              />
            )}

            {reviewInvoice && (
              <InvoiceModal
                invoice={reviewInvoice}
                onClose={() => setReviewInvoice(null)}
                onMarkPaid={handleMarkInvoicePaid}
              />
            )}

            {chatModalOfficer && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={`Communications with ${chatModalOfficer.name}`}
                className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-sm"
              >
                <div className="relative w-full max-w-2xl">
                  <button
                    type="button"
                    onClick={() => setChatModal(null)}
                    aria-label="Close communications dialog"
                    className="btn-tactile absolute -top-3 -right-3 z-10 grid h-11 w-11 place-items-center rounded-full text-slate-600 hover:text-[#111827]"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <CommunicationsPanel
                    officer={chatModalOfficer}
                    viewerRole="admin"
                    messages={messagesByOfficer[chatModalOfficer.id] ?? []}
                    onSendText={handleSendTextMessage}
                    onSendVoice={handleSendVoiceMessage}
                    onToggleCanCommunicate={handleToggleCanCommunicate}
                    onStartVideoCall={(off) => {
                      setChatModal(null);
                      handleStartVideoCall(off);
                    }}
                    onMarkRead={handleMarkMessagesRead}
                    autoFocusMic={chatModal?.focusMic}
                  />
                </div>
              </div>
            )}

            {activeCall && (
              <VideoCallModal
                call={activeCall}
                viewerRole={session.role}
                remoteCandidates={remoteCandidatesByCall[activeCall.id] ?? []}
                onPublishOffer={handlePublishOffer}
                onPublishAnswer={handlePublishAnswer}
                onPublishCandidate={handlePublishIceCandidate}
                onEndCall={handleEndCall}
              />
            )}
          </Suspense>
        </ErrorBoundary>
      )}

      {/* Toast */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="tactile-panel fixed bottom-24 lg:bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border-orange-300 border-l-4 border-l-orange-500 px-4 py-2.5 text-xs font-semibold text-[#111827]"
        >
          <span className="h-2 w-2 shrink-0 rounded-full bg-orange-500" aria-hidden="true" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}

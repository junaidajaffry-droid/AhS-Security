import type { User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type {
  AuthSessionState,
  ChatMessage,
  GuardLocation,
  IceCandidatePayload,
  Officer,
  UserRole,
  VideoCallSession,
} from '../types/security';
import { handleFirestoreError, OperationType } from './firebase';

const BOOTSTRAP_ADMIN_EMAIL = 'junaidajaffry@gmail.com';
const DEMO_CHANNEL_NAME = 'ahs-security-realtime';

function timestampToIso(val: unknown, fallbackIso = new Date().toISOString()): string {
  if (val && typeof (val as { toDate?: () => Date }).toDate === 'function') {
    try {
      return (val as { toDate: () => Date }).toDate().toISOString();
    } catch {
      return fallbackIso;
    }
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return fallbackIso;
}

export async function resolveFirebaseUserSession(
  db: Firestore | null,
  user: User,
  officers: Officer[]
): Promise<AuthSessionState> {
  const email = user.email ?? '';
  const displayName = user.displayName || email.split('@')[0] || 'AHS User';
  const emailVerified = Boolean(user.emailVerified);

  let isAdmin = email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL;
  let assignedOfficerId: string | undefined;

  if (db && emailVerified) {
    try {
      const { doc, getDoc, serverTimestamp, setDoc } = await import('firebase/firestore');

      if (!isAdmin) {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (adminSnap.exists()) {
          isAdmin = true;
        }
      }

      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const data = userSnap.data();
        if (data.role === 'admin') {
          isAdmin = true;
        }
        if (typeof data.officerId === 'string' && data.officerId) {
          assignedOfficerId = data.officerId;
        }
      } else {
        const matchedOfficer = officers.find(
          (o) => o.email.toLowerCase() === email.toLowerCase()
        );
        assignedOfficerId = matchedOfficer?.id ?? officers[0]?.id;
        await setDoc(userRef, {
          uid: user.uid,
          email,
          displayName,
          role: isAdmin ? 'admin' : 'officer',
          ...(assignedOfficerId ? { officerId: assignedOfficerId } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Could not fetch Firebase role profile, using token fallback:', err);
    }
  }

  if (!isAdmin && !assignedOfficerId) {
    const matched = officers.find(
      (o) => o.email.toLowerCase() === email.toLowerCase()
    );
    assignedOfficerId = matched?.id ?? officers[0]?.id;
  }

  return {
    mode: 'firebase',
    uid: user.uid,
    email,
    displayName,
    role: isAdmin ? 'admin' : 'officer',
    officerId: assignedOfficerId,
    emailVerified,
  };
}

export async function syncOfficerCanCommunicateToFirebase(
  db: Firestore,
  officer: Officer,
  canCommunicate: boolean
): Promise<void> {
  const path = `officers/${officer.id}`;
  try {
    const { doc, getDoc, serverTimestamp, setDoc, updateDoc } = await import(
      'firebase/firestore'
    );
    const ref = doc(db, 'officers', officer.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        canCommunicate,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: officer.id,
        employeeCode: officer.employeeCode,
        name: officer.name,
        role: officer.role,
        status: officer.status,
        primarySite: officer.primarySite,
        phone: officer.phone,
        email: officer.email,
        payRate: officer.payRate,
        joinedDate: officer.joinedDate,
        siaLicenceNumber: officer.sia.licenceNumber,
        siaSector: officer.sia.sector,
        siaExpiryDate: officer.sia.expiryDate,
        canCommunicate,
        ownerUid: officer.ownerUid ?? officer.id,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishGuardLocationToFirebase(
  db: Firestore,
  location: GuardLocation,
  recordBreadcrumb: boolean
): Promise<void> {
  const path = `guardLocations/${location.officerId}`;
  try {
    const { addDoc, collection, doc, serverTimestamp, setDoc } = await import(
      'firebase/firestore'
    );
    const payload: Record<string, unknown> = {
      officerId: location.officerId,
      officerUid: location.officerUid,
      officerName: location.officerName,
      site: location.site,
      lat: location.lat,
      lng: location.lng,
      accuracy: location.accuracy,
      dutyStatus: location.dutyStatus,
      gpsStatus: location.gpsStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof location.heading === 'number' && Number.isFinite(location.heading)) {
      payload.heading = location.heading;
    }
    if (typeof location.speed === 'number' && Number.isFinite(location.speed)) {
      payload.speed = location.speed;
    }
    if (location.lastCheckInAt) {
      payload.lastCheckInAt = location.lastCheckInAt;
    }

    await setDoc(doc(db, 'guardLocations', location.officerId), payload, {
      merge: true,
    });

    if (recordBreadcrumb) {
      await addDoc(
        collection(db, 'guardLocations', location.officerId, 'breadcrumbs'),
        {
          officerId: location.officerId,
          officerUid: location.officerUid,
          site: location.site,
          lat: location.lat,
          lng: location.lng,
          accuracy: location.accuracy,
          recordedAt: serverTimestamp(),
        }
      );
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function publishChatMessageToFirebase(
  db: Firestore,
  message: ChatMessage,
  senderUid: string,
  officerUid: string
): Promise<void> {
  const path = `conversations/${message.officerId}/messages/${message.id}`;
  try {
    const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
    const docData: Record<string, unknown> = {
      id: message.id,
      officerId: message.officerId,
      officerUid,
      senderUid,
      senderRole: message.senderRole,
      senderName: message.senderName,
      type: message.type,
      readByAdmin: message.readByAdmin,
      readByOfficer: message.readByOfficer,
      createdAt: serverTimestamp(),
    };
    if (message.text !== undefined) docData.text = message.text;
    if (message.audioUrl !== undefined) docData.audioUrl = message.audioUrl;
    if (message.audioMimeType !== undefined) docData.audioMimeType = message.audioMimeType;
    if (message.audioDurationSec !== undefined) {
      docData.audioDurationSec = message.audioDurationSec;
    }

    await setDoc(
      doc(db, 'conversations', message.officerId, 'messages', message.id),
      docData
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markChatMessagesReadInFirebase(
  db: Firestore,
  officerId: string,
  messages: ChatMessage[],
  readerRole: UserRole
): Promise<void> {
  const unread = messages.filter((m) =>
    readerRole === 'admin' ? !m.readByAdmin : !m.readByOfficer
  );
  if (unread.length === 0) return;

  const { doc, updateDoc } = await import('firebase/firestore');
  await Promise.all(
    unread.map(async (m) => {
      const path = `conversations/${officerId}/messages/${m.id}`;
      try {
        await updateDoc(doc(db, 'conversations', officerId, 'messages', m.id), {
          ...(readerRole === 'admin' ? { readByAdmin: true } : { readByOfficer: true }),
        });
      } catch (err) {
        console.warn('Could not mark message read at', path, err);
      }
    })
  );
}

export async function createVideoCallInFirebase(
  db: Firestore,
  call: VideoCallSession
): Promise<void> {
  const path = `calls/${call.id}`;
  try {
    const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
    await setDoc(doc(db, 'calls', call.id), {
      id: call.id,
      officerId: call.officerId,
      officerUid: call.officerUid,
      officerName: call.officerName,
      adminUid: call.adminUid,
      adminName: call.adminName,
      status: call.status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateVideoCallInFirebase(
  db: Firestore,
  callId: string,
  patch: Partial<Pick<VideoCallSession, 'status' | 'offerSdp' | 'answerSdp'>>
): Promise<void> {
  const path = `calls/${callId}`;
  try {
    const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore');
    await updateDoc(doc(db, 'calls', callId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function addIceCandidateInFirebase(
  db: Firestore,
  callId: string,
  fromRole: UserRole,
  candidate: RTCIceCandidateInit,
  senderUid: string,
  officerUid: string
): Promise<void> {
  if (!candidate.candidate) return;
  const subCol = fromRole === 'admin' ? 'callerCandidates' : 'calleeCandidates';
  const path = `calls/${callId}/${subCol}`;
  try {
    const { addDoc, collection, serverTimestamp } = await import('firebase/firestore');
    await addDoc(collection(db, 'calls', callId, subCol), {
      candidate: candidate.candidate,
      sdpMid: candidate.sdpMid ?? null,
      sdpMLineIndex: candidate.sdpMLineIndex ?? null,
      senderUid,
      officerUid,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeGuardLocationsFromFirebase(
  db: Firestore,
  session: AuthSessionState,
  onUpdate: (locations: GuardLocation[]) => void
): () => void {
  const path = 'guardLocations';
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void import('firebase/firestore')
    .then(({ collection, onSnapshot, query, where }) => {
      if (cancelled) return;
      const q =
        session.role === 'admin'
          ? collection(db, 'guardLocations')
          : query(
              collection(db, 'guardLocations'),
              where('officerUid', '==', session.uid)
            );

      unsub = onSnapshot(
        q,
        (snap) => {
          const rows: GuardLocation[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              officerId: String(data.officerId ?? d.id),
              officerUid: String(data.officerUid ?? ''),
              officerName: String(data.officerName ?? 'Officer'),
              site: String(data.site ?? ''),
              lat: Number(data.lat ?? 51.5074),
              lng: Number(data.lng ?? -0.1278),
              accuracy: Number(data.accuracy ?? 25),
              heading: typeof data.heading === 'number' ? data.heading : null,
              speed: typeof data.speed === 'number' ? data.speed : null,
              dutyStatus: data.dutyStatus ?? 'Off Duty',
              gpsStatus: data.gpsStatus ?? 'Off Duty',
              updatedAt: timestampToIso(data.updatedAt),
              lastCheckInAt:
                typeof data.lastCheckInAt === 'string'
                  ? data.lastCheckInAt
                  : undefined,
            };
          });
          onUpdate(rows);
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, path);
          } catch (structuredErr) {
            console.warn(
              'Guard location subscription error; continuing with local state:',
              structuredErr
            );
          }
        }
      );
    })
    .catch((err) => {
      console.warn('Unable to attach guard location listener:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeOfficerPermissionsFromFirebase(
  db: Firestore,
  session: AuthSessionState,
  onUpdate: (updates: Record<string, boolean>) => void
): () => void {
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void import('firebase/firestore')
    .then(({ collection, onSnapshot, query, where }) => {
      if (cancelled) return;
      const q =
        session.role === 'admin'
          ? collection(db, 'officers')
          : query(collection(db, 'officers'), where('ownerUid', '==', session.uid));

      unsub = onSnapshot(
        q,
        (snap) => {
          const map: Record<string, boolean> = {};
          snap.docs.forEach((d) => {
            const data = d.data();
            if (typeof data.canCommunicate === 'boolean') {
              map[String(data.id ?? d.id)] = data.canCommunicate;
            }
          });
          onUpdate(map);
        },
        (err) => {
          console.warn('Officer permissions listener error:', err);
        }
      );
    })
    .catch((err) => {
      console.warn('Unable to attach officer permissions listener:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeConversationFromFirebase(
  db: Firestore,
  officerId: string,
  session: AuthSessionState,
  onMessages: (officerId: string, messages: ChatMessage[]) => void
): () => void {
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void import('firebase/firestore')
    .then(({ collection, onSnapshot, orderBy, query, where }) => {
      if (cancelled) return;
      const colRef = collection(db, 'conversations', officerId, 'messages');
      const q =
        session.role === 'admin'
          ? query(colRef, orderBy('createdAt', 'asc'))
          : query(
              colRef,
              where('officerUid', '==', session.uid),
              orderBy('createdAt', 'asc')
            );

      unsub = onSnapshot(
        q,
        (snap) => {
          const list: ChatMessage[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: String(data.id ?? d.id),
              officerId: String(data.officerId ?? officerId),
              senderRole: data.senderRole === 'admin' ? 'admin' : 'officer',
              senderName: String(data.senderName ?? ''),
              type: data.type === 'voice' ? 'voice' : 'text',
              text: typeof data.text === 'string' ? data.text : undefined,
              audioUrl: typeof data.audioUrl === 'string' ? data.audioUrl : undefined,
              audioMimeType:
                typeof data.audioMimeType === 'string'
                  ? data.audioMimeType
                  : undefined,
              audioDurationSec:
                typeof data.audioDurationSec === 'number'
                  ? data.audioDurationSec
                  : undefined,
              readByAdmin: Boolean(data.readByAdmin),
              readByOfficer: Boolean(data.readByOfficer),
              createdAt: timestampToIso(data.createdAt),
            };
          });
          onMessages(officerId, list);
        },
        (err) => {
          console.warn('Conversation subscription error:', err);
        }
      );
    })
    .catch((err) => {
      console.warn('Unable to attach conversation listener:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeCallsFromFirebase(
  db: Firestore,
  session: AuthSessionState,
  onCalls: (calls: VideoCallSession[]) => void
): () => void {
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void import('firebase/firestore')
    .then(({ collection, onSnapshot, query, where }) => {
      if (cancelled) return;
      const q =
        session.role === 'admin'
          ? collection(db, 'calls')
          : query(collection(db, 'calls'), where('officerUid', '==', session.uid));

      unsub = onSnapshot(
        q,
        (snap) => {
          const list: VideoCallSession[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: String(data.id ?? d.id),
              officerId: String(data.officerId ?? ''),
              officerUid: String(data.officerUid ?? ''),
              officerName: String(data.officerName ?? ''),
              adminUid: String(data.adminUid ?? ''),
              adminName: String(data.adminName ?? 'Admin Control'),
              status: data.status ?? 'ringing',
              offerSdp: typeof data.offerSdp === 'string' ? data.offerSdp : undefined,
              answerSdp:
                typeof data.answerSdp === 'string' ? data.answerSdp : undefined,
              createdAt: timestampToIso(data.createdAt),
              updatedAt: timestampToIso(data.updatedAt),
            };
          });
          onCalls(list);
        },
        (err) => {
          console.warn('Calls subscription error:', err);
        }
      );
    })
    .catch((err) => {
      console.warn('Unable to attach calls listener:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export function subscribeIceCandidatesFromFirebase(
  db: Firestore,
  callId: string,
  viewerRole: UserRole,
  session: AuthSessionState,
  onCandidates: (candidates: IceCandidatePayload[]) => void
): () => void {
  let cancelled = false;
  let unsub: (() => void) | null = null;

  void import('firebase/firestore')
    .then(({ collection, onSnapshot, query, where }) => {
      if (cancelled) return;
      const remoteSubCol =
        viewerRole === 'admin' ? 'calleeCandidates' : 'callerCandidates';
      const colRef = collection(db, 'calls', callId, remoteSubCol);
      const q =
        session.role === 'admin'
          ? colRef
          : query(colRef, where('officerUid', '==', session.uid));

      unsub = onSnapshot(
        q,
        (snap) => {
          const list: IceCandidatePayload[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              candidate: String(data.candidate ?? ''),
              sdpMid: typeof data.sdpMid === 'string' ? data.sdpMid : null,
              sdpMLineIndex:
                typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : null,
              senderUid: String(data.senderUid ?? ''),
              officerUid: String(data.officerUid ?? ''),
            };
          });
          onCandidates(list);
        },
        (err) => {
          console.warn('ICE candidates listener error:', err);
        }
      );
    })
    .catch((err) => {
      console.warn('Unable to attach ICE candidates listener:', err);
    });

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export type DemoBroadcastEvent =
  | { kind: 'officer-comms'; officerId: string; canCommunicate: boolean }
  | { kind: 'guard-location'; location: GuardLocation }
  | { kind: 'chat-message'; message: ChatMessage }
  | { kind: 'mark-read'; officerId: string; readerRole: UserRole }
  | { kind: 'call-upsert'; call: VideoCallSession }
  | {
      kind: 'ice-candidate';
      callId: string;
      fromRole: UserRole;
      candidate: IceCandidatePayload;
    };

export function createDemoRealtimeBridge(
  onEvent: (ev: DemoBroadcastEvent) => void
): {
  publish: (ev: DemoBroadcastEvent) => void;
  close: () => void;
} {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return {
      publish: () => {},
      close: () => {},
    };
  }

  try {
    const channel = new BroadcastChannel(DEMO_CHANNEL_NAME);
    channel.onmessage = (event: MessageEvent<DemoBroadcastEvent>) => {
      if (event.data && typeof event.data === 'object' && 'kind' in event.data) {
        onEvent(event.data);
      }
    };

    return {
      publish: (ev) => {
        try {
          channel.postMessage(ev);
        } catch {
          // Ignore closed or restricted channel
        }
      },
      close: () => {
        try {
          channel.close();
        } catch {
          // Ignore close error
        }
      },
    };
  } catch (err) {
    console.warn('BroadcastChannel unavailable; using single-tab Demo Mode:', err);
    return {
      publish: () => {},
      close: () => {},
    };
  }
}

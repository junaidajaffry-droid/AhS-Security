import type { FirebaseApp } from 'firebase/app';
import type { Auth, User } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseStorage } from 'firebase/storage';
import { getAudioFileExtension } from '../utils/audioRecorder';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  firestoreDatabaseId?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export interface FirebaseServices {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
  storage: FirebaseStorage | null;
}

const configModules = import.meta.glob<{ default: FirebaseClientConfig }>(
  '/firebase-applet-config.json',
  { eager: true }
);

function cleanEnvValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (
    !trimmed ||
    trimmed.startsWith('MY_') ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return undefined;
  }
  return trimmed;
}

export function resolveFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const envApiKey = cleanEnvValue(import.meta.env?.VITE_FIREBASE_API_KEY);
    const envProjectId = cleanEnvValue(import.meta.env?.VITE_FIREBASE_PROJECT_ID);
    const envAppId = cleanEnvValue(import.meta.env?.VITE_FIREBASE_APP_ID);
    const envAuthDomain = cleanEnvValue(import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN);

    if (envApiKey && envProjectId && envAppId && envAuthDomain) {
      return {
        apiKey: envApiKey,
        authDomain: envAuthDomain,
        projectId: envProjectId,
        storageBucket: cleanEnvValue(import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET),
        messagingSenderId: cleanEnvValue(import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID),
        appId: envAppId,
        firestoreDatabaseId: cleanEnvValue(import.meta.env?.VITE_FIREBASE_DATABASE_ID),
      };
    }

    const appletEntry = Object.values(configModules)[0]?.default;
    if (
      appletEntry &&
      appletEntry.apiKey &&
      appletEntry.projectId &&
      appletEntry.appId &&
      appletEntry.authDomain &&
      appletEntry.projectId !== 'remixed-project-id'
    ) {
      return appletEntry;
    }
  } catch (err) {
    console.warn('Unable to resolve Firebase configuration; using Demo Mode:', err);
  }

  return null;
}

const resolvedConfig = resolveFirebaseConfig();
export const isFirebaseConfigured = Boolean(resolvedConfig);

let cachedServices: FirebaseServices | null = null;
let initPromise: Promise<FirebaseServices | null> | null = null;

export async function ensureFirebaseInitialized(): Promise<FirebaseServices | null> {
  if (cachedServices) return cachedServices;
  if (!resolvedConfig) return null;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const [{ initializeApp }, { getAuth }, { getFirestore }, { getStorage }] =
        await Promise.all([
          import('firebase/app'),
          import('firebase/auth'),
          import('firebase/firestore'),
          import('firebase/storage'),
        ]);

      const app = initializeApp(resolvedConfig);
      const auth = getAuth(app);
      const db = resolvedConfig.firestoreDatabaseId
        ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
        : getFirestore(app);

      let storage: FirebaseStorage | null = null;
      if (resolvedConfig.storageBucket) {
        try {
          storage = getStorage(app);
        } catch (storageErr) {
          console.warn('Firebase Storage unavailable:', storageErr);
        }
      }

      cachedServices = { app, auth, db, storage };
      return cachedServices;
    } catch (err) {
      console.warn('Lazy Firebase initialization failed; staying in Demo Mode:', err);
      cachedServices = null;
      return null;
    }
  })();

  return initPromise;
}

export function getFirebaseDbSync(): Firestore | null {
  return cachedServices?.db ?? null;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = cachedServices?.auth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<void> {
  if (connectionTested) return;
  const services = await ensureFirebaseInitialized();
  if (!services) return;
  connectionTested = true;
  try {
    const { doc, getDocFromServer } = await import('firebase/firestore');
    await getDocFromServer(doc(services.db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client appears offline; Demo Mode remains available.');
    }
  }
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  if (!resolvedConfig) {
    callback(null);
    return () => {};
  }

  let cancelled = false;
  let unsub: (() => void) | null = null;

  void (async () => {
    const services = await ensureFirebaseInitialized();
    if (cancelled) return;
    if (!services) {
      callback(null);
      return;
    }
    try {
      const { onAuthStateChanged } = await import('firebase/auth');
      if (cancelled) return;
      unsub = onAuthStateChanged(
        services.auth,
        callback,
        (err) => {
          console.warn('Firebase auth listener error; falling back to Demo Mode:', err);
          callback(null);
        }
      );
    } catch (err) {
      console.warn('Unable to attach Firebase auth listener; using Demo Mode:', err);
      callback(null);
    }
  })();

  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function signInWithGooglePopup(): Promise<User> {
  const services = await ensureFirebaseInitialized();
  if (!services) {
    throw new Error('Firebase Authentication is not configured.');
  }
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(services.auth, provider);
  await testFirestoreConnection();
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  const services = await ensureFirebaseInitialized();
  if (!services) return;
  try {
    const { signOut } = await import('firebase/auth');
    await signOut(services.auth);
  } catch (err) {
    console.warn('Sign out encountered an error:', err);
  }
}

export async function uploadVoiceMessageAudio(
  officerId: string,
  messageId: string,
  blob: Blob,
  mimeType: string
): Promise<string> {
  const services = await ensureFirebaseInitialized();
  if (!services?.storage || !services.auth.currentUser) {
    return URL.createObjectURL(blob);
  }
  const { getDownloadURL, ref, uploadBytes } = await import('firebase/storage');
  const ext = getAudioFileExtension(mimeType);
  const path = `voice-messages/${officerId}/${messageId}.${ext}`;
  const fileRef = ref(services.storage, path);
  await uploadBytes(fileRef, blob, { contentType: mimeType || 'audio/webm' });
  return getDownloadURL(fileRef);
}

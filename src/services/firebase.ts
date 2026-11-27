import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  type Firestore,
} from 'firebase/firestore';
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';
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

function resolveFirebaseConfig(): FirebaseClientConfig | null {
  try {
    const envApiKey = cleanEnvValue(import.meta.env.VITE_FIREBASE_API_KEY);
    const envProjectId = cleanEnvValue(import.meta.env.VITE_FIREBASE_PROJECT_ID);
    const envAppId = cleanEnvValue(import.meta.env.VITE_FIREBASE_APP_ID);
    const envAuthDomain = cleanEnvValue(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN);

    if (envApiKey && envProjectId && envAppId && envAuthDomain) {
      return {
        apiKey: envApiKey,
        authDomain: envAuthDomain,
        projectId: envProjectId,
        storageBucket: cleanEnvValue(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET),
        messagingSenderId: cleanEnvValue(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID),
        appId: envAppId,
        firestoreDatabaseId: cleanEnvValue(import.meta.env.VITE_FIREBASE_DATABASE_ID),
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

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let storage: FirebaseStorage | null = null;

try {
  const resolvedConfig = resolveFirebaseConfig();
  if (resolvedConfig) {
    app = initializeApp(resolvedConfig);
    auth = getAuth(app);
    db = resolvedConfig.firestoreDatabaseId
      ? getFirestore(app, resolvedConfig.firestoreDatabaseId)
      : getFirestore(app);
    storage = resolvedConfig.storageBucket ? getStorage(app) : null;
  }
} catch (err) {
  console.warn('Firebase initialization failed; continuing in Demo Mode:', err);
  app = null;
  auth = null;
  db = null;
  storage = null;
}

export const isFirebaseConfigured = Boolean(app && auth && db);
export { auth, db, storage };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map((provider) => ({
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
  if (!db || connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore client appears offline; Demo Mode remains available.');
    }
  }
}

export function subscribeToFirebaseAuth(callback: (user: User | null) => void): () => void {
  if (!auth) {
    callback(null);
    return () => {};
  }
  try {
    return onAuthStateChanged(
      auth,
      callback,
      (err) => {
        console.warn('Firebase auth listener error; falling back to Demo Mode:', err);
        callback(null);
      }
    );
  } catch (err) {
    console.warn('Unable to attach Firebase auth listener; using Demo Mode:', err);
    callback(null);
    return () => {};
  }
}

export async function signInWithGooglePopup(): Promise<User> {
  if (!auth) {
    throw new Error('Firebase Authentication is not configured.');
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  await testFirestoreConnection();
  return cred.user;
}

export async function signOutFirebase(): Promise<void> {
  if (!auth) return;
  try {
    await signOut(auth);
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
  if (!storage || !auth?.currentUser) {
    // Clean local URL fallback for Demo Mode or when Storage bucket is unconfigured
    return URL.createObjectURL(blob);
  }
  const ext = getAudioFileExtension(mimeType);
  const path = `voice-messages/${officerId}/${messageId}.${ext}`;
  const ref = storageRef(storage, path);
  await uploadBytes(ref, blob, { contentType: mimeType || 'audio/webm' });
  return getDownloadURL(ref);
}

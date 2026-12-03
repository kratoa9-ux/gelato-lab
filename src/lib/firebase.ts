import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type { FlavourId } from '../data/flavours';
import {
  getStatusDefaultNote,
  toTimestampMs,
  type OrderStatus,
} from './orderStatus';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write',
} as const;

export type OperationTypeValue = (typeof OperationType)[keyof typeof OperationType];

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationTypeValue;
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

export function handleFirestoreError(
  error: unknown,
  operationType: OperationTypeValue,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export interface TastingBoxItemRecord {
  id: string;
  userId: string;
  flavourId: FlavourId;
  flavourLabel: string;
  scoopsCount: number;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TastingOrderRecord {
  id: string;
  userId: string;
  itemsSummary: string;
  totalCups: number;
  pickupNote: string;
  status: OrderStatus | 'submitted';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderStatusUpdateRecord {
  id: string;
  userId: string;
  orderId: string;
  itemsSummary: string;
  status: OrderStatus;
  note: string;
  createdAt?: unknown;
}

export interface ConciergeMessageRecord {
  id: string;
  userId: string;
  role: 'user' | 'model';
  text: string;
  mode: 'concierge' | 'fast' | 'search' | 'maps';
  sourceUrls: string[];
  createdAt?: unknown;
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleAuthProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await fbSignOut(auth);
}

export async function syncUserProfile(
  user: User,
  favoriteFlavourId: FlavourId = 'berry-rose',
): Promise<void> {
  const profilePath = `users/${user.uid}`;
  const profileRef = doc(db, 'users', user.uid);
  try {
    const existingSnap = await getDoc(profileRef);
    const displayName = (user.displayName || 'Gelato Guest').trim().slice(0, 100) || 'Gelato Guest';
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        favoriteFlavourId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        displayName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  if (user.email) {
    const privatePath = `users/${user.uid}/private/info`;
    const privateRef = doc(db, 'users', user.uid, 'private', 'info');
    try {
      await setDoc(privateRef, {
        uid: user.uid,
        email: user.email.slice(0, 200),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }
}

export async function updateFavoriteFlavour(
  uid: string,
  favoriteFlavourId: FlavourId,
): Promise<void> {
  const profilePath = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      favoriteFlavourId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, profilePath);
  }
}

export function subscribeTastingBox(
  uid: string,
  onData: (items: TastingBoxItemRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/tastingBox`;
  const q = query(collection(db, 'users', uid, 'tastingBox'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as TastingBoxItemRecord)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function addTastingBoxItem(
  uid: string,
  item: Omit<TastingBoxItemRecord, 'userId' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const path = `users/${uid}/tastingBox/${item.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'tastingBox', item.id), {
      id: item.id,
      userId: uid,
      flavourId: item.flavourId,
      flavourLabel: item.flavourLabel.slice(0, 64),
      scoopsCount: Math.max(1, Math.min(6, Math.round(item.scoopsCount))),
      notes: item.notes.slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTastingBoxItem(
  uid: string,
  itemId: string,
  scoopsCount: number,
  notes: string,
): Promise<void> {
  const path = `users/${uid}/tastingBox/${itemId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tastingBox', itemId), {
      scoopsCount: Math.max(1, Math.min(6, Math.round(scoopsCount))),
      notes: notes.slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTastingBoxItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/tastingBox/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tastingBox', itemId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeTastingOrders(
  uid: string,
  onData: (orders: TastingOrderRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/orders`;
  const q = query(collection(db, 'users', uid, 'orders'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const orders = snap.docs
        .map((d) => d.data() as TastingOrderRecord)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt));
      onData(orders);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function submitTastingOrder(
  uid: string,
  order: Omit<TastingOrderRecord, 'userId' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const orderPath = `users/${uid}/orders/${order.id}`;
  const updateId = `upd-${order.id}-prep`;
  const initialStatus: OrderStatus = 'Preparing';
  const summary = order.itemsSummary.slice(0, 500);
  const note = order.pickupNote.slice(0, 240);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid, 'orders', order.id), {
      id: order.id,
      userId: uid,
      itemsSummary: summary,
      totalCups: Math.max(1, Math.min(50, Math.round(order.totalCups))),
      pickupNote: note,
      status: initialStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'orderStatusUpdates', updateId), {
      id: updateId,
      userId: uid,
      orderId: order.id,
      itemsSummary: summary,
      status: initialStatus,
      note: getStatusDefaultNote(initialStatus, note).slice(0, 240),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }
}

export function subscribeOrderStatusUpdates(
  uid: string,
  onData: (updates: OrderStatusUpdateRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/orderStatusUpdates`;
  const q = query(
    collection(db, 'users', uid, 'orderStatusUpdates'),
    where('userId', '==', uid),
  );
  return onSnapshot(
    q,
    (snap) => {
      const updates = snap.docs
        .map((d) => d.data() as OrderStatusUpdateRecord)
        .sort((a, b) => toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt))
        .slice(0, 15);
      onData(updates);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function advanceTastingOrderStatus(
  uid: string,
  order: TastingOrderRecord,
  nextStatus: OrderStatus,
  note?: string,
): Promise<void> {
  const orderPath = `users/${uid}/orders/${order.id}`;
  const updateId = `upd-${order.id}-${Date.now()}`;
  const resolvedNote = (note ?? getStatusDefaultNote(nextStatus, order.pickupNote)).slice(0, 240);

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'orders', order.id), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'orderStatusUpdates', updateId), {
      id: updateId,
      userId: uid,
      orderId: order.id,
      itemsSummary: order.itemsSummary.slice(0, 500),
      status: nextStatus,
      note: resolvedNote,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, orderPath);
  }
}

export function subscribeConciergeMessages(
  uid: string,
  onData: (messages: ConciergeMessageRecord[]) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${uid}/chatMessages`;
  const q = query(collection(db, 'users', uid, 'chatMessages'), where('userId', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const messages = snap.docs
        .map((d) => d.data() as ConciergeMessageRecord)
        .sort((a, b) => toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt));
      onData(messages);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function saveConciergeMessage(
  uid: string,
  msg: Omit<ConciergeMessageRecord, 'userId' | 'createdAt'>,
): Promise<void> {
  const path = `users/${uid}/chatMessages/${msg.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'chatMessages', msg.id), {
      id: msg.id,
      userId: uid,
      role: msg.role,
      text: msg.text.slice(0, 4000),
      mode: msg.mode,
      sourceUrls: msg.sourceUrls.slice(0, 8).map((u) => String(u).slice(0, 500)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

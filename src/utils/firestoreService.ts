import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Customer,
  RecoveryCustomer,
  RecoveryEntry,
  RecoveryModification,
  ThemeMode,
  sanitizeAvatar,
} from '../types';
import { OperationType, db, handleFirestoreError } from '../firebase';

const MAX_ITEMS = 500;
const MAX_HISTORY = 50;

function trimStr(val: string | undefined, maxLen: number): string {
  return (val ?? '').trim().slice(0, maxLen);
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

export interface CloudUserAccount {
  displayName: string;
  email: string;
  theme: ThemeMode;
  avatar: string;
}

export async function ensureCloudUserAccount(
  uid: string,
  displayName: string,
  email: string,
  theme: ThemeMode
): Promise<CloudUserAccount> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName
            : trimStr(displayName || 'Field Officer', 80),
        email: typeof data.email === 'string' ? data.email : trimStr(email, 200),
        theme: data.theme === 'light' || data.theme === 'dark' ? data.theme : theme,
        avatar: sanitizeAvatar(data.avatar),
      };
    }

    const safeName = trimStr(displayName || 'Field Officer', 80) || 'Field Officer';
    const safeEmail = trimStr(email, 200);
    await setDoc(ref, {
      ownerId: uid,
      displayName: safeName,
      email: safeEmail,
      theme,
      avatar: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { displayName: safeName, email: safeEmail, theme, avatar: '' };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudUserAccount(
  uid: string,
  patch: { displayName?: string; theme?: ThemeMode; avatar?: string }
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) {
    const clean = trimStr(patch.displayName, 80);
    if (!clean) return;
    payload.displayName = clean;
  }
  if (patch.theme === 'dark' || patch.theme === 'light') {
    payload.theme = patch.theme;
  }
  if (patch.avatar !== undefined) {
    payload.avatar = sanitizeAvatar(patch.avatar);
  }
  try {
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

function buildCustomerPayload(uid: string, c: Customer, isCreate: boolean) {
  const base: Record<string, unknown> = {
    name: trimStr(c.name, 100) || 'Customer',
    mobile: trimStr(c.mobile, 20),
    village: trimStr(c.village, 120),
    customerType: c.customerType,
    propertyType: c.propertyType,
    requiredLoanAmount: Math.max(0, Math.round(Number(c.requiredLoanAmount) || 0)),
    leadSource: c.leadSource,
    status: c.status,
    nextFollowUpDate: trimStr(c.nextFollowUpDate, 10),
    notes: trimStr(c.notes, 1000),
    updatedAt: serverTimestamp(),
  };
  if (c.customerCode !== undefined) {
    base.customerCode = trimStr(c.customerCode, 40);
  }
  if (c.address !== undefined) {
    base.address = trimStr(c.address, 240);
  }
  if (isCreate) {
    base.id = c.id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }
  return base;
}

function buildRecoveryCustomerPayload(
  uid: string,
  rc: RecoveryCustomer,
  isCreate: boolean
) {
  const base: Record<string, unknown> = {
    name: trimStr(rc.name, 100) || 'Recovery Customer',
    mobile: trimStr(rc.mobile, 20),
    village: trimStr(rc.village, 120),
    monthlyEmi: Math.max(0, Math.round(Number(rc.monthlyEmi ?? rc.expectedAmount) || 0)),
    totalEmis: Math.min(600, Math.max(1, Math.round(Number(rc.totalEmis) || 1))),
    expectedAmount: Math.max(0, Math.round(Number(rc.expectedAmount) || 0)),
    dueDate: trimStr(rc.dueDate, 10),
    notes: trimStr(rc.notes, 1000),
    updatedAt: serverTimestamp(),
  };
  if (rc.customerCode !== undefined) {
    base.customerCode = trimStr(rc.customerCode, 40);
  }
  if (rc.address !== undefined) {
    base.address = trimStr(rc.address, 240);
  }
  if (rc.lastModifiedAt !== undefined) {
    base.lastModifiedAt = trimStr(rc.lastModifiedAt, 40);
  }
  if (rc.lastModifiedSummary !== undefined) {
    base.lastModifiedSummary = trimStr(rc.lastModifiedSummary, 200);
  }
  if (isCreate) {
    base.id = rc.id;
    base.ownerId = uid;
    base.createdAt = serverTimestamp();
  }
  return base;
}

function buildRecoveryEntryPayload(
  uid: string,
  r: RecoveryEntry,
  isCreate: boolean
) {
  const base: Record<string, unknown> = {
    customerNameSnapshot: trimStr(r.customerNameSnapshot, 100) || 'Unknown Customer',
    mobileSnapshot: trimStr(r.mobileSnapshot, 20),
    villageSnapshot: trimStr(r.villageSnapshot, 240),
    amount: Math.max(1, Math.round(Number(r.amount) || 1)),
    collectionDate: trimStr(r.collectionDate, 10),
    paymentMode: r.paymentMode,
    receiptRef: trimStr(r.receiptRef, 80),
    notes: trimStr(r.notes, 500),
    updatedAt: serverTimestamp(),
  };
  if (r.originalCollectionDate !== undefined) {
    base.originalCollectionDate = trimStr(r.originalCollectionDate, 10);
  }
  if (isCreate) {
    base.id = r.id;
    base.ownerId = uid;
    base.customerId = r.customerId;
    base.reversed = Boolean(r.reversed);
    if (r.reversedAt !== undefined) {
      base.reversedAt = trimStr(r.reversedAt, 40);
    }
    base.createdAt = serverTimestamp();
  }
  return base;
}

export async function loadAllUserCloudData(uid: string): Promise<{
  customers: Customer[];
  recoveryCustomers: RecoveryCustomer[];
  recoveries: RecoveryEntry[];
}> {
  const customersPath = `users/${uid}/customers`;
  const recCustPath = `users/${uid}/recoveryCustomers`;
  const recPath = `users/${uid}/recoveries`;

  let customers: Customer[] = [];
  let recoveryCustomers: RecoveryCustomer[] = [];
  let recoveries: RecoveryEntry[] = [];

  try {
    const q = query(
      collection(db, customersPath),
      where('ownerId', '==', uid),
      limit(MAX_ITEMS)
    );
    const snap = await getDocs(q);
    customers = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerCode: typeof data.customerCode === 'string' && data.customerCode ? data.customerCode : undefined,
        name: String(data.name ?? ''),
        mobile: String(data.mobile ?? ''),
        address: typeof data.address === 'string' ? data.address : String(data.village ?? ''),
        village: String(data.village ?? ''),
        customerType: data.customerType,
        propertyType: data.propertyType,
        requiredLoanAmount: Number(data.requiredLoanAmount ?? 0),
        leadSource: data.leadSource,
        status: data.status,
        nextFollowUpDate: String(data.nextFollowUpDate ?? ''),
        notes: String(data.notes ?? ''),
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      } as Customer;
    });
    customers.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, customersPath);
  }

  try {
    const q = query(
      collection(db, recCustPath),
      where('ownerId', '==', uid),
      limit(MAX_ITEMS)
    );
    const snap = await getDocs(q);
    recoveryCustomers = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerCode: typeof data.customerCode === 'string' && data.customerCode ? data.customerCode : undefined,
        name: String(data.name ?? ''),
        mobile: String(data.mobile ?? ''),
        village: String(data.village ?? ''),
        address: typeof data.address === 'string' ? data.address : String(data.village ?? ''),
        monthlyEmi: Number(data.monthlyEmi ?? data.expectedAmount ?? 0),
        totalEmis: Number(data.totalEmis ?? 1),
        expectedAmount: Number(data.expectedAmount ?? 0),
        dueDate: String(data.dueDate ?? ''),
        notes: String(data.notes ?? ''),
        lastModifiedAt:
          typeof data.lastModifiedAt === 'string' && data.lastModifiedAt
            ? data.lastModifiedAt
            : undefined,
        lastModifiedSummary:
          typeof data.lastModifiedSummary === 'string' && data.lastModifiedSummary
            ? data.lastModifiedSummary
            : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      } as RecoveryCustomer;
    });
    recoveryCustomers.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, recCustPath);
  }

  try {
    const q = query(
      collection(db, recPath),
      where('ownerId', '==', uid),
      limit(MAX_ITEMS)
    );
    const snap = await getDocs(q);
    recoveries = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        customerId: String(data.customerId ?? ''),
        customerNameSnapshot: String(data.customerNameSnapshot ?? 'Unknown Customer'),
        mobileSnapshot: String(data.mobileSnapshot ?? ''),
        villageSnapshot: String(data.villageSnapshot ?? ''),
        amount: Number(data.amount ?? 0),
        collectionDate: String(data.collectionDate ?? ''),
        originalCollectionDate:
          typeof data.originalCollectionDate === 'string' && data.originalCollectionDate
            ? data.originalCollectionDate
            : undefined,
        paymentMode: data.paymentMode,
        receiptRef: String(data.receiptRef ?? ''),
        notes: String(data.notes ?? ''),
        reversed: Boolean(data.reversed),
        reversedAt:
          typeof data.reversedAt === 'string' && data.reversedAt
            ? data.reversedAt
            : undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      } as RecoveryEntry;
    });
    recoveries.sort((a, b) => {
      const byDate = b.collectionDate.localeCompare(a.collectionDate);
      return byDate !== 0 ? byDate : b.createdAt.localeCompare(a.createdAt);
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, recPath);
  }

  return { customers, recoveryCustomers, recoveries };
}

export async function saveCloudCustomer(
  uid: string,
  customer: Customer,
  isCreate: boolean
): Promise<void> {
  const path = `users/${uid}/customers/${customer.id}`;
  const ref = doc(db, 'users', uid, 'customers', customer.id);
  try {
    if (isCreate) {
      await setDoc(ref, buildCustomerPayload(uid, customer, true));
    } else {
      await updateDoc(ref, buildCustomerPayload(uid, customer, false));
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function patchCloudCustomerFollowUp(
  uid: string,
  customerId: string,
  patch: { nextFollowUpDate?: string; status?: Customer['status'] }
): Promise<void> {
  const path = `users/${uid}/customers/${customerId}`;
  const ref = doc(db, 'users', uid, 'customers', customerId);
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.nextFollowUpDate !== undefined) {
    payload.nextFollowUpDate = trimStr(patch.nextFollowUpDate, 10);
  }
  if (patch.status !== undefined) {
    payload.status = patch.status;
  }
  try {
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudCustomer(
  uid: string,
  customerId: string
): Promise<void> {
  const path = `users/${uid}/customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customers', customerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudRecoveryCustomer(
  uid: string,
  rc: RecoveryCustomer,
  isCreate: boolean
): Promise<void> {
  const path = `users/${uid}/recoveryCustomers/${rc.id}`;
  const ref = doc(db, 'users', uid, 'recoveryCustomers', rc.id);
  try {
    if (isCreate) {
      await setDoc(ref, buildRecoveryCustomerPayload(uid, rc, true));
    } else {
      await updateDoc(ref, buildRecoveryCustomerPayload(uid, rc, false));
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function patchCloudRecoveryCustomerModified(
  uid: string,
  recoveryCustomerId: string,
  lastModifiedAt: string,
  lastModifiedSummary: string
): Promise<void> {
  const path = `users/${uid}/recoveryCustomers/${recoveryCustomerId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recoveryCustomers', recoveryCustomerId), {
      lastModifiedAt: trimStr(lastModifiedAt, 40),
      lastModifiedSummary: trimStr(lastModifiedSummary, 200),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecoveryCustomer(
  uid: string,
  recoveryCustomerId: string
): Promise<void> {
  const path = `users/${uid}/recoveryCustomers/${recoveryCustomerId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'recoveryCustomers', recoveryCustomerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Atomically deletes a single recovery customer and only that customer's linked
 * recovery entries inside the current user's isolated namespace.
 */
export async function deleteCloudRecoveryCustomerWithEntries(
  uid: string,
  recoveryCustomerId: string,
  entryIds: string[],
  deleteAccountDoc: boolean
): Promise<void> {
  const path = `users/${uid}/recoveryCustomers/${recoveryCustomerId}`;
  try {
    const refs: ReturnType<typeof doc>[] = [];
    if (deleteAccountDoc) {
      refs.push(doc(db, 'users', uid, 'recoveryCustomers', recoveryCustomerId));
    }
    for (const id of entryIds) {
      refs.push(doc(db, 'users', uid, 'recoveries', id));
    }
    for (let i = 0; i < refs.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveCloudRecoveryEntry(
  uid: string,
  entry: RecoveryEntry,
  isCreate: boolean
): Promise<void> {
  const path = `users/${uid}/recoveries/${entry.id}`;
  const ref = doc(db, 'users', uid, 'recoveries', entry.id);
  try {
    if (isCreate) {
      await setDoc(ref, buildRecoveryEntryPayload(uid, entry, true));
    } else {
      await updateDoc(ref, buildRecoveryEntryPayload(uid, entry, false));
    }
  } catch (err) {
    handleFirestoreError(
      err,
      isCreate ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function reverseCloudRecoveryEntry(
  uid: string,
  entryId: string,
  reversedAt: string,
  originalCollectionDate: string
): Promise<void> {
  const path = `users/${uid}/recoveries/${entryId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'recoveries', entryId), {
      reversed: true,
      reversedAt: trimStr(reversedAt, 40),
      originalCollectionDate: trimStr(originalCollectionDate, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecoveryEntry(
  uid: string,
  entryId: string
): Promise<void> {
  const path = `users/${uid}/recoveries/${entryId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'recoveries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function addCloudRecoveryHistoryItem(
  uid: string,
  recoveryCustomerId: string,
  item: RecoveryModification
): Promise<void> {
  const path = `users/${uid}/recoveryCustomers/${recoveryCustomerId}/history/${item.id}`;
  const payload: Record<string, unknown> = {
    id: item.id,
    ownerId: uid,
    recoveryCustomerId,
    timestamp: trimStr(item.timestamp, 40),
    action: item.action,
    summary: trimStr(item.summary, 300) || 'Updated',
    createdAt: serverTimestamp(),
  };
  if (item.fromStatus !== undefined) payload.fromStatus = trimStr(item.fromStatus, 30);
  if (item.toStatus !== undefined) payload.toStatus = trimStr(item.toStatus, 30);
  if (typeof item.amount === 'number' && Number.isFinite(item.amount) && item.amount >= 0) {
    payload.amount = Math.round(item.amount);
  }
  if (item.originalCollectionDate !== undefined) {
    payload.originalCollectionDate = trimStr(item.originalCollectionDate, 10);
  }
  try {
    await setDoc(
      doc(db, 'users', uid, 'recoveryCustomers', recoveryCustomerId, 'history', item.id),
      payload
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadCloudRecoveryHistory(
  uid: string,
  recoveryCustomerId: string
): Promise<RecoveryModification[]> {
  const path = `users/${uid}/recoveryCustomers/${recoveryCustomerId}/history`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(MAX_HISTORY)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        timestamp: String(data.timestamp ?? ''),
        action: data.action,
        summary: String(data.summary ?? ''),
        fromStatus: typeof data.fromStatus === 'string' ? data.fromStatus : undefined,
        toStatus: typeof data.toStatus === 'string' ? data.toStatus : undefined,
        amount: typeof data.amount === 'number' ? data.amount : undefined,
        originalCollectionDate:
          typeof data.originalCollectionDate === 'string'
            ? data.originalCollectionDate
            : undefined,
      } as RecoveryModification;
    });
    items.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Uploads local records into the authenticated user's isolated Firestore namespace.
 * Uses chunked writeBatches (max 400 writes per batch) so backups/imports work reliably.
 */
export async function importRecordsToCloud(
  uid: string,
  customers: Customer[],
  recoveryCustomers: RecoveryCustomer[],
  recoveries: RecoveryEntry[]
): Promise<void> {
  const path = `users/${uid}`;
  try {
    const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];
    for (const c of customers.slice(0, MAX_ITEMS)) {
      ops.push({
        ref: doc(db, 'users', uid, 'customers', c.id),
        data: buildCustomerPayload(uid, c, true),
      });
    }
    for (const rc of recoveryCustomers.slice(0, MAX_ITEMS)) {
      ops.push({
        ref: doc(db, 'users', uid, 'recoveryCustomers', rc.id),
        data: buildRecoveryCustomerPayload(uid, rc, true),
      });
    }
    for (const r of recoveries.slice(0, MAX_ITEMS)) {
      ops.push({
        ref: doc(db, 'users', uid, 'recoveries', r.id),
        data: buildRecoveryEntryPayload(uid, r, true),
      });
    }

    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + 400)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }

    // Write local modification history items into subcollections
    const historyOps: Array<{
      ref: ReturnType<typeof doc>;
      data: Record<string, unknown>;
    }> = [];
    for (const rc of recoveryCustomers.slice(0, MAX_ITEMS)) {
      if (!rc.modificationHistory?.length) continue;
      for (const h of rc.modificationHistory.slice(0, MAX_HISTORY)) {
        const hPayload: Record<string, unknown> = {
          id: h.id,
          ownerId: uid,
          recoveryCustomerId: rc.id,
          timestamp: trimStr(h.timestamp, 40),
          action: h.action,
          summary: trimStr(h.summary, 300) || 'Updated',
          createdAt: serverTimestamp(),
        };
        if (h.fromStatus !== undefined) hPayload.fromStatus = trimStr(h.fromStatus, 30);
        if (h.toStatus !== undefined) hPayload.toStatus = trimStr(h.toStatus, 30);
        if (typeof h.amount === 'number' && Number.isFinite(h.amount) && h.amount >= 0) {
          hPayload.amount = Math.round(h.amount);
        }
        if (h.originalCollectionDate !== undefined) {
          hPayload.originalCollectionDate = trimStr(h.originalCollectionDate, 10);
        }
        historyOps.push({
          ref: doc(db, 'users', uid, 'recoveryCustomers', rc.id, 'history', h.id),
          data: hPayload,
        });
      }
    }

    for (let i = 0; i < historyOps.length; i += 400) {
      const batch = writeBatch(db);
      for (const op of historyOps.slice(i, i + 400)) {
        batch.set(op.ref, op.data);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

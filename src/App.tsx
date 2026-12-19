import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CalendarClock,
  Home,
  IndianRupee,
  Moon,
  Plus,
  Settings,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import {
  Customer,
  CustomerStatus,
  RecoveryCustomer,
  RecoveryCustomerSummary,
  RecoveryEntry,
  RecoveryModification,
  TabId,
  ThemeMode,
  UserProfile,
  getAvatarMeta,
  sanitizeAvatar,
} from './types';
import { auth } from './firebase';
import {
  addCloudRecoveryHistoryItem,
  deleteCloudCustomer,
  deleteCloudRecoveryCustomerWithEntries,
  deleteCloudRecoveryEntry,
  ensureCloudUserAccount,
  importRecordsToCloud,
  loadAllUserCloudData,
  loadCloudRecoveryHistory,
  patchCloudCustomerFollowUp,
  patchCloudRecoveryCustomerModified,
  reverseCloudRecoveryEntry,
  saveCloudCustomer,
  saveCloudRecoveryCustomer,
  saveCloudRecoveryEntry,
  updateCloudUserAccount,
} from './utils/firestoreService';
import {
  DriveBackupMeta,
  buildBackupPayload,
  exportFullBackupJSON,
  loadCustomers,
  loadDriveBackupMeta,
  loadRecoveries,
  loadRecoveryCustomers,
  loadTheme,
  loadUserProfile,
  parseBackupJSON,
  saveCustomers,
  saveDriveBackupMeta,
  saveRecoveries,
  saveRecoveryCustomers,
  saveTheme,
  saveUserProfile,
} from './utils/storage';
import {
  formatINR,
  formatPersonName,
  formatTitleCase,
  generateId,
  getCurrentMonthPrefix,
  getTodayISO,
} from './utils/format';
import { downloadRecoveryFinalExcelReport } from './utils/recoveryExcel';
import {
  downloadIndividualCustomerReport,
  downloadRecoveryCustomerIndividualReport,
} from './utils/customerExcel';
import {
  DriveAuthError,
  DriveBackupFile,
  connectGoogleDrive,
  disconnectGoogleDrive,
  downloadDriveBackup,
  initGoogleAuthListener,
  listDriveBackups,
  signInWithGoogleAccount,
  uploadBackupToDrive,
} from './utils/googleDrive';
import { AvatarImage } from './components/AvatarImage';
import { HomeView } from './components/HomeView';
import { CustomersView } from './components/CustomersView';
import { RecoveryView } from './components/RecoveryView';
import { FollowUpsView } from './components/FollowUpsView';
import {
  CustomerFormModal,
  CustomerFormValues,
} from './components/CustomerFormModal';
import {
  RecoveryCustomerFormModal,
  RecoveryCustomerFormValues,
} from './components/RecoveryCustomerFormModal';
import {
  RecoveryFormModal,
  RecoveryFormValues,
} from './components/RecoveryFormModal';
import {
  MarkCollectedModal,
  MarkCollectedValues,
} from './components/MarkCollectedModal';
import { RemoveRecoveryCustomerModal } from './components/RemoveRecoveryCustomerModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ProfileSetupModal } from './components/ProfileSetupModal';
import { SettingsModal } from './components/SettingsModal';

const NAV_ITEMS: { id: TabId; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'customers', label: 'Customers', Icon: Users },
  { id: 'recovery', label: 'Recovery', Icon: IndianRupee },
  { id: 'followups', label: 'Follow-ups', Icon: CalendarClock },
];

type PendingConfirm =
  | { kind: 'deleteCustomer'; customer: Customer }
  | { kind: 'deleteRecovery'; entry: RecoveryEntry }
  | { kind: 'revertToPending'; summary: RecoveryCustomerSummary }
  | {
      kind: 'restoreBackup';
      sourceLabel: string;
      customers: Customer[];
      recoveryCustomers: RecoveryCustomer[];
      recoveries: RecoveryEntry[];
      userProfile: UserProfile | null;
      theme: ThemeMode | null;
    };

function shortenCustomerId(id: string): string {
  if (id.length <= 14) return id;
  const parts = id.split('-');
  if (parts.length >= 2) {
    return `${parts[0]}-${parts[parts.length - 1]}`;
  }
  return id.slice(0, 12);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('home');

  // Personal profile (no login / password / OTP)
  const [profile, setProfile] = useState<UserProfile | null>(() =>
    loadUserProfile()
  );

  // Instant Dark & Light theme persisted in localStorage
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());

  // Safely preserve all existing localStorage data without resetting or overwriting
  const [customers, setCustomers] = useState<Customer[]>(() => loadCustomers());
  const [recoveries, setRecoveries] = useState<RecoveryEntry[]>(() =>
    loadRecoveries()
  );
  // Strictly independent recovery customer database (never auto-imports main Customers)
  const [recoveryCustomers, setRecoveryCustomers] = useState<
    RecoveryCustomer[]
  >(() => loadRecoveryCustomers(loadRecoveries()));

  // Modals
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [recCustomerModalOpen, setRecCustomerModalOpen] = useState(false);
  const [editingRecCustomer, setEditingRecCustomer] =
    useState<RecoveryCustomer | null>(null);

  const [recoveryModalOpen, setRecoveryModalOpen] = useState(false);
  const [editingRecovery, setEditingRecovery] = useState<RecoveryEntry | null>(
    null
  );
  const [preselectedRecCustomerId, setPreselectedRecCustomerId] = useState<
    string | undefined
  >(undefined);

  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(
    null
  );
  const [markCollectedTarget, setMarkCollectedTarget] =
    useState<RecoveryCustomerSummary | null>(null);
  const [removeRecoveryTarget, setRemoveRecoveryTarget] =
    useState<RecoveryCustomerSummary | null>(null);

  // Per-user Google Cloud Auth & Firestore isolation state
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudLoadedUid, setCloudLoadedUid] = useState<string | null>(null);
  const [cloudHistoryByCustomer, setCloudHistoryByCustomer] = useState<
    Record<string, RecoveryModification[]>
  >({});
  const [historyLoadingIds, setHistoryLoadingIds] = useState<
    Record<string, boolean>
  >({});

  // Google Drive Backup state (token stays strictly in memory inside googleDrive.ts)
  const [driveUserEmail, setDriveUserEmail] = useState<string | null>(null);
  const [driveConnected, setDriveConnected] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState<string | null>(null);
  const [driveFiles, setDriveFiles] = useState<DriveBackupFile[] | null>(null);
  const [lastDriveBackup, setLastDriveBackup] = useState<DriveBackupMeta | null>(
    () => loadDriveBackupMeta()
  );

  // Toast & profile save coordination
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestProfileNameRef = useRef<string>(profile?.name ?? '');
  const pendingProfileSaveRef = useRef<Promise<void> | null>(null);

  useEffect(() => {
    latestProfileNameRef.current = profile?.name ?? '';
  }, [profile?.name]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    new Audio('/fieldmate-notification.wav').play().catch(() => {});
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const reloadLocalSnapshot = useCallback(() => {
    const localRec = loadRecoveries();
    setCustomers(loadCustomers());
    setRecoveries(localRec);
    setRecoveryCustomers(loadRecoveryCustomers(localRec));
    const localProfile = loadUserProfile();
    latestProfileNameRef.current = localProfile?.name ?? '';
    setProfile(localProfile);
    setCloudHistoryByCustomer({});
    setHistoryLoadingIds({});
  }, []);

  // Listen to Firebase Auth for per-user Firestore separation
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setCloudUser(user);
      setCloudReady(true);

      if (!user) {
        setCloudLoadedUid(null);
        reloadLocalSnapshot();
        return;
      }

      if (!user.emailVerified) {
        setCloudError('Please use a verified Google account to sync data.');
        setCloudLoadedUid(null);
        return;
      }

      setCloudBusy(true);
      setCloudError(null);
      try {
        const localProfile = loadUserProfile();
        const account = await ensureCloudUserAccount(
          user.uid,
          user.displayName?.trim() || localProfile?.name?.trim() || 'Field Officer',
          user.email || '',
          loadTheme()
        );
        const data = await loadAllUserCloudData(user.uid);
        if (!active) return;
        setCustomers(data.customers);
        setRecoveryCustomers(data.recoveryCustomers);
        setRecoveries(data.recoveries);
        latestProfileNameRef.current = account.displayName;
        setProfile({
          name: account.displayName,
          ...(account.avatar ? { avatar: account.avatar } : {}),
          updatedAt: new Date().toISOString(),
        });
        setTheme(account.theme);
        setCloudHistoryByCustomer({});
        setCloudLoadedUid(user.uid);
      } catch (err) {
        if (!active) return;
        setCloudError(
          err instanceof Error
            ? err.message
            : 'Could not load your cloud account data.'
        );
      } finally {
        if (active) setCloudBusy(false);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, [reloadLocalSnapshot]);

  // Listen to Firebase Google Drive OAuth token state
  useEffect(() => {
    return initGoogleAuthListener((user, hasToken) => {
      if (user && hasToken) {
        setDriveUserEmail(user.email || user.displayName || 'Google Account');
        setDriveConnected(true);
      } else {
        setDriveUserEmail(null);
        setDriveConnected(false);
        setDriveFiles(null);
      }
    });
  }, []);

  // Sync theme class on <html>, meta theme-color, and localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);

    let metaTheme = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]'
    );
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.name = 'theme-color';
      document.head.appendChild(metaTheme);
    }
    metaTheme.content = theme === 'dark' ? '#000000' : '#FFFFFF';
  }, [theme]);

  const isCloudMode = Boolean(cloudUser && cloudUser.emailVerified && cloudLoadedUid === cloudUser.uid);

  // Persist to localStorage ONLY when in local (signed-out) mode so two Google accounts never mix
  useEffect(() => {
    if (!cloudReady || cloudUser) return;
    if (!saveCustomers(customers)) {
      showToast('Could not save customers to browser storage.');
    }
  }, [customers, cloudReady, cloudUser, showToast]);

  useEffect(() => {
    if (!cloudReady || cloudUser) return;
    if (!saveRecoveryCustomers(recoveryCustomers)) {
      showToast('Could not save recovery customers to browser storage.');
    }
  }, [recoveryCustomers, cloudReady, cloudUser, showToast]);

  useEffect(() => {
    if (!cloudReady || cloudUser) return;
    if (!saveRecoveries(recoveries)) {
      showToast('Could not save recovery history to browser storage.');
    }
  }, [recoveries, cloudReady, cloudUser, showToast]);

  const localRecordCount = useMemo(() => {
    if (typeof window === 'undefined') return 0;
    const lc = loadCustomers().length;
    const lr = loadRecoveries();
    const lrc = loadRecoveryCustomers(lr).length;
    return lc + lrc + lr.length;
  }, [cloudLoadedUid, cloudUser]);

  const canMigrateLocalToCloud =
    isCloudMode &&
    customers.length === 0 &&
    recoveryCustomers.length === 0 &&
    recoveries.length === 0 &&
    localRecordCount > 0;

  // Profile handlers
  const handleSaveProfile = (name: string, explicitAvatar?: string) => {
    const clean = formatPersonName(name);
    if (!clean) return;
    const resolvedAvatar =
      explicitAvatar === undefined
        ? sanitizeAvatar(profile?.avatar)
        : sanitizeAvatar(explicitAvatar);
    if (isCloudMode && cloudUser) {
      latestProfileNameRef.current = clean;
      setProfile({
        name: clean,
        ...(resolvedAvatar ? { avatar: resolvedAvatar } : {}),
        updatedAt: new Date().toISOString(),
      });
      const patch: { displayName: string; avatar?: string } = {
        displayName: clean,
      };
      if (explicitAvatar !== undefined) {
        patch.avatar = resolvedAvatar;
      }
      const savePromise = updateCloudUserAccount(cloudUser.uid, patch)
        .catch(() => {
          showToast('Could not update profile in cloud.');
        })
        .finally(() => {
          if (pendingProfileSaveRef.current === savePromise) {
            pendingProfileSaveRef.current = null;
          }
        });
      pendingProfileSaveRef.current = savePromise;
      showToast('Profile saved.');
      return;
    }
    const saved = saveUserProfile(clean, explicitAvatar);
    if (saved) {
      latestProfileNameRef.current = saved.name;
      setProfile(saved);
      showToast('Profile saved.');
    } else {
      showToast('Could not save profile to browser storage.');
    }
  };

  const handleSaveAvatar = (avatar: string) => {
    const cleanAvatar = sanitizeAvatar(avatar);
    const currentName = profile?.name?.trim() || 'Field Officer';
    if (isCloudMode && cloudUser) {
      setProfile({
        name: currentName,
        ...(cleanAvatar ? { avatar: cleanAvatar } : {}),
        updatedAt: new Date().toISOString(),
      });
      void updateCloudUserAccount(cloudUser.uid, { avatar: cleanAvatar }).catch(
        () => {
          showToast('Could not update avatar in cloud.');
        }
      );
      showToast(cleanAvatar ? 'Avatar updated.' : 'Avatar removed.');
      return;
    }
    const saved = saveUserProfile(currentName, cleanAvatar);
    if (saved) {
      setProfile(saved);
      showToast(cleanAvatar ? 'Avatar updated.' : 'Avatar removed.');
    } else {
      showToast('Could not save avatar to browser storage.');
    }
  };

  // Theme handlers
  const handleSetTheme = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    if (isCloudMode && cloudUser) {
      void updateCloudUserAccount(cloudUser.uid, { theme: nextTheme }).catch(() => {
        // non-fatal UI preference sync error
      });
    }
  };

  const toggleTheme = () => {
    handleSetTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Cycle-aware EMI Recovery Summaries (never marks future instalments as collected)
  const recoverySummaries = useMemo<RecoveryCustomerSummary[]>(() => {
    const currentMonthPrefix = getCurrentMonthPrefix();
    const entriesByCustomer = new Map<string, RecoveryEntry[]>();

    for (const r of recoveries) {
      const list = entriesByCustomer.get(r.customerId) ?? [];
      list.push(r);
      entriesByCustomer.set(r.customerId, list);
    }

    for (const list of entriesByCustomer.values()) {
      list.sort((a, b) => {
        const byDate = b.collectionDate.localeCompare(a.collectionDate);
        if (byDate !== 0) return byDate;
        return b.createdAt.localeCompare(a.createdAt);
      });
    }

    const result: RecoveryCustomerSummary[] = [];
    const seenIds = new Set<string>();

    for (const rc of recoveryCustomers) {
      seenIds.add(rc.id);
      const allEntries = entriesByCustomer.get(rc.id) ?? [];
      const entries = allEntries.filter((e) => !e.reversed);
      const reversedEntries = allEntries.filter((e) => e.reversed);
      const monthlyEmi =
        rc.monthlyEmi && rc.monthlyEmi > 0 ? rc.monthlyEmi : rc.expectedAmount;
      const totalEmis = rc.totalEmis && rc.totalEmis >= 1 ? rc.totalEmis : 1;
      const totalCollected = entries.reduce((sum, e) => sum + e.amount, 0);
      const totalRemaining = Math.max(0, rc.expectedAmount - totalCollected);
      const paidEmis =
        monthlyEmi > 0
          ? Math.min(totalEmis, Math.floor(totalCollected / monthlyEmi))
          : entries.length;
      const remainingEmis = Math.max(0, totalEmis - paidEmis);

      const cycleCollected = entries
        .filter((e) => e.collectionDate.startsWith(currentMonthPrefix))
        .reduce((sum, e) => sum + e.amount, 0);

      let status: RecoveryCustomerSummary['status'];
      let cycleRemaining: number;

      if (monthlyEmi > 0 && paidEmis >= totalEmis) {
        status = 'Collected';
        cycleRemaining = 0;
      } else if (monthlyEmi > 0 && cycleCollected >= monthlyEmi) {
        status = 'Collected';
        cycleRemaining = 0;
      } else if (cycleCollected > 0) {
        status = 'Pending';
        cycleRemaining = Math.max(0, monthlyEmi - cycleCollected);
      } else {
        status = 'Not Collected';
        cycleRemaining = monthlyEmi;
      }

      const latest = entries[0];

      result.push({
        customer: rc,
        displayId: rc.customerCode || shortenCustomerId(rc.id),
        displayAddress: rc.address || rc.village,
        monthlyEmi,
        totalEmis,
        paidEmis,
        remainingEmis,
        totalCollected,
        totalRemaining,
        cycleCollected,
        cycleRemaining,
        status,
        lastCollectionDate: latest ? latest.collectionDate : '',
        lastPaymentMode: latest ? latest.paymentMode : '',
        entries,
        reversedEntries,
      });
    }

    // Preserve any historical payment entries whose recovery customer was deleted
    for (const [cid, allEntries] of entriesByCustomer.entries()) {
      if (seenIds.has(cid) || allEntries.length === 0) continue;
      const entries = allEntries.filter((e) => !e.reversed);
      const reversedEntries = allEntries.filter((e) => e.reversed);
      if (entries.length === 0 && reversedEntries.length === 0) continue;
      const latest = entries[0] ?? reversedEntries[0];
      const totalCollected = entries.reduce((sum, e) => sum + e.amount, 0);
      const cycleCollected = entries
        .filter((e) => e.collectionDate.startsWith(currentMonthPrefix))
        .reduce((sum, e) => sum + e.amount, 0);
      const synthetic: RecoveryCustomer = {
        id: cid,
        name: latest.customerNameSnapshot,
        mobile: latest.mobileSnapshot,
        village: latest.villageSnapshot,
        address: latest.villageSnapshot,
        monthlyEmi: latest.amount,
        totalEmis: Math.max(1, entries.length),
        expectedAmount: totalCollected,
        dueDate: '',
        notes: 'Archived recovery history',
        createdAt: latest.createdAt,
        updatedAt: latest.updatedAt,
      };
      result.push({
        customer: synthetic,
        displayId: shortenCustomerId(cid),
        displayAddress: latest.villageSnapshot,
        monthlyEmi: latest.amount,
        totalEmis: Math.max(1, entries.length),
        paidEmis: entries.length,
        remainingEmis: 0,
        totalCollected,
        totalRemaining: 0,
        cycleCollected,
        cycleRemaining: 0,
        status: entries.length > 0 ? 'Collected' : 'Not Collected',
        lastCollectionDate: entries[0]?.collectionDate ?? '',
        lastPaymentMode: entries[0]?.paymentMode ?? '',
        entries,
        reversedEntries,
        isLegacyOrDeleted: true,
      });
    }

    return result;
  }, [recoveryCustomers, recoveries]);

  // Customer CRUD
  const openAddCustomer = () => {
    setEditingCustomer(null);
    setCustomerModalOpen(true);
  };

  const openEditCustomer = (customer: Customer) => {
    setEditingCustomer(customer);
    setCustomerModalOpen(true);
  };

  // Append a modification history record (updates local timeline + Firestore subcollection)
  const recordModification = useCallback(
    (
      recoveryCustomerId: string,
      action: RecoveryModification['action'],
      summary: string,
      extras?: {
        fromStatus?: string;
        toStatus?: string;
        amount?: number;
        originalCollectionDate?: string;
      }
    ) => {
      const now = new Date().toISOString();
      const item: RecoveryModification = {
        id: generateId('HIS'),
        timestamp: now,
        action,
        summary,
        ...extras,
      };

      setRecoveryCustomers((prev) =>
        prev.map((rc) => {
          if (rc.id !== recoveryCustomerId) return rc;
          const prevHist = rc.modificationHistory ?? [];
          return {
            ...rc,
            lastModifiedAt: now,
            lastModifiedSummary: summary.slice(0, 200),
            modificationHistory: [item, ...prevHist].slice(0, 50),
            updatedAt: now,
          };
        })
      );

      if (isCloudMode && cloudUser) {
        setCloudHistoryByCustomer((prev) => ({
          ...prev,
          [recoveryCustomerId]: [item, ...(prev[recoveryCustomerId] ?? [])],
        }));
        void patchCloudRecoveryCustomerModified(
          cloudUser.uid,
          recoveryCustomerId,
          now,
          summary
        ).catch(() => {});
        void addCloudRecoveryHistoryItem(
          cloudUser.uid,
          recoveryCustomerId,
          item
        ).catch(() => {});
      }
      return now;
    },
    [cloudUser, isCloudMode]
  );

  const handleExpandHistory = useCallback(
    (customerId: string) => {
      if (!isCloudMode || !cloudUser) return;
      if (cloudHistoryByCustomer[customerId]) return;
      setHistoryLoadingIds((prev) => ({ ...prev, [customerId]: true }));
      void loadCloudRecoveryHistory(cloudUser.uid, customerId)
        .then((items) => {
          setCloudHistoryByCustomer((prev) => ({
            ...prev,
            [customerId]: items,
          }));
        })
        .catch(() => {})
        .finally(() => {
          setHistoryLoadingIds((prev) => ({ ...prev, [customerId]: false }));
        });
    },
    [cloudHistoryByCustomer, cloudUser, isCloudMode]
  );

  const handleSaveCustomer = (
    values: CustomerFormValues,
    existingId?: string
  ) => {
    const normalizedValues: CustomerFormValues = {
      ...values,
      name: formatTitleCase(values.name),
      village: formatTitleCase(values.village),
      address: formatTitleCase(values.address) || formatTitleCase(values.village),
      notes: formatTitleCase(values.notes, { preserveNewlines: true }),
    };
    const now = new Date().toISOString();
    if (existingId) {
      const existing = customers.find((c) => c.id === existingId);
      if (existing) {
        const updated: Customer = {
          ...existing,
          ...normalizedValues,
          updatedAt: now,
        };
        setCustomers((prev) =>
          prev.map((c) => (c.id === existingId ? updated : c))
        );
        if (isCloudMode && cloudUser) {
          void saveCloudCustomer(cloudUser.uid, updated, false).catch(() => {
            showToast('Cloud update failed. Please try again.');
          });
        }
      }
      showToast('Customer updated.');
    } else {
      const newCustomer: Customer = {
        id: generateId('CUST'),
        ...normalizedValues,
        createdAt: now,
        updatedAt: now,
      };
      setCustomers((prev) => [newCustomer, ...prev]);
      if (isCloudMode && cloudUser) {
        void saveCloudCustomer(cloudUser.uid, newCustomer, true).catch(() => {
          showToast('Cloud save failed. Please try again.');
        });
      }
      showToast('Customer added.');
    }
    setCustomerModalOpen(false);
    setEditingCustomer(null);
  };

  const handleQuickUpdateCustomer = (
    customerId: string,
    patch: { nextFollowUpDate?: string; status?: CustomerStatus }
  ) => {
    const now = new Date().toISOString();
    setCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId ? { ...c, ...patch, updatedAt: now } : c
      )
    );
    if (isCloudMode && cloudUser) {
      void patchCloudCustomerFollowUp(cloudUser.uid, customerId, patch).catch(
        () => {
          showToast('Could not update follow-up in cloud.');
        }
      );
    }
    showToast('Follow-up updated.');
  };

  // Recovery Customer CRUD (strictly independent from Customers)
  const openAddRecoveryCustomer = () => {
    setEditingRecCustomer(null);
    setRecCustomerModalOpen(true);
  };

  const openEditRecoveryCustomer = (customer: RecoveryCustomer) => {
    setEditingRecCustomer(customer);
    setRecCustomerModalOpen(true);
  };

  const handleSaveRecoveryCustomer = (
    values: RecoveryCustomerFormValues,
    existingId?: string
  ) => {
    const normalizedValues: RecoveryCustomerFormValues = {
      ...values,
      name: formatTitleCase(values.name),
      village: formatTitleCase(values.village),
      address: formatTitleCase(values.address),
      notes: formatTitleCase(values.notes, { preserveNewlines: true }),
    };
    const now = new Date().toISOString();
    if (existingId) {
      const existing = recoveryCustomers.find((rc) => rc.id === existingId);
      if (existing) {
        const updated: RecoveryCustomer = {
          ...existing,
          ...normalizedValues,
          lastModifiedAt: now,
          lastModifiedSummary: 'Account details updated',
          updatedAt: now,
        };
        setRecoveryCustomers((prev) =>
          prev.map((rc) => (rc.id === existingId ? updated : rc))
        );
        if (isCloudMode && cloudUser) {
          void saveCloudRecoveryCustomer(cloudUser.uid, updated, false).catch(
            () => {
              showToast('Cloud update failed.');
            }
          );
        }
      }
      recordModification(
        existingId,
        'Account Edited',
        'Updated recovery account details.'
      );
      showToast('Recovery account updated.');
    } else {
      const newRecCustomer: RecoveryCustomer = {
        id: generateId('FM'),
        ...normalizedValues,
        createdAt: now,
        updatedAt: now,
      };
      setRecoveryCustomers((prev) => [newRecCustomer, ...prev]);
      if (isCloudMode && cloudUser) {
        void saveCloudRecoveryCustomer(cloudUser.uid, newRecCustomer, true).catch(
          () => {
            showToast('Cloud save failed.');
          }
        );
      }
      showToast('Recovery customer added.');
    }
    setRecCustomerModalOpen(false);
    setEditingRecCustomer(null);
  };

  // Recovery Payment CRUD
  const openRecordPayment = (customerId?: string) => {
    if (recoveryCustomers.length === 0) {
      showToast('Add a recovery customer first.');
      setRecCustomerModalOpen(true);
      return;
    }
    setEditingRecovery(null);
    setPreselectedRecCustomerId(customerId);
    setRecoveryModalOpen(true);
  };

  const openEditPayment = (entry: RecoveryEntry) => {
    setEditingRecovery(entry);
    setPreselectedRecCustomerId(entry.customerId);
    setRecoveryModalOpen(true);
  };

  const handleSavePayment = (
    values: RecoveryFormValues,
    existingId?: string
  ) => {
    const normalizedValues: RecoveryFormValues = {
      ...values,
      customerNameSnapshot: formatTitleCase(values.customerNameSnapshot),
      villageSnapshot: formatTitleCase(values.villageSnapshot),
      notes: formatTitleCase(values.notes, { preserveNewlines: true }),
    };
    const now = new Date().toISOString();
    if (existingId) {
      const existing = recoveries.find((r) => r.id === existingId);
      const originalDate = existing
        ? existing.originalCollectionDate || existing.collectionDate
        : normalizedValues.collectionDate;
      if (existing) {
        const updated: RecoveryEntry = {
          ...existing,
          ...normalizedValues,
          originalCollectionDate: originalDate,
          updatedAt: now,
        };
        setRecoveries((prev) =>
          prev.map((r) => (r.id === existingId ? updated : r))
        );
        if (isCloudMode && cloudUser) {
          void saveCloudRecoveryEntry(cloudUser.uid, updated, false).catch(() => {
            showToast('Cloud update failed.');
          });
        }
      }
      recordModification(
        normalizedValues.customerId,
        'Payment Edited',
        `Updated payment to ${formatINR(normalizedValues.amount)} (${normalizedValues.paymentMode}).`,
        {
          amount: normalizedValues.amount,
          originalCollectionDate: originalDate,
        }
      );
      showToast('Payment updated.');
    } else {
      const newEntry: RecoveryEntry = {
        id: generateId('REC'),
        ...normalizedValues,
        originalCollectionDate: normalizedValues.collectionDate,
        reversed: false,
        createdAt: now,
        updatedAt: now,
      };
      setRecoveries((prev) => [newEntry, ...prev]);
      if (isCloudMode && cloudUser) {
        void saveCloudRecoveryEntry(cloudUser.uid, newEntry, true).catch(() => {
          showToast('Cloud save failed.');
        });
      }
      recordModification(
        normalizedValues.customerId,
        'Payment Recorded',
        `Recorded ${formatINR(normalizedValues.amount)} (${normalizedValues.paymentMode}).`,
        {
          toStatus: 'COLLECTED',
          amount: normalizedValues.amount,
          originalCollectionDate: normalizedValues.collectionDate,
        }
      );
      showToast('Payment recorded.');
    }
    setRecoveryModalOpen(false);
    setEditingRecovery(null);
    setPreselectedRecCustomerId(undefined);
  };

  // Status Change: PENDING -> COLLECTED
  const handleConfirmMarkCollected = (values: MarkCollectedValues) => {
    const target = recoveryCustomers.find((rc) => rc.id === values.customerId);
    if (!target) {
      setMarkCollectedTarget(null);
      return;
    }
    const now = new Date().toISOString();
    const newEntry: RecoveryEntry = {
      id: generateId('REC'),
      customerId: target.id,
      customerNameSnapshot: target.name,
      mobileSnapshot: target.mobile,
      villageSnapshot: target.address || target.village,
      amount: values.amount,
      collectionDate: values.collectionDate,
      originalCollectionDate: values.collectionDate,
      paymentMode: values.paymentMode,
      receiptRef: values.receiptRef,
      notes: formatTitleCase(values.notes) || 'Marked as Collected',
      reversed: false,
      createdAt: now,
      updatedAt: now,
    };

    setRecoveries((prev) => [newEntry, ...prev]);
    if (isCloudMode && cloudUser) {
      void saveCloudRecoveryEntry(cloudUser.uid, newEntry, true).catch(() => {
        showToast('Cloud save failed.');
      });
    }
    recordModification(
      target.id,
      'Status Changed',
      `Pending → Collected: ${formatINR(values.amount)} (${values.paymentMode}).`,
      {
        fromStatus: 'PENDING',
        toStatus: 'COLLECTED',
        amount: values.amount,
        originalCollectionDate: values.collectionDate,
      }
    );
    setMarkCollectedTarget(null);
    showToast(`Marked ${target.name} as Collected.`);
  };

  // Recovery Final Excel (.xlsx) DR Report
  const handleDownloadRecoveryExcel = async () => {
    try {
      // Ensure any pending profile name save finishes before generating the report
      if (pendingProfileSaveRef.current) {
        await pendingProfileSaveRef.current;
      }
      // Single source of truth: exact same saved app profile name shown in the header & Settings
      const reportBy =
        latestProfileNameRef.current.trim() ||
        profile?.name?.trim() ||
        (!isCloudMode ? loadUserProfile()?.name?.trim() : '') ||
        'User';
      const filename = await downloadRecoveryFinalExcelReport(
        recoverySummaries,
        reportBy
      );
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Failed to generate DR Report.');
    }
  };

  // Individual Customer Report (.xlsx) — includes EMI info if a matching recovery account exists
  const handleDownloadCustomerReport = async (
    customer: Customer,
    displayId: string
  ) => {
    try {
      const normalizedMobile = customer.mobile.replace(/\D/g, '');
      const matchingRecovery =
        recoverySummaries.find((s) => {
          if (s.isLegacyOrDeleted) return false;
          if (
            customer.customerCode &&
            s.customer.customerCode &&
            customer.customerCode.toLowerCase() ===
              s.customer.customerCode.toLowerCase()
          ) {
            return true;
          }
          const recMobile = s.customer.mobile.replace(/\D/g, '');
          return (
            normalizedMobile.length >= 10 &&
            recMobile.length >= 10 &&
            normalizedMobile.slice(-10) === recMobile.slice(-10)
          );
        }) ?? null;
      const filename = await downloadIndividualCustomerReport(
        customer,
        displayId,
        matchingRecovery
      );
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Failed to generate customer report.');
    }
  };

  const handleDownloadRecoveryCustomerReport = async (
    summary: RecoveryCustomerSummary
  ) => {
    try {
      const filename = await downloadRecoveryCustomerIndividualReport(summary);
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Failed to generate customer report.');
    }
  };

  // Google Drive Backup & Restore handlers
  const handleConnectDrive = async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      const result = await connectGoogleDrive();
      const email =
        result.user.email || result.user.displayName || 'Google Account';
      setDriveUserEmail(email);
      setDriveConnected(true);
      showToast('Google account connected.');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Could not connect Google account. Please allow pop-ups and try again.';
      setDriveError(msg);
    } finally {
      setDriveBusy(false);
    }
  };

  const handleDisconnectDrive = async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      await disconnectGoogleDrive();
      setDriveUserEmail(null);
      setDriveConnected(false);
      setDriveFiles(null);
      showToast('Google account disconnected.');
    } catch {
      setDriveError('Could not disconnect cleanly. Please try again.');
    } finally {
      setDriveBusy(false);
    }
  };

  const handleBackupToDrive = async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      let email = driveUserEmail;
      if (!driveConnected) {
        const result = await connectGoogleDrive();
        email =
          result.user.email || result.user.displayName || 'Google Account';
        setDriveUserEmail(email);
        setDriveConnected(true);
      }

      const payload = buildBackupPayload(
        customers,
        recoveryCustomers,
        recoveries,
        profile,
        theme
      );
      const uploaded = await uploadBackupToDrive(payload);
      const meta: DriveBackupMeta = {
        timestamp: uploaded.modifiedTime || new Date().toISOString(),
        fileName: uploaded.name,
        accountEmail: email || '',
      };
      saveDriveBackupMeta(meta);
      setLastDriveBackup(meta);
      setDriveFiles((prev) => (prev ? [uploaded, ...prev] : null));
      showToast('Backup confirmed on Google Drive.');
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveConnected(false);
        setDriveUserEmail(null);
        setDriveFiles(null);
      }
      setDriveError(
        err instanceof Error
          ? err.message
          : 'Backup failed. Google Drive did not confirm the upload.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleLoadDriveBackups = async () => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      const files = await listDriveBackups();
      setDriveFiles(files);
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveConnected(false);
        setDriveUserEmail(null);
        setDriveFiles(null);
      }
      setDriveError(
        err instanceof Error
          ? err.message
          : 'Could not fetch backups from Google Drive.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  const handleSelectDriveBackup = async (file: DriveBackupFile) => {
    setDriveBusy(true);
    setDriveError(null);
    try {
      const text = await downloadDriveBackup(file.id);
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        setDriveError('Selected file is not a valid FieldMate Lite backup.');
        return;
      }
      setPendingConfirm({
        kind: 'restoreBackup',
        sourceLabel: `Google Drive (${file.name})`,
        customers: parsed.customers,
        recoveryCustomers: parsed.recoveryCustomers,
        recoveries: parsed.recoveries,
        userProfile: parsed.userProfile,
        theme: parsed.theme,
      });
    } catch (err) {
      if (err instanceof DriveAuthError) {
        setDriveConnected(false);
        setDriveUserEmail(null);
        setDriveFiles(null);
      }
      setDriveError(
        err instanceof Error
          ? err.message
          : 'Could not download backup from Google Drive.'
      );
    } finally {
      setDriveBusy(false);
    }
  };

  // Google Account Cloud Auth handlers
  const handleSignInGoogle = async () => {
    setCloudBusy(true);
    setCloudError(null);
    try {
      await signInWithGoogleAccount();
      showToast('Signed in with Google.');
    } catch (err) {
      setCloudError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not sign in with Google. Please allow pop-ups and try again.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSignOutGoogle = async () => {
    setCloudBusy(true);
    setCloudError(null);
    try {
      await disconnectGoogleDrive();
      setDriveConnected(false);
      setDriveUserEmail(null);
      setDriveFiles(null);
      showToast('Signed out of Google account.');
    } catch {
      setCloudError('Could not sign out cleanly. Please try again.');
    } finally {
      setCloudBusy(false);
    }
  };

  const handleMigrateLocalToCloud = async () => {
    if (!cloudUser || !isCloudMode) return;
    setCloudBusy(true);
    setCloudError(null);
    try {
      const localCust = loadCustomers();
      const localRec = loadRecoveries();
      const localRecCust = loadRecoveryCustomers(localRec);
      await importRecordsToCloud(cloudUser.uid, localCust, localRecCust, localRec);
      const refreshed = await loadAllUserCloudData(cloudUser.uid);
      setCustomers(refreshed.customers);
      setRecoveryCustomers(refreshed.recoveryCustomers);
      setRecoveries(refreshed.recoveries);
      showToast('Local records copied to your Google cloud account.');
    } catch (err) {
      setCloudError(
        err instanceof Error ? err.message : 'Could not copy local data to cloud.'
      );
    } finally {
      setCloudBusy(false);
    }
  };

  // Local JSON Backup & Restore (accessible in Settings)
  const handleExportBackupJSON = () => {
    exportFullBackupJSON(customers, recoveryCustomers, recoveries, profile, theme);
    showToast('Backup file downloaded.');
  };

  const handleRestoreBackupFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupJSON(text);
      if (!parsed) {
        showToast('Invalid backup file. Select a FieldMate Lite JSON backup.');
        return;
      }
      setPendingConfirm({
        kind: 'restoreBackup',
        sourceLabel: file.name,
        customers: parsed.customers,
        recoveryCustomers: parsed.recoveryCustomers,
        recoveries: parsed.recoveries,
        userProfile: parsed.userProfile,
        theme: parsed.theme,
      });
    } catch {
      showToast('Could not read the selected backup file.');
    }
  };

  const handleConfirmRemoveRecoveryCustomer = (
    summary: RecoveryCustomerSummary
  ) => {
    const id = summary.customer.id;
    const entryIds = [
      ...summary.entries.map((e) => e.id),
      ...(summary.reversedEntries ?? []).map((e) => e.id),
    ];
    setRecoveryCustomers((prev) => prev.filter((rc) => rc.id !== id));
    setRecoveries((prev) => prev.filter((r) => r.customerId !== id));
    setCloudHistoryByCustomer((prev) => {
      if (!(id in prev)) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
    if (isCloudMode && cloudUser) {
      void deleteCloudRecoveryCustomerWithEntries(
        cloudUser.uid,
        id,
        entryIds,
        !summary.isLegacyOrDeleted
      ).catch(() => {
        showToast('Cloud removal failed. Please try again.');
      });
    }
    setRemoveRecoveryTarget(null);
    showToast(`Removed ${summary.customer.name} from Recovery.`);
  };

  const handleConfirmAction = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'deleteCustomer') {
      const id = pendingConfirm.customer.id;
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (isCloudMode && cloudUser) {
        void deleteCloudCustomer(cloudUser.uid, id).catch(() => {
          showToast('Cloud delete failed.');
        });
      }
      showToast('Customer deleted. Recovery records preserved.');
    } else if (pendingConfirm.kind === 'deleteRecovery') {
      const entry = pendingConfirm.entry;
      setRecoveries((prev) => prev.filter((r) => r.id !== entry.id));
      if (isCloudMode && cloudUser) {
        void deleteCloudRecoveryEntry(cloudUser.uid, entry.id).catch(() => {
          showToast('Cloud delete failed.');
        });
      }
      recordModification(
        entry.customerId,
        'Payment Reversed',
        `Deleted payment entry of ${formatINR(entry.amount)}.`,
        {
          amount: entry.amount,
          originalCollectionDate: entry.originalCollectionDate || entry.collectionDate,
        }
      );
      showToast('Payment entry deleted.');
    } else if (pendingConfirm.kind === 'revertToPending') {
      const target = pendingConfirm.summary;
      const monthPrefix = getCurrentMonthPrefix();
      const now = new Date().toISOString();
      const toReverse = target.entries.filter((e) =>
        e.collectionDate.startsWith(monthPrefix)
      );
      const reversedIds = new Set(toReverse.map((e) => e.id));
      const reversedAmount = toReverse.reduce((sum, e) => sum + e.amount, 0);
      const origDate = toReverse[0]
        ? toReverse[0].originalCollectionDate || toReverse[0].collectionDate
        : undefined;

      if (reversedIds.size > 0) {
        setRecoveries((prev) =>
          prev.map((r) =>
            reversedIds.has(r.id)
              ? {
                  ...r,
                  reversed: true,
                  reversedAt: now,
                  originalCollectionDate: r.originalCollectionDate || r.collectionDate,
                  updatedAt: now,
                }
              : r
          )
        );
        if (isCloudMode && cloudUser) {
          for (const e of toReverse) {
            void reverseCloudRecoveryEntry(
              cloudUser.uid,
              e.id,
              now,
              e.originalCollectionDate || e.collectionDate
            ).catch(() => {});
          }
        }
      }

      recordModification(
        target.customer.id,
        'Status Changed',
        `Collected → Pending: reversed ${formatINR(reversedAmount)} (${toReverse.length} ${toReverse.length === 1 ? 'entry' : 'entries'}).`,
        {
          fromStatus: 'COLLECTED',
          toStatus: 'PENDING',
          amount: reversedAmount,
          originalCollectionDate: origDate,
        }
      );
      showToast(`Reverted ${target.customer.name} to Pending.`);
    } else if (pendingConfirm.kind === 'restoreBackup') {
      setCustomers(pendingConfirm.customers);
      setRecoveryCustomers(pendingConfirm.recoveryCustomers);
      setRecoveries(pendingConfirm.recoveries);
      if (isCloudMode && cloudUser) {
        void importRecordsToCloud(
          cloudUser.uid,
          pendingConfirm.customers,
          pendingConfirm.recoveryCustomers,
          pendingConfirm.recoveries
        ).catch(() => {
          showToast('Some cloud records could not be restored.');
        });
      }
      if (pendingConfirm.userProfile) {
        handleSaveProfile(
          pendingConfirm.userProfile.name,
          pendingConfirm.userProfile.avatar
        );
      }
      if (pendingConfirm.theme) {
        handleSetTheme(pendingConfirm.theme);
      }
      setSettingsOpen(false);
      showToast('Backup restored successfully.');
    }
    setPendingConfirm(null);
  };

  const pendingFollowUpCount = useMemo(() => {
    const today = getTodayISO();
    return customers.filter((c) => {
      if (!c.nextFollowUpDate || c.nextFollowUpDate > today) return false;
      if (c.status === 'Closed' || c.status === 'Disbursed') return false;
      if (c.status === 'Sanctioned' && c.nextFollowUpDate < today) return false;
      return true;
    }).length;
  }, [customers]);

  return (
    <div className="min-h-screen bg-[#F5F6F2] text-slate-900 transition-colors dark:bg-[#000000] dark:text-white lg:flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64 lg:flex-col lg:border-r lg:border-slate-200 lg:bg-white dark:lg:border-[#243115] dark:lg:bg-[#101A08]">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-6 dark:border-[#243115]">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#C6FF33] text-[#0A0F05]">
            <Briefcase className="h-4.5 w-4.5" strokeWidth={2.2} />
          </span>
          <div className="min-w-0">
            <span className="block truncate text-base font-bold tracking-tight text-slate-900 dark:text-white">
              FieldMate Lite
            </span>
            <span className="block truncate text-[11px] font-medium text-slate-500 dark:text-[#A5B09A]">
              Smart Field Sales &amp; EMI Management
            </span>
          </div>
        </div>

        <nav aria-label="Sidebar navigation" className="flex-1 space-y-1.5 p-4">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] w-full items-center justify-between rounded-2xl px-4 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#C6FF33] font-bold text-[#0A0F05]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#171F0D] dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className="h-5 w-5"
                    strokeWidth={active ? 2.3 : 1.8}
                  />
                  {label}
                </span>
                {id === 'followups' && pendingFollowUpCount > 0 && (
                  <span
                    className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      active
                        ? 'bg-[#0A0F05] text-[#C6FF33]'
                        : 'bg-lime-100 text-lime-900 dark:bg-[#C6FF33]/15 dark:text-[#C6FF33]'
                    }`}
                  >
                    {pendingFollowUpCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 px-5 py-4 dark:border-[#243115]">
          {profile && (
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="mb-3 flex w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:border-[#263318] dark:bg-[#171F0D] dark:hover:border-[#C6FF33]/40"
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl ${
                  getAvatarMeta(profile.avatar)
                    ? 'border border-[#84CC16] bg-white p-0.5 dark:border-[#C6FF33] dark:bg-[#1A2610]'
                    : 'bg-[#C6FF33]/20 text-lime-800 dark:bg-[#C6FF33]/15 dark:text-[#C6FF33]'
                }`}
              >
                {getAvatarMeta(profile.avatar) ? (
                  <AvatarImage avatarId={profile.avatar} className="h-full w-full" />
                ) : (
                  <User className="h-4 w-4" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                  {profile.name}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-[#A5B09A]">
                  Edit in Settings
                </span>
              </span>
            </button>
          )}
          <p className="text-xs font-bold tracking-wide text-[#3F6212] dark:text-[#C6FF33]">
            Developed by Eeswar_charan
          </p>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        {/* Compact Top Bar */}
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-[#1F2B12] dark:bg-[#000000]/95">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 lg:h-16 lg:px-8">
            <button
              type="button"
              onClick={() => setActiveTab('home')}
              className="flex min-w-0 shrink items-center gap-2.5 text-left lg:hidden"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#C6FF33] text-[#0A0F05]">
                <Briefcase className="h-4 w-4" strokeWidth={2.2} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold leading-tight tracking-tight text-slate-900 dark:text-white">
                  FieldMate Lite
                </span>
                <span className="block truncate text-[10px] font-medium leading-tight text-slate-500 dark:text-[#A5B09A]">
                  Smart Field Sales &amp; EMI Management
                </span>
              </span>
            </button>

            <div className="hidden min-w-0 items-center gap-3 lg:flex">
              <p className="truncate text-sm font-medium text-slate-600 dark:text-[#A5B09A]">
                Smart Field Sales &amp; EMI Management
              </p>
              {profile && (
                <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 py-1 pl-1.5 pr-2.5 text-xs font-semibold text-slate-800 dark:border-[#263318] dark:bg-[#101A08] dark:text-[#DDE4D6]">
                  {getAvatarMeta(profile.avatar) ? (
                    <AvatarImage
                      avatarId={profile.avatar}
                      className="h-6 w-6 rounded-lg border border-[#84CC16]/70 bg-white p-0.5 dark:border-[#C6FF33]/60 dark:bg-[#1A2610]"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5 text-[#3F6212] dark:text-[#C6FF33]" />
                  )}
                  {profile.name}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {profile && (
                <button
                  type="button"
                  onClick={() => setSettingsOpen(true)}
                  className="hidden max-w-[155px] items-center gap-1.5 truncate rounded-xl border border-slate-200 bg-slate-100 py-1.5 pl-1.5 pr-2.5 text-xs font-semibold text-slate-800 sm:inline-flex lg:hidden dark:border-[#263318] dark:bg-[#101A08] dark:text-[#DDE4D6]"
                >
                  {getAvatarMeta(profile.avatar) ? (
                    <AvatarImage
                      avatarId={profile.avatar}
                      className="h-6 w-6 rounded-lg border border-[#84CC16]/70 bg-white p-0.5 dark:border-[#C6FF33]/60 dark:bg-[#1A2610]"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5 shrink-0 text-[#3F6212] dark:text-[#C6FF33]" />
                  )}
                  <span className="truncate">{profile.name}</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  theme === 'dark'
                    ? 'Switch to Light Mode'
                    : 'Switch to Dark Mode'
                }
                title={
                  theme === 'dark'
                    ? 'Switch to Light Mode'
                    : 'Switch to Dark Mode'
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 dark:border-[#263318] dark:bg-[#101A08] dark:text-[#C6FF33] dark:hover:border-[#C6FF33]/50"
              >
                {theme === 'dark' ? (
                  <Sun className="h-4.5 w-4.5" />
                ) : (
                  <Moon className="h-4.5 w-4.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open Settings"
                title="Settings"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 dark:border-[#263318] dark:bg-[#101A08] dark:text-[#DDE4D6] dark:hover:border-[#C6FF33]/50 dark:hover:text-white"
              >
                <Settings className="h-4.5 w-4.5" />
              </button>

              <button
                type="button"
                onClick={openAddCustomer}
                className="hidden min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#C6FF33] px-4 text-sm font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028] sm:inline-flex"
              >
                <Plus className="h-4 w-4" />
                <span>Add Customer</span>
              </button>
            </div>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-6 pt-5 sm:px-6 sm:pt-7 lg:px-8">
          {activeTab === 'home' && (
            <HomeView
              userName={profile?.name ?? ''}
              userAvatar={profile?.avatar ?? ''}
              customers={customers}
              recoverySummaries={recoverySummaries}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'customers' && (
            <CustomersView
              userName={profile?.name ?? ''}
              customers={customers}
              onAddCustomer={openAddCustomer}
              onEditCustomer={openEditCustomer}
              onDeleteCustomer={(customer) =>
                setPendingConfirm({ kind: 'deleteCustomer', customer })
              }
              onDownloadCustomerReport={handleDownloadCustomerReport}
            />
          )}

          {activeTab === 'recovery' && (
            <RecoveryView
              summaries={recoverySummaries}
              historyByCustomerId={isCloudMode ? cloudHistoryByCustomer : undefined}
              historyLoadingIds={isCloudMode ? historyLoadingIds : undefined}
              onExpandHistory={handleExpandHistory}
              onAddRecoveryCustomer={openAddRecoveryCustomer}
              onEditRecoveryCustomer={openEditRecoveryCustomer}
              onDeleteRecoveryCustomer={(summary) =>
                setRemoveRecoveryTarget(summary)
              }
              onRecordPayment={openRecordPayment}
              onEditPayment={openEditPayment}
              onDeletePayment={(entry) =>
                setPendingConfirm({ kind: 'deleteRecovery', entry })
              }
              onMarkCollected={(summary) => setMarkCollectedTarget(summary)}
              onRevertToPending={(summary) =>
                setPendingConfirm({ kind: 'revertToPending', summary })
              }
              onDownloadExcel={handleDownloadRecoveryExcel}
              onDownloadCustomerReport={handleDownloadRecoveryCustomerReport}
            />
          )}

          {activeTab === 'followups' && (
            <FollowUpsView
              customers={customers}
              onEditCustomer={openEditCustomer}
              onQuickUpdateCustomer={handleQuickUpdateCustomer}
            />
          )}
        </main>

        {/* Developer Branding Footer (visible on all main pages) */}
        <footer className="mx-auto w-full max-w-6xl border-t border-slate-200 px-4 pb-24 pt-5 text-center sm:px-6 lg:px-8 lg:pb-8 dark:border-[#1F2B12]">
          <p className="text-xs font-semibold tracking-wider text-[#3F6212] dark:text-[#C6FF33]">
            Developed by Eeswar_charan
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-[#A5B09A]">
            FieldMate Lite · Smart Field Sales &amp; EMI Management
          </p>
        </footer>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Bottom navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe lg:hidden dark:border-[#243115] dark:bg-[#000000]/95"
      >
        <div className="grid h-16 grid-cols-4 items-center">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 transition-colors ${
                  active
                    ? 'text-[#3F6212] dark:text-[#C6FF33]'
                    : 'text-slate-500 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.4 : 1.9} />
                <span className="whitespace-nowrap text-[11px] font-semibold tracking-tight">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-2xl lg:bottom-6 dark:border-[#C6FF33]/40 dark:bg-[#101A08] dark:text-[#C6FF33]"
        >
          {toast}
        </div>
      )}

      {/* First-Time Personal Profile Setup (No Login) */}
      <ProfileSetupModal
        open={profile === null}
        onSaveProfile={handleSaveProfile}
      />

      {/* Settings Modal */}
      <SettingsModal
        open={settingsOpen}
        userName={profile?.name ?? ''}
        userAvatar={profile?.avatar ?? ''}
        theme={theme}
        cloudUserEmail={cloudUser?.email || cloudUser?.displayName || null}
        cloudSignedIn={isCloudMode}
        cloudBusy={cloudBusy}
        cloudError={cloudError}
        canMigrateLocalToCloud={canMigrateLocalToCloud}
        localRecordCount={localRecordCount}
        driveUserEmail={driveUserEmail}
        driveConnected={driveConnected}
        driveBusy={driveBusy}
        driveError={driveError}
        driveFiles={driveFiles}
        lastDriveBackup={lastDriveBackup}
        onSaveName={handleSaveProfile}
        onSaveAvatar={handleSaveAvatar}
        onToggleTheme={handleSetTheme}
        onSignInGoogle={handleSignInGoogle}
        onSignOutGoogle={handleSignOutGoogle}
        onMigrateLocalToCloud={handleMigrateLocalToCloud}
        onConnectDrive={handleConnectDrive}
        onDisconnectDrive={handleDisconnectDrive}
        onBackupToDrive={handleBackupToDrive}
        onLoadDriveBackups={handleLoadDriveBackups}
        onSelectDriveBackup={handleSelectDriveBackup}
        onExportBackupJSON={handleExportBackupJSON}
        onRestoreBackupFile={handleRestoreBackupFile}
        onClose={() => setSettingsOpen(false)}
      />

      {/* Modals */}
      <CustomerFormModal
        open={customerModalOpen}
        editingCustomer={editingCustomer}
        onSave={handleSaveCustomer}
        onClose={() => {
          setCustomerModalOpen(false);
          setEditingCustomer(null);
        }}
      />

      <RecoveryCustomerFormModal
        open={recCustomerModalOpen}
        editingCustomer={editingRecCustomer}
        onSave={handleSaveRecoveryCustomer}
        onClose={() => {
          setRecCustomerModalOpen(false);
          setEditingRecCustomer(null);
        }}
      />

      <RecoveryFormModal
        open={recoveryModalOpen}
        recoveryCustomers={recoveryCustomers}
        existingRecoveries={recoveries}
        editingEntry={editingRecovery}
        preselectedCustomerId={preselectedRecCustomerId}
        onSave={handleSavePayment}
        onClose={() => {
          setRecoveryModalOpen(false);
          setEditingRecovery(null);
          setPreselectedRecCustomerId(undefined);
        }}
      />

      <MarkCollectedModal
        target={markCollectedTarget}
        onConfirm={handleConfirmMarkCollected}
        onClose={() => setMarkCollectedTarget(null)}
      />

      <RemoveRecoveryCustomerModal
        target={removeRecoveryTarget}
        onConfirm={handleConfirmRemoveRecoveryCustomer}
        onCancel={() => setRemoveRecoveryTarget(null)}
      />

      <ConfirmModal
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'deleteCustomer'
            ? 'Delete Customer?'
            : pendingConfirm?.kind === 'deleteRecovery'
              ? 'Delete Payment Entry?'
              : pendingConfirm?.kind === 'revertToPending'
                ? 'Change Status to Pending?'
                : 'Restore Backup?'
        }
        message={
          pendingConfirm?.kind === 'deleteCustomer'
            ? `Remove ${pendingConfirm.customer.name} from Customers? Existing recovery records will remain safely stored.`
            : pendingConfirm?.kind === 'deleteRecovery'
              ? 'Delete this payment entry? Paid EMIs and remaining balance will update automatically.'
              : pendingConfirm?.kind === 'revertToPending'
                ? (() => {
                    const monthPrefix = getCurrentMonthPrefix();
                    const activeMonthEntries = pendingConfirm.summary.entries.filter((e) =>
                      e.collectionDate.startsWith(monthPrefix)
                    );
                    const amt = activeMonthEntries.reduce((s, e) => s + e.amount, 0);
                    return `Reverse ${formatINR(amt)} (${activeMonthEntries.length} ${activeMonthEntries.length === 1 ? 'collection' : 'collections'}) for ${pendingConfirm.summary.customer.name} and move this EMI back to Pending? The original collection date and modification history will be preserved for audit.`;
                  })()
                : pendingConfirm?.kind === 'restoreBackup'
                  ? `Replace current data with ${pendingConfirm.customers.length} customers, ${pendingConfirm.recoveryCustomers.length} recovery accounts, and ${pendingConfirm.recoveries.length} payment entries from ${pendingConfirm.sourceLabel}? Save a local backup first if you want a rollback copy.`
                  : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'restoreBackup'
            ? 'Restore Backup'
            : pendingConfirm?.kind === 'revertToPending'
              ? 'Revert to Pending'
              : 'Delete'
        }
        destructive={pendingConfirm?.kind !== 'restoreBackup'}
        onConfirm={handleConfirmAction}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

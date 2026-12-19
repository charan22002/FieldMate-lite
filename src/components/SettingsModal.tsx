import { useEffect, useRef, useState } from 'react';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { ThemeMode, getAvatarMeta } from '../types';
import { formatPersonName, formatPersonNameTyping } from '../utils/format';
import { DriveBackupFile } from '../utils/googleDrive';
import { DriveBackupMeta } from '../utils/storage';
import { AvatarImage } from './AvatarImage';
import { AvatarPickerModal } from './AvatarPickerModal';

interface SettingsModalProps {
  open: boolean;
  userName: string;
  userAvatar?: string;
  theme: ThemeMode;
  cloudUserEmail: string | null;
  cloudSignedIn: boolean;
  cloudBusy: boolean;
  cloudError: string | null;
  canMigrateLocalToCloud: boolean;
  localRecordCount: number;
  driveUserEmail: string | null;
  driveConnected: boolean;
  driveBusy: boolean;
  driveError: string | null;
  driveFiles: DriveBackupFile[] | null;
  lastDriveBackup: DriveBackupMeta | null;
  onSaveName: (name: string) => void;
  onSaveAvatar: (avatar: string) => void;
  onToggleTheme: (nextTheme: ThemeMode) => void;
  onSignInGoogle: () => Promise<void>;
  onSignOutGoogle: () => Promise<void>;
  onMigrateLocalToCloud: () => Promise<void>;
  onConnectDrive: () => Promise<void>;
  onDisconnectDrive: () => Promise<void>;
  onBackupToDrive: () => Promise<void>;
  onLoadDriveBackups: () => Promise<void>;
  onSelectDriveBackup: (file: DriveBackupFile) => Promise<void>;
  onExportBackupJSON: () => void;
  onRestoreBackupFile: (file: File) => void;
  onClose: () => void;
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SettingsModal({
  open,
  userName,
  userAvatar = '',
  theme,
  cloudUserEmail,
  cloudSignedIn,
  cloudBusy,
  cloudError,
  canMigrateLocalToCloud,
  localRecordCount,
  driveUserEmail,
  driveConnected,
  driveBusy,
  driveError,
  driveFiles,
  lastDriveBackup,
  onSaveName,
  onSaveAvatar,
  onToggleTheme,
  onSignInGoogle,
  onSignOutGoogle,
  onMigrateLocalToCloud,
  onConnectDrive,
  onDisconnectDrive,
  onBackupToDrive,
  onLoadDriveBackups,
  onSelectDriveBackup,
  onExportBackupJSON,
  onRestoreBackupFile,
  onClose,
}: SettingsModalProps) {
  const [nameInput, setNameInput] = useState(() => formatPersonName(userName));
  const [error, setError] = useState('');
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setNameInput(formatPersonName(userName));
    setError('');
  }, [open, userName]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !avatarPickerOpen) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, avatarPickerOpen]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = formatPersonName(nameInput);
    if (!clean) {
      setError('User name cannot be empty.');
      return;
    }
    setNameInput(clean);
    onSaveName(clean);
    onClose();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onRestoreBackupFile(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4 dark:bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-md flex-col rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-[#2B3A1B] dark:bg-[#171F0D]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-[#3A4D26]" />

        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#263318]">
          <h2
            id="settings-modal-title"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-[#A5B09A] dark:hover:bg-[#101A08] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-5 py-5">
          {/* Edit Profile Name */}
          <form onSubmit={handleSave} className="space-y-3" noValidate>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Personal Profile
            </h3>

            {/* Optional Monster Avatar Picker Row */}
            {(() => {
              const avatarMeta = getAvatarMeta(userAvatar);
              return (
                <div className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-[#2B3A1B] dark:bg-[#101A08]">
                  <button
                    type="button"
                    onClick={() => setAvatarPickerOpen(true)}
                    aria-label={
                      avatarMeta ? 'Change avatar' : 'Choose your avatar'
                    }
                    className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 p-1 transition-all duration-150 ${
                      avatarMeta
                        ? 'border-[#84CC16] bg-white shadow-md shadow-[#C6FF33]/15 dark:border-[#C6FF33] dark:bg-[#1A2610]'
                        : 'border-dashed border-slate-300 bg-white text-slate-400 hover:border-lime-500 hover:text-lime-700 dark:border-[#3A4D26] dark:bg-[#171F0D] dark:text-[#A5B09A] dark:hover:border-[#C6FF33] dark:hover:text-[#C6FF33]'
                    }`}
                  >
                    {avatarMeta ? (
                      <AvatarImage avatarId={avatarMeta.id} className="h-full w-full" />
                    ) : (
                      <User className="h-6 w-6" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {avatarMeta ? avatarMeta.label : 'Choose Your Avatar'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-[#8E9B81]">
                      {avatarMeta
                        ? 'Monster avatar · Optional'
                        : 'No avatar selected · Optional'}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setAvatarPickerOpen(true)}
                        className="rounded-lg border border-lime-400/70 bg-[#C6FF33]/20 px-2.5 py-1 text-[11px] font-bold text-lime-900 transition-colors hover:bg-[#C6FF33]/35 dark:border-[#C6FF33]/40 dark:bg-[#C6FF33]/15 dark:text-[#C6FF33] dark:hover:bg-[#C6FF33]/25"
                      >
                        {avatarMeta ? 'Change Avatar' : 'Choose Your Avatar'}
                      </button>
                      {avatarMeta && (
                        <button
                          type="button"
                          onClick={() => onSaveAvatar('')}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 transition-colors hover:bg-red-100 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300 dark:hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3 w-3" />
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">
                {error}
              </p>
            )}
            <div>
              <label
                htmlFor="settings-name"
                className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-[#A5B09A]"
              >
                User Name
              </label>
              <input
                id="settings-name"
                type="text"
                autoCapitalize="words"
                value={nameInput}
                onChange={(e) => {
                  setNameInput(formatPersonNameTyping(e.target.value));
                  if (error) setError('');
                }}
                onBlur={(e) => setNameInput(formatPersonName(e.target.value))}
                className="h-12 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 text-[15px] text-slate-900 focus:border-lime-600 focus:outline-none dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:focus:border-[#C6FF33]"
              />
            </div>
            <button
              type="submit"
              className="min-h-[46px] w-full rounded-2xl bg-[#C6FF33] text-sm font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028]"
            >
              Save Profile
            </button>
          </form>

          {/* Theme Switcher */}
          <div className="border-t border-slate-200 pt-5 dark:border-[#263318]">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              Appearance
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onToggleTheme('light')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors ${
                  theme === 'light'
                    ? 'border-[#84CC16] bg-[#C6FF33] text-[#0A0F05]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#A5B09A] dark:hover:text-white'
                }`}
              >
                <Sun className="h-4 w-4" />
                Light Mode
              </button>
              <button
                type="button"
                onClick={() => onToggleTheme('dark')}
                className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border text-sm font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'border-[#C6FF33] bg-[#C6FF33] text-[#0A0F05]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-[#A5B09A] dark:hover:text-white'
                }`}
              >
                <Moon className="h-4 w-4" />
                Dark Mode
              </button>
            </div>
          </div>

          {/* Google Account & Private Cloud Database */}
          <div className="border-t border-slate-200 pt-5 dark:border-[#263318]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Google Account (Cloud Sync)
              </h3>
              {cloudSignedIn && (
                <button
                  type="button"
                  onClick={onSignOutGoogle}
                  disabled={cloudBusy}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <LogOut className="h-3 w-3" />
                  Sign Out
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#A5B09A]">
              Sign in with Google to keep your customers, recovery accounts, and payment history privately synced in your own cloud account. Each Google account has strictly separate data.
            </p>

            {cloudError && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-300"
              >
                {cloudError}
              </p>
            )}

            <div className="mt-3 space-y-2.5">
              {!cloudSignedIn ? (
                <button
                  type="button"
                  onClick={onSignInGoogle}
                  disabled={cloudBusy}
                  className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#2F401E] dark:bg-white dark:text-[#1F1F1F] dark:hover:bg-slate-100"
                >
                  <span>
                    {cloudBusy ? 'Signing in...' : 'Sign in with Google'}
                  </span>
                </button>
              ) : (
                <>
                  <p className="truncate rounded-xl border border-lime-300 bg-lime-50 px-3 py-2 text-xs font-semibold text-lime-900 dark:border-[#C6FF33]/30 dark:bg-[#101A08] dark:text-[#C6FF33]">
                    Synced Account: {cloudUserEmail || 'Google Account'}
                  </p>
                  {canMigrateLocalToCloud && localRecordCount > 0 && (
                    <button
                      type="button"
                      onClick={onMigrateLocalToCloud}
                      disabled={cloudBusy}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#C6FF33] px-4 text-xs font-bold text-[#0A0F05] hover:bg-[#b8f028] disabled:opacity-60"
                    >
                      <CloudUpload className="h-4 w-4" />
                      {cloudBusy
                        ? 'Copying local records...'
                        : `Copy ${localRecordCount} Local Records to Cloud`}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Google Drive Backup */}
          <div className="border-t border-slate-200 pt-5 dark:border-[#263318]">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <Cloud className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
                Google Drive Backup
              </h3>
              {driveConnected && (
                <button
                  type="button"
                  onClick={onDisconnectDrive}
                  disabled={driveBusy}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50 dark:border-red-400/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  <LogOut className="h-3 w-3" />
                  Disconnect
                </button>
              )}
            </div>

            <p className="mt-1 text-xs text-slate-500 dark:text-[#A5B09A]">
              Saves customers, recovery accounts, EMI history, profile, and theme settings to your own Google Drive (only app-created backup files).
            </p>

            {lastDriveBackup && (
              <div className="mt-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-[#263318] dark:bg-[#101A08]">
                <p className="text-slate-600 dark:text-[#A5B09A]">
                  Last Backup:{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {formatDateTime(lastDriveBackup.timestamp)}
                  </strong>
                </p>
                {lastDriveBackup.accountEmail && (
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-[#8E9B81]">
                    {lastDriveBackup.accountEmail}
                  </p>
                )}
              </div>
            )}

            {driveError && (
              <p
                role="alert"
                className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-400/35 dark:bg-red-500/15 dark:text-red-300"
              >
                {driveError}
              </p>
            )}

            <div className="mt-3 space-y-2.5">
              {!driveConnected ? (
                <>
                  <button
                    type="button"
                    onClick={onConnectDrive}
                    disabled={driveBusy}
                    className="flex min-h-[46px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-[#2F401E] dark:bg-white dark:text-[#1F1F1F] dark:hover:bg-slate-100"
                  >
                    <svg
                      version="1.1"
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 48 48"
                      className="h-5 w-5 shrink-0"
                      aria-hidden="true"
                    >
                      <path
                        fill="#EA4335"
                        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                      />
                      <path
                        fill="#4285F4"
                        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                      />
                      <path
                        fill="#34A853"
                        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                      />
                      <path fill="none" d="M0 0h48v48H0z" />
                    </svg>
                    <span>
                      {driveBusy ? 'Connecting...' : 'Connect Google Account'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onBackupToDrive}
                    disabled={driveBusy}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl border border-lime-400/60 bg-lime-50 px-4 text-xs font-bold text-lime-900 transition-colors hover:bg-lime-100 disabled:opacity-60 dark:border-[#C6FF33]/35 dark:bg-[#101A08] dark:text-[#C6FF33] dark:hover:bg-[#1A280D]"
                  >
                    <CloudUpload className="h-4 w-4" />
                    Backup to Google Drive
                  </button>
                </>
              ) : (
                <>
                  <p className="truncate rounded-xl border border-lime-300 bg-lime-50 px-3 py-2 text-xs font-semibold text-lime-900 dark:border-[#C6FF33]/30 dark:bg-[#101A08] dark:text-[#C6FF33]">
                    Connected: {driveUserEmail || 'Google Account'}
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={onBackupToDrive}
                      disabled={driveBusy}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#C6FF33] px-3 text-xs font-bold text-[#0A0F05] transition-colors hover:bg-[#b8f028] disabled:opacity-60"
                    >
                      <CloudUpload className="h-4 w-4" />
                      {driveBusy ? 'Working...' : 'Backup to Drive'}
                    </button>
                    <button
                      type="button"
                      onClick={onLoadDriveBackups}
                      disabled={driveBusy}
                      className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-slate-300 bg-slate-50 px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:border-[#C6FF33]/50"
                    >
                      <CloudDownload className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
                      Restore from Drive
                    </button>
                  </div>
                </>
              )}

              {driveConnected && driveFiles !== null && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3 dark:border-[#263318] dark:bg-[#101A08]">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      Google Drive Backups ({driveFiles.length})
                    </p>
                    <button
                      type="button"
                      onClick={onLoadDriveBackups}
                      disabled={driveBusy}
                      aria-label="Refresh backup list"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 dark:text-[#A5B09A] dark:hover:bg-[#171F0D]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {driveFiles.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-[#A5B09A]">
                      No FieldMate Lite backups found in your Google Drive yet.
                    </p>
                  ) : (
                    <ul className="max-h-40 space-y-1.5 overflow-y-auto">
                      {driveFiles.map((file) => (
                        <li
                          key={file.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-[#2B3A1B] dark:bg-[#171F0D]"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                              {file.name}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-[#A5B09A]">
                              {formatDateTime(file.modifiedTime)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectDriveBackup(file)}
                            disabled={driveBusy}
                            className="shrink-0 rounded-lg bg-[#C6FF33] px-2.5 py-1.5 text-[11px] font-bold text-[#0A0F05] hover:bg-[#b8f028] disabled:opacity-50"
                          >
                            Restore
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Local Backup & Restore */}
          <div className="border-t border-slate-200 pt-5 dark:border-[#263318]">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Local Backup
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-[#A5B09A]">
              Save or restore a complete JSON backup directly on this device.
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportBackupJSON}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:border-[#C6FF33]/50"
              >
                <Download className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
                Save Backup
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-slate-50 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-[#2F401E] dark:bg-[#101A08] dark:text-white dark:hover:border-[#C6FF33]/50"
              >
                <Upload className="h-4 w-4 text-lime-700 dark:text-[#C6FF33]" />
                Restore
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          </div>

          <p className="border-t border-slate-200 pt-4 text-xs leading-relaxed text-slate-500 dark:border-[#263318] dark:text-[#A5B09A]">
            Do not store Aadhaar, PAN, bank account numbers, or sensitive documents. Not an official company application.
          </p>
        </div>
      </div>

      <AvatarPickerModal
        open={avatarPickerOpen}
        currentAvatar={userAvatar}
        userName={nameInput || userName}
        onSave={onSaveAvatar}
        onClose={() => setAvatarPickerOpen(false)}
      />
    </div>
  );
}

import {
  GoogleAuthProvider,
  User,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '../firebase';
import { BackupData } from '../types';

export const DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive.file'];

const loginProvider = new GoogleAuthProvider();
loginProvider.setCustomParameters({ prompt: 'select_account' });

const driveProvider = new GoogleAuthProvider();
for (const scope of DRIVE_SCOPES) {
  driveProvider.addScope(scope);
}
driveProvider.setCustomParameters({ prompt: 'select_account' });

// Access token kept strictly in memory (never saved to localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export interface DriveBackupFile {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
}

export class DriveAuthError extends Error {
  constructor(message = 'Google session expired. Please reconnect your Google account.') {
    super(message);
    this.name = 'DriveAuthError';
  }
}

export function initGoogleAuthListener(
  onUserChange: (user: User | null, hasToken: boolean) => void
): () => void {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user && cachedAccessToken) {
      onUserChange(user, true);
    } else if (user && !isSigningIn) {
      cachedAccessToken = null;
      onUserChange(user, false);
    } else if (!user) {
      cachedAccessToken = null;
      onUserChange(null, false);
    }
  });
}

export async function signInWithGoogleAccount(): Promise<User> {
  const result = await signInWithPopup(auth, loginProvider);
  return result.user;
}

export async function connectGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'Could not obtain Google Drive access. Please allow pop-ups and try again.'
      );
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function disconnectGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export function getCachedDriveToken(): string | null {
  return cachedAccessToken;
}

function buildBackupFilename(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `FieldMate_Lite_Backup_${y}-${m}-${d}_${hh}${mm}.json`;
}

function requireToken(explicitToken?: string | null): string {
  const token = explicitToken ?? cachedAccessToken;
  if (!token) {
    throw new DriveAuthError('Please connect your Google account first.');
  }
  return token;
}

/**
 * Uploads a complete FieldMate Lite backup JSON to the user's Google Drive using
 * multipart upload (drive.file scope only). Throws unless Google Drive confirms
 * the upload with an HTTP 2xx response and a valid file id.
 */
export async function uploadBackupToDrive(
  payload: BackupData,
  explicitToken?: string | null
): Promise<DriveBackupFile> {
  const token = requireToken(explicitToken);
  const fileName = buildBackupFilename();
  const boundary = `fieldmate_boundary_${Date.now().toString(36)}`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: 'FieldMate Lite Backup',
    appProperties: {
      app: 'FieldMateLite',
      kind: 'backup',
      version: String(payload.version),
    },
  };

  const jsonBody = JSON.stringify(payload, null, 2);
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${jsonBody}\r\n` +
    `--${boundary}--`;

  const response = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,modifiedTime,size',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    }
  );

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      errText
        ? `Google Drive upload failed (${response.status}).`
        : `Google Drive returned status ${response.status}.`
    );
  }

  const created = (await response.json()) as Partial<DriveBackupFile>;
  if (!created || typeof created.id !== 'string' || !created.id) {
    throw new Error(
      'Google Drive did not confirm the backup upload. Please try again.'
    );
  }

  return {
    id: created.id,
    name: created.name || fileName,
    modifiedTime: created.modifiedTime || new Date().toISOString(),
    size: created.size,
  };
}

/**
 * Lists only FieldMate Lite backup files created by this app in the user's Drive.
 */
export async function listDriveBackups(
  explicitToken?: string | null
): Promise<DriveBackupFile[]> {
  const token = requireToken(explicitToken);
  const query = encodeURIComponent(
    "appProperties has { key='app' and value='FieldMateLite' } and trashed=false"
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${query}&orderBy=modifiedTime%20desc&pageSize=20&fields=files(id,name,modifiedTime,size)`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }

  if (!response.ok) {
    throw new Error(`Could not list Google Drive backups (${response.status}).`);
  }

  const data = (await response.json()) as { files?: DriveBackupFile[] };
  return Array.isArray(data.files) ? data.files : [];
}

/**
 * Downloads the raw JSON content of a selected backup file from Google Drive.
 */
export async function downloadDriveBackup(
  fileId: string,
  explicitToken?: string | null
): Promise<string> {
  const token = requireToken(explicitToken);
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
    fileId
  )}?alt=media`;

  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 401) {
    cachedAccessToken = null;
    throw new DriveAuthError();
  }

  if (!response.ok) {
    throw new Error(
      `Could not download backup from Google Drive (${response.status}).`
    );
  }

  return await response.text();
}

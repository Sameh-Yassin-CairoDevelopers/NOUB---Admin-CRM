import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const GOOGLE_DRIVE_SCOPES = ['https://www.googleapis.com/auth/drive'];

const app: FirebaseApp = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

export class InsufficientDriveScopeError extends Error {
  grantedScopes: string[];

  constructor(grantedScopes: string[] = []) {
    super(
      'لم يتم منح صلاحية الوصول إلى Google Drive في نافذة موافقة Google. يرجى إعادة الربط وتحديد مربع اختيار صلاحية Google Drive قبل الضغط على «متابعة».'
    );
    this.name = 'InsufficientDriveScopeError';
    this.grantedScopes = grantedScopes;
  }
}

function buildGoogleDriveProvider(loginHint?: string | null): GoogleAuthProvider {
  const driveProvider = new GoogleAuthProvider();
  for (const scope of GOOGLE_DRIVE_SCOPES) {
    driveProvider.addScope(scope);
  }
  const customParams: Record<string, string> = {
    prompt: loginHint ? 'consent' : 'select_account consent',
    include_granted_scopes: 'true',
  };
  if (loginHint) {
    customParams.login_hint = loginHint;
  }
  driveProvider.setCustomParameters(customParams);
  return driveProvider;
}

export async function inspectGoogleTokenScopes(accessToken: string): Promise<string[] | null> {
  try {
    const res = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?access_token=${encodeURIComponent(accessToken)}`
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { scope?: string };
    return (data.scope || '').split(/\s+/).map((s) => s.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

export function hasRequiredDriveScope(scopes: string[]): boolean {
  return (
    scopes.includes('https://www.googleapis.com/auth/drive') ||
    scopes.includes('https://www.googleapis.com/auth/drive.file')
  );
}

// Strict in-memory token cache (never stored in localStorage/sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export function initGoogleDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogleDrive(forceAccountSelect = false): Promise<{
  user: User;
  accessToken: string;
} | null> {
  try {
    isSigningIn = true;
    const loginHint = !forceAccountSelect ? auth.currentUser?.email : null;
    const driveProvider = buildGoogleDriveProvider(loginHint);
    const result = await signInWithPopup(auth, driveProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('لم يتم استلام رمز الوصول من Google — يرجى إعادة المحاولة والموافقة على صلاحية Google Drive.');
    }

    const grantedScopes = await inspectGoogleTokenScopes(credential.accessToken);
    if (grantedScopes && !hasRequiredDriveScope(grantedScopes)) {
      cachedAccessToken = null;
      throw new InsufficientDriveScopeError(grantedScopes);
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function getDriveAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedAccessToken = null;
  await auth.signOut();
}

export interface AgreedDriveFolderDef {
  key: string;
  name: string;
  category: string;
  description: string;
  subfolders?: string[];
}

export const DRIVE_ROOT_FOLDER_NAME = 'NOUB-CRM — أرشيف شركة مشاوير الرسمي';

export const AGREED_DRIVE_FOLDERS: AgreedDriveFolderDef[] = [
  {
    key: 'exec',
    name: '01_الإدارة_التنفيذية_والشركة',
    category: 'الإدارة التنفيذية',
    description: 'السجل التجاري، البطاقة الضريبية، قرارات الإدارة، والتفويضات الرسمية.',
    subfolders: ['العقود التأسيسية', 'محاضر التفويض'],
  },
  {
    key: '4b',
    name: '02_تطبيق_4B_الموحد',
    category: 'تطبيق 4B',
    description: 'كافة ملفات تطبيق 4B (الراكب والكابتن)، خطة قيمة تك، مواصفات السيرفرات، وتصحيحات البيانات.',
    subfolders: ['خطة التنفيذ والـ APK', 'تقارير التدقيق والتصحيح', 'باقة 4B Prepaid B2B'],
  },
  {
    key: 'wikala',
    name: '03_منصة_وكالة_WIKALA',
    category: 'تطبيق WIKALA',
    description: 'عقود منصة وكالة، هيكل عمولات الوكلاء، وملفات التسليم والتصميم.',
    subfolders: ['عقود وعمولات الوكلاء', 'الأصول والتصاميم'],
  },
  {
    key: 'daro',
    name: '04_تطبيق_دارو_DARO',
    category: 'تطبيق DARO',
    description: 'ملفات تطبيق دارو، الشحن والسياحة والفنادق والطيران، وملاحظات الواجهات.',
    subfolders: ['السياحة والفنادق والطيران', 'الشحن واللوجستيات'],
  },
  {
    key: 'legal',
    name: '05_المحامي_والشؤون_القانونية',
    category: 'الشؤون القانونية',
    description: 'مجلد المحامي: العقود، تراخيص LTRA، إيداعات ITIDA، والمذكرات والخطابات الرسمية.',
    subfolders: ['العقود الرسمية', 'تراخيص LTRA و ITIDA', 'الإنذارات والمذكرات'],
  },
  {
    key: 'invoices_only',
    name: '06_الفواتير_فقط',
    category: 'الفواتير والحصر',
    description: 'مجلد مخصص للفواتير الضريبية والإلكترونية فقط (WE، BroadNet، الموردين) لتسهيل الجرد والحصر الفوري.',
    subfolders: ['فواتير WE Cloud والاتصالات', 'فواتير BroadNet وخدمات السحابة', 'فواتير الموردين والتشغيل'],
  },
  {
    key: 'finance',
    name: '07_المالية_والعقود_والدفعات',
    category: 'الإدارة المالية',
    description: 'جداول الأقساط، الدفتر العام، أوامر الشراء PO، ومراجعة المكتب المحاسبي.',
  },
  {
    key: 'it',
    name: '08_إدارة_التكنولوجيا_والبنية_التحتية',
    category: 'إدارة التكنولوجيا',
    description: 'الراك 27U، مخطط مقر المعادي، الدومينات، بوابات السحابة، ونسخ الأمان الاحتياطية.',
  },
  {
    key: 'ops_partners',
    name: '09_العمليات_والشركاء_وخدمة_العملاء',
    category: 'العمليات والشركاء',
    description: 'شبكة الشركاء الميدانيين 4B، فحص المركبات، الكباتن، وبلاغات خدمة العملاء SLA.',
  },
  {
    key: 'marketing',
    name: '10_التسويق_والدعاية',
    category: 'التسويق والدعاية',
    description: 'خطة النشر 12 شهراً، الميزانية الإعلانية، والحملات الترويجية.',
  },
  {
    key: 'hr',
    name: '11_الموارد_البشرية_وملفات_الموظفين',
    category: 'الموارد البشرية',
    description: 'السير الذاتية، مسوغات التعيين، العُهد الإدارية، وسجلات الفريق.',
  },
];

export interface DriveFileEntry {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
  webContentLink?: string;
  shared?: boolean;
  parents?: string[];
}

export interface StoredDriveDirectoryEntry {
  key: string;
  folderId: string;
  name: string;
  category: string;
  description: string;
  webViewLink: string;
  subfolders?: Array<{ name: string; folderId: string; webViewLink: string }>;
}

export interface StoredDriveStructureSnapshot {
  rootFolderId: string;
  rootName: string;
  rootWebViewLink: string;
  updatedAt: string;
  folders: StoredDriveDirectoryEntry[];
}

const DRIVE_STRUCTURE_CACHE_KEY = 'noub_crm_google_drive_structure_v1';

export function getSavedDriveStructure(): StoredDriveStructureSnapshot | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DRIVE_STRUCTURE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDriveStructureSnapshot;
    if (parsed && parsed.rootFolderId && Array.isArray(parsed.folders)) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveDriveStructureSnapshot(snapshot: StoredDriveStructureSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DRIVE_STRUCTURE_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

async function driveFetchJson<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(init?.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = `Google Drive API Error (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) msg = errJson.error.message;
    } catch {
      // ignore
    }
    if (res.status === 401) {
      cachedAccessToken = null;
    }
    if (res.status === 403 && /insufficient.*scope/i.test(msg)) {
      cachedAccessToken = null;
      throw new InsufficientDriveScopeError([]);
    }
    throw new Error(msg);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export async function findDriveFolderByName(
  accessToken: string,
  name: string,
  parentId?: string
): Promise<DriveFileEntry | null> {
  const parentClause = parentId
    ? ` and '${escapeDriveQueryValue(parentId)}' in parents`
    : ` and 'root' in parents`;
  const q = `name = '${escapeDriveQueryValue(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const params = new URLSearchParams({
    q,
    fields: 'files(id,name,mimeType,modifiedTime,webViewLink,shared,parents)',
    pageSize: '10',
  });
  const data = await driveFetchJson<{ files?: DriveFileEntry[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files?.[0] || null;
}

export async function createDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  description?: string
): Promise<DriveFileEntry> {
  const body: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) body.parents = [parentId];
  if (description) body.description = description;

  return driveFetchJson<DriveFileEntry>(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink,shared,parents',
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }
  );
}

export async function ensureDriveFolder(
  accessToken: string,
  name: string,
  parentId?: string,
  description?: string
): Promise<{ folder: DriveFileEntry; created: boolean }> {
  const existing = await findDriveFolderByName(accessToken, name, parentId);
  if (existing) {
    return { folder: existing, created: false };
  }
  const created = await createDriveFolder(accessToken, name, parentId, description);
  return { folder: created, created: true };
}

export async function ensureAgreedDriveStructure(
  accessToken: string,
  onProgress?: (label: string, current: number, total: number) => void
): Promise<{
  snapshot: StoredDriveStructureSnapshot;
  createdCount: number;
  reusedCount: number;
}> {
  const totalSteps =
    1 +
    AGREED_DRIVE_FOLDERS.reduce(
      (acc, f) => acc + 1 + (f.subfolders?.length || 0),
      0
    );
  let step = 0;
  let createdCount = 0;
  let reusedCount = 0;

  onProgress?.(DRIVE_ROOT_FOLDER_NAME, ++step, totalSteps);
  const rootRes = await ensureDriveFolder(
    accessToken,
    DRIVE_ROOT_FOLDER_NAME,
    undefined,
    'الهيكل التنظيمي الرسمي لشركة مشاوير للمنصات الرقمية (NOUB-CRM)'
  );
  if (rootRes.created) createdCount += 1;
  else reusedCount += 1;

  const entries: StoredDriveDirectoryEntry[] = [];

  for (const def of AGREED_DRIVE_FOLDERS) {
    onProgress?.(def.name, ++step, totalSteps);
    const res = await ensureDriveFolder(
      accessToken,
      def.name,
      rootRes.folder.id,
      def.description
    );
    if (res.created) createdCount += 1;
    else reusedCount += 1;

    const subEntries: Array<{ name: string; folderId: string; webViewLink: string }> = [];
    if (def.subfolders && def.subfolders.length > 0) {
      for (const subName of def.subfolders) {
        onProgress?.(`${def.name} / ${subName}`, ++step, totalSteps);
        const subRes = await ensureDriveFolder(accessToken, subName, res.folder.id);
        if (subRes.created) createdCount += 1;
        else reusedCount += 1;
        subEntries.push({
          name: subRes.folder.name,
          folderId: subRes.folder.id,
          webViewLink:
            subRes.folder.webViewLink ||
            `https://drive.google.com/drive/folders/${subRes.folder.id}`,
        });
      }
    }

    entries.push({
      key: def.key,
      folderId: res.folder.id,
      name: res.folder.name,
      category: def.category,
      description: def.description,
      webViewLink:
        res.folder.webViewLink ||
        `https://drive.google.com/drive/folders/${res.folder.id}`,
      subfolders: subEntries,
    });
  }

  const snapshot: StoredDriveStructureSnapshot = {
    rootFolderId: rootRes.folder.id,
    rootName: rootRes.folder.name,
    rootWebViewLink:
      rootRes.folder.webViewLink ||
      `https://drive.google.com/drive/folders/${rootRes.folder.id}`,
    updatedAt: new Date().toISOString(),
    folders: entries,
  };
  saveDriveStructureSnapshot(snapshot);

  return { snapshot, createdCount, reusedCount };
}

export async function listDriveFolderContents(
  accessToken: string,
  folderId: string
): Promise<DriveFileEntry[]> {
  const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
  const params = new URLSearchParams({
    q,
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,shared,parents)',
    orderBy: 'folder,name',
    pageSize: '200',
  });
  const data = await driveFetchJson<{ files?: DriveFileEntry[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function searchDriveFiles(
  accessToken: string,
  queryText: string,
  parentFolderId?: string
): Promise<DriveFileEntry[]> {
  const escaped = escapeDriveQueryValue(queryText.trim());
  const parts = [`name contains '${escaped}'`, 'trashed = false'];
  if (parentFolderId) {
    parts.push(`'${escapeDriveQueryValue(parentFolderId)}' in parents`);
  }
  const params = new URLSearchParams({
    q: parts.join(' and '),
    fields:
      'files(id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,shared,parents)',
    orderBy: 'modifiedTime desc',
    pageSize: '100',
  });
  const data = await driveFetchJson<{ files?: DriveFileEntry[] }>(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    accessToken
  );
  return data.files || [];
}

export async function uploadFileToDriveFolder(
  accessToken: string,
  folderId: string,
  file: File
): Promise<DriveFileEntry> {
  const metadata = {
    name: file.name,
    parents: [folderId],
  };

  const form = new FormData();
  form.append(
    'metadata',
    new Blob([JSON.stringify(metadata)], { type: 'application/json' })
  );
  form.append('file', file);

  return driveFetchJson<DriveFileEntry>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink,webContentLink,shared,parents',
    accessToken,
    {
      method: 'POST',
      body: form,
    }
  );
}

export async function enableDriveAnyoneReadLink(
  accessToken: string,
  fileId: string
): Promise<string> {
  await driveFetchJson(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/permissions`,
    accessToken,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    }
  );
  const meta = await driveFetchJson<DriveFileEntry>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,webViewLink`,
    accessToken
  );
  return meta.webViewLink || `https://drive.google.com/file/d/${fileId}/view`;
}

export async function renameDriveEntry(
  accessToken: string,
  fileId: string,
  newName: string
): Promise<DriveFileEntry> {
  return driveFetchJson<DriveFileEntry>(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType,size,modifiedTime,webViewLink,shared`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    }
  );
}

export async function trashDriveEntry(
  accessToken: string,
  fileId: string
): Promise<void> {
  await driveFetchJson(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`,
    accessToken,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ trashed: true }),
    }
  );
}

export function isDriveFolder(entry: DriveFileEntry): boolean {
  return entry.mimeType === 'application/vnd.google-apps.folder';
}

export function formatDriveFileSize(sizeStr?: string): string {
  if (!sizeStr) return '—';
  const bytes = Number(sizeStr);
  if (!Number.isFinite(bytes) || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(2)} MB`;
}

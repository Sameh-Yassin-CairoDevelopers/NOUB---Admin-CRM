import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderCheck,
  FolderPlus,
  HardDrive,
  Image as ImageIcon,
  Link2,
  LogOut,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Share2,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AGREED_DRIVE_FOLDERS,
  createDriveFolder,
  DRIVE_ROOT_FOLDER_NAME,
  enableDriveAnyoneReadLink,
  ensureAgreedDriveStructure,
  formatDriveFileSize,
  getDriveAccessToken,
  getSavedDriveStructure,
  initGoogleDriveAuth,
  InsufficientDriveScopeError,
  isDriveFolder,
  listDriveFolderContents,
  renameDriveEntry,
  searchDriveFiles,
  signInWithGoogleDrive,
  signOutGoogleDrive,
  trashDriveEntry,
  uploadFileToDriveFolder,
  type DriveFileEntry,
  type StoredDriveStructureSnapshot,
} from '../lib/googleDriveService';

interface GoogleDriveWorkspaceProps {
  onInsertReferenceForTask?: (referenceText: string) => void;
  onSyncSnapshotToDms?: (folderName: string, folderLink: string, files: DriveFileEntry[]) => void;
}

type ConfirmModalState =
  | { kind: 'share'; entry: DriveFileEntry }
  | { kind: 'rename'; entry: DriveFileEntry; nextName: string }
  | { kind: 'trash'; entry: DriveFileEntry }
  | null;

export const GoogleDriveWorkspace: React.FC<GoogleDriveWorkspaceProps> = ({
  onInsertReferenceForTask,
  onSyncSnapshotToDms,
}) => {
  const [driveUser, setDriveUser] = useState<User | null>(null);
  const [needsAuth, setNeedsAuth] = useState<boolean>(true);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [scopeIssueDetected, setScopeIssueDetected] = useState<boolean>(false);

  const [structure, setStructure] = useState<StoredDriveStructureSnapshot | null>(() =>
    getSavedDriveStructure()
  );
  const [buildingTree, setBuildingTree] = useState(false);
  const [treeProgress, setTreeProgress] = useState<{ label: string; current: number; total: number } | null>(null);

  const [activeFolderId, setActiveFolderId] = useState<string | null>(
    () => getSavedDriveStructure()?.rootFolderId || null
  );
  const [breadcrumbs, setBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [entries, setEntries] = useState<DriveFileEntry[]>([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState(false);

  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [mutatingAction, setMutatingAction] = useState(false);

  useEffect(() => {
    try {
      const unsub = initGoogleDriveAuth(
        (user) => {
          setDriveUser(user);
          setNeedsAuth(false);
        },
        () => {
          setDriveUser(null);
          setNeedsAuth(true);
        }
      );
      return () => unsub();
    } catch {
      setDriveUser(null);
      setNeedsAuth(true);
      return undefined;
    }
  }, []);

  const handleDriveError = (err: unknown, fallbackText: string) => {
    const message = err instanceof Error ? err.message : fallbackText;
    if (
      err instanceof InsufficientDriveScopeError ||
      /insufficient.*scope/i.test(message)
    ) {
      setNeedsAuth(true);
      setScopeIssueDetected(true);
      setAuthError(
        err instanceof InsufficientDriveScopeError
          ? err.message
          : 'صلاحية الوصول إلى Google Drive غير مفعّلة في جلسة الدخول الحالية.'
      );
      setBanner(null);
      return;
    }
    setBanner({
      ok: false,
      text: message || fallbackText,
    });
  };

  const loadFolder = async (folderId: string, pushTrail?: { id: string; name: string }) => {
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setLoadingEntries(true);
    setAuthError(null);
    try {
      const list = await listDriveFolderContents(token, folderId);
      setEntries(list);
      setActiveFolderId(folderId);
      if (pushTrail) {
        setBreadcrumbs((prev) => {
          const idx = prev.findIndex((b) => b.id === pushTrail.id);
          if (idx >= 0) return prev.slice(0, idx + 1);
          return [...prev, pushTrail];
        });
      }
    } catch (err) {
      handleDriveError(err, 'تعذر قراءة محتويات المجلد من Google Drive.');
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleGoogleSignIn = async (forceAccountSelect = false) => {
    setIsSigningIn(true);
    setAuthError(null);
    setScopeIssueDetected(false);
    setBanner(null);
    try {
      const res = await signInWithGoogleDrive(forceAccountSelect);
      if (res) {
        setDriveUser(res.user);
        setNeedsAuth(false);
        setScopeIssueDetected(false);
        const saved = getSavedDriveStructure();
        if (saved?.rootFolderId) {
          setBreadcrumbs([{ id: saved.rootFolderId, name: saved.rootName }]);
          await loadFolder(saved.rootFolderId);
        }
      }
    } catch (err) {
      if (err instanceof InsufficientDriveScopeError) {
        setScopeIssueDetected(true);
        setNeedsAuth(true);
        setAuthError(err.message);
      } else {
        setAuthError(
          err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOutGoogleDrive();
    setDriveUser(null);
    setNeedsAuth(true);
    setScopeIssueDetected(false);
    setAuthError(null);
    setEntries([]);
  };

  const handleEnsureOfficialStructure = async () => {
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setBuildingTree(true);
    setBanner(null);
    try {
      const res = await ensureAgreedDriveStructure(token, (label, current, total) => {
        setTreeProgress({ label, current, total });
      });
      setStructure(res.snapshot);
      setBreadcrumbs([{ id: res.snapshot.rootFolderId, name: res.snapshot.rootName }]);
      await loadFolder(res.snapshot.rootFolderId);
      setBanner({
        ok: true,
        text: `تم تجهيز هيكل Google Drive بنجاح (تم إنشاء ${res.createdCount} مجلدات جديدة وتأكيد ${res.reusedCount} مجلدات قائمة).`,
      });
    } catch (err) {
      handleDriveError(err, 'حدث خطأ أثناء إنشاء هيكل المجلدات.');
    } finally {
      setBuildingTree(false);
      setTreeProgress(null);
    }
  };

  const handleSelectDirectoryFolder = async (
    folderId: string,
    folderName: string,
    parentTrail?: { id: string; name: string }
  ) => {
    if (!structure) return;
    const trail: Array<{ id: string; name: string }> = [
      { id: structure.rootFolderId, name: structure.rootName },
    ];
    if (parentTrail && parentTrail.id !== structure.rootFolderId) {
      trail.push(parentTrail);
    }
    if (folderId !== structure.rootFolderId) {
      trail.push({ id: folderId, name: folderName });
    }
    setBreadcrumbs(trail);
    await loadFolder(folderId);
  };

  const handleCreateCustomFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !activeFolderId) return;
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setCreatingFolder(true);
    try {
      const created = await createDriveFolder(token, newFolderName.trim(), activeFolderId);
      setNewFolderName('');
      await loadFolder(activeFolderId);
      setBanner({
        ok: true,
        text: `تم إنشاء المجلد "${created.name}" داخل المسار الحالي.`,
      });
    } catch (err) {
      handleDriveError(err, 'تعذر إنشاء المجلد.');
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0 || !activeFolderId) return;
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    setUploadingFiles(true);
    setBanner(null);
    try {
      for (const file of files) {
        await uploadFileToDriveFolder(token, activeFolderId, file);
      }
      await loadFolder(activeFolderId);
      setBanner({
        ok: true,
        text: `تم رفع ${files.length} ملف(ات) مباشرة إلى مجلد Google Drive المحدد.`,
      });
    } catch (err) {
      handleDriveError(err, 'تعذر رفع الملفات إلى Google Drive.');
    } finally {
      setUploadingFiles(false);
    }
  };

  const handleSearchInFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      return;
    }
    if (!searchQuery.trim()) {
      if (activeFolderId) await loadFolder(activeFolderId);
      return;
    }
    setLoadingEntries(true);
    try {
      const results = await searchDriveFiles(token, searchQuery, activeFolderId || undefined);
      setEntries(results);
    } catch (err) {
      handleDriveError(err, 'تعذر البحث في Google Drive.');
    } finally {
      setLoadingEntries(false);
    }
  };

  const handleCopyLink = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleExecuteConfirmedAction = async () => {
    if (!confirmModal) return;
    const token = await getDriveAccessToken();
    if (!token) {
      setNeedsAuth(true);
      setConfirmModal(null);
      return;
    }
    setMutatingAction(true);
    try {
      if (confirmModal.kind === 'share') {
        const shareUrl = await enableDriveAnyoneReadLink(token, confirmModal.entry.id);
        await navigator.clipboard.writeText(shareUrl);
        if (activeFolderId) await loadFolder(activeFolderId);
        setBanner({
          ok: true,
          text: `تم تفعيل رابط المشاركة للقراءة لـ "${confirmModal.entry.name}" ونسخه للحافظة.`,
        });
      } else if (confirmModal.kind === 'rename') {
        if (confirmModal.nextName.trim()) {
          await renameDriveEntry(token, confirmModal.entry.id, confirmModal.nextName.trim());
          if (activeFolderId) await loadFolder(activeFolderId);
          setBanner({
            ok: true,
            text: `تمت إعادة تسمية "${confirmModal.entry.name}" إلى "${confirmModal.nextName.trim()}".`,
          });
        }
      } else if (confirmModal.kind === 'trash') {
        await trashDriveEntry(token, confirmModal.entry.id);
        if (activeFolderId) await loadFolder(activeFolderId);
        setBanner({
          ok: true,
          text: `تم نقل "${confirmModal.entry.name}" إلى سلة مهملات Google Drive.`,
        });
      }
      setConfirmModal(null);
    } catch (err) {
      setConfirmModal(null);
      handleDriveError(err, 'تعذر تنفيذ العملية على Google Drive.');
    } finally {
      setMutatingAction(false);
    }
  };

  const inventoryStats = useMemo(() => {
    const foldersCount = entries.filter((e) => isDriveFolder(e)).length;
    const filesOnly = entries.filter((e) => !isDriveFolder(e));
    const totalBytes = filesOnly.reduce((acc, f) => acc + (Number(f.size) || 0), 0);
    const pdfCount = filesOnly.filter(
      (f) => f.mimeType.includes('pdf') || f.name.toLowerCase().endsWith('.pdf')
    ).length;
    const sheetCount = filesOnly.filter(
      (f) =>
        f.mimeType.includes('spreadsheet') ||
        f.mimeType.includes('excel') ||
        /\.(xlsx|xls|csv)$/i.test(f.name)
    ).length;
    return {
      total: entries.length,
      foldersCount,
      filesCount: filesOnly.length,
      pdfCount,
      sheetCount,
      totalSizeLabel: totalBytes > 0 ? formatDriveFileSize(String(totalBytes)) : '0 KB',
    };
  }, [entries]);

  const activeBreadcrumb = breadcrumbs[breadcrumbs.length - 1];
  const activeFolderUrl = activeFolderId
    ? `https://drive.google.com/drive/folders/${activeFolderId}`
    : structure?.rootWebViewLink;

  const handleCopyInventoryReport = async () => {
    const lines = [
      `تقرير حصر Google Drive — ${activeBreadcrumb?.name || DRIVE_ROOT_FOLDER_NAME}`,
      `الرابط: ${activeFolderUrl || ''}`,
      `إجمالي العناصر: ${inventoryStats.total} (${inventoryStats.foldersCount} مجلدات · ${inventoryStats.filesCount} ملفات · الحجم ${inventoryStats.totalSizeLabel})`,
      '----------------------------------------',
      ...entries.map(
        (e, i) =>
          `${i + 1}. ${isDriveFolder(e) ? '[مجلد]' : '[ملف]'} ${e.name}${
            !isDriveFolder(e) ? ` (${formatDriveFileSize(e.size)})` : ''
          } — ${e.webViewLink || ''}`
      ),
    ].join('\n');
    await navigator.clipboard.writeText(lines);
    setBanner({
      ok: true,
      text: 'تم نسخ تقرير الحصر التفصيلي مع الروابط للحافظة لمشاركته فوراً.',
    });
  };

  const getFileIcon = (entry: DriveFileEntry) => {
    if (isDriveFolder(entry)) return <Folder className="w-4 h-4 text-[var(--app-gold)] shrink-0" />;
    if (entry.mimeType.includes('image')) return <ImageIcon className="w-4 h-4 text-[var(--app-accent)] shrink-0" />;
    if (
      entry.mimeType.includes('spreadsheet') ||
      entry.mimeType.includes('excel') ||
      /\.(xlsx|xls|csv)$/i.test(entry.name)
    ) {
      return <FileSpreadsheet className="w-4 h-4 text-[var(--app-success)] shrink-0" />;
    }
    return <FileText className="w-4 h-4 text-[var(--app-danger)] shrink-0" />;
  };

  return (
    <div className="space-y-5">
      {/* Connection Header Card */}
      <div className="card-2027 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-[var(--app-sidebar)] text-[var(--app-gold)] border border-[var(--app-border-strong)] shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--app-heading,var(--app-text))]">
                هيكل أرشيف الشركة على Google Drive ({AGREED_DRIVE_FOLDERS.length} مجلدات رئيسية)
              </h3>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                إنشاء وتنظيم مجلدات الإدارات والمشاريع والفواتير والعقود، ورفع الملفات وحصرها ومشاركة روابطها مباشرة مع الفريق.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {needsAuth ? (
              <button
                type="button"
                onClick={() => handleGoogleSignIn(true)}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2.5 px-4 py-2 rounded-lg bg-white text-[#1f1f1f] border border-[#747775] hover:shadow-md text-xs font-semibold cursor-pointer transition-shadow"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                </svg>
                <span>{isSigningIn ? 'جاري الاتصال بـ Google...' : 'Sign in with Google'}</span>
              </button>
            ) : (
              <>
                <div className="px-3 py-1.5 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[var(--app-success)] shrink-0" />
                  <span className="font-semibold text-[var(--app-heading,var(--app-text))]" dir="ltr">
                    {driveUser?.email || 'متصل بـ Google Drive'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleEnsureOfficialStructure}
                  disabled={buildingTree}
                  className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
                >
                  <FolderCheck className={`w-4 h-4 ${buildingTree ? 'animate-pulse' : ''}`} />
                  <span>
                    {buildingTree
                      ? 'جاري إنشاء وتهيئة المجلدات...'
                      : structure
                        ? 'تحديث وتأكيد هيكل المجلدات الرسمي'
                        : 'إنشاء هيكل المجلدات الرسمي على Drive'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-muted)] hover:text-[var(--app-danger)] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>فصل الحساب</span>
                </button>
              </>
            )}
          </div>
        </div>

        {authError && (
          <div className="p-3.5 rounded-xl border border-[var(--app-danger)] bg-red-500/10 text-xs text-[var(--app-danger)] space-y-2.5">
            <div className="flex items-start gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
            {scopeIssueDetected && (
              <div className="pr-6 space-y-2 text-[var(--app-heading,var(--app-text))] font-normal leading-relaxed">
                <p className="font-semibold">خطوات تفعيل الصلاحية داخل نافذة Google:</p>
                <ol className="list-decimal pr-5 space-y-1 text-[11px]">
                  <li>اضغط على الزر أدناه لإعادة فتح نافذة موافقة Google.</li>
                  <li>إذا ظهر تنبيه «لم يتم التحقق من هذا التطبيق»، اختر «إعدادات متقدمة (Advanced)» ثم «الانتقال».</li>
                  <li>في شاشة الصلاحيات، تأكد من وضع علامة ✓ داخل المربع بجانب صلاحية <strong>Google Drive</strong> ثم اضغط «متابعة (Continue)».</li>
                </ol>
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleGoogleSignIn(false)}
                    disabled={isSigningIn}
                    className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isSigningIn ? 'animate-spin' : ''}`} />
                    <span>{isSigningIn ? 'جاري فتح نافذة Google...' : 'إعادة الربط ومنح صلاحية Google Drive الآن'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {treeProgress && (
          <div className="p-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-2)] text-xs space-y-1.5">
            <div className="flex items-center justify-between font-semibold">
              <span>جاري إنشاء/تأكيد: {treeProgress.label}</span>
              <span className="font-mono tabular-nums">
                {treeProgress.current} / {treeProgress.total}
              </span>
            </div>
            <div className="h-2 rounded-full bg-[var(--app-surface)] overflow-hidden">
              <div
                className="h-full bg-[var(--app-success)] transition-all"
                style={{ width: `${Math.round((treeProgress.current / treeProgress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`p-3 rounded-lg border text-xs font-semibold flex items-center gap-2 ${
              banner.ok
                ? 'border-[var(--app-success)] bg-emerald-500/10 text-[var(--app-success)]'
                : 'border-[var(--app-danger)] bg-red-500/10 text-[var(--app-danger)]'
            }`}
          >
            {banner.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
        )}
      </div>

      {/* Agreed Folder Blueprint Preview when not yet initialized */}
      {(!structure || needsAuth) && (
        <div className="card-2027 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--app-border)] pb-3">
            <div>
              <h4 className="text-sm font-bold text-[var(--app-heading,var(--app-text))]">
                مخطط المجلدات الرسمي المتفق عليه داخل ({DRIVE_ROOT_FOLDER_NAME})
              </h4>
              <p className="text-xs text-[var(--app-muted)] mt-0.5">
                {needsAuth
                  ? 'اضغط على زر "Sign in with Google" بالأعلى للمصادقة ثم إنشاء هذا الهيكل مباشرة على حسابك في Google Drive.'
                  : 'اضغط على "إنشاء هيكل المجلدات الرسمي على Drive" لإنشاء كل هذه المجلدات وتفريعاتها تلقائياً.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {AGREED_DRIVE_FOLDERS.map((def) => (
              <div
                key={def.key}
                className="p-3.5 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Folder className="w-4 h-4 text-[var(--app-gold)] shrink-0" />
                    <span className="text-xs font-bold font-mono truncate text-[var(--app-heading,var(--app-text))]" dir="ltr">
                      {def.name}
                    </span>
                  </div>
                  <span className="text-[10px] font-semibold text-[var(--app-accent)] shrink-0">
                    {def.category}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--app-muted)] leading-relaxed">{def.description}</p>
                {def.subfolders && def.subfolders.length > 0 && (
                  <p className="text-[10px] text-[var(--app-heading,var(--app-text))] font-semibold pt-1 border-t border-[var(--app-border)]">
                    فرعيات: {def.subfolders.join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Google Drive Explorer + Folder/Invoice Inventory */}
      {!needsAuth && structure && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Right Pane: Agreed Official Folder Directory */}
          <div className="lg:col-span-4 card-2027 overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Folder className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                <span className="text-xs font-bold truncate text-[var(--app-heading,var(--app-text))]">
                  شجرة المجلدات الرسمية ({structure.folders.length})
                </span>
              </div>
              <a
                href={structure.rootWebViewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--app-accent)] hover:underline shrink-0"
              >
                <span>فتح الجذر</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="divide-y divide-[var(--app-border)] max-h-[620px] overflow-y-auto">
              <button
                type="button"
                onClick={() =>
                  handleSelectDirectoryFolder(structure.rootFolderId, structure.rootName)
                }
                className={`w-full px-4 py-2.5 text-right flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                  activeFolderId === structure.rootFolderId
                    ? 'bg-[var(--app-surface-2)] font-bold text-[var(--app-heading,var(--app-text))]'
                    : 'hover:bg-[var(--app-surface-2)]/50'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <HardDrive className="w-4 h-4 text-[var(--app-accent)] shrink-0" />
                  <span className="truncate">{structure.rootName}</span>
                </span>
              </button>

              {structure.folders.map((folder) => {
                const isSelected = activeFolderId === folder.folderId;
                const isInvoicesOnly = folder.key === 'invoices_only';
                return (
                  <div key={folder.folderId} className="py-1">
                    <div
                      className={`px-4 py-2 flex items-center justify-between gap-2 transition-colors ${
                        isSelected
                          ? 'bg-[var(--app-surface-2)] font-bold'
                          : 'hover:bg-[var(--app-surface-2)]/40'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectDirectoryFolder(folder.folderId, folder.name)
                        }
                        className="flex-1 text-right flex items-start gap-2 min-w-0 cursor-pointer"
                      >
                        {isInvoicesOnly ? (
                          <Receipt className="w-4 h-4 text-[var(--app-success)] shrink-0 mt-0.5" />
                        ) : (
                          <Folder className="w-4 h-4 text-[var(--app-gold)] shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))] truncate" dir="ltr">
                            {folder.name}
                          </p>
                          <p className="text-[10px] text-[var(--app-muted)] truncate">
                            {folder.category}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopyLink(folder.folderId, folder.webViewLink)}
                          title="نسخ رابط المجلد للمشاركة"
                          className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface)] cursor-pointer"
                        >
                          {copiedId === folder.folderId ? (
                            <Check className="w-3 h-3 text-[var(--app-success)]" />
                          ) : (
                            <Copy className="w-3 h-3 text-[var(--app-muted)]" />
                          )}
                        </button>
                        {onInsertReferenceForTask && (
                          <button
                            type="button"
                            onClick={() =>
                              onInsertReferenceForTask(
                                `📁 مجلد Google Drive (${folder.name}): ${folder.webViewLink}`
                              )
                            }
                            title="توجيه مهمة مرتبطة بهذا المجلد"
                            className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface)] cursor-pointer"
                          >
                            <Send className="w-3 h-3 text-[var(--app-accent)]" />
                          </button>
                        )}
                      </div>
                    </div>

                    {folder.subfolders && folder.subfolders.length > 0 && (
                      <div className="pr-8 pl-3 pb-1.5 space-y-1">
                        {folder.subfolders.map((sub) => (
                          <button
                            key={sub.folderId}
                            type="button"
                            onClick={() =>
                              handleSelectDirectoryFolder(sub.folderId, sub.name, {
                                id: folder.folderId,
                                name: folder.name,
                              })
                            }
                            className={`w-full text-right px-2.5 py-1 rounded-md text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                              activeFolderId === sub.folderId
                                ? 'bg-[var(--app-success)] text-[var(--ivory-sand)] font-bold'
                                : 'text-[var(--app-muted)] hover:bg-[var(--app-surface-2)]/60 hover:text-[var(--app-heading,var(--app-text))]'
                            }`}
                          >
                            <span className="truncate">↳ {sub.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Left Pane: Folder Contents, Upload, Inventory/Audit & Share */}
          <div className="lg:col-span-8 space-y-4">
            {/* Inventory Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="royal-kpi-card royal-kpi-blue">
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                      إجمالي العناصر
                    </span>
                    <HardDrive className="w-4 h-4 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
                    {inventoryStats.total}
                  </p>
                </div>
                <div className="royal-kpi-bar" />
              </div>

              <div className="royal-kpi-card royal-kpi-green">
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                      ملفات مرفوعة (PDF/جداول)
                    </span>
                    <FileText className="w-4 h-4 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
                    {inventoryStats.filesCount}
                  </p>
                </div>
                <div className="royal-kpi-bar" />
              </div>

              <div className="royal-kpi-card royal-kpi-sand">
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                      المجلدات الفرعية
                    </span>
                    <Folder className="w-4 h-4 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value">
                    {inventoryStats.foldersCount}
                  </p>
                </div>
                <div className="royal-kpi-bar" />
              </div>

              <div className="royal-kpi-card royal-kpi-blue">
                <div className="p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[var(--app-heading,var(--app-text))]">
                      حجم الحصر الحالي
                    </span>
                    <ClipboardCheck className="w-4 h-4 royal-kpi-icon shrink-0" />
                  </div>
                  <p className="text-xl font-extrabold font-mono tabular-nums mt-1 royal-kpi-value" dir="ltr">
                    {inventoryStats.totalSizeLabel}
                  </p>
                </div>
                <div className="royal-kpi-bar" />
              </div>
            </div>

            {/* Explorer Controls Card */}
            <div className="card-2027 p-4 space-y-3">
              {/* Breadcrumbs + Actions */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--app-border)]">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  {breadcrumbs.map((bc, idx) => (
                    <React.Fragment key={bc.id}>
                      {idx > 0 && <span className="text-[var(--app-muted)]">/</span>}
                      <button
                        type="button"
                        onClick={() => loadFolder(bc.id, bc)}
                        className={`px-2 py-1 rounded cursor-pointer ${
                          idx === breadcrumbs.length - 1
                            ? 'bg-[var(--app-surface-2)] text-[var(--app-heading,var(--app-text))] font-bold'
                            : 'text-[var(--app-accent)] hover:underline'
                        }`}
                      >
                        {bc.name}
                      </button>
                    </React.Fragment>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {activeFolderUrl && (
                    <a
                      href={activeFolderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold text-[var(--app-accent)] hover:bg-[var(--app-surface-2)]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح في Google Drive</span>
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyInventoryReport}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold hover:bg-[var(--app-surface-2)] cursor-pointer"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-[var(--app-success)]" />
                    <span>نسخ تقرير الحصر</span>
                  </button>
                  {onSyncSnapshotToDms && activeFolderUrl && entries.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        onSyncSnapshotToDms(
                          activeBreadcrumb?.name || DRIVE_ROOT_FOLDER_NAME,
                          activeFolderUrl,
                          entries
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold hover:bg-[var(--app-surface-2)] cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                      <span>توثيق الحصر في DMS</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => activeFolderId && loadFolder(activeFolderId)}
                    className="p-1.5 rounded-lg border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                    title="تحديث المحتوى"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingEntries ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Search, New Subfolder & Upload Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <form onSubmit={handleSearchInFolder} className="flex items-center gap-1.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="بحث بالملفات داخل المجلد..."
                      className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs w-52"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold hover:bg-[var(--app-surface-2)] cursor-pointer"
                  >
                    بحث
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2">
                  <form onSubmit={handleCreateCustomFolder} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="اسم مجلد فرعي جديد..."
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs w-40"
                    />
                    <button
                      type="submit"
                      disabled={creatingFolder || !newFolderName.trim()}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold hover:bg-[var(--app-surface-2)] disabled:opacity-50 cursor-pointer"
                    >
                      <FolderPlus className="w-3.5 h-3.5 text-[var(--app-gold)]" />
                      <span>إضافة مجلد</span>
                    </button>
                  </form>

                  <label className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingFiles ? 'جاري الرفع...' : 'رفع ملفات لهذا المجلد'}</span>
                    <input
                      type="file"
                      multiple
                      disabled={uploadingFiles}
                      onChange={handleUploadFiles}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Files & Folders Table */}
              <div className="overflow-x-auto border border-[var(--app-border)] rounded-xl">
                <table className="w-full text-right ui-table-compact">
                  <thead>
                    <tr className="border-b border-[var(--app-border)]">
                      <th>الاسم</th>
                      <th>النوع</th>
                      <th>الحجم</th>
                      <th>آخر تعديل</th>
                      <th>الإجراءات والمشاركة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {loadingEntries ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[var(--app-muted)]">
                          جاري تحميل الملفات من Google Drive...
                        </td>
                      </tr>
                    ) : entries.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-xs text-[var(--app-muted)]">
                          هذا المجلد فارغ حالياً — يمكنك رفع ملفات مباشرة هنا أو عبر Google Drive ثم الضغط على تحديث.
                        </td>
                      </tr>
                    ) : (
                      entries.map((entry) => {
                        const folder = isDriveFolder(entry);
                        const directUrl =
                          entry.webViewLink ||
                          (folder
                            ? `https://drive.google.com/drive/folders/${entry.id}`
                            : `https://drive.google.com/file/d/${entry.id}/view`);
                        return (
                          <tr key={entry.id} className="hover:bg-[var(--app-surface-2)]/40">
                            <td className="max-w-[260px]">
                              {folder ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    loadFolder(entry.id, { id: entry.id, name: entry.name })
                                  }
                                  className="inline-flex items-center gap-2 font-bold text-[var(--app-heading,var(--app-text))] hover:text-[var(--app-accent)] cursor-pointer truncate max-w-full"
                                >
                                  {getFileIcon(entry)}
                                  <span className="truncate">{entry.name}</span>
                                </button>
                              ) : (
                                <a
                                  href={directUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-2 font-semibold text-[var(--app-heading,var(--app-text))] hover:text-[var(--app-accent)] truncate max-w-full"
                                >
                                  {getFileIcon(entry)}
                                  <span className="truncate">{entry.name}</span>
                                </a>
                              )}
                            </td>
                            <td className="text-[var(--app-muted)]">
                              {folder
                                ? 'مجلد'
                                : entry.mimeType.includes('pdf')
                                  ? 'PDF'
                                  : entry.mimeType.includes('spreadsheet') || entry.mimeType.includes('excel')
                                    ? 'جدول بيانات'
                                    : entry.mimeType.includes('image')
                                      ? 'صورة'
                                      : 'ملف'}
                            </td>
                            <td className="font-mono tabular-nums" dir="ltr">
                              {folder ? '—' : formatDriveFileSize(entry.size)}
                            </td>
                            <td className="font-mono tabular-nums text-[var(--app-muted)]" dir="ltr">
                              {entry.modifiedTime ? entry.modifiedTime.slice(0, 10) : '—'}
                            </td>
                            <td>
                              <div className="flex items-center gap-1">
                                <a
                                  href={directUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="فتح في Google Drive"
                                  className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-accent)]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(entry.id, directUrl)}
                                  title="نسخ الرابط المباشر"
                                  className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                                >
                                  {copiedId === entry.id ? (
                                    <Check className="w-3.5 h-3.5 text-[var(--app-success)]" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmModal({ kind: 'share', entry })}
                                  title="تفعيل رابط مشاركة عام للقراءة"
                                  className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-success)] cursor-pointer"
                                >
                                  <Share2 className="w-3.5 h-3.5" />
                                </button>
                                {onInsertReferenceForTask && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onInsertReferenceForTask(
                                        `${folder ? '📁 مجلد' : '📄 ملف'} Google Drive (${entry.name}): ${directUrl}`
                                      )
                                    }
                                    title="توجيه مهمة لهذا المجلد/الملف"
                                    className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-accent)] cursor-pointer"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmModal({
                                      kind: 'rename',
                                      entry,
                                      nextName: entry.name,
                                    })
                                  }
                                  title="إعادة تسمية"
                                  className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmModal({ kind: 'trash', entry })}
                                  title="نقل إلى سلة المهملات"
                                  className="p-1.5 rounded border border-[var(--app-border)] hover:bg-[var(--app-surface-2)] text-[var(--app-danger)] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Explicit User Confirmation Dialog for Mutating/Destructive Google Drive Actions */}
      {confirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md card-2027 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start gap-3">
              <div
                className={`p-2 rounded-lg shrink-0 ${
                  confirmModal.kind === 'trash'
                    ? 'bg-red-500/15 text-[var(--app-danger)]'
                    : 'bg-emerald-500/15 text-[var(--app-success)]'
                }`}
              >
                {confirmModal.kind === 'trash' ? (
                  <Trash2 className="w-5 h-5" />
                ) : confirmModal.kind === 'share' ? (
                  <Share2 className="w-5 h-5" />
                ) : (
                  <Edit3 className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 space-y-1">
                <h4 className="text-sm font-bold text-[var(--app-heading,var(--app-text))]">
                  {confirmModal.kind === 'trash'
                    ? 'تأكيد نقل عنصر إلى سلة المهملات في Google Drive'
                    : confirmModal.kind === 'share'
                      ? 'تأكيد تفعيل رابط المشاركة للقراءة في Google Drive'
                      : 'تأكيد إعادة التسمية في Google Drive'}
                </h4>
                <p className="text-xs text-[var(--app-muted)] leading-relaxed">
                  {confirmModal.kind === 'trash'
                    ? `هل أنت متأكد من نقل "${confirmModal.entry.name}" إلى سلة المهملات على Google Drive؟`
                    : confirmModal.kind === 'share'
                      ? `سيتم منح صلاحية القراءة لأي شخص لديه الرابط لـ "${confirmModal.entry.name}" حتى تتمكن من مشاركته مع الفريق.`
                      : `أدخل الاسم الجديد لـ "${confirmModal.entry.name}" على Google Drive:`}
                </p>
              </div>
            </div>

            {confirmModal.kind === 'rename' && (
              <input
                type="text"
                value={confirmModal.nextName}
                onChange={(e) =>
                  setConfirmModal({ ...confirmModal, nextName: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] text-xs"
              />
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={mutatingAction}
                onClick={() => setConfirmModal(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={
                  mutatingAction ||
                  (confirmModal.kind === 'rename' && !confirmModal.nextName.trim())
                }
                onClick={handleExecuteConfirmedAction}
                className={`px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer disabled:opacity-50 ${
                  confirmModal.kind === 'trash'
                    ? 'bg-[var(--app-danger)]'
                    : 'bg-[var(--app-success)]'
                }`}
              >
                {mutatingAction
                  ? 'جاري التنفيذ...'
                  : confirmModal.kind === 'trash'
                    ? 'تأكيد النقل للسلة'
                    : confirmModal.kind === 'share'
                      ? 'تأكيد تفعيل الرابط'
                      : 'حفظ الاسم الجديد'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

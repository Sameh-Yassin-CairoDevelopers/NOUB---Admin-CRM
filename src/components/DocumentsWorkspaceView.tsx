import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  FolderOpen,
  HardDrive,
  History,
  Lock,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { normalizeDepartmentName, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  getDocumentsLocal,
  loadDocuments,
  logDocumentAccess,
  saveDocument,
  toggleDocumentArchive,
} from '../lib/dataService';
import { isDriveFolder, formatDriveFileSize, type DriveFileEntry } from '../lib/googleDriveService';
import { GoogleDriveWorkspace } from './GoogleDriveWorkspace';
import type {
  AppUserAccount,
  DocumentConfidentiality,
  DocumentItem,
} from '../types/crm';

interface DocumentsWorkspaceViewProps {
  currentUser: AppUserAccount;
  canAdd: boolean;
  canEdit: boolean;
  canExport: boolean;
  onNavigateToTaskWithRef?: (refText: string) => void;
}

const CATEGORIES: DocumentItem['category'][] = [
  'عقد',
  'ترخيص',
  'فاتورة',
  'مذكرة داخلية',
  'خطاب رسمي',
  'ملف فني',
  'مستند مالي',
];

const DEPARTMENTS = [
  'الإدارة التنفيذية',
  'إدارة التكنولوجيا',
  'إدارة العمليات',
  'الإدارة المالية',
  'الشؤون القانونية',
  'خدمة العملاء',
  'التسويق والدعاية',
  'المبيعات والشراكات',
  'الموارد البشرية',
  'الجودة ومراقبة الأداء',
];

const CONFIDENTIALITY_LEVELS: DocumentConfidentiality[] = [
  'عام داخلي',
  'مقيد بالقسم',
  'سري إداري',
  'سري للغاية',
];

export const DocumentsWorkspaceView: React.FC<DocumentsWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
  onNavigateToTaskWithRef,
}) => {
  const [workspaceTab, setWorkspaceTab] = useState<'drive' | 'dms'>('drive');
  const [dmsSyncBanner, setDmsSyncBanner] = useState<string | null>(null);
  const [docs, setDocs] = useState<DocumentItem[]>(() => getDocumentsLocal());
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('الكل');
  const [catFilter, setCatFilter] = useState('الكل');
  const [showArchived, setShowArchived] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);

  // Upload form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentItem['category']>('مذكرة داخلية');
  const [department, setDepartment] = useState(
    normalizeDepartmentName(currentUser.department) || DEPARTMENTS[1]
  );
  const [confidentiality, setConfidentiality] = useState<DocumentConfidentiality>('مقيد بالقسم');
  const [linkedEntityType, setLinkedEntityType] =
    useState<NonNullable<DocumentItem['linkedEntityType']>>('none');
  const [linkedEntityRef, setLinkedEntityRef] = useState('');
  const [contentPreview, setContentPreview] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploadedMime, setUploadedMime] = useState('text/plain');
  const [uploadedSize, setUploadedSize] = useState('—');
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadDocuments().then((loaded) => {
      if (mounted) setDocs(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return docs.filter((d) => {
      if (d.archived !== showArchived) return false;
      if (deptFilter !== 'الكل' && d.department !== deptFilter) return false;
      if (catFilter !== 'الكل' && d.category !== catFilter) return false;
      if (q) {
        const hay = `${d.docCode} ${d.title} ${d.department} ${d.fileName} ${d.linkedEntityRef || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docs, search, deptFilter, catFilter, showArchived]);

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || filteredDocs[0] || null,
    [docs, selectedDocId, filteredDocs]
  );

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    setUploadedMime(file.type || 'application/octet-stream');
    const kb = Math.max(1, Math.round(file.size / 1024));
    setUploadedSize(kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`);
    if (!title.trim()) {
      setTitle(file.name.replace(/\.[^/.]+$/, ''));
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNewDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const now = new Date().toISOString();
    const seq = String(docs.length + 1).padStart(3, '0');
    const newDoc: DocumentItem = {
      id: `doc-${Date.now()}`,
      docCode: `DMS-2026-${seq}`,
      title: title.trim(),
      category,
      department,
      linkedEntityType,
      linkedEntityRef: linkedEntityRef.trim() || undefined,
      confidentiality,
      version: 1,
      fileName: uploadedFileName || `${title.trim().replace(/\s+/g, '_')}.txt`,
      mimeType: uploadedMime,
      fileSizeLabel: uploadedSize,
      contentPreview: contentPreview.trim() || 'مستند مرفوع ومؤرشف داخل مركز الوثائق.',
      dataUrl: uploadedDataUrl,
      uploadedBy: stripJobTitleSuffix(currentUser.displayLabel),
      uploadedAt: now,
      updatedAt: now,
      archived: false,
      accessLog: [
        {
          id: `dlog-${Date.now()}`,
          actorName: stripJobTitleSuffix(currentUser.displayLabel),
          action: 'رفع',
          at: now,
        },
      ],
    };
    const next = await saveDocument(newDoc);
    setDocs(next);
    setSelectedDocId(newDoc.id);
    setTitle('');
    setLinkedEntityRef('');
    setContentPreview('');
    setUploadedFileName('');
    setUploadedDataUrl(undefined);
    setShowUploadForm(false);
    setSaving(false);
  };

  const handleInspectDoc = async (doc: DocumentItem) => {
    setSelectedDocId(doc.id);
    const next = await logDocumentAccess(doc.id, {
      actorName: stripJobTitleSuffix(currentUser.displayLabel),
      action: 'معاينة',
    });
    setDocs(next);
  };

  const handleDownloadDoc = async (doc: DocumentItem) => {
    const next = await logDocumentAccess(doc.id, {
      actorName: stripJobTitleSuffix(currentUser.displayLabel),
      action: 'تحميل',
    });
    setDocs(next);

    if (doc.dataUrl) {
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = doc.fileName;
      a.click();
      return;
    }

    const content = [
      `كود المستند: ${doc.docCode}`,
      `العنوان: ${doc.title}`,
      `التصنيف: ${doc.category} · الإدارة: ${doc.department}`,
      `مستوى السرية: ${doc.confidentiality} · الإصدار: v${doc.version}`,
      `رافع الملف: ${doc.uploadedBy}`,
      `الارتباط: ${doc.linkedEntityType || 'عام'} ${doc.linkedEntityRef || ''}`,
      '----------------------------------------',
      doc.contentPreview || '',
    ].join('\n');
    const blob = new Blob(['\ufeff' + content], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.docCode}_v${doc.version}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleBumpVersion = async (doc: DocumentItem) => {
    if (!canEdit) return;
    const now = new Date().toISOString();
    const updated: DocumentItem = {
      ...doc,
      version: doc.version + 1,
      updatedAt: now,
      accessLog: [
        {
          id: `dlog-${Date.now()}`,
          actorName: stripJobTitleSuffix(currentUser.displayLabel),
          action: 'تعديل إصدار' as const,
          at: now,
        },
        ...(doc.accessLog || []),
      ].slice(0, 50),
    };
    const next = await saveDocument(updated);
    setDocs(next);
  };

  const handleToggleArchive = async (doc: DocumentItem) => {
    if (!canEdit) return;
    const next = await toggleDocumentArchive(doc.id, !doc.archived, stripJobTitleSuffix(currentUser.displayLabel));
    setDocs(next);
  };

  const handleSyncDriveSnapshotToDms = async (
    folderName: string,
    folderLink: string,
    files: DriveFileEntry[]
  ) => {
    const now = new Date().toISOString();
    const seq = String(docs.length + 1).padStart(3, '0');
    const isInvoices = folderName.includes('الفواتير');
    const summaryLines = files
      .slice(0, 40)
      .map(
        (f, i) =>
          `${i + 1}. ${isDriveFolder(f) ? '[مجلد]' : '[ملف]'} ${f.name}${
            !isDriveFolder(f) ? ` (${formatDriveFileSize(f.size)})` : ''
          }`
      )
      .join('\n');

    const snapshotDoc: DocumentItem = {
      id: `doc-drv-${Date.now()}`,
      docCode: `DMS-DRV-${seq}`,
      title: `حصر Google Drive — ${folderName}`,
      category: isInvoices ? 'فاتورة' : 'ملف فني',
      department: isInvoices ? 'الإدارة المالية' : 'إدارة التكنولوجيا',
      linkedEntityType: isInvoices ? 'invoice' : 'none',
      linkedEntityRef: folderLink,
      confidentiality: 'مقيد بالقسم',
      version: 1,
      fileName: `${folderName}_inventory.txt`,
      mimeType: 'text/plain',
      fileSizeLabel: `${files.length} عنصر`,
      contentPreview: `رابط المجلد على Google Drive:\n${folderLink}\n\nقائمة المحتويات (${files.length}):\n${summaryLines}`,
      uploadedBy: stripJobTitleSuffix(currentUser.displayLabel),
      uploadedAt: now,
      updatedAt: now,
      archived: false,
      accessLog: [
        {
          id: `dlog-${Date.now()}`,
          actorName: stripJobTitleSuffix(currentUser.displayLabel),
          action: 'رفع',
          at: now,
        },
      ],
    };
    const next = await saveDocument(snapshotDoc);
    setDocs(next);
    setSelectedDocId(snapshotDoc.id);
    setDmsSyncBanner(`تم توثيق حصر مجلد "${folderName}" (${files.length} عنصر) داخل سجل الوثائق DMS بنجاح.`);
    setTimeout(() => setDmsSyncBanner(null), 4000);
  };

  return (
    <div className="space-y-5">
      {/* Top Royal Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar">
          <button
            type="button"
            onClick={() => setWorkspaceTab('drive')}
            className={`ui-tab-btn ${workspaceTab === 'drive' ? 'ui-tab-btn-active' : ''}`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>مجلدات وملفات Google Drive</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab('dms')}
            className={`ui-tab-btn ${workspaceTab === 'dms' ? 'ui-tab-btn-active' : ''}`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>سجل الوثائق الداخلي (DMS — {docs.filter((d) => !d.archived).length})</span>
          </button>
        </div>
      </div>

      {dmsSyncBanner && (
        <div className="p-3 rounded-lg border border-[var(--app-success)] bg-emerald-500/10 text-[var(--app-success)] text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{dmsSyncBanner}</span>
        </div>
      )}

      {workspaceTab === 'drive' ? (
        <GoogleDriveWorkspace
          onInsertReferenceForTask={onNavigateToTaskWithRef}
          onSyncSnapshotToDms={handleSyncDriveSnapshotToDms}
        />
      ) : (
        <>
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="royal-kpi-card royal-kpi-blue">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                الوثائق النشطة
              </p>
              <FolderOpen className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {docs.filter((d) => !d.archived).length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-red">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                وثائق سرية ومقيدة
              </p>
              <Lock className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {docs.filter((d) => d.confidentiality !== 'عام داخلي').length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-sand">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                في الأرشيف
              </p>
              <Archive className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {docs.filter((d) => d.archived).length}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
        <div className="royal-kpi-card royal-kpi-green">
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[var(--app-heading,var(--app-text))]">
                عمليات الاطلاع والتحميل
              </p>
              <Eye className="w-5 h-5 royal-kpi-icon shrink-0" />
            </div>
            <p className="text-2xl font-bold font-mono tabular-nums mt-1.5 royal-kpi-value">
              {docs.reduce((acc, d) => acc + (d.accessLog?.length || 0), 0)}
            </p>
          </div>
          <div className="royal-kpi-bar" />
        </div>
      </div>

      {/* Filter & Upload Bar */}
      <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالكود أو العنوان..."
              className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-52"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
          >
            <option value="الكل">كل الإدارات (10)</option>
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
          >
            <option value="الكل">كل التصنيفات</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowArchived((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
              showArchived
                ? 'border-[var(--app-accent)] bg-[var(--app-accent)] text-white'
                : 'border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-muted)]'
            }`}
          >
            {showArchived ? 'عرض المستندات النشطة' : 'عرض الأرشيف'}
          </button>
        </div>

        {canAdd && (
          <button
            type="button"
            onClick={() => setShowUploadForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>{showUploadForm ? 'إغلاق نموذج الرفع' : 'رفع وأرشفة مستند جديد'}</span>
          </button>
        )}
      </div>

      {/* Upload Form */}
      {showUploadForm && canAdd && (
        <form onSubmit={handleSaveNewDoc} className="card-2027 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Upload className="w-4 h-4 text-[var(--app-accent)]" />
              <span>إيداع مستند جديد في مركز الوثائق</span>
            </h3>
            <span className="text-[11px] text-[var(--app-muted)]">الرافع: {stripJobTitleSuffix(currentUser.displayLabel)}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">عنوان المستند *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="مثال: ملحق عقد شركة قيمة تك..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">التصنيف</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentItem['category'])}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">الإدارة المالكة</label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                {DEPARTMENTS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">درجة السرية</label>
              <select
                value={confidentiality}
                onChange={(e) => setConfidentiality(e.target.value as DocumentConfidentiality)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                {CONFIDENTIALITY_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">ربط بسجل بالنظام</label>
              <select
                value={linkedEntityType}
                onChange={(e) => setLinkedEntityType(e.target.value as NonNullable<DocumentItem['linkedEntityType']>)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                <option value="none">بدون ربط محدد</option>
                <option value="request">طلب اعتماد</option>
                <option value="task">مهمة</option>
                <option value="invoice">فاتورة</option>
                <option value="contract">عقد</option>
                <option value="project">تطبيق / مشروع</option>
                <option value="user">ملف موظف</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">رقم المرجع المرتبط</label>
              <input
                type="text"
                value={linkedEntityRef}
                onChange={(e) => setLinkedEntityRef(e.target.value)}
                placeholder="مثال: REQ-2026-001 أو رقم الفاتورة"
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                ملخص أو محتوى الوثيقة
              </label>
              <textarea
                rows={2}
                value={contentPreview}
                onChange={(e) => setContentPreview(e.target.value)}
                placeholder="ملخص تنفيذي لمحتوى الملف..."
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                إرفاق ملف من الجهاز (PDF / Word / Excel / صورة)
              </label>
              <input
                type="file"
                onChange={handleFileInput}
                className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              />
              {uploadedFileName && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono" dir="ltr">
                  {uploadedFileName} ({uploadedSize})
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
            >
              {saving ? 'جاري الحفظ...' : 'اعتماد الرفع والأرشفة'}
            </button>
          </div>
        </form>
      )}

      {/* Split Workspace: Documents List + Inspector & Audit Trail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-7 card-2027 overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--app-border)] bg-[var(--app-surface-2)] flex items-center justify-between">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FolderOpen className="w-4 h-4 text-[var(--app-accent)]" />
              <span>{showArchived ? 'الأرشيف' : 'سجل الوثائق النشط'} ({filteredDocs.length})</span>
            </h3>
          </div>
          <div className="divide-y divide-[var(--app-border)]">
            {filteredDocs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[var(--app-muted)]">لا توجد مستندات مطابقة للتصفية الحالية.</p>
            ) : (
              filteredDocs.map((doc) => {
                const isSelected = selectedDoc?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`p-4 transition-colors ${
                      isSelected ? 'bg-[var(--app-surface-2)]' : 'hover:bg-[var(--app-surface-2)]/50'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => handleInspectDoc(doc)}
                        className="text-right min-w-0 flex-1 cursor-pointer space-y-1"
                      >
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                          <span className="font-mono font-bold text-[var(--app-accent)]">{doc.docCode}</span>
                          <span>·</span>
                          <span className="font-semibold text-[var(--app-text)]">{doc.category}</span>
                          <span>·</span>
                          <span>{doc.department}</span>
                          <span>·</span>
                          <span className="font-mono">v{doc.version}</span>
                        </div>
                        <h4 className="text-sm font-bold text-[var(--app-text)]">{doc.title}</h4>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" />
                            {doc.confidentiality}
                          </span>
                          <span>·</span>
                          <span className="font-mono" dir="ltr">
                            {doc.fileName} ({doc.fileSizeLabel})
                          </span>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleInspectDoc(doc)}
                          title="معاينة وتسجيل اطلاع"
                          className="p-2 rounded-lg border border-[var(--app-border)] hover:bg-[var(--app-surface)] cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        {canExport && (
                          <button
                            type="button"
                            onClick={() => handleDownloadDoc(doc)}
                            title="تحميل المستند"
                            className="p-2 rounded-lg border border-[var(--app-border)] hover:bg-[var(--app-surface)] cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Selected Document Detail & Access Audit */}
        <div className="lg:col-span-5 card-2027 p-5 space-y-4">
          {!selectedDoc ? (
            <p className="text-xs text-[var(--app-muted)] text-center py-8">اختر مستنداً من القائمة لعرض تفاصيله وسجل الوصول.</p>
          ) : (
            <>
              <div className="border-b border-[var(--app-border)] pb-3 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono text-[var(--app-muted)]">
                  <span className="font-bold text-[var(--app-accent)]">{selectedDoc.docCode}</span>
                  <span>الإصدار v{selectedDoc.version}</span>
                </div>
                <h3 className="text-sm font-bold text-[var(--app-text)]">{selectedDoc.title}</h3>
                <p className="text-xs text-[var(--app-muted)]">
                  {selectedDoc.department} · {selectedDoc.category} · {selectedDoc.confidentiality}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs space-y-1.5">
                <p>
                  <span className="text-[var(--app-muted)]">رافع المستند: </span>
                  <strong>{stripJobTitleSuffix(selectedDoc.uploadedBy)}</strong>
                </p>
                <p>
                  <span className="text-[var(--app-muted)]">الارتباط بالنظام: </span>
                  <span className="font-mono">{selectedDoc.linkedEntityRef || 'عام'}</span>
                </p>
                {selectedDoc.contentPreview && (
                  <p className="pt-1 text-[var(--app-text)] leading-relaxed border-t border-[var(--app-border)]">
                    {selectedDoc.contentPreview}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {canExport && (
                  <button
                    type="button"
                    onClick={() => handleDownloadDoc(selectedDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل</span>
                  </button>
                )}
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleBumpVersion(selectedDoc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
                    >
                      <span>إصدار جديد (v{selectedDoc.version + 1})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleArchive(selectedDoc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
                    >
                      {selectedDoc.archived ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                      <span>{selectedDoc.archived ? 'استعادة من الأرشيف' : 'أرشفة'}</span>
                    </button>
                  </>
                )}
              </div>

              <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
                <h4 className="text-xs font-bold flex items-center gap-1.5 text-[var(--app-text)]">
                  <History className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                  <span>سجل الرقابة والوصول ({selectedDoc.accessLog?.length || 0})</span>
                </h4>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {(selectedDoc.accessLog || []).map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between gap-2 text-[11px] p-2 rounded-md bg-[var(--app-surface-2)]/60"
                    >
                      <span className="truncate">
                        <strong>{log.action}</strong> — {stripJobTitleSuffix(log.actorName)}
                      </span>
                      <span className="font-mono text-[var(--app-muted)] shrink-0" dir="ltr">
                        {log.at.slice(0, 10)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
        </>
      )}
    </div>
  );
};

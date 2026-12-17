import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  FileText,
  FolderOpen,
  HardDrive,
  History,
  LayoutGrid,
  List,
  ListTree,
  Lock,
  Paperclip,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { normalizeDepartmentName, stripJobTitleSuffix } from '../lib/authPermissions';
import {
  deleteDocument,
  getDocumentsLocal,
  loadDocuments,
  logDocumentAccess,
  saveDocument,
  toggleDocumentArchive,
} from '../lib/dataService';
import { isDriveFolder, formatDriveFileSize, type DriveFileEntry } from '../lib/googleDriveService';
import { getSemanticToneForStatus, SEMANTIC_TONE_MAP } from '../lib/semanticColors';
import { GoogleDriveWorkspace } from './GoogleDriveWorkspace';
import { IconActionButton } from './IconActionButton';
import {
  UniversalTimelineInfographic,
  type TimelineInfographicNode,
} from './UniversalTimelineInfographic';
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
  'الإدارة المالية',
  'الشؤون القانونية',
  'إدارة العمليات',
  'التسويق والدعاية',
  'إدارة التكنولوجيا',
  'خدمة العملاء',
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

function getDocumentTone(doc: DocumentItem) {
  if (doc.archived) return SEMANTIC_TONE_MAP.onyx;
  if (doc.confidentiality === 'سري للغاية') return SEMANTIC_TONE_MAP.crimson;
  if (doc.confidentiality === 'سري إداري') return SEMANTIC_TONE_MAP.fuchsia;
  if (doc.category === 'عقد' || doc.category === 'ترخيص') return SEMANTIC_TONE_MAP.emerald;
  if (doc.category === 'فاتورة' || doc.category === 'مستند مالي') return SEMANTIC_TONE_MAP.amber;
  return getSemanticToneForStatus({ status: 'جديد' });
}

function normalizeDocumentItem(raw: any, idx = 0): DocumentItem {
  const uploadedAt = String(raw?.uploadedAt || raw?.created_at || new Date().toISOString());
  const uploadedBy = String(raw?.uploadedBy || raw?.uploaded_by_name || 'إدارة النظام');
  const rawCat = String(raw?.category || '');
  const category: DocumentItem['category'] = CATEGORIES.includes(rawCat as any)
    ? (rawCat as DocumentItem['category'])
    : rawCat.includes('فاتورة')
      ? 'فاتورة'
      : rawCat.includes('عقد')
        ? 'عقد'
        : rawCat.includes('خطاب') || rawCat.includes('مراسلة')
          ? 'خطاب رسمي'
          : rawCat.includes('ترخيص') || rawCat.includes('سجل')
            ? 'ترخيص'
            : rawCat.includes('فني')
              ? 'ملف فني'
              : rawCat.includes('مالي')
                ? 'مستند مالي'
                : 'مذكرة داخلية';
  const rawConf = String(raw?.confidentiality || '');
  const confidentiality: DocumentConfidentiality = CONFIDENTIALITY_LEVELS.includes(rawConf as any)
    ? (rawConf as DocumentConfidentiality)
    : rawConf.includes('عام')
      ? 'عام داخلي'
      : rawConf.includes('سري للغاية')
        ? 'سري للغاية'
        : rawConf.includes('سري إداري')
          ? 'سري إداري'
          : 'مقيد بالقسم';

  return {
    id: String(raw?.id || `doc-${idx + 1}`),
    docCode: String(raw?.docCode || raw?.doc_code || `DMS-2026-${String(idx + 1).padStart(3, '0')}`),
    title: String(raw?.title || ''),
    category,
    department: String(raw?.department || 'الإدارة التنفيذية'),
    linkedEntityType: raw?.linkedEntityType || 'none',
    linkedEntityRef: raw?.linkedEntityRef ? String(raw.linkedEntityRef) : undefined,
    confidentiality,
    version: Number(raw?.version) || 1,
    fileName: String(raw?.fileName || raw?.file_name || 'document.pdf'),
    mimeType: String(raw?.mimeType || 'application/pdf'),
    fileSizeLabel: String(raw?.fileSizeLabel || '1.0 MB'),
    contentPreview: String(raw?.contentPreview || raw?.content_preview || ''),
    dataUrl: raw?.dataUrl,
    uploadedBy,
    uploadedAt,
    updatedAt: String(raw?.updatedAt || uploadedAt),
    archived: Boolean(raw?.archived),
    accessLog: Array.isArray(raw?.accessLog) ? raw.accessLog : [],
  };
}

function isUrl(text?: string): boolean {
  if (!text) return false;
  return /^https?:\/\//i.test(text.trim()) || text.trim().startsWith('/assets/');
}

export const DocumentsWorkspaceView: React.FC<DocumentsWorkspaceViewProps> = ({
  currentUser,
  canAdd,
  canEdit,
  canExport,
  onNavigateToTaskWithRef,
}) => {
  // Default to DMS so the Documents Center opens immediately with full interactive documents
  // without blocking behind a Google OAuth popup. Google Drive remains one click away!
  const [workspaceTab, setWorkspaceTab] = useState<'dms' | 'drive'>('dms');
  const [viewMode, setViewMode] = useState<'cards' | 'table' | 'timeline'>('cards');
  const [dmsSyncBanner, setDmsSyncBanner] = useState<string | null>(null);
  const [docs, setDocs] = useState<DocumentItem[]>(() =>
    getDocumentsLocal().map((d, idx) => normalizeDocumentItem(d, idx))
  );
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('الكل');
  const [catFilter, setCatFilter] = useState('الكل');
  const [showArchived, setShowArchived] = useState(false);
  const [showUploadForm, setShowUploadForm] = useState(false);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [viewerDocId, setViewerDocId] = useState<string | null>(null);

  // Edit existing doc modal/inline
  const [editingDoc, setEditingDoc] = useState<DocumentItem | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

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
      if (mounted) setDocs(loaded.map((d, idx) => normalizeDocumentItem(d, idx)));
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
        const hay = `${d.docCode} ${d.title} ${d.department} ${d.fileName} ${d.linkedEntityRef || ''} ${d.contentPreview || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [docs, search, deptFilter, catFilter, showArchived]);

  const selectedDoc = useMemo(
    () => docs.find((d) => d.id === selectedDocId) || filteredDocs[0] || null,
    [docs, selectedDocId, filteredDocs]
  );

  const viewerDoc = useMemo(
    () => (viewerDocId ? docs.find((d) => d.id === viewerDocId) || null : null),
    [docs, viewerDocId]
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

  const handleAttachFileToExistingDoc = (
    doc: DocumentItem,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !canEdit) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeLabel = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const now = new Date().toISOString();
      const updated: DocumentItem = {
        ...doc,
        fileName: file.name,
        mimeType: file.type || doc.mimeType || 'application/pdf',
        fileSizeLabel: sizeLabel,
        dataUrl: reader.result,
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
      setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
      setDmsSyncBanner(`تم إرفاق الملف الفعلي "${file.name}" بالوثيقة (${doc.docCode}) بنجاح.`);
      setTimeout(() => setDmsSyncBanner(null), 4000);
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
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
    setSelectedDocId(newDoc.id);
    setViewerDocId(newDoc.id);
    setTitle('');
    setLinkedEntityRef('');
    setContentPreview('');
    setUploadedFileName('');
    setUploadedDataUrl(undefined);
    setShowUploadForm(false);
    setSaving(false);
  };

  const handleOpenViewer = async (doc: DocumentItem) => {
    setSelectedDocId(doc.id);
    setViewerDocId(doc.id);
    const next = await logDocumentAccess(doc.id, {
      actorName: stripJobTitleSuffix(currentUser.displayLabel),
      action: 'معاينة',
    });
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
  };

  const handleSaveEditDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc || !canEdit) return;
    setSavingEdit(true);
    try {
      const next = await saveDocument({
        ...editingDoc,
        updatedAt: new Date().toISOString(),
      });
      setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
      setEditingDoc(null);
      setDmsSyncBanner(`تم تحديث بيانات المستند "${editingDoc.title}" بنجاح.`);
      setTimeout(() => setDmsSyncBanner(null), 3500);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteDoc = async (id: string) => {
    if (!canEdit) return;
    const next = await deleteDocument(id);
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
    if (viewerDocId === id) setViewerDocId(null);
    if (selectedDocId === id) setSelectedDocId(null);
    setConfirmDeleteId(null);
    setDmsSyncBanner('تم حذف الوثيقة من السجل.');
    setTimeout(() => setDmsSyncBanner(null), 3500);
  };

  const handleDownloadDoc = async (doc: DocumentItem) => {
    const next = await logDocumentAccess(doc.id, {
      actorName: stripJobTitleSuffix(currentUser.displayLabel),
      action: 'تحميل',
    });
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));

    if (doc.dataUrl) {
      const a = document.createElement('a');
      a.href = doc.dataUrl;
      a.download = doc.fileName;
      a.click();
      return;
    }

    if (isUrl(doc.linkedEntityRef)) {
      const a = document.createElement('a');
      a.href = doc.linkedEntityRef!.trim();
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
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
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
  };

  const handleToggleArchive = async (doc: DocumentItem) => {
    if (!canEdit) return;
    const next = await toggleDocumentArchive(
      doc.id,
      !doc.archived,
      stripJobTitleSuffix(currentUser.displayLabel)
    );
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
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
    setDocs(next.map((d, idx) => normalizeDocumentItem(d, idx)));
    setSelectedDocId(snapshotDoc.id);
    setWorkspaceTab('dms');
    setDmsSyncBanner(
      `تم توثيق حصر مجلد "${folderName}" (${files.length} عنصر) داخل سجل الوثائق DMS بنجاح.`
    );
    setTimeout(() => setDmsSyncBanner(null), 4000);
  };

  const timelineItems: TimelineInfographicNode[] = useMemo(() => {
    return [...filteredDocs]
      .sort((a, b) => (b.uploadedAt || '').localeCompare(a.uploadedAt || ''))
      .map((doc, idx) => {
        const toneMeta = getDocumentTone(doc);
        return {
          id: doc.id,
          orderNumber: idx + 1,
          phaseLabel: `${doc.docCode} · ${doc.category}`,
          title: doc.title,
          subtitle: `${doc.department} · ${doc.confidentiality} · الإصدار v${doc.version}`,
          description: doc.contentPreview || doc.fileName,
          ownerLabel: stripJobTitleSuffix(doc.uploadedBy),
          dateLabel: doc.uploadedAt.slice(0, 10),
          statusLabel: doc.archived ? 'مؤرشف' : doc.dataUrl ? 'ملف مرفق جاهز' : 'سجل موثق',
          tone: toneMeta.tone,
          canEdit,
          canDelete: canEdit,
          canConvertTask: Boolean(onNavigateToTaskWithRef),
          onClick: () => handleOpenViewer(doc),
          onEdit: () => setEditingDoc({ ...doc }),
          onDelete: () => setConfirmDeleteId(doc.id),
          onConvertToTask: onNavigateToTaskWithRef
            ? () => onNavigateToTaskWithRef(`وثيقة ${doc.docCode}: ${doc.title}`)
            : undefined,
          extraFooter: (
            <button
              type="button"
              onClick={() => handleOpenViewer(doc)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              <span>فتح الملف</span>
            </button>
          ),
        };
      });
  }, [filteredDocs, canEdit, onNavigateToTaskWithRef]);

  return (
    <div className="space-y-5">
      {/* Top Royal Workspace Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="ui-tab-bar">
          <button
            type="button"
            onClick={() => setWorkspaceTab('dms')}
            className={`ui-tab-btn ${workspaceTab === 'dms' ? 'ui-tab-btn-active' : ''}`}
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>سجل الوثائق والملفات (DMS — {docs.filter((d) => !d.archived).length})</span>
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab('drive')}
            className={`ui-tab-btn ${workspaceTab === 'drive' ? 'ui-tab-btn-active' : ''}`}
          >
            <HardDrive className="w-3.5 h-3.5" />
            <span>مجلدات وملفات Google Drive</span>
          </button>
        </div>
      </div>

      {dmsSyncBanner && (
        <div className="p-3 rounded-xl border border-[var(--app-success)] bg-emerald-500/10 text-[var(--app-success)] text-xs font-semibold flex items-center gap-2">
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

          {/* Filter, View Switcher & Upload Bar */}
          <div className="card-2027 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[var(--app-muted)] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="بحث بالكود أو العنوان أو المرجع..."
                  className="pr-8 pl-3 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs w-56"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
              >
                <option value="الكل">كل الإدارات ({DEPARTMENTS.length})</option>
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

            <div className="flex flex-wrap items-center gap-2">
              <div className="ui-tab-bar">
                <button
                  type="button"
                  onClick={() => setViewMode('cards')}
                  className={`ui-tab-btn ${viewMode === 'cards' ? 'ui-tab-btn-active' : ''}`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>بطاقات</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`ui-tab-btn ${viewMode === 'table' ? 'ui-tab-btn-active' : ''}`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>جدول</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('timeline')}
                  className={`ui-tab-btn ui-tab-btn-timeline ${viewMode === 'timeline' ? 'ui-tab-btn-active' : ''}`}
                >
                  <ListTree className="w-3.5 h-3.5" />
                  <span>تايم لاين</span>
                </button>
              </div>

              {canAdd && (
                <button
                  type="button"
                  onClick={() => setShowUploadForm(true)}
                  className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                  <span>رفع وأرشفة مستند جديد</span>
                </button>
              )}
            </div>
          </div>

          {/* Upload Popup Modal */}
          {showUploadForm && canAdd && (
            <div
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
              onClick={() => setShowUploadForm(false)}
            >
              <form
                onSubmit={handleSaveNewDoc}
                onClick={(e) => e.stopPropagation()}
                className="card-2027 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-5 space-y-4 bg-[var(--app-surface)] shadow-2xl"
              >
                <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
                  <div>
                    <h3 className="text-sm font-bold flex items-center gap-2">
                      <Upload className="w-4 h-4 text-[var(--app-accent)]" />
                      <span>إيداع مستند جديد في مركز الوثائق</span>
                    </h3>
                    <span className="text-[11px] text-[var(--app-muted)]">
                      الرافع: {stripJobTitleSuffix(currentUser.displayLabel)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowUploadForm(false)}
                    className="p-1 rounded-lg hover:bg-[var(--app-surface-2)] text-[var(--app-muted)] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      عنوان المستند *
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="مثال: ملحق عقد شركة..."
                      className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      التصنيف
                    </label>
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
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      الإدارة المالكة
                    </label>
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
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      درجة السرية
                    </label>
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
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      ربط بسجل بالنظام
                    </label>
                    <select
                      value={linkedEntityType}
                      onChange={(e) =>
                        setLinkedEntityType(
                          e.target.value as NonNullable<DocumentItem['linkedEntityType']>
                        )
                      }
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
                    <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                      رقم المرجع أو رابط خارجي
                    </label>
                    <input
                      type="text"
                      value={linkedEntityRef}
                      onChange={(e) => setLinkedEntityRef(e.target.value)}
                      placeholder="مثال: REQ-2026-001 أو رابط https://..."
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
                      <p
                        className="text-[11px] text-emerald-600 dark:text-emerald-400 mt-1 font-mono"
                        dir="ltr"
                      >
                        {uploadedFileName} ({uploadedSize})
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[var(--app-border)]">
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
            </div>
          )}

          {viewMode === 'timeline' ? (
            <UniversalTimelineInfographic
              title="الخط الزمني للوثائق والأرشفة (DMS)"
              subtitle="انقر على أي وثيقة لفتح العارض التفاعلي الكامل أو تعديلها أو تحويلها لمهمة"
              items={timelineItems}
              onAddNew={canAdd ? () => setShowUploadForm(true) : undefined}
              addNewLabel="إيداع وثيقة جديدة"
            />
          ) : viewMode === 'table' ? (
            <div className="card-2027 overflow-hidden">
              <div className="table-responsive-container">
                <table className="w-full text-right ui-table-compact">
                  <thead>
                    <tr className="border-b border-[var(--app-border)]">
                      <th>الكود</th>
                      <th>العنوان</th>
                      <th>التصنيف</th>
                      <th>الإدارة</th>
                      <th>السرية</th>
                      <th>الإصدار</th>
                      <th>الإجراءات</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--app-border)]">
                    {filteredDocs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-xs text-[var(--app-muted)]">
                          لا توجد مستندات مطابقة للتصفية الحالية.
                        </td>
                      </tr>
                    ) : (
                      filteredDocs.map((doc) => (
                        <tr
                          key={doc.id}
                          onClick={() => handleOpenViewer(doc)}
                          className="hover:bg-[var(--app-surface-2)]/50 cursor-pointer"
                        >
                          <td className="font-mono font-bold text-[var(--app-accent)]">
                            {doc.docCode}
                          </td>
                          <td className="font-bold max-w-[260px] truncate">{doc.title}</td>
                          <td>{doc.category}</td>
                          <td>{doc.department}</td>
                          <td>{doc.confidentiality}</td>
                          <td className="font-mono">v{doc.version}</td>
                          <td onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <IconActionButton
                                icon={Eye}
                                label="فتح ومعاينة الوثيقة"
                                tone="blue"
                                onClick={() => handleOpenViewer(doc)}
                              />
                              {canExport && (
                                <IconActionButton
                                  icon={Download}
                                  label="تحميل"
                                  tone="emerald"
                                  onClick={() => handleDownloadDoc(doc)}
                                />
                              )}
                              {canEdit && (
                                <>
                                  <IconActionButton
                                    icon={Edit3}
                                    label="تعديل البيانات"
                                    tone="amber"
                                    onClick={() => setEditingDoc({ ...doc })}
                                  />
                                  <IconActionButton
                                    icon={Trash2}
                                    label="حذف"
                                    tone="red"
                                    onClick={() => setConfirmDeleteId(doc.id)}
                                  />
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            /* Split Workspace: Documents List + Inspector & Audit Trail */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-3">
                {filteredDocs.length === 0 ? (
                  <div className="card-2027 p-8 text-center text-xs text-[var(--app-muted)]">
                    لا توجد مستندات مطابقة للتصفية الحالية.
                  </div>
                ) : (
                  filteredDocs.map((doc, idx) => {
                    const isSelected = selectedDoc?.id === doc.id;
                    const toneMeta = getDocumentTone(doc);
                    return (
                      <div
                        key={doc.id}
                        className={`royal-task-card overflow-hidden transition-all ${
                          isSelected ? 'ring-2 ring-[var(--app-accent)]' : ''
                        }`}
                      >
                        <div
                          onClick={() => handleOpenViewer(doc)}
                          className={`px-4 py-2.5 flex items-center justify-between gap-2 cursor-pointer ${toneMeta.headerClass}`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2 py-0.5 rounded-full font-mono text-[11px] font-extrabold royal-dept-num-badge shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <span className="font-mono text-xs font-bold text-amber-200 shrink-0">
                              {doc.docCode}
                            </span>
                            <h4 className="text-xs sm:text-sm font-bold truncate">{doc.title}</h4>
                          </div>
                          <span className="text-[11px] font-mono font-bold text-amber-100 shrink-0">
                            v{doc.version}
                          </span>
                        </div>

                        <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => handleOpenViewer(doc)}
                            className="text-right min-w-0 flex-1 cursor-pointer space-y-1"
                          >
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--app-muted)]">
                              <span className="font-bold text-[var(--app-text)]">
                                {doc.category}
                              </span>
                              <span>·</span>
                              <span>{doc.department}</span>
                              <span>·</span>
                              <span className="inline-flex items-center gap-1">
                                <Lock className="w-3 h-3" />
                                {doc.confidentiality}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--app-muted)] line-clamp-2">
                              {doc.contentPreview || doc.fileName}
                            </p>
                            <p className="text-[11px] font-mono text-[var(--app-accent)]" dir="ltr">
                              {doc.fileName} ({doc.fileSizeLabel})
                              {doc.dataUrl ? ' · [ملف مرفق جاهز للفتح]' : ''}
                            </p>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <IconActionButton
                              icon={Eye}
                              label="فتح ومعاينة الوثيقة"
                              tone="blue"
                              onClick={() => handleOpenViewer(doc)}
                            />
                            {canExport && (
                              <IconActionButton
                                icon={Download}
                                label="تحميل المستند"
                                tone="emerald"
                                onClick={() => handleDownloadDoc(doc)}
                              />
                            )}
                            {canEdit && (
                              <>
                                <IconActionButton
                                  icon={Edit3}
                                  label="تعديل بيانات الوثيقة"
                                  tone="amber"
                                  onClick={() => setEditingDoc({ ...doc })}
                                />
                                <IconActionButton
                                  icon={Trash2}
                                  label="حذف الوثيقة"
                                  tone="red"
                                  onClick={() => setConfirmDeleteId(doc.id)}
                                />
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Selected Document Quick Inspector & Audit Trail */}
              <div className="lg:col-span-5 card-2027 p-5 space-y-4 sticky top-4">
                {!selectedDoc ? (
                  <p className="text-xs text-[var(--app-muted)] text-center py-8">
                    اختر مستنداً من القائمة لعرض تفاصيله وفتحه.
                  </p>
                ) : (
                  <>
                    <div className="border-b border-[var(--app-border)] pb-3 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--app-muted)]">
                        <span className="font-bold text-[var(--app-accent)]">
                          {selectedDoc.docCode}
                        </span>
                        <span>الإصدار v{selectedDoc.version}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[var(--app-text)]">
                        {selectedDoc.title}
                      </h3>
                      <p className="text-xs text-[var(--app-muted)]">
                        {selectedDoc.department} · {selectedDoc.category} ·{' '}
                        {selectedDoc.confidentiality}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)] text-xs space-y-1.5">
                      <p>
                        <span className="text-[var(--app-muted)]">رافع المستند: </span>
                        <strong>{stripJobTitleSuffix(selectedDoc.uploadedBy)}</strong>
                      </p>
                      <p>
                        <span className="text-[var(--app-muted)]">اسم الملف: </span>
                        <span className="font-mono" dir="ltr">
                          {selectedDoc.fileName} ({selectedDoc.fileSizeLabel})
                        </span>
                      </p>
                      <p>
                        <span className="text-[var(--app-muted)]">الارتباط بالنظام: </span>
                        <span className="font-mono">{selectedDoc.linkedEntityRef || 'عام'}</span>
                      </p>
                      {selectedDoc.contentPreview && (
                        <p className="pt-1.5 text-[var(--app-text)] leading-relaxed border-t border-[var(--app-border)] whitespace-pre-line">
                          {selectedDoc.contentPreview}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenViewer(selectedDoc)}
                        className="royal-btn-green inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>فتح العارض الكامل</span>
                      </button>

                      {canExport && (
                        <button
                          type="button"
                          onClick={() => handleDownloadDoc(selectedDoc)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[var(--app-accent)] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>تحميل</span>
                        </button>
                      )}

                      {canEdit && (
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]">
                          <Paperclip className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                          <span>إرفاق ملف فعلي</span>
                          <input
                            type="file"
                            onChange={(e) => handleAttachFileToExistingDoc(selectedDoc, e)}
                            className="hidden"
                          />
                        </label>
                      )}

                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleBumpVersion(selectedDoc)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
                          >
                            <span>إصدار جديد (v{selectedDoc.version + 1})</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleArchive(selectedDoc)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
                          >
                            {selectedDoc.archived ? (
                              <RotateCcw className="w-3.5 h-3.5" />
                            ) : (
                              <Archive className="w-3.5 h-3.5" />
                            )}
                            <span>{selectedDoc.archived ? 'استعادة' : 'أرشفة'}</span>
                          </button>
                        </>
                      )}

                      {onNavigateToTaskWithRef && (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigateToTaskWithRef(
                              `مراجعة وثيقة ${selectedDoc.docCode}: ${selectedDoc.title}`
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--app-border)] text-xs font-semibold cursor-pointer hover:bg-[var(--app-surface-2)]"
                        >
                          <Send className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                          <span>تحويل لمهمة</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[var(--app-border)]">
                      <h4 className="text-xs font-bold flex items-center gap-1.5 text-[var(--app-text)]">
                        <History className="w-3.5 h-3.5 text-[var(--app-accent)]" />
                        <span>سجل الرقابة والوصول ({selectedDoc.accessLog?.length || 0})</span>
                      </h4>
                      <div className="space-y-1.5 max-h-48 overflow-y-auto">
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
          )}
        </>
      )}

      {/* Rich Full-Screen Document Preview / Reader Modal */}
      {viewerDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={() => setViewerDocId(null)}
        >
          <div
            className="card-2027 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-5 py-3.5 bg-[var(--app-sidebar)] text-[var(--ivory-sand)] border-b-2 border-[var(--app-gold)] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-mono text-[var(--app-gold)]">
                  <span>{viewerDoc.docCode}</span>
                  <span>·</span>
                  <span>v{viewerDoc.version}</span>
                  <span>·</span>
                  <span>{viewerDoc.category}</span>
                </div>
                <h3 className="text-sm sm:text-base font-extrabold truncate">{viewerDoc.title}</h3>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {canExport && (
                  <button
                    type="button"
                    onClick={() => handleDownloadDoc(viewerDoc)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تحميل</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/20 text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>طباعة</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewerDocId(null)}
                  className="p-1.5 rounded-lg border border-white/20 hover:bg-white/10 cursor-pointer"
                  aria-label="إغلاق المعاينة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Content Area */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                  <span className="block text-[10px] text-[var(--app-muted)]">الإدارة المالكة</span>
                  <strong className="text-[var(--app-text)]">{viewerDoc.department}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                  <span className="block text-[10px] text-[var(--app-muted)]">درجة السرية</span>
                  <strong className="text-[var(--app-text)]">{viewerDoc.confidentiality}</strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                  <span className="block text-[10px] text-[var(--app-muted)]">رافع الملف</span>
                  <strong className="text-[var(--app-text)]">
                    {stripJobTitleSuffix(viewerDoc.uploadedBy)}
                  </strong>
                </div>
                <div className="p-2.5 rounded-xl bg-[var(--app-surface-2)] border border-[var(--app-border)]">
                  <span className="block text-[10px] text-[var(--app-muted)]">الملف والمرجع</span>
                  <strong className="font-mono text-[11px] text-[var(--app-accent)]" dir="ltr">
                    {viewerDoc.linkedEntityRef || viewerDoc.fileSizeLabel}
                  </strong>
                </div>
              </div>

              {/* Embedded Real File Viewer if dataUrl or URL exists */}
              {viewerDoc.dataUrl ? (
                viewerDoc.mimeType.startsWith('image/') ? (
                  <div className="rounded-xl border border-[var(--app-border)] bg-black/5 p-3 flex justify-center">
                    <img
                      src={viewerDoc.dataUrl}
                      alt={viewerDoc.title}
                      className="max-h-[60vh] object-contain rounded-lg"
                    />
                  </div>
                ) : viewerDoc.mimeType.includes('pdf') ||
                  viewerDoc.fileName.toLowerCase().endsWith('.pdf') ? (
                  <iframe
                    src={viewerDoc.dataUrl}
                    title={viewerDoc.title}
                    className="w-full h-[58vh] rounded-xl border border-[var(--app-border)] bg-white"
                  />
                ) : (
                  <div className="p-4 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/50 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-[var(--app-accent)]" />
                        <span>ملف مرفق: {viewerDoc.fileName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadDoc(viewerDoc)}
                        className="px-3 py-1 rounded-lg bg-[var(--app-accent)] text-white font-bold cursor-pointer"
                      >
                        تنزيل وفتح الملف
                      </button>
                    </div>
                    {viewerDoc.contentPreview && (
                      <p className="whitespace-pre-line leading-relaxed pt-2 border-t border-[var(--app-border)]">
                        {viewerDoc.contentPreview}
                      </p>
                    )}
                  </div>
                )
              ) : isUrl(viewerDoc.linkedEntityRef) ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-sky-500/10 border border-sky-500/30 text-xs">
                    <span>هذا المستند مرتبط برابط خارجي أو ملف محلي:</span>
                    <a
                      href={viewerDoc.linkedEntityRef!.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--app-accent)] text-white font-bold"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>فتح الرابط في نافذة مستقلة</span>
                    </a>
                  </div>
                  {viewerDoc.linkedEntityRef!.trim().toLowerCase().endsWith('.pdf') && (
                    <iframe
                      src={viewerDoc.linkedEntityRef!.trim()}
                      title={viewerDoc.title}
                      className="w-full h-[55vh] rounded-xl border border-[var(--app-border)] bg-white"
                    />
                  )}
                </div>
              ) : (
                <div className="p-5 rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-2)]/40 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--app-border)]">
                    <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--app-heading,var(--app-text))]">
                      <FileText className="w-4 h-4 text-[var(--app-accent)]" />
                      <span>محتوى وملخص الوثيقة المعتمدة</span>
                    </span>
                    {canEdit && (
                      <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[var(--app-accent)] text-white text-[11px] font-bold cursor-pointer">
                        <Paperclip className="w-3 h-3" />
                        <span>إرفاق نسخة PDF / صورة لهذا السجل</span>
                        <input
                          type="file"
                          onChange={(e) => handleAttachFileToExistingDoc(viewerDoc, e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                  <p className="text-sm text-[var(--app-text)] whitespace-pre-line leading-relaxed">
                    {viewerDoc.contentPreview || 'لا يوجد نص معاينة مضاف بعد.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Metadata Modal */}
      {editingDoc && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setEditingDoc(null)}
        >
          <form
            onSubmit={handleSaveEditDoc}
            onClick={(e) => e.stopPropagation()}
            className="card-2027 w-full max-w-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
              <h3 className="text-sm font-bold">تعديل بيانات الوثيقة ({editingDoc.docCode})</h3>
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="p-1 rounded hover:bg-[var(--app-surface-2)] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  العنوان
                </label>
                <input
                  type="text"
                  required
                  value={editingDoc.title}
                  onChange={(e) => setEditingDoc({ ...editingDoc, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  التصنيف
                </label>
                <select
                  value={editingDoc.category}
                  onChange={(e) =>
                    setEditingDoc({
                      ...editingDoc,
                      category: e.target.value as DocumentItem['category'],
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  الإدارة المالكة
                </label>
                <select
                  value={editingDoc.department}
                  onChange={(e) => setEditingDoc({ ...editingDoc, department: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  السرية
                </label>
                <select
                  value={editingDoc.confidentiality}
                  onChange={(e) =>
                    setEditingDoc({
                      ...editingDoc,
                      confidentiality: e.target.value as DocumentConfidentiality,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                >
                  {CONFIDENTIALITY_LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  رقم المرجع / الرابط
                </label>
                <input
                  type="text"
                  value={editingDoc.linkedEntityRef || ''}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, linkedEntityRef: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold text-[var(--app-muted)] mb-1">
                  ملخص المحتوى
                </label>
                <textarea
                  rows={3}
                  value={editingDoc.contentPreview}
                  onChange={(e) =>
                    setEditingDoc({ ...editingDoc, contentPreview: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)]"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingDoc(null)}
                className="px-4 py-2 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--app-accent)] text-white text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'جاري الحفظ...' : 'حفظ التعديلات'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {confirmDeleteId && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            className="card-2027 w-full max-w-sm p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-sm font-bold text-rose-600">تأكيد حذف الوثيقة</h3>
            <p className="text-xs text-[var(--app-muted)]">
              هل تريد حذف هذه الوثيقة من السجل نهائياً؟ يمكنك أيضاً أرشفتها بدلاً من الحذف.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-1.5 rounded-lg border border-[var(--app-border)] text-xs font-semibold cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() => handleDeleteDoc(confirmDeleteId)}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                حذف نهائياً
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

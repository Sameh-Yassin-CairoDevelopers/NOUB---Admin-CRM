import fs from 'node:fs';
import path from 'node:path';
import type {
  CompanyApprovedRecord,
  MarketingTopicItem,
  TaskAssignmentRecord,
  TaskChecklistItem,
  UnifiedTaskStatus,
} from '../types/crm';

export interface RawQuestionItem {
  uid: string;
  sourceCode: string;
  sourceLabel: string;
  itemNumber: number;
  category: string;
  kind: string;
  title: string;
  details: string;
  originalOwner: string;
  previousStatus: string;
  options: string[];
  suggestedOption: string;
  defaultAction: string;
  defaultTargetTaskId: string;
  defaultCategory: string;
  defaultAssignees: string[];
}

export interface UserAnswerItem {
  action: 'dismiss_duplicate' | 'append_to_task' | 'create_task' | 'company_record' | 'discussion_topic';
  targetTaskId: string;
  customTaskTitle: string;
  customTaskAssignees: string[];
  customTaskPriority: 'حرجة' | 'عالية' | 'متوسطة';
  customTaskDept: string;
  companyRecordSection:
    | 'identity'
    | 'departments'
    | 'employees'
    | 'apps'
    | 'partners'
    | 'finance'
    | 'legal'
    | 'infrastructure'
    | 'governance';
  checklistText: string;
  selectedOption: string;
  customNote: string;
  isAddressed: boolean;
}

export interface MasterTaskDefinition {
  id: string;
  title: string;
  priority: 'حرجة' | 'عالية' | 'متوسطة';
  department: string;
  assignees: string[];
}

export interface AnswersExportFile {
  exportedAt: string;
  version: string;
  stats: Record<string, number>;
  masterTasks: Record<string, MasterTaskDefinition>;
  answers: Record<string, UserAnswerItem>;
}

let cachedAnswersData: AnswersExportFile | null = null;
let cachedRawItemsMap: Map<string, RawQuestionItem> | null = null;

export function loadUserAnswersData(): {
  answersData: AnswersExportFile;
  rawItemsMap: Map<string, RawQuestionItem>;
} {
  if (cachedAnswersData && cachedRawItemsMap) {
    return { answersData: cachedAnswersData, rawItemsMap: cachedRawItemsMap };
  }

  const answersFilePath = path.resolve(
    process.cwd(),
    'public/assets/aistudio/noub_crm_master_753_answers_2026_14315328.json'
  );
  const htmlFilePath = path.resolve(
    process.cwd(),
    'public/offline_question_bank_master.html'
  );

  let answersData: AnswersExportFile;
  if (fs.existsSync(answersFilePath)) {
    answersData = JSON.parse(fs.readFileSync(answersFilePath, 'utf8'));
  } else {
    throw new Error(`ملف إجابات بنك الأسئلة غير موجود في المسار: ${answersFilePath}`);
  }

  const rawItemsMap = new Map<string, RawQuestionItem>();
  if (fs.existsSync(htmlFilePath)) {
    const html = fs.readFileSync(htmlFilePath, 'utf8');
    const match = html.match(/id="raw-items-data"[^>]*>([\s\S]*?)<\/script>/);
    if (match) {
      try {
        const rawList: RawQuestionItem[] = JSON.parse(match[1]);
        for (const item of rawList) {
          rawItemsMap.set(item.uid, item);
        }
      } catch {
        // ignore parse error if html is modified
      }
    }
  }

  cachedAnswersData = answersData;
  cachedRawItemsMap = rawItemsMap;
  return { answersData, rawItemsMap };
}

export function resolveAssignees(
  rawAssignees: string[] | undefined,
  superAdminId: string = 'usr-superadmin'
): { ids: string[]; displayName: string } {
  const ids = new Set<string>();
  const names = new Set<string>();

  for (const raw of rawAssignees || []) {
    const s = String(raw).trim();
    let matched = false;

    if (/مشرف|سوبر/.test(s)) {
      ids.add(superAdminId);
      names.add('المشرف العام');
      matched = true;
    }
    if (/فهد|أبو خالد|خالد/.test(s)) {
      ids.add('investor-abu-khaled');
      names.add('فهد');
      matched = true;
    }
    if (/عماد/.test(s)) {
      ids.add('eng-emad');
      names.add('عماد');
      matched = true;
    }
    if (/موفق/.test(s)) {
      ids.add('ops-mowaffaq');
      names.add('موفق');
      matched = true;
    }
    if (/هاني/.test(s)) {
      ids.add('admin-hany');
      names.add('هاني');
      matched = true;
    }
    if (/أشرف|اشرف/.test(s)) {
      ids.add('admin-ashraf');
      names.add('أشرف');
      matched = true;
    }
    if (/مصطفى/.test(s)) {
      ids.add('lawyer-mostafa');
      names.add('محمد مصطفى');
      matched = true;
    }
    if (/عمرو/.test(s)) {
      ids.add('ops-amr');
      names.add('عمرو');
      matched = true;
    }
    if (/محسن/.test(s)) {
      ids.add('mkt-mohsen');
      names.add('محمد محسن');
      matched = true;
    }
    if (/عبيد/.test(s)) {
      ids.add('eng-obeid');
      names.add('أحمد عبيد');
      matched = true;
    }
    if (/بسام|كول سنتر|خدمة العملاء/.test(s)) {
      ids.add('support-team-5');
      names.add('بسام');
      matched = true;
    }
    if (/سامح/.test(s)) {
      ids.add('eng-sameh');
      names.add('م/ سامح');
      matched = true;
    }
    if (/قيمة تك|المطور|برودنت/.test(s) && !matched) {
      ids.add('eng-sameh');
      names.add('م/ سامح');
      matched = true;
    }
  }

  if (ids.size === 0) {
    ids.add(superAdminId);
    names.add('المشرف العام');
  }

  return {
    ids: Array.from(ids),
    displayName: Array.from(names).join('، '),
  };
}

export function getDismissedUids(): Set<string> {
  const { answersData } = loadUserAnswersData();
  const set = new Set<string>();
  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action === 'dismiss_duplicate') {
      set.add(uid);
    }
  }
  return set;
}

export function normalizeAnswerTitleKey(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 80);
}

export function getDismissedTitleKeys(): Set<string> {
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const keys = new Set<string>();
  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action === 'dismiss_duplicate') {
      const raw = rawItemsMap.get(uid);
      if (raw?.title) {
        const k = normalizeAnswerTitleKey(raw.title);
        if (k) keys.add(k);
      }
      if (ans.customTaskTitle) {
        const k = normalizeAnswerTitleKey(ans.customTaskTitle);
        if (k) keys.add(k);
      }
      if (ans.checklistText) {
        const k = normalizeAnswerTitleKey(ans.checklistText);
        if (k) keys.add(k);
      }
    }
  }
  return keys;
}

let cachedDismissedLookup: {
  uids: Set<string>;
  sourceCodes: Set<string>;
  titleKeys: Set<string>;
} | null = null;

function getDismissedLookup() {
  if (cachedDismissedLookup) return cachedDismissedLookup;
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const uids = new Set<string>();
  const sourceCodes = new Set<string>();
  const titleKeys = new Set<string>();

  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action !== 'dismiss_duplicate') continue;
    uids.add(uid);
    uids.add(uid.toLowerCase());
    const raw = rawItemsMap.get(uid);
    if (raw?.sourceCode) {
      sourceCodes.add(raw.sourceCode);
      sourceCodes.add(raw.sourceCode.toLowerCase());
    }
    if (raw?.title) {
      const k = normalizeAnswerTitleKey(raw.title);
      if (k) titleKeys.add(k);
    }
    if (ans.customTaskTitle) {
      const k = normalizeAnswerTitleKey(ans.customTaskTitle);
      if (k) titleKeys.add(k);
    }
    if (ans.checklistText) {
      const k = normalizeAnswerTitleKey(ans.checklistText);
      if (k) titleKeys.add(k);
    }
  }

  cachedDismissedLookup = { uids, sourceCodes, titleKeys };
  return cachedDismissedLookup;
}

export function isItemDismissedByUserAnswers(opts: {
  id?: string | null;
  sourceReference?: string | null;
  title?: string | null;
  prevStatus?: string | null;
  itemKind?: string | null;
}): boolean {
  if (opts.itemKind === 'cancelled') return true;
  if (opts.prevStatus && /ملغ[ىي]|مستبعد|مرفوض/.test(opts.prevStatus)) return true;

  const { uids, sourceCodes, titleKeys } = getDismissedLookup();
  const candidates = [opts.id, opts.sourceReference].filter(Boolean).map((v) => String(v).trim());

  for (const c of candidates) {
    const low = c.toLowerCase();
    const noPrefix = low.replace(/^q26-/, '').replace(/^dec36-/, '').replace(/^ver-/, '').replace(/^inq-/, '');
    if (uids.has(c) || uids.has(low) || uids.has(noPrefix)) return true;
    if (sourceCodes.has(c) || sourceCodes.has(low) || sourceCodes.has(noPrefix)) return true;

    const regMatch = c.match(/master_registry#(\d+)$/i) || c.match(/^reg-audit-(\d+)$/i);
    if (regMatch) {
      const pad3 = `REG-${String(Number(regMatch[1])).padStart(3, '0')}`;
      const plain = `REG-${Number(regMatch[1])}`;
      if (uids.has(pad3) || sourceCodes.has(pad3) || uids.has(plain) || sourceCodes.has(plain)) return true;
    }

    const qMatch = c.match(/questions_100#(.+)$/i);
    if (qMatch && (uids.has(qMatch[1]) || sourceCodes.has(qMatch[1]))) return true;

    const jtMatch = c.match(/joint_tasks#(\d+)$/i);
    if (jtMatch) {
      const pad3 = `JT-${String(Number(jtMatch[1])).padStart(3, '0')}`;
      if (uids.has(pad3) || sourceCodes.has(pad3)) return true;
    }
  }

  if (opts.title) {
    const rawTitle = String(opts.title).trim();
    const kFull = normalizeAnswerTitleKey(rawTitle);
    if (kFull && titleKeys.has(kFull)) return true;
    // Strip common prefixes used in archive question bank: "[Q26-001] ...", "[سجل #12 · ...] هل تُعتمد ...: «...»؟"
    const quoted = rawTitle.match(/«([^»]+)»/);
    if (quoted) {
      const kQuoted = normalizeAnswerTitleKey(quoted[1]);
      if (kQuoted && titleKeys.has(kQuoted)) return true;
    }
    const stripped = rawTitle.replace(/^\[[^\]]+\]\s*/, '');
    const kStripped = normalizeAnswerTitleKey(stripped);
    if (kStripped && titleKeys.has(kStripped)) return true;
  }

  return false;
}

export function buildMasterTasksFromAnswers(
  companyId: string,
  superAdminId: string,
  now: string
): TaskAssignmentRecord[] {
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const tasks: TaskAssignmentRecord[] = [];

  const masterList = Object.values(answersData.masterTasks || {});

  for (const mt of masterList) {
    const resolved = resolveAssignees(mt.assignees, superAdminId);

    const checklist: TaskChecklistItem[] = [];
    for (const [uid, ans] of Object.entries(answersData.answers || {})) {
      if (ans.action === 'append_to_task' && ans.targetTaskId === mt.id) {
        const raw = rawItemsMap.get(uid);
        checklist.push({
          id: `chk-${uid.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`,
          text: ans.checklistText || ans.customTaskTitle || raw?.title || uid,
          done: false,
          refId: uid,
        });
      }
    }

    const dueDate =
      mt.priority === 'حرجة'
        ? '2026-12-15'
        : mt.priority === 'عالية'
          ? '2026-12-25'
          : '2027-01-10';

    tasks.push({
      id: mt.id,
      companyId,
      taskTitle: mt.title,
      category: mt.department,
      priority: mt.priority,
      status: 'جاري' as UnifiedTaskStatus,
      assigneeUserId: resolved.ids[0] || superAdminId,
      assigneeName: resolved.displayName,
      assigneeUserIds: resolved.ids,
      assignedBy: 'المشرف العام (التوزيع المعتمد في بنك الأسئلة)',
      assignedToSuperadmin: resolved.ids.includes(superAdminId),
      notificationNote: `مهمة مجمعة رئيسية رقم ${mt.id} تضم ${checklist.length} بند تدقيق ومتابعة تنفيذية.`,
      checklistItems: checklist,
      dueDate,
      createdAt: now,
      updatedAt: now,
    });
  }

  return tasks;
}

export function buildStandaloneTasksFromAnswers(
  companyId: string,
  superAdminId: string,
  now: string
): TaskAssignmentRecord[] {
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const tasks: TaskAssignmentRecord[] = [];

  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action !== 'create_task') continue;

    const raw = rawItemsMap.get(uid);
    const resolved = resolveAssignees(ans.customTaskAssignees, superAdminId);
    const title = (ans.customTaskTitle || raw?.title || uid).trim();
    const note = (ans.customNote || '').trim();
    const priority = ans.customTaskPriority || 'عالية';
    const dept = ans.customTaskDept || raw?.category || 'مهام تشغيلية متخصصة';

    const fullNote = note
      ? `ملاحظة خاصة معتمدة: ${note} | المرجع: ${uid}`
      : `مهمة مستقلة معتمدة بقرار المشرف العام في بنك الأسئلة | المرجع: ${uid}`;

    tasks.push({
      id: `tsk-${uid.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`,
      companyId,
      sourceRegistryId: raw?.itemNumber || undefined,
      sourceArchiveId: uid,
      sourceQuestionId: uid,
      taskTitle: title,
      category: dept,
      assigneeUserId: resolved.ids[0] || superAdminId,
      assigneeName: resolved.displayName,
      assigneeUserIds: resolved.ids,
      assignedBy: 'المشرف العام (وفق إجابات بنك الأسئلة المعتمدة)',
      assignedToSuperadmin: resolved.ids.includes(superAdminId),
      priority,
      status: 'جاري' as UnifiedTaskStatus,
      notificationNote: fullNote,
      checklistItems: [],
      dueDate: '2026-12-22',
      createdAt: now,
      updatedAt: now,
    });
  }

  return tasks;
}

export function buildApprovedCompanyRecordsFromAnswers(
  companyId: string,
  superAdminLabel: string,
  now: string
): CompanyApprovedRecord[] {
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const records: CompanyApprovedRecord[] = [];

  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action !== 'company_record') continue;

    const raw = rawItemsMap.get(uid);
    const title = (ans.customTaskTitle || raw?.title || uid).trim();
    const note = (ans.customNote || '').trim();
    const section = ans.companyRecordSection || 'governance';

    const valueSummary = note
      ? `${note} · [مرجع: ${uid}]`
      : `${ans.customTaskDept || raw?.category || 'بيان معتمد'} · [مرجع: ${uid}]`;

    records.push({
      id: `cmp-${uid.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`,
      companyId,
      section,
      title,
      valueSummary,
      structuredData: {
        itemRef: uid,
        section,
        originalCategory: raw?.category || '',
        originalKind: raw?.kind || '',
        note: note || undefined,
        approvedFromQuestionBank: true,
      },
      sourceArchiveId: uid,
      sourceQuestionId: uid,
      approvedBy: superAdminLabel,
      approvedAt: now,
      updatedAt: now,
    });
  }

  return records;
}

export function buildDiscussionTopicsFromAnswers(
  now: string
): MarketingTopicItem[] {
  const { answersData, rawItemsMap } = loadUserAnswersData();
  const topics: MarketingTopicItem[] = [];
  let num = 1;

  for (const [uid, ans] of Object.entries(answersData.answers || {})) {
    if (ans.action !== 'discussion_topic') continue;

    const raw = rawItemsMap.get(uid);
    const title = (ans.customTaskTitle || raw?.title || uid).trim();
    const note = (ans.customNote || '').trim();

    topics.push({
      id: `topic-${uid.toLowerCase().replace(/[^a-z0-9_-]/g, '')}`,
      topicNumber: num++,
      title,
      targetApp: 'مشاريع ونقاشات استراتيجية',
      rolloutMonth: 'موضوع قابل للنقاش مستقبلاً',
      owner: 'المشرف العام وفهد',
      status: 'معلق',
      notes: note
        ? `${note} (مرجع: ${uid})`
        : `موضوع استراتيجي مطروح للنقاش في مرحلة لاحقة بناءً على بنك الأسئلة (مرجع: ${uid})`,
      updated_at: now,
    });
  }

  return topics;
}

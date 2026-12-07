import fs from 'node:fs';
import path from 'node:path';
import * as XLSX from 'xlsx';
import { QUESTIONS_100_SEED, ARCHIVED_QUESTIONS } from '../src/data/questions100';
import { DECISIONS_36_SEED } from '../src/data/qbitOperationalSeeds';
import { MESHAWIR_INQUIRIES } from '../src/data/meshawirMasterData';

interface MasterItem {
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
  similarToUid?: string;
  similarSource?: string;
  defaultAction: 'append_to_task' | 'create_task' | 'company_record' | 'dual_record_and_task' | 'discussion_topic' | 'dismiss_duplicate';
  defaultTargetTaskId: string;
  defaultCategory: string;
  defaultAssignees: string[];
}

const wb = XLSX.read(fs.readFileSync('./public/exports/NOUB_CRM_Meshawir_Latest.xlsx'), { type: 'buffer' });
const excel450: any[] = XLSX.utils.sheet_to_json(wb.Sheets['السجل الشامل (450)'], { defval: '' });
const excel105: any[] = XLSX.utils.sheet_to_json(wb.Sheets['المهام المشتركة (105)'], { defval: '' });
const excelVer30: any[] = XLSX.utils.sheet_to_json(wb.Sheets['مصفوفة التحقق (30)'], { defval: '' });
const excelDec36: any[] = XLSX.utils.sheet_to_json(wb.Sheets['بنك القرارات المعلّقة (36)'], { defval: '' });
const excelConflicts: any[] = XLSX.utils.sheet_to_json(wb.Sheets['التضاربات والمقترحات (15)'], { defval: '' });
const excelExecTasks: any[] = XLSX.utils.sheet_to_json(wb.Sheets['المهام التنفيذية (15)'], { defval: '' });

function normalizeKey(text: string): string {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function detectDefaultAction(text: string, kind: string, status: string): {
  action: MasterItem['defaultAction'];
  targetTaskId: string;
  category: string;
  assignees: string[];
} {
  const low = `${text} ${kind} ${status}`.toLowerCase();

  if (/ملغ[ىي]|cancelled|canceled|استبعاد|مستبعد|خطأ بالخطأ|غير معتمد/.test(low)) {
    return { action: 'dismiss_duplicate', targetTaskId: '', category: 'أرشيف مستبعد', assignees: [] };
  }

  if (/فكرة|مقترح|idea|proposal|مستقبل|توسع|موسمي/.test(low)) {
    return { action: 'discussion_topic', targetTaskId: '', category: 'أفكار ومواضيع نقاش', assignees: ['المشرف العام', 'فهد'] };
  }

  // Pure corporate facts
  if (/سجل تجاري|بطاقة ضريبية|رقم ضريبي|عنوان المقر|الكيان التاريخي|اسم الشركة/.test(low)) {
    return { action: 'company_record', targetTaskId: '', category: 'هوية الشركة والتأسيس', assignees: [] };
  }

  // 4B Tech
  if (/4b|خرائط|maps|apk|mobsf|bullmq|nestjs|cloudinary|compreface|otp|fcm|apns|staging|agora|gps/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M1', category: 'تطبيق 4B الموحد — تقني', assignees: ['المشرف العام', 'عماد', 'موفق'] };
  }

  // 4B Ops
  if (/تسعير|كابتن|نطاق جغراف|سماح|إلغاء|مركبة|موديل|فيش|كشف|فحص|عمرو|موفق|add stop|باقات/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M2', category: 'تطبيق 4B الموحد — تشغيل', assignees: ['موفق', 'عماد', 'عمرو'] };
  }

  // Infra / Server room
  if (/سيرفر|راك|perla|ups|كاميرا|cctv|مقر|معادي|wireguard|فايروول|باك اب|نسخ|r730|z440|r640|تكييف|كابينة|شبكة/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M3', category: 'البنية التحتية ومقر المعادي', assignees: ['موفق', 'عماد'] };
  }

  // Finance / Invoices / Rent
  if (/مالي|فاتور|ضريب|إيجار|فوري|fawry|paymob|we data|منشاوي|ميزاني|أقساط|كوبون|prepaid|عمول|سداد|دفتر/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M4', category: 'الإدارة المالية والفواتير', assignees: ['المشرف العام', 'هاني', 'أشرف'] };
  }

  // Legal / LTRA
  if (/قانون|ltra|itida|خصوصي|شروط|عقد|إنذار|محضر|ترخيص|duns|محام|دعوى|نزاع/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M5', category: 'الشؤون القانونية والتراخيص', assignees: ['المشرف العام', 'محمد مصطفى'] };
  }

  // Strategic projects / Fahd
  if (/فهد|مشروع|مراحل|استراتيج|لامبادا|b2b|تسمية/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M6', category: 'المشاريع والخطط — الإدارة التنفيذية', assignees: ['المشرف العام', 'فهد'] };
  }

  // Support / PBX
  if (/عملاء|كول سنتر|سنترال|604a|wave|sos|بسام|شكوى|تذكرة/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M7', category: 'خدمة العملاء والكول سنتر', assignees: ['عماد', 'بسام'] };
  }

  // Marketing
  if (/تسويق|دعاية|إعلان|حملات|سوشيال|محمد محسن|بوست|فيديو/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M8', category: 'التسويق والدعاية', assignees: ['محمد محسن', 'فهد'] };
  }

  // Daro / Wikala
  if (/دارو|daro|وكال|wikala|مزاد|مقايضة|سياحة|طيران/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M9', category: 'مشاريع إضافية — المشرف العام', assignees: ['المشرف العام'] };
  }

  // If specific task for Emad / Sameh
  if (/عماد|سامح/.test(low)) {
    return { action: 'append_to_task', targetTaskId: 'TASK-M10', category: 'المتابعة الميدانية والتشغيل', assignees: ['عماد', 'المشرف العام'] };
  }

  return { action: 'company_record', targetTaskId: '', category: 'حوكمة وتعريف الشركة', assignees: [] };
}

const items: MasterItem[] = [];

// 1. Excel 450
excel450.forEach((row, i) => {
  const num = Number(row['رقم_البند']) || (i + 1);
  const uid = `REG-${String(num).padStart(3, '0')}`;
  const title = String(row['البيان'] || '');
  const kind = String(row['النوع'] || 'معلومة');
  const cat = String(row['القسم'] || 'عام');
  const owner = String(row['المسؤول'] || '');
  const status = String(row['الحالة'] || '');
  const detected = detectDefaultAction(`${title} ${kind} ${cat}`, kind, status);

  items.push({
    uid,
    sourceCode: 'REG_450',
    sourceLabel: 'السجل الشامل (450)',
    itemNumber: num,
    category: cat,
    kind,
    title,
    details: `النوع: ${kind} | المسؤول: ${owner || 'غير محدد'} | الحالة السابقة: ${status || 'غير محددة'}`,
    originalOwner: owner,
    previousStatus: status,
    options: ['اعتماد كبيان للشركة', 'إلحاق بمهمة مجمعة كبند فرعي', 'إنشاء مهمة منفصلة', 'موضوع قابل للنقاش', 'مستبعد / مكرر'],
    suggestedOption: detected.action === 'append_to_task' ? 'إلحاق بمهمة مجمعة كبند فرعي' : 'اعتماد كبيان للشركة',
    defaultAction: detected.action,
    defaultTargetTaskId: detected.targetTaskId,
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : (owner ? [owner] : ['المشرف العام']),
  });
});

// 2. Excel 105 (Joint Tasks)
excel105.forEach((row, i) => {
  const num = Number(row['رقم_البند']) || (i + 1);
  const uid = `JT-${String(num).padStart(3, '0')}`;
  const title = String(row['البند'] || '');
  const cat = String(row['القسم'] || 'مهام مشتركة');
  const owner = String(row['المسؤول'] || '');
  const status = String(row['الحالة'] || '');
  const detected = detectDefaultAction(`${title} ${cat}`, 'مهمة', status);

  items.push({
    uid,
    sourceCode: 'JT_105',
    sourceLabel: 'المهام المشتركة (105)',
    itemNumber: num,
    category: cat,
    kind: 'مهمة مشتركة',
    title,
    details: `القسم: ${cat} | المسؤول الأصلي: ${owner} | الحالة السابقة: ${status}`,
    originalOwner: owner,
    previousStatus: status,
    options: ['إلحاق بمهمة مجمعة كبند فرعي', 'إنشاء مهمة منفصلة', 'بيان للشركة', 'مستبعد / مكتمل'],
    suggestedOption: 'إلحاق بمهمة مجمعة كبند فرعي',
    defaultAction: 'append_to_task',
    defaultTargetTaskId: detected.targetTaskId || 'TASK-M10',
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : (owner ? [owner] : ['عماد', 'المشرف العام']),
  });
});

// 3. QUESTIONS_100_SEED (86)
QUESTIONS_100_SEED.forEach((q, i) => {
  const uid = `Q26-${q.id.replace(/^Q26-/, '')}`;
  const title = q.question;
  const cat = q.category;
  const detected = detectDefaultAction(`${title} ${cat} ${q.topic}`, 'سؤال تنفيذي', '');

  items.push({
    uid,
    sourceCode: 'Q26_86',
    sourceLabel: 'الأسئلة التنفيذية الأصلية (Q26 · 86)',
    itemNumber: q.num || (i + 1),
    category: cat,
    kind: 'سؤال حسم تنفيذي',
    title: `[${q.id}] ${title}`,
    details: `المحور: ${cat} | الموضوع: ${q.topic} | المقترح: ${q.suggestedOption}`,
    originalOwner: 'المشرف العام والقيادة',
    previousStatus: q.answered ? 'تمت الإجابة' : 'مفتوح للحسم',
    options: q.options.length > 0 ? q.options : [q.suggestedOption, 'مؤجل للنقاش لاحقاً'],
    suggestedOption: q.suggestedOption,
    defaultAction: detected.action,
    defaultTargetTaskId: detected.targetTaskId,
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : ['المشرف العام'],
  });
});

// 4. DECISIONS_36_SEED (36)
DECISIONS_36_SEED.forEach((d, i) => {
  const uid = `DEC-${d.id.replace(/^q-/, '')}`;
  const title = `[${d.legacy_question_id || d.id}] ${d.question_text}`;
  const cat = d.category || 'عام';
  const statusStr = d.resolution_status || 'معتمد';
  const detected = detectDefaultAction(`${d.question_text} ${cat} ${d.review_note || ''}`, 'قرار سابق', statusStr);

  items.push({
    uid,
    sourceCode: 'DEC_36',
    sourceLabel: 'بنك القرارات المحفوظة (36)',
    itemNumber: i + 1,
    category: cat,
    kind: 'قرار تاريخي معتمد',
    title,
    details: `التصنيف: ${cat} | القرار السابق: ${d.selected_option || 'معتمد'} | الحالة: ${statusStr}`,
    originalOwner: d.decided_by || 'المشرف العام',
    previousStatus: statusStr,
    options: d.options && d.options.length > 0 ? d.options : [d.selected_option || 'معتمد'],
    suggestedOption: d.selected_option || d.options[0] || 'معتمد',
    defaultAction: statusStr === 'cancelled' ? 'dismiss_duplicate' : detected.action,
    defaultTargetTaskId: detected.targetTaskId,
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : ['المشرف العام'],
  });
});

// 5. excelVer30 (30 Verification Checks)
excelVer30.forEach((row, i) => {
  const num = Number(row['رقم']) || (i + 1);
  const uid = `VER-${String(num).padStart(2, '0')}`;
  const title = String(row['البند'] || '');
  const cat = String(row['المحور'] || 'تحقق وتدقيق');
  const note = String(row['السياق_والتحفظ'] || row['ملاحظة_التحقق'] || '');
  const status = String(row['حالة_المعرفة'] || '');
  const detected = detectDefaultAction(`${title} ${cat} ${note}`, 'تحقق فني', status);

  items.push({
    uid,
    sourceCode: 'VER_30',
    sourceLabel: 'مصفوفة التحقق الفني (30)',
    itemNumber: num,
    category: cat,
    kind: 'تحقق فني وتدقيق',
    title: `[تحقق] ${title}`,
    details: `المجال: ${cat} | الحالة السابقة: ${status} | ${note}`,
    originalOwner: 'الفريق الفني',
    previousStatus: status,
    options: ['إلحاق بمهمة مجمعة كبند فرعي', 'تأكيد صحة المعلومة كبيان رسمي', 'إنشاء مهمة فحص ميداني', 'مستبعد'],
    suggestedOption: 'إلحاق بمهمة مجمعة كبند فرعي',
    defaultAction: detected.action === 'dismiss_duplicate' ? 'append_to_task' : detected.action,
    defaultTargetTaskId: detected.targetTaskId || 'TASK-M1',
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : ['عماد', 'موفق'],
  });
});

// 6. excelConflicts (15)
excelConflicts.forEach((row, i) => {
  const num = Number(row['رقم']) || (i + 1);
  const uid = `CONF-${String(num).padStart(2, '0')}`;
  const title = String(row['البند'] || '');
  const opt1 = String(row['الطرف_الأول_أو_الاقتراح_1'] || '');
  const opt2 = String(row['الطرف_الثاني_أو_الاقتراح_2'] || '');
  const status = String(row['الحالة_والقرار'] || '');
  const detected = detectDefaultAction(`${title} ${opt1} ${opt2}`, 'تضارب ومقترح', status);

  items.push({
    uid,
    sourceCode: 'CONF_15',
    sourceLabel: 'التضاربات والمقترحات (15)',
    itemNumber: num,
    category: 'تضاربات ومقترحات',
    kind: 'تضارب بحاجة لحسم',
    title: `[تضارب] ${title}`,
    details: `الطرف 1: ${opt1} | الطرف 2: ${opt2} | الحالة: ${status}`,
    originalOwner: 'المشرف العام',
    previousStatus: status,
    options: [opt1, opt2, 'إلحاق بمهمة مجمعة للمراجعة', 'حفظ النسختين بالأرشيف'].filter(Boolean),
    suggestedOption: opt1 || 'إلحاق بمهمة مجمعة للمراجعة',
    defaultAction: detected.action,
    defaultTargetTaskId: detected.targetTaskId,
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : ['المشرف العام'],
  });
});

// 7. excelExecTasks (15)
excelExecTasks.forEach((row, i) => {
  const num = Number(row['رقم_المهمة']) || (i + 1);
  const uid = `EXEC-${String(num).padStart(2, '0')}`;
  const title = String(row['العنوان'] || '');
  const cat = String(row['المحور'] || 'مهام تنفيذية');
  const owner = String(row['المسؤول'] || '');
  const status = String(row['الحالة'] || '');
  const details = String(row['التفاصيل'] || '');
  const detected = detectDefaultAction(`${title} ${cat} ${details}`, 'مهمة تنفيذية', status);

  items.push({
    uid,
    sourceCode: 'EXEC_15',
    sourceLabel: 'المهام التنفيذية (15)',
    itemNumber: num,
    category: cat,
    kind: 'مهمة تنفيذية قائمة',
    title: `[مهمة] ${title}`,
    details: `المشروع: ${row['المشروع']} | الأولوية: ${row['الأولوية']} | المسؤول: ${owner} | الاستحقاق: ${row['تاريخ_الاستحقاق']} | ${details}`,
    originalOwner: owner,
    previousStatus: status,
    options: ['إلحاق بمهمة مجمعة كبند فرعي', 'إبقاء كمهمة منفصلة', 'اعتماد كبيان منجز'],
    suggestedOption: 'إلحاق بمهمة مجمعة كبند فرعي',
    defaultAction: 'append_to_task',
    defaultTargetTaskId: detected.targetTaskId || 'TASK-M3',
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : (owner ? [owner] : ['عماد', 'المشرف العام']),
  });
});

// 8. MESHAWIR_INQUIRIES (12)
MESHAWIR_INQUIRIES.forEach((inq, i) => {
  const num = i + 1;
  const uid = `INQ-${String(num).padStart(2, '0')}`;
  const title = inq.question;
  const cat = inq.category;
  const detected = detectDefaultAction(`${title} ${cat} ${inq.answer}`, 'استفسار مراجعة', inq.answered ? 'تمت الإجابة' : 'مفتوح');

  items.push({
    uid,
    sourceCode: 'INQ_12',
    sourceLabel: 'الاستفسارات المعلقة (12)',
    itemNumber: num,
    category: cat,
    kind: 'استفسار وملاحظة فنية',
    title: `[استفسار] ${title}`,
    details: `القسم: ${cat} | الإجابة السابقة: ${inq.answer || 'بانتظار الحسم'} | الحالة: ${inq.answered ? 'مجاب' : 'مفتوح'}`,
    originalOwner: 'الفريق الفني',
    previousStatus: inq.answered ? 'تمت الإجابة' : 'مفتوح',
    options: ['إلحاق بمهمة مجمعة كبند فرعي', 'اعتماد الإجابة كبيان للشركة', 'مستبعد'],
    suggestedOption: inq.answer ? 'اعتماد الإجابة كبيان للشركة' : 'إلحاق بمهمة مجمعة كبند فرعي',
    defaultAction: inq.answered ? 'company_record' : 'append_to_task',
    defaultTargetTaskId: detected.targetTaskId || 'TASK-M1',
    defaultCategory: detected.category,
    defaultAssignees: detected.assignees.length > 0 ? detected.assignees : ['المشرف العام'],
  });
});

// 9. ARCHIVED_QUESTIONS (4)
ARCHIVED_QUESTIONS.forEach((aq, i) => {
  const num = i + 1;
  const uid = `ARC-${String(num).padStart(2, '0')}`;
  const title = aq.question;
  const cat = aq.category;

  items.push({
    uid,
    sourceCode: 'ARC_4',
    sourceLabel: 'الأسئلة المؤرشفة (4)',
    itemNumber: num,
    category: cat,
    kind: 'سؤال مؤرشف سابقاً',
    title: `[مؤرشف] ${title}`,
    details: `القسم: ${cat} | سبب الأرشفة: ${aq.archive_reason}`,
    originalOwner: 'الأرشيف',
    previousStatus: 'مؤرشف',
    options: ['موضوع قابل للنقاش لاحقاً', 'إلحاق بمهمة مجمعة', 'استبعاد نهائي'],
    suggestedOption: 'موضوع قابل للنقاش لاحقاً',
    defaultAction: 'discussion_topic',
    defaultTargetTaskId: 'TASK-M6',
    defaultCategory: 'أفكار ومواضيع نقاش',
    defaultAssignees: ['المشرف العام', 'فهد'],
  });
});

console.log('Successfully compiled master items count:', items.length);

// Compute similarity between items
for (let i = 0; i < items.length; i++) {
  const k1 = normalizeKey(items[i].title);
  if (k1.length < 15) continue;
  for (let j = i + 1; j < items.length; j++) {
    if (items[i].sourceCode === items[j].sourceCode) continue;
    const k2 = normalizeKey(items[j].title);
    if (k2.length < 15) continue;
    if (k1.includes(k2.slice(0, 30)) || k2.includes(k1.slice(0, 30))) {
      items[j].similarToUid = items[i].uid;
      items[j].similarSource = items[i].sourceLabel;
    }
  }
}

fs.writeFileSync('./scripts/master_753_items.json', JSON.stringify(items, null, 2), 'utf8');
console.log('Wrote ./scripts/master_753_items.json');

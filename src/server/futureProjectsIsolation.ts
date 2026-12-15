import type {
  CompanyApprovedRecord,
  FutureProjectGroup,
  FutureProjectRecord,
  MarketingTopicItem,
} from '../types/crm';
import type { CrmRuntimeDatabase } from './dbStore';

const MOVE_WHOLE_TASK_IDS = new Set<string>([
  'TASK-M9',
  'tsk-reg-020',
  'tsk-reg-076',
  'tsk-reg-353',
  'tsk-q26-022',
  'tsk-q26-023',
  'tsk-q26-060',
  'tsk-q26-076',
  'tsk-dec-dec-034',
  'tsk-dec-dec-035',
  'tsk-exec-09',
  'tsk-exec-10',
  'tsk-exec-14',
  'tsk-inq-07',
]);

const SHARED_TASK_IDS_KEEP_4B = new Set<string>([
  'tsk-reg-209',
  'tsk-q26-066',
  'TASK-M4',
  'TASK-M8',
  'TASK-M10',
  'TASK-M11',
]);

export function isMarketingAgencyFor4BText(text: string): boolean {
  const s = String(text || '');
  const mentionsMarketingAgency = /وكالة مناسبة|شركات الدعاية والتسويق|وكالة دعاية|وكالة إعلانية/.test(s);
  const mentions4B = /فور بي|\b4b\b/i.test(s);
  const mentionsWikalaOrDaro = /wikala|wekala|سوق وكالة|تطبيق وكالة|منصة وكالة|دارو|daro/i.test(s);
  return mentionsMarketingAgency && mentions4B && !mentionsWikalaOrDaro;
}

export function isNon4BProjectText(text: string): boolean {
  const s = String(text || '');
  if (!s.trim()) return false;
  if (isMarketingAgencyFor4BText(s)) return false;
  return /(دارو|داره|daro|wikala|wekala|المصرية الكويتية|الشركة الكويتية|شركة تابعة|الشركة التابعة|الشركة التكنولوجية التابعة|الشركة التكنولوجية الجديدة|سياحة وفنادق|شركات السياحة والفنادق|تأجير السيارات\s*—\s*منصة دارو|وكالة)/i.test(
    s
  );
}

export function inferFutureProjectGroup(text: string): FutureProjectGroup {
  const s = String(text || '');
  if (/المصرية الكويتية|الكويتية|شركة تابعة|الشركة التابعة|الشركة التكنولوجية|الهدف .* للشركة التابعة|مظلة استثمارية/i.test(s)) {
    return 'kuwait_subsidiary';
  }
  if (/دارو|داره|daro|السياحة والفنادق|شركات السياحة|الطيران الداخلي|تأجير السيارات|nile travel|pyramids luxury|red sea golden|tour-0/i.test(s)) {
    return 'daro';
  }
  if (/وكالة|wikala|wekala|سوق النخبة|keystore|vercel/i.test(s)) {
    return 'wikala';
  }
  return 'future_ideas';
}

export function isolateNon4BToFutureProjects(db: CrmRuntimeDatabase): {
  isolatedCount: number;
  cleanedCount: number;
} {
  const now = new Date().toISOString();
  const companyId = db.companySettings?.companyId || 'default-company';
  db.tables = db.tables || {};
  if (!Array.isArray(db.tables.future_projects)) {
    db.tables.future_projects = [];
  }

  const existingFp = db.tables.future_projects as FutureProjectRecord[];
  const existingKeys = new Set<string>(
    existingFp.map((item) => `${item.sourceSection}:${item.sourceId}`)
  );

  let isolatedCount = 0;
  let cleanedCount = 0;

  const pushFutureRecord = (
    input: Omit<FutureProjectRecord, 'id' | 'company_id' | 'isolatedAt'>
  ) => {
    const key = `${input.sourceSection}:${input.sourceId}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);
    existingFp.push({
      id: `fp-${input.sourceSection}-${input.sourceId}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
      company_id: companyId,
      isolatedAt: now,
      updated_at: now,
      ...input,
    });
    isolatedCount += 1;
  };

  // 1. Company Settings Projects
  if (db.companySettings && Array.isArray(db.companySettings.projects)) {
    const keptProjects = [];
    for (const proj of db.companySettings.projects) {
      const text = `${proj.id || ''} ${proj.code || ''} ${proj.name || ''} ${proj.description || ''}`;
      if (proj.id === 'proj-daro' || proj.id === 'proj-wikala' || isNon4BProjectText(text)) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'project_def',
          sourceId: String(proj.id || proj.code || proj.name),
          title: proj.name || proj.code || 'مشروع مستقبلي',
          details: proj.description || `مشروع منفصل معزول (${proj.code || ''}) خارج نطاق 4B الحالي.`,
          owner: 'المشرف العام',
          status: 'مؤجل / مشروع مستقبلي',
          originalPayload: proj,
        });
      } else {
        keptProjects.push(proj);
      }
    }
    db.companySettings.projects = keptProjects;
    if (/دارو|وكالة|daro|wikala/i.test(db.companySettings.companyTagline || '')) {
      db.companySettings.companyTagline = 'منصة إدارة 4B الموحدة والعمليات والمالية ومقر المعادي';
      cleanedCount += 1;
    }
  }

  // 2. Apps Table
  if (Array.isArray(db.tables.apps)) {
    const keptApps = [];
    for (const app of db.tables.apps) {
      const id = String(app.id || '');
      const text = `${id} ${app.name || ''} ${app.description || ''}`;
      if (id !== 'app-4b-unified' && (id === 'app-daro' || id === 'app-wikala' || isNon4BProjectText(text))) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'app',
          sourceId: id,
          title: String(app.name || id),
          details: String(app.description || 'تطبيق مستقبلي خارج نطاق تشغيل 4B الحالي.'),
          owner: 'المشرف العام',
          status: String(app.status || 'مؤجل'),
          originalPayload: app,
        });
      } else {
        keptApps.push(app);
      }
    }
    db.tables.apps = keptApps;
  }

  // 3. Deliverables Table
  if (Array.isArray(db.tables.deliverables)) {
    const keptDeliverables = [];
    for (const dlv of db.tables.deliverables) {
      const appId = String(dlv.app_id || '');
      const text = `${dlv.id || ''} ${appId} ${dlv.item || ''} ${dlv.notes || ''}`;
      if (appId === 'app-daro' || appId === 'app-wikala' || (appId !== 'app-4b-unified' && isNon4BProjectText(text))) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'deliverable',
          sourceId: String(dlv.id),
          title: String(dlv.item || 'بند تسليم مستقبلي'),
          details: `المرحلة: ${dlv.stage || '-'} · التقدم: ${dlv.progress_pct ?? 0}%${dlv.notes ? ` · ${dlv.notes}` : ''}`,
          owner: String(dlv.owner || 'المشرف العام'),
          status: String(dlv.status || 'مؤجل'),
          originalPayload: dlv,
        });
      } else {
        if (String(dlv.id) === 'dlv-4b-tsk-q26-024' && /WIKALA|DARO|وكالة|دارو/i.test(String(dlv.item || ''))) {
          pushFutureRecord({
            projectGroup: 'future_ideas',
            sourceSection: 'deliverable',
            sourceId: `${dlv.id}-multiapp-note`,
            title: 'ملاحظة فصل قواعد بيانات ومستودعات المشاريع المستقبلية (WIKALA / DARO)',
            details: String(dlv.item),
            owner: String(dlv.owner || 'المشرف العام'),
            status: 'مرجع معماري محفوظ',
            originalPayload: { ...dlv },
          });
          dlv.item = 'فصل قواعد البيانات ولوحات الإدارة ومستودعات Git لتطبيق 4B الموحد وفق حوكمة النظام';
          cleanedCount += 1;
        }
        keptDeliverables.push(dlv);
      }
    }
    db.tables.deliverables = keptDeliverables;
  }

  // 4. App Team Table
  if (Array.isArray(db.tables.team)) {
    const keptTeam = [];
    for (const tm of db.tables.team) {
      const appId = String(tm.app_id || '');
      const text = `${tm.id || ''} ${appId} ${tm.title || ''} ${tm.person || ''}`;
      if (appId === 'app-daro' || appId === 'app-wikala' || (appId !== 'app-4b-unified' && isNon4BProjectText(text))) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'team',
          sourceId: String(tm.id),
          title: `${tm.person || 'عضو'} — ${tm.title || ''}`,
          details: `التطبيق: ${appId === 'app-daro' ? 'DARO' : appId === 'app-wikala' ? 'WIKALA' : appId} · المستوى: ${tm.level || '-'}`,
          owner: String(tm.person || 'المشرف العام'),
          status: 'مؤرشف ضمن المشاريع المستقبلية',
          originalPayload: tm,
        });
      } else {
        keptTeam.push(tm);
      }
    }
    db.tables.team = keptTeam;
  }

  // 5. Users (Archive & Isolate non-4B roles like tourism-karim)
  if (Array.isArray(db.users)) {
    const removedUserIds = new Set<string>();
    const keptUsers = [];
    for (const u of db.users) {
      const text = `${u.id} ${u.username} ${u.department || ''} ${u.jobTitle || ''} ${u.adminNote || ''}`;
      const isNon4BUser =
        u.id === 'tourism-karim' ||
        u.username.toLowerCase() === 'karim' ||
        String(u.rolePreset) === 'app_daro_lead' ||
        String(u.rolePreset) === 'app_wikala_lead' ||
        (!u.isSuperAdmin && isNon4BProjectText(text));

      if (isNon4BUser) {
        removedUserIds.add(u.id);
        const { passwordHash: _h, passwordSalt: _s, ...safeUser } = u;
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'user_account',
          sourceId: u.id,
          title: `حساب مشروع مستقبلي: ${u.displayLabel} (@${u.username})`,
          details: `${u.department || ''} · ${u.jobTitle || ''}${u.adminNote ? ` · ${u.adminNote}` : ''}`,
          owner: u.displayLabel,
          status: 'حساب معزول لغير 4B',
          originalPayload: safeUser,
        });
      } else {
        keptUsers.push(u);
      }
    }
    db.users = keptUsers;
    if (removedUserIds.size > 0 && db.sessions) {
      for (const [token, sess] of Object.entries(db.sessions)) {
        if (removedUserIds.has(sess.userId)) {
          delete db.sessions[token];
        }
      }
    }
  }

  // 6. Tourism Suppliers (belongs to DARO)
  if (Array.isArray(db.tables.tourism_suppliers) && db.tables.tourism_suppliers.length > 0) {
    for (const ts of db.tables.tourism_suppliers) {
      pushFutureRecord({
        projectGroup: 'daro',
        sourceSection: 'tourism_supplier',
        sourceId: String(ts.id),
        title: `${ts.nameAr || ts.nameEn || 'مورد سياحي'} (${ts.supplierCode || ts.id})`,
        details: `${ts.governorate || ''} · المسؤول: ${ts.managerName || '-'} · ${ts.notes || ts.commissionOrTerms || ''}`,
        owner: String(ts.managerName || 'كريم / دارو'),
        status: String(ts.status || 'مؤجل لمنصة DARO'),
        originalPayload: ts,
      });
    }
    db.tables.tourism_suppliers = [];
  }

  // 7. Task Assignments & Checklists
  if (Array.isArray(db.taskAssignments)) {
    const keptTasks = [];
    for (const task of db.taskAssignments) {
      const taskText = `${task.taskTitle || ''} ${task.category || ''} ${task.notificationNote || ''}`;
      const shouldMoveWhole =
        MOVE_WHOLE_TASK_IDS.has(task.id) ||
        (!SHARED_TASK_IDS_KEEP_4B.has(task.id) && isNon4BProjectText(taskText));

      if (shouldMoveWhole) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(taskText),
          sourceSection: 'task',
          sourceId: task.id,
          title: task.taskTitle,
          details: `${task.notificationNote || ''}${
            Array.isArray(task.checklistItems) && task.checklistItems.length > 0
              ? ` · عدد البنود الفرعية: ${task.checklistItems.length}`
              : ''
          }`.trim(),
          owner: task.assigneeName || 'المشرف العام',
          status: task.status || 'معزول للمشاريع المستقبلية',
          originalPayload: task,
        });
        continue;
      }

      // Clean specific shared tasks
      if (task.id === 'tsk-q26-066' && /WIKALA|DARO|وكالة|دارو/i.test(task.taskTitle || '')) {
        pushFutureRecord({
          projectGroup: 'future_ideas',
          sourceSection: 'task_checklist',
          sourceId: 'tsk-q26-066-non4b-scope',
          title: 'ربط مستندات المدير المالي المستقبلية بمشاريع WIKALA وDARO',
          details: task.taskTitle,
          owner: task.assigneeName || 'هاني',
          status: 'معزول للمشاريع المستقبلية',
          originalPayload: { taskId: task.id, originalTitle: task.taskTitle },
        });
        task.taskTitle = '[Q26-066] تصنيف مستندات المدير المالي (ملفات Word/Excel/PDF المرفوعة) وربطها بمشروع 4B في مكتبة المستندات:';
        cleanedCount += 1;
      }

      if (task.id === 'TASK-M11') {
        if (/الشركات التابعه|التابعة/i.test(task.taskTitle || '')) {
          task.taskTitle = 'توثيق الملكية الفكرية وبناء الفريق والتعاقدات لـ 4B';
          task.notificationNote = 'متابعة توثيق الملكية الفكرية وبناء الفريق والتعاقدات القانونية لمنظومة 4B.';
          cleanedCount += 1;
        }
      }

      if (Array.isArray(task.checklistItems) && task.checklistItems.length > 0) {
        const keptChecklist = [];
        for (const chk of task.checklistItems) {
          const chkText = String(chk.text || '');
          const isSharedDomainOrDevChk =
            chk.id === 'chk-dec-dec-029' ||
            chk.id === 'chk-q26-013' ||
            chk.id === 'chk-ver-17' ||
            chk.id === 'chk-q26-039';

          if (isSharedDomainOrDevChk && isNon4BProjectText(chkText)) {
            pushFutureRecord({
              projectGroup: inferFutureProjectGroup(chkText),
              sourceSection: 'task_checklist',
              sourceId: `${task.id}-${chk.id}-scope`,
              title: `بند مستقبلي معزول من (${task.taskTitle})`,
              details: chkText,
              owner: task.assigneeName || 'المشرف العام',
              status: chk.done ? 'مكتمل قبل العزل' : 'مؤجل للمشاريع المستقبلية',
              originalPayload: { parentTaskId: task.id, checklistItem: { ...chk } },
            });

            if (chk.id === 'chk-dec-dec-029') {
              chk.text = '[q-029] موعد تجديد وتأمين النطاق الرسمي لمنظومة 4B (`mashawer.com.eg`):';
            } else if (chk.id === 'chk-q26-013') {
              chk.text = '[Q26-013] تثبيت البريد الرسمي للمطورين الذي تُربط عليه حسابات النشر والخدمات السحابية لتطبيق 4B الموحد:';
            } else if (chk.id === 'chk-ver-17') {
              chk.text = '[تحقق] فريق الدعاية المعيّن وخطة الـ 12 شهراً لإطلاق واستدامة تطبيق 4B الموحد';
            } else if (chk.id === 'chk-q26-039') {
              chk.text = '[Q26-039] خطة تجديد وحوكمة نطاقات 4B الرئيسية (mashawer.com.eg و4b.com.eg) وتحديد المسجل الرسمي (EC Egypt أو دولي):';
            }
            cleanedCount += 1;
            keptChecklist.push(chk);
            continue;
          }

          if (isNon4BProjectText(chkText)) {
            pushFutureRecord({
              projectGroup: inferFutureProjectGroup(chkText),
              sourceSection: 'task_checklist',
              sourceId: `${task.id}-${chk.id}`,
              title: chkText,
              details: `مستخرج من المهمة: ${task.taskTitle}`,
              owner: task.assigneeName || 'المشرف العام',
              status: chk.done ? 'مكتمل قبل العزل' : 'معزول للمشاريع المستقبلية',
              originalPayload: { parentTaskId: task.id, checklistItem: chk },
            });
          } else {
            keptChecklist.push(chk);
          }
        }
        task.checklistItems = keptChecklist;
        if (keptChecklist.length > 0 && task.status !== 'ملغي') {
          const done = keptChecklist.filter((c) => c.done).length;
          task.progressPct = Math.round((done / keptChecklist.length) * 100);
        }
      }

      keptTasks.push(task);
    }
    db.taskAssignments = keptTasks;
  }

  // 8. Wanted Domains
  if (Array.isArray(db.tables.wanted_domains)) {
    const keptDomains = [];
    for (const dom of db.tables.wanted_domains) {
      const text = `${dom.id || ''} ${dom.domain || ''} ${dom.name || ''} ${dom.notes || ''}`;
      if (dom.id === 'wdom-02' || dom.id === 'wdom-03' || isNon4BProjectText(text)) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'domain',
          sourceId: String(dom.id || dom.domain || dom.name),
          title: String(dom.domain || dom.name || 'نطاق مستقبلي'),
          details: String(dom.notes || dom.purpose || `نطاق محجوز لمشروع مستقبلي خارج 4B`),
          owner: String(dom.owner || 'إدارة التكنولوجيا'),
          status: String(dom.status || 'نطاق مستقبلي'),
          originalPayload: dom,
        });
      } else {
        keptDomains.push(dom);
      }
    }
    db.tables.wanted_domains = keptDomains;
  }

  // 9. Providers
  if (Array.isArray(db.tables.providers)) {
    const keptProviders = [];
    for (const prov of db.tables.providers) {
      const id = String(prov.id || '');
      const text = `${id} ${prov.name || ''} ${prov.notes || ''}`;
      if (id === 'prov-vercel-wikala' || id === 'prov-twilio') {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'provider',
          sourceId: id,
          title: String(prov.name || id),
          details: `${prov.category || ''} · ${prov.notes || ''} ${prov.url ? `(${prov.url})` : ''}`.trim(),
          owner: String(prov.owner || 'إدارة التكنولوجيا'),
          status: String(prov.status || 'مزود مستقبلي'),
          originalPayload: prov,
        });
        continue;
      }

      if (id === 'prov-broadnet' && /Daro|Wikala/i.test(String(prov.notes || ''))) {
        pushFutureRecord({
          projectGroup: 'future_ideas',
          sourceSection: 'provider',
          sourceId: `${id}-sender-ids`,
          title: 'معرّفات إرسال SMS المحجوزة مستقبلاً (Daro / Wikala)',
          details: String(prov.notes),
          owner: String(prov.owner || 'إدارة التكنولوجيا'),
          status: 'مرجع محفوظ',
          originalPayload: { id, originalNotes: prov.notes },
        });
        prov.notes = '10,000 رسالة OTP + 10,000 رسالة Bulk | Sender IDs: 4B / EPL / BROADNET | WebSMPP :8443 & SMPP 196.204.229.70:8899';
        cleanedCount += 1;
      } else if (id === 'prov-github-mashweer' && /daro/i.test(String(prov.notes || ''))) {
        pushFutureRecord({
          projectGroup: 'daro',
          sourceSection: 'provider',
          sourceId: `${id}-daro-repo`,
          title: 'مستودع GitHub المستقبلي: daro-cargo-system',
          details: String(prov.notes),
          owner: String(prov.owner || 'إدارة التكنولوجيا'),
          status: 'مرجع محفوظ',
          originalPayload: { id, originalNotes: prov.notes },
        });
        prov.notes = '4b-passenger-app | 4b-captain-app (تطبيق 4B الموحد)';
        cleanedCount += 1;
      } else if (id === 'prov-figma-design' && /Wikala|Daro/i.test(`${prov.name || ''} ${prov.notes || ''}`)) {
        pushFutureRecord({
          projectGroup: 'future_ideas',
          sourceSection: 'provider',
          sourceId: `${id}-figma-links`,
          title: 'ملفات Figma الخاصة بتطبيقات Wikala و Daro (3214-2)',
          details: `${prov.name} — ${prov.notes}`,
          owner: String(prov.owner || 'م/ سامح ياسين'),
          status: 'تصاميم مستقبلية محفوظة',
          originalPayload: { id, originalName: prov.name, originalNotes: prov.notes },
        });
        prov.name = 'فيجما (Figma — تصاميم 4B Mobs & Backlog)';
        prov.notes = 'مشاوير / 4B backlog (221-63531)';
        cleanedCount += 1;
      } else if (id === 'prov-qeema-qts-redline' && /وكالة|دارو/i.test(String(prov.notes || ''))) {
        pushFutureRecord({
          projectGroup: 'future_ideas',
          sourceSection: 'provider',
          sourceId: `${id}-dev-scope`,
          title: 'نطاق تطوير وكالة ودارو ضمن تعاقد قيمة تك المستقبلي',
          details: String(prov.notes),
          owner: String(prov.owner || 'الإدارة التنفيذية'),
          status: 'مرجع محفوظ',
          originalPayload: { id, originalNotes: prov.notes },
        });
        prov.notes = 'تطوير تطبيق 4B الموحد | Dell R640 / Z440 / Cisco 3850';
        cleanedCount += 1;
      }

      keptProviders.push(prov);
    }
    db.tables.providers = keptProviders;
  }

  // 10. Legal Records (scrub DARO/WIKALA mention from active IP record)
  if (Array.isArray(db.tables.legal_records)) {
    for (const leg of db.tables.legal_records) {
      const combined = `${leg.summary || ''} ${leg.bodyText || ''}`;
      if (/وكالة|دارو|wikala|daro/i.test(combined)) {
        pushFutureRecord({
          projectGroup: 'future_ideas',
          sourceSection: 'decision',
          sourceId: `legal-${leg.id}-non4b`,
          title: `ملكية فكرية وعلامات تجارية مستقبلية (دارو ووكالة)`,
          details: combined,
          owner: String(leg.counselName || 'محمد مصطفى'),
          status: 'مرجع قانوني مستقبلي',
          originalPayload: { ...leg },
        });
        leg.summary = String(leg.summary || '').replace(/تطبيقات\s*4B\s*ووكالة\s*ودارو/g, 'تطبيق 4B الموحد');
        leg.bodyText = String(leg.bodyText || '').replace(/تطبيقات\s*4B\s*ووكالة\s*ودارو/g, 'تطبيق 4B الموحد');
        cleanedCount += 1;
      }
    }
  }

  // 11. Marketing Topics & Progress
  if (Array.isArray(db.tables.marketing_topics)) {
    const keptTopics: MarketingTopicItem[] = [];
    for (const mt of db.tables.marketing_topics as MarketingTopicItem[]) {
      const text = `${mt.id} ${mt.title} ${mt.targetApp} ${mt.notes || ''}`;
      if (mt.id === 'mkt-topic-4') {
        if (/WIKALA|DARO|الثلاثة/i.test(mt.targetApp || '')) {
          mt.targetApp = '4B';
          cleanedCount += 1;
        }
        keptTopics.push(mt);
        continue;
      }
      if (mt.id === 'mkt-topic-2' || mt.id === 'mkt-topic-3' || mt.id === 'idea-topic-5' || isNon4BProjectText(text)) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'marketing_topic',
          sourceId: mt.id,
          title: mt.title,
          details: `النطاق: ${mt.targetApp} · ${mt.notes || ''}`.trim(),
          owner: mt.owner || 'فريق التسويق والإدارة',
          status: mt.status || 'مؤجل للمشاريع المستقبلية',
          originalPayload: mt,
        });
      } else {
        keptTopics.push(mt);
      }
    }
    db.tables.marketing_topics = keptTopics.map((t, idx) => ({
      ...t,
      topicNumber: idx + 1,
    }));
  }

  if (Array.isArray(db.tables.marketing_app_progress)) {
    const keptProg = [];
    for (const p of db.tables.marketing_app_progress) {
      if (p.appCode === 'DARO' || p.appCode === 'WIKALA' || isNon4BProjectText(`${p.appCode} ${p.appName}`)) {
        pushFutureRecord({
          projectGroup: p.appCode === 'DARO' ? 'daro' : p.appCode === 'WIKALA' ? 'wikala' : 'future_ideas',
          sourceSection: 'marketing_topic',
          sourceId: `mkt-prog-${p.id}`,
          title: `تقدم تسويق ${p.appName || p.appCode}`,
          details: `${p.currentStage || ''} · ${p.notes || ''}`,
          owner: p.updatedBy || 'فريق التسويق',
          status: 'معزول للمشاريع المستقبلية',
          originalPayload: p,
        });
      } else {
        keptProg.push(p);
      }
    }
    db.tables.marketing_app_progress = keptProg;
  }

  // 12. Decisions Log
  if (Array.isArray(db.tables.decisions_log)) {
    const keptDecisions = [];
    for (const dec of db.tables.decisions_log) {
      const text = `${dec.id} ${dec.question_text || ''} ${dec.selected_option || ''} ${dec.custom_answer || ''}`;
      if (dec.id === 'dec-029') {
        if (/wikala|daro|الثلاثة/i.test(dec.question_text || '')) {
          pushFutureRecord({
            projectGroup: 'future_ideas',
            sourceSection: 'decision',
            sourceId: `${dec.id}-domains`,
            title: 'قرار تجديد النطاقات المستقبلية (wikala.com.eg / daro.eg)',
            details: `${dec.question_text} — ${dec.selected_option || ''}`,
            owner: String(dec.decided_by || 'المشرف العام'),
            status: 'قرار محفوظ للمستقبل',
            originalPayload: { ...dec },
          });
          dec.question_text = 'موعد تجديد وتأمين النطاق الرسمي لمنظومة 4B (`mashawer.com.eg`):';
          cleanedCount += 1;
        }
        keptDecisions.push(dec);
        continue;
      }
      if (dec.id === 'dec-034' || dec.id === 'dec-035' || isNon4BProjectText(text)) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'decision',
          sourceId: String(dec.id),
          title: String(dec.question_text || dec.id),
          details: `${dec.selected_option || ''} ${dec.custom_answer ? `· ${dec.custom_answer}` : ''}`.trim(),
          owner: String(dec.decided_by || 'المشرف العام'),
          status: 'قرار خاص بالمشاريع المستقبلية',
          originalPayload: dec,
        });
      } else {
        keptDecisions.push(dec);
      }
    }
    db.tables.decisions_log = keptDecisions;
  }

  // 13. Company Approved Records
  if (Array.isArray(db.companyApprovedRecords)) {
    const keptApproved: CompanyApprovedRecord[] = [];
    for (const rec of db.companyApprovedRecords) {
      if (rec.id === 'cmp-reg-436') {
        keptApproved.push(rec);
        continue;
      }
      const text = `${rec.id} ${rec.title} ${rec.valueSummary}`;
      if (rec.id === 'cmp-rec-paused-apps' || rec.id === 'cmp-reg-075' || isNon4BProjectText(text)) {
        pushFutureRecord({
          projectGroup: inferFutureProjectGroup(text),
          sourceSection: 'approved_record',
          sourceId: rec.id,
          title: rec.title,
          details: rec.valueSummary,
          owner: rec.approvedBy || 'المشرف العام',
          status: 'سجل معزول للمشاريع المستقبلية',
          originalPayload: rec,
        });
      } else {
        keptApproved.push(rec);
      }
    }
    db.companyApprovedRecords = keptApproved.map((r, i) => ({
      ...r,
      recordNumber: i + 1,
      sortOrder: i + 1,
    }));
  }

  // 14. Rack Port Test Label Clean-up
  if (Array.isArray(db.tables.meshawir_rack_ports)) {
    for (const port of db.tables.meshawir_rack_ports) {
      if (String(port.id) === 'c3850-p35' && /وكالة|دارو/i.test(String(port.notes || ''))) {
        port.notes = 'مجهز لاختبار تطبيق 4B الموحد';
        cleanedCount += 1;
      }
    }
  }

  db.fourBOnlyIsolationVersion = 1;
  return { isolatedCount, cleanedCount };
}

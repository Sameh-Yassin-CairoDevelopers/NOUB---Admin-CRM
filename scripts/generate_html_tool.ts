import fs from 'node:fs';
import path from 'node:path';

const items = JSON.parse(fs.readFileSync('./scripts/master_753_items.json', 'utf8'));

const INITIAL_MASTER_TASKS = [
  {
    id: "TASK-M1",
    title: "المراجعة التقنية والأمنية الشاملة لتطبيق 4B الموحد (خرائط + APK + سيرفرات + أمان)",
    department: "تكنولوجيا وبرمجيات",
    priority: "حرجة",
    assignees: ["المشرف العام", "عماد", "موفق"],
    description: "مهمة مجمعة تضم كافة نقاط الفحص البرمجي، نسخة APK، Google Maps، NestJS، BullMQ، إشعارات FCM/APNs، السحابة، وكافة اختبارات الأمان والتكاملات التقنية."
  },
  {
    id: "TASK-M2",
    title: "خطة التشغيل الميداني والتسعير وضبط الكباتن لتطبيق 4B الموحد",
    department: "العمليات والتشغيل",
    priority: "حرجة",
    assignees: ["موفق", "عماد", "عمرو"],
    description: "تسعير الرحلات، النطاق الجغرافي، اشتراطات قبول الكباتن وفحص المركبات، سياسة الإلغاء، تغطية Add Stop، وغرفة العمليات NOC."
  },
  {
    id: "TASK-M3",
    title: "تجهيز وتقفيل غرفة السيرفرات ومقر المعادي والشبكة والنسخ الاحتياطي",
    department: "البنية التحتية والشبكات",
    priority: "حرجة",
    assignees: ["موفق", "عماد"],
    description: "راك Perla 27U، سويتش سيسكو 3850، راوتر ER8411، سنترال 604A، الكاميرات الـ 16، الـ UPS، التكييف، وWireGuard والنسخ الاحتياطي الليلي 3:00 ص."
  },
  {
    id: "TASK-M4",
    title: "المراجعة المالية الشاملة: الفواتير المسجلة + الإيجارات + Fawry + عقود WE",
    department: "الإدارة المالية والفواتير",
    priority: "حرجة",
    assignees: ["المشرف العام", "هاني", "أشرف"],
    description: "مطابقة كافة الفواتير (ديجيتال دريمز 59,625، WE Data 151,004.97، QTS، رد لاين، تكنو، طيبة)، قيود إيجار المقر 550,000 ج.م، وتسويات الكباتن وبوابات الدفع."
  },
  {
    id: "TASK-M5",
    title: "الملف القانوني والحوكمة: LTRA + إلزام قيمة تك + سياسة الخصوصية والعقود",
    department: "الشؤون القانونية والتراخيص",
    priority: "حرجة",
    assignees: ["المشرف العام", "محمد مصطفى"],
    description: "ترخيص النقل الذكي LTRA (قانون 87/2018)، إلزام قيمة تك بالسورس كود ومحاضر التسليم M1-M5، سياسة الخصوصية، إيداعات ITIDA، وDUNS."
  },
  {
    id: "TASK-M6",
    title: "المشاريع والأفكار الاستراتيجية والتقفيل التنفيذي وخطط الإطلاق",
    department: "الإدارة التنفيذية والمشاريع",
    priority: "عالية",
    assignees: ["المشرف العام", "فهد"],
    description: "تقفيل مراحل 4B، حسم الهوية التجارية الرسمية على المتاجر، عقود الشركات B2B (مثل لامبادا)، وترتيب أولويات المشاريع والأفكار المستقبلية."
  },
  {
    id: "TASK-M7",
    title: "جاهزية خدمة العملاء والسنترال 604A وقنوات الدعم وطوارئ SOS",
    department: "خدمة العملاء والكول سنتر",
    priority: "عالية",
    assignees: ["عماد", "بسام"],
    description: "تفعيل تحويلات السنترال وتطبيق Wave، ربط الخط الساخن وزر طوارئ SOS من التطبيق، وتجهيز 8 مقاعد كول سنتر بالقاعة الكبرى."
  },
  {
    id: "TASK-M8",
    title: "خطة التدشين التسويقي والدعاية السنوية (الأولوية: 4B ديسمبر)",
    department: "التسويق والدعاية",
    priority: "عالية",
    assignees: ["محمد محسن", "فهد"],
    description: "حملة إطلاق 4B الموحد لشهر ديسمبر 2026، مواد الهوية البصرية، ومطبوعات باقات B2B للشركات."
  },
  {
    id: "TASK-M9",
    title: "ملف منصتي دارو (DARO) ووكالة (WIKALA) — متابعة المشرف العام",
    department: "مشاريع إضافية مؤجلة",
    priority: "متوسطة",
    assignees: ["المشرف العام"],
    description: "متابعة خاصة بالمشرف العام لحين استقرار 4B الموحد: استلام لوحات التحكم، متابعة الـ APK، وفصل النطاقات التشغيلية."
  },
  {
    id: "TASK-M10",
    title: "بنود المتابعة الميدانية والمهام الإدارية العامة عند عماد وسامح",
    department: "المتابعة الميدانية والتشغيل",
    priority: "متوسطة",
    assignees: ["عماد", "المشرف العام"],
    description: "تضم بنود التسليم والتنفيذ الميداني التاريخية المشتركة في المقر مع الفنيين والموردين."
  }
];

const TEAM_MEMBERS = [
  "المشرف العام",
  "فهد (الإدارة التنفيذية)",
  "عماد (هندسة النظم والبنية التحتية)",
  "موفق (إدارة العمليات)",
  "هاني (الإدارة المالية)",
  "أشرف (المحاسبة والعهد)",
  "محمد مصطفى (الشؤون القانونية)",
  "عمرو (العمليات والميدان)",
  "محمد محسن (التسويق والدعاية)",
  "أحمد عبيد (التكنولوجيا)",
  "بسام (خدمة العملاء والدعم)",
  "م/ سامح",
  "شركة QTS",
  "شركة رد لاين",
  "شركة قيمة تك",
  "المصرية للاتصالات WE"
];

console.log(`Loaded ${items.length} items. Generating HTML...`);

const htmlContent = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>بنك الأسئلة والمهام الشامل (753 بنداً) — أداة العمل والفرز المستقلة</title>
  <style>
    :root {
      --bg: #0b1120;
      --bg-surface: #131d31;
      --bg-card: #18233a;
      --bg-card-hover: #1e2c48;
      --border: #263554;
      --border-accent: #3b82f6;
      --text: #f1f5f9;
      --text-muted: #94a3b8;
      --text-accent: #60a5fa;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --gold: #f59e0b;
      --gold-bg: rgba(245, 158, 11, 0.12);
      --green: #10b981;
      --green-bg: rgba(16, 185, 129, 0.12);
      --red: #ef4444;
      --red-bg: rgba(239, 68, 68, 0.12);
      --purple: #a855f7;
      --purple-bg: rgba(168, 85, 247, 0.12);
      --cyan: #06b6d4;
      --cyan-bg: rgba(6, 182, 212, 0.12);
      --radius: 12px;
      --shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.4);
    }

    body.light-mode {
      --bg: #f8fafc;
      --bg-surface: #f1f5f9;
      --bg-card: #ffffff;
      --bg-card-hover: #f8fafc;
      --border: #e2e8f0;
      --border-accent: #2563eb;
      --text: #0f172a;
      --text-muted: #64748b;
      --text-accent: #2563eb;
      --accent: #2563eb;
      --accent-hover: #1d4ed8;
      --gold: #d97706;
      --gold-bg: rgba(217, 119, 6, 0.1);
      --green: #059669;
      --green-bg: rgba(5, 150, 105, 0.1);
      --red: #dc2626;
      --red-bg: rgba(220, 38, 38, 0.1);
      --purple: #9333ea;
      --purple-bg: rgba(147, 51, 234, 0.1);
      --cyan: #0891b2;
      --cyan-bg: rgba(8, 145, 178, 0.1);
      --shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.08);
    }

    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: Tajawal, Cairo, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background-color: var(--bg);
      color: var(--text);
      line-height: 1.6;
      font-size: 14px;
      transition: background-color 0.2s, color 0.2s;
      padding-bottom: 80px;
    }

    /* Sticky Header */
    header.sticky-header {
      position: sticky;
      top: 0;
      z-index: 100;
      background-color: var(--bg-surface);
      border-bottom: 1px solid var(--border);
      box-shadow: var(--shadow);
      padding: 12px 20px;
    }
    .header-top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }
    .brand-title {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .brand-badge {
      background: linear-gradient(135deg, #2563eb, #1e40af);
      color: white;
      font-weight: 800;
      padding: 4px 10px;
      border-radius: 8px;
      font-size: 13px;
      letter-spacing: 0.5px;
    }
    .header-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background-color: var(--bg-card);
      color: var(--text);
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      transition: all 0.15s;
    }
    .btn:hover { background-color: var(--bg-card-hover); border-color: var(--text-muted); }
    .btn-primary { background-color: var(--accent); color: white; border-color: var(--accent); }
    .btn-primary:hover { background-color: var(--accent-hover); }
    .btn-gold { background-color: var(--gold); color: #0b1120; border-color: var(--gold); }
    .btn-success { background-color: var(--green); color: white; border-color: var(--green); }
    .btn-sm { padding: 4px 10px; font-size: 11px; }

    /* Progress & Counters */
    .progress-bar-container {
      width: 100%;
      height: 8px;
      background-color: var(--border);
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 10px;
    }
    .progress-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #10b981, #3b82f6);
      width: 0%;
      transition: width 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }
    .counters-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      font-size: 11px;
    }
    .counter-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 10px;
      border-radius: 6px;
      background-color: var(--bg-card);
      border: 1px solid var(--border);
      font-weight: 700;
    }
    .counter-pill .num {
      font-family: monospace;
      font-size: 13px;
      color: var(--text-accent);
    }
    .save-indicator {
      margin-right: auto;
      font-size: 11px;
      color: var(--green);
      display: flex;
      align-items: center;
      gap: 4px;
      font-weight: 600;
    }

    /* Main Container & Tabs */
    .container {
      max-width: 1440px;
      margin: 0 auto;
      padding: 16px 20px;
    }
    .nav-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      border-bottom: 2px solid var(--border);
      margin-bottom: 20px;
    }
    .tab-btn {
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 700;
      border: none;
      background: none;
      color: var(--text-muted);
      cursor: pointer;
      border-bottom: 3px solid transparent;
      margin-bottom: -2px;
      transition: all 0.15s;
    }
    .tab-btn:hover { color: var(--text); }
    .tab-btn.active {
      color: var(--text-accent);
      border-bottom-color: var(--accent);
    }

    /* Filters Box */
    .filter-panel {
      background-color: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 16px;
      margin-bottom: 20px;
      box-shadow: var(--shadow);
    }
    .filter-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 12px;
    }
    .form-group {
      display: flex;
      flex-col;
      flex-direction: column;
      gap: 4px;
    }
    .form-group label {
      font-size: 11px;
      font-weight: 700;
      color: var(--text-muted);
    }
    .form-control {
      width: 100%;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background-color: var(--bg-card);
      color: var(--text);
      font-size: 12px;
      outline: none;
      transition: border-color 0.15s;
    }
    .form-control:focus { border-color: var(--border-accent); }

    /* Items List */
    .items-container {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .item-card {
      background-color: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
      box-shadow: var(--shadow);
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .item-card:hover { border-color: var(--border-accent); }
    .item-card.is-addressed {
      border-right: 5px solid var(--green);
    }
    .item-card.is-unaddressed {
      border-right: 5px solid var(--gold);
    }
    .card-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 10px;
      padding-bottom: 8px;
      border-bottom: 1px solid var(--border);
    }
    .card-badges {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
    }
    .badge-uid { font-family: monospace; background-color: var(--border); color: var(--text); }
    .badge-source { background-color: var(--purple-bg); color: var(--purple); border: 1px solid var(--purple); }
    .badge-owner { background-color: var(--cyan-bg); color: var(--cyan); border: 1px solid var(--cyan); }
    .badge-status { background-color: var(--gold-bg); color: var(--gold); border: 1px solid var(--gold); }
    .badge-similar { background-color: var(--red-bg); color: var(--red); border: 1px solid var(--red); }
    .badge-addressed { background-color: var(--green-bg); color: var(--green); }

    .card-title {
      font-size: 15px;
      font-weight: 800;
      line-height: 1.5;
      margin-bottom: 6px;
      color: var(--text);
    }
    .card-details {
      font-size: 12px;
      color: var(--text-muted);
      margin-bottom: 14px;
      background-color: var(--bg-surface);
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
    }

    /* Decision Engine Block */
    .decision-engine {
      background-color: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px;
      margin-top: 10px;
    }
    .decision-label {
      font-size: 11px;
      font-weight: 800;
      color: var(--text-accent);
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .actions-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 8px;
      margin-bottom: 12px;
    }
    .action-choice {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background-color: var(--bg-card);
      cursor: pointer;
      font-size: 12px;
      font-weight: 700;
      transition: all 0.15s;
    }
    .action-choice:hover { background-color: var(--bg-card-hover); }
    .action-choice.active {
      border-color: var(--accent);
      background-color: rgba(37, 99, 235, 0.15);
      color: var(--text);
    }
    .action-choice input[type="radio"] { accent-color: var(--accent); }

    .action-config-box {
      background-color: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 12px;
      margin-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    /* Master Tasks View */
    .master-tasks-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(380px, 1fr));
      gap: 16px;
    }
    .master-task-card {
      background-color: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
      box-shadow: var(--shadow);
      display: flex;
      flex-direction: column;
    }
    .master-task-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 10px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border);
    }
    .master-task-title {
      font-size: 14px;
      font-weight: 800;
      color: var(--text);
    }
    .checklist-items-list {
      max-height: 380px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
      padding-left: 4px;
      margin-top: 10px;
    }
    .checklist-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      padding: 8px 10px;
      border-radius: 6px;
      background-color: var(--bg-surface);
      border: 1px solid var(--border);
      font-size: 12px;
    }
    .checklist-row input[type="checkbox"] {
      margin-top: 3px;
      accent-color: var(--accent);
    }

    /* Pagination */
    .pagination-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-top: 20px;
      padding: 12px;
      background-color: var(--bg-surface);
      border-radius: 8px;
      border: 1px solid var(--border);
    }

    /* Modal */
    .modal-overlay {
      position: fixed;
      inset: 0;
      background-color: rgba(0, 0, 0, 0.75);
      z-index: 1000;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .modal-card {
      background-color: var(--bg-card);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      max-width: 650px;
      width: 100%;
      padding: 24px;
      box-shadow: var(--shadow);
      max-height: 90vh;
      overflow-y: auto;
    }
    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--border);
    }
    .modal-title { font-size: 16px; font-weight: 800; }

    /* Print styling */
    @media print {
      body { background-color: white !important; color: black !important; }
      header.sticky-header, .filter-panel, .pagination-bar, .nav-tabs, .btn { display: none !important; }
      .container { max-width: 100% !important; padding: 0 !important; }
      .master-tasks-grid { display: block !important; }
      .master-task-card { break-inside: avoid; border: 1px solid #ccc !important; margin-bottom: 20px !important; }
    }
  </style>
</head>
<body>

  <!-- Sticky Header -->
  <header class="sticky-header">
    <div class="header-top">
      <div class="brand-title">
        <span class="brand-badge">NOUB-CRM MASTER</span>
        <h1 style="font-size: 15px; font-weight: 800;">بنك الأسئلة والمهام الشامل (753 بنداً أصلياً)</h1>
      </div>
      <div class="header-actions">
        <button class="btn btn-primary" onclick="exportAnswersJson()">
          💾 تصدير ملف الإجابات (JSON)
        </button>
        <button class="btn" onclick="document.getElementById('import-file-input').click()">
          📂 استيراد ملف إجابات
        </button>
        <input type="file" id="import-file-input" accept=".json" style="display: none;" onchange="importAnswersJson(event)">
        <button class="btn btn-gold" onclick="exportCleanSql()">
          ⚡ تصدير SQL نظيف
        </button>
        <button class="btn" onclick="window.print()">
          🖨️ طباعة التقرير
        </button>
        <button class="btn" onclick="toggleTheme()" id="theme-btn">
          🌙 المظهر
        </button>
      </div>
    </div>

    <!-- Progress Bar -->
    <div class="progress-bar-container">
      <div class="progress-bar-fill" id="progress-fill"></div>
    </div>

    <!-- Counters Bar -->
    <div class="counters-bar">
      <div class="counter-pill">
        <span>إجمالي البنود:</span>
        <span class="num" id="cnt-total">753</span>
      </div>
      <div class="counter-pill" style="border-color: var(--green);">
        <span style="color: var(--green);">تم حسمها وتوجيهها:</span>
        <span class="num" id="cnt-addressed" style="color: var(--green);">0</span>
      </div>
      <div class="counter-pill" style="border-color: var(--gold);">
        <span style="color: var(--gold);">متبقي للحسم:</span>
        <span class="num" id="cnt-pending" style="color: var(--gold);">753</span>
      </div>
      <div class="counter-pill">
        <span>ملحق بمهام:</span>
        <span class="num" id="cnt-appended">0</span>
      </div>
      <div class="counter-pill">
        <span>مهام مستقلة:</span>
        <span class="num" id="cnt-created-tasks">0</span>
      </div>
      <div class="counter-pill">
        <span>بيان للشركة:</span>
        <span class="num" id="cnt-company-facts">0</span>
      </div>
      <div class="counter-pill">
        <span>مواضيع نقاش:</span>
        <span class="num" id="cnt-ideas">0</span>
      </div>
      <div class="counter-pill">
        <span>مستبعد / مكرر:</span>
        <span class="num" id="cnt-dismissed">0</span>
      </div>
      <div class="save-indicator" id="save-indicator">
        ✓ حفظ فوري في ذاكرة المتصفح
      </div>
    </div>
  </header>

  <!-- Main Container -->
  <main class="container">

    <!-- Nav Tabs -->
    <nav class="nav-tabs">
      <button class="tab-btn active" onclick="switchMainTab('questions')" id="tab-nav-questions">
        📋 قائمة الأسئلة والبنود (753)
      </button>
      <button class="tab-btn" onclick="switchMainTab('master-tasks')" id="tab-nav-master-tasks">
        🎯 لوحة المهام المجمعة والـ Checklists (<span id="tab-cnt-master-tasks">10</span>)
      </button>
      <button class="tab-btn" onclick="switchMainTab('custom-tasks')" id="tab-nav-custom-tasks">
        ⚡ المهام المستقلة المنشأة (<span id="tab-cnt-custom-tasks">0</span>)
      </button>
      <button class="tab-btn" onclick="switchMainTab('company-records')" id="tab-nav-company-records">
        🏢 بيانات الشركة المعتمدة (<span id="tab-cnt-company-records">0</span>)
      </button>
      <button class="tab-btn" onclick="switchMainTab('ideas')" id="tab-nav-ideas">
        💡 مواضيع النقاش والأفكار (<span id="tab-cnt-ideas">0</span>)
      </button>
      <button class="tab-btn" onclick="switchMainTab('dismissed')" id="tab-nav-dismissed">
        🚫 المستبعد والمكرر (<span id="tab-cnt-dismissed">0</span>)
      </button>
    </nav>

    <!-- TAB 1: Questions & Registry View -->
    <section id="tab-view-questions">
      <!-- Search & Filters Panel -->
      <div class="filter-panel">
        <div class="filter-grid">
          <div class="form-group" style="grid-column: span 2;">
            <label>البحث السريع (بالنص، رقم البند، المسؤول، البيان):</label>
            <input type="text" id="search-input" class="form-control" placeholder="اكتب للبحث..." oninput="onSearchChange()">
          </div>
          <div class="form-group">
            <label>المصدر الأصلي:</label>
            <select id="filter-source" class="form-control" onchange="renderItems()">
              <option value="all">جميع المصادر (753 بنداً)</option>
              <option value="REG_450">السجل الشامل (450 بنداً)</option>
              <option value="JT_105">المهام المشتركة (105 بنداً)</option>
              <option value="Q26_86">الأسئلة التنفيذية الأصلية (Q26 · 86)</option>
              <option value="DEC_36">بنك القرارات المحفوظة (36)</option>
              <option value="VER_30">مصفوفة التحقق الفني (30)</option>
              <option value="CONF_15">التضاربات والمقترحات (15)</option>
              <option value="EXEC_15">المهام التنفيذية (15)</option>
              <option value="INQ_12">الاستفسارات المعلقة (12)</option>
              <option value="ARC_4">الأسئلة المؤرشفة (4)</option>
            </select>
          </div>
          <div class="form-group">
            <label>المسؤول التاريخي:</label>
            <select id="filter-owner" class="form-control" onchange="renderItems()">
              <option value="all">جميع المسؤولين</option>
              <option value="عماد">م/ عماد</option>
              <option value="أبو خالد">أبو خالد / فهد</option>
              <option value="هاني">هاني (المدير المالي)</option>
              <option value="أشرف">أشرف (العهد والمحاسبة)</option>
              <option value="موفق">موفق (العمليات)</option>
              <option value="عمرو">عمرو (العمليات)</option>
              <option value="محمد مصطفى">محمد مصطفى (المحامي)</option>
              <option value="سامح">م/ سامح</option>
              <option value="قيمة تك">شركة قيمة تك</option>
              <option value="QTS">شركة QTS</option>
              <option value="رد لاين">رد لاين البستان</option>
              <option value="المصرية للاتصالات">المصرية للاتصالات WE</option>
            </select>
          </div>
          <div class="form-group">
            <label>حالة التوجيه:</label>
            <select id="filter-status" class="form-control" onchange="renderItems()">
              <option value="all">جميع الحالات</option>
              <option value="pending">بانتظار الحسم (المتبقي فقط)</option>
              <option value="addressed">تم حسمه وتوجيهه</option>
              <option value="append_to_task">ملحق بمهمة مجمعة</option>
              <option value="create_task">مهمة مستقلة</option>
              <option value="company_record">بيان للشركة</option>
              <option value="discussion_topic">موضوع للنقاش</option>
              <option value="dismiss_duplicate">مستبعد / مكرر</option>
              <option value="has_similar">⚠️ يحتوي على تنبيه تشابه</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Items Container -->
      <div id="items-list" class="items-container">
        <!-- Rendered by JS -->
      </div>

      <!-- Pagination -->
      <div class="pagination-bar" id="pagination-bar">
        <div style="font-size: 12px; font-weight: 700; color: var(--text-muted);" id="pagination-info">
          عرض 1-50 من 753
        </div>
        <div style="display: flex; gap: 6px;">
          <button class="btn btn-sm" onclick="changePage(-1)" id="btn-prev-page">السابق</button>
          <span style="display: inline-flex; align-items: center; font-weight: bold; padding: 0 10px;" id="current-page-label">صفحة 1 / 16</span>
          <button class="btn btn-sm" onclick="changePage(1)" id="btn-next-page">التالي</button>
        </div>
      </div>
    </section>

    <!-- TAB 2: Master Tasks & Checklists Manager -->
    <section id="tab-view-master-tasks" style="display: none;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px;">
        <div>
          <h2 style="font-size: 16px; font-weight: 800;">المهام المجمعة وقوائم البنود الفرعية (Checklists)</h2>
          <p style="font-size: 12px; color: var(--text-muted);">
            تظهر هنا المهام الكبرى وكل بند من الـ 753 بنداً ألحقته بأي مهمة يظهر مباشرة في قائمتها الفرعية.
          </p>
        </div>
        <button class="btn btn-primary" onclick="openNewMasterTaskModal()">
          + إضافة مهمة مجمعة جديدة
        </button>
      </div>

      <div class="master-tasks-grid" id="master-tasks-container">
        <!-- Rendered by JS -->
      </div>
    </section>

    <!-- TAB 3: Custom Tasks -->
    <section id="tab-view-custom-tasks" style="display: none;">
      <div style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 800;">المهام المستقلة المنشأة</h2>
        <p style="font-size: 12px; color: var(--text-muted);">المهام التي قررت فصلها كمهمة خاصة مستقلة بدلاً من إلحاقها بمهمة مجمعة.</p>
      </div>
      <div id="custom-tasks-container" class="items-container"></div>
    </section>

    <!-- TAB 4: Company Records -->
    <section id="tab-view-company-records" style="display: none;">
      <div style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 800;">بيانات الشركة المعتمدة (Company Approved Records)</h2>
        <p style="font-size: 12px; color: var(--text-muted);">البنود والمعلومات التي تم اعتمادها كجزء من تعريف وسجلات الشركة وليست مهاماً.</p>
      </div>
      <div id="company-records-container" class="items-container"></div>
    </section>

    <!-- TAB 5: Discussion Topics -->
    <section id="tab-view-ideas" style="display: none;">
      <div style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 800;">مواضيع النقاش والأفكار المستقبلية</h2>
        <p style="font-size: 12px; color: var(--text-muted);">البنود والمقترحات المؤجلة للنقاش الاستراتيجي بعد استقرار المنظومة الأساسية.</p>
      </div>
      <div id="ideas-container" class="items-container"></div>
    </section>

    <!-- TAB 6: Dismissed / Duplicate -->
    <section id="tab-view-dismissed" style="display: none;">
      <div style="margin-bottom: 16px;">
        <h2 style="font-size: 16px; font-weight: 800;">البنود المستبعدة والمكررة</h2>
        <p style="font-size: 12px; color: var(--text-muted);">البنود التي استبعدت لتكرارها أو لكونها ملغاة سابقاً مع الاحتفاظ بسجلها للأرشيف فقط.</p>
      </div>
      <div id="dismissed-container" class="items-container"></div>
    </section>

  </main>

  <!-- Modal: Add New Master Task -->
  <div class="modal-overlay" id="master-task-modal" style="display: none;">
    <div class="modal-card">
      <div class="modal-header">
        <h3 class="modal-title">إنشاء مهمة مجمعة جديدة</h3>
        <button class="btn btn-sm" onclick="closeMasterTaskModal()">✕ إغلاق</button>
      </div>
      <form onsubmit="handleCreateMasterTask(event)" style="display: flex; flex-direction: column; gap: 12px;">
        <div class="form-group">
          <label>عنوان المهمة المجمعة الكبرى:</label>
          <input type="text" id="modal-task-title" required class="form-control" placeholder="مثال: مراجعة كشوفات وفحص سيارات الشركاء الميدانيين">
        </div>
        <div class="form-group">
          <label>القسم / الإدارة:</label>
          <input type="text" id="modal-task-dept" class="form-control" placeholder="مثال: إدارة العمليات">
        </div>
        <div class="form-group">
          <label>الأولوية:</label>
          <select id="modal-task-priority" class="form-control">
            <option value="حرجة">حرجة</option>
            <option value="عالية" selected>عالية</option>
            <option value="متوسطة">متوسطة</option>
            <option value="منخفضة">منخفضة</option>
          </select>
        </div>
        <div class="form-group">
          <label>المسؤولون عن المهمة:</label>
          <div id="modal-assignees-list" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 6px; padding: 8px; border: 1px solid var(--border); border-radius: 8px; max-height: 140px; overflow-y: auto;">
            <!-- Rendered by JS -->
          </div>
        </div>
        <div class="form-group">
          <label>وصف / تفاصيل المهمة الكبرى:</label>
          <textarea id="modal-task-desc" class="form-control" rows="3" placeholder="اكتب ملخصاً لما تجمعه هذه المهمة..."></textarea>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px;">
          <button type="button" class="btn" onclick="closeMasterTaskModal()">إلغاء</button>
          <button type="submit" class="btn btn-primary">حفظ المهمة المجمعة</button>
        </div>
      </form>
    </div>
  </div>

  <!-- Raw Master Data (753 items) -->
  <script id="raw-items-data" type="application/json">
${JSON.stringify(items)}
  </script>

  <!-- Initial Master Tasks -->
  <script id="raw-master-tasks-data" type="application/json">
${JSON.stringify(INITIAL_MASTER_TASKS)}
  </script>

  <!-- Team Members -->
  <script id="raw-team-members" type="application/json">
${JSON.stringify(TEAM_MEMBERS)}
  </script>

  <script>
    // State management
    const RAW_ITEMS = JSON.parse(document.getElementById('raw-items-data').textContent);
    const DEFAULT_MASTER_TASKS = JSON.parse(document.getElementById('raw-master-tasks-data').textContent);
    const TEAM_MEMBERS = JSON.parse(document.getElementById('raw-team-members').textContent);

    const STORAGE_KEY_ANSWERS = 'NOUB_OFFLINE_QBANK_RESPONSES_V2';
    const STORAGE_KEY_TASKS = 'NOUB_OFFLINE_MASTER_TASKS_V2';
    const STORAGE_KEY_THEME = 'NOUB_OFFLINE_THEME_V2';

    let answersState = {};
    let masterTasks = [];
    let currentPage = 1;
    const PAGE_SIZE = 50;
    let filteredIndices = [];

    // Initialize state
    function init() {
      // Load theme
      const savedTheme = localStorage.getItem(STORAGE_KEY_THEME);
      if (savedTheme === 'light') {
        document.body.classList.add('light-mode');
        document.getElementById('theme-btn').textContent = '☀️ المظهر';
      }

      // Load master tasks
      const savedTasks = localStorage.getItem(STORAGE_KEY_TASKS);
      if (savedTasks) {
        try { masterTasks = JSON.parse(savedTasks); } catch (e) { masterTasks = [...DEFAULT_MASTER_TASKS]; }
      } else {
        masterTasks = [...DEFAULT_MASTER_TASKS];
      }

      // Load answers state
      const savedAnswers = localStorage.getItem(STORAGE_KEY_ANSWERS);
      if (savedAnswers) {
        try { answersState = JSON.parse(savedAnswers); } catch (e) { answersState = {}; }
      }

      // Populate default answers for untouched items
      RAW_ITEMS.forEach(it => {
        if (!answersState[it.uid]) {
          answersState[it.uid] = {
            action: it.defaultAction,
            targetTaskId: it.defaultTargetTaskId || (masterTasks[0] ? masterTasks[0].id : ''),
            customTaskTitle: it.title,
            customTaskAssignees: it.defaultAssignees && it.defaultAssignees.length > 0 ? it.defaultAssignees : ['المشرف العام'],
            customTaskPriority: 'عالية',
            customTaskDept: it.defaultCategory || it.category,
            companyRecordSection: it.defaultCategory ? mapSection(it.defaultCategory) : 'governance',
            checklistText: it.title,
            selectedOption: it.suggestedOption || '',
            customNote: '',
            isAddressed: false // False until user explicitly reviews/clicks or bulk approves
          };
        }
      });

      populateAssigneesModal();
      renderAll();
    }

    function mapSection(text) {
      const low = String(text).toLowerCase();
      if (/مالي|فاتور|سداد|إيجار/.test(low)) return 'finance';
      if (/قانون|ترخيص|ltra|عقد/.test(low)) return 'legal';
      if (/شبك|سيرفر|راك|كاميرا|عتاد/.test(low)) return 'infrastructure';
      if (/4b|تطبيق|دارو|وكالة/.test(low)) return 'apps';
      if (/هوية|تأسيس|اسم/.test(low)) return 'identity';
      return 'governance';
    }

    function saveState() {
      localStorage.setItem(STORAGE_KEY_ANSWERS, JSON.stringify(answersState));
      localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(masterTasks));
      updateCounters();
      const indicator = document.getElementById('save-indicator');
      const timeStr = new Date().toLocaleTimeString('ar-EG');
      indicator.textContent = '✓ حُفظ تلقائياً (' + timeStr + ')';
    }

    function toggleTheme() {
      const isLight = document.body.classList.toggle('light-mode');
      localStorage.setItem(STORAGE_KEY_THEME, isLight ? 'light' : 'dark');
      document.getElementById('theme-btn').textContent = isLight ? '☀️ المظهر' : '🌙 المظهر';
    }

    // Tab switching
    function switchMainTab(tabId) {
      document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById('tab-nav-' + tabId);
      if (activeBtn) activeBtn.classList.add('active');

      const tabs = ['questions', 'master-tasks', 'custom-tasks', 'company-records', 'ideas', 'dismissed'];
      tabs.forEach(t => {
        const el = document.getElementById('tab-view-' + t);
        if (el) el.style.display = (t === tabId) ? 'block' : 'none';
      });

      if (tabId === 'master-tasks') renderMasterTasks();
      else if (tabId === 'custom-tasks') renderCustomTasks();
      else if (tabId === 'company-records') renderCompanyRecords();
      else if (tabId === 'ideas') renderIdeas();
      else if (tabId === 'dismissed') renderDismissed();
      else renderItems();
    }

    // Filtering items
    function getFilteredItems() {
      const query = (document.getElementById('search-input').value || '').trim().toLowerCase();
      const srcFilter = document.getElementById('filter-source').value;
      const ownerFilter = document.getElementById('filter-owner').value;
      const statusFilter = document.getElementById('filter-status').value;

      return RAW_ITEMS.filter((it, idx) => {
        const state = answersState[it.uid];
        if (srcFilter !== 'all' && it.sourceCode !== srcFilter) return false;

        if (ownerFilter !== 'all') {
          const ownerMatch = (it.originalOwner || '').toLowerCase().includes(ownerFilter.toLowerCase()) ||
                             (it.title || '').toLowerCase().includes(ownerFilter.toLowerCase());
          if (!ownerMatch) return false;
        }

        if (statusFilter === 'pending' && state.isAddressed) return false;
        if (statusFilter === 'addressed' && !state.isAddressed) return false;
        if (statusFilter === 'append_to_task' && state.action !== 'append_to_task') return false;
        if (statusFilter === 'create_task' && state.action !== 'create_task') return false;
        if (statusFilter === 'company_record' && state.action !== 'company_record') return false;
        if (statusFilter === 'discussion_topic' && state.action !== 'discussion_topic') return false;
        if (statusFilter === 'dismiss_duplicate' && state.action !== 'dismiss_duplicate') return false;
        if (statusFilter === 'has_similar' && !it.similarToUid) return false;

        if (query) {
          const fullText = (it.uid + ' ' + it.title + ' ' + it.category + ' ' + it.details + ' ' + it.originalOwner + ' ' + (state.customNote || '')).toLowerCase();
          if (!fullText.includes(query)) return false;
        }

        return true;
      });
    }

    let searchTimer = null;
    function onSearchChange() {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        currentPage = 1;
        renderItems();
      }, 200);
    }

    function renderItems() {
      const filtered = getFilteredItems();
      const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
      if (currentPage > totalPages) currentPage = totalPages;
      if (currentPage < 1) currentPage = 1;

      const startIndex = (currentPage - 1) * PAGE_SIZE;
      const pageItems = filtered.slice(startIndex, startIndex + PAGE_SIZE);

      const container = document.getElementById('items-list');
      if (pageItems.length === 0) {
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-muted); font-weight: bold;">لا توجد بنود مطابقة للفلاتر المحددة.</div>';
      } else {
        container.innerHTML = pageItems.map(it => renderItemCardHtml(it)).join('');
      }

      // Pagination bar
      document.getElementById('pagination-info').textContent =
        'عرض ' + (filtered.length ? startIndex + 1 : 0) + ' إلى ' + Math.min(startIndex + PAGE_SIZE, filtered.length) + ' من إجمالي ' + filtered.length + ' بنداً مطابقاً';
      document.getElementById('current-page-label').textContent = 'صفحة ' + currentPage + ' / ' + totalPages;
      document.getElementById('btn-prev-page').disabled = currentPage <= 1;
      document.getElementById('btn-next-page').disabled = currentPage >= totalPages;
    }

    function changePage(delta) {
      currentPage += delta;
      renderItems();
      window.scrollTo({ top: 120, behavior: 'smooth' });
    }

    function renderItemCardHtml(it) {
      const state = answersState[it.uid];
      const isAddressed = Boolean(state.isAddressed);
      const isAppended = state.action === 'append_to_task';
      const isCreatedTask = state.action === 'create_task';
      const isCompanyRecord = state.action === 'company_record' || state.action === 'dual_record_and_task';
      const isIdea = state.action === 'discussion_topic';
      const isDismissed = state.action === 'dismiss_duplicate';

      // Master tasks options
      const masterTaskOptions = masterTasks.map(mt => {
        const count = Object.values(answersState).filter(s => s.action === 'append_to_task' && s.targetTaskId === mt.id).length;
        const selected = (state.targetTaskId === mt.id) ? 'selected' : '';
        return '<option value="' + mt.id + '" ' + selected + '>' + mt.title + ' (' + count + ' بنداً ملحقاً)</option>';
      }).join('');

      return '<div class="item-card ' + (isAddressed ? 'is-addressed' : 'is-unaddressed') + '" id="card-' + it.uid + '">' +
        '<div class="card-header">' +
          '<div class="card-badges">' +
            '<span class="badge badge-uid">' + it.uid + '</span>' +
            '<span class="badge badge-source">' + it.sourceLabel + '</span>' +
            '<span class="badge" style="background: rgba(255,255,255,0.08);">' + it.category + '</span>' +
            (it.originalOwner ? '<span class="badge badge-owner">مسؤول: ' + it.originalOwner + '</span>' : '') +
            (it.previousStatus ? '<span class="badge badge-status">حالة: ' + it.previousStatus + '</span>' : '') +
            (it.similarToUid ? '<span class="badge badge-similar" title="مشابه للبند ' + it.similarToUid + ' في ' + it.similarSource + '">⚠️ مشابه لـ ' + it.similarToUid + '</span>' : '') +
          '</div>' +
          '<div>' +
            (isAddressed ? '<span class="badge badge-addressed">✓ تم الحسم</span>' : '<span class="badge badge-status">⏳ بانتظار الحسم</span>') +
          '</div>' +
        '</div>' +

        '<div class="card-title">' + escapeHtml(it.title) + '</div>' +
        (it.details ? '<div class="card-details">' + escapeHtml(it.details) + '</div>' : '') +

        // Decision Engine Block
        '<div class="decision-engine">' +
          '<div class="decision-label">' +
            '<span>حدد نوع التوجيه والإجراء المطلوب لهذا البند:</span>' +
            '<button class="btn btn-sm" onclick="markAsAddressed(\\'' + it.uid + '\\')" style="font-size: 11px;">' +
              (isAddressed ? 'إلغاء الاعتماد' : '✓ اعتماد القرار') +
            '</button>' +
          '</div>' +

          '<div class="actions-grid">' +
            '<label class="action-choice ' + (isAppended ? 'active' : '') + '">' +
              '<input type="radio" name="action-' + it.uid + '" value="append_to_task" ' + (isAppended ? 'checked' : '') + ' onchange="onActionChange(\\'' + it.uid + '\\', \\'append_to_task\\')">' +
              '<span>📌 إلحاق بمهمة مجمعة كبند فرعي</span>' +
            '</label>' +
            '<label class="action-choice ' + (isCreatedTask ? 'active' : '') + '">' +
              '<input type="radio" name="action-' + it.uid + '" value="create_task" ' + (isCreatedTask ? 'checked' : '') + ' onchange="onActionChange(\\'' + it.uid + '\\', \\'create_task\\')">' +
              '<span>⚡ إنشاء مهمة مستقلة منفصلة</span>' +
            '</label>' +
            '<label class="action-choice ' + (isCompanyRecord ? 'active' : '') + '">' +
              '<input type="radio" name="action-' + it.uid + '" value="company_record" ' + (isCompanyRecord ? 'checked' : '') + ' onchange="onActionChange(\\'' + it.uid + '\\', \\'company_record\\')">' +
              '<span>🏢 بيان رسمي للشركة (غير مهمة)</span>' +
            '</label>' +
            '<label class="action-choice ' + (isIdea ? 'active' : '') + '">' +
              '<input type="radio" name="action-' + it.uid + '" value="discussion_topic" ' + (isIdea ? 'checked' : '') + ' onchange="onActionChange(\\'' + it.uid + '\\', \\'discussion_topic\\')">' +
              '<span>💡 موضوع للنقاش / فكرة مستقبلية</span>' +
            '</label>' +
            '<label class="action-choice ' + (isDismissed ? 'active' : '') + '">' +
              '<input type="radio" name="action-' + it.uid + '" value="dismiss_duplicate" ' + (isDismissed ? 'checked' : '') + ' onchange="onActionChange(\\'' + it.uid + '\\', \\'dismiss_duplicate\\')">' +
              '<span>🚫 مكرر أو مستبعد من التشغيل</span>' +
            '</label>' +
          '</div>' +

          // Action Config Sub-panel
          (isAppended ? (
            '<div class="action-config-box">' +
              '<div style="display: flex; gap: 8px; align-items: center;">' +
                '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted); min-width: 140px;">اختر المهمة المجمعة الكبرى:</label>' +
                '<select class="form-control" style="flex: 1;" onchange="onTargetTaskChange(\\'' + it.uid + '\\', this.value)">' +
                  masterTaskOptions +
                '</select>' +
                '<button class="btn btn-sm btn-primary" onclick="openNewMasterTaskModal()" title="إضافة مهمة مجمعة جديدة للقائمة">+ مهمة جديدة</button>' +
              '</div>' +
              '<div style="display: flex; gap: 8px; align-items: center;">' +
                '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted); min-width: 140px;">نص البند الملحق (Checklist):</label>' +
                '<input type="text" class="form-control" value="' + escapeHtml(state.checklistText || it.title) + '" oninput="onChecklistTextChange(\\'' + it.uid + '\\', this.value)">' +
              '</div>' +
            '</div>'
          ) : '') +

          (isCreatedTask ? (
            '<div class="action-config-box">' +
              '<div style="display: flex; gap: 8px; align-items: center;">' +
                '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted); min-width: 100px;">عنوان المهمة:</label>' +
                '<input type="text" class="form-control" value="' + escapeHtml(state.customTaskTitle || it.title) + '" oninput="onCustomTaskTitleChange(\\'' + it.uid + '\\', this.value)">' +
              '</div>' +
              '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px;">' +
                '<div>' +
                  '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted);">الأولوية:</label>' +
                  '<select class="form-control" onchange="onCustomTaskPriorityChange(\\'' + it.uid + '\\', this.value)">' +
                    '<option value="حرجة" ' + (state.customTaskPriority === 'حرجة' ? 'selected' : '') + '>حرجة</option>' +
                    '<option value="عالية" ' + (state.customTaskPriority === 'عالية' ? 'selected' : '') + '>عالية</option>' +
                    '<option value="متوسطة" ' + (state.customTaskPriority === 'متوسطة' ? 'selected' : '') + '>متوسطة</option>' +
                  '</select>' +
                '</div>' +
                '<div>' +
                  '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted);">القسم / المحور:</label>' +
                  '<input type="text" class="form-control" value="' + escapeHtml(state.customTaskDept || it.category) + '" oninput="onCustomTaskDeptChange(\\'' + it.uid + '\\', this.value)">' +
                '</div>' +
              '</div>' +
              '<div>' +
                '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted);">المسؤولون (يمكن اختيار أكثر من مسؤول):</label>' +
                '<div style="display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px;">' +
                  TEAM_MEMBERS.map(tm => {
                    const checked = (state.customTaskAssignees || []).includes(tm) ? 'checked' : '';
                    return '<label style="font-size: 11px; background: var(--bg-surface); padding: 3px 8px; border-radius: 6px; border: 1px solid var(--border); display: flex; align-items: center; gap: 4px; cursor: pointer;">' +
                      '<input type="checkbox" ' + checked + ' onchange="toggleCustomTaskAssignee(\\'' + it.uid + '\\', \\'' + tm + '\\')">' +
                      '<span>' + tm + '</span>' +
                    '</label>';
                  }).join('') +
                '</div>' +
              '</div>' +
            '</div>'
          ) : '') +

          (isCompanyRecord ? (
            '<div class="action-config-box">' +
              '<div style="display: flex; gap: 8px; align-items: center;">' +
                '<label style="font-weight: 700; font-size: 11px; color: var(--text-muted); min-width: 120px;">القسم التأسيسي:</label>' +
                '<select class="form-control" onchange="onCompanyRecordSectionChange(\\'' + it.uid + '\\', this.value)">' +
                  '<option value="identity" ' + (state.companyRecordSection === 'identity' ? 'selected' : '') + '>الهوية والتأسيس والبيانات القانونية</option>' +
                  '<option value="finance" ' + (state.companyRecordSection === 'finance' ? 'selected' : '') + '>المالية والفواتير والالتزامات</option>' +
                  '<option value="legal" ' + (state.companyRecordSection === 'legal' ? 'selected' : '') + '>الشؤون القانونية والتراخيص</option>' +
                  '<option value="infrastructure" ' + (state.companyRecordSection === 'infrastructure' ? 'selected' : '') + '>البنية التحتية وغرفة السيرفرات والمقر</option>' +
                  '<option value="apps" ' + (state.companyRecordSection === 'apps' ? 'selected' : '') + '>التطبيقات والمشاريع (4B / DARO / WIKALA)</option>' +
                  '<option value="governance" ' + (state.companyRecordSection === 'governance' ? 'selected' : '') + '>الحوكمة العامة والسياسات</option>' +
                '</select>' +
              '</div>' +
            '</div>'
          ) : '') +

          // Free text / Option Decision note
          '<div style="margin-top: 10px;">' +
            '<div style="display: flex; gap: 8px; align-items: center;">' +
              '<input type="text" class="form-control" placeholder="اكتب قرارك أو ملاحظة تنفيذية مخصصة لهذا البند..." value="' + escapeHtml(state.customNote || '') + '" oninput="onCustomNoteChange(\\'' + it.uid + '\\', this.value)">' +
            '</div>' +
          '</div>' +

        '</div>' +
      '</div>';
    }

    // Handlers
    function onActionChange(uid, action) {
      answersState[uid].action = action;
      answersState[uid].isAddressed = true;
      saveState();
      renderItems();
    }

    function onTargetTaskChange(uid, taskId) {
      answersState[uid].targetTaskId = taskId;
      answersState[uid].isAddressed = true;
      saveState();
    }

    function onChecklistTextChange(uid, val) {
      answersState[uid].checklistText = val;
      answersState[uid].isAddressed = true;
      saveState();
    }

    function onCustomTaskTitleChange(uid, val) {
      answersState[uid].customTaskTitle = val;
      answersState[uid].isAddressed = true;
      saveState();
    }

    function onCustomTaskPriorityChange(uid, val) {
      answersState[uid].customTaskPriority = val;
      saveState();
    }

    function onCustomTaskDeptChange(uid, val) {
      answersState[uid].customTaskDept = val;
      saveState();
    }

    function toggleCustomTaskAssignee(uid, assignee) {
      const list = answersState[uid].customTaskAssignees || [];
      if (list.includes(assignee)) {
        answersState[uid].customTaskAssignees = list.filter(a => a !== assignee);
      } else {
        answersState[uid].customTaskAssignees = [...list, assignee];
      }
      answersState[uid].isAddressed = true;
      saveState();
    }

    function onCompanyRecordSectionChange(uid, val) {
      answersState[uid].companyRecordSection = val;
      answersState[uid].isAddressed = true;
      saveState();
    }

    function onCustomNoteChange(uid, val) {
      answersState[uid].customNote = val;
      if (val.trim()) answersState[uid].isAddressed = true;
      saveState();
    }

    function markAsAddressed(uid) {
      answersState[uid].isAddressed = !answersState[uid].isAddressed;
      saveState();
      renderItems();
    }

    // Master Tasks View rendering
    function renderMasterTasks() {
      const container = document.getElementById('master-tasks-container');
      container.innerHTML = masterTasks.map(mt => {
        // Find all items appended to this task
        const appended = RAW_ITEMS.filter(it => answersState[it.uid].action === 'append_to_task' && answersState[it.uid].targetTaskId === mt.id);

        return '<div class="master-task-card">' +
          '<div class="master-task-header">' +
            '<div>' +
              '<div style="font-size: 11px; font-family: monospace; font-weight: bold; color: var(--text-accent);">' + mt.id + ' · ' + (mt.department || 'عام') + '</div>' +
              '<div class="master-task-title">' + mt.title + '</div>' +
              '<div style="font-size: 11px; color: var(--gold); margin-top: 2px;">المسؤولون: ' + (mt.assignees || []).join(' + ') + '</div>' +
            '</div>' +
            '<span class="badge" style="background: var(--green-bg); color: var(--green); font-size: 13px;">' + appended.length + ' بنداً</span>' +
          '</div>' +

          (mt.description ? '<div style="font-size: 11px; color: var(--text-muted); margin-bottom: 8px;">' + mt.description + '</div>' : '') +

          '<div style="font-size: 11px; font-weight: 800; color: var(--text-accent); margin-top: 6px;">قائمة البنود الملحقة بالمهمة (' + appended.length + '):</div>' +
          '<div class="checklist-items-list">' +
            (appended.length === 0 ? '<div style="font-size: 11px; color: var(--text-muted); padding: 10px; text-align: center;">لم يُلحق أي بند بهذه المهمة بعد.</div>' :
              appended.map((it, idx) => {
                const s = answersState[it.uid];
                const text = s.checklistText || it.title;
                return '<div class="checklist-row">' +
                  '<span style="font-family: monospace; font-size: 10px; color: var(--text-muted); min-width: 20px;">#' + (idx + 1) + '</span>' +
                  '<span style="flex: 1;">' + escapeHtml(text) + '</span>' +
                  '<span class="badge badge-uid" style="font-size: 9px;">' + it.uid + '</span>' +
                '</div>';
              }).join('')
            ) +
          '</div>' +
        '</div>';
      }).join('');
    }

    function renderCustomTasks() {
      const container = document.getElementById('custom-tasks-container');
      const customItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'create_task');
      if (customItems.length === 0) {
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-muted); font-weight: bold;">لم يتم إنشاء أي مهام مستقلة منفصلة بعد.</div>';
        return;
      }
      container.innerHTML = customItems.map(it => {
        const s = answersState[it.uid];
        return '<div class="item-card">' +
          '<div class="card-header">' +
            '<div class="card-badges">' +
              '<span class="badge badge-uid">' + it.uid + '</span>' +
              '<span class="badge badge-owner">المسؤول: ' + (s.customTaskAssignees || []).join('، ') + '</span>' +
              '<span class="badge badge-status">الأولوية: ' + s.customTaskPriority + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="card-title">' + escapeHtml(s.customTaskTitle || it.title) + '</div>' +
          (s.customNote ? '<div class="card-details">' + escapeHtml(s.customNote) + '</div>' : '') +
        '</div>';
      }).join('');
    }

    function renderCompanyRecords() {
      const container = document.getElementById('company-records-container');
      const compItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'company_record' || answersState[it.uid].action === 'dual_record_and_task');
      if (compItems.length === 0) {
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-muted); font-weight: bold;">لا توجد بيانات شركة معتمدة مسجلة بعد.</div>';
        return;
      }
      container.innerHTML = compItems.map(it => {
        const s = answersState[it.uid];
        return '<div class="item-card">' +
          '<div class="card-header">' +
            '<div class="card-badges">' +
              '<span class="badge badge-uid">' + it.uid + '</span>' +
              '<span class="badge badge-source">قسم: ' + (s.companyRecordSection || 'عام') + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="card-title">' + escapeHtml(it.title) + '</div>' +
          (it.details ? '<div class="card-details">' + escapeHtml(it.details) + '</div>' : '') +
        '</div>';
      }).join('');
    }

    function renderIdeas() {
      const container = document.getElementById('ideas-container');
      const ideaItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'discussion_topic');
      if (ideaItems.length === 0) {
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-muted); font-weight: bold;">لا توجد مواضيع للنقاش مسجلة بعد.</div>';
        return;
      }
      container.innerHTML = ideaItems.map(it => {
        return '<div class="item-card">' +
          '<div class="card-header">' +
            '<span class="badge badge-uid">' + it.uid + '</span>' +
            '<span class="badge badge-owner">فكرة مستقبلية للنقاش</span>' +
          '</div>' +
          '<div class="card-title">' + escapeHtml(it.title) + '</div>' +
          (it.details ? '<div class="card-details">' + escapeHtml(it.details) + '</div>' : '') +
        '</div>';
      }).join('');
    }

    function renderDismissed() {
      const container = document.getElementById('dismissed-container');
      const disItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'dismiss_duplicate');
      if (disItems.length === 0) {
        container.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--text-muted); font-weight: bold;">لا توجد بنود مستبعدة بعد.</div>';
        return;
      }
      container.innerHTML = disItems.map(it => {
        return '<div class="item-card" style="opacity: 0.75;">' +
          '<div class="card-header">' +
            '<span class="badge badge-uid">' + it.uid + '</span>' +
            '<span class="badge badge-similar">مستبعد / أرشيف تاريخي</span>' +
          '</div>' +
          '<div class="card-title" style="text-decoration: line-through;">' + escapeHtml(it.title) + '</div>' +
          (it.details ? '<div class="card-details">' + escapeHtml(it.details) + '</div>' : '') +
        '</div>';
      }).join('');
    }

    function updateCounters() {
      const total = RAW_ITEMS.length;
      let addressed = 0;
      let appended = 0;
      let created = 0;
      let company = 0;
      let ideas = 0;
      let dismissed = 0;

      RAW_ITEMS.forEach(it => {
        const s = answersState[it.uid];
        if (s.isAddressed) addressed++;
        if (s.action === 'append_to_task') appended++;
        else if (s.action === 'create_task') created++;
        else if (s.action === 'company_record' || s.action === 'dual_record_and_task') company++;
        else if (s.action === 'discussion_topic') ideas++;
        else if (s.action === 'dismiss_duplicate') dismissed++;
      });

      const pending = total - addressed;
      const pct = Math.round((addressed / total) * 100);

      document.getElementById('cnt-total').textContent = total;
      document.getElementById('cnt-addressed').textContent = addressed;
      document.getElementById('cnt-pending').textContent = pending;
      document.getElementById('cnt-appended').textContent = appended;
      document.getElementById('cnt-created-tasks').textContent = created;
      document.getElementById('cnt-company-facts').textContent = company;
      document.getElementById('cnt-ideas').textContent = ideas;
      document.getElementById('cnt-dismissed').textContent = dismissed;

      document.getElementById('tab-cnt-master-tasks').textContent = masterTasks.length;
      document.getElementById('tab-cnt-custom-tasks').textContent = created;
      document.getElementById('tab-cnt-company-records').textContent = company;
      document.getElementById('tab-cnt-ideas').textContent = ideas;
      document.getElementById('tab-cnt-dismissed').textContent = dismissed;

      document.getElementById('progress-fill').style.width = pct + '%';
    }

    function renderAll() {
      updateCounters();
      renderItems();
    }

    // Modal Master Task Handlers
    function populateAssigneesModal() {
      const container = document.getElementById('modal-assignees-list');
      container.innerHTML = TEAM_MEMBERS.map(tm => {
        return '<label style="font-size: 11px; display: flex; align-items: center; gap: 4px; cursor: pointer;">' +
          '<input type="checkbox" name="modal-assignee" value="' + tm + '">' +
          '<span>' + tm + '</span>' +
        '</label>';
      }).join('');
    }

    function openNewMasterTaskModal() {
      document.getElementById('master-task-modal').style.display = 'flex';
      document.getElementById('modal-task-title').focus();
    }

    function closeMasterTaskModal() {
      document.getElementById('master-task-modal').style.display = 'none';
    }

    function handleCreateMasterTask(e) {
      e.preventDefault();
      const title = document.getElementById('modal-task-title').value.trim();
      if (!title) return;
      const dept = document.getElementById('modal-task-dept').value.trim() || 'عام';
      const priority = document.getElementById('modal-task-priority').value;
      const desc = document.getElementById('modal-task-desc').value.trim();

      const assignees = Array.from(document.querySelectorAll('input[name="modal-assignee"]:checked')).map(cb => cb.value);
      if (assignees.length === 0) assignees.push('المشرف العام');

      const nextNum = masterTasks.length + 1;
      const newTask = {
        id: 'TASK-M' + nextNum,
        title: title,
        department: dept,
        priority: priority,
        assignees: assignees,
        description: desc
      };

      masterTasks.push(newTask);
      saveState();
      closeMasterTaskModal();
      alert('تمت إضافة المهمة المجمعة (' + title + ') بنجاح وأصبحت متاحة الآن لجميع الأسئلة.');
      renderAll();
      if (document.getElementById('tab-view-master-tasks').style.display === 'block') {
        renderMasterTasks();
      }
    }

    // Export & Import
    function exportAnswersJson() {
      const payload = {
        exportedAt: new Date().toISOString(),
        version: "2.0-master-753",
        stats: {
          total: RAW_ITEMS.length,
          addressed: Object.values(answersState).filter(s => s.isAddressed).length
        },
        masterTasks: masterTasks,
        answers: answersState
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'noub_crm_master_753_answers_' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      URL.revokeObjectURL(url);
    }

    function importAnswersJson(event) {
      const file = event.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(e) {
        try {
          const data = JSON.parse(e.target.result);
          if (data && data.answers) {
            answersState = data.answers;
            if (Array.isArray(data.masterTasks) && data.masterTasks.length > 0) {
              masterTasks = data.masterTasks;
            }
            saveState();
            renderAll();
            alert('تم استيراد ملف الإجابات بنجاح واستعادة كافة التوزيعات والمهام المجمعة!');
          } else {
            alert('ملف JSON غير صالح أو لا يحتوي على كائن answers.');
          }
        } catch (err) {
          alert('تعذر قراءة ملف JSON: ' + err.message);
        }
      };
      reader.readAsText(file);
      event.target.value = '';
    }

    function exportCleanSql() {
      let sql = "-- =====================================================================\\n";
      sql += "-- NOUB-CRM Clean SQL Generated From 753 Master Questions & Answers\\n";
      sql += "-- Exported At: " + new Date().toISOString() + "\\n";
      sql += "-- =====================================================================\\n\\n";

      // 1. Master Tasks with their nested checklists
      sql += "-- 1. MASTER TASKS & CHECKLISTS\\n";
      masterTasks.forEach((mt, idx) => {
        const appended = RAW_ITEMS.filter(it => answersState[it.uid].action === 'append_to_task' && answersState[it.uid].targetTaskId === mt.id);
        const checklist = appended.map((it, cidx) => ({
          id: mt.id.toLowerCase() + "-chk-" + (cidx + 1),
          text: answersState[it.uid].checklistText || it.title,
          done: false,
          refId: it.uid
        }));

        sql += "INSERT INTO public.task_assignments (id, company_id, task_title, category, priority, status, assignee_name, notification_note, checklist_items, created_at) VALUES (\\n";
        sql += "  '" + mt.id.toLowerCase() + "',\\n";
        sql += "  'default-company',\\n";
        sql += "  " + escapeSql(mt.title) + ",\\n";
        sql += "  " + escapeSql(mt.department || 'عام') + ",\\n";
        sql += "  " + escapeSql(mt.priority || 'عالية') + ",\\n";
        sql += "  'جاري',\\n";
        sql += "  " + escapeSql((mt.assignees || []).join(' + ')) + ",\\n";
        sql += "  " + escapeSql(mt.description || 'مهمة مجمعة معتمدة') + ",\\n";
        sql += "  " + escapeSql(JSON.stringify(checklist)) + "::jsonb,\\n";
        sql += "  NOW()\\n";
        sql += ") ON CONFLICT (id) DO UPDATE SET checklist_items = EXCLUDED.checklist_items;\\n\\n";
      });

      // 2. Standalone custom tasks
      sql += "-- 2. STANDALONE CUSTOM TASKS\\n";
      const customItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'create_task');
      customItems.forEach((it, idx) => {
        const s = answersState[it.uid];
        const tid = "tsk-custom-" + it.uid.toLowerCase().replace(/[^a-z0-9]/g, '-');
        sql += "INSERT INTO public.task_assignments (id, company_id, task_title, category, priority, status, assignee_name, notification_note, created_at) VALUES (\\n";
        sql += "  '" + tid + "',\\n";
        sql += "  'default-company',\\n";
        sql += "  " + escapeSql(s.customTaskTitle || it.title) + ",\\n";
        sql += "  " + escapeSql(s.customTaskDept || it.category) + ",\\n";
        sql += "  " + escapeSql(s.customTaskPriority || 'عالية') + ",\\n";
        sql += "  'لم يبدأ',\\n";
        sql += "  " + escapeSql((s.customTaskAssignees || ['المشرف العام']).join('، ')) + ",\\n";
        sql += "  " + escapeSql(s.customNote || ('مهمة مستقلة منشأة من بند ' + it.uid)) + ",\\n";
        sql += "  NOW()\\n";
        sql += ") ON CONFLICT (id) DO NOTHING;\\n\\n";
      });

      // 3. Company approved records
      sql += "-- 3. COMPANY APPROVED RECORDS\\n";
      const compItems = RAW_ITEMS.filter(it => answersState[it.uid].action === 'company_record' || answersState[it.uid].action === 'dual_record_and_task');
      compItems.forEach(it => {
        const s = answersState[it.uid];
        const recId = "cmp-rec-" + it.uid.toLowerCase().replace(/[^a-z0-9]/g, '-');
        sql += "INSERT INTO public.company_approved_records (id, company_id, section, title, value_summary, approved_by, approved_at) VALUES (\\n";
        sql += "  '" + recId + "',\\n";
        sql += "  'default-company',\\n";
        sql += "  " + escapeSql(s.companyRecordSection || 'governance') + ",\\n";
        sql += "  " + escapeSql(it.title) + ",\\n";
        sql += "  " + escapeSql(it.details || it.title) + ",\\n";
        sql += "  'المشرف العام',\\n";
        sql += "  NOW()\\n";
        sql += ") ON CONFLICT (id) DO NOTHING;\\n\\n";
      });

      const blob = new Blob([sql], { type: 'text/sql' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'clean_noub_crm_approved_753.sql';
      a.click();
      URL.revokeObjectURL(url);
    }

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function escapeSql(str) {
      if (str === null || str === undefined) return 'NULL';
      return "'" + String(str).replace(/'/g, "''") + "'";
    }

    // Start
    window.addEventListener('DOMContentLoaded', init);
  </script>
</body>
</html>
`;

fs.writeFileSync('./public/offline_question_bank_master.html', htmlContent, 'utf8');
console.log('Successfully generated ./public/offline_question_bank_master.html (' + Math.round(htmlContent.length / 1024) + ' KB)');

import fs from 'node:fs';
import path from 'node:path';
import { getStore } from '../src/server/dbStore';
import { applyAutomatedCrmDistribution } from '../src/server/autoDistributor';

function sqlEscape(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return String(val);
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/'/g, "''")}'`;
}

function run() {
  const db = getStore();

  const superAdmin = {
    id: 'usr-sa-admin',
    username: 'admin',
    displayLabel: 'المشرف العام',
    adminNote: 'Super Admin — التصدير الموحد النظيف',
    roleCategory: 'super_admin' as const,
    rolePreset: 'owner_exec' as const,
    isSuperAdmin: true,
    companyId: 'default-company',
    passwordHash: '$2b$10$abcdefghijklmnopqrstuvwxyz0123456789',
    passwordSalt: 'salt123',
    active: true,
    jobTitle: 'المشرف العام للنظام',
    department: 'الإدارة العليا',
    accountType: 'internal' as const,
    canAdd: true,
    canEdit: true,
    canExport: true,
    canViewCosts: true,
    canViewAdminDetails: true,
    canApproveFinancials: true,
    mustChangePassword: false,
    operationalZeroedAt: null,
    allowedViews: [],
    updated_at: new Date().toISOString(),
  };

  const summary = applyAutomatedCrmDistribution(db, superAdmin);
  console.log('Automated CRM Distribution summary:', summary);

  const lines: string[] = [];

  lines.push(`-- ============================================================================`);
  lines.push(`-- NOUB-CRM — Clean Master Database Export (PostgreSQL / Supabase)`);
  lines.push(`-- Generated: ${new Date().toISOString()}`);
  lines.push(`-- Status: Complete Question Bank Integration (12 Master Tasks + 114 Standalone Tasks)`);
  lines.push(`-- Dismissed items (286): Completely excluded from active operations`);
  lines.push(`-- ============================================================================`);
  lines.push(``);
  lines.push(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);
  lines.push(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);
  lines.push(``);

  // 1. Company Settings
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 1. COMPANY SETTINGS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.company_settings (`);
  lines.push(`  id TEXT PRIMARY KEY DEFAULT 'default',`);
  lines.push(`  company_id TEXT NOT NULL UNIQUE DEFAULT 'default-company',`);
  lines.push(`  company_name TEXT NOT NULL DEFAULT 'NOUB-CRM',`);
  lines.push(`  company_tagline TEXT NOT NULL DEFAULT 'Open-Source Modular CRM',`);
  lines.push(`  legal_name TEXT DEFAULT '',`);
  lines.push(`  tax_id TEXT DEFAULT '',`);
  lines.push(`  commercial_register TEXT DEFAULT '',`);
  lines.push(`  primary_domain TEXT DEFAULT '',`);
  lines.push(`  hq_label TEXT DEFAULT '',`);
  lines.push(`  currency_code TEXT NOT NULL DEFAULT 'EGP',`);
  lines.push(`  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo',`);
  lines.push(`  logo_url TEXT DEFAULT '',`);
  lines.push(`  departments JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  branches JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  projects JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  initialized BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  legacy_zeroed_at TIMESTAMPTZ,`);
  lines.push(`  updated_by TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);
  lines.push(`INSERT INTO public.company_settings (`);
  lines.push(`  id, company_id, company_name, company_tagline, legal_name, tax_id, commercial_register, initialized`);
  lines.push(`) VALUES (`);
  lines.push(`  'default', 'default-company', 'شركة مشاوير للنظم الرقمية والتقنية', 'المنصة الموحدة لإدارة العمليات والنقل الذكي',`);
  lines.push(`  'شركة مشاوير لتطبيقات النقل الذكي والتجارة الإلكترونية', '757-315-518', '662709268', TRUE`);
  lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
  lines.push(`  company_name = EXCLUDED.company_name,`);
  lines.push(`  legal_name = EXCLUDED.legal_name,`);
  lines.push(`  tax_id = EXCLUDED.tax_id,`);
  lines.push(`  commercial_register = EXCLUDED.commercial_register,`);
  lines.push(`  updated_at = NOW();`);
  lines.push(``);

  // 2. App Users
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 2. APP USERS (RBAC ROSTER)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.app_users (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  username TEXT NOT NULL,`);
  lines.push(`  display_label TEXT NOT NULL,`);
  lines.push(`  job_title TEXT DEFAULT '',`);
  lines.push(`  department TEXT DEFAULT '',`);
  lines.push(`  role_category TEXT NOT NULL DEFAULT 'employee',`);
  lines.push(`  role_preset TEXT NOT NULL DEFAULT 'general_staff',`);
  lines.push(`  account_type TEXT NOT NULL DEFAULT 'internal',`);
  lines.push(`  linked_partner_id TEXT DEFAULT '',`);
  lines.push(`  linked_partner_code TEXT DEFAULT '',`);
  lines.push(`  voip_ext TEXT DEFAULT '',`);
  lines.push(`  active BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  can_add BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  can_edit BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  can_export BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_view_costs BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_view_admin_details BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_approve_financials BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const u of db.users) {
    lines.push(`INSERT INTO public.app_users (`);
    lines.push(`  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, active, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials`);
    lines.push(`) VALUES (`);
    lines.push(`  ${sqlEscape(u.id)}, ${sqlEscape(u.companyId || 'default-company')}, ${sqlEscape(u.username)}, ${sqlEscape(u.displayLabel)}, ${sqlEscape(u.jobTitle)}, ${sqlEscape(u.department)}, ${sqlEscape(u.roleCategory)}, ${sqlEscape(u.rolePreset)}, ${sqlEscape(u.accountType || 'internal')}, ${sqlEscape(u.linkedPartnerId || '')}, ${sqlEscape(u.linkedPartnerCode || '')}, ${sqlEscape(u.voipExt || '')}, ${sqlEscape(u.active)}, ${sqlEscape(u.canAdd)}, ${sqlEscape(u.canEdit)}, ${sqlEscape(u.canExport)}, ${sqlEscape(u.canViewCosts)}, ${sqlEscape(u.canViewAdminDetails)}, ${sqlEscape(u.canApproveFinancials)}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`  display_label = EXCLUDED.display_label,`);
    lines.push(`  job_title = EXCLUDED.job_title,`);
    lines.push(`  department = EXCLUDED.department,`);
    lines.push(`  role_category = EXCLUDED.role_category,`);
    lines.push(`  role_preset = EXCLUDED.role_preset,`);
    lines.push(`  account_type = EXCLUDED.account_type,`);
    lines.push(`  linked_partner_id = EXCLUDED.linked_partner_id,`);
    lines.push(`  linked_partner_code = EXCLUDED.linked_partner_code,`);
    lines.push(`  active = EXCLUDED.active;`);
  }
  lines.push(``);

  // 3. Task Assignments
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 3. TASK ASSIGNMENTS (12 MASTER TASKS + 114 STANDALONE TASKS)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.task_assignments (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  source_archive_id TEXT DEFAULT NULL,`);
  lines.push(`  source_question_id TEXT DEFAULT NULL,`);
  lines.push(`  task_title TEXT NOT NULL,`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  priority TEXT NOT NULL DEFAULT 'متوسطة',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'جاري',`);
  lines.push(`  assignee_user_id TEXT NOT NULL,`);
  lines.push(`  assignee_name TEXT NOT NULL DEFAULT '',`);
  lines.push(`  assignee_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  assigned_by TEXT NOT NULL DEFAULT '',`);
  lines.push(`  assigned_to_superadmin BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  notification_note TEXT DEFAULT '',`);
  lines.push(`  checklist_items JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  start_date TEXT DEFAULT NULL,`);
  lines.push(`  due_date TEXT DEFAULT NULL,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const t of db.taskAssignments) {
    lines.push(`INSERT INTO public.task_assignments (`);
    lines.push(`  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, checklist_items, start_date, due_date`);
    lines.push(`) VALUES (`);
    lines.push(`  ${sqlEscape(t.id)}, ${sqlEscape(t.companyId || 'default-company')}, ${sqlEscape(t.sourceArchiveId)}, ${sqlEscape(t.sourceQuestionId)}, ${sqlEscape(t.taskTitle)}, ${sqlEscape(t.category)}, ${sqlEscape(t.priority)}, ${sqlEscape(t.status)}, ${sqlEscape(t.assigneeUserId)}, ${sqlEscape(t.assigneeName)}, ${sqlEscape(t.assigneeUserIds || [])}, ${sqlEscape(t.assignedBy)}, ${sqlEscape(Boolean(t.assignedToSuperadmin))}, ${sqlEscape(t.notificationNote)}, ${sqlEscape(t.checklistItems || [])}, ${sqlEscape(t.startDate || null)}, ${sqlEscape(t.dueDate || null)}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`  task_title = EXCLUDED.task_title,`);
    lines.push(`  category = EXCLUDED.category,`);
    lines.push(`  priority = EXCLUDED.priority,`);
    lines.push(`  status = EXCLUDED.status,`);
    lines.push(`  assignee_user_id = EXCLUDED.assignee_user_id,`);
    lines.push(`  assignee_name = EXCLUDED.assignee_name,`);
    lines.push(`  assignee_user_ids = EXCLUDED.assignee_user_ids,`);
    lines.push(`  notification_note = EXCLUDED.notification_note,`);
    lines.push(`  checklist_items = EXCLUDED.checklist_items,`);
    lines.push(`  start_date = EXCLUDED.start_date,`);
    lines.push(`  due_date = EXCLUDED.due_date,`);
    lines.push(`  updated_at = NOW();`);
  }
  lines.push(``);

  // 4. Company Approved Records
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 4. COMPANY APPROVED RECORDS (${db.companyApprovedRecords.length} VERIFIED FACTS)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.company_approved_records (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  section TEXT NOT NULL,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  value_summary TEXT NOT NULL DEFAULT '',`);
  lines.push(`  structured_data JSONB NOT NULL DEFAULT '{}'::jsonb,`);
  lines.push(`  source_archive_id TEXT DEFAULT NULL,`);
  lines.push(`  source_question_id TEXT DEFAULT NULL,`);
  lines.push(`  approved_by TEXT NOT NULL DEFAULT '',`);
  lines.push(`  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const r of db.companyApprovedRecords) {
    lines.push(`INSERT INTO public.company_approved_records (`);
    lines.push(`  id, company_id, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by`);
    lines.push(`) VALUES (`);
    lines.push(`  ${sqlEscape(r.id)}, ${sqlEscape(r.companyId || 'default-company')}, ${sqlEscape(r.section)}, ${sqlEscape(r.title)}, ${sqlEscape(r.valueSummary)}, ${sqlEscape(r.structuredData || {})}, ${sqlEscape(r.sourceArchiveId)}, ${sqlEscape(r.sourceQuestionId)}, ${sqlEscape(r.approvedBy)}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`  title = EXCLUDED.title,`);
    lines.push(`  value_summary = EXCLUDED.value_summary,`);
    lines.push(`  structured_data = EXCLUDED.structured_data,`);
    lines.push(`  updated_at = NOW();`);
  }
  lines.push(``);

  // 5. Invoices
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 5. TAX & OPERATIONAL INVOICES (27 INVOICES PRESERVED)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.invoices (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  invoice_no TEXT NOT NULL,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  supplier_id TEXT DEFAULT NULL,`);
  lines.push(`  issue_date TEXT DEFAULT '',`);
  lines.push(`  subtotal NUMERIC(14,4) NOT NULL DEFAULT 0,`);
  lines.push(`  vat NUMERIC(14,4) NOT NULL DEFAULT 0,`);
  lines.push(`  total NUMERIC(14,4) NOT NULL DEFAULT 0,`);
  lines.push(`  is_tax_invoice BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  eta_uuid TEXT DEFAULT '',`);
  lines.push(`  delivery_status TEXT NOT NULL DEFAULT 'قيد المراجعة',`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const inv of (db.tables.invoices || [])) {
    lines.push(`INSERT INTO public.invoices (`);
    lines.push(`  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes`);
    lines.push(`) VALUES (`);
    lines.push(`  ${sqlEscape(inv.id)}, ${sqlEscape(inv.company_id || 'default-company')}, ${sqlEscape(inv.invoice_no)}, ${sqlEscape(inv.title)}, ${sqlEscape(inv.supplier_id)}, ${sqlEscape(inv.issue_date)}, ${sqlEscape(inv.subtotal || 0)}, ${sqlEscape(inv.vat || 0)}, ${sqlEscape(inv.total || 0)}, ${sqlEscape(inv.is_tax_invoice)}, ${sqlEscape(inv.eta_uuid || '')}, ${sqlEscape(inv.delivery_status || 'قيد المراجعة')}, ${sqlEscape(inv.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`  title = EXCLUDED.title,`);
    lines.push(`  total = EXCLUDED.total,`);
    lines.push(`  delivery_status = EXCLUDED.delivery_status;`);
  }
  lines.push(``);

  // 6. Ledger Entries
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 6. GENERAL LEDGER (18 ENTRIES INCL. 550,000 EGP MAADI HQ RENT)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.ledger_entries (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  entry_no TEXT NOT NULL,`);
  lines.push(`  entry_date TEXT NOT NULL,`);
  lines.push(`  entry_type TEXT NOT NULL,`);
  lines.push(`  account_name TEXT NOT NULL,`);
  lines.push(`  app_scope TEXT NOT NULL DEFAULT 'عام',`);
  lines.push(`  description TEXT DEFAULT '',`);
  lines.push(`  debit_egp NUMERIC(14,2) NOT NULL DEFAULT 0,`);
  lines.push(`  credit_egp NUMERIC(14,2) NOT NULL DEFAULT 0,`);
  lines.push(`  invoice_ref TEXT DEFAULT '',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'مراجعة',`);
  lines.push(`  recorded_by TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const e of (db.tables.ledger_entries || [])) {
    lines.push(`INSERT INTO public.ledger_entries (`);
    lines.push(`  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by`);
    lines.push(`) VALUES (`);
    lines.push(`  ${sqlEscape(e.id)}, ${sqlEscape(e.company_id || 'default-company')}, ${sqlEscape(e.entry_no)}, ${sqlEscape(e.entry_date)}, ${sqlEscape(e.entry_type)}, ${sqlEscape(e.account_name)}, ${sqlEscape(e.app_scope || 'عام')}, ${sqlEscape(e.description || '')}, ${sqlEscape(e.debit_egp || 0)}, ${sqlEscape(e.credit_egp || 0)}, ${sqlEscape(e.invoice_ref || '')}, ${sqlEscape(e.status || 'معتمد')}, ${sqlEscape(e.recorded_by || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET`);
    lines.push(`  account_name = EXCLUDED.account_name,`);
    lines.push(`  debit_egp = EXCLUDED.debit_egp,`);
    lines.push(`  credit_egp = EXCLUDED.credit_egp,`);
    lines.push(`  status = EXCLUDED.status;`);
  }
  lines.push(``);

  // 7. Suppliers
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 7. SUPPLIERS & SERVICE PROVIDERS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.suppliers (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  tax_id TEXT DEFAULT '',`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  contact_name TEXT DEFAULT '',`);
  lines.push(`  phone TEXT DEFAULT '',`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const s of (db.tables.suppliers || [])) {
    lines.push(`INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, notes) VALUES (`);
    lines.push(`  ${sqlEscape(s.id)}, ${sqlEscape(s.company_id || 'default-company')}, ${sqlEscape(s.name)}, ${sqlEscape(s.tax_id || '')}, ${sqlEscape(s.category || '')}, ${sqlEscape(s.contact_name || '')}, ${sqlEscape(s.phone || '')}, ${sqlEscape(s.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;`);
  }
  lines.push(``);

  // 8. Payment Schedule
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 8. PAYMENT SCHEDULE & CONTRACTS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.payment_schedule (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  vendor TEXT DEFAULT '',`);
  lines.push(`  installment_amount NUMERIC(14,2) NOT NULL DEFAULT 0,`);
  lines.push(`  due_date TEXT DEFAULT '',`);
  lines.push(`  cycle TEXT DEFAULT 'شهري',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'مجدول',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const p of (db.tables.payment_schedule || [])) {
    lines.push(`INSERT INTO public.payment_schedule (id, company_id, title, vendor, installment_amount, due_date, cycle, status, notes) VALUES (`);
    lines.push(`  ${sqlEscape(p.id)}, ${sqlEscape(p.company_id || 'default-company')}, ${sqlEscape(p.title)}, ${sqlEscape(p.vendor || '')}, ${sqlEscape(p.installment_amount || 0)}, ${sqlEscape(p.due_date || '')}, ${sqlEscape(p.cycle || 'شهري')}, ${sqlEscape(p.status || 'مجدول')}, ${sqlEscape(p.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;`);
  }
  lines.push(``);

  // 9. Hardware & Telecom Assets
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 9. HARDWARE ASSETS & TELECOM LINES`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.hardware_assets (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  asset_code TEXT,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  category TEXT,`);
  lines.push(`  specs TEXT,`);
  lines.push(`  location TEXT,`);
  lines.push(`  invoice_ref TEXT DEFAULT '',`);
  lines.push(`  vendor TEXT,`);
  lines.push(`  status TEXT,`);
  lines.push(`  verified_exists BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  verification_note TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const h of (db.tables.hardware_assets || [])) {
    lines.push(`INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (`);
    lines.push(`  ${sqlEscape(h.id)}, ${sqlEscape(h.asset_code || '')}, ${sqlEscape(h.name)}, ${sqlEscape(h.category || '')}, ${sqlEscape(h.specs || '')}, ${sqlEscape(h.location || '')}, ${sqlEscape(h.invoice_ref || '')}, ${sqlEscape(h.vendor || '')}, ${sqlEscape(h.status || '')}, ${sqlEscape(h.verified_exists !== false)}, ${sqlEscape(h.verification_note || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, verified_exists = EXCLUDED.verified_exists, verification_note = EXCLUDED.verification_note;`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE IF NOT EXISTS public.telecom_lines (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  kind TEXT,`);
  lines.push(`  number TEXT,`);
  lines.push(`  service TEXT,`);
  lines.push(`  provider TEXT,`);
  lines.push(`  plan TEXT,`);
  lines.push(`  amount NUMERIC(14,2),`);
  lines.push(`  status TEXT,`);
  lines.push(`  notes TEXT`);
  lines.push(`);`);
  lines.push(``);

  for (const tl of (db.tables.telecom_lines || [])) {
    lines.push(`INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, amount, status, notes) VALUES (`);
    lines.push(`  ${sqlEscape(tl.id)}, ${sqlEscape(tl.name)}, ${sqlEscape(tl.kind || '')}, ${sqlEscape(tl.number || '')}, ${sqlEscape(tl.service || '')}, ${sqlEscape(tl.provider || '')}, ${sqlEscape(tl.plan || '')}, ${sqlEscape(tl.amount || 0)}, ${sqlEscape(tl.status || '')}, ${sqlEscape(tl.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;`);
  }
  lines.push(``);

  // 10. Marketing & Discussion Topics
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 10. MARKETING & STRATEGIC DISCUSSION TOPICS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.marketing_topics (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  topic_number INTEGER,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  target_app TEXT DEFAULT '',`);
  lines.push(`  rollout_month TEXT DEFAULT '',`);
  lines.push(`  owner TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT 'معلق',`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const mt of (db.tables.marketing_topics || [])) {
    lines.push(`INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (`);
    lines.push(`  ${sqlEscape(mt.id)}, ${sqlEscape(mt.topicNumber || 0)}, ${sqlEscape(mt.title)}, ${sqlEscape(mt.targetApp || '')}, ${sqlEscape(mt.rolloutMonth || '')}, ${sqlEscape(mt.owner || '')}, ${sqlEscape(mt.status || '')}, ${sqlEscape(mt.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;`);
  }
  lines.push(``);

  // 11. Maadi HQ Floor Plan Blueprint & 27U Rack Infrastructure
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 11. MAADI HQ 7-ROOM BLUEPRINT & 27U SERVER RACK INFRASTRUCTURE`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.floor_plan (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  version INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  rooms JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  devices JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  cameras JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  voip_points JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  open_hall_workstations JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const fp of (db.tables.floor_plan || [])) {
    lines.push(`INSERT INTO public.floor_plan (id, company_id, version, rooms, devices, cameras, voip_points, open_hall_workstations) VALUES (`);
    lines.push(`  ${sqlEscape(fp.id)}, ${sqlEscape(fp.company_id || 'default-company')}, ${sqlEscape(fp.version || 1)}, ${sqlEscape(fp.rooms || [])}, ${sqlEscape(fp.devices || [])}, ${sqlEscape(fp.cameras || [])}, ${sqlEscape(fp.voipPoints || [])}, ${sqlEscape(fp.openHallWorkstations || [])}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET rooms = EXCLUDED.rooms, cameras = EXCLUDED.cameras, devices = EXCLUDED.devices, updated_at = NOW();`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE IF NOT EXISTS public.meshawir_rack_devices (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  u_position INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  u_height INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  model TEXT DEFAULT '',`);
  lines.push(`  device_category TEXT DEFAULT '',`);
  lines.push(`  serial_number TEXT DEFAULT '',`);
  lines.push(`  ip_management TEXT DEFAULT '',`);
  lines.push(`  mac_address TEXT DEFAULT '',`);
  lines.push(`  power_watts INTEGER DEFAULT 0,`);
  lines.push(`  operating_temp_c INTEGER DEFAULT 0,`);
  lines.push(`  status TEXT DEFAULT 'online',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const rd of (db.tables.meshawir_rack_devices || [])) {
    lines.push(`INSERT INTO public.meshawir_rack_devices (id, company_id, u_position, u_height, name, model, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (`);
    lines.push(`  ${sqlEscape(rd.id)}, ${sqlEscape(rd.company_id || 'default-company')}, ${sqlEscape(rd.u_position || 1)}, ${sqlEscape(rd.u_height || 1)}, ${sqlEscape(rd.name)}, ${sqlEscape(rd.model || '')}, ${sqlEscape(rd.device_category || '')}, ${sqlEscape(rd.serial_number || '')}, ${sqlEscape(rd.ip_management || '')}, ${sqlEscape(rd.mac_address || '')}, ${sqlEscape(rd.power_watts || 0)}, ${sqlEscape(rd.operating_temp_c || 0)}, ${sqlEscape(rd.status || 'online')}, ${sqlEscape(rd.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, status = EXCLUDED.status;`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE IF NOT EXISTS public.meshawir_rack_ports (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  device_id TEXT NOT NULL,`);
  lines.push(`  port_number INTEGER NOT NULL,`);
  lines.push(`  label TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT 'active',`);
  lines.push(`  connected_device TEXT DEFAULT '',`);
  lines.push(`  device_type TEXT DEFAULT '',`);
  lines.push(`  user_endpoint TEXT DEFAULT '',`);
  lines.push(`  ip_address TEXT DEFAULT '',`);
  lines.push(`  mac_address TEXT DEFAULT '',`);
  lines.push(`  vlan_name TEXT DEFAULT '',`);
  lines.push(`  vlan_id INTEGER DEFAULT 10,`);
  lines.push(`  speed_duplex TEXT DEFAULT '',`);
  lines.push(`  poe_watts NUMERIC(8,2) DEFAULT 0,`);
  lines.push(`  cable_color TEXT DEFAULT '',`);
  lines.push(`  patch_panel_cross_port INTEGER DEFAULT NULL,`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const rp of (db.tables.meshawir_rack_ports || [])) {
    lines.push(`INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (`);
    lines.push(`  ${sqlEscape(rp.id)}, ${sqlEscape(rp.company_id || 'default-company')}, ${sqlEscape(rp.device_id)}, ${sqlEscape(rp.port_number)}, ${sqlEscape(rp.label || '')}, ${sqlEscape(rp.status || 'active')}, ${sqlEscape(rp.connected_device || '')}, ${sqlEscape(rp.device_type || '')}, ${sqlEscape(rp.user_endpoint || '')}, ${sqlEscape(rp.ip_address || '')}, ${sqlEscape(rp.mac_address || '')}, ${sqlEscape(rp.vlan_name || '')}, ${sqlEscape(rp.vlan_id || 10)}, ${sqlEscape(rp.speed_duplex || '')}, ${sqlEscape(rp.poe_watts || 0)}, ${sqlEscape(rp.cable_color || '')}, ${sqlEscape(rp.patch_panel_cross_port ?? null)}, ${sqlEscape(rp.notes || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, user_endpoint = EXCLUDED.user_endpoint;`);
  }
  lines.push(``);

  // 12. Partners & Field Inspections
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 12. FIELD PARTNERS DIRECTORY & VEHICLE INSPECTIONS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE IF NOT EXISTS public.partners_4b (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  partner_code TEXT NOT NULL,`);
  lines.push(`  name_ar TEXT NOT NULL,`);
  lines.push(`  name_en TEXT DEFAULT '',`);
  lines.push(`  category_id TEXT NOT NULL DEFAULT 'automotive',`);
  lines.push(`  tier_id TEXT NOT NULL DEFAULT 'standard',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'active',`);
  lines.push(`  contact_person TEXT DEFAULT '',`);
  lines.push(`  phone TEXT DEFAULT '',`);
  lines.push(`  email TEXT DEFAULT '',`);
  lines.push(`  governorate TEXT DEFAULT '',`);
  lines.push(`  address TEXT DEFAULT '',`);
  lines.push(`  account_manager_name TEXT DEFAULT '',`);
  lines.push(`  branches JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  partner_staff JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  linked_user_id TEXT DEFAULT '',`);
  lines.push(`  linked_username TEXT DEFAULT '',`);
  lines.push(`  inspections_count INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  created_at TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const pr of (db.tables.partners_4b || [])) {
    lines.push(`INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (`);
    lines.push(`  ${sqlEscape(pr.id)}, ${sqlEscape(pr.company_id || 'default-company')}, ${sqlEscape(pr.partnerCode)}, ${sqlEscape(pr.nameAr)}, ${sqlEscape(pr.nameEn || '')}, ${sqlEscape(pr.categoryId)}, ${sqlEscape(pr.tierId)}, ${sqlEscape(pr.status)}, ${sqlEscape(pr.contactPerson)}, ${sqlEscape(pr.phone)}, ${sqlEscape(pr.email)}, ${sqlEscape(pr.governorate)}, ${sqlEscape(pr.address)}, ${sqlEscape(pr.accountManagerName || '')}, ${sqlEscape(pr.branches || [])}, ${sqlEscape(pr.partnerStaff || [])}, ${sqlEscape(pr.linkedUserId || '')}, ${sqlEscape(pr.linkedUsername || '')}, ${sqlEscape(pr.inspectionsCount || 0)}, ${sqlEscape(pr.createdAt || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET name_ar = EXCLUDED.name_ar, branches = EXCLUDED.branches, inspections_count = EXCLUDED.inspections_count;`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE IF NOT EXISTS public.partner_vehicle_inspections (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  inspection_code TEXT NOT NULL,`);
  lines.push(`  partner_id TEXT NOT NULL,`);
  lines.push(`  partner_code TEXT NOT NULL,`);
  lines.push(`  partner_name TEXT NOT NULL,`);
  lines.push(`  branch_name TEXT DEFAULT '',`);
  lines.push(`  captain_name TEXT NOT NULL,`);
  lines.push(`  captain_phone TEXT NOT NULL,`);
  lines.push(`  plate_number TEXT NOT NULL,`);
  lines.push(`  vehicle_make TEXT NOT NULL,`);
  lines.push(`  vehicle_model TEXT NOT NULL,`);
  lines.push(`  vehicle_year TEXT DEFAULT '',`);
  lines.push(`  vehicle_class TEXT DEFAULT '',`);
  lines.push(`  checks JSONB NOT NULL DEFAULT '{}'::jsonb,`);
  lines.push(`  verdict TEXT NOT NULL DEFAULT 'fit',`);
  lines.push(`  photos JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  technician_notes TEXT DEFAULT '',`);
  lines.push(`  admin_review_status TEXT NOT NULL DEFAULT 'pending_review',`);
  lines.push(`  admin_review_note TEXT DEFAULT '',`);
  lines.push(`  reviewed_by TEXT DEFAULT '',`);
  lines.push(`  created_at TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const ins of (db.tables.partner_vehicle_inspections || [])) {
    lines.push(`INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (`);
    lines.push(`  ${sqlEscape(ins.id)}, ${sqlEscape(ins.company_id || 'default-company')}, ${sqlEscape(ins.inspectionCode)}, ${sqlEscape(ins.partnerId)}, ${sqlEscape(ins.partnerCode)}, ${sqlEscape(ins.partnerName)}, ${sqlEscape(ins.branchName || '')}, ${sqlEscape(ins.captainName)}, ${sqlEscape(ins.captainPhone)}, ${sqlEscape(ins.plateNumber)}, ${sqlEscape(ins.vehicleMake)}, ${sqlEscape(ins.vehicleModel)}, ${sqlEscape(ins.vehicleYear || '')}, ${sqlEscape(ins.vehicleClass || '')}, ${sqlEscape(ins.checks || {})}, ${sqlEscape(ins.verdict)}, ${sqlEscape(ins.photos || [])}, ${sqlEscape(ins.technicianNotes || '')}, ${sqlEscape(ins.adminReviewStatus)}, ${sqlEscape(ins.adminReviewNote || '')}, ${sqlEscape(ins.reviewedBy || '')}, ${sqlEscape(ins.createdAt || '')}`);
    lines.push(`) ON CONFLICT (id) DO UPDATE SET admin_review_status = EXCLUDED.admin_review_status, admin_review_note = EXCLUDED.admin_review_note;`);
  }
  lines.push(``);

  const fullSql = lines.join('\n');

  const targetPath1 = path.resolve(process.cwd(), 'database/clean_noub_crm_supabase.sql');
  const targetPath2 = path.resolve(process.cwd(), 'public/exports/clean_noub_crm_answers.sql');
  const targetPath3 = path.resolve(process.cwd(), 'public/exports/meshawir_noub_crm_latest.sql');

  fs.writeFileSync(targetPath1, fullSql, 'utf8');
  fs.writeFileSync(targetPath2, fullSql, 'utf8');
  fs.writeFileSync(targetPath3, fullSql, 'utf8');

  console.log(`Generated SQL files written to:`);
  console.log(`- ${targetPath1} (${(fullSql.length / 1024).toFixed(1)} KB)`);
  console.log(`- ${targetPath2} (${(fullSql.length / 1024).toFixed(1)} KB)`);
  console.log(`- ${targetPath3} (${(fullSql.length / 1024).toFixed(1)} KB)`);
}

run();

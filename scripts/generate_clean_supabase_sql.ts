import fs from 'node:fs';
import path from 'node:path';
import {
  applyPhase11MasterConsolidation,
  applyPhase12SamehSoleSuperAdmin,
  getStore,
  persistStore,
} from '../src/server/dbStore';
import {
  applyAutomatedCrmDistribution,
  cleanAndRenumberTopics,
  organizeAndRenumberCompanyRecords,
} from '../src/server/autoDistributor';
import { ensureAllOperationalSeeds, migrate4BTasksAndFactualApps } from '../src/server/operationalSeeds';

function sqlEscape(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? 'TRUE' : 'FALSE';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  if (typeof val === 'object') {
    return `'${JSON.stringify(val).replace(/\0/g, '').replace(/'/g, "''")}'::jsonb`;
  }
  return `'${String(val).replace(/\0/g, '').replace(/'/g, "''")}'`;
}

function sqlNum(val: unknown, fallback = 0): string {
  const n = Number(val);
  return Number.isFinite(n) ? String(n) : String(fallback);
}

function run() {
  const db = getStore();

  const superAdmin = db.users.find((u) => u.id === 'eng-sameh' || u.username === 'sameh') || {
    id: 'eng-sameh',
    username: 'sameh',
    displayLabel: 'سامح',
    adminNote: 'المشرف العام الوحيد (Super Admin)',
    roleCategory: 'super_admin' as const,
    rolePreset: 'owner_exec' as const,
    isSuperAdmin: true,
    companyId: db.companySettings.companyId || 'default-company',
    passwordHash: '',
    passwordSalt: '',
    active: true,
    jobTitle: 'الشريك التقني والمشرف العام للنظام',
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

  if (db.taskAssignments.length === 0) {
    const summary = applyAutomatedCrmDistribution(db, superAdmin);
    console.log('Bootstrapped clean CRM distribution:', summary);
  } else {
    if (db.companyApprovedRecords.some((r) => !r.recordNumber)) {
      db.companyApprovedRecords = organizeAndRenumberCompanyRecords(db.companyApprovedRecords);
    } else {
      db.companyApprovedRecords = [...db.companyApprovedRecords].sort(
        (a, b) => (a.recordNumber || 9999) - (b.recordNumber || 9999)
      );
    }
    if (Array.isArray(db.tables.marketing_topics)) {
      db.tables.marketing_topics = cleanAndRenumberTopics(db.tables.marketing_topics as any);
    }
    db.archiveQuestions = [];
    db.historicalArchiveItems = [];
    db.legacyQuestionsPurged = true;
  }

  ensureAllOperationalSeeds(db, db.companySettings?.companyId || 'default-company');
  migrate4BTasksAndFactualApps(db);
  applyPhase11MasterConsolidation(db);
  applyPhase12SamehSoleSuperAdmin(db);
  db.auditLogs = [];
  persistStore(db);

  const cs = db.companySettings;
  const lines: string[] = [];

  lines.push(`-- ============================================================================`);
  lines.push(`-- مشاوير للمنصات الرقمية (4B Unified CRM) — Clean Database Export (PostgreSQL / Supabase)`);
  lines.push(`-- Generated: ${new Date().toISOString()}`);
  lines.push(`-- Tasks (Super Admin): ${db.taskAssignments.length} | Approved Records: ${db.companyApprovedRecords.length} | Deliverables: ${(db.tables.deliverables || []).length} | Infra Steps: ${(db.tables.infra_handover_timeline || []).length}`);
  lines.push(`-- Consolidated Clean Export (0 duplicates, 0 legacy question bank clutter)`);
  lines.push(`-- ============================================================================`);
  lines.push(``);
  lines.push(`-- WARNING: This permanently deletes everything inside public schema.`);
  lines.push(`-- The Supabase project URL and project itself remain unchanged.`);
  lines.push(``);
  lines.push(`BEGIN;`);
  lines.push(``);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 0. CLEAN SLATE RESET (DROP & RECREATE PUBLIC SCHEMA FOR FRESH START)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`DROP SCHEMA IF EXISTS public CASCADE;`);
  lines.push(``);
  lines.push(`CREATE SCHEMA public;`);
  lines.push(``);
  lines.push(`ALTER SCHEMA public OWNER TO postgres;`);
  lines.push(``);
  lines.push(`-- Restore basic Supabase schema permissions`);
  lines.push(`GRANT ALL ON SCHEMA public TO postgres, service_role;`);
  lines.push(`GRANT USAGE ON SCHEMA public TO anon, authenticated;`);
  lines.push(``);
  lines.push(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp";`);
  lines.push(`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`);
  lines.push(``);

  // 1. Company Settings
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 1. COMPANY SETTINGS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.company_settings (`);
  lines.push(`  id TEXT PRIMARY KEY DEFAULT 'default',`);
  lines.push(`  company_id TEXT NOT NULL UNIQUE DEFAULT 'default-company',`);
  lines.push(`  company_name TEXT NOT NULL DEFAULT 'مشاوير للمنصات الرقمية',`);
  lines.push(`  company_tagline TEXT NOT NULL DEFAULT '',`);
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
  lines.push(`  initialized BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  legacy_zeroed_at TIMESTAMPTZ,`);
  lines.push(`  updated_by TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);
  lines.push(`INSERT INTO public.company_settings (`);
  lines.push(`  id, company_id, company_name, company_tagline, legal_name, tax_id, commercial_register, primary_domain, hq_label, currency_code, timezone, logo_url, departments, branches, projects, initialized, updated_by`);
  lines.push(`) VALUES (`);
  lines.push(
    `  ${sqlEscape(cs.id || 'default')}, ${sqlEscape(cs.companyId || 'default-company')}, ${sqlEscape(cs.companyName || 'مشاوير للمنصات الرقمية')}, ${sqlEscape(cs.companyTagline || '')}, ${sqlEscape(cs.legalName || '')}, ${sqlEscape(cs.taxId || '')}, ${sqlEscape(cs.commercialRegister || '')}, ${sqlEscape(cs.primaryDomain || '')}, ${sqlEscape(cs.hqLabel || '')}, ${sqlEscape(cs.currencyCode || 'EGP')}, ${sqlEscape(cs.timezone || 'Africa/Cairo')}, ${sqlEscape(cs.logoUrl || '')}, ${sqlEscape(cs.departments || [])}, ${sqlEscape(cs.branches || [])}, ${sqlEscape(cs.projects || [])}, ${sqlEscape(Boolean(cs.initialized))}, ${sqlEscape(cs.updatedBy || '')}`
  );
  lines.push(`);`);
  lines.push(``);

  // 2. App Users
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 2. APP USERS (RBAC ROSTER — ${db.users.length} ACCOUNTS)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.app_users (`);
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
  lines.push(`  phone TEXT DEFAULT '',`);
  lines.push(`  zoho_email TEXT DEFAULT '',`);
  lines.push(`  assigned_device TEXT DEFAULT '',`);
  lines.push(`  admin_note TEXT DEFAULT '',`);
  lines.push(`  active BOOLEAN NOT NULL DEFAULT TRUE,`);
  lines.push(`  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_add BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_edit BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_export BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_view_costs BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_view_admin_details BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  can_approve_financials BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  allowed_views JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  exportable_views JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  granular_actions JSONB NOT NULL DEFAULT '["view"]'::jsonb,`);
  lines.push(`  view_permissions JSONB DEFAULT NULL,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const u of db.users) {
    lines.push(`INSERT INTO public.app_users (`);
    lines.push(`  id, company_id, username, display_label, job_title, department, role_category, role_preset, account_type, linked_partner_id, linked_partner_code, voip_ext, phone, zoho_email, assigned_device, admin_note, active, is_super_admin, can_add, can_edit, can_export, can_view_costs, can_view_admin_details, can_approve_financials, allowed_views, exportable_views, granular_actions, view_permissions`);
    lines.push(`) VALUES (`);
    lines.push(
      `  ${sqlEscape(u.id)}, ${sqlEscape(u.companyId || 'default-company')}, ${sqlEscape(u.username)}, ${sqlEscape(u.displayLabel)}, ${sqlEscape(u.jobTitle || '')}, ${sqlEscape(u.department || '')}, ${sqlEscape(u.roleCategory)}, ${sqlEscape(u.rolePreset)}, ${sqlEscape(u.accountType || 'internal')}, ${sqlEscape(u.linkedPartnerId || '')}, ${sqlEscape(u.linkedPartnerCode || '')}, ${sqlEscape(u.voipExt || '')}, ${sqlEscape(u.phone || '')}, ${sqlEscape(u.zohoEmail || '')}, ${sqlEscape(u.assignedDevice || '')}, ${sqlEscape(u.adminNote || '')}, ${sqlEscape(Boolean(u.active))}, ${sqlEscape(Boolean(u.isSuperAdmin))}, ${sqlEscape(Boolean(u.canAdd))}, ${sqlEscape(Boolean(u.canEdit))}, ${sqlEscape(Boolean(u.canExport))}, ${sqlEscape(Boolean(u.canViewCosts))}, ${sqlEscape(Boolean(u.canViewAdminDetails))}, ${sqlEscape(Boolean(u.canApproveFinancials))}, ${sqlEscape(u.allowedViews || [])}, ${sqlEscape(u.exportableViews || [])}, ${sqlEscape(u.granularActions || ['view'])}, ${u.viewPermissions ? sqlEscape(u.viewPermissions) : 'NULL'}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 3. Task Assignments (with scheduling, postpone, auto-start, progress %, and execution updates)
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 3. TASK ASSIGNMENTS (${db.taskAssignments.length} CLEAN TASKS)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.task_assignments (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  source_archive_id TEXT DEFAULT NULL,`);
  lines.push(`  source_question_id TEXT DEFAULT NULL,`);
  lines.push(`  task_title TEXT NOT NULL,`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  priority TEXT NOT NULL DEFAULT 'متوسطة',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'جاري',`);
  lines.push(`  progress_pct INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  assignee_user_id TEXT NOT NULL,`);
  lines.push(`  assignee_name TEXT NOT NULL DEFAULT '',`);
  lines.push(`  assignee_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  assigned_by TEXT NOT NULL DEFAULT '',`);
  lines.push(`  assigned_to_superadmin BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  notification_note TEXT DEFAULT '',`);
  lines.push(`  assignee_response_note TEXT DEFAULT '',`);
  lines.push(`  execution_updates JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  checklist_items JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  start_date TEXT DEFAULT NULL,`);
  lines.push(`  deferred_until TEXT DEFAULT NULL,`);
  lines.push(`  auto_started_at TEXT DEFAULT NULL,`);
  lines.push(`  due_date TEXT DEFAULT NULL,`);
  lines.push(`  cancellation_reason TEXT DEFAULT '',`);
  lines.push(`  reactivated_count INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const t of db.taskAssignments) {
    lines.push(`INSERT INTO public.task_assignments (`);
    lines.push(`  id, company_id, source_archive_id, source_question_id, task_title, category, priority, status, progress_pct, assignee_user_id, assignee_name, assignee_user_ids, assigned_by, assigned_to_superadmin, notification_note, assignee_response_note, execution_updates, checklist_items, start_date, deferred_until, auto_started_at, due_date, cancellation_reason, reactivated_count`);
    lines.push(`) VALUES (`);
    lines.push(
      `  ${sqlEscape(t.id)}, ${sqlEscape(t.companyId || 'default-company')}, ${sqlEscape(t.sourceArchiveId ?? null)}, ${sqlEscape(t.sourceQuestionId ?? null)}, ${sqlEscape(t.taskTitle)}, ${sqlEscape(t.category || '')}, ${sqlEscape(t.priority)}, ${sqlEscape(t.status)}, ${sqlNum(t.progressPct, t.status === 'مكتمل' ? 100 : 0)}, ${sqlEscape(t.assigneeUserId)}, ${sqlEscape(t.assigneeName || '')}, ${sqlEscape(t.assigneeUserIds || [])}, ${sqlEscape(t.assignedBy || '')}, ${sqlEscape(Boolean(t.assignedToSuperadmin))}, ${sqlEscape(t.notificationNote || '')}, ${sqlEscape(t.assigneeResponseNote || '')}, ${sqlEscape(t.executionUpdates || [])}, ${sqlEscape(t.checklistItems || [])}, ${sqlEscape(t.startDate || null)}, ${sqlEscape(t.deferredUntil || null)}, ${sqlEscape(t.autoStartedAt || null)}, ${sqlEscape(t.dueDate || null)}, ${sqlEscape(t.cancellationReason || '')}, ${sqlNum(t.reactivatedCount, 0)}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 4. Company Approved Records (Chronologically & Thematically Ordered & Sequentially Numbered)
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 4. COMPANY APPROVED RECORDS (${db.companyApprovedRecords.length} ORDERED FACTS)`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.company_approved_records (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  record_number INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  sort_order INTEGER NOT NULL DEFAULT 10,`);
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

  db.companyApprovedRecords.forEach((r, idx) => {
    lines.push(`INSERT INTO public.company_approved_records (`);
    lines.push(`  id, company_id, record_number, sort_order, section, title, value_summary, structured_data, source_archive_id, source_question_id, approved_by`);
    lines.push(`) VALUES (`);
    lines.push(
      `  ${sqlEscape(r.id)}, ${sqlEscape(r.companyId || 'default-company')}, ${sqlNum(r.recordNumber, idx + 1)}, ${sqlNum(r.sortOrder, (idx + 1) * 10)}, ${sqlEscape(r.section)}, ${sqlEscape(r.title)}, ${sqlEscape(r.valueSummary || '')}, ${sqlEscape(r.structuredData || {})}, ${sqlEscape(r.sourceArchiveId ?? null)}, ${sqlEscape(r.sourceQuestionId ?? null)}, ${sqlEscape(r.approvedBy || '')}`
    );
    lines.push(`);`);
  });
  lines.push(``);

  // 5. Apps
  const apps = (db.tables.apps || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 5. APPS & PLATFORMS (${apps.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.apps (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  description TEXT DEFAULT '',`);
  lines.push(`  platforms TEXT DEFAULT '',`);
  lines.push(`  start_date TEXT DEFAULT '',`);
  lines.push(`  launch_date TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT '',`);
  lines.push(`  design_pct INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  build_pct INTEGER NOT NULL DEFAULT 0`);
  lines.push(`);`);
  lines.push(``);
  for (const a of apps) {
    lines.push(`INSERT INTO public.apps (id, name, description, platforms, start_date, launch_date, status, design_pct, build_pct) VALUES (`);
    lines.push(
      `  ${sqlEscape(a.id)}, ${sqlEscape(a.name)}, ${sqlEscape(a.description || '')}, ${sqlEscape(a.platforms || '')}, ${sqlEscape(a.start_date || '')}, ${sqlEscape(a.launch_date || '')}, ${sqlEscape(a.status || '')}, ${sqlNum(a.design_pct, 0)}, ${sqlNum(a.build_pct, 0)}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 6. Invoices
  const invoices = (db.tables.invoices || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 6. TAX & OPERATIONAL INVOICES (${invoices.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.invoices (`);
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
  lines.push(`  owner_approval_status TEXT DEFAULT 'pending_owner_approval',`);
  lines.push(`  owner_approved_by TEXT DEFAULT NULL,`);
  lines.push(`  owner_approved_at TEXT DEFAULT NULL,`);
  lines.push(`  owner_approval_note TEXT DEFAULT NULL,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const inv of invoices) {
    lines.push(`INSERT INTO public.invoices (`);
    lines.push(`  id, company_id, invoice_no, title, supplier_id, issue_date, subtotal, vat, total, is_tax_invoice, eta_uuid, delivery_status, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note`);
    lines.push(`) VALUES (`);
    lines.push(
      `  ${sqlEscape(inv.id)}, ${sqlEscape(inv.company_id || 'default-company')}, ${sqlEscape(inv.invoice_no || '')}, ${sqlEscape(inv.title || '')}, ${sqlEscape(inv.supplier_id ?? null)}, ${sqlEscape(inv.issue_date || '')}, ${sqlNum(inv.subtotal, 0)}, ${sqlNum(inv.vat, 0)}, ${sqlNum(inv.total, 0)}, ${sqlEscape(Boolean(inv.is_tax_invoice))}, ${sqlEscape(inv.eta_uuid || '')}, ${sqlEscape(inv.delivery_status || 'قيد المراجعة')}, ${sqlEscape(inv.notes || '')}, ${sqlEscape(inv.ownerApprovalStatus || inv.owner_approval_status || 'pending_owner_approval')}, ${sqlEscape(inv.ownerApprovedBy ?? inv.owner_approved_by ?? null)}, ${sqlEscape(inv.ownerApprovedAt ?? inv.owner_approved_at ?? null)}, ${sqlEscape(inv.ownerApprovalNote ?? inv.owner_approval_note ?? null)}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 7. Ledger Entries
  const ledgerEntries = (db.tables.ledger_entries || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 7. GENERAL LEDGER (${ledgerEntries.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.ledger_entries (`);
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
  lines.push(`  owner_approval_status TEXT DEFAULT 'pending_owner_approval',`);
  lines.push(`  owner_approved_by TEXT DEFAULT NULL,`);
  lines.push(`  owner_approved_at TEXT DEFAULT NULL,`);
  lines.push(`  owner_approval_note TEXT DEFAULT NULL,`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const e of ledgerEntries) {
    lines.push(`INSERT INTO public.ledger_entries (`);
    lines.push(`  id, company_id, entry_no, entry_date, entry_type, account_name, app_scope, description, debit_egp, credit_egp, invoice_ref, status, recorded_by, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note`);
    lines.push(`) VALUES (`);
    lines.push(
      `  ${sqlEscape(e.id)}, ${sqlEscape(e.company_id || 'default-company')}, ${sqlEscape(e.entryNo ?? e.entry_no ?? '')}, ${sqlEscape(e.entryDate ?? e.entry_date ?? '')}, ${sqlEscape(e.entryType ?? e.entry_type ?? '')}, ${sqlEscape(e.accountName ?? e.account_name ?? '')}, ${sqlEscape(e.appScope ?? e.app_scope ?? 'عام')}, ${sqlEscape(e.description || '')}, ${sqlNum(e.debitEgp ?? e.debit_egp, 0)}, ${sqlNum(e.creditEgp ?? e.credit_egp, 0)}, ${sqlEscape(e.invoiceRef ?? e.invoice_ref ?? '')}, ${sqlEscape(e.status || 'معتمد')}, ${sqlEscape(e.recordedBy ?? e.recorded_by ?? '')}, ${sqlEscape(e.ownerApprovalStatus ?? e.owner_approval_status ?? 'pending_owner_approval')}, ${sqlEscape(e.ownerApprovedBy ?? e.owner_approved_by ?? null)}, ${sqlEscape(e.ownerApprovedAt ?? e.owner_approved_at ?? null)}, ${sqlEscape(e.ownerApprovalNote ?? e.owner_approval_note ?? null)}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 8. Suppliers
  const suppliers = (db.tables.suppliers || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 8. SUPPLIERS (${suppliers.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.suppliers (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  tax_id TEXT DEFAULT '',`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  contact_name TEXT DEFAULT '',`);
  lines.push(`  phone TEXT DEFAULT '',`);
  lines.push(`  email TEXT DEFAULT '',`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  for (const s of suppliers) {
    lines.push(`INSERT INTO public.suppliers (id, company_id, name, tax_id, category, contact_name, phone, email, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(s.id)}, ${sqlEscape(s.company_id || 'default-company')}, ${sqlEscape(s.name || '')}, ${sqlEscape(s.tax_id || '')}, ${sqlEscape(s.category || '')}, ${sqlEscape(s.contact_name || '')}, ${sqlEscape(s.phone || '')}, ${sqlEscape(s.email || '')}, ${sqlEscape(s.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 9. Payment Schedule
  const paySchedule = (db.tables.payment_schedule || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 9. PAYMENT SCHEDULE & CONTRACTS (${paySchedule.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.payment_schedule (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  vendor TEXT DEFAULT '',`);
  lines.push(`  reference TEXT DEFAULT '',`);
  lines.push(`  installment_amount NUMERIC(14,2) NOT NULL DEFAULT 0,`);
  lines.push(`  due_date TEXT DEFAULT '',`);
  lines.push(`  cycle TEXT DEFAULT 'شهري',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'مجدول',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const p of paySchedule) {
    lines.push(`INSERT INTO public.payment_schedule (id, company_id, title, vendor, reference, installment_amount, due_date, cycle, status, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(p.id)}, ${sqlEscape(p.company_id || 'default-company')}, ${sqlEscape(p.title || '')}, ${sqlEscape(p.vendor || '')}, ${sqlEscape(p.reference || '')}, ${sqlNum(p.installment_amount, 0)}, ${sqlEscape(p.due_date || '')}, ${sqlEscape(p.cycle || 'شهري')}, ${sqlEscape(p.status || 'مجدول')}, ${sqlEscape(p.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 10. Providers, SLA Agreements, Backup Jobs & Legal Records
  const providers = (db.tables.providers || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 10. PROVIDERS, SLA AGREEMENTS, BACKUPS & LEGAL RECORDS`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.providers (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  url TEXT DEFAULT '',`);
  lines.push(`  username TEXT DEFAULT '',`);
  lines.push(`  owner TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT '',`);
  lines.push(`  cost TEXT DEFAULT '',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const pr of providers) {
    lines.push(`INSERT INTO public.providers (id, name, category, url, username, owner, status, cost, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(pr.id)}, ${sqlEscape(pr.name || '')}, ${sqlEscape(pr.category || '')}, ${sqlEscape(pr.url || '')}, ${sqlEscape(pr.username || '')}, ${sqlEscape(pr.owner || '')}, ${sqlEscape(pr.status || '')}, ${sqlEscape(String(pr.cost ?? ''))}, ${sqlEscape(pr.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  const slas = (db.tables.sla_agreements || []) as any[];
  lines.push(`CREATE TABLE public.sla_agreements (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  provider_name TEXT NOT NULL,`);
  lines.push(`  service_name TEXT NOT NULL,`);
  lines.push(`  uptime_target_pct NUMERIC(6,2) DEFAULT 99.9,`);
  lines.push(`  response_target_minutes INTEGER DEFAULT 60,`);
  lines.push(`  penalty_clause TEXT DEFAULT '',`);
  lines.push(`  contract_ref TEXT DEFAULT '',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const s of slas) {
    lines.push(`INSERT INTO public.sla_agreements (id, provider_name, service_name, uptime_target_pct, response_target_minutes, penalty_clause, contract_ref, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(s.id)}, ${sqlEscape(s.provider_name || '')}, ${sqlEscape(s.service_name || '')}, ${sqlNum(s.uptime_target_pct, 99.9)}, ${sqlNum(s.response_target_minutes, 60)}, ${sqlEscape(s.penalty_clause || '')}, ${sqlEscape(s.contract_ref || '')}, ${sqlEscape(s.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  const backups = (db.tables.backup_jobs || []) as any[];
  lines.push(`CREATE TABLE public.backup_jobs (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  job_name TEXT NOT NULL,`);
  lines.push(`  target_system TEXT DEFAULT '',`);
  lines.push(`  schedule_cron TEXT DEFAULT '',`);
  lines.push(`  retention_days INTEGER DEFAULT 30,`);
  lines.push(`  last_run_at TEXT DEFAULT '',`);
  lines.push(`  last_status TEXT DEFAULT '',`);
  lines.push(`  storage_location TEXT DEFAULT '',`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const b of backups) {
    lines.push(`INSERT INTO public.backup_jobs (id, job_name, target_system, schedule_cron, retention_days, last_run_at, last_status, storage_location, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(b.id)}, ${sqlEscape(b.job_name || '')}, ${sqlEscape(b.target_system || '')}, ${sqlEscape(b.schedule_cron || '')}, ${sqlNum(b.retention_days, 30)}, ${sqlEscape(b.last_run_at || '')}, ${sqlEscape(b.last_status || '')}, ${sqlEscape(b.storage_location || '')}, ${sqlEscape(b.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  const legals = (db.tables.legal_records || []) as any[];
  lines.push(`CREATE TABLE public.legal_records (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  ref_code TEXT DEFAULT '',`);
  lines.push(`  kind TEXT DEFAULT '',`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  counterparty TEXT DEFAULT '',`);
  lines.push(`  department_scope TEXT DEFAULT '',`);
  lines.push(`  issue_date TEXT DEFAULT '',`);
  lines.push(`  expiry_date TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT '',`);
  lines.push(`  counsel_name TEXT DEFAULT '',`);
  lines.push(`  summary TEXT DEFAULT '',`);
  lines.push(`  body_text TEXT DEFAULT '',`);
  lines.push(`  updated_at TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const lg of legals) {
    lines.push(`INSERT INTO public.legal_records (id, ref_code, kind, title, counterparty, department_scope, issue_date, expiry_date, status, counsel_name, summary, body_text, updated_at) VALUES (`);
    lines.push(
      `  ${sqlEscape(lg.id)}, ${sqlEscape(lg.refCode || '')}, ${sqlEscape(lg.kind || '')}, ${sqlEscape(lg.title || '')}, ${sqlEscape(lg.counterparty || lg.authority || '')}, ${sqlEscape(lg.departmentScope || '')}, ${sqlEscape(lg.issueDate || '')}, ${sqlEscape(lg.expiryDate || '')}, ${sqlEscape(lg.status || '')}, ${sqlEscape(lg.counselName || lg.owner || '')}, ${sqlEscape(lg.summary || lg.reference || '')}, ${sqlEscape(lg.bodyText || lg.notes || '')}, ${sqlEscape(lg.updatedAt || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 11. Hardware & Telecom Assets
  const hardware = (db.tables.hardware_assets || []) as any[];
  const telecom = (db.tables.telecom_lines || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 11. HARDWARE ASSETS (${hardware.length}) & TELECOM LINES (${telecom.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.hardware_assets (`);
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

  for (const h of hardware) {
    lines.push(`INSERT INTO public.hardware_assets (id, asset_code, name, category, specs, location, invoice_ref, vendor, status, verified_exists, verification_note) VALUES (`);
    lines.push(
      `  ${sqlEscape(h.id)}, ${sqlEscape(h.asset_code || '')}, ${sqlEscape(h.name || '')}, ${sqlEscape(h.category || '')}, ${sqlEscape(h.specs || '')}, ${sqlEscape(h.location || '')}, ${sqlEscape(h.invoice_ref || '')}, ${sqlEscape(h.vendor || '')}, ${sqlEscape(h.status || '')}, ${sqlEscape(h.verified_exists !== false)}, ${sqlEscape(h.verification_note || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE public.telecom_lines (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  kind TEXT,`);
  lines.push(`  number TEXT,`);
  lines.push(`  service TEXT,`);
  lines.push(`  provider TEXT,`);
  lines.push(`  plan TEXT,`);
  lines.push(`  cycle TEXT,`);
  lines.push(`  amount NUMERIC(14,2),`);
  lines.push(`  status TEXT,`);
  lines.push(`  notes TEXT`);
  lines.push(`);`);
  lines.push(``);

  for (const tl of telecom) {
    lines.push(`INSERT INTO public.telecom_lines (id, name, kind, number, service, provider, plan, cycle, amount, status, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(tl.id)}, ${sqlEscape(tl.name || '')}, ${sqlEscape(tl.kind || '')}, ${sqlEscape(tl.number || '')}, ${sqlEscape(tl.service || '')}, ${sqlEscape(tl.provider || '')}, ${sqlEscape(tl.plan || '')}, ${sqlEscape(tl.cycle || '')}, ${sqlNum(tl.amount, 0)}, ${sqlEscape(tl.status || '')}, ${sqlEscape(tl.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 12. Marketing & Strategic Topics
  const topics = (db.tables.marketing_topics || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 12. MARKETING & STRATEGIC TOPICS (${topics.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.marketing_topics (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  topic_number INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  target_app TEXT DEFAULT '',`);
  lines.push(`  rollout_month TEXT DEFAULT '',`);
  lines.push(`  owner TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT 'معلق',`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);

  topics.forEach((mt, idx) => {
    lines.push(`INSERT INTO public.marketing_topics (id, topic_number, title, target_app, rollout_month, owner, status, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(mt.id)}, ${sqlNum(mt.topicNumber, idx + 1)}, ${sqlEscape(mt.title || '')}, ${sqlEscape(mt.targetApp || '')}, ${sqlEscape(mt.rolloutMonth || '')}, ${sqlEscape(mt.owner || '')}, ${sqlEscape(mt.status || 'معلق')}, ${sqlEscape(mt.notes || '')}`
    );
    lines.push(`);`);
  });
  lines.push(``);

  // 13. Maadi HQ Floor Plan Blueprint & 27U Rack Infrastructure
  const floorPlans = (db.tables.floor_plan || []) as any[];
  const rackDevices = (db.tables.meshawir_rack_devices || []) as any[];
  const rackPorts = (db.tables.meshawir_rack_ports || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 13. MAADI HQ 7-ROOM BLUEPRINT & 27U SERVER RACK INFRASTRUCTURE`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.floor_plan (`);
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

  for (const fp of floorPlans) {
    lines.push(`INSERT INTO public.floor_plan (id, company_id, version, rooms, devices, cameras, voip_points, open_hall_workstations) VALUES (`);
    lines.push(
      `  ${sqlEscape(fp.id)}, ${sqlEscape(fp.company_id || 'default-company')}, ${sqlNum(fp.version, 1)}, ${sqlEscape(fp.rooms || [])}, ${sqlEscape(fp.devices || [])}, ${sqlEscape(fp.cameras || [])}, ${sqlEscape(fp.voipPoints || [])}, ${sqlEscape(fp.openHallWorkstations || [])}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE public.meshawir_rack_devices (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  company_id TEXT NOT NULL DEFAULT 'default-company',`);
  lines.push(`  rack_id TEXT DEFAULT 'rack-maadi-27u',`);
  lines.push(`  u_position INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  u_height INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  arabic_name TEXT DEFAULT '',`);
  lines.push(`  model TEXT DEFAULT '',`);
  lines.push(`  manufacturer TEXT DEFAULT '',`);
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

  for (const rd of rackDevices) {
    lines.push(`INSERT INTO public.meshawir_rack_devices (id, company_id, rack_id, u_position, u_height, name, arabic_name, model, manufacturer, device_category, serial_number, ip_management, mac_address, power_watts, operating_temp_c, status, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(rd.id)}, ${sqlEscape(rd.company_id || 'default-company')}, ${sqlEscape(rd.rack_id || 'rack-maadi-27u')}, ${sqlNum(rd.u_position_start ?? rd.u_position, 1)}, ${sqlNum(rd.u_height, 1)}, ${sqlEscape(rd.name || '')}, ${sqlEscape(rd.arabic_name || '')}, ${sqlEscape(rd.model || '')}, ${sqlEscape(rd.manufacturer || '')}, ${sqlEscape(rd.device_category || '')}, ${sqlEscape(rd.serial_number || '')}, ${sqlEscape(rd.ip_management || '')}, ${sqlEscape(rd.mac_address || '')}, ${sqlNum(rd.power_watts, 0)}, ${sqlNum(rd.operating_temp_c, 0)}, ${sqlEscape(rd.status || 'online')}, ${sqlEscape(rd.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE public.meshawir_rack_ports (`);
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

  for (const rp of rackPorts) {
    lines.push(`INSERT INTO public.meshawir_rack_ports (id, company_id, device_id, port_number, label, status, connected_device, device_type, user_endpoint, ip_address, mac_address, vlan_name, vlan_id, speed_duplex, poe_watts, cable_color, patch_panel_cross_port, notes) VALUES (`);
    lines.push(
      `  ${sqlEscape(rp.id)}, ${sqlEscape(rp.company_id || 'default-company')}, ${sqlEscape(rp.device_id)}, ${sqlNum(rp.port_number, 1)}, ${sqlEscape(rp.label || '')}, ${sqlEscape(rp.status || 'active')}, ${sqlEscape(rp.connected_device || '')}, ${sqlEscape(rp.device_type || '')}, ${sqlEscape(rp.user_endpoint || '')}, ${sqlEscape(rp.ip_address || '')}, ${sqlEscape(rp.mac_address || '')}, ${sqlEscape(rp.vlan_name || '')}, ${sqlNum(rp.vlan_id, 10)}, ${sqlEscape(rp.speed_duplex || '')}, ${sqlNum(rp.poe_watts, 0)}, ${sqlEscape(rp.cable_color || '')}, ${rp.patch_panel_cross_port === null || rp.patch_panel_cross_port === undefined ? 'NULL' : sqlNum(rp.patch_panel_cross_port)}, ${sqlEscape(rp.notes || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 14. Field Partners Directory & Vehicle Inspections
  const partners = (db.tables.partners_4b || []) as any[];
  const inspections = (db.tables.partner_vehicle_inspections || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 14. FIELD PARTNERS DIRECTORY (${partners.length}) & VEHICLE INSPECTIONS (${inspections.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.partners_4b (`);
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

  for (const pr of partners) {
    lines.push(`INSERT INTO public.partners_4b (id, company_id, partner_code, name_ar, name_en, category_id, tier_id, status, contact_person, phone, email, governorate, address, account_manager_name, branches, partner_staff, linked_user_id, linked_username, inspections_count, created_at) VALUES (`);
    lines.push(
      `  ${sqlEscape(pr.id)}, ${sqlEscape(pr.company_id || 'default-company')}, ${sqlEscape(pr.partnerCode || '')}, ${sqlEscape(pr.nameAr || '')}, ${sqlEscape(pr.nameEn || '')}, ${sqlEscape(pr.categoryId || 'automotive')}, ${sqlEscape(pr.tierId || 'standard')}, ${sqlEscape(pr.status || 'active')}, ${sqlEscape(pr.contactPerson || '')}, ${sqlEscape(pr.phone || '')}, ${sqlEscape(pr.email || '')}, ${sqlEscape(pr.governorate || '')}, ${sqlEscape(pr.address || '')}, ${sqlEscape(pr.accountManagerName || '')}, ${sqlEscape(pr.branches || [])}, ${sqlEscape(pr.partnerStaff || [])}, ${sqlEscape(pr.linkedUserId || '')}, ${sqlEscape(pr.linkedUsername || '')}, ${sqlNum(pr.inspectionsCount, 0)}, ${sqlEscape(pr.createdAt || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  lines.push(`CREATE TABLE public.partner_vehicle_inspections (`);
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

  for (const ins of inspections) {
    lines.push(`INSERT INTO public.partner_vehicle_inspections (id, company_id, inspection_code, partner_id, partner_code, partner_name, branch_name, captain_name, captain_phone, plate_number, vehicle_make, vehicle_model, vehicle_year, vehicle_class, checks, verdict, photos, technician_notes, admin_review_status, admin_review_note, reviewed_by, created_at) VALUES (`);
    lines.push(
      `  ${sqlEscape(ins.id)}, ${sqlEscape(ins.company_id || 'default-company')}, ${sqlEscape(ins.inspectionCode || '')}, ${sqlEscape(ins.partnerId || '')}, ${sqlEscape(ins.partnerCode || '')}, ${sqlEscape(ins.partnerName || '')}, ${sqlEscape(ins.branchName || '')}, ${sqlEscape(ins.captainName || '')}, ${sqlEscape(ins.captainPhone || '')}, ${sqlEscape(ins.plateNumber || '')}, ${sqlEscape(ins.vehicleMake || '')}, ${sqlEscape(ins.vehicleModel || '')}, ${sqlEscape(ins.vehicleYear || '')}, ${sqlEscape(ins.vehicleClass || '')}, ${sqlEscape(ins.checks || {})}, ${sqlEscape(ins.verdict || 'fit')}, ${sqlEscape(ins.photos || [])}, ${sqlEscape(ins.technicianNotes || '')}, ${sqlEscape(ins.adminReviewStatus || 'pending_review')}, ${sqlEscape(ins.adminReviewNote || '')}, ${sqlEscape(ins.reviewedBy || '')}, ${sqlEscape(ins.createdAt || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 15. Approved Decisions Log
  const decisions = (db.tables.decisions_log || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 15. EXECUTIVE DECISIONS LOG (${decisions.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.decisions_log (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  question_num INTEGER,`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  question_text TEXT NOT NULL,`);
  lines.push(`  selected_option TEXT DEFAULT '',`);
  lines.push(`  custom_answer TEXT DEFAULT '',`);
  lines.push(`  resolution_status TEXT DEFAULT '',`);
  lines.push(`  assigned_to TEXT DEFAULT '',`);
  lines.push(`  decided_by TEXT DEFAULT '',`);
  lines.push(`  decided_at TEXT DEFAULT '',`);
  lines.push(`  review_note TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);

  for (const dl of decisions) {
    lines.push(`INSERT INTO public.decisions_log (id, question_num, category, question_text, selected_option, custom_answer, resolution_status, assigned_to, decided_by, decided_at, review_note) VALUES (`);
    lines.push(
      `  ${sqlEscape(dl.id)}, ${sqlNum(dl.question_num, 0)}, ${sqlEscape(dl.category || '')}, ${sqlEscape(dl.question_text || '')}, ${sqlEscape(dl.selected_option || '')}, ${sqlEscape(dl.custom_answer || '')}, ${sqlEscape(dl.resolution_status || '')}, ${sqlEscape(dl.assigned_to || '')}, ${sqlEscape(dl.decided_by || '')}, ${sqlEscape(dl.decided_at || '')}, ${sqlEscape(dl.review_note || '')}`
    );
    lines.push(`);`);
  }
  lines.push(``);

  // 16. Domains
  const domains = (db.tables.domains || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 16. DOMAINS & HOSTING (${domains.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.domains (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  kind TEXT,`);
  lines.push(`  provider TEXT,`);
  lines.push(`  start_date TEXT,`);
  lines.push(`  cycle TEXT,`);
  lines.push(`  amount NUMERIC(14,2),`);
  lines.push(`  due_date TEXT,`);
  lines.push(`  auto_renew BOOLEAN DEFAULT FALSE,`);
  lines.push(`  notes TEXT`);
  lines.push(`);`);
  lines.push(``);
  for (const d of domains) {
    lines.push(`INSERT INTO public.domains (id, name, kind, provider, start_date, cycle, amount, due_date, auto_renew, notes) VALUES (`);
    lines.push(`  ${sqlEscape(d.id)}, ${sqlEscape(d.name)}, ${sqlEscape(d.kind || '')}, ${sqlEscape(d.provider || '')}, ${sqlEscape(d.start_date || '')}, ${sqlEscape(d.cycle || '')}, ${sqlNum(d.amount, 0)}, ${sqlEscape(d.due_date || '')}, ${sqlEscape(Boolean(d.auto_renew))}, ${sqlEscape(d.notes || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 17. Wanted Domains
  const wantedDomains = (db.tables.wanted_domains || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 17. WANTED DOMAINS (${wantedDomains.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.wanted_domains (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  ext TEXT,`);
  lines.push(`  provider TEXT,`);
  lines.push(`  priority TEXT,`);
  lines.push(`  status TEXT,`);
  lines.push(`  project TEXT,`);
  lines.push(`  notes TEXT`);
  lines.push(`);`);
  lines.push(``);
  for (const wd of wantedDomains) {
    lines.push(`INSERT INTO public.wanted_domains (id, name, ext, provider, priority, status, project, notes) VALUES (`);
    lines.push(`  ${sqlEscape(wd.id)}, ${sqlEscape(wd.name)}, ${sqlEscape(wd.ext || '')}, ${sqlEscape(wd.provider || '')}, ${sqlEscape(wd.priority || '')}, ${sqlEscape(wd.status || '')}, ${sqlEscape(wd.project || '')}, ${sqlEscape(wd.notes || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 18. API Keys
  const apiKeys = (db.tables.api_keys || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 18. API KEYS & CREDENTIALS VAULT (${apiKeys.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.api_keys (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  provider TEXT,`);
  lines.push(`  service TEXT,`);
  lines.push(`  site TEXT,`);
  lines.push(`  env TEXT,`);
  lines.push(`  key_label TEXT,`);
  lines.push(`  secret_location TEXT,`);
  lines.push(`  billing TEXT`);
  lines.push(`);`);
  lines.push(``);
  for (const ak of apiKeys) {
    lines.push(`INSERT INTO public.api_keys (id, provider, service, site, env, key_label, secret_location, billing) VALUES (`);
    lines.push(`  ${sqlEscape(ak.id)}, ${sqlEscape(ak.provider || '')}, ${sqlEscape(ak.service || '')}, ${sqlEscape(ak.site || '')}, ${sqlEscape(ak.env || '')}, ${sqlEscape(ak.key_label || '')}, ${sqlEscape(ak.secret_location || '')}, ${sqlEscape(ak.billing || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 19. Sites
  const sites = (db.tables.sites || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 19. SITES & SYSTEM PANELS (${sites.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.sites (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  name TEXT NOT NULL,`);
  lines.push(`  url TEXT,`);
  lines.push(`  purpose TEXT,`);
  lines.push(`  providers TEXT,`);
  lines.push(`  pwd_type TEXT,`);
  lines.push(`  it_owner TEXT`);
  lines.push(`);`);
  lines.push(``);
  for (const st of sites) {
    lines.push(`INSERT INTO public.sites (id, name, url, purpose, providers, pwd_type, it_owner) VALUES (`);
    lines.push(`  ${sqlEscape(st.id)}, ${sqlEscape(st.name)}, ${sqlEscape(st.url || '')}, ${sqlEscape(st.purpose || '')}, ${sqlEscape(st.providers || '')}, ${sqlEscape(st.pwd_type || '')}, ${sqlEscape(st.it_owner || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 20. Payments
  const payments = (db.tables.payments || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 20. RECORDED PAYMENTS (${payments.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.payments (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  paid_on TEXT,`);
  lines.push(`  item TEXT NOT NULL,`);
  lines.push(`  amount NUMERIC(14,2),`);
  lines.push(`  method TEXT,`);
  lines.push(`  ref TEXT,`);
  lines.push(`  notes TEXT,`);
  lines.push(`  owner_approval_status TEXT DEFAULT 'pending_owner_approval',`);
  lines.push(`  owner_approved_by TEXT DEFAULT NULL,`);
  lines.push(`  owner_approved_at TEXT DEFAULT NULL,`);
  lines.push(`  owner_approval_note TEXT DEFAULT NULL`);
  lines.push(`);`);
  lines.push(``);
  for (const pay of payments) {
    lines.push(`INSERT INTO public.payments (id, paid_on, item, amount, method, ref, notes, owner_approval_status, owner_approved_by, owner_approved_at, owner_approval_note) VALUES (`);
    lines.push(`  ${sqlEscape(pay.id)}, ${sqlEscape(pay.paid_on || '')}, ${sqlEscape(pay.item)}, ${sqlNum(pay.amount, 0)}, ${sqlEscape(pay.method || '')}, ${sqlEscape(pay.ref || '')}, ${sqlEscape(pay.notes || '')}, ${sqlEscape(pay.ownerApprovalStatus ?? pay.owner_approval_status ?? 'pending_owner_approval')}, ${sqlEscape(pay.ownerApprovedBy ?? pay.owner_approved_by ?? null)}, ${sqlEscape(pay.ownerApprovedAt ?? pay.owner_approved_at ?? null)}, ${sqlEscape(pay.ownerApprovalNote ?? pay.owner_approval_note ?? null)}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 21. Deliverables
  const deliverables = (db.tables.deliverables || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 21. APP DELIVERABLES & STAGES (${deliverables.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.deliverables (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  app_id TEXT NOT NULL,`);
  lines.push(`  stage TEXT,`);
  lines.push(`  item TEXT NOT NULL,`);
  lines.push(`  owner TEXT,`);
  lines.push(`  status TEXT,`);
  lines.push(`  progress_pct INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  acceptance TEXT DEFAULT '',`);
  lines.push(`  received_on TEXT DEFAULT '',`);
  lines.push(`  end_date TEXT,`);
  lines.push(`  notes TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const dlv of deliverables) {
    lines.push(`INSERT INTO public.deliverables (id, app_id, stage, item, owner, status, progress_pct, acceptance, received_on, end_date, notes) VALUES (`);
    lines.push(`  ${sqlEscape(dlv.id)}, ${sqlEscape(dlv.app_id)}, ${sqlEscape(dlv.stage || '')}, ${sqlEscape(dlv.item)}, ${sqlEscape(dlv.owner || '')}, ${sqlEscape(dlv.status || '')}, ${sqlNum(dlv.progress_pct, 0)}, ${sqlEscape(dlv.acceptance || '')}, ${sqlEscape(dlv.received_on || '')}, ${sqlEscape(dlv.end_date || '')}, ${sqlEscape(dlv.notes || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 22. Documents Archive
  const documents = (db.tables.documents || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 22. DOCUMENTS ARCHIVE (${documents.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.documents (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  doc_code TEXT,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  category TEXT,`);
  lines.push(`  department TEXT,`);
  lines.push(`  linked_entity_type TEXT DEFAULT 'none',`);
  lines.push(`  linked_entity_ref TEXT DEFAULT '',`);
  lines.push(`  confidentiality TEXT,`);
  lines.push(`  version INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  file_name TEXT,`);
  lines.push(`  mime_type TEXT DEFAULT 'application/pdf',`);
  lines.push(`  file_size_label TEXT DEFAULT '',`);
  lines.push(`  content_preview TEXT,`);
  lines.push(`  uploaded_by TEXT,`);
  lines.push(`  uploaded_at TIMESTAMPTZ DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ DEFAULT NOW(),`);
  lines.push(`  archived BOOLEAN NOT NULL DEFAULT FALSE,`);
  lines.push(`  access_log JSONB NOT NULL DEFAULT '[]'::jsonb`);
  lines.push(`);`);
  lines.push(``);
  for (const doc of documents) {
    lines.push(`INSERT INTO public.documents (id, doc_code, title, category, department, linked_entity_type, linked_entity_ref, confidentiality, version, file_name, mime_type, file_size_label, content_preview, uploaded_by, uploaded_at, updated_at, archived, access_log) VALUES (`);
    lines.push(`  ${sqlEscape(doc.id)}, ${sqlEscape(doc.docCode || doc.doc_code || '')}, ${sqlEscape(doc.title)}, ${sqlEscape(doc.category || '')}, ${sqlEscape(doc.department || '')}, ${sqlEscape(doc.linkedEntityType || 'none')}, ${sqlEscape(doc.linkedEntityRef || '')}, ${sqlEscape(doc.confidentiality || '')}, ${sqlNum(doc.version, 1)}, ${sqlEscape(doc.fileName || doc.file_name || '')}, ${sqlEscape(doc.mimeType || 'application/pdf')}, ${sqlEscape(doc.fileSizeLabel || '')}, ${sqlEscape(doc.contentPreview || doc.content_preview || '')}, ${sqlEscape(doc.uploadedBy || doc.uploaded_by_name || '')}, ${sqlEscape(doc.uploadedAt || doc.created_at || new Date().toISOString())}, ${sqlEscape(doc.updatedAt || doc.uploadedAt || doc.created_at || new Date().toISOString())}, ${sqlEscape(Boolean(doc.archived))}, ${sqlEscape(doc.accessLog || [])}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 23. Operations Cases
  const opsCases = (db.tables.operations_cases || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 23. OPERATIONS & FLEET CASES (${opsCases.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.operations_cases (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  case_code TEXT,`);
  lines.push(`  domain TEXT,`);
  lines.push(`  category TEXT,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  description TEXT,`);
  lines.push(`  priority TEXT,`);
  lines.push(`  status TEXT,`);
  lines.push(`  assignee_name TEXT,`);
  lines.push(`  reporter_or_client TEXT,`);
  lines.push(`  sla_target_hours INTEGER DEFAULT 24,`);
  lines.push(`  created_at TIMESTAMPTZ DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);
  for (const oc of opsCases) {
    lines.push(`INSERT INTO public.operations_cases (id, case_code, domain, category, title, description, priority, status, assignee_name, reporter_or_client, sla_target_hours, created_at, updated_at) VALUES (`);
    lines.push(`  ${sqlEscape(oc.id)}, ${sqlEscape(oc.caseCode || oc.case_code || '')}, ${sqlEscape(oc.domain || '')}, ${sqlEscape(oc.category || '')}, ${sqlEscape(oc.title)}, ${sqlEscape(oc.description || '')}, ${sqlEscape(oc.priority || '')}, ${sqlEscape(oc.status || '')}, ${sqlEscape(oc.assigneeName || oc.assignee_name || '')}, ${sqlEscape(oc.reporterOrClient || oc.reporter_or_client || '')}, ${sqlNum(oc.slaTargetHours ?? oc.sla_target_hours, 24)}, ${sqlEscape(oc.createdAt || oc.created_at || new Date().toISOString())}, ${sqlEscape(oc.updatedAt || oc.createdAt || oc.created_at || new Date().toISOString())}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 24. Approval Requests
  const approvals = (db.tables.approval_requests || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 24. APPROVAL REQUESTS (${approvals.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.approval_requests (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  request_code TEXT,`);
  lines.push(`  business_unit TEXT,`);
  lines.push(`  request_type TEXT,`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  description TEXT,`);
  lines.push(`  amount_egp NUMERIC(14,2) DEFAULT 0,`);
  lines.push(`  requester_user_id TEXT DEFAULT '',`);
  lines.push(`  requester_name TEXT DEFAULT '',`);
  lines.push(`  requester_department TEXT DEFAULT '',`);
  lines.push(`  target_approver_role TEXT DEFAULT 'cfo',`);
  lines.push(`  status TEXT,`);
  lines.push(`  decision_note TEXT DEFAULT '',`);
  lines.push(`  decided_by TEXT DEFAULT '',`);
  lines.push(`  decided_at TEXT DEFAULT '',`);
  lines.push(`  created_at TIMESTAMPTZ DEFAULT NOW(),`);
  lines.push(`  updated_at TIMESTAMPTZ DEFAULT NOW()`);
  lines.push(`);`);
  lines.push(``);
  for (const ap of approvals) {
    lines.push(`INSERT INTO public.approval_requests (id, request_code, business_unit, request_type, title, description, amount_egp, requester_user_id, requester_name, requester_department, target_approver_role, status, decision_note, decided_by, decided_at, created_at, updated_at) VALUES (`);
    lines.push(`  ${sqlEscape(ap.id)}, ${sqlEscape(ap.requestCode || ap.request_code || '')}, ${sqlEscape(ap.businessUnit || '')}, ${sqlEscape(ap.requestType || '')}, ${sqlEscape(ap.title)}, ${sqlEscape(ap.description || ap.approval_notes || '')}, ${sqlNum(ap.amountEgp ?? ap.amount_egp, 0)}, ${sqlEscape(ap.requesterUserId || '')}, ${sqlEscape(ap.requesterName || ap.requested_by || '')}, ${sqlEscape(ap.requesterDepartment || ap.department || '')}, ${sqlEscape(ap.targetApproverRole || 'cfo')}, ${sqlEscape(ap.status || '')}, ${sqlEscape(ap.decisionNote ?? ap.approval_notes ?? '')}, ${sqlEscape(ap.decidedBy || '')}, ${sqlEscape(ap.decidedAt || '')}, ${sqlEscape(ap.createdAt || ap.created_at || new Date().toISOString())}, ${sqlEscape(ap.updatedAt || ap.createdAt || ap.created_at || new Date().toISOString())}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 25. Tourism Suppliers
  const tourism = (db.tables.tourism_suppliers || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 25. TOURISM & SERVICE SUPPLIERS (${tourism.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.tourism_suppliers (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  supplier_code TEXT NOT NULL,`);
  lines.push(`  supplier_type TEXT NOT NULL,`);
  lines.push(`  relationship_type TEXT NOT NULL,`);
  lines.push(`  sub_services JSONB NOT NULL DEFAULT '[]'::jsonb,`);
  lines.push(`  name_ar TEXT NOT NULL,`);
  lines.push(`  name_en TEXT DEFAULT '',`);
  lines.push(`  manager_name TEXT DEFAULT '',`);
  lines.push(`  manager_title TEXT DEFAULT '',`);
  lines.push(`  phone TEXT DEFAULT '',`);
  lines.push(`  email TEXT DEFAULT '',`);
  lines.push(`  governorate TEXT DEFAULT '',`);
  lines.push(`  address TEXT DEFAULT '',`);
  lines.push(`  license_number TEXT DEFAULT '',`);
  lines.push(`  license_expiry_date TEXT DEFAULT '',`);
  lines.push(`  status TEXT NOT NULL DEFAULT 'active',`);
  lines.push(`  bank_account_info TEXT DEFAULT '',`);
  lines.push(`  commission_or_terms TEXT DEFAULT '',`);
  lines.push(`  channels JSONB NOT NULL DEFAULT '{}'::jsonb,`);
  lines.push(`  notes TEXT DEFAULT '',`);
  lines.push(`  created_at TEXT DEFAULT '',`);
  lines.push(`  updated_at TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const tr of tourism) {
    lines.push(`INSERT INTO public.tourism_suppliers (id, supplier_code, supplier_type, relationship_type, sub_services, name_ar, name_en, manager_name, manager_title, phone, email, governorate, address, license_number, license_expiry_date, status, bank_account_info, commission_or_terms, channels, notes, created_at, updated_at) VALUES (`);
    lines.push(`  ${sqlEscape(tr.id)}, ${sqlEscape(tr.supplierCode || '')}, ${sqlEscape(tr.supplierType || 'tourism_agency')}, ${sqlEscape(tr.relationshipType || 'agency_b2b')}, ${sqlEscape(tr.subServices || [])}, ${sqlEscape(tr.nameAr || tr.name || '')}, ${sqlEscape(tr.nameEn || '')}, ${sqlEscape(tr.managerName || tr.contact_person || '')}, ${sqlEscape(tr.managerTitle || '')}, ${sqlEscape(tr.phone || '')}, ${sqlEscape(tr.email || '')}, ${sqlEscape(tr.governorate || tr.city || '')}, ${sqlEscape(tr.address || '')}, ${sqlEscape(tr.licenseNumber || '')}, ${sqlEscape(tr.licenseExpiryDate || '')}, ${sqlEscape(tr.status || 'active')}, ${sqlEscape(tr.bankAccountInfo || '')}, ${sqlEscape(tr.commissionOrTerms || '')}, ${sqlEscape(tr.channels || {})}, ${sqlEscape(tr.notes || '')}, ${sqlEscape(tr.createdAt || '')}, ${sqlEscape(tr.updatedAt || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 26. App Team Roster
  const teamRoster = (db.tables.team || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 26. APP TEAM ROSTER (${teamRoster.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.team (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  app_id TEXT NOT NULL,`);
  lines.push(`  party TEXT DEFAULT '',`);
  lines.push(`  level TEXT DEFAULT '',`);
  lines.push(`  person TEXT NOT NULL,`);
  lines.push(`  title TEXT DEFAULT '',`);
  lines.push(`  job_status TEXT DEFAULT '',`);
  lines.push(`  voip_ext TEXT DEFAULT '',`);
  lines.push(`  contact TEXT DEFAULT '',`);
  lines.push(`  assigned_device TEXT DEFAULT '',`);
  lines.push(`  duties TEXT DEFAULT '',`);
  lines.push(`  company_id TEXT DEFAULT 'default-company'`);
  lines.push(`);`);
  lines.push(``);
  for (const tm of teamRoster) {
    lines.push(`INSERT INTO public.team (id, app_id, party, level, person, title, job_status, voip_ext, contact, assigned_device, duties, company_id) VALUES (`);
    lines.push(`  ${sqlEscape(tm.id)}, ${sqlEscape(tm.app_id || '')}, ${sqlEscape(tm.party || '')}, ${sqlEscape(tm.level || '')}, ${sqlEscape(tm.person || '')}, ${sqlEscape(tm.title || tm.role || '')}, ${sqlEscape(tm.job_status || '')}, ${sqlEscape(tm.voip_ext || '')}, ${sqlEscape(tm.contact || '')}, ${sqlEscape(tm.assigned_device || '')}, ${sqlEscape(tm.duties || '')}, ${sqlEscape(tm.company_id || 'default-company')}`);
    lines.push(`);`);
  }
  lines.push(``);

  // 27. Infrastructure Handover Timeline
  const infraTimeline = (db.tables.infra_handover_timeline || []) as any[];
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`-- 27. INFRASTRUCTURE HANDOVER TIMELINE (${infraTimeline.length})`);
  lines.push(`-- ----------------------------------------------------------------------------`);
  lines.push(`CREATE TABLE public.infra_handover_timeline (`);
  lines.push(`  id TEXT PRIMARY KEY,`);
  lines.push(`  order_num INTEGER NOT NULL DEFAULT 1,`);
  lines.push(`  phase_tag TEXT DEFAULT '',`);
  lines.push(`  title TEXT NOT NULL,`);
  lines.push(`  details TEXT DEFAULT '',`);
  lines.push(`  category TEXT DEFAULT '',`);
  lines.push(`  owner TEXT DEFAULT '',`);
  lines.push(`  status TEXT DEFAULT 'لم يبدأ',`);
  lines.push(`  progress_pct INTEGER NOT NULL DEFAULT 0,`);
  lines.push(`  related_asset TEXT DEFAULT '',`);
  lines.push(`  company_id TEXT DEFAULT 'default-company',`);
  lines.push(`  updated_at TEXT DEFAULT ''`);
  lines.push(`);`);
  lines.push(``);
  for (const step of infraTimeline) {
    lines.push(`INSERT INTO public.infra_handover_timeline (id, order_num, phase_tag, title, details, category, owner, status, progress_pct, related_asset, company_id, updated_at) VALUES (`);
    lines.push(`  ${sqlEscape(step.id)}, ${sqlNum(step.orderNum, 1)}, ${sqlEscape(step.phaseTag || '')}, ${sqlEscape(step.title || '')}, ${sqlEscape(step.details || '')}, ${sqlEscape(step.category || '')}, ${sqlEscape(step.owner || '')}, ${sqlEscape(step.status || 'لم يبدأ')}, ${sqlNum(step.progressPct, 0)}, ${sqlEscape(step.relatedAsset || '')}, ${sqlEscape(step.company_id || 'default-company')}, ${sqlEscape(step.updated_at || '')}`);
    lines.push(`);`);
  }
  lines.push(``);

  lines.push(`-- Restore Supabase privileges on newly created tables & sequences (including direct anon/authenticated browser sync)`);
  lines.push(`GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, service_role;`);
  lines.push(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO anon, authenticated;`);
  lines.push(`GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role, anon, authenticated;`);
  lines.push(`GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;`);
  lines.push(`ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres, service_role;`);
  lines.push(`ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO anon, authenticated;`);
  lines.push(`ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, service_role, anon, authenticated;`);
  lines.push(``);
  lines.push(`COMMIT;`);
  lines.push(``);

  const fullSql = lines.join('\n');

  const targetPath1 = path.resolve(process.cwd(), 'database/clean_noub_crm_supabase.sql');
  const targetPath2 = path.resolve(process.cwd(), 'database/meshawir_4b_final_clean.sql');
  const targetPath3 = path.resolve(process.cwd(), 'public/exports/clean_noub_crm_answers.sql');
  const targetPath4 = path.resolve(process.cwd(), 'public/exports/meshawir_noub_crm_latest.sql');

  fs.mkdirSync(path.dirname(targetPath1), { recursive: true });
  fs.mkdirSync(path.dirname(targetPath3), { recursive: true });
  fs.writeFileSync(targetPath1, fullSql, 'utf8');
  fs.writeFileSync(targetPath2, fullSql, 'utf8');
  fs.writeFileSync(targetPath3, fullSql, 'utf8');
  fs.writeFileSync(targetPath4, fullSql, 'utf8');

  console.log('Generated clean Start-From-Zero SQL files:');
  console.log(`- ${targetPath1} (${(fullSql.length / 1024).toFixed(1)} KB)`);
  console.log(`- ${targetPath2} (${(fullSql.length / 1024).toFixed(1)} KB)`);
  console.log(`- ${targetPath3} (${(fullSql.length / 1024).toFixed(1)} KB)`);
  console.log(`- ${targetPath4} (${(fullSql.length / 1024).toFixed(1)} KB)`);
}

run();

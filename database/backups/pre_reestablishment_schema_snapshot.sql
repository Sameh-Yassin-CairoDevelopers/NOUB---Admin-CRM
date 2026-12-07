-- ============================================================================
-- NOUB-CRM PRE-REESTABLISHMENT COMPLETE SCHEMA SNAPSHOT
-- Created: 2026-12-04T18:04:21.718Z
-- ============================================================================

-- [SECTION 1: schema_only_dump.sql]
-- ============================================================================
-- NOUB CRM V2.0 - Canonical Schema-only SQL Dump (Verified & Self-Healing)
-- Database: PostgreSQL / Supabase
-- Description: Clean canonical schema matching dataService.ts & Settings sync.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Organizational Structure
CREATE TABLE IF NOT EXISTS public.departments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    manager_user_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_positions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title TEXT NOT NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Users & RBAC (Canonical password_key + view_permissions)
CREATE TABLE IF NOT EXISTS public.app_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_key TEXT NOT NULL DEFAULT '123456',
    display_label TEXT NOT NULL,
    admin_note TEXT DEFAULT '',
    job_title TEXT DEFAULT '',
    department TEXT DEFAULT '',
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    job_position_id TEXT REFERENCES public.job_positions(id) ON DELETE SET NULL,
    zoho_email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    voip_ext TEXT DEFAULT '',
    assigned_device TEXT DEFAULT '',
    role_preset TEXT NOT NULL DEFAULT 'custom',
    active BOOLEAN DEFAULT TRUE,
    allowed_views JSONB DEFAULT '[]'::jsonb,
    exportable_views JSONB DEFAULT '[]'::jsonb,
    can_add BOOLEAN DEFAULT TRUE,
    can_edit BOOLEAN DEFAULT TRUE,
    can_export BOOLEAN DEFAULT FALSE,
    can_view_costs BOOLEAN DEFAULT TRUE,
    can_view_admin_details BOOLEAN DEFAULT FALSE,
    view_permissions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.permissions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    module_name TEXT NOT NULL,
    action_name TEXT NOT NULL,
    description TEXT,
    UNIQUE (module_name, action_name)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
    role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id TEXT REFERENCES public.permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_permission_overrides (
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    permission_id TEXT REFERENCES public.permissions(id) ON DELETE CASCADE,
    granted BOOLEAN NOT NULL,
    PRIMARY KEY (user_id, permission_id)
);

-- 3. Core CRM Tables (10 UUID Tables + Hardware Assets)
CREATE TABLE IF NOT EXISTS public.telecom_lines (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    kind text,
    number text,
    service text,
    provider text,
    plan text,
    cycle text,
    amount numeric CHECK (amount >= 0),
    due_date date,
    notes text
);

CREATE TABLE IF NOT EXISTS public.domains (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    kind text,
    provider text,
    start_date date,
    cycle text,
    amount numeric CHECK (amount >= 0),
    due_date date,
    auto_renew boolean DEFAULT false,
    notes text
);

CREATE TABLE IF NOT EXISTS public.wanted_domains (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    ext text,
    provider text,
    price numeric CHECK (price >= 0),
    priority text,
    status text DEFAULT 'فكرة',
    project text,
    notes text
);

CREATE TABLE IF NOT EXISTS public.providers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    category text,
    site text,
    login_url text,
    username text,
    pwd_type text CHECK (pwd_type IN ('برايفت (الماستر)', 'بابليك', 'جوجل لوجن')),
    start_date date,
    funding text,
    amount numeric CHECK (amount >= 0),
    cycle text,
    due_date date,
    owner text,
    notes text
);

CREATE TABLE IF NOT EXISTS public.api_keys (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    provider text NOT NULL,
    service text,
    site text,
    env text,
    key_label text,
    secret_location text,
    created_on date,
    expires_on date,
    billing text,
    alert_limit numeric,
    notes text
);

CREATE TABLE IF NOT EXISTS public.sites (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    url text,
    purpose text,
    providers text,
    pwd_type text CHECK (pwd_type IN ('برايفت (الماستر)', 'بابليك', 'جوجل لوجن')),
    it_owner text,
    handover_date date,
    notes text
);

CREATE TABLE IF NOT EXISTS public.payments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    paid_on date NOT NULL,
    item text NOT NULL,
    amount numeric NOT NULL CHECK (amount >= 0),
    method text,
    ref text,
    notes text
);

CREATE TABLE IF NOT EXISTS public.apps (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    name text NOT NULL,
    description text,
    platforms text,
    start_date date,
    launch_date date,
    status text DEFAULT 'لم يبدأ'
);

CREATE TABLE IF NOT EXISTS public.deliverables (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
    stage text,
    item text NOT NULL,
    owner text,
    start_date date,
    end_date date,
    received_on date,
    status text DEFAULT 'لم يبدأ',
    acceptance text DEFAULT 'لم يُختبر',
    notes text
);

CREATE TABLE IF NOT EXISTS public.team (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    app_id uuid NOT NULL REFERENCES public.apps(id) ON DELETE CASCADE,
    level text,
    title text NOT NULL,
    person text,
    party text,
    job_status text DEFAULT 'شاغر',
    reports_to text,
    contact text,
    zoho_email text,
    assigned_device text,
    duties text
);

CREATE TABLE IF NOT EXISTS public.hardware_assets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    created_at timestamptz DEFAULT now(),
    asset_code text NOT NULL,
    name text NOT NULL,
    category text,
    serial_number text,
    specs text,
    ip_address text,
    mac_address text,
    location_room text,
    assigned_to text,
    assigned_email text,
    custody_date date,
    warranty_until date,
    purchase_cost numeric CHECK (purchase_cost >= 0),
    invoice_ref text,
    status text DEFAULT 'يعمل بالموقع',
    notes text
);

-- 4. Canonical Finance, Suppliers, Ledger & Schedule Tables
CREATE TABLE IF NOT EXISTS public.suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tax_id TEXT,
    category TEXT NOT NULL,
    contact_name TEXT,
    phone TEXT,
    email TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoices (
    id TEXT PRIMARY KEY,
    supplier_id TEXT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    invoice_no TEXT NOT NULL DEFAULT '',
    eta_uuid TEXT,
    issue_date DATE,
    subtotal NUMERIC(12,2) DEFAULT 0,
    vat NUMERIC(12,2) DEFAULT 0,
    total NUMERIC(12,2) DEFAULT 0,
    is_tax_invoice BOOLEAN DEFAULT FALSE,
    delivery_status TEXT NOT NULL DEFAULT 'قيد المراجعة',
    title TEXT NOT NULL DEFAULT '',
    notes TEXT,
    last_verified_at DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_schedule (
    id TEXT PRIMARY KEY,
    vendor TEXT NOT NULL,
    reference TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    installment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    cycle TEXT NOT NULL DEFAULT 'شهري',
    due_date DATE,
    status TEXT NOT NULL DEFAULT 'مجدول',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entry_no TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    entry_type TEXT NOT NULL,
    account_name TEXT NOT NULL,
    app_scope TEXT NOT NULL,
    description TEXT DEFAULT '',
    debit_egp NUMERIC(14,2) DEFAULT 0,
    credit_egp NUMERIC(14,2) DEFAULT 0,
    invoice_ref TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'مراجعة',
    recorded_by TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.sla_agreements (
    id TEXT PRIMARY KEY,
    provider_name TEXT NOT NULL,
    service_name TEXT NOT NULL,
    uptime_target_pct NUMERIC(5,2),
    response_target_minutes INT,
    penalty_clause TEXT,
    contract_ref TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. DMS, Legal, Operations & Tasks
CREATE TABLE IF NOT EXISTS public.documents (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    doc_code TEXT,
    title TEXT NOT NULL,
    category TEXT,
    department TEXT,
    linked_entity_type TEXT,
    linked_entity_ref TEXT,
    confidentiality TEXT DEFAULT 'مقيد بالقسم',
    version INT DEFAULT 1,
    file_name TEXT NOT NULL DEFAULT '',
    file_path TEXT DEFAULT '',
    file_size INT,
    file_size_label TEXT DEFAULT '—',
    mime_type TEXT DEFAULT 'text/plain',
    content_preview TEXT DEFAULT '',
    data_url TEXT,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    uploaded_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    uploaded_by_name TEXT,
    entity_type TEXT,
    entity_id TEXT,
    is_archived BOOLEAN DEFAULT FALSE,
    archived BOOLEAN DEFAULT FALSE,
    current_version INT DEFAULT 1,
    access_log JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.legal_records (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    ref_code TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    counterparty TEXT DEFAULT '',
    department_scope TEXT DEFAULT '',
    issue_date TEXT,
    expiry_date TEXT,
    status TEXT NOT NULL DEFAULT 'قيد المراجعة',
    counsel_name TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    body_text TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.operations_cases (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    case_code TEXT NOT NULL,
    domain TEXT NOT NULL,
    category TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'متوسطة',
    status TEXT NOT NULL DEFAULT 'جديد',
    assignee_name TEXT DEFAULT '',
    reporter_or_client TEXT DEFAULT '',
    sla_target_hours INT DEFAULT 24,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.task_assignments (
    id TEXT PRIMARY KEY,
    source_registry_id INT,
    task_title TEXT NOT NULL,
    category TEXT NOT NULL,
    assignee_user_id TEXT NOT NULL,
    assignee_name TEXT NOT NULL,
    assigned_by TEXT DEFAULT 'سامح ياسين',
    priority TEXT NOT NULL DEFAULT 'عالية',
    status TEXT NOT NULL DEFAULT 'لم يبدأ',
    notification_note TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.approval_requests (
    id TEXT PRIMARY KEY,
    request_code TEXT NOT NULL,
    business_unit TEXT NOT NULL,
    request_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    amount_egp NUMERIC(12,2) DEFAULT 0,
    requester_user_id TEXT NOT NULL,
    requester_name TEXT NOT NULL,
    requester_department TEXT DEFAULT '',
    target_approver_role TEXT NOT NULL DEFAULT 'cfo',
    status TEXT NOT NULL DEFAULT 'في انتظار الموافقة',
    decision_note TEXT DEFAULT '',
    decided_by TEXT DEFAULT '',
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dashboard_questions (
    id TEXT PRIMARY KEY,
    question_number INT NOT NULL,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    options JSONB DEFAULT '[]'::jsonb,
    suggested_option TEXT DEFAULT '',
    selected_option TEXT DEFAULT '',
    custom_answer TEXT DEFAULT '',
    answered BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketing_topics (
    id TEXT PRIMARY KEY,
    topic_number INT NOT NULL,
    title TEXT NOT NULL,
    target_app TEXT NOT NULL,
    rollout_month TEXT NOT NULL,
    owner TEXT,
    status TEXT NOT NULL DEFAULT 'معلق',
    notes TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.decisions_log (
    id TEXT PRIMARY KEY,
    legacy_question_id TEXT,
    question_num INT NOT NULL,
    category TEXT NOT NULL,
    question_text TEXT NOT NULL,
    options JSONB DEFAULT '[]'::jsonb,
    suggested_option TEXT DEFAULT '',
    selected_option TEXT DEFAULT '',
    selected_options JSONB DEFAULT '[]'::jsonb,
    custom_answer TEXT DEFAULT '',
    resolution_status TEXT DEFAULT 'answered',
    assigned_to TEXT DEFAULT '',
    decided_by TEXT NOT NULL,
    decided_at TIMESTAMPTZ NOT NULL,
    needs_review BOOLEAN DEFAULT FALSE,
    review_note TEXT DEFAULT '',
    source_version TEXT DEFAULT 'v2026-11-29-json',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.backup_jobs (
    id TEXT PRIMARY KEY,
    job_name TEXT NOT NULL,
    target_system TEXT NOT NULL,
    schedule_cron TEXT NOT NULL,
    retention_days INT NOT NULL DEFAULT 30,
    last_run_at TIMESTAMPTZ,
    last_status TEXT NOT NULL DEFAULT 'never_run',
    storage_location TEXT NOT NULL,
    notes TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.master_registry (
    id INT PRIMARY KEY,
    category TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    owners TEXT NOT NULL,
    status TEXT NOT NULL,
    verified BOOLEAN DEFAULT FALSE,
    verified_by TEXT DEFAULT '',
    verified_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.archived_questions (
    id TEXT PRIMARY KEY,
    original_id TEXT NOT NULL,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    archive_reason TEXT NOT NULL,
    archived_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Partners & Tourism Suppliers
CREATE TABLE IF NOT EXISTS public.partners_4b (
    id TEXT PRIMARY KEY,
    partner_code TEXT NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    name_en TEXT DEFAULT '',
    category_id TEXT NOT NULL DEFAULT 'automotive',
    tier_id TEXT NOT NULL DEFAULT 'standard',
    status TEXT NOT NULL DEFAULT 'active',
    acquired_by_name TEXT DEFAULT '',
    contracted_by_name TEXT DEFAULT '',
    account_manager_name TEXT DEFAULT '',
    contract_start_date TEXT DEFAULT '',
    contract_end_date TEXT DEFAULT '',
    contract_summary TEXT DEFAULT '',
    contacts_meta JSONB DEFAULT '{}'::jsonb,
    contact_person TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    governorate TEXT DEFAULT 'القاهرة',
    address TEXT DEFAULT '',
    has_multiple_branches BOOLEAN DEFAULT FALSE,
    branches JSONB DEFAULT '[]'::jsonb,
    partner_staff JSONB DEFAULT '[]'::jsonb,
    working_hours TEXT DEFAULT '',
    services_offered JSONB DEFAULT '[]'::jsonb,
    commercial_register TEXT DEFAULT '',
    tax_card TEXT DEFAULT '',
    inspections_count INT DEFAULT 0,
    linked_user_id TEXT,
    linked_username TEXT,
    created_at TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.partner_vehicle_inspections (
    id TEXT PRIMARY KEY,
    inspection_code TEXT NOT NULL UNIQUE,
    partner_id TEXT NOT NULL,
    partner_code TEXT NOT NULL,
    partner_name TEXT NOT NULL,
    branch_id TEXT,
    branch_name TEXT,
    submitted_by_user_id TEXT NOT NULL,
    submitted_by_name TEXT NOT NULL,
    captain_name TEXT NOT NULL,
    captain_phone TEXT NOT NULL,
    captain_national_id TEXT,
    plate_number TEXT NOT NULL,
    vehicle_make TEXT NOT NULL,
    vehicle_model TEXT NOT NULL,
    vehicle_year TEXT NOT NULL,
    vehicle_color TEXT DEFAULT '',
    vehicle_class TEXT DEFAULT '',
    odometer_km TEXT DEFAULT '',
    checklist JSONB DEFAULT '{}'::jsonb,
    verdict TEXT NOT NULL DEFAULT 'fit',
    verdict_notes TEXT DEFAULT '',
    photos JSONB DEFAULT '[]'::jsonb,
    admin_status TEXT NOT NULL DEFAULT 'pending_review',
    admin_review_note TEXT,
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tourism_suppliers (
    id TEXT PRIMARY KEY,
    supplier_code TEXT NOT NULL UNIQUE,
    supplier_type TEXT NOT NULL DEFAULT 'hotel',
    relationship_type TEXT NOT NULL DEFAULT 'direct_hotel',
    name_ar TEXT NOT NULL,
    name_en TEXT DEFAULT '',
    manager_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    governorate TEXT DEFAULT 'القاهرة',
    address TEXT DEFAULT '',
    license_number TEXT DEFAULT '',
    license_expiry_date TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    bank_account_info TEXT DEFAULT '',
    commission_terms TEXT DEFAULT '',
    service_tags JSONB DEFAULT '[]'::jsonb,
    channels JSONB DEFAULT '{}'::jsonb,
    notes TEXT DEFAULT '',
    created_at TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Audit Logs & Protected Secrets
CREATE TABLE IF NOT EXISTS public.audit_log (
    id TEXT PRIMARY KEY,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT NOT NULL,
    old_values JSONB,
    new_values JSONB,
    changed_by TEXT NOT NULL,
    changed_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    actor_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    actor_name TEXT,
    action_type TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id TEXT,
    details TEXT,
    previous_state JSONB,
    new_state JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.integrations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    provider_name TEXT NOT NULL UNIQUE,
    service_category TEXT NOT NULL,
    environment TEXT DEFAULT 'production',
    status TEXT DEFAULT 'active',
    config_metadata JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.api_secrets (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    integration_id TEXT REFERENCES public.integrations(id) ON DELETE CASCADE,
    secret_key_name TEXT NOT NULL UNIQUE,
    encrypted_value TEXT NOT NULL,
    rotated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Client-Compatible Access Control (Custom app_users Login)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$ DECLARE t TEXT; BEGIN
  FOREACH t IN ARRAY ARRAY[
    'departments','job_positions','app_users','roles','user_roles','permissions',
    'role_permissions','user_permission_overrides','telecom_lines','domains',
    'wanted_domains','providers','api_keys','sites','payments','apps','deliverables',
    'team','hardware_assets','suppliers','invoices','payment_schedule','ledger_entries',
    'sla_agreements','documents','legal_records','operations_cases','task_assignments',
    'approval_requests','dashboard_questions','marketing_topics','decisions_log',
    'backup_jobs','master_registry','archived_questions','partners_4b',
    'partner_vehicle_inspections','tourism_suppliers','audit_log','integrations'
  ] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name=t) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO anon, authenticated;
DROP POLICY IF EXISTS "Allow audit logs append" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow audit logs read" ON public.audit_logs;
CREATE POLICY "Allow audit logs append" ON public.audit_logs FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Allow audit logs read" ON public.audit_logs FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.api_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.api_secrets FROM anon, authenticated;


-- [SECTION 2: phase1_migration_final.sql]
-- ============================================================================
-- NOUB CRM V1.2 - Non-Destructive Schema-Only Migration Script
-- Purpose: Creates ONLY missing tables, columns, indexes, and security policies.
-- Safety: ZERO INSERT / UPDATE / DELETE / DROP TABLE / TRUNCATE statements.
--         Safe to execute on top of your existing production database.
-- ============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. Organizational Structure (Departments & Job Positions)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.departments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    parent_department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    manager_user_id TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.job_positions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title TEXT NOT NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.app_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_key TEXT NOT NULL DEFAULT '123456',
    display_label TEXT NOT NULL,
    admin_note TEXT DEFAULT '',
    job_title TEXT DEFAULT '',
    department TEXT DEFAULT '',
    zoho_email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    voip_ext TEXT DEFAULT '',
    assigned_device TEXT DEFAULT '',
    role_preset TEXT NOT NULL DEFAULT 'custom',
    active BOOLEAN DEFAULT TRUE,
    allowed_views JSONB DEFAULT '[]'::jsonb,
    exportable_views JSONB DEFAULT '[]'::jsonb,
    can_add BOOLEAN DEFAULT TRUE,
    can_edit BOOLEAN DEFAULT TRUE,
    can_export BOOLEAN DEFAULT FALSE,
    can_view_costs BOOLEAN DEFAULT TRUE,
    can_view_admin_details BOOLEAN DEFAULT FALSE,
    view_permissions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.app_users
    ADD COLUMN IF NOT EXISTS password_key TEXT DEFAULT '123456',
    ADD COLUMN IF NOT EXISTS can_add BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS can_edit BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS can_export BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS can_view_costs BOOLEAN DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS can_view_admin_details BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS view_permissions JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS job_title TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS department TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS zoho_email TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS phone TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS voip_ext TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS assigned_device TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS exportable_views JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS job_position_id TEXT REFERENCES public.job_positions(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS legacy_user_id TEXT,
    ADD COLUMN IF NOT EXISTS deactivated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='app_users' AND column_name='password_hash') THEN
    EXECUTE 'ALTER TABLE public.app_users ALTER COLUMN password_hash DROP NOT NULL';
  END IF;
END $$;

-- ============================================================================
-- 2. Advanced RBAC & Granular Permissions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.roles (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.permissions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    module_name TEXT NOT NULL,
    action_name TEXT NOT NULL,
    description TEXT,
    UNIQUE (module_name, action_name)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
    role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
    permission_id TEXT REFERENCES public.permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_permission_overrides (
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    permission_id TEXT REFERENCES public.permissions(id) ON DELETE CASCADE,
    granted BOOLEAN NOT NULL,
    PRIMARY KEY (user_id, permission_id)
);

-- ============================================================================
-- 3. Workflow Engine, Requests & Approvals
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.workflow_definitions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    target_entity TEXT NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workflow_steps (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    workflow_id TEXT REFERENCES public.workflow_definitions(id) ON DELETE CASCADE,
    step_order INT NOT NULL,
    step_name TEXT NOT NULL,
    required_role_id TEXT REFERENCES public.roles(id) ON DELETE SET NULL,
    allows_rejection BOOLEAN DEFAULT TRUE,
    UNIQUE (workflow_id, step_order)
);

CREATE TABLE IF NOT EXISTS public.requests (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    legacy_request_id TEXT,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    details TEXT,
    amount NUMERIC(14,2) DEFAULT 0,
    status TEXT DEFAULT 'قيد المراجعة',
    workflow_id TEXT REFERENCES public.workflow_definitions(id) ON DELETE SET NULL,
    current_step_order INT DEFAULT 1,
    requester_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.approvals (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    request_id TEXT REFERENCES public.requests(id) ON DELETE CASCADE,
    approver_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    step_order INT NOT NULL,
    status TEXT NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.workflow_history (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    workflow_snapshot JSONB DEFAULT '{}'::jsonb,
    previous_state TEXT,
    new_state TEXT,
    changed_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 4. Central Tasks & Participants
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tasks (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    legacy_task_id TEXT,
    title TEXT NOT NULL,
    description TEXT,
    primary_assignee_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    created_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'لم يبدأ',
    priority TEXT DEFAULT 'متوسطة',
    due_date TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.task_participants (
    task_id TEXT REFERENCES public.tasks(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    participation_type TEXT DEFAULT 'participant',
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (task_id, user_id)
);

-- ============================================================================
-- 5. Document Management System (DMS) with Versioning & Permissions
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.document_categories (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    description TEXT
);

CREATE TABLE IF NOT EXISTS public.documents (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    doc_code TEXT,
    title TEXT NOT NULL,
    category TEXT,
    department TEXT,
    linked_entity_type TEXT,
    linked_entity_ref TEXT,
    confidentiality TEXT DEFAULT 'مقيد بالقسم',
    version INT DEFAULT 1,
    file_name TEXT NOT NULL DEFAULT '',
    file_path TEXT DEFAULT '',
    file_size INT,
    file_size_label TEXT DEFAULT '—',
    mime_type TEXT DEFAULT 'text/plain',
    content_preview TEXT DEFAULT '',
    data_url TEXT,
    category_id TEXT REFERENCES public.document_categories(id) ON DELETE SET NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    uploaded_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    uploaded_by_name TEXT,
    entity_type TEXT,
    entity_id TEXT,
    is_archived BOOLEAN DEFAULT FALSE,
    archived BOOLEAN DEFAULT FALSE,
    current_version INT DEFAULT 1,
    access_log JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.documents
    ADD COLUMN IF NOT EXISTS file_name TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS file_path TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS mime_type TEXT DEFAULT 'text/plain',
    ADD COLUMN IF NOT EXISTS doc_code TEXT,
    ADD COLUMN IF NOT EXISTS category TEXT,
    ADD COLUMN IF NOT EXISTS department TEXT,
    ADD COLUMN IF NOT EXISTS linked_entity_type TEXT,
    ADD COLUMN IF NOT EXISTS linked_entity_ref TEXT,
    ADD COLUMN IF NOT EXISTS confidentiality TEXT DEFAULT 'مقيد بالقسم',
    ADD COLUMN IF NOT EXISTS version INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS current_version INT DEFAULT 1,
    ADD COLUMN IF NOT EXISTS file_size_label TEXT DEFAULT '—',
    ADD COLUMN IF NOT EXISTS content_preview TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS data_url TEXT,
    ADD COLUMN IF NOT EXISTS uploaded_by_name TEXT,
    ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS archived BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS access_log JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.documents
    ALTER COLUMN file_path DROP NOT NULL;

CREATE TABLE IF NOT EXISTS public.document_versions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    document_id TEXT REFERENCES public.documents(id) ON DELETE CASCADE,
    version_number INT NOT NULL,
    file_path TEXT NOT NULL DEFAULT '',
    file_size INT,
    uploaded_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    change_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE (document_id, version_number)
);

CREATE TABLE IF NOT EXISTS public.document_permissions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    document_id TEXT REFERENCES public.documents(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    department_id TEXT REFERENCES public.departments(id) ON DELETE CASCADE,
    access_level TEXT NOT NULL DEFAULT 'view',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 6. Department Workspaces (Legal, Operations & CS, General Ledger)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.legal_records (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    ref_code TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    counterparty TEXT DEFAULT '',
    department_scope TEXT DEFAULT '',
    issue_date TEXT,
    expiry_date TEXT,
    status TEXT NOT NULL DEFAULT 'قيد المراجعة',
    counsel_name TEXT DEFAULT '',
    summary TEXT DEFAULT '',
    body_text TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.operations_cases (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    case_code TEXT NOT NULL,
    domain TEXT NOT NULL,
    category TEXT DEFAULT '',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'متوسطة',
    status TEXT NOT NULL DEFAULT 'جديد',
    assignee_name TEXT DEFAULT '',
    reporter_or_client TEXT DEFAULT '',
    sla_target_hours INT DEFAULT 24,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    tax_id TEXT,
    category TEXT NOT NULL DEFAULT 'مورد',
    contact_name TEXT,
    phone TEXT,
    email TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.suppliers
    ADD COLUMN IF NOT EXISTS tax_id TEXT,
    ADD COLUMN IF NOT EXISTS contact_name TEXT,
    ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE TABLE IF NOT EXISTS public.invoices (
    id TEXT PRIMARY KEY,
    supplier_id TEXT REFERENCES public.suppliers(id) ON DELETE SET NULL,
    invoice_no TEXT NOT NULL DEFAULT '',
    eta_uuid TEXT,
    issue_date DATE,
    subtotal NUMERIC(12,2) DEFAULT 0,
    vat NUMERIC(12,2) DEFAULT 0,
    total NUMERIC(12,2) DEFAULT 0,
    is_tax_invoice BOOLEAN DEFAULT FALSE,
    delivery_status TEXT NOT NULL DEFAULT 'قيد المراجعة',
    title TEXT NOT NULL DEFAULT '',
    notes TEXT,
    last_verified_at DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.invoices
    ADD COLUMN IF NOT EXISTS supplier_id TEXT,
    ADD COLUMN IF NOT EXISTS invoice_no TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS eta_uuid TEXT,
    ADD COLUMN IF NOT EXISTS issue_date DATE,
    ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS vat NUMERIC(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS total NUMERIC(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS is_tax_invoice BOOLEAN DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS delivery_status TEXT NOT NULL DEFAULT 'قيد المراجعة',
    ADD COLUMN IF NOT EXISTS title TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS notes TEXT,
    ADD COLUMN IF NOT EXISTS last_verified_at DATE;

DO $$
DECLARE col TEXT;
BEGIN
  FOREACH col IN ARRAY ARRAY['invoice_number','vendor_name','amount'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='invoices' AND column_name=col) THEN
      EXECUTE format('ALTER TABLE public.invoices ALTER COLUMN %I DROP NOT NULL', col);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.payment_schedule (
    id TEXT PRIMARY KEY,
    vendor TEXT NOT NULL,
    reference TEXT NOT NULL DEFAULT '',
    title TEXT NOT NULL,
    installment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
    cycle TEXT NOT NULL DEFAULT 'شهري',
    due_date DATE,
    status TEXT NOT NULL DEFAULT 'مجدول',
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.payment_schedule
    ADD COLUMN IF NOT EXISTS vendor TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS reference TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS title TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS installment_amount NUMERIC(12,2) DEFAULT 0,
    ADD COLUMN IF NOT EXISTS cycle TEXT DEFAULT 'شهري',
    ADD COLUMN IF NOT EXISTS due_date DATE,
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'مجدول',
    ADD COLUMN IF NOT EXISTS notes TEXT;

DO $$
DECLARE col TEXT;
BEGIN
  FOREACH col IN ARRAY ARRAY['category','item'] LOOP
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='payment_schedule' AND column_name=col) THEN
      EXECUTE format('ALTER TABLE public.payment_schedule ALTER COLUMN %I DROP NOT NULL', col);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.sla_agreements (
    id TEXT PRIMARY KEY,
    provider_name TEXT NOT NULL,
    service_name TEXT NOT NULL,
    uptime_target_pct NUMERIC(5,2),
    response_target_minutes INT,
    penalty_clause TEXT,
    contract_ref TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.backup_jobs (
    id TEXT PRIMARY KEY,
    job_name TEXT NOT NULL,
    target_system TEXT NOT NULL DEFAULT 'System',
    schedule_cron TEXT NOT NULL DEFAULT '0 2 * * *',
    retention_days INT NOT NULL DEFAULT 30,
    last_run_at TIMESTAMPTZ,
    last_status TEXT NOT NULL DEFAULT 'never_run',
    storage_location TEXT NOT NULL DEFAULT 'Supabase',
    notes TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.backup_jobs
    ADD COLUMN IF NOT EXISTS target_system TEXT DEFAULT 'System',
    ADD COLUMN IF NOT EXISTS schedule_cron TEXT DEFAULT '0 2 * * *',
    ADD COLUMN IF NOT EXISTS retention_days INT DEFAULT 30,
    ADD COLUMN IF NOT EXISTS last_run_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS last_status TEXT DEFAULT 'never_run',
    ADD COLUMN IF NOT EXISTS storage_location TEXT DEFAULT 'Supabase',
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS public.decisions_log (
    id TEXT PRIMARY KEY,
    legacy_question_id TEXT,
    question_num INT NOT NULL,
    category TEXT NOT NULL,
    question_text TEXT NOT NULL,
    options JSONB DEFAULT '[]'::jsonb,
    suggested_option TEXT DEFAULT '',
    selected_option TEXT DEFAULT '',
    selected_options JSONB DEFAULT '[]'::jsonb,
    custom_answer TEXT DEFAULT '',
    resolution_status TEXT DEFAULT 'answered',
    assigned_to TEXT DEFAULT '',
    decided_by TEXT NOT NULL,
    decided_at TIMESTAMPTZ NOT NULL,
    needs_review BOOLEAN DEFAULT FALSE,
    review_note TEXT DEFAULT '',
    source_version TEXT DEFAULT 'v2026-11-29-json',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.master_registry (
    id INT PRIMARY KEY,
    category TEXT NOT NULL,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    owners TEXT NOT NULL,
    status TEXT NOT NULL,
    verified BOOLEAN DEFAULT FALSE,
    verified_by TEXT DEFAULT '',
    verified_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.archived_questions (
    id TEXT PRIMARY KEY,
    original_id TEXT NOT NULL,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    archive_reason TEXT NOT NULL,
    archived_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.task_assignments (
    id TEXT PRIMARY KEY,
    source_registry_id INT,
    task_title TEXT NOT NULL,
    category TEXT NOT NULL,
    assignee_user_id TEXT NOT NULL,
    assignee_name TEXT NOT NULL,
    assigned_by TEXT DEFAULT 'سامح ياسين',
    priority TEXT NOT NULL DEFAULT 'عالية',
    status TEXT NOT NULL DEFAULT 'لم يبدأ',
    notification_note TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.approval_requests (
    id TEXT PRIMARY KEY,
    request_code TEXT NOT NULL,
    business_unit TEXT NOT NULL,
    request_type TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    amount_egp NUMERIC(12,2) DEFAULT 0,
    requester_user_id TEXT NOT NULL,
    requester_name TEXT NOT NULL,
    requester_department TEXT DEFAULT '',
    target_approver_role TEXT NOT NULL DEFAULT 'cfo',
    status TEXT NOT NULL DEFAULT 'في انتظار الموافقة',
    decision_note TEXT DEFAULT '',
    decided_by TEXT DEFAULT '',
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.dashboard_questions (
    id TEXT PRIMARY KEY,
    question_number INT NOT NULL,
    category TEXT NOT NULL,
    question TEXT NOT NULL,
    options JSONB DEFAULT '[]'::jsonb,
    suggested_option TEXT DEFAULT '',
    selected_option TEXT DEFAULT '',
    custom_answer TEXT DEFAULT '',
    answered BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.marketing_topics (
    id TEXT PRIMARY KEY,
    topic_number INT NOT NULL,
    title TEXT NOT NULL,
    target_app TEXT NOT NULL,
    rollout_month TEXT NOT NULL,
    owner TEXT,
    status TEXT NOT NULL DEFAULT 'معلق',
    notes TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entry_no TEXT NOT NULL,
    entry_date TEXT NOT NULL,
    entry_type TEXT NOT NULL,
    account_name TEXT NOT NULL,
    app_scope TEXT NOT NULL,
    description TEXT DEFAULT '',
    debit_egp NUMERIC(14,2) DEFAULT 0,
    credit_egp NUMERIC(14,2) DEFAULT 0,
    invoice_ref TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'مراجعة',
    recorded_by TEXT DEFAULT '',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.partners_4b (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    partner_code TEXT NOT NULL UNIQUE,
    name_ar TEXT NOT NULL,
    name_en TEXT DEFAULT '',
    category_id TEXT NOT NULL DEFAULT 'automotive',
    tier_id TEXT NOT NULL DEFAULT 'standard',
    status TEXT NOT NULL DEFAULT 'active',
    acquired_by_name TEXT DEFAULT '',
    contracted_by_name TEXT DEFAULT '',
    account_manager_name TEXT DEFAULT '',
    contract_start_date TEXT DEFAULT '',
    contract_end_date TEXT DEFAULT '',
    contract_summary TEXT DEFAULT '',
    contacts_meta JSONB DEFAULT '{}'::jsonb,
    contact_person TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    governorate TEXT DEFAULT 'القاهرة',
    address TEXT DEFAULT '',
    has_multiple_branches BOOLEAN DEFAULT FALSE,
    branches JSONB DEFAULT '[]'::jsonb,
    partner_staff JSONB DEFAULT '[]'::jsonb,
    working_hours TEXT DEFAULT '',
    services_offered JSONB DEFAULT '[]'::jsonb,
    commercial_register TEXT DEFAULT '',
    tax_card TEXT DEFAULT '',
    inspections_count INT DEFAULT 0,
    linked_user_id TEXT,
    linked_username TEXT,
    created_at TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS acquired_by_name TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS contracted_by_name TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS account_manager_name TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS contract_start_date TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS contract_end_date TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS contract_summary TEXT DEFAULT '';
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS contacts_meta JSONB DEFAULT '{}'::jsonb;
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS has_multiple_branches BOOLEAN DEFAULT FALSE;
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS branches JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.partners_4b ADD COLUMN IF NOT EXISTS partner_staff JSONB DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS public.partner_vehicle_inspections (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    inspection_code TEXT NOT NULL UNIQUE,
    partner_id TEXT NOT NULL,
    partner_code TEXT NOT NULL,
    partner_name TEXT NOT NULL,
    branch_id TEXT,
    branch_name TEXT,
    submitted_by_user_id TEXT NOT NULL,
    submitted_by_name TEXT NOT NULL,
    captain_name TEXT NOT NULL,
    captain_phone TEXT NOT NULL,
    captain_national_id TEXT,
    plate_number TEXT NOT NULL,
    vehicle_make TEXT NOT NULL,
    vehicle_model TEXT NOT NULL,
    vehicle_year TEXT NOT NULL,
    vehicle_color TEXT DEFAULT '',
    vehicle_class TEXT DEFAULT '',
    odometer_km TEXT DEFAULT '',
    checklist JSONB DEFAULT '{}'::jsonb,
    verdict TEXT NOT NULL DEFAULT 'fit',
    verdict_notes TEXT DEFAULT '',
    photos JSONB DEFAULT '[]'::jsonb,
    admin_status TEXT NOT NULL DEFAULT 'pending_review',
    admin_review_note TEXT,
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE public.partner_vehicle_inspections ADD COLUMN IF NOT EXISTS branch_id TEXT;
ALTER TABLE public.partner_vehicle_inspections ADD COLUMN IF NOT EXISTS branch_name TEXT;

CREATE TABLE IF NOT EXISTS public.tourism_suppliers (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    supplier_code TEXT NOT NULL UNIQUE,
    supplier_type TEXT NOT NULL DEFAULT 'hotel',
    relationship_type TEXT NOT NULL DEFAULT 'direct_hotel',
    name_ar TEXT NOT NULL,
    name_en TEXT DEFAULT '',
    manager_name TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    email TEXT DEFAULT '',
    governorate TEXT DEFAULT 'القاهرة',
    address TEXT DEFAULT '',
    license_number TEXT DEFAULT '',
    license_expiry_date TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'active',
    bank_account_info TEXT DEFAULT '',
    commission_terms TEXT DEFAULT '',
    service_tags JSONB DEFAULT '[]'::jsonb,
    channels JSONB DEFAULT '{}'::jsonb,
    notes TEXT DEFAULT '',
    created_at TEXT,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 7. Collaboration, Notifications, Activity & Immutable Audit Trail
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.comments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    author_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    author_name TEXT,
    body TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    recipient_user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    body TEXT,
    entity_type TEXT,
    entity_id TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    actor_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    actor_name TEXT,
    activity_type TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    summary TEXT,
    metadata JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    actor_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    actor_name TEXT,
    action_type TEXT NOT NULL,
    target_table TEXT NOT NULL,
    target_id TEXT,
    details TEXT,
    previous_state JSONB,
    new_state JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 8. Integrations, Protected Secrets Vault & AI Readiness
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.integrations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    provider_name TEXT NOT NULL UNIQUE,
    service_category TEXT NOT NULL,
    environment TEXT DEFAULT 'production',
    status TEXT DEFAULT 'active',
    config_metadata JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE IF EXISTS public.integrations
    ADD COLUMN IF NOT EXISTS provider_name TEXT,
    ADD COLUMN IF NOT EXISTS service_category TEXT DEFAULT 'general',
    ADD COLUMN IF NOT EXISTS environment TEXT DEFAULT 'production',
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS config_metadata JSONB DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

CREATE TABLE IF NOT EXISTS public.api_secrets (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    integration_id TEXT REFERENCES public.integrations(id) ON DELETE CASCADE,
    secret_key_name TEXT NOT NULL UNIQUE,
    encrypted_value TEXT NOT NULL,
    rotated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_suggestions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    suggestion_type TEXT NOT NULL,
    payload JSONB NOT NULL,
    status TEXT DEFAULT 'pending',
    reviewed_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    review_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_training_datasets (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    dataset_name TEXT NOT NULL UNIQUE,
    domain TEXT NOT NULL,
    schema_version TEXT DEFAULT 'v1',
    record_count INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_feedback (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    suggestion_id TEXT REFERENCES public.ai_suggestions(id) ON DELETE CASCADE,
    reviewer_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    rating INT CHECK (rating BETWEEN 1 AND 5),
    feedback_notes TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- 9. Performance Indexes (Idempotent)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_documents_dept ON public.documents (department);
CREATE INDEX IF NOT EXISTS idx_documents_archived ON public.documents (archived);
CREATE INDEX IF NOT EXISTS idx_legal_records_status ON public.legal_records (status);
CREATE INDEX IF NOT EXISTS idx_operations_cases_domain_status ON public.operations_cases (domain, status);
CREATE INDEX IF NOT EXISTS idx_ledger_entries_date ON public.ledger_entries (entry_date);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_user_id, is_read);

-- ============================================================================
-- 10. Clean Access & Security Controls (Existing + New Workspace Tables)
--     * Aligns ALL operational, CRM, Meshawir & Phase 1 workspace tables with
--       the app's client sync model (fixes "violates row-level security policy").
--     * audit_logs enforces append-only access (INSERT/SELECT only, no UPDATE/DELETE).
--     * api_secrets is strictly locked down from browser anon/authenticated roles.
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    -- Core CRM & Assets
    'app_users','approval_requests','task_assignments','marketing_topics',
    'dashboard_questions','archived_questions','decisions_log','suppliers',
    'invoices','payment_schedule','sla_agreements','backup_jobs','audit_log',
    'master_registry','hardware_assets','telecom_lines','domains',
    'wanted_domains','providers','api_keys','sites','payments','apps',
    'deliverables','team',
    -- Meshawir Workspace Tables
    'meshawir_enterprises','projects','meshawir_project_milestones',
    'meshawir_team_profiles','service_providers','meshawir_quotations',
    'meshawir_server_racks','meshawir_rack_devices','meshawir_rack_ports',
    'meshawir_4b_leased_lines','meshawir_cctv_cameras','meshawir_voip_extensions',
    'mashweer_emails','meshawir_domains','project_tasks','meshawir_facility_zones',
    'hardware_inventory','meshawir_legal_dossiers','system_inquiries',
    'meshawir_general_ledger','meshawir_verification_checks','meshawir_joint_tasks',
    'meshawir_floorplan_state',
    -- Phase 1 Architecture, DMS & Workspaces
    'departments','job_positions','roles','user_roles','permissions',
    'role_permissions','user_permission_overrides','workflow_definitions',
    'workflow_steps','requests','approvals','workflow_history','tasks',
    'task_participants','document_categories','documents','document_versions',
    'document_permissions','legal_records','operations_cases','ledger_entries',
    'comments','notifications','activity_logs','integrations',
    'ai_suggestions','ai_training_datasets','ai_feedback',
    'partners_4b','partner_vehicle_inspections','tourism_suppliers'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = t
    ) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO anon, authenticated;
DROP POLICY IF EXISTS "Protect audit logs insert only" ON public.audit_logs;
DROP POLICY IF EXISTS "Protect audit logs select admin" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow audit logs append" ON public.audit_logs;
DROP POLICY IF EXISTS "Allow audit logs read" ON public.audit_logs;
CREATE POLICY "Allow audit logs append" ON public.audit_logs
    FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Allow audit logs read" ON public.audit_logs
    FOR SELECT TO anon, authenticated USING (true);

ALTER TABLE public.api_secrets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Deny all client access to api_secrets" ON public.api_secrets;
REVOKE ALL ON public.api_secrets FROM anon, authenticated;

COMMIT;

-- ============================================================================
-- End of Schema-Only Non-Destructive Migration Script
-- ============================================================================


-- [SECTION 3: supabase_security_policies.sql]
-- ============================================================================
-- NOUB CRM (مشاوير للمنصات الرقمية) - Supabase Client-Sync Security & Access Policies
-- ============================================================================
-- Note: Authentication & RBAC inside this application are enforced via
-- `public.app_users` using the Supabase `anon`/`authenticated` browser client.
-- Restricting operational tables to `auth.jwt()` causes browser-to-Supabase
-- migrations to fail with `violates row-level security policy` and keeps edits
-- stuck locally in browser storage.
--
-- Security Model:
--   1. Operational, CRM, Finance & Meshawir workspace tables permit full CRUD
--      for the connected app (`anon, authenticated`) with RLS disabled.
--   2. `public.audit_logs` is append-only (SELECT & INSERT allowed; UPDATE/DELETE revoked).
--   3. `public.api_secrets` is completely locked down from client access.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

DO $$
DECLARE
  t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_users','approval_requests','task_assignments','marketing_topics',
    'dashboard_questions','archived_questions','decisions_log','suppliers',
    'invoices','payment_schedule','sla_agreements','backup_jobs','audit_log',
    'master_registry','hardware_assets','telecom_lines','domains',
    'wanted_domains','providers','api_keys','sites','payments','apps',
    'deliverables','team','departments','job_positions','roles','user_roles',
    'permissions','role_permissions','user_permission_overrides',
    'workflow_definitions','workflow_steps','requests','approvals',
    'workflow_history','tasks','task_participants','document_categories',
    'documents','document_versions','document_permissions','legal_records',
    'operations_cases','ledger_entries','comments','notifications',
    'activity_logs','integrations','ai_suggestions','ai_training_datasets',
    'ai_feedback','meshawir_enterprises','projects','meshawir_project_milestones',
    'meshawir_team_profiles','service_providers','meshawir_quotations',
    'meshawir_server_racks','meshawir_rack_devices','meshawir_rack_ports',
    'meshawir_4b_leased_lines','meshawir_cctv_cameras','meshawir_voip_extensions',
    'mashweer_emails','meshawir_domains','project_tasks','meshawir_facility_zones',
    'hardware_inventory','meshawir_legal_dossiers','system_inquiries',
    'meshawir_general_ledger','meshawir_verification_checks','meshawir_joint_tasks',
    'meshawir_floorplan_state','partners_4b','partner_vehicle_inspections',
    'tourism_suppliers'
  ] LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = t
    ) THEN
      EXECUTE format('ALTER TABLE public.%I DISABLE ROW LEVEL SECURITY', t);
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

-- Append-only immutable audit_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'audit_logs') THEN
    ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
    REVOKE UPDATE, DELETE ON public.audit_logs FROM anon, authenticated;
    GRANT SELECT, INSERT ON public.audit_logs TO anon, authenticated;
    DROP POLICY IF EXISTS "Allow admin full access audit logs" ON public.audit_logs;
    DROP POLICY IF EXISTS "Protect audit logs insert only" ON public.audit_logs;
    DROP POLICY IF EXISTS "Protect audit logs select admin" ON public.audit_logs;
    DROP POLICY IF EXISTS "Allow audit logs append" ON public.audit_logs;
    DROP POLICY IF EXISTS "Allow audit logs read" ON public.audit_logs;
    CREATE POLICY "Allow audit logs append" ON public.audit_logs
      FOR INSERT TO anon, authenticated WITH CHECK (true);
    CREATE POLICY "Allow audit logs read" ON public.audit_logs
      FOR SELECT TO anon, authenticated USING (true);
  END IF;
END $$;

-- Lock down api_secrets strictly to server/service_role only
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'api_secrets') THEN
    ALTER TABLE public.api_secrets ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.api_secrets FROM anon, authenticated;
  END IF;
END $$;

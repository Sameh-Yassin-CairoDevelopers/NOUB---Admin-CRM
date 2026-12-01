-- ============================================================================
-- NOUB CRM V1.2 - Schema-only SQL Dump
-- Database: PostgreSQL / Supabase
-- Description: Clean schema definition without actual personal or operational records.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Departments & Organizational Structure
CREATE TABLE IF NOT EXISTS public.departments (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    code TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.job_positions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title TEXT NOT NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users & Roles (Advanced RBAC)
CREATE TABLE IF NOT EXISTS public.app_users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    display_label TEXT NOT NULL,
    admin_note TEXT DEFAULT '',
    job_title TEXT DEFAULT '',
    department TEXT DEFAULT '',
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    zoho_email TEXT DEFAULT '',
    phone TEXT DEFAULT '',
    voip_ext TEXT DEFAULT '',
    assigned_device TEXT DEFAULT '',
    role_preset TEXT NOT NULL DEFAULT 'custom',
    active BOOLEAN DEFAULT TRUE,
    must_change_password BOOLEAN DEFAULT TRUE,
    allowed_views JSONB DEFAULT '[]'::jsonb,
    exportable_views JSONB DEFAULT '[]'::jsonb,
    can_add BOOLEAN DEFAULT FALSE,
    can_edit BOOLEAN DEFAULT FALSE,
    can_export BOOLEAN DEFAULT FALSE,
    can_view_costs BOOLEAN DEFAULT FALSE,
    can_view_admin_details BOOLEAN DEFAULT FALSE,
    view_permissions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.roles (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.user_roles (
    user_id TEXT REFERENCES public.app_users(id) ON DELETE CASCADE,
    role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS public.permissions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    module_name TEXT NOT NULL,
    action_name TEXT NOT NULL, -- view, create, edit, delete, approve, reject, export, download, upload, manage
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
    granted BOOLEAN NOT NULL, -- TRUE = override grant, FALSE = override deny
    PRIMARY KEY (user_id, permission_id)
);

-- 3. Core Operational Entities (Enterprises, Projects, Deliverables, Team)
CREATE TABLE IF NOT EXISTS public.enterprises (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    commercial_register TEXT,
    tax_id TEXT,
    legal_form TEXT,
    hq_address TEXT,
    status TEXT DEFAULT 'Active'
);

CREATE TABLE IF NOT EXISTS public.projects (
    id TEXT PRIMARY KEY,
    enterprise_id TEXT REFERENCES public.enterprises(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    category TEXT,
    status TEXT,
    knowledge_status TEXT,
    priority_tier TEXT,
    figma_completion_pct NUMERIC DEFAULT 0,
    description TEXT,
    repo_url TEXT,
    figma_url TEXT,
    live_url TEXT,
    apk_files JSONB DEFAULT '[]'::jsonb,
    context_hints JSONB DEFAULT '{}'::jsonb,
    db_info JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.deliverables (
    id TEXT PRIMARY KEY,
    project_id TEXT REFERENCES public.projects(id) ON DELETE CASCADE,
    app_id TEXT NOT NULL,
    stage TEXT,
    item TEXT NOT NULL,
    owner TEXT,
    start_date DATE,
    end_date DATE,
    received_on DATE,
    status TEXT,
    acceptance TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.team (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    app_id TEXT NOT NULL,
    level TEXT,
    title TEXT NOT NULL,
    person TEXT,
    party TEXT,
    job_status TEXT,
    reports_to TEXT,
    contact TEXT,
    duties TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Central Tasks, Requests & Approvals
CREATE TABLE IF NOT EXISTS public.tasks (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT,
    assigned_to TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    created_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    status TEXT DEFAULT 'لم يبدأ',
    priority TEXT DEFAULT 'متوسطة',
    due_date TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.requests (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL, -- financial, legal, operational, it
    title TEXT NOT NULL,
    details TEXT,
    amount NUMERIC,
    status TEXT DEFAULT 'قيد المراجعة',
    requester_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    assigned_reviewer_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    approved_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    approved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.approvals (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    request_id TEXT REFERENCES public.requests(id) ON DELETE CASCADE,
    approver_id TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    status TEXT NOT NULL, -- approved, rejected, pending
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Finance & Invoices (Locked to 'قيد التسليم')
CREATE TABLE IF NOT EXISTS public.invoices (
    id TEXT PRIMARY KEY,
    invoice_number TEXT NOT NULL UNIQUE,
    vendor_name TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    tax_amount NUMERIC DEFAULT 0,
    status TEXT DEFAULT 'قيد التسليم', -- Locked to 'قيد التسليم' per directive
    issue_date DATE,
    due_date DATE,
    cfo_reviewed BOOLEAN DEFAULT FALSE,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT,
    contact_person TEXT,
    phone TEXT,
    email TEXT,
    status TEXT DEFAULT 'نشط',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.payment_schedule (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL,
    item TEXT NOT NULL,
    amount NUMERIC,
    due_date DATE,
    days_left INT,
    status TEXT DEFAULT 'معلق'
);

-- 6. Document Management System (DMS) & Attachments
CREATE TABLE IF NOT EXISTS public.documents (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    title TEXT NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_size INT,
    mime_type TEXT,
    department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
    uploaded_by TEXT REFERENCES public.app_users(id) ON DELETE SET NULL,
    entity_type TEXT, -- task, request, invoice, contract, project
    entity_id TEXT,
    is_archived BOOLEAN DEFAULT FALSE,
    version INT DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Audit Logs & Activity Tracking
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    actor_id TEXT,
    actor_name TEXT,
    action_type TEXT NOT NULL, -- INSERT, UPDATE, DELETE, EXPORT, APPROVE, REJECT
    target_table TEXT NOT NULL,
    target_id TEXT,
    details TEXT,
    previous_state JSONB,
    new_state JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Integration & Secrets Management
CREATE TABLE IF NOT EXISTS public.integrations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name TEXT NOT NULL UNIQUE,
    provider TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    config JSONB DEFAULT '{}'::jsonb,
    last_error TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.api_secrets (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    integration_name TEXT NOT NULL UNIQUE,
    encrypted_secret TEXT NOT NULL,
    key_identifier TEXT NOT NULL,
    updated_by TEXT,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Infrastructure, Rack, Assets & Decisions Log
CREATE TABLE IF NOT EXISTS public.decisions_log (
    id TEXT PRIMARY KEY,
    legacy_question_id TEXT,
    question_num INT,
    category TEXT,
    question_text TEXT NOT NULL,
    options JSONB,
    suggested_option TEXT,
    selected_option TEXT,
    selected_options JSONB,
    custom_answer TEXT,
    resolution_status TEXT,
    assigned_to TEXT,
    decided_by TEXT,
    decided_at TIMESTAMP WITH TIME ZONE,
    needs_review BOOLEAN DEFAULT FALSE,
    review_note TEXT,
    source_version TEXT
);

CREATE TABLE IF NOT EXISTS public.backup_jobs (
    id TEXT PRIMARY KEY,
    job_name TEXT NOT NULL,
    last_run TEXT,
    status TEXT,
    target_destination TEXT,
    notes TEXT
);

-- 10. Enable Row Level Security (RLS) on Core Tables
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 11. Helper Security Functions & RLS Policies
CREATE OR REPLACE FUNCTION public.is_admin_user()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (
    auth.jwt() -> 'user_metadata' ->> 'role' = 'admin'
    OR auth.jwt() ->> 'email' = 'fibosign@gmail.com'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.can_access_financials()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN (
    auth.jwt() -> 'user_metadata' ->> 'role' IN ('admin', 'cfo', 'finance')
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- RLS Policies Example
DROP POLICY IF EXISTS "Allow authenticated read users" ON public.app_users;
CREATE POLICY "Allow authenticated read users" ON public.app_users
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "Allow admin modify users" ON public.app_users;
CREATE POLICY "Allow admin modify users" ON public.app_users
    FOR ALL TO authenticated USING (public.is_admin_user()) WITH CHECK (public.is_admin_user());

DROP POLICY IF EXISTS "Allow financial read invoices" ON public.invoices;
CREATE POLICY "Allow financial read invoices" ON public.invoices
    FOR SELECT TO authenticated USING (public.can_access_financials() OR public.is_admin_user());

-- ============================================================================
-- End of Schema-only SQL Dump
-- ============================================================================

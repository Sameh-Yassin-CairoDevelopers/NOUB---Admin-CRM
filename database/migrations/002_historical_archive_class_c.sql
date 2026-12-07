-- ============================================================================
-- Migration 002: Super Admin Central Historical Archive (Class C),
--                Company Approved Records, Decision Log & Workspace Resets
-- ============================================================================

-- 1. Central Historical Archive (Internal Review Classification Code: 'C')
-- Holds 100% of legacy records, duplicates, conflicts, cancelled/deferred items,
-- ideas, unverified audit entries, and unavailable source logs. Zero auto-deletion.
CREATE TABLE IF NOT EXISTS public.historical_archive_items (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  review_code TEXT NOT NULL DEFAULT 'C', -- Fixed internal classification 'C' (Original Data Review)
  source_type TEXT NOT NULL, -- supabase_live | excel_sheet | sql_dump | code_seed | pdf_invoice | audit_diff | source_unavailable
  source_name TEXT NOT NULL,
  source_reference TEXT NOT NULL,
  historical_date TEXT DEFAULT '',
  previous_status TEXT DEFAULT '',
  previous_owner TEXT DEFAULT '',
  category TEXT NOT NULL,
  item_kind TEXT NOT NULL DEFAULT 'record', -- fact | task | invoice | conflict | idea | cancelled | duplicate_candidate | audit_change | unavailable_source
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  raw_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  conflict_group_id TEXT DEFAULT NULL,
  duplicate_group_id TEXT DEFAULT NULL,
  merged_into_id TEXT DEFAULT NULL,
  merged_sources JSONB NOT NULL DEFAULT '[]'::jsonb,
  availability_status TEXT NOT NULL DEFAULT 'available', -- available | partial | source_unavailable
  review_state TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | approved_company_info | converted_to_task | redefined_task | assigned | cancelled | reactivated | merged | deferred | rejected_unapproved | archived_later
  linked_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_company_record_id TEXT DEFAULT NULL,
  decision_note TEXT DEFAULT '',
  decided_by TEXT DEFAULT '',
  decided_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hist_archive_review_code ON public.historical_archive_items(review_code, review_state);
CREATE INDEX IF NOT EXISTS idx_hist_archive_conflict_group ON public.historical_archive_items(conflict_group_id) WHERE conflict_group_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_hist_archive_source_type ON public.historical_archive_items(source_type, category);

-- 2. Official Approved Company Profile Records (promoted only by Super Admin)
CREATE TABLE IF NOT EXISTS public.company_approved_records (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  section TEXT NOT NULL, -- identity | departments | employees | apps | partners | finance | legal | infrastructure | governance
  title TEXT NOT NULL,
  value_summary TEXT NOT NULL DEFAULT '',
  structured_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_archive_id TEXT REFERENCES public.historical_archive_items(id) ON DELETE SET NULL,
  source_question_id TEXT DEFAULT NULL,
  approved_by TEXT NOT NULL,
  approved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_company_approved_section ON public.company_approved_records(company_id, section);

-- 3. Immutable Archive Decision Audit Trail (14 mandatory Super Admin actions)
CREATE TABLE IF NOT EXISTS public.archive_decision_logs (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  archive_item_id TEXT REFERENCES public.historical_archive_items(id) ON DELETE SET NULL,
  question_id TEXT DEFAULT NULL,
  action_type TEXT NOT NULL,
  -- 14 actions:
  -- approve_company_info | convert_to_new_task | redefine_old_task | assign_single_user
  -- assign_multi_users | assign_superadmin_personal | cancel_task | reactivate_task
  -- update_task_status | merge_duplicates | move_to_company_definition
  -- defer_for_later | mark_unapproved | record_superadmin_decision
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  decision_note TEXT NOT NULL DEFAULT '',
  target_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_assignee_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  before_snapshot JSONB DEFAULT NULL,
  after_snapshot JSONB DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_archive_decisions_item ON public.archive_decision_logs(archive_item_id, created_at DESC);

-- 4. User Workspace Operational Zeroing Audit Log
CREATE TABLE IF NOT EXISTS public.user_workspace_resets (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  user_id TEXT NOT NULL,
  username TEXT NOT NULL,
  role_category TEXT NOT NULL,
  cleared_task_count INTEGER NOT NULL DEFAULT 0,
  archived_legacy_count INTEGER NOT NULL DEFAULT 0,
  reset_reason TEXT NOT NULL DEFAULT 'System re-foundation & central archiving',
  reset_by TEXT NOT NULL,
  reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

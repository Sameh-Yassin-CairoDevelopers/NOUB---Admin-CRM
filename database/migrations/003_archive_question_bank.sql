-- ============================================================================
-- Migration 003: Structured Actionable Super Admin Archive Question Bank
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.archive_question_bank (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT 'default-company',
  section_code TEXT NOT NULL, -- SEC_IDENTITY | SEC_ORG | SEC_HR | SEC_APPS | SEC_PARTNERS | SEC_FINANCE | SEC_INFRA | SEC_LEGAL | SEC_OPS_TASKS | SEC_CANCELLED | SEC_IDEAS | SEC_CONFLICTS
  section_title TEXT NOT NULL,
  question_number INTEGER NOT NULL,
  question_text TEXT NOT NULL,
  question_context TEXT NOT NULL DEFAULT '',
  question_type TEXT NOT NULL DEFAULT 'single_choice', -- single_choice | multi_choice | conflict_resolution | reactivation | company_approval
  related_archive_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  conflict_group_id TEXT DEFAULT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  selected_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  answer_text TEXT NOT NULL DEFAULT '',
  chosen_action TEXT DEFAULT NULL, -- maps to the 14 Super Admin actions
  answered BOOLEAN NOT NULL DEFAULT FALSE,
  answered_by TEXT DEFAULT '',
  answered_at TIMESTAMPTZ,
  resulting_task_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  resulting_company_record_id TEXT DEFAULT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_archive_qbank_section
  ON public.archive_question_bank(company_id, section_code, question_number);
CREATE INDEX IF NOT EXISTS idx_archive_qbank_answered
  ON public.archive_question_bank(answered);

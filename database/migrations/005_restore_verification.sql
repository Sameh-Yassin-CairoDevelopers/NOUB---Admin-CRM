-- ============================================================================
-- Migration 005: Post-Migration Integrity & Restore Verification Queries
-- ============================================================================

CREATE OR REPLACE VIEW public.v_reestablishment_audit_summary AS
SELECT
  (SELECT COUNT(*) FROM public.historical_archive_items) AS total_archive_items,
  (SELECT COUNT(*) FROM public.historical_archive_items WHERE review_code = 'C') AS class_c_items,
  (SELECT COUNT(*) FROM public.historical_archive_items WHERE conflict_group_id IS NOT NULL) AS conflict_items,
  (SELECT COUNT(*) FROM public.historical_archive_items WHERE availability_status = 'source_unavailable') AS unavailable_source_notices,
  (SELECT COUNT(*) FROM public.archive_question_bank) AS total_archive_questions,
  (SELECT COUNT(*) FROM public.archive_question_bank WHERE answered = TRUE) AS answered_questions,
  (SELECT COUNT(*) FROM public.company_approved_records) AS approved_company_records,
  (SELECT COUNT(*) FROM public.archive_decision_logs) AS recorded_decisions,
  (SELECT COUNT(*) FROM public.task_assignments) AS total_active_tasks,
  (SELECT COUNT(*) FROM public.user_workspace_resets) AS workspace_resets_count;

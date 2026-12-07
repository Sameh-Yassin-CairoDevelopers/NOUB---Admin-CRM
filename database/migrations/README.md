# NOUB-CRM Database Migrations

Apply migrations sequentially on PostgreSQL / Supabase (`001` through `005`):

1. `001_company_agnostic_core.sql` — Adds `company_settings`, extends `app_users` with `scrypt` password hashes & role categories, and adds `company_id` multi-tenant indexes across operational tables.
2. `002_historical_archive_class_c.sql` — Creates `historical_archive_items` (Class `C`), `company_approved_records`, `archive_decision_logs`, and `user_workspace_resets`.
3. `003_archive_question_bank.sql` — Creates `archive_question_bank` linked to Class `C` archive items and conflict groups.
4. `004_task_redistribution_and_rls.sql` — Extends `task_assignments` for unified redistribution / reactivation / Super Admin personal tasks, and enforces strict RLS denying `anon`/`authenticated` direct access to sensitive archive and credential tables.
5. `005_restore_verification.sql` — Creates `v_reestablishment_audit_summary` verification view.

## Pre-Change Backup
Before executing migrations on a production Supabase project, inspect and store `database/backups/pre_reestablishment_backup_2026_12_04.json` and `database/backups/pre_reestablishment_schema_snapshot.sql`.

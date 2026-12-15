-- ============================================================================
-- NOUB-CRM (4B Unified) — Phase 1 / Operational Memo #2 SQL Migration Proposal
-- File: database/migrations/phase1_memo2_owner_financial_approval.sql
-- Purpose:
--   1. Preserve 4B identity and all existing 17 hardware purchase records intact
--      (NO deletions, NO merges).
--   2. Separate Tax/ETA & Delivery verification from Owner Financial Approval.
--   3. Reset all initial owner approval statuses to 'pending_owner_approval'
--      so approved financial totals start cleanly at 0 EGP until explicit
--      Owner approval.
-- IMPORTANT: Standalone SQL proposal only — DO NOT auto-execute on production
--            without owner review.
-- ============================================================================

BEGIN;

-- 1) Invoices: add category & independent owner financial approval columns
ALTER TABLE public.invoices
  ADD COLUMN IF NOT EXISTS invoice_category TEXT NOT NULL DEFAULT 'other',
  ADD COLUMN IF NOT EXISTS owner_approval_status TEXT NOT NULL DEFAULT 'pending_owner_approval',
  ADD COLUMN IF NOT EXISTS owner_approved_by TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approved_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approval_note TEXT DEFAULT NULL;

ALTER TABLE public.invoices
  DROP CONSTRAINT IF EXISTS chk_invoices_owner_approval_status;
ALTER TABLE public.invoices
  ADD CONSTRAINT chk_invoices_owner_approval_status
  CHECK (owner_approval_status IN ('pending_owner_approval', 'approved_by_owner', 'rejected_by_owner'));

-- Classify the 17 hardware/equipment invoices, 4 cloud/service, 2 annual contracts
UPDATE public.invoices
SET invoice_category = CASE
  WHEN id IN (
    'inv-digital-dreams-4310',
    'inv-qts-1169',
    'inv-qts-1172',
    'inv-qts-1219',
    'inv-qts-1226',
    'inv-qts-1227',
    'inv-redline-15947',
    'inv-redline-126',
    'inv-redline-134',
    'inv-redline-140',
    'inv-techno-1660',
    'inv-techno-5355',
    'inv-raneen-40',
    'inv-tiba-0076',
    'inv-menshawy-1096',
    'inv-vodafone-748994',
    'inv-friends-cctv'
  ) THEN 'hardware_equipment'
  WHEN id IN (
    'inv-we-e2359364',
    'inv-broadnet-2026-668',
    'inv-ec-host1',
    'inv-ec-domain'
  ) THEN 'service_cloud'
  WHEN id IN (
    'inv-we-l3vpn',
    'inv-we-cloud-waf'
  ) THEN 'annual_contract_po'
  ELSE COALESCE(NULLIF(invoice_category, ''), 'other')
END,
owner_approval_status = 'pending_owner_approval',
owner_approved_by = NULL,
owner_approved_at = NULL,
owner_approval_note = NULL;

-- 2) General Ledger (including all 11 individual monthly rent rows gl-rent-2026-02..12)
ALTER TABLE public.ledger_entries
  ADD COLUMN IF NOT EXISTS owner_approval_status TEXT NOT NULL DEFAULT 'pending_owner_approval',
  ADD COLUMN IF NOT EXISTS owner_approved_by TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approved_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approval_note TEXT DEFAULT NULL;

ALTER TABLE public.ledger_entries
  DROP CONSTRAINT IF EXISTS chk_ledger_owner_approval_status;
ALTER TABLE public.ledger_entries
  ADD CONSTRAINT chk_ledger_owner_approval_status
  CHECK (owner_approval_status IN ('pending_owner_approval', 'approved_by_owner', 'rejected_by_owner'));

UPDATE public.ledger_entries
SET owner_approval_status = 'pending_owner_approval',
    owner_approved_by = NULL,
    owner_approved_at = NULL,
    owner_approval_note = NULL;

-- 3) Payments
ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS company_id TEXT NOT NULL DEFAULT 'default-company',
  ADD COLUMN IF NOT EXISTS owner_approval_status TEXT NOT NULL DEFAULT 'pending_owner_approval',
  ADD COLUMN IF NOT EXISTS owner_approved_by TEXT DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approved_at TIMESTAMPTZ DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS owner_approval_note TEXT DEFAULT NULL;

ALTER TABLE public.payments
  DROP CONSTRAINT IF EXISTS chk_payments_owner_approval_status;
ALTER TABLE public.payments
  ADD CONSTRAINT chk_payments_owner_approval_status
  CHECK (owner_approval_status IN ('pending_owner_approval', 'approved_by_owner', 'rejected_by_owner'));

UPDATE public.payments
SET owner_approval_status = 'pending_owner_approval',
    owner_approved_by = NULL,
    owner_approved_at = NULL,
    owner_approval_note = NULL;

-- 4) Zero-baseline summary view (counts ONLY owner-approved records)
CREATE OR REPLACE VIEW public.v_owner_approved_finance_summary AS
SELECT
  COALESCE(SUM(CASE WHEN owner_approval_status = 'approved_by_owner' THEN total ELSE 0 END), 0) AS approved_invoices_total_egp,
  COUNT(*) FILTER (WHERE owner_approval_status = 'approved_by_owner') AS approved_invoices_count,
  COUNT(*) FILTER (WHERE invoice_category = 'hardware_equipment') AS hardware_invoices_count,
  (SELECT COALESCE(SUM(CASE WHEN owner_approval_status = 'approved_by_owner' THEN debit_egp ELSE 0 END), 0) FROM public.ledger_entries) AS approved_ledger_debit_egp,
  (SELECT COALESCE(SUM(CASE WHEN owner_approval_status = 'approved_by_owner' THEN amount ELSE 0 END), 0) FROM public.payments) AS approved_payments_total_egp
FROM public.invoices;

COMMIT;

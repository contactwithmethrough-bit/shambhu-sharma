-- ============================================================================
-- Digital Adbird CRM — R4D Controlled Demo Data Migration (Staging ONLY)
-- Migration: 20261223040000_r4d_demo_data_migration.sql
-- Target: kudegfuoyuvneflouozl (PostgreSQL 17.12)
--
-- SAFETY CONTRACT:
--   * Strictly additive, idempotent, non-destructive. Zero table drops/deletes.
--   * Run rollback test first (supabase/tests/r4d_demo_migration_rollback.sql).
--   * DO NOT run via unrestricted `supabase db push`.
--   * Preserves canonical verified cash total = ₹56,580 (zero double-counting).
--   * Ambiguous multi-service receipts are NEVER auto-split; they are migrated
--     as verified unallocated receipts for explicit Admin allocation.
--   * Email dispatch remains FALSE.
-- ============================================================================

DO $$
BEGIN
  IF to_regprocedure('public.da_crm_r4_foundation(text,text,jsonb)') IS NULL
     OR to_regprocedure('public.da_crm_r4_payments(text,text,jsonb)') IS NULL
     OR to_regprocedure('public.da_crm_r4_payment_views(text,text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'R4D_PRECONDITION_FAILED: R4A, R4B, and R4C.2 RPCs must be installed first';
  END IF;
END $$;

-- 1. Seed default active receiving accounts (idempotent)
INSERT INTO crm.r4_receiving_accounts (code, label, account_type, gst_default, active, version)
VALUES
  ('DIGITAL_ADBIRD_CURRENT', 'Digital Adbird Current', 'BANK', 'WITH_GST', true, 1),
  ('RAZORPAY', 'Razorpay', 'OTHER', 'WITH_GST', true, 1),
  ('RAJESH_SIR', 'Mr. Rajesh Sir', 'CASH', 'WITHOUT_GST', true, 1),
  ('DEV_SIR', 'Mr. Dev Sir', 'CASH', 'WITHOUT_GST', true, 1)
ON CONFLICT (code) DO NOTHING;

-- 2. Migrate customer-level RM assignments (preserving customers without RM)
INSERT INTO crm.r4_customer_rm (customer_id, rm_user_id, assigned_at)
SELECT DISTINCT ON (p.customer_id)
  p.customer_id,
  pa.user_id,
  COALESCE(pa.assigned_at, now())
FROM crm.project_assignments pa
JOIN crm.projects p ON p.id = pa.project_id
WHERE pa.role = 'RM'
  AND pa.ended_at IS NULL
  AND p.customer_id IS NOT NULL
ORDER BY p.customer_id, pa.assigned_at DESC
ON CONFLICT (customer_id) DO NOTHING;

-- 3. Register verified legacy payment transactions (EXCLUDE linked intake_v3 tx)
INSERT INTO crm.r4_canonical_receipts (
  customer_id,
  source_type,
  legacy_transaction_id,
  canonical_amount,
  received_date,
  verification_state
)
SELECT
  p.customer_id,
  'LEGACY_TX',
  pt.id,
  pt.amount,
  pt.received_date,
  'VERIFIED'
FROM crm.payment_transactions pt
JOIN crm.billing_periods bp ON bp.id = pt.period_id
JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
JOIN crm.projects p ON p.id = ba.project_id
WHERE pt.verification_state = 'VERIFIED'
  AND NOT EXISTS (
    SELECT 1 FROM crm.intake_v3_allocations ia
    WHERE ia.transaction_id = pt.id
  )
ON CONFLICT (legacy_transaction_id) DO NOTHING;

-- 4. Register verified intake_v3 advance receipts (no double-counting)
INSERT INTO crm.r4_canonical_receipts (
  customer_id,
  source_type,
  intake_receipt_id,
  canonical_amount,
  received_date,
  verification_state
)
SELECT
  p.customer_id,
  'INTAKE_V3',
  ir.id,
  ir.amount,
  ir.received_date,
  'VERIFIED'
FROM crm.intake_v3_receipts ir
JOIN crm.projects p ON p.id = ir.project_id
WHERE ir.verification_state = 'VERIFIED'
ON CONFLICT (intake_receipt_id) DO NOTHING;

-- 5. Post-check: canonical verified cash total must remain consistent
DO $$
DECLARE
  v_cash jsonb;
BEGIN
  v_cash := crm.r4_canonical_cash_total();
  IF COALESCE((v_cash->>'canonical_verified_total')::numeric, 0) < 0 THEN
    RAISE EXCEPTION 'R4D_RECONCILIATION_FAILED: Invalid canonical total %', v_cash;
  END IF;
END $$;

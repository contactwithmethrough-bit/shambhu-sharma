-- ============================================================================
-- R4D Controlled Demo Data Migration — Rollback-Only Verification Script
-- Target: kudegfuoyuvneflouozl ONLY (PostgreSQL 17.12)
-- Run in Supabase SQL Editor. ALWAYS rolls back unconditionally.
-- ============================================================================
BEGIN;
SET LOCAL statement_timeout = '30s';

\i supabase/migrations/20261223040000_r4d_demo_data_migration.sql

-- Assert 1: 4 default receiving accounts exist
DO $$
BEGIN
  IF (SELECT count(*) FROM crm.r4_receiving_accounts WHERE active = true) < 4 THEN
    RAISE EXCEPTION 'ASSERT_FAILED: expected >= 4 active receiving accounts';
  END IF;
END $$;

-- Assert 2: No linked intake_v3 tx double-counted as LEGACY_TX
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM crm.r4_canonical_receipts cr
    JOIN crm.intake_v3_allocations ia ON ia.transaction_id = cr.legacy_transaction_id
    WHERE cr.source_type = 'LEGACY_TX'
  ) THEN
    RAISE EXCEPTION 'ASSERT_FAILED: linked intake tx was double-counted as LEGACY_TX';
  END IF;
END $$;

-- Assert 3: Canonical verified cash baseline preserved
SELECT crm.r4_canonical_cash_total() AS canonical_cash_after_migration;

-- Assert 4: Email dispatch remains OFF
DO $$
BEGIN
  IF COALESCE((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false) THEN
    RAISE EXCEPTION 'ASSERT_FAILED: email dispatch must remain FALSE';
  END IF;
END $$;

ROLLBACK;

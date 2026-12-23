-- ============================================================================
-- Digital Adbird CRM — R4D Controlled Demo Data Migration (Staging ONLY)
-- Migration: 20261223040000_r4d_demo_data_migration.sql
-- Target: kudegfuoyuvneflouozl (PostgreSQL 17.12)
--
-- SAFETY CONTRACT:
--   * Strictly additive/upgraded, idempotent, non-destructive. Zero drops/deletes.
--   * Validate inside rollback test first (`supabase/tests/r4d_demo_migration_rollback.sql`).
--   * DO NOT run via unrestricted `supabase db push`.
--   * Requires explicit validated SUPER_ADMIN parameter `adbird.r4d_migration_actor`
--     (zero automatic/earliest/random fallback).
--   * Distinguishes developer assignment (independent of payment status) from
--     permission to start/mark Live work (`crm.r4_require_service_live` unchanged).
--   * Preserves canonical verified cash = ₹56,580 (zero double-counting).
--   * Email dispatch remains FALSE.
-- ============================================================================

-- Decouple developer ASSIGNMENT from payment status while preserving all integrity
-- constraints (ACTIVE service, category<->role match) and keeping Live/work-start
-- payment gates intact in `crm.r4_require_service_live()` & `da_crm_r4_payments`.
CREATE OR REPLACE FUNCTION crm.r4_assignment_advance_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  svc crm.r4_services%ROWTYPE;
BEGIN
  SELECT * INTO svc FROM crm.r4_services WHERE id = NEW.r4_service_id FOR UPDATE;
  IF NOT FOUND OR svc.state <> 'ACTIVE' THEN
    RAISE EXCEPTION 'R4_SERVICE_NOT_ACTIVE' USING ERRCODE = '42501';
  END IF;
  IF (NEW.role = 'PRIMARY_DEV' AND svc.category <> 'PRIMARY')
     OR (NEW.role = 'MAJOR_DEV' AND svc.category <> 'MAJOR') THEN
    RAISE EXCEPTION 'R4_ASSIGNMENT_ROLE_MISMATCH' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM crm.roles r
    WHERE r.user_id = NEW.assignee_id AND r.role = NEW.role
  ) THEN
    RAISE EXCEPTION 'R4_ASSIGNEE_ROLE_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;

REVOKE ALL ON FUNCTION crm.r4_assignment_advance_guard() FROM PUBLIC, anon, authenticated, service_role;

DO $r4d_migrate$
DECLARE
  v_param_actor text := NULLIF(btrim(current_setting('adbird.r4d_migration_actor', true)), '');
  v_actor uuid;
  v_cash jsonb;
  v_active_legacy_cnt integer;
  v_email_enabled boolean;

  -- Working variables for loop steps
  v_pkg_id uuid;
  v_member_cnt integer;
  v_snap jsonb;
  v_rec record;
  v_per record;
  v_svc record;
  v_single_svc_id uuid;
  v_snap_amt numeric;
  v_net_per_used numeric;
  v_net_rec_used numeric;
  v_pending_corr boolean;
  v_alloc_actor uuid;
  v_alloc_role text;
  v_norm_ref text;
  v_safe_ref text;
  v_acct_id uuid;
  v_pm_method text;
  v_dev_role crm.role;
BEGIN
  -- -------------------------------------------------------------------------
  -- 0. Baseline, Preconditions & Explicit Authorized Actor Validation
  -- -------------------------------------------------------------------------
  IF to_regprocedure('public.da_crm_r4_foundation(text,text,jsonb)') IS NULL
     OR to_regprocedure('public.da_crm_r4_payments(text,text,jsonb)') IS NULL
     OR to_regprocedure('public.da_crm_r4_payment_views(text,text,jsonb)') IS NULL
     OR to_regprocedure('crm.r4_require_service_live(uuid)') IS NULL THEN
    RAISE EXCEPTION 'R4D_PRECONDITION_FAILED: R4A, R4B, and R4C.2 RPCs must be installed first';
  END IF;

  -- Require explicit migration actor parameter (zero fallback / zero random)
  IF v_param_actor IS NULL THEN
    RAISE EXCEPTION 'R4D_EXPLICIT_MIGRATION_ACTOR_REQUIRED: Set adbird.r4d_migration_actor to an active SUPER_ADMIN profile UUID';
  END IF;
  BEGIN
    v_actor := v_param_actor::uuid;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'R4D_INVALID_MIGRATION_ACTOR_UUID: %', v_param_actor;
  END;
  IF NOT EXISTS (
    SELECT 1 FROM crm.profiles p
    JOIN crm.roles r ON r.user_id = p.id
    WHERE p.id = v_actor AND p.state = 'ACTIVE' AND r.role = 'SUPER_ADMIN'
  ) THEN
    RAISE EXCEPTION 'R4D_UNAUTHORIZED_MIGRATION_ACTOR: %', v_actor;
  END IF;

  -- Revalidate source baseline invariants
  v_cash := crm.r4_canonical_cash_total();
  IF COALESCE((v_cash->>'canonical_verified_total')::numeric, -1) <> 56580.00
     OR COALESCE((v_cash->>'unlinked_legacy_cnt')::int, -1) <> 9
     OR COALESCE((v_cash->>'unlinked_legacy_total')::numeric, -1) <> 53580.00
     OR COALESCE((v_cash->>'intake_verified_cnt')::int, -1) <> 1
     OR COALESCE((v_cash->>'intake_verified_total')::numeric, -1) <> 3000.00 THEN
    RAISE EXCEPTION 'R4D_SOURCE_BASELINE_CHANGED: %', v_cash;
  END IF;

  SELECT count(*) INTO v_active_legacy_cnt
  FROM crm.project_services ps
  JOIN crm.projects p ON p.id = ps.project_id
  WHERE ps.state = 'ACTIVE'
    AND p.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = p.customer_id);
  IF v_active_legacy_cnt <> 10 THEN
    RAISE EXCEPTION 'R4D_EXPECTED_10_ACTIVE_LEGACY_SERVICES_GOT_%', v_active_legacy_cnt;
  END IF;

  SELECT COALESCE((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false) INTO v_email_enabled;
  IF v_email_enabled THEN
    RAISE EXCEPTION 'R4D_UNSAFE_STATE: email dispatch must remain OFF';
  END IF;

  -- -------------------------------------------------------------------------
  -- 1. Seed Default Active Receiving Accounts (idempotent, valid created_by)
  -- -------------------------------------------------------------------------
  INSERT INTO crm.r4_receiving_accounts (code, label, account_type, gst_default, active, version, created_by)
  VALUES
    ('DIGITAL_ADBIRD_CURRENT', 'Digital Adbird Current', 'BANK', 'WITH_GST', true, 1, v_actor),
    ('RAZORPAY', 'Razorpay', 'OTHER', 'WITH_GST', true, 1, v_actor),
    ('RAJESH_SIR', 'Mr. Rajesh Sir', 'CASH', 'WITHOUT_GST', true, 1, v_actor),
    ('DEV_SIR', 'Mr. Dev Sir', 'CASH', 'WITHOUT_GST', true, 1, v_actor)
  ON CONFLICT (code) DO NOTHING;

  -- -------------------------------------------------------------------------
  -- 2. Customer-Level RM Assignments (uses assignee_id & original assigned_by)
  -- -------------------------------------------------------------------------
  INSERT INTO crm.r4_customer_rm (customer_id, rm_user_id, role, assigned_by, assigned_at)
  SELECT DISTINCT ON (p.customer_id)
    p.customer_id,
    pa.assignee_id,
    'RM'::crm.role,
    COALESCE(pa.assigned_by, v_actor),
    COALESCE(pa.assigned_at, now())
  FROM crm.project_assignments pa
  JOIN crm.projects p ON p.id = pa.project_id
  JOIN crm.roles r ON r.user_id = pa.assignee_id AND r.role = 'RM'
  WHERE pa.role = 'RM'
    AND pa.ended_at IS NULL
    AND p.deleted_at IS NULL
    AND p.customer_id IS NOT NULL
    AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = p.customer_id)
  ORDER BY p.customer_id, pa.assigned_at DESC NULLS LAST
  ON CONFLICT (customer_id) DO NOTHING;

  -- -------------------------------------------------------------------------
  -- 3. Active Legacy Services -> r4_services + r4_service_state + renewal terms
  --    Preserves PRIMARY/OTHER & missing agreed_amount cleanly as NEEDS_REVIEW.
  -- -------------------------------------------------------------------------
  INSERT INTO crm.r4_services (
    customer_id, project_id, catalog_service_id, instance_label,
    category, billing_type, state, agreed_amount,
    legacy_project_service_id, legacy_billing_preserved, review_note, created_by
  )
  SELECT
    p.customer_id,
    p.id,
    ps.service_id,
    cat.label,
    cat.category,
    ps.billing_type,
    CASE
      WHEN ps.billing_type NOT IN ('MONTHLY', 'ONE_TIME')
        OR ps.agreed_amount IS NULL
        OR ps.agreed_amount <= 0
      THEN 'NEEDS_REVIEW'
      ELSE 'ACTIVE'
    END,
    ps.agreed_amount,
    ps.id,
    (ps.billing_type NOT IN ('MONTHLY', 'ONE_TIME') OR ps.agreed_amount IS NULL OR ps.agreed_amount <= 0),
    CASE
      WHEN ps.billing_type NOT IN ('MONTHLY', 'ONE_TIME') OR ps.agreed_amount IS NULL OR ps.agreed_amount <= 0
      THEN 'Legacy ' || ps.billing_type || ' service with missing/non-positive agreed_amount — preserved for review'
      ELSE NULL
    END,
    COALESCE(NULLIF(to_jsonb(ps)->>'created_by', '')::uuid, NULLIF(to_jsonb(p)->>'created_by', '')::uuid, v_actor)
  FROM crm.project_services ps
  JOIN crm.projects p ON p.id = ps.project_id
  JOIN crm.service_catalog cat ON cat.id = ps.service_id
  WHERE ps.state = 'ACTIVE'
    AND p.deleted_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = p.customer_id)
  ORDER BY p.customer_id, cat.category, cat.label, ps.id
  ON CONFLICT (legacy_project_service_id) DO NOTHING;

  INSERT INTO crm.r4_service_state (
    r4_service_id, original_live, held, resume_authorized,
    first_promise_date, first_live_approved_by, first_live_approved_at, first_live_used_at
  )
  SELECT
    rs.id,
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.original_live ELSE NULL END,
    COALESCE(pvs.held, false),
    CASE
      WHEN (CASE WHEN rs.category = 'PRIMARY' THEN pvs.original_live ELSE NULL END) IS NULL
           AND COALESCE(pvs.held, false)
      THEN false
      ELSE COALESCE(pvs.resume_authorized, false)
    END,
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.first_promise_date ELSE NULL END,
    CASE WHEN rs.category = 'PRIMARY' AND pvs.first_live_approved_by IS NOT NULL AND pvs.first_live_approved_at IS NOT NULL THEN pvs.first_live_approved_by ELSE NULL END,
    CASE WHEN rs.category = 'PRIMARY' AND pvs.first_live_approved_by IS NOT NULL AND pvs.first_live_approved_at IS NOT NULL THEN pvs.first_live_approved_at ELSE NULL END,
    CASE WHEN rs.category = 'PRIMARY' AND pvs.first_live_approved_by IS NOT NULL AND pvs.first_live_approved_at IS NOT NULL THEN pvs.first_live_used_at ELSE NULL END
  FROM crm.r4_services rs
  LEFT JOIN crm.payment_v2_state pvs ON pvs.project_id = rs.project_id
  WHERE rs.legacy_project_service_id IS NOT NULL
  ON CONFLICT (r4_service_id) DO NOTHING;

  INSERT INTO crm.r4_service_renewal_terms (
    r4_service_id, original_anchor, cycle_anchor, anchor_month,
    current_month, next_due_date, held_at
  )
  SELECT
    rs.id,
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.original_live ELSE NULL END,
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.cycle_anchor ELSE NULL END,
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.anchor_month ELSE NULL END,
    COALESCE(pvs.current_month, 1),
    CASE WHEN rs.category = 'PRIMARY' THEN pvs.next_due ELSE NULL END,
    CASE WHEN COALESCE(pvs.held, false) THEN now() ELSE NULL END
  FROM crm.r4_services rs
  LEFT JOIN crm.payment_v2_state pvs ON pvs.project_id = rs.project_id
  WHERE rs.legacy_project_service_id IS NOT NULL
    AND rs.billing_type = 'MONTHLY'
    AND rs.state = 'ACTIVE'
  ON CONFLICT (r4_service_id) DO NOTHING;

  -- -------------------------------------------------------------------------
  -- 4. Legacy Billing Agreements -> r4_billing_packages, r4_package_members,
  --    and frozen r4_billing_periods
  -- -------------------------------------------------------------------------
  FOR v_rec IN
    SELECT
      ba.id AS agreement_id,
      ba.project_id,
      ba.scope,
      ba.billing_kind,
      p.customer_id,
      pvs.current_month,
      pvs.original_live,
      pvs.cycle_anchor,
      pvs.anchor_month,
      pvs.next_due,
      pvs.promise_date,
      pvs.first_promise_date,
      count(rs.id) AS member_cnt
    FROM crm.billing_agreements ba
    JOIN crm.projects p ON p.id = ba.project_id
    LEFT JOIN crm.payment_v2_state pvs ON pvs.project_id = p.id
    JOIN crm.r4_services rs
      ON rs.project_id = ba.project_id
     AND rs.category = ba.scope
     AND rs.state = 'ACTIVE'
     AND rs.billing_type IN ('MONTHLY', 'ONE_TIME')
     AND CASE rs.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END = ba.billing_kind
    WHERE p.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = p.customer_id)
    GROUP BY ba.id, ba.project_id, ba.scope, ba.billing_kind, p.customer_id,
             pvs.current_month, pvs.original_live, pvs.cycle_anchor, pvs.anchor_month,
             pvs.next_due, pvs.promise_date, pvs.first_promise_date
    ORDER BY p.customer_id, ba.scope, ba.billing_kind
  LOOP
    INSERT INTO crm.r4_billing_packages (
      customer_id, mode, billing_kind, legacy_scope, legacy_agreement_id,
      current_month, original_anchor, cycle_anchor, anchor_month,
      next_due, promise_date, first_promise_date, created_by
    ) VALUES (
      v_rec.customer_id,
      CASE WHEN v_rec.member_cnt = 1 THEN 'SEPARATE' ELSE 'COMBINED' END,
      v_rec.billing_kind,
      v_rec.scope,
      v_rec.agreement_id,
      COALESCE(v_rec.current_month, 1),
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.original_live ELSE NULL END,
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.cycle_anchor ELSE NULL END,
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.anchor_month ELSE NULL END,
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.next_due ELSE NULL END,
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.promise_date ELSE NULL END,
      CASE WHEN v_rec.scope = 'PRIMARY' THEN v_rec.first_promise_date ELSE NULL END,
      v_actor
    )
    ON CONFLICT (legacy_agreement_id) DO NOTHING;

    SELECT id INTO v_pkg_id FROM crm.r4_billing_packages WHERE legacy_agreement_id = v_rec.agreement_id;

    FOR v_svc IN
      SELECT rs.* FROM crm.r4_services rs
      WHERE rs.project_id = v_rec.project_id
        AND rs.category = v_rec.scope
        AND rs.state = 'ACTIVE'
        AND rs.billing_type IN ('MONTHLY', 'ONE_TIME')
        AND CASE rs.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END = v_rec.billing_kind
        AND NOT EXISTS (
          SELECT 1 FROM crm.r4_package_members pm
          WHERE pm.r4_service_id = rs.id AND pm.removed_at IS NULL
        )
      ORDER BY rs.id
    LOOP
      INSERT INTO crm.r4_package_members (
        package_id, customer_id, billing_kind, r4_service_id, added_by, reason
      ) VALUES (
        v_pkg_id, v_rec.customer_id, v_rec.billing_kind, v_svc.id, v_actor,
        'Migrated from legacy ' || v_rec.scope || '/' || v_rec.billing_kind || ' billing agreement'
      );
    END LOOP;

    FOR v_per IN
      SELECT bp.* FROM crm.billing_periods bp
      WHERE bp.agreement_id = v_rec.agreement_id
      ORDER BY bp.sequence_no
    LOOP
      IF EXISTS (SELECT 1 FROM crm.r4_billing_periods rp WHERE rp.legacy_period_id = v_per.id) THEN
        CONTINUE;
      END IF;

      SELECT jsonb_object_agg(
        rs.id::text,
        jsonb_build_object(
          'amount', CASE WHEN v_rec.member_cnt = 1 THEN v_per.expected_amount ELSE COALESCE(rs.agreed_amount, 0) END,
          'short_code', rs.short_code,
          'instance_label', rs.instance_label,
          'billing_type', rs.billing_type
        )
      )
      INTO v_snap
      FROM crm.r4_package_members pm
      JOIN crm.r4_services rs ON rs.id = pm.r4_service_id
      WHERE pm.package_id = v_pkg_id AND pm.removed_at IS NULL;

      IF v_snap IS NOT NULL AND v_snap <> '{}'::jsonb THEN
        INSERT INTO crm.r4_billing_periods (
          package_id, sequence_no, expected_amount, member_snapshot,
          effective_due_date, frozen, legacy_period_id, posted_by
        ) VALUES (
          v_pkg_id, v_per.sequence_no, v_per.expected_amount, v_snap,
          v_per.effective_due_date, true, v_per.id, v_actor
        )
        ON CONFLICT (legacy_period_id) DO NOTHING;
      END IF;
    END LOOP;
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 5. Register Canonical Receipts (anti-double-count + original audit actors)
  -- -------------------------------------------------------------------------
  FOR v_rec IN
    SELECT pt.*, p.customer_id
    FROM crm.payment_transactions pt
    JOIN crm.billing_periods bp ON bp.id = pt.period_id
    JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
    JOIN crm.projects p ON p.id = ba.project_id
    WHERE NOT EXISTS (
      SELECT 1 FROM crm.intake_v3_allocations ia WHERE ia.transaction_id = pt.id
    )
    ORDER BY pt.received_date, pt.id
  LOOP
    INSERT INTO crm.r4_canonical_receipts (
      customer_id, source_type, legacy_transaction_id, canonical_amount,
      received_date, verification_state, verified_by, verified_at,
      destination, mode, reference, created_by
    ) VALUES (
      v_rec.customer_id,
      'LEGACY_TX',
      v_rec.id,
      v_rec.amount,
      v_rec.received_date,
      v_rec.verification_state,
      CASE WHEN v_rec.verification_state = 'VERIFIED' THEN COALESCE(v_rec.verified_by, v_actor) ELSE NULL END,
      CASE WHEN v_rec.verification_state = 'VERIFIED' THEN COALESCE(v_rec.verified_at, COALESCE(NULLIF(to_jsonb(v_rec)->>'created_at', '')::timestamptz, now())) ELSE NULL END,
      'Legacy entry',
      CASE
        WHEN upper(split_part(coalesce(v_rec.reference, ''), ' · ', 1)) IN ('UPI','BANK_TRANSFER','NEFT','RTGS','IMPS','CASH','CHEQUE','CARD','OTHER')
          THEN upper(split_part(v_rec.reference, ' · ', 1))
        WHEN upper(coalesce(v_rec.reference, '')) LIKE 'BANK%' THEN 'BANK_TRANSFER'
        ELSE 'OTHER'
      END,
      v_rec.reference,
      COALESCE(v_rec.created_by, v_actor)
    )
    ON CONFLICT (legacy_transaction_id) DO NOTHING;
  END LOOP;

  FOR v_rec IN
    SELECT ir.*, p.customer_id
    FROM crm.intake_v3_receipts ir
    JOIN crm.projects p ON p.id = ir.project_id
    ORDER BY ir.received_date, ir.id
  LOOP
    INSERT INTO crm.r4_canonical_receipts (
      customer_id, source_type, intake_receipt_id, canonical_amount,
      received_date, verification_state, verified_by, verified_at,
      gst_record, destination, mode, reference, created_by
    ) VALUES (
      v_rec.customer_id,
      'INTAKE_V3',
      v_rec.id,
      v_rec.amount,
      v_rec.received_date,
      v_rec.verification_state,
      CASE WHEN v_rec.verification_state = 'VERIFIED' THEN COALESCE(v_rec.verified_by, v_actor) ELSE NULL END,
      CASE WHEN v_rec.verification_state = 'VERIFIED' THEN COALESCE(v_rec.verified_at, v_rec.created_at, now()) ELSE NULL END,
      v_rec.gst_record,
      v_rec.destination,
      v_rec.mode,
      v_rec.reference,
      COALESCE(v_rec.created_by, v_actor)
    )
    ON CONFLICT (intake_receipt_id) DO NOTHING;
  END LOOP;

  FOR v_rec IN
    SELECT cr.*
    FROM crm.r4_canonical_receipts cr
    WHERE NOT EXISTS (
      SELECT 1 FROM crm.r4_receipt_details d WHERE d.canonical_receipt_id = cr.id
    )
    ORDER BY cr.received_date, cr.id
  LOOP
    SELECT id INTO v_acct_id
    FROM crm.r4_receiving_accounts a
    WHERE lower(a.label) = lower(btrim(coalesce(v_rec.destination, '')))
    LIMIT 1;

    v_pm_method := CASE
      WHEN upper(coalesce(v_rec.mode, '')) IN ('UPI','BANK_TRANSFER','NEFT','RTGS','IMPS','CASH','CHEQUE','CARD','OTHER')
        THEN upper(v_rec.mode)
      WHEN upper(coalesce(v_rec.mode, '')) LIKE '%BANK%' THEN 'BANK_TRANSFER'
      ELSE 'OTHER'
    END;

    v_norm_ref := NULLIF(lower(regexp_replace(btrim(coalesce(v_rec.reference, '')), '\s+', ' ', 'g')), '');
    v_safe_ref := NULLIF(btrim(coalesce(v_rec.reference, '')), '');
    IF v_norm_ref IS NOT NULL AND v_rec.verification_state <> 'VOID' AND EXISTS (
      SELECT 1
      FROM crm.r4_receipt_details d
      JOIN crm.r4_canonical_receipts cr2 ON cr2.id = d.canonical_receipt_id
      WHERE d.transaction_ref IS NOT NULL
        AND lower(regexp_replace(btrim(d.transaction_ref), '\s+', ' ', 'g')) = v_norm_ref
        AND cr2.verification_state <> 'VOID'
    ) THEN
      v_safe_ref := NULL;
    END IF;

    INSERT INTO crm.r4_receipt_details (
      canonical_receipt_id, receiving_account_id, gst_type,
      payment_method, transaction_ref, proof_note, created_by
    ) VALUES (
      v_rec.id,
      v_acct_id,
      coalesce(v_rec.gst_record, 'UNCONFIRMED'),
      v_pm_method,
      v_safe_ref,
      CASE
        WHEN v_safe_ref IS NULL AND NULLIF(btrim(coalesce(v_rec.reference, '')), '') IS NOT NULL
          THEN 'Migrated legacy ref (deduplicated): ' || left(v_rec.reference, 200)
        ELSE NULL
      END,
      v_rec.created_by
    );
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 6. Unambiguous Payment Allocations ONLY
  -- -------------------------------------------------------------------------
  FOR v_rec IN
    SELECT
      cr.*,
      pt.period_id AS direct_legacy_period_id,
      ia.transaction_id AS intake_linked_tx_id,
      pt2.period_id AS intake_linked_period_id
    FROM crm.r4_canonical_receipts cr
    LEFT JOIN crm.payment_transactions pt ON pt.id = cr.legacy_transaction_id
    LEFT JOIN crm.intake_v3_allocations ia ON ia.receipt_id = cr.intake_receipt_id
    LEFT JOIN crm.payment_transactions pt2 ON pt2.id = ia.transaction_id
    WHERE cr.verification_state = 'VERIFIED'
      AND NOT EXISTS (
        SELECT 1 FROM crm.r4_payment_allocations pa
        WHERE pa.canonical_receipt_id = cr.id AND NOT pa.is_reversal
      )
    ORDER BY cr.received_date, cr.id
  LOOP
    SELECT (
      (v_rec.legacy_transaction_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM crm.payment_corrections pc
        WHERE pc.receipt_id = v_rec.legacy_transaction_id AND pc.state = 'PENDING'
      ))
      OR
      (v_rec.intake_linked_tx_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM crm.payment_corrections pc
        WHERE pc.receipt_id = v_rec.intake_linked_tx_id AND pc.state = 'PENDING'
      ))
    ) INTO v_pending_corr;
    IF v_pending_corr THEN
      CONTINUE;
    END IF;

    SELECT rp.* INTO v_per
    FROM crm.r4_billing_periods rp
    WHERE rp.legacy_period_id = COALESCE(v_rec.direct_legacy_period_id, v_rec.intake_linked_period_id);
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    SELECT count(*) INTO v_member_cnt FROM jsonb_object_keys(v_per.member_snapshot);
    IF v_member_cnt <> 1 THEN
      CONTINUE;
    END IF;

    SELECT k::uuid INTO v_single_svc_id FROM jsonb_object_keys(v_per.member_snapshot) AS t(k) LIMIT 1;
    v_snap_amt := COALESCE((v_per.member_snapshot -> v_single_svc_id::text ->> 'amount')::numeric, 0);

    SELECT COALESCE(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
    INTO v_net_per_used
    FROM crm.r4_payment_allocations
    WHERE r4_period_id = v_per.id AND r4_service_id = v_single_svc_id;

    SELECT COALESCE(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
    INTO v_net_rec_used
    FROM crm.r4_payment_allocations
    WHERE canonical_receipt_id = v_rec.id;

    IF v_rec.canonical_amount <= (v_snap_amt - v_net_per_used)
       AND v_rec.canonical_amount <= (v_rec.canonical_amount - v_net_rec_used)
       AND v_rec.canonical_amount > 0 THEN
      v_alloc_actor := COALESCE(v_rec.verified_by, v_rec.created_by, v_actor);
      SELECT COALESCE(
        (SELECT r.role::text FROM crm.roles r WHERE r.user_id = v_alloc_actor AND r.role IN ('SUPER_ADMIN', 'ADMIN') ORDER BY CASE r.role WHEN 'SUPER_ADMIN' THEN 1 ELSE 2 END LIMIT 1),
        'SUPER_ADMIN'
      ) INTO v_alloc_role;

      INSERT INTO crm.r4_payment_allocations (
        canonical_receipt_id, r4_period_id, r4_service_id, amount,
        is_reversal, reverses_allocation_id, reason, allocated_by, allocated_role
      ) VALUES (
        v_rec.id, v_per.id, v_single_svc_id, v_rec.canonical_amount,
        false, NULL,
        'Unambiguous 1:1 service allocation migrated from legacy verified receipt',
        v_alloc_actor, v_alloc_role
      );
    END IF;
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 7. Unambiguous Service Developer Assignments (Independent of Payment Status)
  --    Never blindly copies project-level dev across sibling services;
  --    enforces ACTIVE service + role match while keeping work-start / Live
  --    payment gates intact in `crm.r4_require_service_live()`.
  -- -------------------------------------------------------------------------
  FOR v_rec IN
    SELECT
      pa.*,
      p.customer_id,
      CASE pa.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' WHEN 'MAJOR_DEV' THEN 'MAJOR' END AS target_cat
    FROM crm.project_assignments pa
    JOIN crm.projects p ON p.id = pa.project_id
    JOIN crm.roles r ON r.user_id = pa.assignee_id AND r.role = pa.role
    WHERE pa.role IN ('PRIMARY_DEV', 'MAJOR_DEV')
      AND pa.ended_at IS NULL
      AND p.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = p.customer_id)
    ORDER BY pa.assigned_at, pa.id
  LOOP
    SELECT count(*) INTO v_member_cnt
    FROM crm.r4_services rs
    WHERE rs.project_id = v_rec.project_id
      AND rs.category = v_rec.target_cat;

    IF v_member_cnt <> 1 THEN
      CONTINUE;
    END IF;

    SELECT * INTO v_svc
    FROM crm.r4_services rs
    WHERE rs.project_id = v_rec.project_id
      AND rs.category = v_rec.target_cat
      AND rs.state = 'ACTIVE';
    IF NOT FOUND THEN
      CONTINUE;
    END IF;

    v_dev_role := v_rec.role;
    INSERT INTO crm.r4_service_assignments (
      r4_service_id, role, assignee_id, assigned_by, assigned_at
    ) VALUES (
      v_svc.id,
      v_dev_role,
      v_rec.assignee_id,
      COALESCE(v_rec.assigned_by, v_actor),
      COALESCE(v_rec.assigned_at, now())
    )
    ON CONFLICT DO NOTHING;
  END LOOP;

  -- -------------------------------------------------------------------------
  -- 8. Post-Migration Reconciliation Assertion (Zero Double-Counting)
  -- -------------------------------------------------------------------------
  IF COALESCE((
    SELECT sum(cr.canonical_amount)
    FROM crm.r4_canonical_receipts cr
    WHERE cr.verification_state = 'VERIFIED'
  ), 0) <> 56580.00 THEN
    RAISE EXCEPTION 'R4D_CANONICAL_RECONCILIATION_MISMATCH: expected 56580.00';
  END IF;
END
$r4d_migrate$;

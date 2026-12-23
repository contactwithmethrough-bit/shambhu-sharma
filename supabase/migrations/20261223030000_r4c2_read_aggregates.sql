-- R4C.2 Additive Read-Only Aggregate RPCs for Option C Payment Management
-- Baseline Git HEAD: 10964e0 (R4A + R4B installed on staging kudegfuoyuvneflouozl)
-- Strictly additive READ-ONLY function. ZERO new tables, ZERO altered tables,
-- ZERO edits to R4A or R4B functions/triggers/rows.
-- Do NOT execute via `supabase db push` while schema_migrations drift exists.
-- Do NOT apply permanently until approved and validated in a rollback-only staging test.

DO $r4c2_baseline$
BEGIN
  IF to_regprocedure('public.da_crm_r4_foundation(text,text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: public.da_crm_r4_foundation';
  END IF;
  IF to_regprocedure('public.da_crm_r4_payments(text,text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: public.da_crm_r4_payments';
  END IF;
  IF to_regprocedure('crm.r4_canonical_cash_total()') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: crm.r4_canonical_cash_total';
  END IF;
  IF to_regprocedure('crm.r4b_service_period_balance(uuid,uuid)') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: crm.r4b_service_period_balance';
  END IF;
  IF to_regprocedure('crm.r4b_receipt_balance(uuid)') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: crm.r4b_receipt_balance';
  END IF;
  IF to_regprocedure('crm.r4_service_first_balance(uuid)') IS NULL THEN
    RAISE EXCEPTION 'R4C2_BASELINE_MISSING: crm.r4_service_first_balance';
  END IF;
END
$r4c2_baseline$;

CREATE FUNCTION public.da_crm_r4_payment_views(p_hash text, p_action text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
  v_is_admin boolean;
  v_is_rm boolean;
  v_is_dev boolean;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_from date;
  v_to date;
  v_search text;
  v_status text;
  v_ver_state text;
  v_src_type text;
  v_cust_id uuid;
  v_svc_id uuid;
  v_limit int;
  v_offset int;
  v_days int;
  v_include_overdue boolean;
  v_unalloc_only boolean;
  v_legacy_cash jsonb;
  v_r4_direct_verified numeric;
BEGIN
  IF p_action IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  v_is_admin := EXISTS (
    SELECT 1 FROM crm.roles WHERE user_id = u AND role IN ('ADMIN', 'SUPER_ADMIN')
  );
  v_is_rm := EXISTS (
    SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'RM'
  );
  v_is_dev := EXISTS (
    SELECT 1 FROM crm.roles WHERE user_id = u AND role IN ('PRIMARY_DEV', 'MAJOR_DEV')
  );

  v_limit := greatest(1, least(coalesce((p_data->>'limit')::int, 50), 100));
  v_offset := greatest(0, least(coalesce((p_data->>'offset')::int, 0), 1000000));
  v_search := lower(btrim(coalesce(p_data->>'search', '')));
  IF length(v_search) > 200 THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  -- =========================================================================
  -- 1. overview_summary (ADMIN / SUPER_ADMIN only, audit-mode permitted)
  -- Separates period-based verified collections from live outstanding balances.
  -- Prevents double-counting registered LEGACY_TX / INTAKE_V3 receipts and
  -- never counts allocations as additional received cash.
  -- =========================================================================
  IF p_action = 'overview_summary' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_to := coalesce(NULLIF(p_data->>'to_date', '')::date, v_today);
    v_from := coalesce(NULLIF(p_data->>'from_date', '')::date, (v_to - 29));
    IF v_from > v_to OR (v_to - v_from) > 366 THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    v_legacy_cash := crm.r4_canonical_cash_total();
    SELECT coalesce(sum(cr.canonical_amount), 0)
    INTO v_r4_direct_verified
    FROM crm.r4_canonical_receipts cr
    WHERE cr.source_type = 'R4_DIRECT'
      AND cr.verification_state = 'VERIFIED';

    RETURN jsonb_build_object(
      'as_of_date', v_today,
      'from_date', v_from,
      'to_date', v_to,
      'period_collection', (
        SELECT jsonb_build_object(
          'verified_receipt_count', count(*),
          'r4_direct_verified_total', coalesce(sum(cr.canonical_amount) FILTER (WHERE cr.source_type = 'R4_DIRECT'), 0),
          'registered_legacy_intake_verified_total', coalesce(sum(cr.canonical_amount) FILTER (WHERE cr.source_type IN ('LEGACY_TX', 'INTAKE_V3')), 0),
          'verified_received_total', coalesce(sum(cr.canonical_amount), 0)
        )
        FROM crm.r4_canonical_receipts cr
        WHERE cr.verification_state = 'VERIFIED'
          AND cr.received_date BETWEEN v_from AND v_to
      ),
      'canonical_cash_global', jsonb_build_object(
        'legacy_and_intake', v_legacy_cash,
        'r4_direct_verified_total', v_r4_direct_verified,
        'combined_non_double_counted_total', coalesce((v_legacy_cash->>'canonical_verified_total')::numeric, 0) + v_r4_direct_verified
      ),
      'current_balances', (
        WITH svc_periods AS (
          SELECT
            s.id AS service_id,
            coalesce(st.held, false) AS held,
            bp.effective_due_date,
            ((crm.r4b_service_period_balance(bp.id, s.id))->>'remaining')::numeric AS remaining
          FROM crm.r4_services s
          LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
          JOIN crm.r4_billing_periods bp ON bp.member_snapshot ? s.id::text
          WHERE NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
            AND s.state IN ('DRAFT', 'ACTIVE', 'PAUSED', 'NEEDS_REVIEW')
        )
        SELECT jsonb_build_object(
          'total_outstanding', coalesce(sum(remaining), 0),
          'overdue_total', coalesce(sum(remaining) FILTER (WHERE NOT held AND effective_due_date IS NOT NULL AND effective_due_date < v_today AND remaining > 0), 0),
          'due_today_total', coalesce(sum(remaining) FILTER (WHERE NOT held AND effective_due_date = v_today AND remaining > 0), 0)
        )
        FROM svc_periods
      ),
      'pending_verification', (
        SELECT jsonb_build_object(
          'count', count(*),
          'total', coalesce(sum(cr.canonical_amount), 0)
        )
        FROM crm.r4_canonical_receipts cr
        WHERE cr.verification_state = 'PENDING'
      ),
      'unallocated_verified', (
        WITH rec_bal AS (
          SELECT ((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric AS rem
          FROM crm.r4_canonical_receipts cr
          WHERE cr.verification_state = 'VERIFIED'
        )
        SELECT jsonb_build_object(
          'count', count(*) FILTER (WHERE rem > 0),
          'total', coalesce(sum(rem) FILTER (WHERE rem > 0), 0)
        )
        FROM rec_bal
      ),
      'collection_trend', coalesce((
        SELECT jsonb_agg(jsonb_build_object('date', t.d, 'verified_amount', t.amt) ORDER BY t.d)
        FROM (
          SELECT cr.received_date AS d, sum(cr.canonical_amount) AS amt
          FROM crm.r4_canonical_receipts cr
          WHERE cr.verification_state = 'VERIFIED'
            AND cr.received_date BETWEEN v_from AND v_to
          GROUP BY cr.received_date
        ) t
      ), '[]'::jsonb),
      'email_dispatch_enabled', coalesce((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false)
    );

  -- =========================================================================
  -- 2. customers_billing_list (ADMIN / SUPER_ADMIN only)
  -- =========================================================================
  ELSIF p_action = 'customers_billing_list' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_status := lower(coalesce(NULLIF(p_data->>'status', ''), 'all'));
    IF v_status NOT IN ('all', 'paid', 'partial', 'unpaid', 'overdue', 'pending_verify') THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    RETURN (
      WITH cust_base AS (
        SELECT c.id, c.display_name, c.business_name
        FROM crm.customers c
        WHERE NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = c.id)
          AND EXISTS (SELECT 1 FROM crm.r4_services s WHERE s.customer_id = c.id)
          AND (v_search = '' OR strpos(lower(concat_ws(' ', c.display_name, c.business_name, c.id::text)), v_search) > 0)
      ),
      svc_agg AS (
        SELECT
          s.customer_id,
          count(*) AS total_services,
          count(*) FILTER (WHERE s.state = 'ACTIVE') AS active_services
        FROM crm.r4_services s
        GROUP BY s.customer_id
      ),
      per_agg AS (
        SELECT
          s.customer_id,
          coalesce(sum((bal.j->>'fee')::numeric), 0) AS billed,
          coalesce(sum((bal.j->>'received')::numeric), 0) AS allocated,
          coalesce(sum((bal.j->>'remaining')::numeric), 0) AS outstanding,
          coalesce(sum((bal.j->>'remaining')::numeric) FILTER (
            WHERE NOT coalesce(st.held, false)
              AND bp.effective_due_date IS NOT NULL
              AND bp.effective_due_date < v_today
              AND (bal.j->>'remaining')::numeric > 0
          ), 0) AS overdue
        FROM crm.r4_services s
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        JOIN crm.r4_billing_periods bp ON bp.member_snapshot ? s.id::text
        CROSS JOIN LATERAL (SELECT crm.r4b_service_period_balance(bp.id, s.id) AS j) bal
        GROUP BY s.customer_id
      ),
      rec_agg AS (
        SELECT
          cr.customer_id,
          coalesce(sum(cr.canonical_amount) FILTER (WHERE cr.verification_state = 'VERIFIED'), 0) AS verified_received,
          coalesce(sum(((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric) FILTER (WHERE cr.verification_state = 'VERIFIED'), 0) AS unallocated,
          count(*) FILTER (WHERE cr.verification_state = 'PENDING') AS pending_count,
          coalesce(sum(cr.canonical_amount) FILTER (WHERE cr.verification_state = 'PENDING'), 0) AS pending_total
        FROM crm.r4_canonical_receipts cr
        GROUP BY cr.customer_id
      ),
      merged AS (
        SELECT
          cb.id AS customer_id,
          cb.display_name,
          cb.business_name,
          coalesce(sa.total_services, 0) AS total_services,
          coalesce(sa.active_services, 0) AS active_services,
          coalesce(pa.billed, 0) AS billed,
          coalesce(ra.verified_received, 0) AS verified_received,
          coalesce(pa.allocated, 0) AS allocated,
          coalesce(ra.unallocated, 0) AS unallocated,
          coalesce(pa.outstanding, 0) AS outstanding,
          coalesce(pa.overdue, 0) AS overdue,
          coalesce(ra.pending_count, 0) AS pending_count,
          coalesce(ra.pending_total, 0) AS pending_total,
          CASE
            WHEN coalesce(pa.overdue, 0) > 0 THEN 'overdue'
            WHEN coalesce(pa.outstanding, 0) > 0 AND coalesce(pa.allocated, 0) > 0 THEN 'partial'
            WHEN coalesce(pa.outstanding, 0) > 0 THEN 'unpaid'
            ELSE 'paid'
          END AS payment_status
        FROM cust_base cb
        LEFT JOIN svc_agg sa ON sa.customer_id = cb.id
        LEFT JOIN per_agg pa ON pa.customer_id = cb.id
        LEFT JOIN rec_agg ra ON ra.customer_id = cb.id
      ),
      filtered AS (
        SELECT * FROM merged
        WHERE v_status = 'all'
          OR (v_status = 'pending_verify' AND pending_count > 0)
          OR (v_status <> 'pending_verify' AND payment_status = v_status)
      )
      SELECT jsonb_build_object(
        'rows', coalesce((
          SELECT jsonb_agg(to_jsonb(x) ORDER BY x.overdue DESC, x.outstanding DESC, x.display_name, x.customer_id)
          FROM (SELECT * FROM filtered ORDER BY overdue DESC, outstanding DESC, display_name, customer_id LIMIT v_limit OFFSET v_offset) x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM filtered),
        'limit', v_limit,
        'offset', v_offset
      )
    );

  -- =========================================================================
  -- 3. receipts_list (ADMIN / SUPER_ADMIN only — zero raw bank account numbers)
  -- =========================================================================
  ELSIF p_action = 'receipts_list' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_cust_id := NULLIF(p_data->>'customer_id', '')::uuid;
    v_ver_state := NULLIF(upper(p_data->>'verification_state'), '');
    v_src_type := NULLIF(upper(p_data->>'source_type'), '');
    v_from := NULLIF(p_data->>'from_date', '')::date;
    v_to := NULLIF(p_data->>'to_date', '')::date;
    v_unalloc_only := coalesce((p_data->>'unallocated_only')::boolean, false);
    IF v_ver_state IS NOT NULL AND v_ver_state NOT IN ('PENDING', 'VERIFIED', 'VOID') THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    IF v_src_type IS NOT NULL AND v_src_type NOT IN ('R4_DIRECT', 'LEGACY_TX', 'INTAKE_V3') THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    IF v_from IS NOT NULL AND v_to IS NOT NULL AND v_from > v_to THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    RETURN (
      WITH matched AS (
        SELECT
          cr.id AS canonical_receipt_id,
          cr.customer_id,
          c.display_name AS customer_name,
          c.business_name,
          cr.source_type,
          cr.canonical_amount,
          cr.received_date,
          cr.verification_state,
          cr.verified_at,
          d.gst_type,
          d.taxable_amount,
          d.gst_amount,
          d.payment_method,
          d.transaction_ref,
          d.receiving_account_id,
          ra.code AS receiving_account_code,
          ra.label AS receiving_account_label,
          (d.proof_ref IS NOT NULL) AS has_proof,
          d.proof_provider,
          d.proof_mime,
          crm.r4b_receipt_balance(cr.id) AS balance,
          EXISTS (
            SELECT 1 FROM crm.r4_payment_corrections pc
            WHERE pc.canonical_receipt_id = cr.id AND pc.state = 'PENDING'
          ) AS has_pending_correction,
          cr.created_at
        FROM crm.r4_canonical_receipts cr
        JOIN crm.customers c ON c.id = cr.customer_id
        LEFT JOIN crm.r4_receipt_details d ON d.canonical_receipt_id = cr.id
        LEFT JOIN crm.r4_receiving_accounts ra ON ra.id = d.receiving_account_id
        WHERE NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers del WHERE del.customer_id = cr.customer_id)
          AND (v_cust_id IS NULL OR cr.customer_id = v_cust_id)
          AND (v_ver_state IS NULL OR cr.verification_state = v_ver_state)
          AND (v_src_type IS NULL OR cr.source_type = v_src_type)
          AND (v_from IS NULL OR cr.received_date >= v_from)
          AND (v_to IS NULL OR cr.received_date <= v_to)
          AND (NOT v_unalloc_only OR (cr.verification_state = 'VERIFIED' AND ((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric > 0))
          AND (v_search = '' OR strpos(lower(concat_ws(' ', c.display_name, c.business_name, d.transaction_ref, cr.reference, cr.id::text)), v_search) > 0)
      )
      SELECT jsonb_build_object(
        'rows', coalesce((
          SELECT jsonb_agg(to_jsonb(x) ORDER BY x.received_date DESC, x.created_at DESC, x.canonical_receipt_id)
          FROM (SELECT * FROM matched ORDER BY received_date DESC, created_at DESC, canonical_receipt_id LIMIT v_limit OFFSET v_offset) x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM matched),
        'limit', v_limit,
        'offset', v_offset
      )
    );

  -- =========================================================================
  -- 4. list_upcoming_renewals (ADMIN / SUPER_ADMIN / assigned RM)
  -- =========================================================================
  ELSIF p_action = 'list_upcoming_renewals' THEN
    IF NOT v_is_admin AND NOT v_is_rm THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_days := greatest(1, least(coalesce((p_data->>'days_ahead')::int, 30), 180));
    v_include_overdue := coalesce((p_data->>'include_overdue')::boolean, true);
    v_cust_id := NULLIF(p_data->>'customer_id', '')::uuid;

    RETURN (
      WITH renewals AS (
        SELECT
          s.id AS r4_service_id,
          s.short_code,
          s.customer_id,
          c.display_name AS customer_name,
          c.business_name,
          s.instance_label,
          s.state AS service_state,
          s.agreed_amount,
          s.next_month_amount,
          s.fee_effective_month,
          coalesce(st.held, false) AS held,
          rt.current_month,
          rt.next_due_date,
          pkg.id AS package_id,
          pkg.package_code,
          pkg.mode AS package_mode,
          (SELECT sp.promise_date FROM crm.r4_service_promises sp
           WHERE sp.r4_service_id = s.id AND sp.status = 'ACTIVE'
           ORDER BY sp.created_at DESC LIMIT 1) AS active_promise_date,
          (SELECT crm.r4b_service_period_balance(bp.id, s.id)
           FROM crm.r4_billing_periods bp
           WHERE bp.member_snapshot ? s.id::text
           ORDER BY bp.sequence_no DESC LIMIT 1) AS latest_period_balance
        FROM crm.r4_services s
        JOIN crm.customers c ON c.id = s.customer_id
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
        LEFT JOIN crm.r4_package_members pm ON pm.r4_service_id = s.id AND pm.removed_at IS NULL
        LEFT JOIN crm.r4_billing_packages pkg ON pkg.id = pm.package_id
        WHERE s.billing_type = 'MONTHLY'
          AND s.state IN ('ACTIVE', 'PAUSED', 'DRAFT')
          AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
          AND (v_cust_id IS NULL OR s.customer_id = v_cust_id)
          AND (v_is_admin OR EXISTS (SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id = s.customer_id AND rm.rm_user_id = u))
          AND (rt.next_due_date IS NULL
               OR rt.next_due_date <= (v_today + v_days)
               OR (v_include_overdue AND rt.next_due_date < v_today))
          AND (v_search = '' OR strpos(lower(concat_ws(' ', c.display_name, c.business_name, s.short_code, s.instance_label)), v_search) > 0)
      )
      SELECT jsonb_build_object(
        'rows', coalesce((
          SELECT jsonb_agg(to_jsonb(x) ORDER BY x.next_due_date NULLS LAST, x.short_code)
          FROM (SELECT * FROM renewals ORDER BY next_due_date NULLS LAST, short_code LIMIT v_limit OFFSET v_offset) x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM renewals),
        'limit', v_limit,
        'offset', v_offset
      )
    );

  -- =========================================================================
  -- 5. promises_list (ADMIN / SUPER_ADMIN / assigned RM)
  -- =========================================================================
  ELSIF p_action = 'promises_list' THEN
    IF NOT v_is_admin AND NOT v_is_rm THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_status := NULLIF(upper(p_data->>'status'), '');
    v_cust_id := NULLIF(p_data->>'customer_id', '')::uuid;
    v_svc_id := NULLIF(p_data->>'r4_service_id', '')::uuid;
    IF v_status IS NOT NULL AND v_status NOT IN ('ACTIVE', 'FULFILLED', 'SUPERSEDED', 'BROKEN', 'CANCELLED') THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    RETURN (
      WITH plist AS (
        SELECT
          sp.id,
          sp.r4_service_id,
          s.short_code,
          s.instance_label,
          s.customer_id,
          c.display_name AS customer_name,
          c.business_name,
          sp.r4_period_id,
          bp.sequence_no,
          bp.effective_due_date AS original_due_date,
          ((crm.r4b_service_period_balance(sp.r4_period_id, sp.r4_service_id))->>'remaining')::numeric AS remaining_balance,
          sp.promise_date,
          sp.promise_kind,
          sp.status,
          sp.reason,
          sp.created_by,
          pr.full_name AS created_by_name,
          sp.created_role,
          sp.created_at,
          sp.closed_at
        FROM crm.r4_service_promises sp
        JOIN crm.r4_services s ON s.id = sp.r4_service_id
        JOIN crm.customers c ON c.id = s.customer_id
        JOIN crm.r4_billing_periods bp ON bp.id = sp.r4_period_id
        LEFT JOIN crm.profiles pr ON pr.id = sp.created_by
        WHERE NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
          AND (v_status IS NULL OR sp.status = v_status)
          AND (v_cust_id IS NULL OR s.customer_id = v_cust_id)
          AND (v_svc_id IS NULL OR sp.r4_service_id = v_svc_id)
          AND (v_is_admin OR EXISTS (SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id = s.customer_id AND rm.rm_user_id = u))
      )
      SELECT jsonb_build_object(
        'rows', coalesce((
          SELECT jsonb_agg(to_jsonb(x) ORDER BY x.promise_date, x.created_at DESC)
          FROM (SELECT * FROM plist ORDER BY promise_date, created_at DESC LIMIT v_limit OFFSET v_offset) x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM plist),
        'limit', v_limit,
        'offset', v_offset
      )
    );

  -- =========================================================================
  -- 6. service_reminder_read (ADMIN / SUPER_ADMIN / assigned RM — email OFF)
  -- =========================================================================
  ELSIF p_action = 'service_reminder_read' THEN
    v_svc_id := NULLIF(p_data->>'r4_service_id', '')::uuid;
    IF v_svc_id IS NULL THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    IF NOT v_is_admin AND NOT (v_is_rm AND crm.r4_service_access(u, v_svc_id, 'rm')) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    RETURN (
      SELECT jsonb_build_object(
        'r4_service_id', v_svc_id,
        'configured', (sr.r4_service_id IS NOT NULL),
        'paused', coalesce(sr.paused, false),
        'before_days', sr.before_days,
        'on_due', coalesce(sr.on_due, true),
        'after_days', sr.after_days,
        'channel', coalesce(sr.channel, 'EMAIL'),
        'revision', coalesce(sr.revision, 0),
        'email_dispatch_enabled', coalesce((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false)
      )
      FROM (SELECT v_svc_id AS id) k
      LEFT JOIN crm.r4_service_reminders sr ON sr.r4_service_id = k.id
    );

  -- =========================================================================
  -- 7. developer_services_list (Strictly ZERO billing amounts/proofs/UTRs)
  -- =========================================================================
  ELSIF p_action = 'developer_services_list' THEN
    IF NOT v_is_dev AND NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    RETURN (
      WITH devs AS (
        SELECT
          s.id AS r4_service_id,
          s.short_code,
          s.customer_id,
          c.display_name AS customer_name,
          c.business_name,
          s.instance_label,
          s.category,
          s.state,
          ((crm.r4_service_first_balance(s.id))->>'received')::numeric > 0 AS advance_verified,
          ((crm.r4_service_first_balance(s.id))->>'fee')::numeric > 0
            AND ((crm.r4_service_first_balance(s.id))->>'remaining')::numeric = 0 AS full_first_paid,
          (st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL) AS first_live_approved,
          st.original_live,
          coalesce(st.held, false) AS held,
          coalesce(st.resume_authorized, false) AS resume_authorized,
          s.version
        FROM crm.r4_services s
        JOIN crm.customers c ON c.id = s.customer_id
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        WHERE s.state = 'ACTIVE'
          AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
          AND (
            v_is_admin
            OR EXISTS (
              SELECT 1 FROM crm.r4_service_assignments a
              JOIN crm.roles r ON r.user_id = u AND r.role = a.role
              WHERE a.r4_service_id = s.id AND a.assignee_id = u AND a.ended_at IS NULL
            )
          )
      )
      SELECT jsonb_build_object(
        'rows', coalesce((
          SELECT jsonb_agg(to_jsonb(x) ORDER BY x.short_code)
          FROM (SELECT * FROM devs ORDER BY short_code LIMIT v_limit OFFSET v_offset) x
        ), '[]'::jsonb),
        'total', (SELECT count(*) FROM devs),
        'limit', v_limit,
        'offset', v_offset
      )
    );

  ELSE
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE = '22023';
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION public.da_crm_r4_payment_views(text, text, jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_r4_payment_views(text, text, jsonb) TO service_role;

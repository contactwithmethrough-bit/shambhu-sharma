-- ============================================================================
-- Digital Adbird CRM — R5.1 Complete Workspace, Refunds, Handover & Role Panels
-- Migration: 20261224020000_r51_complete_operations.sql
-- Target: Staging Supabase PostgreSQL 17.12 (kudegfuoyuvneflouozl)
--
-- SAFETY CONTRACT:
--   * Strictly additive over R4A–R4D & R5 (20261224010000).
--   * Zero destructive drops/deletes on financial or customer history.
--   * Preserves all existing legitimate receipts, allocations & services.
--   * External email/WhatsApp dispatch remains strictly FALSE.
-- ============================================================================

DO $r51_baseline$
BEGIN
  IF to_regprocedure('public.da_crm_r5_operations(text,text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'R51_BASELINE_MISSING: 20261224010000_r5_unified_operations must be installed first';
  END IF;
END
$r51_baseline$;

-- ---------------------------------------------------------------------------
-- 1. Additive R5.1 Columns (Refund accounts/proof, Major dates/design, Primary stages, Creative edit)
-- ---------------------------------------------------------------------------
ALTER TABLE crm.r4_payment_refunds
  ADD COLUMN IF NOT EXISTS refund_account_id uuid REFERENCES crm.r4_receiving_accounts(id) ON DELETE RESTRICT,
  ADD COLUMN IF NOT EXISTS refund_account_label text,
  ADD COLUMN IF NOT EXISTS refund_proof_provider text CHECK (refund_proof_provider IS NULL OR refund_proof_provider IN ('EXTERNAL_HTTPS', 'SUPABASE_STORAGE', 'DRIVE_LINK')),
  ADD COLUMN IF NOT EXISTS refund_proof_ref text CHECK (refund_proof_ref IS NULL OR length(btrim(refund_proof_ref)) BETWEEN 1 AND 1000),
  ADD COLUMN IF NOT EXISTS refund_proof_mime text CHECK (refund_proof_mime IS NULL OR refund_proof_mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  ADD COLUMN IF NOT EXISTS refund_proof_sha256 text CHECK (refund_proof_sha256 IS NULL OR refund_proof_sha256 ~ '^[a-f0-9]{64}$');

ALTER TABLE crm.r4_service_state
  ADD COLUMN IF NOT EXISTS primary_work_stage text CHECK (primary_work_stage IS NULL OR length(btrim(primary_work_stage)) BETWEEN 1 AND 120),
  ADD COLUMN IF NOT EXISTS work_stage_updated_by uuid REFERENCES crm.profiles(id),
  ADD COLUMN IF NOT EXISTS work_stage_updated_at timestamptz;

ALTER TABLE crm.r4_service_creatives
  ADD COLUMN IF NOT EXISTS remarks text CHECK (remarks IS NULL OR length(remarks) <= 1000);

ALTER TABLE crm.r4_major_work
  ADD COLUMN IF NOT EXISTS starting_date date,
  ADD COLUMN IF NOT EXISTS delivery_deadline date,
  ADD COLUMN IF NOT EXISTS design_preview_url text CHECK (design_preview_url IS NULL OR design_preview_url ~ '^https?://');

-- ---------------------------------------------------------------------------
-- 2. Balance Helper Update (Explicit agreed > original handling, period details)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION crm.r5_service_balance(p_service_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH svc AS (
    SELECT s.*, coalesce(st.held, false) AS held, st.original_live, rt.next_due_date, rt.current_month
    FROM crm.r4_services s
    LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
    LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
    WHERE s.id = p_service_id
  ),
  periods_agg AS (
    SELECT coalesce(sum((bp.member_snapshot -> p_service_id::text ->> 'amount')::numeric), 0) AS total_billed
    FROM crm.r4_billing_periods bp
    WHERE bp.member_snapshot ? p_service_id::text
  ),
  allocs AS (
    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) AS gross_collected
    FROM crm.r4_payment_allocations pa
    JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
    WHERE pa.r4_service_id = p_service_id
      AND cr.verification_state = 'VERIFIED'
  ),
  refs AS (
    SELECT coalesce(sum(ra.amount), 0) AS refunded_amount
    FROM crm.r4_refund_allocations ra
    WHERE ra.r4_service_id = p_service_id
  )
  SELECT jsonb_build_object(
    'r4_service_id', s.id,
    'original_service_amount', s.original_service_amount,
    'agreed_amount', s.agreed_amount,
    'price_above_original', (s.original_service_amount IS NOT NULL AND s.agreed_amount IS NOT NULL AND s.agreed_amount > s.original_service_amount),
    'discount_amount', CASE
      WHEN s.original_service_amount IS NOT NULL AND s.agreed_amount IS NOT NULL AND s.original_service_amount > s.agreed_amount
        THEN round(s.original_service_amount - s.agreed_amount, 2)
      ELSE NULL
    END,
    'discount_pct', CASE
      WHEN s.original_service_amount IS NOT NULL AND s.original_service_amount > 0 AND s.agreed_amount IS NOT NULL AND s.original_service_amount > s.agreed_amount
        THEN round(((s.original_service_amount - s.agreed_amount) / s.original_service_amount) * 100.0, 2)
      ELSE NULL
    END,
    'fee', coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0),
    'gross_collected', a.gross_collected,
    'refunded_amount', r.refunded_amount,
    'net_collected', greatest(a.gross_collected - r.refunded_amount, 0),
    'raw_remaining', greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0),
    'waived', s.waived_remaining_due OR s.state = 'CLOSED',
    'waived_amount', CASE
      WHEN s.waived_remaining_due OR s.state = 'CLOSED'
        THEN greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0)
      ELSE 0
    END,
    'remaining', CASE
      WHEN s.waived_remaining_due OR s.state = 'CLOSED' THEN 0
      ELSE greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0)
    END,
    'advance_verified', (a.gross_collected - r.refunded_amount) > 0,
    'held', s.held,
    'state', s.state,
    'original_live', s.original_live,
    'next_due_date', CASE WHEN s.state = 'CLOSED' OR s.held THEN NULL ELSE s.next_due_date END,
    'current_month', coalesce(s.current_month, 1)
  )
  FROM svc s, periods_agg p, allocs a, refs r;
$fn$;

REVOKE ALL ON FUNCTION crm.r5_service_balance(uuid) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Upgraded Unified RPC: public.da_crm_r5_operations(p_hash, p_action, p_data)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.da_crm_r5_operations(p_hash text, p_action text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
  v_admin_role text;
  v_is_admin boolean;
  v_is_rm boolean;
  v_is_primary_dev boolean;
  v_is_major_dev boolean;
  v_actor_name text;
  v_actor_role text;
  v_session_write boolean;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;

  -- Idempotency
  v_idem_key text;
  v_payload_hash text;
  v_idem_row crm.r4_idempotency_keys%ROWTYPE;

  -- Working variables
  v_cust_id uuid;
  v_cust crm.customers%ROWTYPE;
  v_proj_id uuid;
  v_svc_id uuid;
  v_svc crm.r4_services%ROWTYPE;
  v_st crm.r4_service_state%ROWTYPE;
  v_rt crm.r4_service_renewal_terms%ROWTYPE;
  v_rec_id uuid;
  v_rec crm.r4_canonical_receipts%ROWTYPE;
  v_det crm.r4_receipt_details%ROWTYPE;
  v_acct_id uuid;
  v_acct crm.r4_receiving_accounts%ROWTYPE;
  v_pkg crm.r4_billing_packages%ROWTYPE;
  v_per_id uuid;
  v_per crm.r4_billing_periods%ROWTYPE;
  v_refund_id uuid;
  v_note_id uuid;
  v_note crm.r4_service_notes%ROWTYPE;
  v_creative_id uuid;
  v_creative crm.r4_service_creatives%ROWTYPE;
  v_asg_id uuid;
  v_item jsonb;
  v_alloc jsonb;
  v_amt numeric;
  v_orig_amt numeric;
  v_sum numeric;
  v_refund_amt numeric;
  v_gross_amt numeric;
  v_prev_refunds numeric;
  v_net_avail numeric;
  v_alloc_used numeric;
  v_date date;
  v_why text;
  v_dest text;
  v_url text;
  v_file_id text;
  v_cat uuid;
  v_cat_row crm.service_catalog%ROWTYPE;
  v_billing_kind text;
  v_seq int;
  v_role crm.role;
  v_who uuid;
  v_prev_dev uuid;
  v_prev_rm uuid;
  v_rm_id uuid;
  v_mode text;
  v_cycle_no int;
  v_stop_confirmed boolean;
  v_waive boolean;
  v_post_status text;
  v_out jsonb;
  v_read_only boolean;
  v_cycle_start date;
  v_service_ids uuid[] := ARRAY[]::uuid[];
  v_svc_map jsonb := '{}'::jsonb;
  v_bank_checked boolean;
  v_before jsonb;
  v_has_monthly boolean := false;
  v_has_one_time boolean := false;
BEGIN
  IF p_action IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'SUPER_ADMIN') THEN 'SUPER_ADMIN'
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'ADMIN') THEN 'ADMIN'
  END INTO v_admin_role;
  v_is_admin := v_admin_role IS NOT NULL;
  v_is_rm := EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'RM');
  v_is_primary_dev := EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'PRIMARY_DEV');
  v_is_major_dev := EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'MAJOR_DEV');

  SELECT full_name INTO v_actor_name FROM crm.profiles WHERE id = u;
  v_actor_role := coalesce(
    v_admin_role,
    CASE
      WHEN v_is_rm THEN 'RM'
      WHEN v_is_primary_dev THEN 'PRIMARY_DEV'
      WHEN v_is_major_dev THEN 'MAJOR_DEV'
      ELSE 'CUSTOMER'
    END
  );

  IF EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'CUSTOMER')
     AND NOT v_is_admin AND NOT v_is_rm AND NOT v_is_primary_dev AND NOT v_is_major_dev THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  v_read_only := p_action IN (
    'customer_workspace', 'notifications_list', 'developer_dashboard', 'rm_dashboard', 'accounts_public'
  );
  v_session_write := EXISTS (
    SELECT 1 FROM crm.sessions
    WHERE token_hash = p_hash AND user_id = u AND expires_at > now() AND NOT audit_mode
  );
  IF NOT v_read_only AND NOT v_session_write THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF NOT v_read_only AND NULLIF(btrim(coalesce(p_data->>'idempotency_key', '')), '') IS NOT NULL THEN
    v_idem_key := btrim(p_data->>'idempotency_key');
    IF length(v_idem_key) NOT BETWEEN 8 AND 128 THEN
      RAISE EXCEPTION 'R4B_INVALID_IDEMPOTENCY_KEY' USING ERRCODE = '22023';
    END IF;
    v_payload_hash := md5((p_data - 'view')::text);
    PERFORM pg_advisory_xact_lock(hashtextextended('r5_idem:' || p_action || ':' || v_idem_key, 0));
    SELECT * INTO v_idem_row FROM crm.r4_idempotency_keys
    WHERE action = 'r5:' || p_action AND idempotency_key = v_idem_key;
    IF FOUND THEN
      IF v_idem_row.actor_id <> u OR v_idem_row.payload_hash <> v_payload_hash THEN
        RAISE EXCEPTION 'R4B_IDEMPOTENCY_CONFLICT' USING ERRCODE = '40001';
      END IF;
      RETURN v_idem_row.response || jsonb_build_object('idempotent_replay', true);
    END IF;
  END IF;

  -- =========================================================================
  -- READ: accounts_public (configured active receiving accounts for form dropdown)
  -- =========================================================================
  IF p_action = 'accounts_public' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    RETURN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', a.id, 'code', a.code, 'label', a.label, 'account_type', a.account_type, 'gst_default', a.gst_default
      ) ORDER BY a.label)
      FROM crm.r4_receiving_accounts a WHERE a.active
    ), '[]'::jsonb);

  -- =========================================================================
  -- READ: developer_dashboard (strictly scoped to active assigned services, zero financials)
  -- =========================================================================
  ELSIF p_action = 'developer_dashboard' THEN
    IF NOT (v_is_primary_dev OR v_is_major_dev OR v_is_admin) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object(
      'services', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'r4_service_id', s.id,
          'customer_id', s.customer_id,
          'project_id', s.project_id,
          'customer_name', c.display_name,
          'business_name', c.business_name,
          'project_code', (SELECT short_code FROM crm.projects p WHERE p.customer_id = s.customer_id AND p.deleted_at IS NULL ORDER BY p.created_at LIMIT 1),
          'short_code', s.short_code,
          'instance_label', s.instance_label,
          'category', s.category,
          'state', s.state,
          'assigned_at', a.assigned_at,
          'assigned_role', a.role,
          'rm_name', (SELECT pr.full_name FROM crm.r4_customer_rm rm JOIN crm.profiles pr ON pr.id = rm.rm_user_id WHERE rm.customer_id = s.customer_id),
          'work_stage', coalesce(st.primary_work_stage, (SELECT mw.work_stage FROM crm.r4_major_work mw WHERE mw.r4_service_id = s.id)),
          'design_approval', (SELECT mw.design_approval FROM crm.r4_major_work mw WHERE mw.r4_service_id = s.id),
          'original_live', st.original_live,
          'held', coalesce(st.held, false),
          'advance_verified', ((crm.r5_service_balance(s.id)->>'advance_verified')::boolean),
          'full_first_paid', coalesce((crm.r5_service_balance(s.id)->>'remaining')::numeric, 1) = 0,
          'first_live_approved', st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL,
          'active_cycle', (SELECT to_jsonb(cc) FROM crm.r4_campaign_cycles cc WHERE cc.r4_service_id = s.id AND cc.end_date IS NULL ORDER BY cc.cycle_no DESC LIMIT 1),
          'running_days', coalesce(
            (SELECT GREATEST(0, v_today - cc.start_date) FROM crm.r4_campaign_cycles cc WHERE cc.r4_service_id = s.id AND cc.end_date IS NULL ORDER BY cc.cycle_no DESC LIMIT 1),
            CASE WHEN st.original_live IS NOT NULL THEN GREATEST(0, v_today - st.original_live) ELSE 0 END
          )
        ) ORDER BY c.display_name, s.short_code)
        FROM crm.r4_service_assignments a
        JOIN crm.r4_services s ON s.id = a.r4_service_id
        JOIN crm.customers c ON c.id = s.customer_id
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        WHERE a.ended_at IS NULL
          AND a.assignee_id = u
          AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
      ), '[]'::jsonb),
      'closed_notices', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', nf.id, 'customer_id', nf.customer_id, 'r4_service_id', nf.r4_service_id,
          'title', nf.title, 'body', nf.body, 'read_at', nf.read_at, 'created_at', nf.created_at
        ) ORDER BY nf.created_at DESC)
        FROM crm.r4_notifications nf
        WHERE nf.recipient_id = u AND nf.event_type IN ('SERVICE_CLOSED', 'ASSIGNMENT_REVOKED')
        LIMIT 20
      ), '[]'::jsonb)
    );

  -- =========================================================================
  -- READ: rm_dashboard (strictly scoped to caller's assigned RM customers)
  -- =========================================================================
  ELSIF p_action = 'rm_dashboard' THEN
    IF NOT (v_is_rm OR v_is_admin) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    RETURN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'customer_id', c.id,
        'display_name', c.display_name,
        'business_name', c.business_name,
        'project_id', (SELECT id FROM crm.projects p WHERE p.customer_id = c.id AND p.deleted_at IS NULL ORDER BY p.created_at LIMIT 1),
        'project_code', (SELECT short_code FROM crm.projects p WHERE p.customer_id = c.id AND p.deleted_at IS NULL ORDER BY p.created_at LIMIT 1),
        'services', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', s.id, 'short_code', s.short_code, 'instance_label', s.instance_label,
            'category', s.category, 'state', s.state,
            'developer_name', (SELECT pr.full_name FROM crm.r4_service_assignments a JOIN crm.profiles pr ON pr.id = a.assignee_id WHERE a.r4_service_id = s.id AND a.ended_at IS NULL ORDER BY a.assigned_at DESC LIMIT 1),
            'original_live', st.original_live,
            'work_stage', coalesce(st.primary_work_stage, (SELECT mw.work_stage FROM crm.r4_major_work mw WHERE mw.r4_service_id = s.id)),
            'design_approval', (SELECT mw.design_approval FROM crm.r4_major_work mw WHERE mw.r4_service_id = s.id),
            'running_days', CASE WHEN st.original_live IS NOT NULL THEN GREATEST(0, v_today - st.original_live) ELSE 0 END
          ) ORDER BY s.category, s.short_code)
          FROM crm.r4_services s
          LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
          WHERE s.customer_id = c.id
        ), '[]'::jsonb)
      ) ORDER BY c.display_name)
      FROM crm.r4_customer_rm rm
      JOIN crm.customers c ON c.id = rm.customer_id
      WHERE (v_is_admin OR rm.rm_user_id = u)
        AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = c.id)
    ), '[]'::jsonb);

  -- =========================================================================
  -- READ: customer_workspace (unified role-isolated customer workspace bundle)
  -- =========================================================================
  ELSIF p_action = 'customer_workspace' THEN
    v_cust_id := (p_data->>'customer_id')::uuid;
    SELECT * INTO v_cust FROM crm.customers WHERE id = v_cust_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023'; END IF;

    IF NOT v_is_admin THEN
      IF v_is_rm AND EXISTS (SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id = v_cust_id AND rm.rm_user_id = u) THEN
        NULL;
      ELSIF (v_is_primary_dev OR v_is_major_dev) AND EXISTS (
        SELECT 1 FROM crm.r4_service_assignments a
        JOIN crm.r4_services s ON s.id = a.r4_service_id
        WHERE s.customer_id = v_cust_id AND a.assignee_id = u AND a.ended_at IS NULL
      ) THEN
        NULL;
      ELSE
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
      END IF;
    END IF;

    v_mode := CASE
      WHEN v_is_admin THEN 'ADMIN'
      WHEN v_is_rm THEN 'RM'
      ELSE 'DEV'
    END;

    RETURN jsonb_build_object(
      'customer_id', v_cust_id,
      'project_code', (SELECT short_code FROM crm.projects p WHERE p.customer_id = v_cust_id AND p.deleted_at IS NULL ORDER BY p.created_at LIMIT 1),
      'view_role', v_mode,
      'lifecycle', coalesce((
        SELECT jsonb_build_object(
          'lifecycle_state', cl.lifecycle_state,
          'closed_at', cl.closed_at,
          'closure_reason', cl.closure_reason
        ) FROM crm.r4_customer_lifecycle cl WHERE cl.customer_id = v_cust_id
      ), jsonb_build_object('lifecycle_state', 'ACTIVE', 'closed_at', NULL, 'closure_reason', NULL)),
      'common_rm', (
        SELECT jsonb_build_object('rm_user_id', rm.rm_user_id, 'name', p.full_name, 'assigned_at', rm.assigned_at)
        FROM crm.r4_customer_rm rm JOIN crm.profiles p ON p.id = rm.rm_user_id
        WHERE rm.customer_id = v_cust_id
      ),
      'rm_history', CASE WHEN v_mode IN ('ADMIN', 'RM') THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', h.id,
          'previous_rm', (SELECT full_name FROM crm.profiles WHERE id = h.previous_rm_id),
          'new_rm', (SELECT full_name FROM crm.profiles WHERE id = h.new_rm_id),
          'reason', h.reason,
          'changed_at', h.changed_at
        ) ORDER BY h.changed_at DESC)
        FROM crm.r4_customer_rm_history h WHERE h.customer_id = v_cust_id
      ), '[]'::jsonb) ELSE '[]'::jsonb END,
      'services', coalesce((
        SELECT jsonb_agg(
          (
            CASE
              WHEN v_mode IN ('ADMIN', 'RM') THEN crm.r5_service_balance(s.id)
              ELSE jsonb_build_object(
                'r4_service_id', s.id,
                'advance_verified', ((crm.r5_service_balance(s.id)->>'advance_verified')::boolean),
                'full_first_paid', coalesce((crm.r5_service_balance(s.id)->>'remaining')::numeric, 1) = 0,
                'first_live_approved', st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL,
                'held', coalesce(st.held, false),
                'state', s.state,
                'original_live', st.original_live,
                'current_month', coalesce(rt.current_month, 1)
              )
            END
          ) || jsonb_build_object(
            'id', s.id,
            'short_code', s.short_code,
            'catalog_service_id', s.catalog_service_id,
            'instance_label', s.instance_label,
            'category', s.category,
            'billing_type', s.billing_type,
            'state', s.state,
            'closed_at', s.closed_at,
            'closure_reason', s.closure_reason,
            'version', s.version,
            'primary_work_stage', st.primary_work_stage,
            'work_stage_updated_at', st.work_stage_updated_at,
            'work_stage_updated_by', (SELECT full_name FROM crm.profiles WHERE id = st.work_stage_updated_by),
            'assigned_dev', (
              SELECT jsonb_build_object(
                'assignment_id', a.id,
                'role', a.role,
                'assignee_id', a.assignee_id,
                'name', pr.full_name,
                'assigned_at', a.assigned_at,
                'days', GREATEST(0, (v_today - (a.assigned_at AT TIME ZONE 'Asia/Kolkata')::date)),
                'account_state', pr.state
              )
              FROM crm.r4_service_assignments a
              JOIN crm.profiles pr ON pr.id = a.assignee_id
              WHERE a.r4_service_id = s.id AND a.ended_at IS NULL
              ORDER BY a.assigned_at DESC LIMIT 1
            ),
            'active_cycle', (
              SELECT to_jsonb(cc) || jsonb_build_object(
                'running_days', GREATEST(0, coalesce(cc.end_date, v_today) - cc.start_date)
              )
              FROM crm.r4_campaign_cycles cc
              WHERE cc.r4_service_id = s.id AND cc.end_date IS NULL
              ORDER BY cc.cycle_no DESC LIMIT 1
            ),
            'cycle_history', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'id', cc.id,
                'cycle_no', cc.cycle_no,
                'cycle_mode', cc.cycle_mode,
                'start_date', cc.start_date,
                'end_date', cc.end_date,
                'developer_name', (SELECT full_name FROM crm.profiles WHERE id = cc.developer_id),
                'running_days', GREATEST(0, coalesce(cc.end_date, v_today) - cc.start_date),
                'notes', cc.notes
              ) ORDER BY cc.cycle_no DESC)
              FROM crm.r4_campaign_cycles cc WHERE cc.r4_service_id = s.id
            ), '[]'::jsonb),
            'creatives', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'id', sc.id,
                'title', sc.title,
                'gdrive_url', sc.gdrive_url,
                'gdrive_file_id', sc.gdrive_file_id,
                'platform', sc.platform,
                'creative_type', sc.creative_type,
                'approval_status', sc.approval_status,
                'remarks', sc.remarks,
                'uploaded_by_name', (SELECT full_name FROM crm.profiles WHERE id = sc.uploaded_by),
                'created_at', sc.created_at,
                'updated_at', sc.updated_at
              ) ORDER BY sc.created_at DESC)
              FROM crm.r4_service_creatives sc WHERE sc.r4_service_id = s.id AND sc.active
            ), '[]'::jsonb),
            'creative_history', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'id', ch.id, 'action', ch.action, 'after_state', ch.after_state,
                'actor_name', (SELECT full_name FROM crm.profiles WHERE id = ch.actor_id),
                'created_at', ch.created_at
              ) ORDER BY ch.created_at DESC)
              FROM crm.r4_creative_history ch WHERE ch.r4_service_id = s.id
            ), '[]'::jsonb),
            'major_work', (
              SELECT to_jsonb(mw) FROM crm.r4_major_work mw WHERE mw.r4_service_id = s.id
            ),
            'website_links', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'id', wl.id, 'link_kind', wl.link_kind, 'url', wl.url,
                'added_by', (SELECT full_name FROM crm.profiles WHERE id = wl.added_by),
                'created_at', wl.created_at
              ) ORDER BY wl.created_at DESC)
              FROM crm.r4_website_links wl WHERE wl.r4_service_id = s.id
            ), '[]'::jsonb),
            'campaign_metrics', CASE WHEN s.category = 'PRIMARY' THEN (
              SELECT coalesce(jsonb_agg(jsonb_build_object(
                'id', mc.id,
                'name', mc.name,
                'platform', mc.platform,
                'status', mc.status,
                'daily_budget', mc.daily_budget,
                'first_live_at', mc.first_live_at,
                'weekly_reports', coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'week_start', wr.week_start, 'metrics', wr.metrics, 'notes', wr.notes
                  ) ORDER BY wr.week_start DESC)
                  FROM (SELECT * FROM crm.weekly_campaign_reports w WHERE w.campaign_id = mc.id ORDER BY w.week_start DESC LIMIT 4) wr
                ), '[]'::jsonb),
                'monthly_reports', coalesce((
                  SELECT jsonb_agg(jsonb_build_object(
                    'reporting_month', mr.reporting_month, 'metrics', mr.metrics, 'notes', mr.notes
                  ) ORDER BY mr.reporting_month DESC)
                  FROM (SELECT * FROM crm.monthly_campaign_reports m WHERE m.campaign_id = mc.id ORDER BY m.reporting_month DESC LIMIT 4) mr
                ), '[]'::jsonb)
              ) ORDER BY mc.created_at DESC), '[]'::jsonb)
              FROM crm.campaigns mc
              JOIN crm.campaign_businesses mb ON mb.id = mc.business_id
              WHERE (mb.customer_id = v_cust_id OR EXISTS (SELECT 1 FROM crm.projects mp WHERE mp.id = mc.project_id AND mp.customer_id = v_cust_id))
                AND ((s.instance_label ILIKE '%Meta%' AND mc.platform = 'META') OR (s.instance_label ILIKE '%Google%' AND mc.platform = 'GOOGLE'))
            ) ELSE '[]'::jsonb END,
            'work_history', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'id', pa.id, 'action', pa.action, 'actor_name', pa.actor_name, 'actor_role', pa.actor_role,
                'reason', pa.reason, 'occurred_at', pa.occurred_at
              ) ORDER BY pa.occurred_at DESC)
              FROM crm.r4_package_actions pa
              WHERE pa.r4_service_id = s.id
                AND pa.action IN ('SERVICE_FIRST_LIVE', 'SERVICE_HOLD', 'SERVICE_RESUME_LIVE', 'R5_PRIMARY_STAGE', 'CAMPAIGN_CYCLE_CONTINUATION', 'CAMPAIGN_CYCLE_FRESH_START', 'R5_SERVICE_ASSIGNED', 'SERVICE_PERMANENTLY_CLOSED')
            ), '[]'::jsonb),
            'promises', CASE WHEN v_mode IN ('ADMIN', 'RM') THEN coalesce((
              SELECT jsonb_agg(to_jsonb(sp) ORDER BY sp.created_at DESC)
              FROM crm.r4_service_promises sp WHERE sp.r4_service_id = s.id
            ), '[]'::jsonb) ELSE '[]'::jsonb END,
            'periods', CASE WHEN v_mode IN ('ADMIN', 'RM') THEN coalesce((
              SELECT jsonb_agg(
                jsonb_build_object('period_id', bp.id, 'sequence_no', bp.sequence_no, 'due_date', bp.effective_due_date)
                || crm.r4b_service_period_balance(bp.id, s.id)
                ORDER BY bp.sequence_no
              )
              FROM crm.r4_billing_periods bp WHERE bp.member_snapshot ? s.id::text
            ), '[]'::jsonb) ELSE '[]'::jsonb END
          )
          ORDER BY s.category DESC, s.short_code
        )
        FROM crm.r4_services s
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
        WHERE s.customer_id = v_cust_id
          AND (
            v_mode IN ('ADMIN', 'RM')
            OR EXISTS (
              SELECT 1 FROM crm.r4_service_assignments a
              WHERE a.r4_service_id = s.id AND a.assignee_id = u AND a.ended_at IS NULL
            )
          )
      ), '[]'::jsonb),
      'assignment_history', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', a.id,
          'r4_service_id', a.r4_service_id,
          'service_label', s.instance_label,
          'role', a.role,
          'assignee_name', pr.full_name,
          'assigned_at', a.assigned_at,
          'ended_at', a.ended_at,
          'end_reason', a.end_reason
        ) ORDER BY a.assigned_at DESC)
        FROM crm.r4_service_assignments a
        JOIN crm.r4_services s ON s.id = a.r4_service_id
        JOIN crm.profiles pr ON pr.id = a.assignee_id
        WHERE s.customer_id = v_cust_id
          AND (v_mode IN ('ADMIN', 'RM') OR a.assignee_id = u)
      ), '[]'::jsonb),
      'receipts', CASE
        WHEN v_mode = 'ADMIN' THEN coalesce((
          SELECT jsonb_agg(
            jsonb_build_object(
              'canonical', to_jsonb(cr),
              'details', to_jsonb(d),
              'account_label', coalesce((SELECT label FROM crm.r4_receiving_accounts WHERE id = d.receiving_account_id), cr.destination),
              'balance', crm.r4b_receipt_balance(cr.id),
              'refunded_total', coalesce((SELECT sum(pr.refund_amount) FROM crm.r4_payment_refunds pr WHERE pr.canonical_receipt_id = cr.id), 0),
              'allocations', coalesce((
                SELECT jsonb_agg(jsonb_build_object(
                  'id', pa.id, 'r4_service_id', pa.r4_service_id,
                  'service_label', (SELECT instance_label FROM crm.r4_services WHERE id = pa.r4_service_id),
                  'service_category', (SELECT category FROM crm.r4_services WHERE id = pa.r4_service_id),
                  'r4_period_id', pa.r4_period_id,
                  'period_seq', (SELECT sequence_no FROM crm.r4_billing_periods WHERE id = pa.r4_period_id),
                  'amount', pa.amount,
                  'is_reversal', pa.is_reversal, 'allocated_at', pa.allocated_at
                ) ORDER BY pa.allocated_at)
                FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = cr.id
              ), '[]'::jsonb)
            )
            ORDER BY cr.received_date DESC, cr.created_at DESC
          )
          FROM crm.r4_canonical_receipts cr
          LEFT JOIN crm.r4_receipt_details d ON d.canonical_receipt_id = cr.id
          WHERE cr.customer_id = v_cust_id
        ), '[]'::jsonb)
        WHEN v_mode = 'RM' THEN coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', cr.id,
            'canonical_amount', cr.canonical_amount,
            'received_date', cr.received_date,
            'verification_state', cr.verification_state,
            'bank_verified', coalesce(d.bank_verified, false),
            'receipt_kind', coalesce(d.receipt_kind, 'PAYMENT'),
            'balance', crm.r4b_receipt_balance(cr.id)
          ) ORDER BY cr.received_date DESC, cr.created_at DESC)
          FROM crm.r4_canonical_receipts cr
          LEFT JOIN crm.r4_receipt_details d ON d.canonical_receipt_id = cr.id
          WHERE cr.customer_id = v_cust_id
        ), '[]'::jsonb)
        ELSE '[]'::jsonb
      END,
      'refunds', CASE
        WHEN v_mode IN ('ADMIN', 'RM') THEN coalesce((
          SELECT jsonb_agg(to_jsonb(pr) || jsonb_build_object(
            'service_label', (SELECT instance_label FROM crm.r4_services WHERE id = pr.r4_service_id),
            'allocations', coalesce((
              SELECT jsonb_agg(jsonb_build_object(
                'r4_service_id', ra.r4_service_id,
                'service_label', (SELECT instance_label FROM crm.r4_services WHERE id = ra.r4_service_id),
                'amount', ra.amount
              )) FROM crm.r4_refund_allocations ra WHERE ra.refund_id = pr.id
            ), '[]'::jsonb)
          ) ORDER BY pr.refund_date DESC, pr.created_at DESC)
          FROM crm.r4_payment_refunds pr WHERE pr.customer_id = v_cust_id
        ), '[]'::jsonb)
        ELSE '[]'::jsonb
      END,
      'pending_legacy_corrections', CASE WHEN v_mode = 'ADMIN' THEN (
        SELECT count(*) FROM crm.payment_corrections pc
        JOIN crm.payment_transactions pt ON pt.id = pc.receipt_id
        JOIN crm.billing_periods bp ON bp.id = pt.period_id
        JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
        JOIN crm.projects p ON p.id = ba.project_id
        WHERE p.customer_id = v_cust_id AND pc.state = 'PENDING'
      ) ELSE 0 END,
      'notes', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', n.id,
          'r4_service_id', n.r4_service_id,
          'service_label', (SELECT instance_label FROM crm.r4_services WHERE id = n.r4_service_id),
          'author_id', n.author_id,
          'author_name', (SELECT full_name FROM crm.profiles WHERE id = n.author_id),
          'author_role', n.author_role,
          'note_channel', n.note_channel,
          'note_text', n.note_text,
          'attachment_provider', n.attachment_provider,
          'attachment_ref', n.attachment_ref,
          'version', n.version,
          'created_at', n.created_at,
          'updated_at', n.updated_at,
          'revisions', coalesce((
            SELECT jsonb_agg(jsonb_build_object(
              'version', nr.version, 'note_text', nr.note_text,
              'edited_by', (SELECT full_name FROM crm.profiles WHERE id = nr.edited_by),
              'edited_at', nr.edited_at
            ) ORDER BY nr.version DESC)
            FROM crm.r4_note_revisions nr WHERE nr.note_id = n.id
          ), '[]'::jsonb)
        ) ORDER BY n.created_at DESC)
        FROM crm.r4_service_notes n
        WHERE n.customer_id = v_cust_id
          AND (
            v_mode IN ('ADMIN', 'RM')
            OR n.r4_service_id IS NULL
            OR EXISTS (
              SELECT 1 FROM crm.r4_service_assignments a
              WHERE a.r4_service_id = n.r4_service_id AND a.assignee_id = u AND a.ended_at IS NULL
            )
          )
      ), '[]'::jsonb),
      'unread_notifications', (
        SELECT count(*) FROM crm.r4_notifications nf
        WHERE nf.recipient_id = u AND nf.read_at IS NULL
      )
    );

  -- =========================================================================
  -- READ: notifications_list / WRITE: notifications_mark_read
  -- =========================================================================
  ELSIF p_action = 'notifications_list' THEN
    RETURN coalesce((
      SELECT jsonb_agg(to_jsonb(n) ORDER BY n.read_at NULLS FIRST, n.created_at DESC)
      FROM (
        SELECT * FROM crm.r4_notifications
        WHERE recipient_id = u
        ORDER BY read_at NULLS FIRST, created_at DESC LIMIT 60
      ) n
    ), '[]'::jsonb);

  ELSIF p_action = 'notifications_mark_read' THEN
    UPDATE crm.r4_notifications SET read_at = now()
    WHERE recipient_id = u AND read_at IS NULL
      AND (NULLIF(p_data->>'notification_id', '') IS NULL OR id = (p_data->>'notification_id')::uuid);
    v_out := jsonb_build_object('ok', true);

  -- =========================================================================
  -- WRITE: services_sync (single Save Services action; supports Monthly + One-Time across Primary & Major)
  -- =========================================================================
  ELSIF p_action = 'services_sync' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_proj_id := NULLIF(p_data->>'project_id', '')::uuid;
    v_why := coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Services updated in workspace');
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN
      RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(p_data->'services') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data->'services') = 0 THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_data->'services') LOOP
      v_cat := (v_item->>'catalog_service_id')::uuid;
      SELECT * INTO v_cat_row FROM crm.service_catalog WHERE id = v_cat AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4B_INVALID_CATALOG_SERVICE' USING ERRCODE = '22023'; END IF;
      v_amt := NULLIF(v_item->>'agreed_amount', '')::numeric;
      IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN
        RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023';
      END IF;
      v_orig_amt := NULLIF(v_item->>'original_service_amount', '')::numeric;
      IF v_orig_amt IS NOT NULL AND (v_orig_amt <= 0 OR v_orig_amt <> round(v_orig_amt, 2)) THEN
        RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023';
      END IF;
      v_billing_kind := CASE WHEN coalesce(v_item->>'billing_type', CASE WHEN v_cat_row.category = 'MAJOR' THEN 'ONE_TIME' ELSE 'MONTHLY' END) = 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END;
      IF v_billing_kind = 'RECURRING' THEN v_has_monthly := true; ELSE v_has_one_time := true; END IF;

      v_svc_id := NULLIF(v_item->>'r4_service_id', '')::uuid;
      IF v_svc_id IS NULL THEN
        SELECT id INTO v_svc_id FROM crm.r4_services
        WHERE customer_id = v_cust_id AND catalog_service_id = v_cat AND state <> 'CLOSED' LIMIT 1;
      END IF;

      IF v_svc_id IS NOT NULL THEN
        SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
        IF v_svc.customer_id <> v_cust_id THEN RAISE EXCEPTION 'R4_CROSS_CUSTOMER_ALLOCATION' USING ERRCODE = '42501'; END IF;
        UPDATE crm.r4_services SET
          agreed_amount = v_amt,
          original_service_amount = CASE WHEN v_item ? 'original_service_amount' THEN v_orig_amt ELSE original_service_amount END,
          billing_type = coalesce(v_item->>'billing_type', billing_type),
          state = coalesce(NULLIF(v_item->>'state', ''), CASE WHEN state IN ('DRAFT', 'NEEDS_REVIEW') THEN 'ACTIVE' ELSE state END),
          version = version + 1,
          updated_at = now()
        WHERE id = v_svc_id RETURNING * INTO v_svc;
      ELSE
        INSERT INTO crm.r4_services(
          customer_id, project_id, catalog_service_id, instance_label, category,
          billing_type, state, agreed_amount, original_service_amount, created_by
        ) VALUES (
          v_cust_id, v_proj_id, v_cat,
          coalesce(NULLIF(btrim(v_item->>'instance_label'), ''), v_cat_row.label),
          v_cat_row.category,
          coalesce(v_item->>'billing_type', CASE WHEN v_cat_row.category = 'MAJOR' THEN 'ONE_TIME' ELSE 'MONTHLY' END),
          'ACTIVE', v_amt, v_orig_amt, u
        ) RETURNING * INTO v_svc;
        INSERT INTO crm.r4_service_state(r4_service_id) VALUES (v_svc.id);
        IF v_svc.billing_type = 'MONTHLY' THEN
          INSERT INTO crm.r4_service_renewal_terms(r4_service_id) VALUES (v_svc.id);
        END IF;

        INSERT INTO crm.r4_billing_packages(customer_id, mode, billing_kind, created_by)
        VALUES (v_cust_id, 'SEPARATE', v_billing_kind, u) RETURNING * INTO v_pkg;
        INSERT INTO crm.r4_package_members(package_id, customer_id, billing_kind, r4_service_id, added_by, reason)
        VALUES (v_pkg.id, v_cust_id, v_billing_kind, v_svc.id, u, v_why);
        v_seq := CASE v_billing_kind WHEN 'RECURRING' THEN 1 ELSE 0 END;
        INSERT INTO crm.r4_billing_periods(package_id, sequence_no, expected_amount, member_snapshot, frozen, posted_by)
        VALUES (
          v_pkg.id, v_seq, v_svc.agreed_amount,
          jsonb_build_object(v_svc.id::text, jsonb_build_object(
            'amount', v_svc.agreed_amount, 'short_code', v_svc.short_code,
            'instance_label', v_svc.instance_label, 'billing_type', v_svc.billing_type
          )),
          true, u
        );
      END IF;
      INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
      VALUES (v_cust_id, v_svc.id, u, v_actor_name, v_actor_role, 'R5_SERVICE_SYNCED', crm.r5_service_balance(v_svc.id), v_why);
      v_service_ids := array_append(v_service_ids, v_svc.id);
    END LOOP;

    -- Automatically update billing combination display on customer's project
    UPDATE crm.projects SET
      billing_type_display = CASE
        WHEN v_has_monthly AND v_has_one_time THEN 'Monthly & One-time'
        WHEN v_has_monthly THEN 'Monthly'
        WHEN v_has_one_time THEN 'One-time'
        ELSE billing_type_display
      END
    WHERE customer_id = v_cust_id AND deleted_at IS NULL;

    INSERT INTO crm.r4_customer_lifecycle(customer_id, lifecycle_state, updated_at)
    VALUES (v_cust_id, 'ACTIVE', now())
    ON CONFLICT (customer_id) DO UPDATE SET lifecycle_state = 'ACTIVE', closed_at = NULL, closed_by = NULL, updated_at = now();

    v_out := jsonb_build_object('customer_id', v_cust_id, 'service_ids', to_jsonb(v_service_ids));

  -- =========================================================================
  -- WRITE: first_payment_save / payment_save (unified atomic payment + distribution)
  -- =========================================================================
  ELSIF p_action IN ('first_payment_save', 'payment_save') THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_proj_id := NULLIF(p_data->>'project_id', '')::uuid;
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN
      RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023';
    END IF;
    v_amt := (p_data->>'amount')::numeric;
    v_date := (p_data->>'received_date')::date;
    IF v_amt IS NULL OR v_amt <= 0 OR v_amt > 999999999999.99 OR v_amt <> round(v_amt, 2) THEN
      RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023';
    END IF;
    IF v_date IS NULL OR v_date > v_today THEN
      RAISE EXCEPTION 'R4B_INVALID_DATE' USING ERRCODE = '22023';
    END IF;

    IF jsonb_typeof(p_data->'services') = 'array' AND jsonb_array_length(p_data->'services') > 0 THEN
      FOR v_item IN SELECT * FROM jsonb_array_elements(p_data->'services') LOOP
        v_cat := (v_item->>'catalog_service_id')::uuid;
        SELECT * INTO v_cat_row FROM crm.service_catalog WHERE id = v_cat AND active;
        IF NOT FOUND THEN RAISE EXCEPTION 'R4B_INVALID_CATALOG_SERVICE' USING ERRCODE = '22023'; END IF;
        v_orig_amt := NULLIF(v_item->>'original_service_amount', '')::numeric;
        v_sum := NULLIF(v_item->>'agreed_amount', '')::numeric;
        IF v_sum IS NULL OR v_sum <= 0 OR v_sum <> round(v_sum, 2) THEN
          RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023';
        END IF;
        v_billing_kind := CASE WHEN coalesce(v_item->>'billing_type', CASE WHEN v_cat_row.category = 'MAJOR' THEN 'ONE_TIME' ELSE 'MONTHLY' END) = 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END;
        IF v_billing_kind = 'RECURRING' THEN v_has_monthly := true; ELSE v_has_one_time := true; END IF;

        SELECT id INTO v_svc_id FROM crm.r4_services
        WHERE customer_id = v_cust_id AND catalog_service_id = v_cat AND state <> 'CLOSED' LIMIT 1;
        IF v_svc_id IS NULL THEN
          INSERT INTO crm.r4_services(
            customer_id, project_id, catalog_service_id, instance_label, category,
            billing_type, state, agreed_amount, original_service_amount, created_by
          ) VALUES (
            v_cust_id, v_proj_id, v_cat,
            coalesce(NULLIF(btrim(v_item->>'instance_label'), ''), v_cat_row.label),
            v_cat_row.category,
            coalesce(v_item->>'billing_type', CASE WHEN v_cat_row.category = 'MAJOR' THEN 'ONE_TIME' ELSE 'MONTHLY' END),
            coalesce(NULLIF(v_item->>'state', ''), 'ACTIVE'), v_sum, v_orig_amt, u
          ) RETURNING * INTO v_svc;
          INSERT INTO crm.r4_service_state(r4_service_id) VALUES (v_svc.id);
          IF v_svc.billing_type = 'MONTHLY' THEN
            INSERT INTO crm.r4_service_renewal_terms(r4_service_id) VALUES (v_svc.id);
          END IF;
          INSERT INTO crm.r4_billing_packages(customer_id, mode, billing_kind, created_by)
          VALUES (v_cust_id, 'SEPARATE', v_billing_kind, u) RETURNING * INTO v_pkg;
          INSERT INTO crm.r4_package_members(package_id, customer_id, billing_kind, r4_service_id, added_by, reason)
          VALUES (v_pkg.id, v_cust_id, v_billing_kind, v_svc.id, u, 'First payment onboarding');
          v_seq := CASE v_billing_kind WHEN 'RECURRING' THEN 1 ELSE 0 END;
          INSERT INTO crm.r4_billing_periods(package_id, sequence_no, expected_amount, member_snapshot, frozen, posted_by)
          VALUES (
            v_pkg.id, v_seq, v_svc.agreed_amount,
            jsonb_build_object(v_svc.id::text, jsonb_build_object(
              'amount', v_svc.agreed_amount, 'short_code', v_svc.short_code,
              'instance_label', v_svc.instance_label, 'billing_type', v_svc.billing_type
            )),
            true, u
          );
          v_svc_id := v_svc.id;
        END IF;
        v_svc_map := v_svc_map || jsonb_build_object(v_cat::text, v_svc_id::text);
      END LOOP;

      UPDATE crm.projects SET
        billing_type_display = CASE
          WHEN v_has_monthly AND v_has_one_time THEN 'Monthly & One-time'
          WHEN v_has_monthly THEN 'Monthly'
          WHEN v_has_one_time THEN 'One-time'
          ELSE billing_type_display
        END
      WHERE customer_id = v_cust_id AND deleted_at IS NULL;
    END IF;

    v_acct_id := NULLIF(p_data->>'receiving_account_id', '')::uuid;
    IF v_acct_id IS NOT NULL THEN
      SELECT * INTO v_acct FROM crm.r4_receiving_accounts WHERE id = v_acct_id AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ACCOUNT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      v_dest := v_acct.label;
    ELSE
      v_dest := coalesce(NULLIF(btrim(p_data->>'destination'), ''), 'Manual entry');
    END IF;

    v_bank_checked := coalesce((p_data->>'bank_verified')::boolean, false);
    INSERT INTO crm.r4_canonical_receipts(
      customer_id, source_type, canonical_amount, received_date,
      verification_state, verified_by, verified_at, gst_record, destination, mode, reference, created_by
    ) VALUES (
      v_cust_id, 'R4_DIRECT', v_amt, v_date,
      'VERIFIED', u, clock_timestamp(),
      coalesce(p_data->>'gst_type', 'UNCONFIRMED'),
      v_dest,
      coalesce(p_data->>'payment_method', 'UPI'),
      NULLIF(btrim(coalesce(p_data->>'transaction_ref', '')), ''),
      u
    ) RETURNING * INTO v_rec;

    INSERT INTO crm.r4_receipt_details(
      canonical_receipt_id, receiving_account_id, gst_type, taxable_amount, gst_amount,
      payment_method, transaction_ref, proof_provider, proof_ref, proof_mime, proof_sha256,
      proof_note, proof_attached_by, proof_attached_at, bank_verified, bank_verified_by,
      bank_verified_at, receipt_kind, notes, created_by
    ) VALUES (
      v_rec.id, v_acct_id,
      coalesce(p_data->>'gst_type', 'UNCONFIRMED'),
      NULLIF(p_data->>'taxable_amount', '')::numeric,
      NULLIF(p_data->>'gst_amount', '')::numeric,
      coalesce(p_data->>'payment_method', 'UPI'),
      NULLIF(btrim(coalesce(p_data->>'transaction_ref', '')), ''),
      NULLIF(p_data->>'proof_provider', ''),
      NULLIF(btrim(coalesce(p_data->>'proof_ref', '')), ''),
      NULLIF(p_data->>'proof_mime', ''),
      NULLIF(p_data->>'proof_sha256', ''),
      NULLIF(btrim(coalesce(p_data->>'proof_note', '')), ''),
      CASE WHEN NULLIF(p_data->>'proof_provider', '') IS NOT NULL THEN u ELSE NULL END,
      CASE WHEN NULLIF(p_data->>'proof_provider', '') IS NOT NULL THEN clock_timestamp() ELSE NULL END,
      v_bank_checked,
      CASE WHEN v_bank_checked THEN u ELSE NULL END,
      CASE WHEN v_bank_checked THEN clock_timestamp() ELSE NULL END,
      CASE WHEN p_action = 'first_payment_save' THEN 'FIRST_PAYMENT' ELSE 'PAYMENT' END,
      NULLIF(btrim(coalesce(p_data->>'notes', '')), ''),
      u
    );

    IF jsonb_typeof(p_data->'allocations') = 'array' AND jsonb_array_length(p_data->'allocations') > 0 THEN
      FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_data->'allocations') LOOP
        v_amt := (v_alloc->>'amount')::numeric;
        IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN CONTINUE; END IF;
        v_svc_id := coalesce(
          NULLIF(v_alloc->>'r4_service_id', '')::uuid,
          NULLIF(v_svc_map->>(v_alloc->>'catalog_service_id'), '')::uuid
        );
        IF v_svc_id IS NULL THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
        v_per_id := NULLIF(v_alloc->>'r4_period_id', '')::uuid;
        IF v_per_id IS NULL THEN
          SELECT bp.id INTO v_per_id FROM crm.r4_billing_periods bp
          WHERE bp.member_snapshot ? v_svc_id::text
          ORDER BY bp.sequence_no DESC LIMIT 1;
        END IF;
        IF v_per_id IS NULL THEN RAISE EXCEPTION 'R4_PERIOD_NOT_FOUND' USING ERRCODE = '22023'; END IF;

        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, reason, allocated_by, allocated_role
        ) VALUES (
          v_rec.id, v_per_id, v_svc_id, v_amt,
          coalesce(NULLIF(btrim(p_data->>'reason'), ''), CASE WHEN p_action = 'first_payment_save' THEN 'First payment recorded & divided' ELSE 'Payment recorded & divided' END),
          u, v_actor_role
        );
      END LOOP;
    END IF;

    INSERT INTO crm.r4_customer_lifecycle(customer_id, lifecycle_state, updated_at)
    VALUES (v_cust_id, 'ACTIVE', now())
    ON CONFLICT (customer_id) DO UPDATE SET lifecycle_state = 'ACTIVE', closed_at = NULL, closed_by = NULL, updated_at = now();

    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_cust_id, u, v_actor_name, v_actor_role, upper(p_action), crm.r4b_receipt_snapshot(v_rec.id), coalesce(NULLIF(btrim(p_data->>'notes'), ''), 'R5 unified payment recorded'));

    v_out := crm.r4b_receipt_snapshot(v_rec.id);

  -- =========================================================================
  -- WRITE: payment_divide / payment_redistribute (prevents dividing refunded funds)
  -- =========================================================================
  ELSIF p_action IN ('payment_divide', 'payment_redistribute') THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_why := coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Divided payment across customer services');
    IF jsonb_typeof(p_data->'allocations') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data->'allocations') = 0 THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_rec.verification_state <> 'VERIFIED' THEN RAISE EXCEPTION 'R4_VERIFIED_RECEIPT_REQUIRED' USING ERRCODE = '42501'; END IF;

    -- On redistribute, reverse existing non-reversed allocations on this receipt first
    IF p_action = 'payment_redistribute' THEN
      FOR v_alloc IN
        SELECT to_jsonb(pa) FROM crm.r4_payment_allocations pa
        WHERE pa.canonical_receipt_id = v_rec_id AND NOT pa.is_reversal
          AND NOT EXISTS (SELECT 1 FROM crm.r4_payment_allocations rev WHERE rev.reverses_allocation_id = pa.id)
      LOOP
        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
          reason, allocated_by, allocated_role
        ) VALUES (
          v_rec_id, (v_alloc->>'r4_period_id')::uuid, (v_alloc->>'r4_service_id')::uuid,
          (v_alloc->>'amount')::numeric, true, (v_alloc->>'id')::uuid, 'Redistributed: ' || v_why, u, v_actor_role
        );
      END LOOP;
    END IF;

    -- Block allocating already-refunded funds on this receipt
    SELECT coalesce(sum(pr.refund_amount), 0) INTO v_prev_refunds
    FROM crm.r4_payment_refunds pr WHERE pr.canonical_receipt_id = v_rec_id;
    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) INTO v_alloc_used
    FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = v_rec_id;

    v_sum := 0;
    FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_data->'allocations') LOOP
      v_amt := (v_alloc->>'amount')::numeric;
      IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN CONTINUE; END IF;
      v_sum := v_sum + v_amt;
    END LOOP;
    IF v_alloc_used + v_sum > v_rec.canonical_amount - v_prev_refunds THEN
      RAISE EXCEPTION 'R4_EXCEEDS_RECEIPT_BALANCE' USING ERRCODE = '22023';
    END IF;

    FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_data->'allocations') LOOP
      v_amt := (v_alloc->>'amount')::numeric;
      IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN CONTINUE; END IF;
      v_svc_id := (v_alloc->>'r4_service_id')::uuid;
      v_per_id := NULLIF(v_alloc->>'r4_period_id', '')::uuid;
      IF v_per_id IS NULL THEN
        SELECT bp.id INTO v_per_id FROM crm.r4_billing_periods bp
        WHERE bp.member_snapshot ? v_svc_id::text
        ORDER BY bp.sequence_no DESC LIMIT 1;
      END IF;
      IF v_per_id IS NULL THEN RAISE EXCEPTION 'R4_PERIOD_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      INSERT INTO crm.r4_payment_allocations(
        canonical_receipt_id, r4_period_id, r4_service_id, amount, reason, allocated_by, allocated_role
      ) VALUES (v_rec_id, v_per_id, v_svc_id, v_amt, v_why, u, v_actor_role);
    END LOOP;

    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, upper(p_action), crm.r4b_receipt_snapshot(v_rec_id), v_why);
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  -- =========================================================================
  -- WRITE: receipt_edit / receipt_cancel / receipt_confirm_bank
  -- =========================================================================
  ELSIF p_action = 'receipt_edit' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_rec.source_type <> 'R4_DIRECT' THEN RAISE EXCEPTION 'R4B_USE_COORDINATED_SOURCE_CORRECTION' USING ERRCODE = '40900'; END IF;
    IF v_rec.verification_state = 'VOID' THEN RAISE EXCEPTION 'R4B_CORRECTION_NOT_PENDING' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_det FROM crm.r4_receipt_details WHERE canonical_receipt_id = v_rec_id FOR UPDATE;

    v_amt := coalesce(NULLIF(p_data->>'amount', '')::numeric, v_rec.canonical_amount);
    IF v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
    SELECT coalesce(sum(pr.refund_amount), 0) INTO v_refund_amt
    FROM crm.r4_payment_refunds pr WHERE pr.canonical_receipt_id = v_rec_id;
    IF v_amt < v_refund_amt THEN RAISE EXCEPTION 'R5_REFUND_EXCEEDS_CASH' USING ERRCODE = '22023'; END IF;

    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) INTO v_sum
    FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = v_rec_id;
    IF v_amt < v_sum THEN
      FOR v_alloc IN
        SELECT to_jsonb(pa) FROM crm.r4_payment_allocations pa
        WHERE pa.canonical_receipt_id = v_rec_id AND NOT pa.is_reversal
          AND NOT EXISTS (SELECT 1 FROM crm.r4_payment_allocations rev WHERE rev.reverses_allocation_id = pa.id)
      LOOP
        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
          reason, allocated_by, allocated_role
        ) VALUES (
          v_rec_id, (v_alloc->>'r4_period_id')::uuid, (v_alloc->>'r4_service_id')::uuid,
          (v_alloc->>'amount')::numeric, true, (v_alloc->>'id')::uuid, 'Reset allocations on edit: ' || v_why, u, v_actor_role
        );
      END LOOP;
    END IF;

    v_acct_id := NULLIF(p_data->>'receiving_account_id', '')::uuid;
    IF v_acct_id IS NOT NULL THEN
      SELECT * INTO v_acct FROM crm.r4_receiving_accounts WHERE id = v_acct_id AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ACCOUNT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      v_dest := v_acct.label;
    ELSE
      v_dest := coalesce(NULLIF(btrim(p_data->>'destination'), ''), v_rec.destination);
    END IF;

    UPDATE crm.r4_canonical_receipts SET
      canonical_amount = v_amt,
      gst_record = coalesce(p_data->>'gst_type', gst_record),
      destination = v_dest,
      mode = coalesce(p_data->>'payment_method', mode),
      reference = coalesce(NULLIF(btrim(p_data->>'transaction_ref'), ''), reference)
    WHERE id = v_rec_id;

    UPDATE crm.r4_receipt_details SET
      receiving_account_id = coalesce(v_acct_id, receiving_account_id),
      gst_type = coalesce(p_data->>'gst_type', gst_type),
      payment_method = coalesce(p_data->>'payment_method', payment_method),
      transaction_ref = coalesce(NULLIF(btrim(p_data->>'transaction_ref'), ''), transaction_ref),
      notes = coalesce(NULLIF(btrim(p_data->>'notes'), ''), notes),
      proof_provider = coalesce(NULLIF(p_data->>'proof_provider', ''), proof_provider),
      proof_ref = coalesce(NULLIF(btrim(p_data->>'proof_ref'), ''), proof_ref),
      proof_mime = coalesce(NULLIF(p_data->>'proof_mime', ''), proof_mime),
      proof_sha256 = coalesce(NULLIF(p_data->>'proof_sha256', ''), proof_sha256),
      proof_attached_by = CASE WHEN NULLIF(p_data->>'proof_provider', '') IS NOT NULL THEN u ELSE proof_attached_by END,
      proof_attached_at = CASE WHEN NULLIF(p_data->>'proof_provider', '') IS NOT NULL THEN clock_timestamp() ELSE proof_attached_at END,
      version = version + 1
    WHERE canonical_receipt_id = v_rec_id;

    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'RECEIPT_EDITED', to_jsonb(v_rec), crm.r4b_receipt_snapshot(v_rec_id), v_why);
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  ELSIF p_action = 'receipt_confirm_bank' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND OR v_rec.verification_state = 'VOID' THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    UPDATE crm.r4_receipt_details SET
      bank_verified = true, bank_verified_by = u, bank_verified_at = clock_timestamp(), version = version + 1
    WHERE canonical_receipt_id = v_rec_id;
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'BANK_VERIFICATION_CONFIRMED', crm.r4b_receipt_snapshot(v_rec_id), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Bank statement verified'));
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  ELSIF p_action = 'receipt_cancel' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_rec.source_type <> 'R4_DIRECT' THEN RAISE EXCEPTION 'R4B_USE_COORDINATED_SOURCE_CORRECTION' USING ERRCODE = '40900'; END IF;
    IF v_rec.verification_state = 'VOID' THEN RAISE EXCEPTION 'R4B_CORRECTION_NOT_PENDING' USING ERRCODE = '40001'; END IF;
    IF EXISTS (SELECT 1 FROM crm.r4_payment_refunds WHERE canonical_receipt_id = v_rec_id) THEN
      RAISE EXCEPTION 'R5_CANNOT_CANCEL_REFUNDED_RECEIPT' USING ERRCODE = '40001';
    END IF;

    FOR v_alloc IN
      SELECT to_jsonb(pa) FROM crm.r4_payment_allocations pa
      WHERE pa.canonical_receipt_id = v_rec_id AND NOT pa.is_reversal
        AND NOT EXISTS (SELECT 1 FROM crm.r4_payment_allocations rev WHERE rev.reverses_allocation_id = pa.id)
      ORDER BY pa.id
    LOOP
      INSERT INTO crm.r4_payment_allocations(
        canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
        reason, allocated_by, allocated_role
      ) VALUES (
        v_rec_id, (v_alloc->>'r4_period_id')::uuid, (v_alloc->>'r4_service_id')::uuid,
        (v_alloc->>'amount')::numeric, true, (v_alloc->>'id')::uuid, v_why, u, v_actor_role
      );
    END LOOP;

    UPDATE crm.r4_canonical_receipts SET verification_state = 'VOID' WHERE id = v_rec_id;
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'RECEIPT_CANCELLED', to_jsonb(v_rec), crm.r4b_receipt_snapshot(v_rec_id), v_why);
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  -- =========================================================================
  -- WRITE: refund_save (adds refund_account + proof_ref + customer/service closure notifications)
  -- =========================================================================
  ELSIF p_action = 'refund_save' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_svc_id := NULLIF(p_data->>'r4_service_id', '')::uuid;
    v_rec_id := NULLIF(p_data->>'canonical_receipt_id', '')::uuid;
    v_amt := (p_data->>'refund_amount')::numeric;
    v_date := coalesce(NULLIF(p_data->>'refund_date', '')::date, v_today);
    v_why := btrim(coalesce(p_data->>'reason', ''));
    v_post_status := coalesce(p_data->>'post_status', 'CONTINUE');
    v_waive := coalesce((p_data->>'waive_remaining_due')::boolean, false);
    v_stop_confirmed := coalesce((p_data->>'operational_stop_confirmed')::boolean, false);
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
    IF v_post_status NOT IN ('CONTINUE', 'ON_HOLD', 'PERMANENTLY_CLOSED') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    IF v_post_status = 'PERMANENTLY_CLOSED' AND NOT v_stop_confirmed THEN
      RAISE EXCEPTION 'R5_OPERATIONAL_STOP_CONFIRM_REQUIRED' USING ERRCODE = '22023';
    END IF;

    PERFORM 1 FROM crm.customers WHERE id = v_cust_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023'; END IF;

    SELECT coalesce(sum(cr.canonical_amount), 0) INTO v_gross_amt
    FROM crm.r4_canonical_receipts cr WHERE cr.customer_id = v_cust_id AND cr.verification_state = 'VERIFIED';
    IF v_gross_amt <= 0 THEN RAISE EXCEPTION 'R5_NO_REFUNDABLE_CASH' USING ERRCODE = '22023'; END IF;

    v_acct_id := NULLIF(p_data->>'refund_account_id', '')::uuid;
    IF v_acct_id IS NOT NULL THEN
      SELECT * INTO v_acct FROM crm.r4_receiving_accounts WHERE id = v_acct_id;
      v_dest := v_acct.label;
    ELSE
      v_dest := NULLIF(btrim(p_data->>'refund_account_label'), '');
    END IF;

    PERFORM crm.r4b_validate_proof(NULLIF(p_data->>'refund_proof_provider', ''), NULLIF(btrim(coalesce(p_data->>'refund_proof_ref', '')), ''));

    INSERT INTO crm.r4_payment_refunds(
      customer_id, r4_service_id, canonical_receipt_id, refund_scope, gross_amount,
      refund_amount, refund_date, refund_mode, refund_account_id, refund_account_label,
      refund_reference, refund_proof_provider, refund_proof_ref, refund_proof_mime, refund_proof_sha256,
      reason, post_status, waive_remaining_due, operational_stop_confirmed, created_by
    ) VALUES (
      v_cust_id, v_svc_id, v_rec_id,
      coalesce(p_data->>'refund_scope', CASE WHEN v_svc_id IS NULL THEN 'COMPLETE_CUSTOMER' ELSE 'PARTIAL' END),
      v_gross_amt, v_amt, v_date,
      coalesce(p_data->>'refund_mode', 'BANK_TRANSFER'),
      v_acct_id, v_dest,
      NULLIF(btrim(coalesce(p_data->>'refund_reference', '')), ''),
      NULLIF(p_data->>'refund_proof_provider', ''),
      NULLIF(btrim(coalesce(p_data->>'refund_proof_ref', '')), ''),
      NULLIF(p_data->>'refund_proof_mime', ''),
      NULLIF(p_data->>'refund_proof_sha256', ''),
      v_why, v_post_status, v_waive, v_stop_confirmed, u
    ) RETURNING id INTO v_refund_id;

    IF jsonb_typeof(p_data->'allocations') = 'array' AND jsonb_array_length(p_data->'allocations') > 0 THEN
      v_sum := 0;
      FOR v_alloc IN SELECT * FROM jsonb_array_elements(p_data->'allocations') LOOP
        v_refund_amt := (v_alloc->>'amount')::numeric;
        IF v_refund_amt IS NULL OR v_refund_amt <= 0 THEN CONTINUE; END IF;
        v_sum := v_sum + v_refund_amt;
        INSERT INTO crm.r4_refund_allocations(refund_id, r4_service_id, amount)
        VALUES (v_refund_id, (v_alloc->>'r4_service_id')::uuid, v_refund_amt);
      END LOOP;
      IF round(v_sum, 2) IS DISTINCT FROM round(v_amt, 2) THEN
        RAISE EXCEPTION 'R5_REFUND_ALLOCATION_MISMATCH' USING ERRCODE = '22023';
      END IF;
    ELSIF v_svc_id IS NOT NULL THEN
      INSERT INTO crm.r4_refund_allocations(refund_id, r4_service_id, amount)
      VALUES (v_refund_id, v_svc_id, v_amt);
    ELSE
      v_sum := v_amt;
      FOR v_svc IN
        SELECT s.* FROM crm.r4_services s WHERE s.customer_id = v_cust_id ORDER BY s.short_code FOR UPDATE
      LOOP
        EXIT WHEN v_sum <= 0;
        v_net_avail := coalesce((crm.r5_service_balance(v_svc.id)->>'net_collected')::numeric, 0);
        IF v_net_avail > 0 THEN
          v_refund_amt := least(v_sum, v_net_avail);
          INSERT INTO crm.r4_refund_allocations(refund_id, r4_service_id, amount)
          VALUES (v_refund_id, v_svc.id, v_refund_amt);
          v_sum := round(v_sum - v_refund_amt, 2);
        END IF;
      END LOOP;
    END IF;

    FOR v_svc IN
      SELECT s.* FROM crm.r4_services s
      WHERE s.customer_id = v_cust_id AND (v_svc_id IS NULL OR s.id = v_svc_id) AND s.state <> 'CLOSED'
      FOR UPDATE
    LOOP
      IF v_waive THEN
        UPDATE crm.r4_services SET waived_remaining_due = true, updated_at = now() WHERE id = v_svc.id;
      END IF;
      IF v_post_status = 'ON_HOLD' THEN
        UPDATE crm.r4_services SET state = 'PAUSED', version = version + 1, updated_at = now() WHERE id = v_svc.id;
        UPDATE crm.r4_service_state SET held = true, resume_authorized = false, updated_at = now() WHERE r4_service_id = v_svc.id;
        UPDATE crm.r4_service_renewal_terms SET held_at = now(), updated_at = now() WHERE r4_service_id = v_svc.id;
      ELSIF v_post_status = 'PERMANENTLY_CLOSED' THEN
        FOR v_prev_dev IN
          SELECT assignee_id FROM crm.r4_service_assignments WHERE r4_service_id = v_svc.id AND ended_at IS NULL
        LOOP
          INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
          VALUES (v_prev_dev, v_cust_id, v_svc.id, 'SERVICE_CLOSED',
            'SERVICE PERMANENTLY CLOSED — ' || v_svc.instance_label,
            'Stop further work on ' || v_svc.instance_label || '. Operational reason: ' || v_why,
            'svc-closed-' || v_refund_id::text || '-' || v_svc.id::text || '-' || v_prev_dev::text)
          ON CONFLICT (dedupe_key) DO NOTHING;
        END LOOP;

        UPDATE crm.r4_services SET
          state = 'CLOSED', closed_at = now(), closed_by = u, closure_reason = v_why,
          operational_stop_confirmed = true, waived_remaining_due = true, version = version + 1, updated_at = now()
        WHERE id = v_svc.id;
        UPDATE crm.r4_service_assignments SET ended_at = now(), end_reason = 'PERMANENTLY_CLOSED: ' || v_why
        WHERE r4_service_id = v_svc.id AND ended_at IS NULL;
        UPDATE crm.r4_service_promises SET status = 'CANCELLED', closed_at = now()
        WHERE r4_service_id = v_svc.id AND status = 'ACTIVE';
        UPDATE crm.r4_service_renewal_terms SET held_at = now(), updated_at = now() WHERE r4_service_id = v_svc.id;
        UPDATE crm.r4_campaign_cycles SET end_date = v_today WHERE r4_service_id = v_svc.id AND end_date IS NULL;

        SELECT rm_user_id INTO v_rm_id FROM crm.r4_customer_rm WHERE customer_id = v_cust_id;
        IF v_rm_id IS NOT NULL THEN
          INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
          VALUES (v_rm_id, v_cust_id, v_svc.id, 'SERVICE_CLOSED',
            v_svc.instance_label || ' Permanently Closed',
            v_svc.instance_label || ' has been permanently closed after refund settlement. Reason: ' || v_why,
            'svc-closed-' || v_refund_id::text || '-' || v_svc.id::text || '-rm')
          ON CONFLICT (dedupe_key) DO NOTHING;
        END IF;
      END IF;
    END LOOP;

    IF v_post_status = 'PERMANENTLY_CLOSED' AND NOT EXISTS (
      SELECT 1 FROM crm.r4_services WHERE customer_id = v_cust_id AND state <> 'CLOSED'
    ) THEN
      INSERT INTO crm.r4_customer_lifecycle(customer_id, lifecycle_state, closed_at, closed_by, closure_reason, updated_at)
      VALUES (v_cust_id, 'CLOSED', now(), u, v_why, now())
      ON CONFLICT (customer_id) DO UPDATE SET lifecycle_state = 'CLOSED', closed_at = now(), closed_by = u, closure_reason = v_why, updated_at = now();
    END IF;

    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_cust_id, v_svc_id, u, v_actor_name, v_actor_role, 'REFUND_RECORDED', (SELECT to_jsonb(r) FROM crm.r4_payment_refunds r WHERE r.id = v_refund_id), v_why);
    v_out := (SELECT to_jsonb(r) FROM crm.r4_payment_refunds r WHERE r.id = v_refund_id);

  -- =========================================================================
  -- WRITE: service_close
  -- =========================================================================
  ELSIF p_action = 'service_close' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    v_stop_confirmed := coalesce((p_data->>'operational_stop_confirmed')::boolean, false);
    v_waive := coalesce((p_data->>'waive_remaining_due')::boolean, true);
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF NOT v_stop_confirmed THEN RAISE EXCEPTION 'R5_OPERATIONAL_STOP_CONFIRM_REQUIRED' USING ERRCODE = '22023'; END IF;

    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R4B_INVALID_STATE_TRANSITION' USING ERRCODE = '22023'; END IF;

    FOR v_prev_dev IN
      SELECT assignee_id FROM crm.r4_service_assignments WHERE r4_service_id = v_svc_id AND ended_at IS NULL
    LOOP
      INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
      VALUES (v_prev_dev, v_svc.customer_id, v_svc_id, 'SERVICE_CLOSED',
        'SERVICE PERMANENTLY CLOSED — ' || v_svc.instance_label,
        'Stop further work on ' || v_svc.instance_label || '. Operational reason: ' || v_why,
        'svc-close-' || v_svc_id::text || '-' || v_svc.version::text || '-' || v_prev_dev::text)
      ON CONFLICT (dedupe_key) DO NOTHING;
    END LOOP;

    UPDATE crm.r4_services SET
      state = 'CLOSED', closed_at = now(), closed_by = u, closure_reason = v_why,
      operational_stop_confirmed = true, waived_remaining_due = v_waive,
      version = version + 1, updated_at = now()
    WHERE id = v_svc_id RETURNING * INTO v_svc;

    UPDATE crm.r4_service_assignments SET ended_at = now(), end_reason = 'PERMANENTLY_CLOSED: ' || v_why
    WHERE r4_service_id = v_svc_id AND ended_at IS NULL;
    UPDATE crm.r4_service_promises SET status = 'CANCELLED', closed_at = now()
    WHERE r4_service_id = v_svc_id AND status = 'ACTIVE';
    UPDATE crm.r4_service_renewal_terms SET held_at = now(), updated_at = now() WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_campaign_cycles SET end_date = v_today WHERE r4_service_id = v_svc_id AND end_date IS NULL;

    SELECT rm_user_id INTO v_rm_id FROM crm.r4_customer_rm WHERE customer_id = v_svc.customer_id;
    IF v_rm_id IS NOT NULL THEN
      INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
      VALUES (v_rm_id, v_svc.customer_id, v_svc_id, 'SERVICE_CLOSED',
        v_svc.instance_label || ' Permanently Closed',
        v_svc.instance_label || ' has been permanently closed. Stop follow-ups & recurring reminders. Reason: ' || v_why,
        'svc-close-' || v_svc_id::text || '-' || v_svc.version::text || '-rm')
      ON CONFLICT (dedupe_key) DO NOTHING;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM crm.r4_services WHERE customer_id = v_svc.customer_id AND state <> 'CLOSED') THEN
      INSERT INTO crm.r4_customer_lifecycle(customer_id, lifecycle_state, closed_at, closed_by, closure_reason, updated_at)
      VALUES (v_svc.customer_id, 'CLOSED', now(), u, v_why, now())
      ON CONFLICT (customer_id) DO UPDATE SET lifecycle_state = 'CLOSED', closed_at = now(), closed_by = u, closure_reason = v_why, updated_at = now();
    END IF;

    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_PERMANENTLY_CLOSED', to_jsonb(v_svc), v_why);
    v_out := crm.r5_service_balance(v_svc_id);

  -- =========================================================================
  -- WRITE: assignments_save
  -- =========================================================================
  ELSIF p_action = 'assignments_save' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_why := coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Updated service-wise assignments');
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN
      RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023';
    END IF;

    IF p_data ? 'rm_user_id' THEN
      v_who := NULLIF(p_data->>'rm_user_id', '')::uuid;
      SELECT rm_user_id INTO v_prev_rm FROM crm.r4_customer_rm WHERE customer_id = v_cust_id FOR UPDATE;
      IF v_who IS DISTINCT FROM v_prev_rm THEN
        IF v_prev_rm IS NOT NULL THEN
          INSERT INTO crm.r4_notifications(recipient_id, customer_id, event_type, title, body, dedupe_key)
          VALUES (v_prev_rm, v_cust_id, 'RM_TRANSFERRED', 'RM Assignment Removed',
            'You are no longer assigned as RM for this customer. Reason: ' || v_why,
            'rm-rev-' || v_cust_id::text || '-' || v_prev_rm::text || '-' || extract(epoch from clock_timestamp())::bigint::text)
          ON CONFLICT (dedupe_key) DO NOTHING;
        END IF;
        IF v_who IS NULL THEN
          DELETE FROM crm.r4_customer_rm WHERE customer_id = v_cust_id;
        ELSE
          PERFORM 1 FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id AND r.role = 'RM'
          WHERE p.id = v_who AND p.state = 'ACTIVE' FOR SHARE OF p;
          IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_ASSIGNEE' USING ERRCODE = '22023'; END IF;
          INSERT INTO crm.r4_customer_rm(customer_id, rm_user_id, assigned_by)
          VALUES (v_cust_id, v_who, u)
          ON CONFLICT (customer_id) DO UPDATE SET
            rm_user_id = EXCLUDED.rm_user_id, assigned_by = EXCLUDED.assigned_by,
            assigned_at = now(), version = crm.r4_customer_rm.version + 1;
          INSERT INTO crm.r4_notifications(recipient_id, customer_id, event_type, title, body, dedupe_key)
          VALUES (v_who, v_cust_id, 'RM_ASSIGNED', 'Assigned as Relationship Manager',
            'You have been assigned to manage this customer. Reason: ' || v_why,
            'rm-assign-' || v_cust_id::text || '-' || v_who::text || '-' || extract(epoch from clock_timestamp())::bigint::text)
          ON CONFLICT (dedupe_key) DO NOTHING;
        END IF;
        INSERT INTO crm.r4_customer_rm_history(customer_id, previous_rm_id, new_rm_id, reason, changed_by)
        VALUES (v_cust_id, v_prev_rm, v_who, v_why, u);
      END IF;
    END IF;

    SELECT rm_user_id INTO v_rm_id FROM crm.r4_customer_rm WHERE customer_id = v_cust_id;

    IF jsonb_typeof(p_data->'assignments') = 'array' THEN
      FOR v_item IN SELECT * FROM jsonb_array_elements(p_data->'assignments') LOOP
        v_svc_id := (v_item->>'r4_service_id')::uuid;
        v_who := NULLIF(v_item->>'assignee_id', '')::uuid;
        SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
        IF NOT FOUND OR v_svc.customer_id <> v_cust_id THEN
          RAISE EXCEPTION 'R4_CROSS_CUSTOMER_ALLOCATION' USING ERRCODE = '42501';
        END IF;
        IF v_svc.state = 'CLOSED' THEN
          RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501';
        END IF;
        v_role := CASE v_svc.category WHEN 'MAJOR' THEN 'MAJOR_DEV'::crm.role ELSE 'PRIMARY_DEV'::crm.role END;

        SELECT assignee_id INTO v_prev_dev FROM crm.r4_service_assignments
        WHERE r4_service_id = v_svc_id AND role = v_role AND ended_at IS NULL FOR UPDATE;

        IF v_who IS DISTINCT FROM v_prev_dev THEN
          IF v_prev_dev IS NOT NULL THEN
            UPDATE crm.r4_service_assignments
            SET ended_at = now(), end_reason = coalesce(NULLIF(btrim(v_item->>'reason'), ''), v_why)
            WHERE r4_service_id = v_svc_id AND role = v_role AND ended_at IS NULL;

            UPDATE crm.r4_campaign_cycles SET end_date = v_today
            WHERE r4_service_id = v_svc_id AND developer_id = v_prev_dev AND end_date IS NULL;

            INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
            VALUES (v_prev_dev, v_cust_id, v_svc_id, 'ASSIGNMENT_REVOKED',
              v_svc.instance_label || ' Transferred / Removed',
              'Your assignment on ' || v_svc.instance_label || ' has ended and access was revoked. Prior attribution remains recorded.',
              'dev-rev-' || v_svc_id::text || '-' || v_prev_dev::text || '-' || extract(epoch from clock_timestamp())::bigint::text)
            ON CONFLICT (dedupe_key) DO NOTHING;
          END IF;

          IF v_who IS NOT NULL THEN
            PERFORM 1 FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id AND r.role = v_role
            WHERE p.id = v_who AND p.state = 'ACTIVE' FOR SHARE OF p;
            IF NOT FOUND OR EXISTS (SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id = v_who AND dp.role = v_role AND dp.suspended) THEN
              RAISE EXCEPTION 'INVALID_ASSIGNEE' USING ERRCODE = '22023';
            END IF;

            INSERT INTO crm.r4_service_assignments(r4_service_id, role, assignee_id, assigned_by)
            VALUES (v_svc_id, v_role, v_who, u) RETURNING id INTO v_asg_id;

            SELECT coalesce(max(cycle_no), 0) + 1 INTO v_cycle_no FROM crm.r4_campaign_cycles WHERE r4_service_id = v_svc_id;
            v_mode := coalesce(v_item->>'cycle_mode', CASE WHEN v_cycle_no = 1 THEN 'INITIAL' ELSE 'CONTINUATION' END);
            IF v_mode NOT IN ('INITIAL', 'CONTINUATION', 'FRESH_START') THEN v_mode := 'CONTINUATION'; END IF;
            SELECT original_live INTO v_cycle_start FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;
            v_date := coalesce(NULLIF(v_item->>'start_date', '')::date, CASE WHEN v_mode = 'FRESH_START' OR v_cycle_start IS NULL THEN v_today ELSE v_cycle_start END);
            INSERT INTO crm.r4_campaign_cycles(r4_service_id, assignment_id, cycle_no, cycle_mode, start_date, developer_id, notes, created_by)
            VALUES (v_svc_id, v_asg_id, v_cycle_no, v_mode, v_date, v_who, v_why, u);

            INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
            VALUES (v_who, v_cust_id, v_svc_id, 'DEV_ASSIGNED',
              'Assigned to ' || v_svc.instance_label,
              'You have been assigned to ' || v_svc.instance_label || ' (' || v_svc.category || '). Handover history, creatives & notes are ready.',
              'dev-asg-' || v_asg_id::text)
            ON CONFLICT (dedupe_key) DO NOTHING;
          END IF;

          IF v_rm_id IS NOT NULL AND v_rm_id <> u THEN
            INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
            VALUES (v_rm_id, v_cust_id, v_svc_id, 'DEV_TRANSFERRED',
              v_svc.instance_label || ' Developer Updated',
              'Developer assignment changed on ' || v_svc.instance_label || '. Reason: ' || v_why,
              'rm-devchg-' || v_svc_id::text || '-' || coalesce(v_who::text, 'none') || '-' || extract(epoch from clock_timestamp())::bigint::text)
            ON CONFLICT (dedupe_key) DO NOTHING;
          END IF;

          INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
          VALUES (v_cust_id, v_svc_id, u, v_actor_name, v_actor_role, 'R5_SERVICE_ASSIGNED', jsonb_build_object('role', v_role, 'previous_dev', v_prev_dev, 'new_dev', v_who), coalesce(NULLIF(btrim(v_item->>'reason'), ''), v_why));
        END IF;
      END LOOP;
    END IF;

    v_out := jsonb_build_object('ok', true, 'customer_id', v_cust_id);

  -- =========================================================================
  -- WRITE: primary_work_save (Primary Ads stage progression + Live payment gate)
  -- =========================================================================
  ELSIF p_action = 'primary_work_save' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc_id, 'primary') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    v_mode := btrim(coalesce(p_data->>'work_stage', ''));
    IF v_mode NOT IN ('Requirement Collected', 'Video / Creative Ready', 'Creative Approval', 'Campaign Setup', 'Campaign Live') THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    IF v_mode = 'Campaign Live' THEN
      PERFORM crm.r4_require_service_live(v_svc_id);
      UPDATE crm.r4_service_state SET
        original_live = coalesce(original_live, v_today),
        first_live_used_at = CASE WHEN first_live_approved_by IS NOT NULL AND first_live_used_at IS NULL THEN clock_timestamp() ELSE first_live_used_at END,
        primary_work_stage = v_mode, work_stage_updated_by = u, work_stage_updated_at = now(), updated_at = now()
      WHERE r4_service_id = v_svc_id;
    ELSE
      UPDATE crm.r4_service_state SET
        primary_work_stage = v_mode, work_stage_updated_by = u, work_stage_updated_at = now(), updated_at = now()
      WHERE r4_service_id = v_svc_id;
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'R5_PRIMARY_STAGE', jsonb_build_object('work_stage', v_mode), coalesce(NULLIF(btrim(p_data->>'notes'), ''), 'Stage updated: ' || v_mode));
    v_out := jsonb_build_object('r4_service_id', v_svc_id, 'work_stage', v_mode);

  -- =========================================================================
  -- WRITE: campaign_cycle_select (Continue vs Fresh Start w/ optional explicit start_date)
  -- =========================================================================
  ELSIF p_action = 'campaign_cycle_select' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_mode := p_data->>'cycle_mode';
    IF v_mode NOT IN ('CONTINUATION', 'FRESH_START') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc_id, CASE v_svc.category WHEN 'MAJOR' THEN 'major' ELSE 'primary' END) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    v_date := coalesce(NULLIF(p_data->>'start_date', '')::date, v_today);
    IF v_date > v_today THEN RAISE EXCEPTION 'R4B_INVALID_DATE' USING ERRCODE = '22023'; END IF;

    UPDATE crm.r4_campaign_cycles SET end_date = v_today
    WHERE r4_service_id = v_svc_id AND end_date IS NULL;

    SELECT coalesce(max(cycle_no), 0) + 1 INTO v_cycle_no FROM crm.r4_campaign_cycles WHERE r4_service_id = v_svc_id;
    SELECT id INTO v_asg_id FROM crm.r4_service_assignments WHERE r4_service_id = v_svc_id AND ended_at IS NULL ORDER BY assigned_at DESC LIMIT 1;
    SELECT original_live INTO v_cycle_start FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;

    INSERT INTO crm.r4_campaign_cycles(r4_service_id, assignment_id, cycle_no, cycle_mode, start_date, developer_id, notes, created_by)
    VALUES (
      v_svc_id, v_asg_id, v_cycle_no, v_mode,
      CASE WHEN v_mode = 'FRESH_START' OR v_cycle_start IS NULL THEN v_date ELSE v_cycle_start END,
      u, coalesce(NULLIF(btrim(p_data->>'notes'), ''), 'Campaign continuity selected: ' || v_mode), u
    ) RETURNING id INTO v_refund_id;

    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'CAMPAIGN_CYCLE_' || v_mode, jsonb_build_object('cycle_no', v_cycle_no, 'cycle_mode', v_mode, 'start_date', CASE WHEN v_mode = 'FRESH_START' OR v_cycle_start IS NULL THEN v_date ELSE v_cycle_start END), coalesce(NULLIF(btrim(p_data->>'notes'), ''), 'Cycle mode updated'));

    v_out := (SELECT to_jsonb(cc) FROM crm.r4_campaign_cycles cc WHERE cc.id = v_refund_id);

  -- =========================================================================
  -- WRITE: creative_save / creative_edit / creative_approve / creative_delete
  -- =========================================================================
  ELSIF p_action = 'creative_save' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc_id, CASE v_svc.category WHEN 'MAJOR' THEN 'major' ELSE 'primary' END) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    v_url := btrim(coalesce(p_data->>'gdrive_url', ''));
    IF v_url !~ '^https://' THEN RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023'; END IF;
    v_file_id := crm.r5_extract_gdrive_id(v_url);

    INSERT INTO crm.r4_service_creatives(
      r4_service_id, title, gdrive_url, gdrive_file_id, platform, creative_type, remarks, uploaded_by
    ) VALUES (
      v_svc_id,
      coalesce(NULLIF(btrim(p_data->>'title'), ''), v_svc.instance_label || ' Creative'),
      v_url, v_file_id,
      coalesce(p_data->>'platform', CASE WHEN v_svc.instance_label ILIKE '%Google%' THEN 'GOOGLE_ADS' WHEN v_svc.instance_label ILIKE '%Meta%' THEN 'META_ADS' ELSE 'MAJOR' END),
      coalesce(p_data->>'creative_type', 'VIDEO'),
      NULLIF(btrim(coalesce(p_data->>'remarks', '')), ''),
      u
    ) RETURNING * INTO v_creative;
    INSERT INTO crm.r4_creative_history(creative_id, r4_service_id, action, after_state, actor_id)
    VALUES (v_creative.id, v_svc_id, 'CREATIVE_ADDED', to_jsonb(v_creative), u);

    SELECT rm_user_id INTO v_rm_id FROM crm.r4_customer_rm WHERE customer_id = v_svc.customer_id;
    IF v_rm_id IS NOT NULL AND v_rm_id <> u THEN
      INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
      VALUES (v_rm_id, v_svc.customer_id, v_svc_id, 'CREATIVE_ADDED',
        'New Creative Link Added',
        v_actor_name || ' added a Google Drive link for ' || v_svc.instance_label,
        'creative-' || v_creative.id::text)
      ON CONFLICT (dedupe_key) DO NOTHING;
    END IF;
    v_out := to_jsonb(v_creative);

  ELSIF p_action = 'creative_edit' THEN
    v_creative_id := (p_data->>'creative_id')::uuid;
    SELECT * INTO v_creative FROM crm.r4_service_creatives WHERE id = v_creative_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_creative.r4_service_id;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc.id, CASE v_svc.category WHEN 'MAJOR' THEN 'major' ELSE 'primary' END) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    v_url := coalesce(NULLIF(btrim(p_data->>'gdrive_url'), ''), v_creative.gdrive_url);
    IF v_url !~ '^https://' THEN RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023'; END IF;
    v_file_id := crm.r5_extract_gdrive_id(v_url);
    v_before := to_jsonb(v_creative);
    UPDATE crm.r4_service_creatives SET
      title = coalesce(NULLIF(btrim(p_data->>'title'), ''), title),
      gdrive_url = v_url,
      gdrive_file_id = v_file_id,
      creative_type = coalesce(NULLIF(p_data->>'creative_type', ''), creative_type),
      remarks = coalesce(NULLIF(btrim(p_data->>'remarks'), ''), remarks),
      updated_at = now()
    WHERE id = v_creative_id RETURNING * INTO v_creative;
    INSERT INTO crm.r4_creative_history(creative_id, r4_service_id, action, before_state, after_state, actor_id)
    VALUES (v_creative.id, v_svc.id, 'CREATIVE_EDITED', v_before, to_jsonb(v_creative), u);
    v_out := to_jsonb(v_creative);

  ELSIF p_action = 'creative_approve' THEN
    IF NOT v_is_admin AND NOT v_is_rm THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_creative_id := (p_data->>'creative_id')::uuid;
    SELECT * INTO v_creative FROM crm.r4_service_creatives WHERE id = v_creative_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_creative.r4_service_id;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc.id, 'rm') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    v_post_status := p_data->>'approval_status';
    IF v_post_status NOT IN ('PENDING', 'APPROVED', 'CHANGES_REQUIRED') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    UPDATE crm.r4_service_creatives SET
      approval_status = v_post_status, approved_by = u, approved_at = now(), updated_at = now()
    WHERE id = v_creative_id RETURNING * INTO v_creative;
    INSERT INTO crm.r4_creative_history(creative_id, r4_service_id, action, after_state, actor_id)
    VALUES (v_creative.id, v_creative.r4_service_id, 'CREATIVE_' || v_post_status, to_jsonb(v_creative), u);
    v_out := to_jsonb(v_creative);

  ELSIF p_action = 'creative_delete' THEN
    v_creative_id := (p_data->>'creative_id')::uuid;
    SELECT * INTO v_creative FROM crm.r4_service_creatives WHERE id = v_creative_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_creative.r4_service_id;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc.id, CASE v_svc.category WHEN 'MAJOR' THEN 'major' ELSE 'primary' END) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    UPDATE crm.r4_service_creatives SET active = false, updated_at = now() WHERE id = v_creative_id RETURNING * INTO v_creative;
    INSERT INTO crm.r4_creative_history(creative_id, r4_service_id, action, after_state, actor_id)
    VALUES (v_creative.id, v_svc.id, 'CREATIVE_REMOVED', to_jsonb(v_creative), u);
    v_out := to_jsonb(v_creative);

  -- =========================================================================
  -- WRITE: major_work_save (Website 5 stages + Design Approval ONLY + Timeline + URLs)
  -- =========================================================================
  ELSIF p_action = 'major_work_save' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    IF NOT v_is_admin AND NOT v_is_rm AND NOT crm.r4_service_access(u, v_svc_id, 'major') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    IF v_is_rm AND NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc_id, 'rm') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    IF NULLIF(btrim(coalesce(p_data->>'design_approval', '')), '') IS NOT NULL THEN
      IF p_data->>'design_approval' NOT IN ('PENDING', 'APPROVED', 'CHANGES_REQUIRED') THEN
        RAISE EXCEPTION 'R5_INVALID_DESIGN_APPROVAL' USING ERRCODE = '22023';
      END IF;
      IF NOT v_is_admin AND NOT v_is_rm AND p_data->>'design_approval' = 'APPROVED' THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
      END IF;
    END IF;

    INSERT INTO crm.r4_major_work(
      r4_service_id, work_stage, design_approval, approval_updated_by, approval_updated_at,
      staging_url, live_url, design_preview_url, starting_date, delivery_deadline, summary_note, updated_by
    ) VALUES (
      v_svc_id,
      NULLIF(btrim(coalesce(p_data->>'work_stage', '')), ''),
      coalesce(NULLIF(btrim(coalesce(p_data->>'design_approval', '')), ''), 'PENDING'),
      CASE WHEN NULLIF(btrim(coalesce(p_data->>'design_approval', '')), '') IS NOT NULL THEN u ELSE NULL END,
      CASE WHEN NULLIF(btrim(coalesce(p_data->>'design_approval', '')), '') IS NOT NULL THEN now() ELSE NULL END,
      NULLIF(btrim(coalesce(p_data->>'staging_url', '')), ''),
      NULLIF(btrim(coalesce(p_data->>'live_url', '')), ''),
      NULLIF(btrim(coalesce(p_data->>'design_preview_url', '')), ''),
      NULLIF(p_data->>'starting_date', '')::date,
      NULLIF(p_data->>'delivery_deadline', '')::date,
      NULLIF(btrim(coalesce(p_data->>'summary_note', '')), ''),
      u
    ) ON CONFLICT (r4_service_id) DO UPDATE SET
      work_stage = coalesce(EXCLUDED.work_stage, crm.r4_major_work.work_stage),
      design_approval = coalesce(NULLIF(btrim(coalesce(p_data->>'design_approval', '')), ''), crm.r4_major_work.design_approval),
      approval_updated_by = CASE WHEN NULLIF(btrim(coalesce(p_data->>'design_approval', '')), '') IS NOT NULL THEN u ELSE crm.r4_major_work.approval_updated_by END,
      approval_updated_at = CASE WHEN NULLIF(btrim(coalesce(p_data->>'design_approval', '')), '') IS NOT NULL THEN now() ELSE crm.r4_major_work.approval_updated_at END,
      staging_url = coalesce(EXCLUDED.staging_url, crm.r4_major_work.staging_url),
      live_url = coalesce(EXCLUDED.live_url, crm.r4_major_work.live_url),
      design_preview_url = coalesce(EXCLUDED.design_preview_url, crm.r4_major_work.design_preview_url),
      starting_date = coalesce(EXCLUDED.starting_date, crm.r4_major_work.starting_date),
      delivery_deadline = coalesce(EXCLUDED.delivery_deadline, crm.r4_major_work.delivery_deadline),
      summary_note = coalesce(EXCLUDED.summary_note, crm.r4_major_work.summary_note),
      version = crm.r4_major_work.version + 1,
      updated_by = u,
      updated_at = now();

    IF NULLIF(btrim(coalesce(p_data->>'staging_url', '')), '') IS NOT NULL THEN
      INSERT INTO crm.r4_website_links(r4_service_id, link_kind, url, added_by)
      VALUES (v_svc_id, 'STAGING', btrim(p_data->>'staging_url'), u);
    END IF;
    IF NULLIF(btrim(coalesce(p_data->>'live_url', '')), '') IS NOT NULL THEN
      INSERT INTO crm.r4_website_links(r4_service_id, link_kind, url, added_by)
      VALUES (v_svc_id, 'LIVE', btrim(p_data->>'live_url'), u);
    END IF;

    v_out := (SELECT to_jsonb(mw) FROM crm.r4_major_work mw WHERE mw.r4_service_id = v_svc_id);

  -- =========================================================================
  -- WRITE: note_add / note_edit
  -- =========================================================================
  ELSIF p_action = 'note_add' THEN
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_svc_id := NULLIF(p_data->>'r4_service_id', '')::uuid;
    v_why := btrim(coalesce(p_data->>'note_text', ''));
    IF length(v_why) NOT BETWEEN 1 AND 3000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    IF v_svc_id IS NOT NULL THEN
      SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id;
      IF NOT FOUND OR v_svc.customer_id <> v_cust_id THEN RAISE EXCEPTION 'R4_CROSS_CUSTOMER_ALLOCATION' USING ERRCODE = '42501'; END IF;
      IF v_svc.state = 'CLOSED' THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;
    END IF;

    IF v_is_admin THEN
      v_mode := coalesce(p_data->>'note_channel', 'ADMIN');
    ELSIF v_is_rm AND EXISTS (SELECT 1 FROM crm.r4_customer_rm WHERE customer_id = v_cust_id AND rm_user_id = u) THEN
      v_mode := 'RM';
    ELSIF (v_is_primary_dev OR v_is_major_dev) AND v_svc_id IS NOT NULL
          AND crm.r4_service_access(u, v_svc_id, CASE WHEN v_is_major_dev AND v_svc.category = 'MAJOR' THEN 'major' ELSE 'primary' END) THEN
      v_mode := 'DEVELOPER';
    ELSE
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;

    PERFORM crm.r4b_validate_proof(NULLIF(p_data->>'attachment_provider', ''), NULLIF(btrim(coalesce(p_data->>'attachment_ref', '')), ''));

    INSERT INTO crm.r4_service_notes(
      customer_id, r4_service_id, author_id, author_role, note_channel, note_text, attachment_provider, attachment_ref
    ) VALUES (
      v_cust_id, v_svc_id, u, v_actor_role, v_mode, v_why,
      NULLIF(p_data->>'attachment_provider', ''),
      NULLIF(btrim(coalesce(p_data->>'attachment_ref', '')), '')
    ) RETURNING * INTO v_note;

    INSERT INTO crm.r4_note_revisions(note_id, version, note_text, edited_by)
    VALUES (v_note.id, 1, v_note.note_text, u);

    SELECT rm_user_id INTO v_rm_id FROM crm.r4_customer_rm WHERE customer_id = v_cust_id;
    IF v_rm_id IS NOT NULL AND v_rm_id <> u THEN
      INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
      VALUES (v_rm_id, v_cust_id, v_svc_id, 'NOTE_ADDED',
        'New Note from ' || v_actor_role || ' (' || v_actor_name || ')',
        left(v_why, 180),
        'note-' || v_note.id::text || '-rm')
      ON CONFLICT (dedupe_key) DO NOTHING;
    END IF;
    IF v_svc_id IS NOT NULL THEN
      FOR v_prev_dev IN
        SELECT assignee_id FROM crm.r4_service_assignments WHERE r4_service_id = v_svc_id AND ended_at IS NULL AND assignee_id <> u
      LOOP
        INSERT INTO crm.r4_notifications(recipient_id, customer_id, r4_service_id, event_type, title, body, dedupe_key)
        VALUES (v_prev_dev, v_cust_id, v_svc_id, 'NOTE_ADDED',
          'New Note from ' || v_actor_role || ' (' || v_actor_name || ')',
          left(v_why, 180),
          'note-' || v_note.id::text || '-' || v_prev_dev::text)
        ON CONFLICT (dedupe_key) DO NOTHING;
      END LOOP;
    END IF;

    v_out := to_jsonb(v_note);

  ELSIF p_action = 'note_edit' THEN
    v_note_id := (p_data->>'note_id')::uuid;
    v_why := btrim(coalesce(p_data->>'note_text', ''));
    IF length(v_why) NOT BETWEEN 1 AND 3000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_note FROM crm.r4_service_notes WHERE id = v_note_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023'; END IF;
    IF NOT v_is_admin AND v_note.author_id <> u THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    IF v_note.r4_service_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM crm.r4_services WHERE id = v_note.r4_service_id AND state = 'CLOSED'
    ) THEN RAISE EXCEPTION 'R5_SERVICE_PERMANENTLY_CLOSED' USING ERRCODE = '42501'; END IF;

    UPDATE crm.r4_service_notes SET
      note_text = v_why, version = version + 1, updated_at = now()
    WHERE id = v_note_id RETURNING * INTO v_note;
    INSERT INTO crm.r4_note_revisions(note_id, version, note_text, edited_by)
    VALUES (v_note.id, v_note.version::int, v_note.note_text, u);
    v_out := to_jsonb(v_note);

  ELSE
    RAISE EXCEPTION 'UNKNOWN_ACTION' USING ERRCODE = '22023';
  END IF;

  IF NOT v_read_only AND v_idem_key IS NOT NULL THEN
    INSERT INTO crm.r4_idempotency_keys(action, idempotency_key, actor_id, payload_hash, response)
    VALUES ('r5:' || p_action, v_idem_key, u, v_payload_hash, v_out);
  END IF;

  RETURN v_out;
END
$fn$;

REVOKE ALL ON FUNCTION public.da_crm_r5_operations(text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r5_operations(text, text, jsonb) TO service_role;

-- 100k+ (1 lakh+) users & customers scalability migration:
-- 1. Search trigram GIN indexes & hot B-tree composite/partial indexes
-- 2. Paginated, searchable public.da_crm_list_users_page RPC
-- 3. Scoped/bounded customer_ids + limit/offset support on public.da_crm_r6_wallet
-- 4. Raised offset caps (10,000,000) and indexed search predicates across core, workspace, progress, review, billing views, and support.
BEGIN;

CREATE OR REPLACE FUNCTION crm.da_escape_like(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
STRICT
SET search_path = ''
AS $$
  SELECT replace(replace(replace(p_text, '\', '\\'), '%', '\%'), '_', '\_');
$$;
REVOKE ALL ON FUNCTION crm.da_escape_like(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION crm.da_escape_like(text) TO service_role;

DO $trgm$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
EXCEPTION WHEN insufficient_privilege OR undefined_file OR feature_not_supported THEN
  NULL;
END $trgm$;

DO $idx$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_trgm')
     AND EXISTS (SELECT 1 FROM pg_opclass WHERE opcname = 'gin_trgm_ops') THEN
    CREATE INDEX IF NOT EXISTS customers_search_trgm_idx
      ON crm.customers USING gin ((lower(coalesce(display_name,'') || ' ' || coalesce(business_name,'') || ' ' || coalesce(mobile,'') || ' ' || coalesce(email,''))) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS projects_search_trgm_idx
      ON crm.projects USING gin ((lower(coalesce(project_code,'') || ' ' || coalesce(short_code,''))) gin_trgm_ops);
    CREATE INDEX IF NOT EXISTS profiles_search_trgm_idx
      ON crm.profiles USING gin ((lower(coalesce(full_name,'') || ' ' || coalesce(login_id,'') || ' ' || coalesce(email,'') || ' ' || coalesce(mobile,''))) gin_trgm_ops);
  END IF;
EXCEPTION WHEN insufficient_privilege OR undefined_object THEN
  NULL;
END $idx$;

CREATE INDEX IF NOT EXISTS projects_active_created_idx
  ON crm.projects (created_at DESC, id)
  WHERE deleted_at IS NULL AND state <> 'ARCHIVED';
CREATE INDEX IF NOT EXISTS projects_customer_active_idx
  ON crm.projects (customer_id, created_at DESC, id)
  WHERE deleted_at IS NULL AND state <> 'ARCHIVED';
CREATE INDEX IF NOT EXISTS customers_display_name_id_idx
  ON crm.customers (display_name, id);
CREATE INDEX IF NOT EXISTS customers_portal_user_idx
  ON crm.customers (portal_user_id)
  WHERE portal_user_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS profiles_state_name_id_idx
  ON crm.profiles (state, full_name, id);
CREATE INDEX IF NOT EXISTS roles_role_user_idx
  ON crm.roles (role, user_id);
CREATE INDEX IF NOT EXISTS project_assignments_active_assignee_idx
  ON crm.project_assignments (assignee_id, role, project_id)
  WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS r4_customer_rm_user_idx
  ON crm.r4_customer_rm (rm_user_id, customer_id);
CREATE INDEX IF NOT EXISTS r4_canonical_receipts_cust_ver_idx
  ON crm.r4_canonical_receipts (customer_id, received_date DESC, id)
  WHERE verification_state = 'VERIFIED';
CREATE INDEX IF NOT EXISTS r4_services_customer_idx
  ON crm.r4_services (customer_id, category, short_code);

CREATE OR REPLACE FUNCTION public.da_crm_list_users_page(p_hash text, p_data jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  v_search text;
  v_like text;
  v_role_group text;
  v_state text;
  v_pure_customer boolean;
  v_user_id uuid;
  v_limit int;
  v_offset int;
  v_total bigint;
  v_has_more boolean := false;
  v_rows jsonb := '[]'::jsonb;
BEGIN
  PERFORM crm.require_admin(u);
  IF jsonb_typeof(d) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  v_user_id := nullif(btrim(coalesce(d->>'user_id', '')), '')::uuid;
  v_search := lower(btrim(coalesce(d->>'search', '')));
  IF length(v_search) > 200 THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;
  v_like := CASE WHEN v_search = '' THEN '' ELSE '%' || crm.da_escape_like(v_search) || '%' END;

  v_role_group := lower(btrim(coalesce(d->>'role_group', 'all')));
  IF v_role_group NOT IN ('all', 'staff', 'customer') THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  v_state := upper(btrim(coalesce(d->>'state', 'ALL')));
  IF v_state NOT IN ('ALL', 'ACTIVE', 'INACTIVE', 'DISABLED', 'RESETTING') THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  v_pure_customer := coalesce((d->>'pure_customer')::boolean, false);
  v_limit := greatest(1, least(coalesce((d->>'limit')::int, 50), 100));
  v_offset := greatest(0, least(coalesce((d->>'offset')::int, 0), 10000000));

  WITH filtered AS (
    SELECT pr.id, pr.full_name
    FROM crm.profiles pr
    WHERE (v_user_id IS NULL OR pr.id = v_user_id)
      AND (
      v_role_group = 'all'
      OR (v_role_group = 'staff' AND NOT EXISTS (
        SELECT 1 FROM crm.roles r WHERE r.user_id = pr.id AND r.role = 'CUSTOMER'
      ))
      OR (v_role_group = 'customer' AND EXISTS (
        SELECT 1 FROM crm.roles r WHERE r.user_id = pr.id AND r.role = 'CUSTOMER'
      ) AND (NOT v_pure_customer OR NOT EXISTS (
        SELECT 1 FROM crm.roles r WHERE r.user_id = pr.id AND r.role <> 'CUSTOMER'
      )))
    )
    AND (v_state = 'ALL' OR pr.state::text = v_state)
    AND (
      v_search = ''
      OR lower(coalesce(pr.full_name,'') || ' ' || coalesce(pr.login_id,'') || ' ' || coalesce(pr.email,'') || ' ' || coalesce(pr.mobile,'')) LIKE v_like ESCAPE '\'
    )
  ), counted AS (
    SELECT count(*) AS total FROM filtered
  ), page_plus AS (
    SELECT f.id, row_number() OVER (ORDER BY f.full_name, f.id) AS ord
    FROM filtered f
    ORDER BY f.full_name, f.id
    LIMIT (v_limit + 1) OFFSET v_offset
  ), trimmed AS (
    SELECT id, ord FROM page_plus WHERE ord <= v_limit
  )
  SELECT
    (SELECT total FROM counted),
    EXISTS (SELECT 1 FROM page_plus WHERE ord > v_limit),
    coalesce((SELECT jsonb_agg(crm.user_json(t.id) ORDER BY t.ord) FROM trimmed t), '[]'::jsonb)
  INTO v_total, v_has_more, v_rows;

  RETURN jsonb_build_object(
    'users', v_rows,
    'total', v_total,
    'limit', v_limit,
    'offset', v_offset,
    'hasMore', v_has_more
  );
END $fn$;

REVOKE ALL ON FUNCTION public.da_crm_list_users_page(text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_list_users_page(text, jsonb) TO service_role;

CREATE OR REPLACE FUNCTION public.da_crm_r6_wallet(p_hash text, p_action text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  u uuid := crm.actor(p_hash);
  d jsonb := coalesce(p_data, '{}'::jsonb);
  mode text;
  cid uuid;
  v_has_cids boolean := false;
  v_cids uuid[];
  v_cid_elem jsonb;
  v_search text;
  v_like text;
  v_limit int;
  v_offset int;
  result jsonb;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
  IF jsonb_typeof(d) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;
  IF u IS NULL OR NOT EXISTS (SELECT 1 FROM crm.profiles WHERE id = u AND state = 'ACTIVE') THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  mode := CASE
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role IN ('ADMIN', 'SUPER_ADMIN')) THEN 'ADMIN'
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'RM') THEN 'RM'
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role IN ('PRIMARY_DEV', 'MAJOR_DEV')) THEN 'DEV'
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'CUSTOMER')
         AND NOT EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role <> 'CUSTOMER') THEN 'CUSTOMER'
  END;
  IF mode IS NULL OR p_action NOT IN ('list', 'version', 'detail') THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  IF p_action = 'detail' THEN
    cid := (d->>'customer_id')::uuid;
    IF cid IS NULL THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
  ELSE
    v_has_cids := (d ? 'customer_ids') AND (d->'customer_ids' IS NOT NULL);
    IF v_has_cids THEN
      IF jsonb_typeof(d->'customer_ids') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'customer_ids') > 250 THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
      END IF;
      v_cids := ARRAY[]::uuid[];
      FOR v_cid_elem IN SELECT jsonb_array_elements(d->'customer_ids') LOOP
        IF jsonb_typeof(v_cid_elem) IS DISTINCT FROM 'string' THEN
          RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
        END IF;
        v_cids := array_append(v_cids, (v_cid_elem #>> '{}')::uuid);
      END LOOP;
      IF coalesce(array_length(v_cids, 1), 0) = 0 THEN
        result := '[]'::jsonb;
        IF p_action = 'version' THEN RETURN jsonb_build_object('version', md5(result::text || v_today::text)); END IF;
        RETURN jsonb_build_object('mode', mode, 'rows', result, 'version', md5(result::text || v_today::text));
      END IF;
    END IF;
  END IF;

  v_search := lower(btrim(coalesce(d->>'search', '')));
  IF length(v_search) > 200 THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;
  v_like := CASE WHEN v_search = '' THEN '' ELSE '%' || crm.da_escape_like(v_search) || '%' END;
  v_limit := greatest(1, least(coalesce((d->>'limit')::int, 200), 250));
  v_offset := greatest(0, least(coalesce((d->>'offset')::int, 0), 10000000));

  WITH target_customers AS MATERIALIZED (
    SELECT c.id, c.display_name, c.business_name
    FROM crm.customers c
    WHERE (cid IS NULL OR c.id = cid)
      AND (NOT v_has_cids OR c.id = ANY(v_cids))
      AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers x WHERE x.customer_id = c.id)
      AND EXISTS (
        SELECT 1 FROM crm.projects j
        WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.state <> 'ARCHIVED'
      )
      AND (
        v_search = ''
        OR lower(coalesce(c.display_name,'') || ' ' || coalesce(c.business_name,'') || ' ' || coalesce(c.mobile,'') || ' ' || coalesce(c.email,'')) LIKE v_like ESCAPE '\'
      )
      AND (
        mode = 'ADMIN'
        OR (mode = 'RM' AND EXISTS (SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id = c.id AND rm.rm_user_id = u))
        OR (mode = 'CUSTOMER' AND c.portal_user_id = u)
        OR (mode = 'DEV' AND EXISTS (
          SELECT 1
          FROM crm.r4_services s
          JOIN crm.r4_service_assignments a ON a.r4_service_id = s.id
          JOIN crm.roles r ON r.user_id = u AND r.role = a.role
          JOIN crm.projects j ON j.customer_id = c.id AND j.deleted_at IS NULL AND j.state <> 'ARCHIVED' AND (s.project_id IS NULL OR j.id = s.project_id)
          WHERE s.customer_id = c.id
            AND a.assignee_id = u
            AND a.ended_at IS NULL
            AND ((s.category = 'PRIMARY' AND a.role = 'PRIMARY_DEV') OR (s.category = 'MAJOR' AND a.role = 'MAJOR_DEV'))
            AND NOT EXISTS (SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id = u AND dp.role = a.role AND dp.suspended)
        ))
      )
    ORDER BY c.id
    LIMIT CASE WHEN cid IS NOT NULL OR v_has_cids THEN 250 ELSE v_limit END
    OFFSET CASE WHEN cid IS NOT NULL OR v_has_cids THEN 0 ELSE v_offset END
  ), eligible_services AS (
    SELECT s.*
    FROM crm.r4_services s
    JOIN target_customers c ON c.id = s.customer_id
    WHERE EXISTS (
      SELECT 1 FROM crm.projects j
      WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.state <> 'ARCHIVED' AND (s.project_id IS NULL OR j.id = s.project_id)
    )
    AND (
      mode = 'ADMIN'
      OR mode IN ('RM', 'CUSTOMER')
      OR (mode = 'DEV' AND EXISTS (
        SELECT 1
        FROM crm.r4_service_assignments a
        JOIN crm.roles r ON r.user_id = u AND r.role = a.role
        WHERE a.r4_service_id = s.id
          AND a.assignee_id = u
          AND a.ended_at IS NULL
          AND ((s.category = 'PRIMARY' AND a.role = 'PRIMARY_DEV') OR (s.category = 'MAJOR' AND a.role = 'MAJOR_DEV'))
          AND NOT EXISTS (SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id = u AND dp.role = a.role AND dp.suspended)
      ))
    )
  ), sv AS (
    SELECT s.*, crm.r5_service_balance(s.id) AS bal,
      coalesce((
        SELECT jsonb_agg(jsonb_build_object('period_id', bp.id, 'sequence_no', bp.sequence_no, 'due_date', bp.effective_due_date)
          || crm.r4b_service_period_balance(bp.id, s.id) ORDER BY bp.sequence_no)
        FROM crm.r4_billing_periods bp WHERE bp.member_snapshot ? s.id::text
      ), '[]'::jsonb) AS periods,
      coalesce((
        SELECT jsonb_agg(jsonb_build_object('r4_period_id', pr.r4_period_id, 'status', pr.status, 'promise_date', pr.promise_date, 'created_at', pr.created_at))
        FROM crm.r4_service_promises pr WHERE pr.r4_service_id = s.id AND pr.status = 'ACTIVE'
      ), '[]'::jsonb) AS promises,
      coalesce((
        SELECT sum(a.amount) FROM crm.r6_advance_months a WHERE a.r4_service_id = s.id AND a.state = 'RESERVED'
      ), 0) AS advance,
      CASE WHEN p_action = 'detail' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object('month', a.sequence_no, 'amount', a.amount, 'regular_fee', a.regular_fee, 'state', a.state) ORDER BY a.sequence_no)
        FROM crm.r6_advance_months a WHERE a.r4_service_id = s.id
      ), '[]'::jsonb) ELSE '[]'::jsonb END AS advance_history
    FROM eligible_services s
  ), sc AS (
    SELECT c.id, c.display_name, c.business_name,
      (SELECT j.id FROM crm.projects j WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.state <> 'ARCHIVED'
        AND (mode <> 'DEV' OR EXISTS (SELECT 1 FROM sv WHERE sv.project_id = j.id))
        ORDER BY j.created_at DESC, j.id LIMIT 1) AS project_id,
      (SELECT j.project_code FROM crm.projects j WHERE j.customer_id = c.id AND j.deleted_at IS NULL AND j.state <> 'ARCHIVED'
        AND (mode <> 'DEV' OR EXISTS (SELECT 1 FROM sv WHERE sv.project_id = j.id))
        ORDER BY j.created_at DESC, j.id LIMIT 1) AS project_code,
      (SELECT jsonb_agg(bal || jsonb_build_object(
        'id', s.id, 'project_id', s.project_id, 'instance_label', s.instance_label,
        'category', s.category, 'billing_type', s.billing_type, 'state', s.state,
        'periods', s.periods, 'promises', s.promises, 'advance_reserved', s.advance, 'advance_history', s.advance_history
      ) ORDER BY s.category, s.short_code) FROM sv s WHERE s.customer_id = c.id) AS services,
      CASE WHEN mode = 'DEV' THEN coalesce((SELECT sum((s.bal->>'gross_collected')::numeric) FROM sv s WHERE s.customer_id = c.id), 0)
        ELSE coalesce((SELECT sum(cr.canonical_amount) FROM crm.r4_canonical_receipts cr WHERE cr.customer_id = c.id AND cr.verification_state = 'VERIFIED'), 0) END AS received,
      CASE WHEN mode = 'DEV' THEN (
        SELECT max(cr.received_date)
        FROM crm.r4_payment_allocations pa
        JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
        JOIN sv s ON s.id = pa.r4_service_id
        WHERE s.customer_id = c.id AND cr.verification_state = 'VERIFIED' AND NOT pa.is_reversal
      ) ELSE (
        SELECT max(cr.received_date) FROM crm.r4_canonical_receipts cr WHERE cr.customer_id = c.id AND cr.verification_state = 'VERIFIED'
      ) END AS received_date,
      CASE WHEN p_action = 'detail' AND mode <> 'DEV' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object('date', cr.received_date, 'amount', cr.canonical_amount, 'kind', 'RECEIVED') ORDER BY cr.received_date DESC, cr.id)
        FROM crm.r4_canonical_receipts cr WHERE cr.customer_id = c.id AND cr.verification_state = 'VERIFIED'
      ), '[]'::jsonb)
      WHEN p_action = 'detail' AND mode = 'DEV' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object('date', h.d, 'amount', h.a, 'kind', 'RECEIVED', 'service', h.label) ORDER BY h.d DESC)
        FROM (
          SELECT cr.received_date d, sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END) a, s.instance_label label
          FROM crm.r4_payment_allocations pa
          JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
          JOIN sv s ON s.id = pa.r4_service_id
          WHERE s.customer_id = c.id AND cr.verification_state = 'VERIFIED'
          GROUP BY cr.id, cr.received_date, s.id, s.instance_label
          HAVING sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END) > 0
        ) h
      ), '[]'::jsonb) ELSE '[]'::jsonb END AS history,
      CASE WHEN p_action = 'detail' AND mode <> 'DEV' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object('date', rf.refund_date, 'amount', rf.refund_amount, 'kind', 'REFUND') ORDER BY rf.refund_date DESC)
        FROM crm.r4_payment_refunds rf WHERE rf.customer_id = c.id
      ), '[]'::jsonb)
      WHEN p_action = 'detail' THEN coalesce((
        SELECT jsonb_agg(jsonb_build_object('date', rf.refund_date, 'amount', ra.amount, 'kind', 'REFUND', 'service', s.instance_label) ORDER BY rf.refund_date DESC)
        FROM crm.r4_refund_allocations ra
        JOIN crm.r4_payment_refunds rf ON rf.id = ra.refund_id
        JOIN sv s ON s.id = ra.r4_service_id
        WHERE s.customer_id = c.id
      ), '[]'::jsonb) ELSE '[]'::jsonb END AS refunds
    FROM target_customers c
  )
  SELECT coalesce(jsonb_agg(to_jsonb(sc) ORDER BY sc.id), '[]'::jsonb) INTO result FROM sc;

  IF p_action = 'detail' AND jsonb_array_length(result) = 0 THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  IF p_action = 'version' THEN
    RETURN jsonb_build_object('version', md5(result::text || v_today::text));
  END IF;
  RETURN jsonb_build_object('mode', mode, 'rows', result, 'version', md5(result::text || v_today::text));
END $$;

REVOKE ALL ON FUNCTION public.da_crm_r6_wallet(text, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r6_wallet(text, text, jsonb) TO service_role;

DO $patch_procs$
DECLARE
  def_text text;
BEGIN
  -- 1. public.da_crm_core: raise offset cap to 10,000,000 and use GIN-indexable LIKE patterns.
  def_text := pg_get_functiondef('public.da_crm_core(text,text,jsonb)'::regprocedure);
  IF strpos(def_text, 'offst>1000000 THEN') > 0 THEN
    def_text := replace(def_text, 'offst>1000000 THEN', 'offst>10000000 THEN');
  END IF;
  IF strpos(def_text, $old$strpos(lower(concat_ws(' ',cu.display_name,cu.business_name,cu.mobile,pr.project_code,pr.short_code)),lower(p_data->>'search'))>0$old$) > 0 THEN
    def_text := replace(
      def_text,
      $old$strpos(lower(concat_ws(' ',cu.display_name,cu.business_name,cu.mobile,pr.project_code,pr.short_code)),lower(p_data->>'search'))>0$old$,
      $new$(lower(coalesce(cu.display_name,'')||' '||coalesce(cu.business_name,'')||' '||coalesce(cu.mobile,'')||' '||coalesce(cu.email,'')) LIKE '%'||crm.da_escape_like(lower(p_data->>'search'))||'%' ESCAPE '\' OR lower(coalesce(pr.project_code,'')||' '||coalesce(pr.short_code,'')) LIKE '%'||crm.da_escape_like(lower(p_data->>'search'))||'%' ESCAPE '\')$new$
    );
  END IF;
  EXECUTE def_text;

  -- 2. public.da_crm_customer_workspace: raise offset cap, return account_version, filter state server-side, and use trigram LIKE.
  def_text := pg_get_functiondef('public.da_crm_customer_workspace(text,text,jsonb)'::regprocedure);
  IF strpos(def_text, 'offst NOT BETWEEN 0 AND 1000000 THEN') > 0 THEN
    def_text := replace(
      def_text,
      'offst NOT BETWEEN 0 AND 1000000 THEN',
      $new$offst NOT BETWEEN 0 AND 10000000 OR coalesce(p_data->>'state','') NOT IN ('','all','pending','active','disabled') THEN$new$
    );
  END IF;
  IF strpos(def_text, 'p.login_id,p.state AS account_state,') > 0 AND strpos(def_text, 'account_version') = 0 THEN
    def_text := replace(
      def_text,
      'p.login_id,p.state AS account_state,',
      'p.login_id,p.state AS account_state,p.version AS account_version,'
    );
  END IF;
  IF strpos(def_text, $old$AND (needle='' OR strpos(lower(concat_ws(' ',c.display_name,c.business_name,c.mobile,c.email,c.id)),lower(needle))>0)$old$) > 0 THEN
    def_text := replace(
      def_text,
      $old$AND (needle='' OR strpos(lower(concat_ws(' ',c.display_name,c.business_name,c.mobile,c.email,c.id)),lower(needle))>0)$old$,
      $new$AND (needle='' OR lower(coalesce(c.display_name,'')||' '||coalesce(c.business_name,'')||' '||coalesce(c.mobile,'')||' '||coalesce(c.email,'')) LIKE '%'||crm.da_escape_like(lower(needle))||'%' ESCAPE '\' OR lower(c.id::text) LIKE '%'||crm.da_escape_like(lower(needle))||'%' ESCAPE '\') AND (coalesce(p_data->>'state','') IN ('','all') OR (p_data->>'state'='pending' AND c.portal_user_id IS NULL) OR (p_data->>'state'='active' AND p.state='ACTIVE') OR (p_data->>'state'='disabled' AND c.portal_user_id IS NOT NULL AND p.state<>'ACTIVE'))$new$
    );
  END IF;
  EXECUTE def_text;

  -- 3. Raise 100k offset cap in da_crm_project_review & da_crm_project_progress -> 10,000,000.
  def_text := pg_get_functiondef('public.da_crm_project_review(text,text,jsonb)'::regprocedure);
  IF strpos(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),100000)$old$) > 0 THEN
    def_text := replace(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),100000)$old$, $new$least(coalesce((p_data->>'offset')::integer,0),10000000)$new$);
    EXECUTE def_text;
  END IF;

  def_text := pg_get_functiondef('public.da_crm_project_progress(text,text,jsonb)'::regprocedure);
  IF strpos(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),100000)$old$) > 0 THEN
    def_text := replace(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),100000)$old$, $new$least(coalesce((p_data->>'offset')::integer,0),10000000)$new$);
    EXECUTE def_text;
  END IF;

  -- 4. Raise 1M offset cap in da_crm_r4_payment_views & da_crm_r7_support -> 10,000,000.
  def_text := pg_get_functiondef('public.da_crm_r4_payment_views(text,text,jsonb)'::regprocedure);
  IF strpos(def_text, $old$least(coalesce((p_data->>'offset')::int, 0), 1000000)$old$) > 0 THEN
    def_text := replace(def_text, $old$least(coalesce((p_data->>'offset')::int, 0), 1000000)$old$, $new$least(coalesce((p_data->>'offset')::int, 0), 10000000)$new$);
    EXECUTE def_text;
  END IF;

  def_text := pg_get_functiondef('public.da_crm_r7_support(text,text,jsonb,uuid)'::regprocedure);
  IF strpos(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),1000000)$old$) > 0 THEN
    def_text := replace(def_text, $old$least(coalesce((p_data->>'offset')::integer,0),1000000)$old$, $new$least(coalesce((p_data->>'offset')::integer,0),10000000)$new$);
    EXECUTE def_text;
  END IF;
END
$patch_procs$;

COMMIT;

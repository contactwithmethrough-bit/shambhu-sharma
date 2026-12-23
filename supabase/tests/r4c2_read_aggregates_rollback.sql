-- CRM R4C.2 — Sanitized Reproducible Rollback-Only SQL Test Suite
-- Execute inside a single unconditional BEGIN; ... <migration> ... <this file> ... ROLLBACK;
-- Uses synthetic fixtures ONLY. Zero real customer data, credentials, or permanent writes.

CREATE TEMP TABLE _r4c2_results (
  seq serial PRIMARY KEY,
  test_name text NOT NULL,
  passed boolean NOT NULL,
  evidence text
);

DO $r4c2_tests$
DECLARE
  -- Synthetic IDs & session hashes (hex SHA-256 style strings, fake only)
  v_sa uuid := '00000000-0000-4000-8000-0000000000a1';
  v_adm uuid := '00000000-0000-4000-8000-0000000000a2';
  v_rm1 uuid := '00000000-0000-4000-8000-0000000000b1';
  v_rm2 uuid := '00000000-0000-4000-8000-0000000000b2';
  v_dev1 uuid := '00000000-0000-4000-8000-0000000000c1';
  v_c1u uuid := '00000000-0000-4000-8000-0000000000d1';
  v_c2u uuid := '00000000-0000-4000-8000-0000000000d2';

  h_sa text := repeat('a', 64);
  h_adm text := repeat('b', 64);
  h_aud text := repeat('c', 64);
  h_rm1 text := repeat('d', 64);
  h_rm2 text := repeat('e', 64);
  h_dev1 text := repeat('f', 64);
  h_c1 text := repeat('1', 64);
  h_c2 text := repeat('2', 64);
  h_exp text := repeat('9', 64);
  h_bad text := repeat('0', 64);

  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;
  v_cat_meta uuid;
  v_cat_google uuid;
  v_cust1 uuid;
  v_cust2 uuid;
  v_acct uuid;
  v_pkg_comb uuid;
  v_pkg_sep uuid;
  v_svc1 uuid;
  v_svc2 uuid;
  v_svc3 uuid;
  v_svc4 uuid;
  v_per1 uuid;
  v_per2 uuid;
  v_per3 uuid;
  v_rec_ver uuid;
  v_rec_pend uuid;
  v_rec_void uuid;
  v_res jsonb;
  v_err text;
  v_before_cnt jsonb;
  v_after_cnt jsonb;
  v_leak_keys int;
  v_baseline_cash numeric;
  v_prosecdef boolean;
  v_provol char;
  v_proconfig text[];
  v_legacy_tx_id uuid;
  v_legacy_tx_amt numeric := 0;
  v_legacy_cust_id uuid;
BEGIN
  -- 1. Signature, SECURITY DEFINER, STABLE, search_path=""
  SELECT prosecdef, provolatile, proconfig
  INTO v_prosecdef, v_provol, v_proconfig
  FROM pg_proc
  WHERE oid = 'public.da_crm_r4_payment_views(text,text,jsonb)'::regprocedure;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'rpc_security_definer_stable_search_path',
    v_prosecdef AND v_provol = 's' AND ('search_path=""' = ANY(v_proconfig) OR 'search_path=' = ANY(v_proconfig)),
    format('secdef=%s vol=%s config=%s', v_prosecdef, v_provol, v_proconfig)
  );

  -- 2. ACL service_role ONLY
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'rpc_acl_service_role_only',
    has_function_privilege('service_role', 'public.da_crm_r4_payment_views(text,text,jsonb)', 'EXECUTE')
      AND NOT has_function_privilege('anon', 'public.da_crm_r4_payment_views(text,text,jsonb)', 'EXECUTE')
      AND NOT has_function_privilege('authenticated', 'public.da_crm_r4_payment_views(text,text,jsonb)', 'EXECUTE'),
    'service_role=true, anon=false, authenticated=false'
  );

  -- 3. Invalid & expired session rejection
  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_bad, 'overview_summary', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('invalid_session_rejected', v_err LIKE '42501:%', v_err);

  -- Reuse existing SOLE SUPER_ADMIN user_id only for rolled-back synthetic sessions (zero profile edits)
  SELECT user_id INTO v_sa FROM crm.roles WHERE role = 'SUPER_ADMIN' LIMIT 1;

  -- Create synthetic auth users (rolled back), profiles, roles & sessions
  INSERT INTO auth.users(id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) VALUES
    (v_adm, 'authenticated', 'authenticated', 'r4c2_adm@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_rm1, 'authenticated', 'authenticated', 'r4c2_rm1@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_rm2, 'authenticated', 'authenticated', 'r4c2_rm2@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_dev1, 'authenticated', 'authenticated', 'r4c2_dev1@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_c1u, 'authenticated', 'authenticated', 'r4c2_c1@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_c2u, 'authenticated', 'authenticated', 'r4c2_c2@synth.invalid', '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO crm.profiles(id, login_id, full_name, email, state, must_change_password) VALUES
    (v_adm, 'r4c2_adm', 'Synth Admin', 'r4c2_adm@synth.invalid', 'ACTIVE', false),
    (v_rm1, 'r4c2_rm1', 'Synth RM1', 'r4c2_rm1@synth.invalid', 'ACTIVE', false),
    (v_rm2, 'r4c2_rm2', 'Synth RM2', 'r4c2_rm2@synth.invalid', 'ACTIVE', false),
    (v_dev1, 'r4c2_dev1', 'Synth Dev1', 'r4c2_dev1@synth.invalid', 'ACTIVE', false),
    (v_c1u, 'r4c2_c1', 'Synth Cust1 User', 'r4c2_c1@synth.invalid', 'ACTIVE', false),
    (v_c2u, 'r4c2_c2', 'Synth Cust2 User', 'r4c2_c2@synth.invalid', 'ACTIVE', false);

  INSERT INTO crm.roles(user_id, role) VALUES
    (v_adm, 'ADMIN'),
    (v_rm1, 'RM'),
    (v_rm2, 'RM'),
    (v_dev1, 'PRIMARY_DEV'),
    (v_c1u, 'CUSTOMER'),
    (v_c2u, 'CUSTOMER');

  INSERT INTO crm.sessions(token_hash, user_id, expires_at, audit_mode) VALUES
    (h_sa, v_sa, now() + interval '1 hour', false),
    (h_adm, v_adm, now() + interval '1 hour', false),
    (h_aud, v_sa, now() + interval '1 hour', true),
    (h_rm1, v_rm1, now() + interval '1 hour', false),
    (h_rm2, v_rm2, now() + interval '1 hour', false),
    (h_dev1, v_dev1, now() + interval '1 hour', false),
    (h_c1, v_c1u, now() + interval '1 hour', false),
    (h_c2, v_c2u, now() + interval '1 hour', false),
    (h_exp, v_sa, now() - interval '1 minute', false);

  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_exp, 'overview_summary', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('expired_session_rejected', v_err LIKE '42501:%', v_err);

  -- 4. Empty state check (0 R4 rows persisted)
  v_res := public.da_crm_r4_payment_views(h_sa, 'overview_summary', '{}'::jsonb);
  v_baseline_cash := (v_res->'canonical_cash_global'->>'combined_non_double_counted_total')::numeric;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'empty_state_overview_and_baseline_56580',
    v_baseline_cash = 56580
      AND (v_res->'current_balances'->>'total_outstanding')::numeric = 0
      AND (v_res->'pending_verification'->>'count')::int = 0
      AND (v_res->'unallocated_verified'->>'count')::int = 0
      AND (v_res->>'email_dispatch_enabled')::boolean = false,
    format('baseline=%s outstanding=%s email=%s', v_baseline_cash, v_res->'current_balances'->>'total_outstanding', v_res->>'email_dispatch_enabled')
  );

  v_res := public.da_crm_r4_payment_views(h_sa, 'customers_billing_list', '{}'::jsonb);
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('empty_customers_billing_list', (v_res->>'total')::int = 0 AND jsonb_array_length(v_res->'rows') = 0, v_res->>'total');

  -- 5. Date range validation
  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_sa, 'overview_summary', jsonb_build_object('from_date', '2026-12-25', 'to_date', '2026-12-20'));
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('date_range_inverted_rejected', v_err LIKE '22023:%', v_err);

  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_sa, 'overview_summary', jsonb_build_object('from_date', '2024-01-01', 'to_date', '2026-12-23'));
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('date_range_over_366_days_rejected', v_err LIKE '22023:%', v_err);

  -- Create synthetic customers & R4 fixtures using authoritative R4B RPC
  SELECT id INTO v_cat_meta FROM crm.service_catalog WHERE service_key = 'meta_ads' AND active LIMIT 1;
  SELECT id INTO v_cat_google FROM crm.service_catalog WHERE service_key = 'google_ads' AND active LIMIT 1;

  INSERT INTO crm.customers(display_name, business_name, portal_user_id) VALUES ('Synth Customer One', 'Synth Biz One', v_c1u) RETURNING id INTO v_cust1;
  INSERT INTO crm.customers(display_name, business_name, portal_user_id) VALUES ('Synth Customer Two', 'Synth Biz Two', v_c2u) RETURNING id INTO v_cust2;

  -- Assign RM1 to cust1 ONLY (cust2 has no RM)
  PERFORM public.da_crm_r4_payments(h_sa, 'rm_set', jsonb_build_object('customer_id', v_cust1, 'rm_user_id', v_rm1, 'reason', 'Synth RM assignment'));

  -- Create receiving account
  v_res := public.da_crm_r4_payments(h_sa, 'account_save', jsonb_build_object('code', 'SYNTH_BANK_01', 'label', 'Synth Test Bank', 'account_type', 'BANK', 'gst_default', 'WITH_GST'));
  v_acct := (v_res->>'id')::uuid;

  -- Create services (2x Meta Ads in COMBINED pkg for cust1, 1x Google Ads in SEPARATE pkg for cust1, 1x Meta Ads for cust2)
  v_res := public.da_crm_r4_payments(h_sa, 'service_create', jsonb_build_object('customer_id', v_cust1, 'catalog_service_id', v_cat_meta, 'instance_label', 'Meta Tower A', 'billing_type', 'MONTHLY', 'agreed_amount', 12000));
  v_svc1 := (v_res->'service'->>'id')::uuid;
  v_res := public.da_crm_r4_payments(h_sa, 'service_create', jsonb_build_object('customer_id', v_cust1, 'catalog_service_id', v_cat_meta, 'instance_label', 'Meta Villa B', 'billing_type', 'MONTHLY', 'agreed_amount', 8000));
  v_svc2 := (v_res->'service'->>'id')::uuid;
  v_res := public.da_crm_r4_payments(h_sa, 'service_create', jsonb_build_object('customer_id', v_cust1, 'catalog_service_id', v_cat_google, 'instance_label', 'Google Brand', 'billing_type', 'MONTHLY', 'agreed_amount', 6000));
  v_svc3 := (v_res->'service'->>'id')::uuid;
  v_res := public.da_crm_r4_payments(h_sa, 'service_create', jsonb_build_object('customer_id', v_cust2, 'catalog_service_id', v_cat_meta, 'instance_label', 'Cust2 Meta', 'billing_type', 'MONTHLY', 'agreed_amount', 10000));
  v_svc4 := (v_res->'service'->>'id')::uuid;

  -- Create combined package (svc1 + svc2) and separate packages (svc3, svc4)
  v_res := public.da_crm_r4_payments(h_sa, 'package_create', jsonb_build_object('customer_id', v_cust1, 'mode', 'COMBINED', 'billing_kind', 'RECURRING', 'next_due', (v_today - 5)::text));
  v_pkg_comb := (v_res->>'id')::uuid;
  v_res := public.da_crm_r4_payments(h_sa, 'package_add_member', jsonb_build_object('package_id', v_pkg_comb, 'r4_service_id', v_svc1, 'version', 1, 'reason', 'Add svc1'));
  PERFORM public.da_crm_r4_payments(h_sa, 'package_add_member', jsonb_build_object('package_id', v_pkg_comb, 'r4_service_id', v_svc2, 'version', (v_res->>'version')::bigint, 'reason', 'Add svc2'));

  v_res := public.da_crm_r4_payments(h_sa, 'period_create_initial', jsonb_build_object('package_id', v_pkg_comb, 'version', 3, 'due_date', (v_today - 5)::text));
  v_per1 := (v_res->>'id')::uuid;

  v_res := public.da_crm_r4_payments(h_sa, 'package_create', jsonb_build_object('customer_id', v_cust1, 'mode', 'SEPARATE', 'billing_kind', 'RECURRING', 'next_due', v_today::text));
  v_pkg_sep := (v_res->>'id')::uuid;
  PERFORM public.da_crm_r4_payments(h_sa, 'package_add_member', jsonb_build_object('package_id', v_pkg_sep, 'r4_service_id', v_svc3, 'version', 1, 'reason', 'Add svc3'));
  v_res := public.da_crm_r4_payments(h_sa, 'period_create_initial', jsonb_build_object('package_id', v_pkg_sep, 'version', 2, 'due_date', v_today::text));
  v_per2 := (v_res->>'id')::uuid;

  -- Cust2 package (upcoming renewal)
  v_res := public.da_crm_r4_payments(h_sa, 'package_create', jsonb_build_object('customer_id', v_cust2, 'mode', 'SEPARATE', 'billing_kind', 'RECURRING', 'next_due', (v_today + 10)::text));
  PERFORM public.da_crm_r4_payments(h_sa, 'package_add_member', jsonb_build_object('package_id', (v_res->>'id')::uuid, 'r4_service_id', v_svc4, 'version', 1, 'reason', 'Add svc4'));
  v_res := public.da_crm_r4_payments(h_sa, 'period_create_initial', jsonb_build_object('package_id', (v_res->>'id')::uuid, 'version', 2, 'due_date', (v_today + 10)::text));
  v_per3 := (v_res->>'id')::uuid;

  -- Record 3 R4_DIRECT receipts on cust1: VERIFIED ₹20,000, PENDING ₹9,000, VOID ₹5,000
  v_res := public.da_crm_r4_payments(h_sa, 'receipt_record', jsonb_build_object(
    'customer_id', v_cust1, 'amount', 20000, 'received_date', v_today::text,
    'payment_method', 'UPI', 'receiving_account_id', v_acct, 'transaction_ref', 'SYNTH-REF-VER-1', 'gst_type', 'UNCONFIRMED'
  ));
  v_rec_ver := (v_res->'canonical'->>'id')::uuid;
  PERFORM public.da_crm_r4_payments(h_sa, 'receipt_verify', jsonb_build_object('canonical_receipt_id', v_rec_ver, 'confirmed', true));

  v_res := public.da_crm_r4_payments(h_sa, 'receipt_record', jsonb_build_object(
    'customer_id', v_cust1, 'amount', 9000, 'received_date', v_today::text,
    'payment_method', 'NEFT', 'receiving_account_id', v_acct, 'transaction_ref', 'SYNTH-REF-PEND-1', 'gst_type', 'UNCONFIRMED'
  ));
  v_rec_pend := (v_res->'canonical'->>'id')::uuid;

  v_res := public.da_crm_r4_payments(h_sa, 'receipt_record', jsonb_build_object(
    'customer_id', v_cust1, 'amount', 5000, 'received_date', v_today::text,
    'payment_method', 'CASH', 'receiving_account_id', v_acct, 'transaction_ref', 'SYNTH-REF-VOID-1', 'gst_type', 'WITHOUT_GST'
  ));
  v_rec_void := (v_res->'canonical'->>'id')::uuid;
  -- Void via VOID_RECEIPT correction (approved owner decision)
  v_res := public.da_crm_r4_payments(h_sa, 'correction_request', jsonb_build_object('canonical_receipt_id', v_rec_void, 'operation', 'VOID_RECEIPT', 'reason', 'Synth reject pending receipt'));
  PERFORM public.da_crm_r4_payments(h_sa, 'correction_confirm', jsonb_build_object('correction_id', (v_res->>'id')::uuid, 'confirmed', true));

  -- Split allocate ₹20,000 -> ₹12,000 (svc1 full) + ₹4,000 (svc2 partial); ₹4,000 unallocated!
  PERFORM public.da_crm_r4_payments(h_sa, 'payment_allocate', jsonb_build_object(
    'canonical_receipt_id', v_rec_ver, 'reason', 'Synth split allocation',
    'allocations', jsonb_build_array(
      jsonb_build_object('r4_period_id', v_per1, 'r4_service_id', v_svc1, 'amount', 12000),
      jsonb_build_object('r4_period_id', v_per1, 'r4_service_id', v_svc2, 'amount', 4000)
    )
  ));

  -- Activate svc1 & assign DEV1 to svc1 (leaves svc2, svc3, svc4 unassigned to DEV1)
  PERFORM public.da_crm_r4_payments(h_sa, 'service_activate', jsonb_build_object('r4_service_id', v_svc1, 'version', 1, 'reason', 'Synth activate'));
  PERFORM public.da_crm_r4_payments(h_sa, 'assign_developer', jsonb_build_object('r4_service_id', v_svc1, 'role', 'PRIMARY_DEV', 'assignee_id', v_dev1, 'reason', 'Synth assign'));

  -- Schedule future fee change on svc1 (frozen M1 stays 12000)
  PERFORM public.da_crm_r4_payments(h_sa, 'service_schedule_fee_change', jsonb_build_object('r4_service_id', v_svc1, 'version', 2, 'next_month_amount', 14000, 'effective_month', 2, 'reason', 'Synth fee revision'));

  -- Add promise by RM1 on svc2 (overdue balance ₹4,000)
  PERFORM public.da_crm_r4_payments(h_rm1, 'service_promise_set', jsonb_build_object('r4_service_id', v_svc2, 'r4_period_id', v_per1, 'promise_date', (v_today + 3)::text, 'promise_kind', 'FIRST_BALANCE', 'reason', 'Synth promise'));

  -- Set pending correction on v_rec_ver (checks has_pending_correction flag in receipts_list)
  PERFORM public.da_crm_r4_payments(h_adm, 'correction_request', jsonb_build_object('canonical_receipt_id', v_rec_ver, 'operation', 'EDIT_METADATA', 'payload', jsonb_build_object('gst_type', 'WITH_GST'), 'reason', 'Synth metadata fix'));

  -- Sync renewal terms next_due_date for svc1, svc2, svc3, svc4
  PERFORM public.da_crm_r4_payments(h_sa, 'package_set_renewal_date', jsonb_build_object('package_id', v_pkg_comb, 'version', 4, 'renewal_date', (v_today + 12)::text, 'reason', 'Synth renewal sync'));
  PERFORM public.da_crm_r4_payments(h_sa, 'package_set_renewal_date', jsonb_build_object('package_id', v_pkg_sep, 'version', 3, 'renewal_date', (v_today + 20)::text, 'reason', 'Synth renewal sync'));

  -- Register an existing legacy verified tx canonically (verify ZERO double counting!)
  SELECT t.id, t.amount INTO v_legacy_tx_id, v_legacy_tx_amt
  FROM crm.payment_transactions t
  WHERE t.verification_state = 'VERIFIED'
    AND NOT EXISTS (SELECT 1 FROM crm.intake_v3_allocations a WHERE a.transaction_id = t.id)
  LIMIT 1;
  IF v_legacy_tx_id IS NOT NULL THEN
    PERFORM public.da_crm_r4_payments(h_sa, 'receipt_register_legacy', jsonb_build_object('source_type', 'LEGACY_TX', 'source_id', v_legacy_tx_id, 'reason', 'Synth canonical registration check'));
  END IF;

  -- Snapshot table counts before running all 7 aggregate reads
  SELECT jsonb_build_object(
    'receipts', (SELECT count(*) FROM crm.r4_canonical_receipts),
    'allocs', (SELECT count(*) FROM crm.r4_payment_allocations),
    'periods', (SELECT count(*) FROM crm.r4_billing_periods),
    'services', (SELECT count(*) FROM crm.r4_services),
    'audit', (SELECT count(*) FROM crm.r4_package_actions)
  ) INTO v_before_cnt;

  -- 6. overview_summary math (R4_DIRECT=20000, legacy=56580 -> combined=76580, ZERO double count; pending=9000; void excluded; unalloc=4000; outstanding=20000; overdue=4000; due_today=6000)
  v_res := public.da_crm_r4_payment_views(h_sa, 'overview_summary', jsonb_build_object('from_date', (v_today - 7)::text, 'to_date', v_today::text));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'overview_summary_exact_math_no_double_count',
    (v_res->'period_collection'->>'r4_direct_verified_total')::numeric = 20000
      AND (v_res->'canonical_cash_global'->>'combined_non_double_counted_total')::numeric = 76580
      AND (v_res->'pending_verification'->>'count')::int = 1
      AND (v_res->'pending_verification'->>'total')::numeric = 9000
      AND (v_res->'unallocated_verified'->>'count')::int = (1 + CASE WHEN v_legacy_tx_id IS NOT NULL THEN 1 ELSE 0 END)
      AND (v_res->'unallocated_verified'->>'total')::numeric = (4000 + coalesce(v_legacy_tx_amt, 0))
      AND (v_res->'current_balances'->>'total_outstanding')::numeric = 20000
      AND (v_res->'current_balances'->>'overdue_total')::numeric = 4000
      AND (v_res->'current_balances'->>'due_today_total')::numeric = 6000
      AND jsonb_array_length(v_res->'collection_trend') >= 1,
    format('combined=%s r4_direct=%s legacy_reg_amt=%s pend=%s unalloc=%s out=%s ovd=%s due_today=%s',
      v_res->'canonical_cash_global'->>'combined_non_double_counted_total',
      v_res->'period_collection'->>'r4_direct_verified_total',
      coalesce(v_legacy_tx_amt, 0),
      v_res->'pending_verification'->>'total',
      v_res->'unallocated_verified'->>'total',
      v_res->'current_balances'->>'total_outstanding',
      v_res->'current_balances'->>'overdue_total',
      v_res->'current_balances'->>'due_today_total')
  );

  -- 7. ADMIN allowed overview_summary & audit mode allowed overview_summary
  v_res := public.da_crm_r4_payment_views(h_adm, 'overview_summary', '{}'::jsonb);
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('admin_overview_allowed', (v_res->'canonical_cash_global'->>'combined_non_double_counted_total')::numeric = 76580, 'OK');

  v_res := public.da_crm_r4_payment_views(h_aud, 'overview_summary', '{}'::jsonb);
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('audit_mode_read_allowed', (v_res->'canonical_cash_global'->>'combined_non_double_counted_total')::numeric = 76580, 'OK');

  -- 8. Audit mode blocks writes on da_crm_r4_payments
  BEGIN
    PERFORM public.da_crm_r4_payments(h_aud, 'account_save', jsonb_build_object('code', 'NOPE', 'label', 'Nope', 'account_type', 'BANK'));
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('audit_mode_blocks_writes', v_err LIKE '42501:%', v_err);

  -- 9. customers_billing_list filters & accuracy
  v_res := public.da_crm_r4_payment_views(h_sa, 'customers_billing_list', jsonb_build_object('status', 'overdue'));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'customers_billing_overdue_filter',
    (v_res->>'total')::int = 1
      AND (v_res->'rows'->0->>'customer_id')::uuid = v_cust1
      AND (v_res->'rows'->0->>'billed')::numeric = 26000
      AND (v_res->'rows'->0->>'allocated')::numeric = 16000
      AND (v_res->'rows'->0->>'outstanding')::numeric = 10000
      AND (v_res->'rows'->0->>'overdue')::numeric = 4000
      AND (v_res->'rows'->0->>'unallocated')::numeric = 4000
      AND (v_res->'rows'->0->>'pending_count')::int = 1,
    (v_res->'rows'->0)::text
  );

  v_res := public.da_crm_r4_payment_views(h_sa, 'customers_billing_list', jsonb_build_object('status', 'unpaid', 'search', 'Synth Biz Two'));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('customers_billing_unpaid_search', (v_res->>'total')::int = 1 AND (v_res->'rows'->0->>'customer_id')::uuid = v_cust2, v_res->>'total');

  -- 10. receipts_list filters + pending correction flag + unallocated_only (scoped to R4_DIRECT)
  v_res := public.da_crm_r4_payment_views(h_sa, 'receipts_list', jsonb_build_object('source_type', 'R4_DIRECT', 'unallocated_only', true));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'receipts_list_unallocated_and_corr_flag',
    (v_res->>'total')::int = 1
      AND (v_res->'rows'->0->>'canonical_receipt_id')::uuid = v_rec_ver
      AND (v_res->'rows'->0->>'has_pending_correction')::boolean = true
      AND (v_res->'rows'->0->'balance'->>'remaining')::numeric = 4000,
    v_res->'rows'->0->>'transaction_ref'
  );

  v_res := public.da_crm_r4_payment_views(h_sa, 'receipts_list', jsonb_build_object('verification_state', 'VOID'));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('receipts_list_void_filter', (v_res->>'total')::int = 1 AND (v_res->'rows'->0->>'canonical_receipt_id')::uuid = v_rec_void, v_res->>'total');

  -- 11. list_upcoming_renewals + RM isolation + frozen fee preserved
  v_res := public.da_crm_r4_payment_views(h_rm1, 'list_upcoming_renewals', jsonb_build_object('days_ahead', 30));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'renewals_rm1_assigned_only',
    (v_res->>'total')::int = 3
      AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_res->'rows') x WHERE (x->>'customer_id')::uuid = v_cust2),
    'rm1_total=' || (v_res->>'total')
  );

  v_res := public.da_crm_r4_payment_views(h_rm2, 'list_upcoming_renewals', jsonb_build_object('days_ahead', 30));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('renewals_rm2_isolated_empty', (v_res->>'total')::int = 0, 'rm2_total=' || (v_res->>'total'));

  -- 12. promises_list + RM isolation + original due unchanged
  v_res := public.da_crm_r4_payment_views(h_rm1, 'promises_list', jsonb_build_object('status', 'ACTIVE'));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'promises_list_rm1_original_due_intact',
    (v_res->>'total')::int = 1
      AND (v_res->'rows'->0->>'original_due_date')::date = (v_today - 5)
      AND (v_res->'rows'->0->>'promise_date')::date = (v_today + 3)
      AND (v_res->'rows'->0->>'remaining_balance')::numeric = 4000,
    format('orig=%s prom=%s rem=%s', v_res->'rows'->0->>'original_due_date', v_res->'rows'->0->>'promise_date', v_res->'rows'->0->>'remaining_balance')
  );

  v_res := public.da_crm_r4_payment_views(h_rm2, 'promises_list', '{}'::jsonb);
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('promises_list_rm2_empty', (v_res->>'total')::int = 0, v_res->>'total');

  -- 13. service_reminder_read (RM1 allowed cust1, denied cust2)
  v_res := public.da_crm_r4_payment_views(h_rm1, 'service_reminder_read', jsonb_build_object('r4_service_id', v_svc1));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('reminder_read_rm1_allowed_email_off', (v_res->>'email_dispatch_enabled')::boolean = false, v_res::text);

  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_rm1, 'service_reminder_read', jsonb_build_object('r4_service_id', v_svc4));
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('reminder_read_cross_customer_blocked', v_err LIKE '42501:%', v_err);

  -- 14. RM receipt redaction check via R4B customer_ledger + blocked from aggregate receipt views
  v_res := public.da_crm_r4_payments(h_rm1, 'customer_ledger', jsonb_build_object('customer_id', v_cust1));
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('rm_customer_ledger_receipts_redacted', jsonb_array_length(v_res->'receipts') = 0 AND v_res->'canonical_cash_global' = 'null'::jsonb, 'receipts=[]');

  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_rm1, 'receipts_list', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('rm_blocked_receipts_list', v_err LIKE '42501:%', v_err);

  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_rm1, 'overview_summary', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('rm_blocked_overview_summary', v_err LIKE '42501:%', v_err);

  -- 15. Developer isolation & ZERO financial key leakage
  v_res := public.da_crm_r4_payment_views(h_dev1, 'developer_services_list', '{}'::jsonb);
  SELECT count(*) INTO v_leak_keys
  FROM jsonb_array_elements(v_res->'rows') row_obj,
       LATERAL jsonb_object_keys(row_obj) k
  WHERE k ~* '(amount|fee|balance|receipt|utr|ref|proof|bank|account|gst|tax)';
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES (
    'developer_services_isolated_zero_finance_leak',
    (v_res->>'total')::int = 1
      AND (v_res->'rows'->0->>'r4_service_id')::uuid = v_svc1
      AND (v_res->'rows'->0->>'advance_verified')::boolean = true
      AND (v_res->'rows'->0->>'full_first_paid')::boolean = true
      AND v_leak_keys = 0,
    format('total=%s leak_keys=%s', v_res->>'total', v_leak_keys)
  );

  -- 16. Customer blocked from ALL aggregate views (payment portal deferred)
  FOR v_err IN
    SELECT act FROM unnest(ARRAY['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list']) AS act
  LOOP
    BEGIN
      PERFORM public.da_crm_r4_payment_views(h_c1, v_err, jsonb_build_object('r4_service_id', v_svc1));
      INSERT INTO _r4c2_results(test_name, passed, evidence) VALUES ('customer_blocked_' || v_err, false, 'NO_ERROR');
    EXCEPTION WHEN OTHERS THEN
      INSERT INTO _r4c2_results(test_name, passed, evidence) VALUES ('customer_blocked_' || v_err, SQLSTATE = '42501', SQLSTATE || ':' || SQLERRM);
    END;
  END LOOP;

  -- 17. Invalid action rejected cleanly
  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_sa, 'nonexistent_op', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('invalid_action_rejected', v_err LIKE '22023:%', v_err);

  -- 18. Zero mutations from all aggregate reads
  SELECT jsonb_build_object(
    'receipts', (SELECT count(*) FROM crm.r4_canonical_receipts),
    'allocs', (SELECT count(*) FROM crm.r4_payment_allocations),
    'periods', (SELECT count(*) FROM crm.r4_billing_periods),
    'services', (SELECT count(*) FROM crm.r4_services),
    'audit', (SELECT count(*) FROM crm.r4_package_actions)
  ) INTO v_after_cnt;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('aggregate_reads_zero_mutations', v_before_cnt = v_after_cnt, v_after_cnt::text);

  -- 19. service_reminder_read null ID edge case
  BEGIN
    PERFORM public.da_crm_r4_payment_views(h_sa, 'service_reminder_read', '{}'::jsonb);
    v_err := 'NO_ERROR';
  EXCEPTION WHEN OTHERS THEN v_err := SQLSTATE || ':' || SQLERRM;
  END;
  INSERT INTO _r4c2_results(test_name, passed, evidence)
  VALUES ('reminder_read_null_id_check', v_err LIKE '22023:%', 'got=' || v_err);

END
$r4c2_tests$;

SELECT
  count(*) AS total_tests,
  count(*) FILTER (WHERE passed) AS passed,
  count(*) FILTER (WHERE NOT passed) AS failed,
  jsonb_agg(jsonb_build_object('seq', seq, 'test', test_name, 'passed', passed, 'evidence', evidence) ORDER BY seq) AS details
FROM _r4c2_results;

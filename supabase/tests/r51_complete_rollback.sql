-- ============================================================================
-- Digital Adbird CRM — R5.1 Complete Rollback Verification Suite
-- File: supabase/tests/r51_complete_rollback.sql
-- Execute wrapped around 20261224020000_r51_complete_operations.sql inside:
--   BEGIN; <migration SQL> <this file> ROLLBACK;
-- ============================================================================

DO $r51_tests$
DECLARE
  v_sa_id uuid;
  v_sa_hash text := md5('r51-sa-1') || md5('r51-sa-2');
  v_rm_id uuid;
  v_rm_hash text := md5('r51-rm-1') || md5('r51-rm-2');
  v_dev_id uuid;
  v_dev_hash text := md5('r51-dev-1') || md5('r51-dev-2');
  v_mdev_id uuid;
  v_mdev_hash text := md5('r51-mdev-1') || md5('r51-mdev-2');

  v_cust_id uuid;
  v_google_cat uuid;
  v_meta_cat uuid;
  v_web_cat uuid;
  v_acct_id uuid;
  v_fp jsonb;
  v_ws jsonb;
  v_google_svc uuid;
  v_meta_svc uuid;
  v_web_svc uuid;
  v_rec_id uuid;
  v_cr_id uuid;
  v_dev_dash jsonb;
  v_rm_dash jsonb;
  v_accts jsonb;
BEGIN
  SELECT p.id INTO v_sa_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'SUPER_ADMIN' LIMIT 1;
  SELECT p.id INTO v_rm_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'RM' LIMIT 1;
  SELECT p.id INTO v_dev_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'PRIMARY_DEV' LIMIT 1;
  SELECT p.id INTO v_mdev_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'MAJOR_DEV' LIMIT 1;

  INSERT INTO crm.sessions(token_hash, user_id, expires_at, audit_mode) VALUES
    (v_sa_hash, v_sa_id, now() + interval '1 hour', false),
    (v_rm_hash, v_rm_id, now() + interval '1 hour', false),
    (v_dev_hash, v_dev_id, now() + interval '1 hour', false),
    (v_mdev_hash, v_mdev_id, now() + interval '1 hour', false);

  SELECT id INTO v_google_cat FROM crm.service_catalog WHERE label = 'Google Ads' LIMIT 1;
  SELECT id INTO v_meta_cat FROM crm.service_catalog WHERE label = 'Meta Ads' LIMIT 1;
  SELECT id INTO v_web_cat FROM crm.service_catalog WHERE label = 'Website' LIMIT 1;
  SELECT id INTO v_acct_id FROM crm.r4_receiving_accounts WHERE active LIMIT 1;

  -- Test accounts_public
  v_accts := public.da_crm_r5_operations(v_sa_hash, 'accounts_public', '{}'::jsonb);
  IF jsonb_array_length(v_accts) < 1 THEN
    RAISE EXCEPTION 'R51_TEST_FAIL: accounts_public empty';
  END IF;

  INSERT INTO crm.customers(display_name, business_name)
  VALUES ('R51 Test Customer', 'R51 Shop') RETURNING id INTO v_cust_id;

  -- First payment with Monthly + One-Time + agreed > original edge case + split distribution
  v_fp := public.da_crm_r5_operations(v_sa_hash, 'first_payment_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'amount', 15000,
    'received_date', (now() AT TIME ZONE 'Asia/Kolkata')::date,
    'payment_method', 'UPI',
    'gst_type', 'WITH_GST',
    'receiving_account_id', v_acct_id,
    'services', jsonb_build_array(
      jsonb_build_object('catalog_service_id', v_google_cat, 'billing_type', 'MONTHLY', 'original_service_amount', 6000, 'agreed_amount', 8000),
      jsonb_build_object('catalog_service_id', v_meta_cat, 'billing_type', 'MONTHLY', 'original_service_amount', 8000, 'agreed_amount', 6000),
      jsonb_build_object('catalog_service_id', v_web_cat, 'billing_type', 'ONE_TIME', 'original_service_amount', 20000, 'agreed_amount', 15000)
    ),
    'allocations', jsonb_build_array(
      jsonb_build_object('catalog_service_id', v_google_cat, 'amount', 8000),
      jsonb_build_object('catalog_service_id', v_meta_cat, 'amount', 4000)
    ),
    'idempotency_key', 'r51-fp-001'
  ));
  v_rec_id := (v_fp->'canonical'->>'id')::uuid;

  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  SELECT (x->>'id')::uuid INTO v_google_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Google Ads';
  SELECT (x->>'id')::uuid INTO v_meta_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Meta Ads';
  SELECT (x->>'id')::uuid INTO v_web_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Website';

  IF (SELECT (x->>'price_above_original')::boolean FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text) IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'R51_TEST_FAIL: price_above_original flag missing when agreed > original';
  END IF;

  -- Test payment_redistribute without double-counting receipt
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'payment_redistribute', jsonb_build_object(
    'canonical_receipt_id', v_rec_id,
    'allocations', jsonb_build_array(
      jsonb_build_object('r4_service_id', v_google_svc, 'amount', 8000),
      jsonb_build_object('r4_service_id', v_meta_svc, 'amount', 5000),
      jsonb_build_object('r4_service_id', v_web_svc, 'amount', 2000)
    ),
    'reason', 'Adjusted split across all three services',
    'idempotency_key', 'r51-redist-001'
  ));

  -- Test refund_save with refund_account_id & refund_proof_ref
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'refund_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'r4_service_id', v_web_svc,
    'canonical_receipt_id', v_rec_id,
    'refund_scope', 'PARTIAL',
    'refund_amount', 1000,
    'refund_mode', 'BANK_TRANSFER',
    'refund_account_id', v_acct_id,
    'refund_proof_provider', 'SUPABASE_STORAGE',
    'refund_proof_ref', 'r5-proofs/' || v_cust_id::text || '/refund1.png',
    'refund_proof_mime', 'image/png',
    'post_status', 'CONTINUE',
    'reason', 'Partial Website refund test',
    'idempotency_key', 'r51-ref-001'
  ));

  -- Block payment_divide attempting to allocate already-refunded portion on receipt
  BEGIN
    PERFORM public.da_crm_r5_operations(v_sa_hash, 'payment_divide', jsonb_build_object(
      'canonical_receipt_id', v_rec_id,
      'allocations', jsonb_build_array(jsonb_build_object('r4_service_id', v_meta_svc, 'amount', 500)),
      'idempotency_key', 'r51-over-div'
    ));
    RAISE EXCEPTION 'R51_TEST_FAIL: Allowed dividing already-refunded receipt balance';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%R4_EXCEEDS_RECEIPT_BALANCE%' THEN
      RAISE EXCEPTION 'R51_TEST_FAIL: unexpected error %', SQLERRM;
    END IF;
  END;

  -- Test assignments + developer_dashboard + rm_dashboard + primary_work_save + creative_edit + major_work_save
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'assignments_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'rm_user_id', v_rm_id,
    'assignments', jsonb_build_array(
      jsonb_build_object('r4_service_id', v_google_svc, 'assignee_id', v_dev_id, 'cycle_mode', 'INITIAL'),
      jsonb_build_object('r4_service_id', v_web_svc, 'assignee_id', v_mdev_id, 'cycle_mode', 'INITIAL')
    ),
    'idempotency_key', 'r51-asg-001'
  ));

  v_dev_dash := public.da_crm_r5_operations(v_dev_hash, 'developer_dashboard', '{}'::jsonb);
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_dev_dash->'services') s WHERE s->>'r4_service_id' = v_google_svc::text) THEN
    RAISE EXCEPTION 'R51_TEST_FAIL: assigned service missing in developer_dashboard';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_dev_dash->'services') s WHERE (s ? 'agreed_amount') OR (s ? 'fee')) THEN
    RAISE EXCEPTION 'R51_TEST_FAIL: financial field exposed in developer_dashboard';
  END IF;

  v_rm_dash := public.da_crm_r5_operations(v_rm_hash, 'rm_dashboard', '{}'::jsonb);
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_rm_dash) c WHERE c->>'customer_id' = v_cust_id::text) THEN
    RAISE EXCEPTION 'R51_TEST_FAIL: customer missing in rm_dashboard';
  END IF;

  -- Test primary_work_save + creative_save + creative_edit + cycle fresh start w/ start_date
  PERFORM public.da_crm_r5_operations(v_dev_hash, 'primary_work_save', jsonb_build_object(
    'r4_service_id', v_google_svc, 'work_stage', 'Campaign Live', 'idempotency_key', 'r51-pw-1'
  ));
  v_cr_id := (public.da_crm_r5_operations(v_dev_hash, 'creative_save', jsonb_build_object(
    'r4_service_id', v_google_svc, 'title', 'V1', 'gdrive_url', 'https://drive.google.com/file/d/aaa111222333/view', 'remarks', 'Init', 'idempotency_key', 'r51-cr-1'
  ))->>'id')::uuid;
  PERFORM public.da_crm_r5_operations(v_dev_hash, 'creative_edit', jsonb_build_object(
    'creative_id', v_cr_id, 'title', 'V1 Updated', 'gdrive_url', 'https://drive.google.com/file/d/bbb111222333/view', 'idempotency_key', 'r51-cre-1'
  ));
  PERFORM public.da_crm_r5_operations(v_dev_hash, 'campaign_cycle_select', jsonb_build_object(
    'r4_service_id', v_google_svc, 'cycle_mode', 'FRESH_START', 'start_date', ((now() AT TIME ZONE 'Asia/Kolkata')::date - 1), 'idempotency_key', 'r51-cyc-1'
  ));

  -- Test major_work_save w/ timeline dates & design_preview_url
  PERFORM public.da_crm_r5_operations(v_mdev_hash, 'major_work_save', jsonb_build_object(
    'r4_service_id', v_web_svc, 'work_stage', 'Website Design', 'design_approval', 'PENDING',
    'starting_date', (now() AT TIME ZONE 'Asia/Kolkata')::date, 'delivery_deadline', ((now() AT TIME ZONE 'Asia/Kolkata')::date + 14),
    'design_preview_url', 'https://design.example.invalid/r51', 'idempotency_key', 'r51-mw-1'
  ));
END
$r51_tests$;

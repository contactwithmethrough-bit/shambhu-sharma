-- ============================================================================
-- Digital Adbird CRM — R5 Rollback-Only Comprehensive Verification Suite
-- File: supabase/tests/r5_unified_operations_rollback.sql
-- Execute wrapped after 20261224010000_r5_unified_operations.sql inside:
--   BEGIN;
--   <migration SQL>
--   <this file>
--   ROLLBACK;
-- Guarantees ZERO persisted schema or data changes during staging validation.
-- ============================================================================

DO $r5_tests$
DECLARE
  v_sa_id uuid;
  v_sa_hash text := md5('r5-test-sa-1') || md5('r5-test-sa-2');
  v_sa_audit_hash text := md5('r5-test-sa-audit-1') || md5('r5-test-sa-audit-2');
  v_rm_id uuid;
  v_rm_hash text := md5('r5-test-rm-1') || md5('r5-test-rm-2');
  v_dev1_id uuid;
  v_dev1_hash text := md5('r5-test-dev1-1') || md5('r5-test-dev1-2');
  v_dev2_id uuid;
  v_dev2_hash text := md5('r5-test-dev2-1') || md5('r5-test-dev2-2');
  v_mdev_id uuid;
  v_mdev_hash text := md5('r5-test-mdev-1') || md5('r5-test-mdev-2');
  v_cust_user_id uuid;
  v_cust_hash text := md5('r5-test-cust-1') || md5('r5-test-cust-2');

  v_cust_id uuid;
  v_google_cat uuid;
  v_meta_cat uuid;
  v_web_cat uuid;
  v_acct_id uuid;

  v_fp jsonb;
  v_rec_id uuid;
  v_ws jsonb;
  v_google_svc uuid;
  v_meta_svc uuid;
  v_web_svc uuid;
  v_res jsonb;
  v_err text;
  v_has_priv boolean;
  v_notif_cnt int;
  v_email_enabled boolean;
BEGIN
  -- 0. Baseline checks
  IF to_regprocedure('public.da_crm_r5_operations(text,text,jsonb)') IS NULL THEN
    RAISE EXCEPTION 'TEST_FAIL: da_crm_r5_operations missing';
  END IF;

  SELECT has_function_privilege('anon', 'public.da_crm_r5_operations(text,text,jsonb)', 'EXECUTE')
      OR has_function_privilege('authenticated', 'public.da_crm_r5_operations(text,text,jsonb)', 'EXECUTE')
      OR has_function_privilege('public', 'public.da_crm_r5_operations(text,text,jsonb)', 'EXECUTE')
  INTO v_has_priv;
  IF v_has_priv THEN
    RAISE EXCEPTION 'TEST_FAIL: security privilege leak on da_crm_r5_operations';
  END IF;

  -- Confirm canonical baseline cash pre-test is non-negative/consistent and email dispatch = false
  IF coalesce((crm.r4_canonical_cash_total()->>'canonical_verified_total')::numeric, -1) < 56580.00 THEN
    RAISE EXCEPTION 'TEST_FAIL: pre-test canonical cash mismatch: %', crm.r4_canonical_cash_total();
  END IF;
  SELECT enabled INTO v_email_enabled FROM crm.c61_dispatch_control LIMIT 1;
  IF coalesce(v_email_enabled, false) THEN
    RAISE EXCEPTION 'TEST_FAIL: email dispatch must remain false';
  END IF;

  -- Pick existing active profiles (not must_change_password) per role cleanly inside rollback txn
  SELECT p.id INTO v_sa_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'SUPER_ADMIN' LIMIT 1;
  SELECT p.id INTO v_rm_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'RM' LIMIT 1;
  SELECT p.id INTO v_dev1_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'PRIMARY_DEV' ORDER BY p.id LIMIT 1;
  SELECT p.id INTO v_dev2_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'PRIMARY_DEV' AND p.id <> v_dev1_id ORDER BY p.id LIMIT 1;
  SELECT p.id INTO v_mdev_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'MAJOR_DEV' LIMIT 1;

  IF v_sa_id IS NULL OR v_rm_id IS NULL OR v_dev1_id IS NULL OR v_mdev_id IS NULL THEN
    RAISE EXCEPTION 'TEST_FAIL: missing staging role fixtures';
  END IF;
  IF v_dev2_id IS NULL THEN
    v_dev2_id := v_dev1_id;
  END IF;

  -- Create temporary sessions inside rollback tx (expired cleanly on rollback)
  INSERT INTO crm.sessions(token_hash, user_id, expires_at, audit_mode) VALUES
    (v_sa_hash, v_sa_id, now() + interval '1 hour', false),
    (v_sa_audit_hash, v_sa_id, now() + interval '1 hour', true),
    (v_rm_hash, v_rm_id, now() + interval '1 hour', false),
    (v_dev1_hash, v_dev1_id, now() + interval '1 hour', false),
    (v_mdev_hash, v_mdev_id, now() + interval '1 hour', false);
  IF v_dev2_id <> v_dev1_id THEN
    INSERT INTO crm.sessions(token_hash, user_id, expires_at, audit_mode)
    VALUES (v_dev2_hash, v_dev2_id, now() + interval '1 hour', false);
  ELSE
    v_dev2_hash := v_dev1_hash;
  END IF;

  SELECT p.id INTO v_cust_user_id FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id WHERE p.state = 'ACTIVE' AND NOT p.must_change_password AND r.role = 'CUSTOMER' AND NOT EXISTS (SELECT 1 FROM crm.roles r2 WHERE r2.user_id = p.id AND r2.role <> 'CUSTOMER') LIMIT 1;
  IF v_cust_user_id IS NOT NULL THEN
    INSERT INTO crm.sessions(token_hash, user_id, expires_at, audit_mode)
    VALUES (v_cust_hash, v_cust_user_id, now() + interval '1 hour', false);
  END IF;

  SELECT id INTO v_google_cat FROM crm.service_catalog WHERE label = 'Google Ads' LIMIT 1;
  SELECT id INTO v_meta_cat FROM crm.service_catalog WHERE label = 'Meta Ads' LIMIT 1;
  SELECT id INTO v_web_cat FROM crm.service_catalog WHERE label = 'Website' LIMIT 1;
  SELECT id INTO v_acct_id FROM crm.r4_receiving_accounts WHERE active LIMIT 1;

  INSERT INTO crm.customers(display_name, business_name, mobile, email)
  VALUES ('R5 Synthetic Test Customer', 'R5 Test Shop', '9999990001', 'r5test@example.invalid')
  RETURNING id INTO v_cust_id;

  -- Assign RM
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'assignments_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'rm_user_id', v_rm_id,
    'reason', 'Initial RM onboarding',
    'idempotency_key', 'r5test-rm-init-001'
  ));

  -- 1. First payment save with Primary + Major, Service Amount + Agreed + Discount, NULL original -> 'Not Set' in UI, immediate balance update without bank_verified=true
  v_fp := public.da_crm_r5_operations(v_sa_hash, 'first_payment_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'amount', 10000,
    'received_date', (now() AT TIME ZONE 'Asia/Kolkata')::date,
    'payment_method', 'UPI',
    'gst_type', 'WITH_GST',
    'receiving_account_id', v_acct_id,
    'transaction_ref', 'R5TEST-UTR-10001',
    'proof_provider', 'SUPABASE_STORAGE',
    'proof_ref', 'r5-proofs/' || v_cust_id::text || '/slip1.png',
    'proof_mime', 'image/png',
    'bank_verified', false,
    'services', jsonb_build_array(
      jsonb_build_object('catalog_service_id', v_google_cat, 'billing_type', 'MONTHLY', 'original_service_amount', 10000, 'agreed_amount', 8000),
      jsonb_build_object('catalog_service_id', v_meta_cat, 'billing_type', 'MONTHLY', 'original_service_amount', NULL, 'agreed_amount', 6000),
      jsonb_build_object('catalog_service_id', v_web_cat, 'billing_type', 'ONE_TIME', 'original_service_amount', 18000, 'agreed_amount', 15000)
    ),
    'allocations', jsonb_build_array(
      jsonb_build_object('catalog_service_id', v_google_cat, 'amount', 6000),
      jsonb_build_object('catalog_service_id', v_meta_cat, 'amount', 4000)
    ),
    'idempotency_key', 'r5test-fp-001'
  ));
  v_rec_id := (v_fp->'canonical'->>'id')::uuid;
  IF (v_fp->'details'->>'bank_verified')::boolean IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'TEST_FAIL: direct save must not falsely claim bank_verified=true';
  END IF;

  -- Verify workspace state & immediate balances
  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  SELECT (x->>'id')::uuid INTO v_google_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Google Ads';
  SELECT (x->>'id')::uuid INTO v_meta_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Meta Ads';
  SELECT (x->>'id')::uuid INTO v_web_svc FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'instance_label' = 'Website';

  IF (SELECT (x->>'discount_pct')::numeric FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text) IS DISTINCT FROM 20.00 THEN
    RAISE EXCEPTION 'TEST_FAIL: Google Ads discount calculation incorrect: %', v_ws;
  END IF;
  IF (SELECT x->>'discount_pct' FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_meta_svc::text) IS NOT NULL THEN
    RAISE EXCEPTION 'TEST_FAIL: Meta Ads with NULL original_service_amount must have NULL discount_pct';
  END IF;
  IF (SELECT (x->>'remaining')::numeric FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text) IS DISTINCT FROM 2000 THEN
    RAISE EXCEPTION 'TEST_FAIL: Google Ads immediate balance mismatch';
  END IF;

  -- Confirm explicit bank check updates bank_verified=true
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'receipt_confirm_bank', jsonb_build_object('canonical_receipt_id', v_rec_id, 'idempotency_key', 'r5test-bank-001'));

  -- 2. Partial refund + On Hold on Google Ads
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'refund_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'r4_service_id', v_google_svc,
    'refund_scope', 'PARTIAL',
    'refund_amount', 1500,
    'refund_mode', 'UPI',
    'post_status', 'ON_HOLD',
    'waive_remaining_due', false,
    'reason', 'Client paused ads mid-month',
    'idempotency_key', 'r5test-ref-001'
  ));
  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF (SELECT (x->>'net_collected')::numeric FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text) IS DISTINCT FROM 4500 THEN
    RAISE EXCEPTION 'TEST_FAIL: Google net_collected after refund should be 4500: %', v_ws;
  END IF;
  IF (SELECT x->>'state' FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text) IS DISTINCT FROM 'PAUSED' THEN
    RAISE EXCEPTION 'TEST_FAIL: Google service should be PAUSED after ON_HOLD refund';
  END IF;

  -- Over-refund rejection check
  BEGIN
    PERFORM public.da_crm_r5_operations(v_sa_hash, 'refund_save', jsonb_build_object(
      'customer_id', v_cust_id,
      'r4_service_id', v_google_svc,
      'refund_scope', 'PARTIAL',
      'refund_amount', 9000,
      'post_status', 'CONTINUE',
      'reason', 'Over refund attempt',
      'idempotency_key', 'r5test-ref-over'
    ));
    RAISE EXCEPTION 'TEST_FAIL: Over-refund was not blocked';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%R5_REFUND_EXCEEDS_CASH%' AND SQLERRM NOT LIKE '%R5_SERVICE_REFUND_EXCEEDS_PAID%' THEN
      RAISE EXCEPTION 'TEST_FAIL: unexpected error on over-refund: %', SQLERRM;
    END IF;
  END;

  -- 3. Permanent closure requires operational_stop_confirmed=true
  BEGIN
    PERFORM public.da_crm_r5_operations(v_sa_hash, 'service_close', jsonb_build_object(
      'r4_service_id', v_meta_svc,
      'operational_stop_confirmed', false,
      'reason', 'No confirm test',
      'idempotency_key', 'r5test-close-fail'
    ));
    RAISE EXCEPTION 'TEST_FAIL: Closure without operational stop confirmation succeeded';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%R5_OPERATIONAL_STOP_CONFIRM_REQUIRED%' THEN
      RAISE EXCEPTION 'TEST_FAIL: unexpected error on close check: %', SQLERRM;
    END IF;
  END;

  PERFORM public.da_crm_r5_operations(v_sa_hash, 'service_close', jsonb_build_object(
    'r4_service_id', v_meta_svc,
    'operational_stop_confirmed', true,
    'waive_remaining_due', true,
    'reason', 'Meta Ads permanently stopped by client',
    'idempotency_key', 'r5test-close-meta'
  ));
  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF (v_ws->'lifecycle'->>'lifecycle_state') IS DISTINCT FROM 'ACTIVE' THEN
    RAISE EXCEPTION 'TEST_FAIL: Customer must stay ACTIVE while other services are not CLOSED';
  END IF;

  -- Closed service rejects creative upload
  BEGIN
    PERFORM public.da_crm_r5_operations(v_sa_hash, 'creative_save', jsonb_build_object(
      'r4_service_id', v_meta_svc,
      'title', 'Late creative',
      'gdrive_url', 'https://drive.google.com/file/d/1234567890abcd/view',
      'idempotency_key', 'r5test-closed-creative'
    ));
    RAISE EXCEPTION 'TEST_FAIL: Work update succeeded on CLOSED service';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%R5_SERVICE_PERMANENTLY_CLOSED%' THEN
      RAISE EXCEPTION 'TEST_FAIL: unexpected error on closed work update: %', SQLERRM;
    END IF;
  END;

  -- 4. Developer Assignment, Handover, Access Revocation & Financial Isolation
  -- Re-activate or test on Web / new service; reactivate Google Ads first for dev testing
  UPDATE crm.r4_services SET state = 'ACTIVE' WHERE id = v_google_svc;
  UPDATE crm.r4_service_state SET held = false WHERE r4_service_id = v_google_svc;

  PERFORM public.da_crm_r5_operations(v_sa_hash, 'assignments_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'reason', 'Assign Dev1 & MajorDev',
    'assignments', jsonb_build_array(
      jsonb_build_object('r4_service_id', v_google_svc, 'assignee_id', v_dev1_id, 'cycle_mode', 'INITIAL'),
      jsonb_build_object('r4_service_id', v_web_svc, 'assignee_id', v_mdev_id, 'cycle_mode', 'INITIAL')
    ),
    'idempotency_key', 'r5test-assign-1'
  ));

  -- Dev1 adds GDrive video & Dev note
  PERFORM public.da_crm_r5_operations(v_dev1_hash, 'creative_save', jsonb_build_object(
    'r4_service_id', v_google_svc,
    'title', 'Launch Video 1',
    'gdrive_url', 'https://drive.google.com/file/d/abc123def456ghij/view',
    'idempotency_key', 'r5test-cr-1'
  ));
  PERFORM public.da_crm_r5_operations(v_dev1_hash, 'note_add', jsonb_build_object(
    'customer_id', v_cust_id,
    'r4_service_id', v_google_svc,
    'note_text', 'Initial search campaign keywords uploaded.',
    'idempotency_key', 'r5test-note-1'
  ));

  -- Developer financial isolation: zero fees/receipts/refunds visible to Dev1
  v_res := public.da_crm_r5_operations(v_dev1_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF jsonb_array_length(v_res->'receipts') <> 0 OR jsonb_array_length(v_res->'refunds') <> 0
     OR ((v_res->'services'->0) ? 'agreed_amount') OR ((v_res->'services'->0) ? 'fee') THEN
    RAISE EXCEPTION 'TEST_FAIL: Developer financial isolation violated: %', v_res;
  END IF;

  -- Major Dev Website stages & strict Design Approval check
  PERFORM public.da_crm_r5_operations(v_mdev_hash, 'major_work_save', jsonb_build_object(
    'r4_service_id', v_web_svc,
    'work_stage', 'Website Design',
    'design_approval', 'CHANGES_REQUIRED',
    'staging_url', 'https://staging.example.invalid/r5',
    'idempotency_key', 'r5test-maj-1'
  ));
  BEGIN
    PERFORM public.da_crm_r5_operations(v_mdev_hash, 'major_work_save', jsonb_build_object(
      'r4_service_id', v_web_svc,
      'design_approval', 'REJECTED_INVALID',
      'idempotency_key', 'r5test-maj-bad'
    ));
    RAISE EXCEPTION 'TEST_FAIL: Invalid design approval option was accepted';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%R5_INVALID_DESIGN_APPROVAL%' THEN
      RAISE EXCEPTION 'TEST_FAIL: unexpected error on invalid design approval: %', SQLERRM;
    END IF;
  END;

  -- Reassign Google Ads from Dev1 -> Dev2 (when distinct dev exists)
  IF v_dev2_id <> v_dev1_id THEN
    PERFORM public.da_crm_r5_operations(v_sa_hash, 'assignments_save', jsonb_build_object(
      'customer_id', v_cust_id,
      'reason', 'Workload handover',
      'assignments', jsonb_build_array(
        jsonb_build_object('r4_service_id', v_google_svc, 'assignee_id', v_dev2_id, 'cycle_mode', 'CONTINUATION')
      ),
      'idempotency_key', 'r5test-assign-2'
    ));
    IF crm.r4_service_access(v_dev1_id, v_google_svc, 'primary') THEN
      RAISE EXCEPTION 'TEST_FAIL: Old developer still has backend access after reassignment';
    END IF;
    BEGIN
      PERFORM public.da_crm_r5_operations(v_dev1_hash, 'note_add', jsonb_build_object(
        'customer_id', v_cust_id,
        'r4_service_id', v_google_svc,
        'note_text', 'Unauthorized note after removal',
        'idempotency_key', 'r5test-note-revoked'
      ));
      RAISE EXCEPTION 'TEST_FAIL: Reassigned developer could still write notes';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%FORBIDDEN%' THEN
        RAISE EXCEPTION 'TEST_FAIL: expected FORBIDDEN for revoked dev, got %', SQLERRM;
      END IF;
    END;
  END IF;

  -- Dev2 selects FRESH_START without deleting history
  PERFORM public.da_crm_r5_operations(v_dev2_hash, 'campaign_cycle_select', jsonb_build_object(
    'r4_service_id', v_google_svc,
    'cycle_mode', 'FRESH_START',
    'notes', 'Fresh optimization cycle started',
    'idempotency_key', 'r5test-cycle-fresh'
  ));
  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF jsonb_array_length((SELECT x->'creatives' FROM jsonb_array_elements(v_ws->'services') x WHERE x->>'id' = v_google_svc::text)) < 1 THEN
    RAISE EXCEPTION 'TEST_FAIL: Creatives lost after developer reassignment';
  END IF;

  -- Test payment_save + payment_divide + receipt_edit + receipt_cancel + close last services
  v_res := public.da_crm_r5_operations(v_sa_hash, 'payment_save', jsonb_build_object(
    'customer_id', v_cust_id,
    'amount', 2000,
    'received_date', (now() AT TIME ZONE 'Asia/Kolkata')::date,
    'payment_method', 'BANK_TRANSFER',
    'gst_type', 'WITH_GST',
    'receiving_account_id', v_acct_id,
    'transaction_ref', 'R5TEST-UTR-10002',
    'bank_verified', false,
    'idempotency_key', 'r5test-pay-unalloc'
  ));
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'payment_divide', jsonb_build_object(
    'canonical_receipt_id', (v_res->'canonical'->>'id')::uuid,
    'allocations', jsonb_build_array(jsonb_build_object('r4_service_id', v_google_svc, 'amount', 2000)),
    'reason', 'Split unallocated receipt to Google Ads',
    'idempotency_key', 'r5test-pay-div-1'
  ));
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'receipt_edit', jsonb_build_object(
    'canonical_receipt_id', (v_res->'canonical'->>'id')::uuid,
    'amount', 2000,
    'notes', 'Edited remark audit check',
    'reason', 'Clarify remark',
    'idempotency_key', 'r5test-pay-edit-1'
  ));
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'receipt_cancel', jsonb_build_object(
    'canonical_receipt_id', (v_res->'canonical'->>'id')::uuid,
    'reason', 'Test cancel unrefunded entry',
    'idempotency_key', 'r5test-pay-cancel-1'
  ));
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'service_close', jsonb_build_object(
    'r4_service_id', v_google_svc, 'operational_stop_confirmed', true, 'reason', 'Close Google', 'idempotency_key', 'r5test-close-google'
  ));
  PERFORM public.da_crm_r5_operations(v_sa_hash, 'service_close', jsonb_build_object(
    'r4_service_id', v_web_svc, 'operational_stop_confirmed', true, 'reason', 'Close Website', 'idempotency_key', 'r5test-close-web'
  ));
  v_ws := public.da_crm_r5_operations(v_sa_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF (v_ws->'lifecycle'->>'lifecycle_state') IS DISTINCT FROM 'CLOSED' THEN
    RAISE EXCEPTION 'TEST_FAIL: Customer must transition to CLOSED when all services are CLOSED';
  END IF;

  -- RM read check (assigned works + proof redacted; Audit Mode blocks writes)
  v_res := public.da_crm_r5_operations(v_rm_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
  IF (v_res->'receipts'->0) ? 'details' THEN
    RAISE EXCEPTION 'TEST_FAIL: RM must not see private receipt proof details';
  END IF;

  BEGIN
    PERFORM public.da_crm_r5_operations(v_sa_audit_hash, 'note_add', jsonb_build_object(
      'customer_id', v_cust_id, 'note_text', 'Blocked audit write', 'idempotency_key', 'r5test-audit-blk'
    ));
    RAISE EXCEPTION 'TEST_FAIL: Audit mode allowed write';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM NOT LIKE '%FORBIDDEN%' THEN RAISE EXCEPTION 'TEST_FAIL: unexpected error on audit write: %', SQLERRM; END IF;
  END;

  IF v_cust_user_id IS NOT NULL THEN
    BEGIN
      PERFORM public.da_crm_r5_operations(v_cust_hash, 'customer_workspace', jsonb_build_object('customer_id', v_cust_id));
      RAISE EXCEPTION 'TEST_FAIL: Customer accessed internal R5 RPC';
    EXCEPTION WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%FORBIDDEN%' THEN RAISE EXCEPTION 'TEST_FAIL: unexpected error on customer call: %', SQLERRM; END IF;
    END;
  END IF;

  -- Confirm email dispatch STILL false
  SELECT enabled INTO v_email_enabled FROM crm.c61_dispatch_control LIMIT 1;
  IF coalesce(v_email_enabled, false) THEN
    RAISE EXCEPTION 'TEST_FAIL: email dispatch mutated';
  END IF;

  SELECT count(*) INTO v_notif_cnt FROM crm.r4_notifications WHERE customer_id = v_cust_id;
  RAISE NOTICE 'R5_ROLLBACK_SUITE_PASS customer=% notifications=%', v_cust_id, v_notif_cnt;
END
$r5_tests$;

-- R4B Additive Service-Wise Payment Engine
-- Baseline Git HEAD: 8e33fe9 (R4A foundation applied on staging kudegfuoyuvneflouozl)
-- Strictly additive DDL. Does NOT modify R4A migration, existing R4A/legacy rows, or email dispatch.
-- Automatic payment gateway integration is intentionally DEFERRED (source_gateway = 'MANUAL' only).
-- Do NOT execute via `supabase db push` while schema_migrations drift exists.
-- Validate on staging inside an unconditional BEGIN ... ROLLBACK transaction first.

DO $r4b_baseline$
BEGIN
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'public.da_crm_r4_foundation(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '3a0444202949b785e29b092b03426701' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: public.da_crm_r4_foundation';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_allocation_guard()'::regprocedure) IS DISTINCT FROM '75c90deb717888250b5f8c726c837c47' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_allocation_guard';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_canonical_receipt_guard()'::regprocedure) IS DISTINCT FROM 'c53f20cf802f8c8fcc47f566a2c92f2f' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_canonical_receipt_guard';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_legacy_tx_allocation_guard()'::regprocedure) IS DISTINCT FROM 'b62b5718f1f42c96128d614107ebdaf4' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_legacy_tx_allocation_guard';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_intake_receipt_allocation_guard()'::regprocedure) IS DISTINCT FROM '7c761a0054a74d44606a8176e6cc4c82' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_intake_receipt_allocation_guard';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_service_first_balance(uuid)'::regprocedure) IS DISTINCT FROM '0674dbb47745afd87bf9ba86618af1b9' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_service_first_balance';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_require_service_live(uuid)'::regprocedure) IS DISTINCT FROM 'f0d45bb0a4be387fc0cd7c2b26d29e1e' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_require_service_live';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_service_access(uuid,uuid,text)'::regprocedure) IS DISTINCT FROM '003d857ea75afca59703a5d8db5fc70c' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_service_access';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r4_assignment_advance_guard()'::regprocedure) IS DISTINCT FROM '7127da0228e44456ebc800039241b8ec' THEN
    RAISE EXCEPTION 'R4B_BASELINE_MISMATCH: crm.r4_assignment_advance_guard';
  END IF;
END
$r4b_baseline$;

-- ---------------------------------------------------------------------------
-- Additive R4B Tables (private crm schema, RLS enabled, zero direct grants)
-- ---------------------------------------------------------------------------

-- 1. Admin-managed receiving bank/UPI/cash accounts.
CREATE TABLE crm.r4_receiving_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_]{2,40}$'),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 120),
  account_type text NOT NULL CHECK (account_type IN ('BANK', 'UPI', 'CASH', 'OTHER')),
  gst_default text NOT NULL DEFAULT 'UNCONFIRMED' CHECK (gst_default IN ('WITH_GST', 'WITHOUT_GST', 'UNCONFIRMED')),
  active boolean NOT NULL DEFAULT true,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Extended manual receipt metadata: GST type, receiving account, payment method, ref & screenshot linkage.
CREATE TABLE crm.r4_receipt_details (
  canonical_receipt_id uuid PRIMARY KEY REFERENCES crm.r4_canonical_receipts(id) ON DELETE RESTRICT,
  receiving_account_id uuid REFERENCES crm.r4_receiving_accounts(id) ON DELETE RESTRICT,
  gst_type text NOT NULL DEFAULT 'UNCONFIRMED' CHECK (gst_type IN ('WITH_GST', 'WITHOUT_GST', 'UNCONFIRMED')),
  taxable_amount numeric(14,2) CHECK (taxable_amount IS NULL OR taxable_amount > 0),
  gst_amount numeric(14,2) CHECK (gst_amount IS NULL OR gst_amount >= 0),
  payment_method text NOT NULL CHECK (payment_method IN ('UPI', 'BANK_TRANSFER', 'NEFT', 'RTGS', 'IMPS', 'CASH', 'CHEQUE', 'CARD', 'OTHER')),
  transaction_ref text CHECK (transaction_ref IS NULL OR length(btrim(transaction_ref)) BETWEEN 1 AND 240),
  proof_provider text CHECK (proof_provider IS NULL OR proof_provider IN ('EXTERNAL_HTTPS', 'SUPABASE_STORAGE', 'DRIVE_LINK')),
  proof_ref text CHECK (proof_ref IS NULL OR length(btrim(proof_ref)) BETWEEN 1 AND 1000),
  proof_mime text CHECK (proof_mime IS NULL OR proof_mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  proof_sha256 text CHECK (proof_sha256 IS NULL OR proof_sha256 ~ '^[a-f0-9]{64}$'),
  proof_note text CHECK (proof_note IS NULL OR length(proof_note) <= 500),
  proof_attached_by uuid REFERENCES crm.profiles(id),
  proof_attached_at timestamptz,
  source_gateway text NOT NULL DEFAULT 'MANUAL' CHECK (source_gateway = 'MANUAL'),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((taxable_amount IS NULL) = (gst_amount IS NULL)),
  CHECK (gst_type <> 'WITHOUT_GST' OR coalesce(gst_amount, 0) = 0),
  CHECK ((proof_ref IS NULL) = (proof_provider IS NULL)),
  CHECK ((proof_ref IS NULL) = (proof_attached_at IS NULL)),
  CHECK (proof_ref IS NULL OR proof_attached_by IS NOT NULL)
);
CREATE INDEX r4_receipt_details_ref_idx
  ON crm.r4_receipt_details(lower(btrim(transaction_ref)))
  WHERE transaction_ref IS NOT NULL;
CREATE INDEX r4_receipt_details_account_idx
  ON crm.r4_receipt_details(receiving_account_id)
  WHERE receiving_account_id IS NOT NULL;

-- 3. Service-wise promise dates (first balance, monthly renewal, one-time installment).
CREATE TABLE crm.r4_service_promises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  r4_service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  r4_period_id uuid NOT NULL REFERENCES crm.r4_billing_periods(id) ON DELETE RESTRICT,
  promise_date date NOT NULL,
  promise_kind text NOT NULL CHECK (promise_kind IN ('FIRST_BALANCE', 'RENEWAL', 'INSTALLMENT')),
  status text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'FULFILLED', 'SUPERSEDED', 'BROKEN', 'CANCELLED')),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_role text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz
);
CREATE UNIQUE INDEX r4_one_active_promise_per_service_period
  ON crm.r4_service_promises(r4_service_id, r4_period_id)
  WHERE status = 'ACTIVE';
CREATE INDEX r4_service_promises_due_idx
  ON crm.r4_service_promises(promise_date)
  WHERE status = 'ACTIVE';

-- 4. Independent renewal tracking per service instance.
CREATE TABLE crm.r4_service_renewal_terms (
  r4_service_id uuid PRIMARY KEY REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  original_anchor date,
  cycle_anchor date,
  anchor_month integer CHECK (anchor_month IS NULL OR anchor_month > 0),
  current_month integer NOT NULL DEFAULT 1 CHECK (current_month > 0),
  next_due_date date,
  held_at timestamptz,
  last_resumed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX r4_service_renewal_terms_due_idx
  ON crm.r4_service_renewal_terms(next_due_date)
  WHERE next_due_date IS NOT NULL AND held_at IS NULL;

-- 5. Independent ONE_TIME installment milestones per service & frozen period.
CREATE TABLE crm.r4_one_time_installments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  r4_service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  r4_period_id uuid NOT NULL REFERENCES crm.r4_billing_periods(id) ON DELETE RESTRICT,
  installment_no integer NOT NULL CHECK (installment_no >= 1),
  label text NOT NULL CHECK (length(btrim(label)) BETWEEN 1 AND 120),
  expected_amount numeric(14,2) NOT NULL CHECK (expected_amount > 0 AND expected_amount <= 999999999999.99),
  due_date date,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (r4_service_id, r4_period_id, installment_no)
);

-- 6. Links append-only r4_payment_allocations rows to ONE_TIME installment milestones.
CREATE TABLE crm.r4_installment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  allocation_id uuid NOT NULL UNIQUE REFERENCES crm.r4_payment_allocations(id) ON DELETE RESTRICT,
  installment_id uuid NOT NULL REFERENCES crm.r4_one_time_installments(id) ON DELETE RESTRICT,
  amount numeric(14,2) NOT NULL CHECK (amount > 0 AND amount <= 999999999999.99),
  is_reversal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX r4_installment_allocations_inst_idx
  ON crm.r4_installment_allocations(installment_id);

-- 7. Audited R4 payment correction & coordinated reversal requests.
CREATE TABLE crm.r4_payment_corrections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  canonical_receipt_id uuid NOT NULL REFERENCES crm.r4_canonical_receipts(id) ON DELETE RESTRICT,
  operation text NOT NULL CHECK (operation IN ('EDIT_METADATA', 'EDIT_AMOUNT_DATE', 'VOID_RECEIPT', 'REVERSE_ALLOCATION', 'REALLOCATE')),
  state text NOT NULL DEFAULT 'PENDING' CHECK (state IN ('PENDING', 'APPLIED', 'REJECTED')),
  before_snapshot jsonb NOT NULL,
  requested_payload jsonb NOT NULL CHECK (jsonb_typeof(requested_payload) = 'object'),
  after_snapshot jsonb,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  requested_by uuid NOT NULL REFERENCES crm.profiles(id),
  requested_name text NOT NULL,
  requested_role text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now(),
  reviewed_by uuid REFERENCES crm.profiles(id),
  reviewed_name text,
  reviewed_role text,
  reviewed_at timestamptz,
  review_reason text
);
CREATE UNIQUE INDEX r4_one_pending_correction_per_receipt
  ON crm.r4_payment_corrections(canonical_receipt_id)
  WHERE state = 'PENDING';
CREATE INDEX r4_payment_corrections_customer_idx
  ON crm.r4_payment_corrections(customer_id, requested_at DESC);

-- 8. Server-side idempotency registry for mutating R4B RPC calls.
CREATE TABLE crm.r4_idempotency_keys (
  action text NOT NULL,
  idempotency_key text NOT NULL CHECK (length(btrim(idempotency_key)) BETWEEN 8 AND 128),
  actor_id uuid NOT NULL REFERENCES crm.profiles(id),
  payload_hash text NOT NULL,
  response jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (action, idempotency_key)
);

-- Enable RLS (zero policies) and revoke all direct access on every R4B table.
ALTER TABLE crm.r4_receiving_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_receipt_details ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_service_promises ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_service_renewal_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_one_time_installments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_installment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_payment_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_idempotency_keys ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  crm.r4_receiving_accounts,
  crm.r4_receipt_details,
  crm.r4_service_promises,
  crm.r4_service_renewal_terms,
  crm.r4_one_time_installments,
  crm.r4_installment_allocations,
  crm.r4_payment_corrections,
  crm.r4_idempotency_keys
FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Additive Triggers & Integrity Helpers
-- ---------------------------------------------------------------------------

-- Helper: validate screenshot/proof reference safely.
CREATE FUNCTION crm.r4b_validate_proof(p_provider text, p_ref text)
RETURNS void
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $fn$
BEGIN
  IF p_provider IS NULL AND p_ref IS NULL THEN
    RETURN;
  END IF;
  IF p_provider IS NULL OR p_ref IS NULL OR length(btrim(p_ref)) = 0 THEN
    RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023';
  END IF;
  IF p_provider IN ('EXTERNAL_HTTPS', 'DRIVE_LINK') THEN
    IF p_ref !~ '^https://[^[:space:]]+$' THEN
      RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023';
    END IF;
  ELSIF p_provider = 'SUPABASE_STORAGE' THEN
    IF p_ref ~ '^[\\/]' OR p_ref ~ '[[:space:]]' OR strpos(p_ref, '..') > 0 OR strpos(p_ref, '://') > 0 THEN
      RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023';
    END IF;
  ELSE
    RAISE EXCEPTION 'R4B_INVALID_PROOF_REF' USING ERRCODE = '22023';
  END IF;
END
$fn$;

-- Trigger 1: Validate GST math, proof linkage, and race-safe duplicate transaction reference.
CREATE FUNCTION crm.r4b_receipt_details_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_rec crm.r4_canonical_receipts%ROWTYPE;
  v_norm_ref text;
BEGIN
  SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = NEW.canonical_receipt_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023';
  END IF;

  PERFORM crm.r4b_validate_proof(NEW.proof_provider, NEW.proof_ref);

  IF NEW.taxable_amount IS NOT NULL AND NEW.gst_amount IS NOT NULL THEN
    IF round(NEW.taxable_amount + NEW.gst_amount, 2) IS DISTINCT FROM round(v_rec.canonical_amount, 2) THEN
      RAISE EXCEPTION 'R4B_GST_AMOUNT_MISMATCH' USING ERRCODE = '22023';
    END IF;
  END IF;

  IF NEW.transaction_ref IS NOT NULL THEN
    v_norm_ref := lower(regexp_replace(btrim(NEW.transaction_ref), '\s+', ' ', 'g'));
    -- Transaction-scoped advisory lock serializes concurrent duplicate-reference checks.
    PERFORM pg_advisory_xact_lock(hashtextextended('r4b_txref:' || v_norm_ref, 0));
    IF EXISTS (
      SELECT 1
      FROM crm.r4_receipt_details d
      JOIN crm.r4_canonical_receipts cr ON cr.id = d.canonical_receipt_id
      WHERE d.canonical_receipt_id <> NEW.canonical_receipt_id
        AND d.transaction_ref IS NOT NULL
        AND lower(regexp_replace(btrim(d.transaction_ref), '\s+', ' ', 'g')) = v_norm_ref
        AND cr.verification_state <> 'VOID'
        AND v_rec.verification_state <> 'VOID'
    ) THEN
      RAISE EXCEPTION 'R4B_DUPLICATE_TRANSACTION_REF' USING ERRCODE = '23505';
    END IF;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4b_receipt_details_guard
  BEFORE INSERT OR UPDATE ON crm.r4_receipt_details
  FOR EACH ROW EXECUTE FUNCTION crm.r4b_receipt_details_guard();

-- Trigger 2: Block NEW (non-reversal) allocations while an R4 correction is PENDING on the receipt.
CREATE FUNCTION crm.r4b_allocation_correction_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF NOT NEW.is_reversal AND EXISTS (
    SELECT 1 FROM crm.r4_payment_corrections pc
    WHERE pc.canonical_receipt_id = NEW.canonical_receipt_id
      AND pc.state = 'PENDING'
      AND pc.id::text IS DISTINCT FROM current_setting('adbird.r4b_correction_id', true)
  ) THEN
    RAISE EXCEPTION 'R4B_PENDING_CORRECTION_BLOCKS_ALLOCATION' USING ERRCODE = '40001';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4b_allocation_correction_guard
  BEFORE INSERT ON crm.r4_payment_allocations
  FOR EACH ROW EXECUTE FUNCTION crm.r4b_allocation_correction_guard();

-- Trigger 3: Keep terminal R4 payment corrections immutable & append-only.
CREATE FUNCTION crm.r4b_payment_correction_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'R4B_CORRECTION_IMMUTABLE' USING ERRCODE = '42501';
  END IF;
  IF OLD.state IN ('APPLIED', 'REJECTED') THEN
    RAISE EXCEPTION 'R4B_CORRECTION_FINALIZED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4b_payment_correction_guard
  BEFORE UPDATE OR DELETE ON crm.r4_payment_corrections
  FOR EACH ROW EXECUTE FUNCTION crm.r4b_payment_correction_guard();

-- Trigger 4: Guard ONE_TIME installment allocation balance and append-only immutability.
CREATE FUNCTION crm.r4b_installment_alloc_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_inst crm.r4_one_time_installments%ROWTYPE;
  v_alloc crm.r4_payment_allocations%ROWTYPE;
  v_used numeric;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'R4B_INSTALLMENT_ALLOC_IMMUTABLE' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_inst FROM crm.r4_one_time_installments WHERE id = NEW.installment_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'R4B_INSTALLMENT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
  SELECT * INTO v_alloc FROM crm.r4_payment_allocations WHERE id = NEW.allocation_id;
  IF NOT FOUND OR v_alloc.r4_service_id <> v_inst.r4_service_id OR v_alloc.r4_period_id <> v_inst.r4_period_id
     OR v_alloc.amount <> NEW.amount OR v_alloc.is_reversal <> NEW.is_reversal THEN
    RAISE EXCEPTION 'R4B_INSTALLMENT_ALLOC_MISMATCH' USING ERRCODE = '22023';
  END IF;
  IF NOT NEW.is_reversal THEN
    SELECT coalesce(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
    INTO v_used FROM crm.r4_installment_allocations WHERE installment_id = v_inst.id;
    IF v_used + NEW.amount > v_inst.expected_amount THEN
      RAISE EXCEPTION 'R4B_EXCEEDS_INSTALLMENT_BALANCE' USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4b_installment_alloc_guard
  BEFORE INSERT OR UPDATE OR DELETE ON crm.r4_installment_allocations
  FOR EACH ROW EXECUTE FUNCTION crm.r4b_installment_alloc_guard();

-- Helper: Service net balance for a specific frozen period (respects reversals + VERIFIED state).
CREATE FUNCTION crm.r4b_service_period_balance(p_period_id uuid, p_service_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH per AS (
    SELECT bp.id, bp.package_id, bp.sequence_no, bp.effective_due_date,
           coalesce((bp.member_snapshot -> p_service_id::text ->> 'amount')::numeric, 0) AS fee
    FROM crm.r4_billing_periods bp
    WHERE bp.id = p_period_id
  ),
  net_alloc AS (
    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) AS received
    FROM crm.r4_payment_allocations pa
    JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
    WHERE pa.r4_period_id = p_period_id
      AND pa.r4_service_id = p_service_id
      AND cr.verification_state = 'VERIFIED'
  )
  SELECT jsonb_build_object(
    'r4_period_id', p_period_id,
    'r4_service_id', p_service_id,
    'fee', coalesce((SELECT fee FROM per), 0),
    'received', (SELECT received FROM net_alloc),
    'remaining', greatest(coalesce((SELECT fee FROM per), 0) - (SELECT received FROM net_alloc), 0)
  );
$fn$;

-- Helper: Receipt balance summary (verified net allocated vs unallocated).
CREATE FUNCTION crm.r4b_receipt_balance(p_receipt_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'canonical_receipt_id', cr.id,
    'canonical_amount', cr.canonical_amount,
    'verification_state', cr.verification_state,
    'allocated', coalesce((SELECT sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END)
                           FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = cr.id), 0),
    'remaining', greatest(cr.canonical_amount - coalesce((SELECT sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END)
                           FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = cr.id), 0), 0)
  )
  FROM crm.r4_canonical_receipts cr
  WHERE cr.id = p_receipt_id;
$fn$;

-- Helper: Service operational snapshot (for audit before/after and detail responses).
CREATE FUNCTION crm.r4b_service_snapshot(p_service_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'service', to_jsonb(s),
    'state', to_jsonb(st),
    'renewal', to_jsonb(rt),
    'first_balance', crm.r4_service_first_balance(s.id)
  )
  FROM crm.r4_services s
  LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
  LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
  WHERE s.id = p_service_id;
$fn$;

-- Helper: Receipt full snapshot (canonical + details + active allocations).
CREATE FUNCTION crm.r4b_receipt_snapshot(p_receipt_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'canonical', to_jsonb(cr),
    'details', to_jsonb(d),
    'balance', crm.r4b_receipt_balance(cr.id),
    'allocations', coalesce((
      SELECT jsonb_agg(to_jsonb(pa) ORDER BY pa.allocated_at, pa.id)
      FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id = cr.id
    ), '[]'::jsonb)
  )
  FROM crm.r4_canonical_receipts cr
  LEFT JOIN crm.r4_receipt_details d ON d.canonical_receipt_id = cr.id
  WHERE cr.id = p_receipt_id;
$fn$;

-- ---------------------------------------------------------------------------
-- Restricted Public RPC: public.da_crm_r4_payments(p_hash, p_action, p_data)
-- ---------------------------------------------------------------------------
CREATE FUNCTION public.da_crm_r4_payments(p_hash text, p_action text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
  v_admin_role text;
  v_is_admin boolean;
  v_actor_name text;
  v_actor_role text;
  v_session_write boolean;
  v_today date := (now() AT TIME ZONE 'Asia/Kolkata')::date;

  -- Idempotency
  v_idem_key text;
  v_payload_hash text;
  v_idem_row crm.r4_idempotency_keys%ROWTYPE;

  -- Common entities
  v_cust_id uuid;
  v_svc_id uuid;
  v_svc crm.r4_services%ROWTYPE;
  v_st crm.r4_service_state%ROWTYPE;
  v_rt crm.r4_service_renewal_terms%ROWTYPE;
  v_pkg_id uuid;
  v_pkg crm.r4_billing_packages%ROWTYPE;
  v_per_id uuid;
  v_per crm.r4_billing_periods%ROWTYPE;
  v_rec_id uuid;
  v_rec crm.r4_canonical_receipts%ROWTYPE;
  v_det crm.r4_receipt_details%ROWTYPE;
  v_corr_id uuid;
  v_corr crm.r4_payment_corrections%ROWTYPE;
  v_inst crm.r4_one_time_installments%ROWTYPE;
  v_acct_id uuid;
  v_acct crm.r4_receiving_accounts%ROWTYPE;

  -- Working variables
  v_ver bigint;
  v_why text;
  v_mode text;
  v_cat uuid;
  v_cat_row crm.service_catalog%ROWTYPE;
  v_amt numeric;
  v_sum numeric;
  v_used numeric;
  v_bal jsonb;
  v_snap jsonb;
  v_before jsonb;
  v_after jsonb;
  v_out jsonb;
  v_seq int;
  v_date date;
  v_item jsonb;
  v_al_id uuid;
  v_orig crm.r4_payment_allocations%ROWTYPE;
  v_rev_id uuid;
  v_rm_ok boolean;
  v_dev_ok boolean;
  v_is_customer boolean;
  v_dest text;
  v_role crm.role;
  v_who uuid;
  v_prev_rm uuid;
  v_src_type text;
  v_src_id uuid;
  v_src_amt numeric;
  v_src_date date;
  v_src_state text;
  v_src_cust uuid;
  v_src_ver_by uuid;
  v_src_ver_at timestamptz;
  v_src_gst text;
  v_src_dest text;
  v_src_mode text;
  v_src_ref text;
  v_eff_amt numeric;
  v_allow_drop boolean;
  v_new_ver bigint;
  v_read_only boolean;
  v_tx_cnt int;
  v_inst_id uuid;
  v_orig_inst_id uuid;
  v_txt text;
BEGIN
  IF p_action IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;

  SELECT CASE
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'SUPER_ADMIN') THEN 'SUPER_ADMIN'
    WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'ADMIN') THEN 'ADMIN'
  END INTO v_admin_role;
  v_is_admin := v_admin_role IS NOT NULL;

  SELECT full_name INTO v_actor_name FROM crm.profiles WHERE id = u;
  v_actor_role := coalesce(
    v_admin_role,
    CASE
      WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'RM') THEN 'RM'
      WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'PRIMARY_DEV') THEN 'PRIMARY_DEV'
      WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'MAJOR_DEV') THEN 'MAJOR_DEV'
      WHEN EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'CUSTOMER') THEN 'CUSTOMER'
      ELSE 'UNKNOWN'
    END
  );

  v_is_customer := EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'CUSTOMER')
    AND NOT EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role <> 'CUSTOMER');

  v_read_only := p_action IN (
    'accounts_list', 'service_detail', 'package_detail', 'receipt_detail',
    'customer_ledger', 'list_overdue', 'audit_log', 'correction_history'
  );

  v_session_write := EXISTS (
    SELECT 1 FROM crm.sessions
    WHERE token_hash = p_hash AND user_id = u AND expires_at > now() AND NOT audit_mode
  );
  IF NOT v_read_only AND NOT v_session_write THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  -- Optional idempotency replay / conflict protection for all mutating actions.
  IF NOT v_read_only AND NULLIF(btrim(coalesce(p_data->>'idempotency_key', '')), '') IS NOT NULL THEN
    v_idem_key := btrim(p_data->>'idempotency_key');
    IF length(v_idem_key) NOT BETWEEN 8 AND 128 THEN
      RAISE EXCEPTION 'R4B_INVALID_IDEMPOTENCY_KEY' USING ERRCODE = '22023';
    END IF;
    v_payload_hash := md5((p_data - 'view')::text);
    PERFORM pg_advisory_xact_lock(hashtextextended('r4b_idem:' || p_action || ':' || v_idem_key, 0));
    SELECT * INTO v_idem_row FROM crm.r4_idempotency_keys
    WHERE action = p_action AND idempotency_key = v_idem_key;
    IF FOUND THEN
      IF v_idem_row.actor_id <> u OR v_idem_row.payload_hash <> v_payload_hash THEN
        RAISE EXCEPTION 'R4B_IDEMPOTENCY_CONFLICT' USING ERRCODE = '40001';
      END IF;
      RETURN v_idem_row.response || jsonb_build_object('idempotent_replay', true);
    END IF;
  END IF;

  -- =========================================================================
  -- READ ACTIONS
  -- =========================================================================
  IF p_action = 'accounts_list' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    RETURN coalesce((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.active DESC, a.label)
      FROM crm.r4_receiving_accounts a
    ), '[]'::jsonb);

  ELSIF p_action = 'service_detail' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_mode := coalesce(p_data->>'view', CASE WHEN v_is_admin THEN 'admin' WHEN v_is_customer THEN 'customer' ELSE 'rm' END);
    IF NOT v_is_admin AND NOT crm.r4_service_access(u, v_svc_id, v_mode) THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;
    SELECT * INTO v_rt FROM crm.r4_service_renewal_terms WHERE r4_service_id = v_svc_id;

    -- Developers only see service progress/live/hold/advance booleans — zero billing amounts.
    IF NOT v_is_admin AND v_mode IN ('primary', 'major') THEN
      v_bal := crm.r4_service_first_balance(v_svc_id);
      RETURN jsonb_build_object(
        'r4_service_id', v_svc.id,
        'short_code', v_svc.short_code,
        'instance_label', v_svc.instance_label,
        'category', v_svc.category,
        'state', v_svc.state,
        'advance_verified', (v_bal->>'received')::numeric > 0,
        'full_first_paid', (v_bal->>'fee')::numeric > 0 AND (v_bal->>'remaining')::numeric = 0,
        'first_live_approved', v_st.first_live_approved_by IS NOT NULL AND v_st.first_live_used_at IS NULL,
        'original_live', v_st.original_live,
        'held', coalesce(v_st.held, false),
        'resume_authorized', coalesce(v_st.resume_authorized, false),
        'version', v_svc.version
      );
    END IF;

    v_bal := crm.r4_service_first_balance(v_svc_id);
    RETURN jsonb_build_object(
      'service', to_jsonb(v_svc),
      'state', to_jsonb(v_st),
      'renewal', to_jsonb(v_rt),
      'first_balance', v_bal,
      'package', (
        SELECT jsonb_build_object('id', p.id, 'package_code', p.package_code, 'mode', p.mode, 'billing_kind', p.billing_kind, 'next_due', p.next_due, 'version', p.version)
        FROM crm.r4_package_members pm JOIN crm.r4_billing_packages p ON p.id = pm.package_id
        WHERE pm.r4_service_id = v_svc_id AND pm.removed_at IS NULL
      ),
      'assignments', coalesce((
        SELECT jsonb_agg(jsonb_build_object('role', a.role, 'assignee_id', a.assignee_id, 'name', pr.full_name, 'assigned_at', a.assigned_at) ORDER BY a.role)
        FROM crm.r4_service_assignments a JOIN crm.profiles pr ON pr.id = a.assignee_id
        WHERE a.r4_service_id = v_svc_id AND a.ended_at IS NULL
      ), '[]'::jsonb),
      'common_rm', (
        SELECT jsonb_build_object('rm_user_id', rm.rm_user_id, 'name', pr.full_name, 'assigned_at', rm.assigned_at)
        FROM crm.r4_customer_rm rm JOIN crm.profiles pr ON pr.id = rm.rm_user_id
        WHERE rm.customer_id = v_svc.customer_id
      ),
      'promises', coalesce((
        SELECT jsonb_agg(to_jsonb(sp) ORDER BY sp.created_at DESC)
        FROM crm.r4_service_promises sp WHERE sp.r4_service_id = v_svc_id
      ), '[]'::jsonb),
      'installments', coalesce((
        SELECT jsonb_agg(to_jsonb(i) || jsonb_build_object(
          'received', coalesce((SELECT sum(CASE WHEN ia.is_reversal THEN -ia.amount ELSE ia.amount END)
                                FROM crm.r4_installment_allocations ia WHERE ia.installment_id = i.id), 0)
        ) ORDER BY i.installment_no)
        FROM crm.r4_one_time_installments i WHERE i.r4_service_id = v_svc_id
      ), '[]'::jsonb),
      'periods', coalesce((
        SELECT jsonb_agg(
          jsonb_build_object(
            'period_id', bp.id,
            'sequence_no', bp.sequence_no,
            'due_date', bp.effective_due_date,
            'frozen', bp.frozen
          ) || crm.r4b_service_period_balance(bp.id, v_svc_id)
          ORDER BY bp.sequence_no
        )
        FROM crm.r4_billing_periods bp
        WHERE bp.member_snapshot ? v_svc_id::text
      ), '[]'::jsonb),
      'overdue', (
        NOT coalesce(v_st.held, false)
        AND EXISTS (
          SELECT 1 FROM crm.r4_billing_periods bp
          WHERE bp.member_snapshot ? v_svc_id::text
            AND bp.effective_due_date IS NOT NULL
            AND bp.effective_due_date < v_today
            AND ((crm.r4b_service_period_balance(bp.id, v_svc_id))->>'remaining')::numeric > 0
        )
      )
    );

  ELSIF p_action = 'package_detail' THEN
    v_pkg_id := (p_data->>'package_id')::uuid;
    SELECT * INTO v_pkg FROM crm.r4_billing_packages WHERE id = v_pkg_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_PACKAGE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF NOT v_is_admin THEN
      IF NOT EXISTS (SELECT 1 FROM crm.r4_customer_rm rm JOIN crm.roles r ON r.user_id = u AND r.role = 'RM'
                     WHERE rm.customer_id = v_pkg.customer_id AND rm.rm_user_id = u)
         AND NOT (v_is_customer AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.id = v_pkg.customer_id AND c.portal_user_id = u)) THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
      END IF;
    END IF;
    RETURN jsonb_build_object(
      'package', to_jsonb(v_pkg),
      'members', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'r4_service_id', s.id, 'short_code', s.short_code, 'instance_label', s.instance_label,
          'state', s.state, 'agreed_amount', s.agreed_amount, 'next_month_amount', s.next_month_amount,
          'fee_effective_month', s.fee_effective_month, 'added_at', pm.added_at, 'removed_at', pm.removed_at
        ) ORDER BY pm.added_at, s.short_code)
        FROM crm.r4_package_members pm JOIN crm.r4_services s ON s.id = pm.r4_service_id
        WHERE pm.package_id = v_pkg_id
      ), '[]'::jsonb),
      'periods', coalesce((
        SELECT jsonb_agg(to_jsonb(bp) ORDER BY bp.sequence_no)
        FROM crm.r4_billing_periods bp WHERE bp.package_id = v_pkg_id
      ), '[]'::jsonb)
    );

  ELSIF p_action = 'receipt_detail' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_out := crm.r4b_receipt_snapshot(v_rec_id);
    IF v_out IS NULL THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    RETURN v_out;

  ELSIF p_action = 'customer_ledger' THEN
    v_cust_id := (p_data->>'customer_id')::uuid;
    IF NOT v_is_admin THEN
      IF NOT EXISTS (SELECT 1 FROM crm.r4_customer_rm rm JOIN crm.roles r ON r.user_id = u AND r.role = 'RM'
                     WHERE rm.customer_id = v_cust_id AND rm.rm_user_id = u)
         AND NOT (v_is_customer AND EXISTS (SELECT 1 FROM crm.customers c WHERE c.id = v_cust_id AND c.portal_user_id = u)) THEN
        RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
      END IF;
    END IF;
    RETURN jsonb_build_object(
      'customer_id', v_cust_id,
      'common_rm', (SELECT jsonb_build_object('rm_user_id', rm.rm_user_id, 'name', p.full_name)
                    FROM crm.r4_customer_rm rm JOIN crm.profiles p ON p.id = rm.rm_user_id
                    WHERE rm.customer_id = v_cust_id),
      'services', coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', s.id, 'short_code', s.short_code, 'instance_label', s.instance_label,
          'category', s.category, 'billing_type', s.billing_type, 'state', s.state,
          'agreed_amount', s.agreed_amount, 'next_month_amount', s.next_month_amount,
          'fee_effective_month', s.fee_effective_month,
          'held', coalesce(st.held, false), 'original_live', st.original_live,
          'next_due_date', rt.next_due_date, 'first_balance', crm.r4_service_first_balance(s.id)
        ) ORDER BY s.short_code)
        FROM crm.r4_services s
        LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
        LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
        WHERE s.customer_id = v_cust_id
      ), '[]'::jsonb),
      'packages', coalesce((
        SELECT jsonb_agg(to_jsonb(p) ORDER BY p.package_code)
        FROM crm.r4_billing_packages p WHERE p.customer_id = v_cust_id
      ), '[]'::jsonb),
      'receipts', CASE WHEN v_is_admin THEN coalesce((
        SELECT jsonb_agg(crm.r4b_receipt_snapshot(cr.id) ORDER BY cr.received_date DESC, cr.created_at DESC)
        FROM crm.r4_canonical_receipts cr WHERE cr.customer_id = v_cust_id
      ), '[]'::jsonb) ELSE '[]'::jsonb END,
      'canonical_cash_global', CASE WHEN v_is_admin THEN crm.r4_canonical_cash_total() ELSE NULL END
    );

  ELSIF p_action = 'list_overdue' THEN
    IF NOT v_is_admin AND NOT EXISTS (SELECT 1 FROM crm.roles WHERE user_id = u AND role = 'RM') THEN
      RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
    END IF;
    RETURN coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'r4_service_id', s.id, 'short_code', s.short_code, 'customer_id', s.customer_id,
        'period_id', bp.id, 'sequence_no', bp.sequence_no, 'due_date', bp.effective_due_date,
        'remaining', ((crm.r4b_service_period_balance(bp.id, s.id))->>'remaining')::numeric,
        'active_promise', (SELECT sp.promise_date FROM crm.r4_service_promises sp
                           WHERE sp.r4_service_id = s.id AND sp.r4_period_id = bp.id AND sp.status = 'ACTIVE' LIMIT 1)
      ) ORDER BY bp.effective_due_date, s.short_code)
      FROM crm.r4_services s
      LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
      JOIN crm.r4_billing_periods bp ON bp.member_snapshot ? s.id::text
      WHERE NOT coalesce(st.held, false)
        AND s.state IN ('ACTIVE', 'DRAFT')
        AND bp.effective_due_date IS NOT NULL
        AND bp.effective_due_date < v_today
        AND ((crm.r4b_service_period_balance(bp.id, s.id))->>'remaining')::numeric > 0
        AND (v_is_admin OR EXISTS (SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id = s.customer_id AND rm.rm_user_id = u))
    ), '[]'::jsonb);

  ELSIF p_action = 'audit_log' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_cust_id := NULLIF(p_data->>'customer_id', '')::uuid;
    v_svc_id := NULLIF(p_data->>'r4_service_id', '')::uuid;
    RETURN coalesce((
      SELECT jsonb_agg(to_jsonb(a) ORDER BY a.id DESC)
      FROM (
        SELECT * FROM crm.r4_package_actions
        WHERE (v_cust_id IS NULL OR customer_id = v_cust_id)
          AND (v_svc_id IS NULL OR r4_service_id = v_svc_id)
        ORDER BY id DESC LIMIT 200
      ) a
    ), '[]'::jsonb);

  ELSIF p_action = 'correction_history' THEN
    IF NOT v_is_admin THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    v_cust_id := NULLIF(p_data->>'customer_id', '')::uuid;
    v_rec_id := NULLIF(p_data->>'canonical_receipt_id', '')::uuid;
    RETURN coalesce((
      SELECT jsonb_agg(to_jsonb(pc) ORDER BY pc.requested_at DESC, pc.id DESC)
      FROM crm.r4_payment_corrections pc
      WHERE (v_cust_id IS NULL OR pc.customer_id = v_cust_id)
        AND (v_rec_id IS NULL OR pc.canonical_receipt_id = v_rec_id)
    ), '[]'::jsonb);

  -- =========================================================================
  -- WRITE ACTIONS
  -- =========================================================================

  ELSIF p_action = 'account_save' THEN
    PERFORM crm.require_admin(u);
    v_acct_id := NULLIF(p_data->>'id', '')::uuid;
    IF v_acct_id IS NULL THEN
      INSERT INTO crm.r4_receiving_accounts(code, label, account_type, gst_default, active, created_by)
      VALUES (
        upper(btrim(p_data->>'code')),
        btrim(p_data->>'label'),
        p_data->>'account_type',
        coalesce(p_data->>'gst_default', 'UNCONFIRMED'),
        coalesce((p_data->>'active')::boolean, true),
        u
      ) RETURNING * INTO v_acct;
    ELSE
      SELECT * INTO v_acct FROM crm.r4_receiving_accounts WHERE id = v_acct_id FOR UPDATE;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ACCOUNT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      IF v_acct.version IS DISTINCT FROM (p_data->>'version')::bigint THEN
        RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001';
      END IF;
      UPDATE crm.r4_receiving_accounts SET
        label = coalesce(NULLIF(btrim(p_data->>'label'), ''), label),
        account_type = coalesce(p_data->>'account_type', account_type),
        gst_default = coalesce(p_data->>'gst_default', gst_default),
        active = coalesce((p_data->>'active')::boolean, active),
        version = version + 1,
        updated_at = now()
      WHERE id = v_acct_id RETURNING * INTO v_acct;
    END IF;
    v_out := to_jsonb(v_acct);

  ELSIF p_action = 'service_create' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_cat := (p_data->>'catalog_service_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN
      RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_cat_row FROM crm.service_catalog WHERE id = v_cat AND active;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_INVALID_CATALOG_SERVICE' USING ERRCODE = '22023'; END IF;
    v_amt := NULLIF(p_data->>'agreed_amount', '')::numeric;
    INSERT INTO crm.r4_services(
      customer_id, project_id, catalog_service_id, instance_label, category, billing_type,
      state, agreed_amount, legacy_project_service_id, legacy_billing_preserved, review_note, created_by
    ) VALUES (
      v_cust_id,
      NULLIF(p_data->>'project_id', '')::uuid,
      v_cat,
      btrim(p_data->>'instance_label'),
      v_cat_row.category,
      p_data->>'billing_type',
      CASE WHEN coalesce((p_data->>'needs_review')::boolean, false) THEN 'NEEDS_REVIEW' ELSE 'DRAFT' END,
      v_amt,
      NULLIF(p_data->>'legacy_project_service_id', '')::uuid,
      coalesce((p_data->>'legacy_billing_preserved')::boolean, false),
      NULLIF(btrim(p_data->>'review_note'), ''),
      u
    ) RETURNING * INTO v_svc;
    INSERT INTO crm.r4_service_state(r4_service_id) VALUES (v_svc.id);
    IF v_svc.billing_type = 'MONTHLY' THEN
      INSERT INTO crm.r4_service_renewal_terms(r4_service_id) VALUES (v_svc.id);
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc.id, u, v_actor_name, v_actor_role, 'SERVICE_CREATE', to_jsonb(v_svc), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Service instance created'));
    v_out := crm.r4b_service_snapshot(v_svc.id);

  ELSIF p_action = 'service_activate' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    IF v_svc.state NOT IN ('DRAFT', 'NEEDS_REVIEW') THEN RAISE EXCEPTION 'R4B_SERVICE_NOT_ACTIVATABLE' USING ERRCODE = '22023'; END IF;
    v_before := to_jsonb(v_svc);
    IF NOT v_svc.legacy_billing_preserved THEN
      IF v_svc.billing_type NOT IN ('MONTHLY', 'ONE_TIME') OR coalesce(v_svc.agreed_amount, 0) <= 0 THEN
        RAISE EXCEPTION 'R4B_SERVICE_BILLING_REVIEW_REQUIRED' USING ERRCODE = '42501';
      END IF;
      v_bal := crm.r4_service_first_balance(v_svc_id);
      IF (v_bal->>'received')::numeric <= 0 THEN
        RAISE EXCEPTION 'R4B_VERIFY_ADVANCE_BEFORE_ACTIVATE' USING ERRCODE = '42501';
      END IF;
    END IF;
    UPDATE crm.r4_services SET state = 'ACTIVE', version = version + 1, updated_at = now()
    WHERE id = v_svc_id RETURNING * INTO v_svc;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc.id, u, v_actor_name, v_actor_role, 'SERVICE_ACTIVATE', v_before, to_jsonb(v_svc), v_why);
    v_out := crm.r4b_service_snapshot(v_svc.id);

  ELSIF p_action IN ('service_discontinue', 'service_reactivate') THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    v_before := to_jsonb(v_svc);
    IF p_action = 'service_discontinue' THEN
      IF v_svc.state = 'DISCONTINUED' THEN RAISE EXCEPTION 'R4B_INVALID_STATE_TRANSITION' USING ERRCODE = '22023'; END IF;
      UPDATE crm.r4_services SET state = 'DISCONTINUED', version = version + 1, updated_at = now()
      WHERE id = v_svc_id RETURNING * INTO v_svc;
      UPDATE crm.r4_service_assignments SET ended_at = now(), end_reason = v_why
      WHERE r4_service_id = v_svc_id AND ended_at IS NULL;
    ELSE
      IF v_svc.state NOT IN ('DISCONTINUED', 'PAUSED') THEN RAISE EXCEPTION 'R4B_INVALID_STATE_TRANSITION' USING ERRCODE = '22023'; END IF;
      UPDATE crm.r4_services SET state = 'ACTIVE', version = version + 1, updated_at = now()
      WHERE id = v_svc_id RETURNING * INTO v_svc;
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc.id, u, v_actor_name, v_actor_role, upper(p_action), v_before, to_jsonb(v_svc), v_why);
    v_out := crm.r4b_service_snapshot(v_svc.id);

  ELSIF p_action = 'service_schedule_fee_change' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_amt := (p_data->>'next_month_amount')::numeric;
    v_seq := (p_data->>'effective_month')::int;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    IF v_svc.billing_type <> 'MONTHLY' THEN RAISE EXCEPTION 'R4B_MONTHLY_ONLY' USING ERRCODE = '22023'; END IF;
    -- Ensure effective_month is strictly AFTER the latest frozen period for this service.
    SELECT coalesce(max(bp.sequence_no), 0) INTO v_tx_cnt
    FROM crm.r4_billing_periods bp WHERE bp.member_snapshot ? v_svc_id::text;
    IF v_seq IS NULL OR v_seq < 2 OR v_seq <= v_tx_cnt THEN
      RAISE EXCEPTION 'R4B_CANNOT_MODIFY_FROZEN_PERIOD' USING ERRCODE = '22023';
    END IF;
    v_before := to_jsonb(v_svc);
    UPDATE crm.r4_services
    SET next_month_amount = v_amt, fee_effective_month = v_seq, version = version + 1, updated_at = now()
    WHERE id = v_svc_id RETURNING * INTO v_svc;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc.id, u, v_actor_name, v_actor_role, 'FEE_CHANGE_SCHEDULED', v_before, to_jsonb(v_svc), v_why);
    v_out := crm.r4b_service_snapshot(v_svc.id);

  ELSIF p_action = 'package_create' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN
      RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023';
    END IF;
    INSERT INTO crm.r4_billing_packages(
      customer_id, mode, billing_kind, legacy_scope, legacy_agreement_id, next_due, created_by
    ) VALUES (
      v_cust_id, p_data->>'mode', p_data->>'billing_kind',
      NULLIF(p_data->>'legacy_scope', ''),
      NULLIF(p_data->>'legacy_agreement_id', '')::uuid,
      NULLIF(p_data->>'next_due', '')::date,
      u
    ) RETURNING * INTO v_pkg;
    INSERT INTO crm.r4_package_actions(customer_id, package_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_pkg.customer_id, v_pkg.id, u, v_actor_name, v_actor_role, 'PACKAGE_CREATE', to_jsonb(v_pkg), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Billing package created'));
    v_out := to_jsonb(v_pkg);

  ELSIF p_action = 'package_add_member' THEN
    PERFORM crm.require_admin(u);
    v_pkg_id := (p_data->>'package_id')::uuid;
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_pkg FROM crm.r4_billing_packages WHERE id = v_pkg_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_PACKAGE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_pkg.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_pkg.mode = 'SEPARATE' AND EXISTS (SELECT 1 FROM crm.r4_package_members WHERE package_id = v_pkg_id AND removed_at IS NULL) THEN
      RAISE EXCEPTION 'R4B_SEPARATE_PACKAGE_SINGLE_SERVICE' USING ERRCODE = '22023';
    END IF;
    IF (v_pkg.billing_kind = 'RECURRING' AND v_svc.billing_type <> 'MONTHLY' AND NOT v_svc.legacy_billing_preserved)
       OR (v_pkg.billing_kind = 'ONE_TIME' AND v_svc.billing_type <> 'ONE_TIME' AND NOT v_svc.legacy_billing_preserved) THEN
      RAISE EXCEPTION 'R4B_BILLING_KIND_MISMATCH' USING ERRCODE = '22023';
    END IF;
    INSERT INTO crm.r4_package_members(package_id, customer_id, billing_kind, r4_service_id, added_by, reason)
    VALUES (v_pkg_id, v_pkg.customer_id, v_pkg.billing_kind, v_svc_id, u, v_why);
    UPDATE crm.r4_billing_packages SET version = version + 1 WHERE id = v_pkg_id RETURNING * INTO v_pkg;
    INSERT INTO crm.r4_package_actions(customer_id, package_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_pkg.customer_id, v_pkg.id, v_svc_id, u, v_actor_name, v_actor_role, 'PACKAGE_ADD_MEMBER', jsonb_build_object('package_version', v_pkg.version, 'r4_service_id', v_svc_id), v_why);
    v_out := to_jsonb(v_pkg);

  ELSIF p_action = 'package_remove_member' THEN
    PERFORM crm.require_admin(u);
    v_pkg_id := (p_data->>'package_id')::uuid;
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_pkg FROM crm.r4_billing_packages WHERE id = v_pkg_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_PACKAGE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_pkg.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    UPDATE crm.r4_package_members SET removed_by = u, removed_at = now()
    WHERE package_id = v_pkg_id AND r4_service_id = v_svc_id AND removed_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_MEMBER_NOT_ACTIVE' USING ERRCODE = '22023'; END IF;
    UPDATE crm.r4_billing_packages SET version = version + 1 WHERE id = v_pkg_id RETURNING * INTO v_pkg;
    INSERT INTO crm.r4_package_actions(customer_id, package_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_pkg.customer_id, v_pkg.id, v_svc_id, u, v_actor_name, v_actor_role, 'PACKAGE_REMOVE_MEMBER', jsonb_build_object('package_version', v_pkg.version, 'r4_service_id', v_svc_id), v_why);
    v_out := to_jsonb(v_pkg);

  ELSIF p_action = 'package_set_renewal_date' THEN
    PERFORM crm.require_admin(u);
    v_pkg_id := (p_data->>'package_id')::uuid;
    v_date := (p_data->>'renewal_date')::date;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF v_date IS NULL THEN RAISE EXCEPTION 'R4B_INVALID_DATE' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_pkg FROM crm.r4_billing_packages WHERE id = v_pkg_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_PACKAGE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_pkg.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    IF v_pkg.billing_kind <> 'RECURRING' THEN RAISE EXCEPTION 'R4B_RECURRING_ONLY' USING ERRCODE = '22023'; END IF;
    v_before := to_jsonb(v_pkg);
    UPDATE crm.r4_billing_packages SET
      next_due = v_date,
      original_anchor = coalesce(original_anchor, v_date),
      cycle_anchor = v_date,
      anchor_month = current_month + 1,
      version = version + 1
    WHERE id = v_pkg_id RETURNING * INTO v_pkg;
    -- Sync non-held member services' next_due_date to the Admin-controlled combined renewal date.
    UPDATE crm.r4_service_renewal_terms rt SET
      original_anchor = coalesce(rt.original_anchor, v_date),
      cycle_anchor = v_date,
      anchor_month = rt.current_month + 1,
      next_due_date = v_date,
      updated_at = now()
    FROM crm.r4_package_members pm
    LEFT JOIN crm.r4_service_state st ON st.r4_service_id = pm.r4_service_id
    WHERE pm.package_id = v_pkg_id AND pm.removed_at IS NULL
      AND rt.r4_service_id = pm.r4_service_id
      AND NOT coalesce(st.held, false);
    INSERT INTO crm.r4_package_actions(customer_id, package_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_pkg.customer_id, v_pkg.id, u, v_actor_name, v_actor_role, 'PACKAGE_RENEWAL_DATE_SET', v_before, to_jsonb(v_pkg), v_why);
    v_out := to_jsonb(v_pkg);

  ELSIF p_action IN ('period_create_initial', 'period_create_next') THEN
    PERFORM crm.require_admin(u);
    v_pkg_id := (p_data->>'package_id')::uuid;
    SELECT * INTO v_pkg FROM crm.r4_billing_packages WHERE id = v_pkg_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4B_PACKAGE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_pkg.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;

    IF p_action = 'period_create_initial' THEN
      v_seq := CASE v_pkg.billing_kind WHEN 'RECURRING' THEN 1 ELSE 0 END;
      IF EXISTS (SELECT 1 FROM crm.r4_billing_periods WHERE package_id = v_pkg_id AND sequence_no = v_seq) THEN
        RAISE EXCEPTION 'R4B_PERIOD_ALREADY_EXISTS' USING ERRCODE = '23505';
      END IF;
    ELSE
      IF v_pkg.billing_kind <> 'RECURRING' THEN RAISE EXCEPTION 'R4B_RECURRING_ONLY' USING ERRCODE = '22023'; END IF;
      SELECT max(sequence_no) INTO v_tx_cnt FROM crm.r4_billing_periods WHERE package_id = v_pkg_id;
      IF v_tx_cnt IS NULL THEN RAISE EXCEPTION 'R4B_CREATE_INITIAL_PERIOD_FIRST' USING ERRCODE = '22023'; END IF;
      v_seq := v_tx_cnt + 1;
    END IF;

    v_snap := '{}'::jsonb;
    v_sum := 0;
    FOR v_svc IN
      SELECT s.* FROM crm.r4_package_members pm
      JOIN crm.r4_services s ON s.id = pm.r4_service_id
      LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
      WHERE pm.package_id = v_pkg_id AND pm.removed_at IS NULL
        AND s.state IN ('DRAFT', 'ACTIVE')
        AND (p_action = 'period_create_initial' OR NOT coalesce(st.held, false))
      ORDER BY s.id
      FOR UPDATE OF s
    LOOP
      v_eff_amt := CASE
        WHEN p_action = 'period_create_next' AND v_svc.next_month_amount IS NOT NULL AND v_seq >= v_svc.fee_effective_month
          THEN v_svc.next_month_amount
        ELSE v_svc.agreed_amount
      END;
      IF v_eff_amt IS NULL OR v_eff_amt <= 0 THEN
        RAISE EXCEPTION 'R4B_SERVICE_FEE_REQUIRED' USING ERRCODE = '22023';
      END IF;
      v_snap := v_snap || jsonb_build_object(
        v_svc.id::text, jsonb_build_object(
          'amount', v_eff_amt,
          'short_code', v_svc.short_code,
          'instance_label', v_svc.instance_label,
          'billing_type', v_svc.billing_type
        )
      );
      v_sum := v_sum + v_eff_amt;
    END LOOP;
    IF v_snap = '{}'::jsonb THEN
      RAISE EXCEPTION 'R4B_NO_BILLABLE_MEMBERS' USING ERRCODE = '22023';
    END IF;

    v_date := coalesce(NULLIF(p_data->>'due_date', '')::date, CASE WHEN p_action = 'period_create_next' THEN v_pkg.next_due ELSE NULL END);
    INSERT INTO crm.r4_billing_periods(package_id, sequence_no, expected_amount, member_snapshot, effective_due_date, frozen, posted_by)
    VALUES (v_pkg_id, v_seq, v_sum, v_snap, v_date, true, u)
    RETURNING * INTO v_per;
    UPDATE crm.r4_billing_packages SET version = version + 1 WHERE id = v_pkg_id;
    INSERT INTO crm.r4_package_actions(customer_id, package_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_pkg.customer_id, v_pkg.id, u, v_actor_name, v_actor_role, upper(p_action), to_jsonb(v_per), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Frozen billing period posted'));
    v_out := to_jsonb(v_per);

  ELSIF p_action = 'installment_define' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_per_id := (p_data->>'r4_period_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND OR v_svc.billing_type <> 'ONE_TIME' THEN RAISE EXCEPTION 'R4B_ONE_TIME_ONLY' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_per FROM crm.r4_billing_periods WHERE id = v_per_id FOR UPDATE;
    IF NOT FOUND OR NOT (v_per.member_snapshot ? v_svc_id::text) THEN RAISE EXCEPTION 'R4_SERVICE_NOT_IN_PERIOD' USING ERRCODE = '22023'; END IF;
    IF jsonb_typeof(p_data->'installments') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data->'installments') = 0 THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (SELECT 1 FROM crm.r4_one_time_installments WHERE r4_service_id = v_svc_id AND r4_period_id = v_per_id) THEN
      RAISE EXCEPTION 'R4B_INSTALLMENTS_ALREADY_DEFINED' USING ERRCODE = '23505';
    END IF;
    v_sum := 0;
    v_seq := 0;
    FOR v_item IN SELECT * FROM jsonb_array_elements(p_data->'installments') LOOP
      v_seq := v_seq + 1;
      v_amt := (v_item->>'amount')::numeric;
      IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
      v_sum := v_sum + v_amt;
      INSERT INTO crm.r4_one_time_installments(r4_service_id, r4_period_id, installment_no, label, expected_amount, due_date, created_by)
      VALUES (v_svc_id, v_per_id, v_seq, btrim(v_item->>'label'), v_amt, NULLIF(v_item->>'due_date', '')::date, u);
    END LOOP;
    IF v_sum > (v_per.member_snapshot -> v_svc_id::text ->> 'amount')::numeric THEN
      RAISE EXCEPTION 'R4B_INSTALLMENT_SUM_EXCEEDS_FEE' USING ERRCODE = '22023';
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc.id, u, v_actor_name, v_actor_role, 'INSTALLMENTS_DEFINED', jsonb_build_object('period_id', v_per_id, 'total', v_sum, 'count', v_seq), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'One-time installments defined'));
    v_out := coalesce((SELECT jsonb_agg(to_jsonb(i) ORDER BY i.installment_no) FROM crm.r4_one_time_installments i WHERE i.r4_service_id = v_svc_id AND i.r4_period_id = v_per_id), '[]'::jsonb);

  ELSIF p_action = 'receipt_record' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_amt := (p_data->>'amount')::numeric;
    v_date := (p_data->>'received_date')::date;
    IF NOT EXISTS (SELECT 1 FROM crm.customers WHERE id = v_cust_id) THEN RAISE EXCEPTION 'R4B_CUSTOMER_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_amt IS NULL OR v_amt <= 0 OR v_amt > 999999999999.99 OR v_amt <> round(v_amt, 2) THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
    IF v_date IS NULL OR v_date > v_today THEN RAISE EXCEPTION 'R4B_INVALID_DATE' USING ERRCODE = '22023'; END IF;
    v_acct_id := NULLIF(p_data->>'receiving_account_id', '')::uuid;
    IF v_acct_id IS NOT NULL THEN
      SELECT * INTO v_acct FROM crm.r4_receiving_accounts WHERE id = v_acct_id AND active;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ACCOUNT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      v_dest := v_acct.label;
    ELSE
      v_dest := NULLIF(btrim(coalesce(p_data->>'destination', '')), '');
      IF v_dest IS NULL THEN RAISE EXCEPTION 'R4B_RECEIVING_ACCOUNT_REQUIRED' USING ERRCODE = '22023'; END IF;
    END IF;
    INSERT INTO crm.r4_canonical_receipts(
      customer_id, source_type, canonical_amount, received_date, verification_state,
      gst_record, destination, mode, reference, created_by
    ) VALUES (
      v_cust_id, 'R4_DIRECT', v_amt, v_date, 'PENDING',
      coalesce(p_data->>'gst_type', 'UNCONFIRMED'),
      v_dest,
      p_data->>'payment_method',
      NULLIF(btrim(coalesce(p_data->>'transaction_ref', '')), ''),
      u
    ) RETURNING * INTO v_rec;
    INSERT INTO crm.r4_receipt_details(
      canonical_receipt_id, receiving_account_id, gst_type, taxable_amount, gst_amount,
      payment_method, transaction_ref, proof_provider, proof_ref, proof_mime, proof_sha256,
      proof_note, proof_attached_by, proof_attached_at, created_by
    ) VALUES (
      v_rec.id, v_acct_id,
      coalesce(p_data->>'gst_type', 'UNCONFIRMED'),
      NULLIF(p_data->>'taxable_amount', '')::numeric,
      NULLIF(p_data->>'gst_amount', '')::numeric,
      p_data->>'payment_method',
      NULLIF(btrim(coalesce(p_data->>'transaction_ref', '')), ''),
      NULLIF(p_data->>'proof_provider', ''),
      NULLIF(btrim(coalesce(p_data->>'proof_ref', '')), ''),
      NULLIF(p_data->>'proof_mime', ''),
      NULLIF(lower(btrim(coalesce(p_data->>'proof_sha256', ''))), ''),
      NULLIF(btrim(coalesce(p_data->>'proof_note', '')), ''),
      CASE WHEN NULLIF(btrim(coalesce(p_data->>'proof_ref', '')), '') IS NOT NULL THEN u ELSE NULL END,
      CASE WHEN NULLIF(btrim(coalesce(p_data->>'proof_ref', '')), '') IS NOT NULL THEN now() ELSE NULL END,
      u
    );
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'RECEIPT_RECORDED', crm.r4b_receipt_snapshot(v_rec.id), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Manual payment recorded'));
    v_out := crm.r4b_receipt_snapshot(v_rec.id);

  ELSIF p_action = 'receipt_attach_proof' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    SELECT * INTO v_det FROM crm.r4_receipt_details WHERE canonical_receipt_id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_det.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id;
    v_before := to_jsonb(v_det);
    UPDATE crm.r4_receipt_details SET
      proof_provider = p_data->>'proof_provider',
      proof_ref = btrim(p_data->>'proof_ref'),
      proof_mime = NULLIF(p_data->>'proof_mime', ''),
      proof_sha256 = NULLIF(lower(btrim(coalesce(p_data->>'proof_sha256', ''))), ''),
      proof_note = NULLIF(btrim(coalesce(p_data->>'proof_note', '')), ''),
      proof_attached_by = u,
      proof_attached_at = now(),
      version = version + 1
    WHERE canonical_receipt_id = v_rec_id RETURNING * INTO v_det;
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'RECEIPT_PROOF_ATTACHED', v_before, to_jsonb(v_det), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Screenshot/proof attached'));
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  ELSIF p_action = 'receipt_verify' THEN
    PERFORM crm.require_admin(u);
    IF p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_BANK_CHECK' USING ERRCODE = '22023'; END IF;
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND OR v_rec.verification_state <> 'PENDING' THEN RAISE EXCEPTION 'R4B_RECEIPT_NOT_PENDING' USING ERRCODE = '22023'; END IF;
    v_before := to_jsonb(v_rec);
    UPDATE crm.r4_canonical_receipts SET verification_state = 'VERIFIED', verified_by = u, verified_at = now()
    WHERE id = v_rec_id RETURNING * INTO v_rec;
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'RECEIPT_VERIFIED', v_before, to_jsonb(v_rec), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Bank verification confirmed'));
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  ELSIF p_action = 'receipt_register_legacy' THEN
    PERFORM crm.require_admin(u);
    v_src_type := p_data->>'source_type';
    v_src_id := (p_data->>'source_id')::uuid;
    IF v_src_type = 'LEGACY_TX' THEN
      SELECT t.amount, t.received_date, t.verification_state, p.customer_id, t.verified_by, t.verified_at, t.reference
      INTO v_src_amt, v_src_date, v_src_state, v_src_cust, v_src_ver_by, v_src_ver_at, v_src_ref
      FROM crm.payment_transactions t
      JOIN crm.billing_periods bp ON bp.id = t.period_id
      JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
      JOIN crm.projects p ON p.id = ba.project_id
      WHERE t.id = v_src_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4_SOURCE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      v_src_gst := coalesce(p_data->>'gst_type', 'UNCONFIRMED');
      v_src_dest := coalesce(NULLIF(btrim(p_data->>'destination'), ''), 'Legacy account');
      v_src_mode := coalesce(NULLIF(p_data->>'payment_method', ''), 'OTHER');
      INSERT INTO crm.r4_canonical_receipts(
        customer_id, source_type, legacy_transaction_id, canonical_amount, received_date,
        verification_state, verified_by, verified_at, gst_record, destination, mode, reference, created_by
      ) VALUES (
        v_src_cust, 'LEGACY_TX', v_src_id, v_src_amt, v_src_date,
        v_src_state, v_src_ver_by, v_src_ver_at, v_src_gst, v_src_dest, v_src_mode, v_src_ref, u
      ) RETURNING * INTO v_rec;
    ELSIF v_src_type = 'INTAKE_V3' THEN
      SELECT r.amount, r.received_date, r.verification_state, p.customer_id, r.verified_by, r.verified_at,
             r.gst_record, r.destination, r.mode, r.reference
      INTO v_src_amt, v_src_date, v_src_state, v_src_cust, v_src_ver_by, v_src_ver_at,
           v_src_gst, v_src_dest, v_src_mode, v_src_ref
      FROM crm.intake_v3_receipts r JOIN crm.projects p ON p.id = r.project_id
      WHERE r.id = v_src_id;
      IF NOT FOUND THEN RAISE EXCEPTION 'R4_SOURCE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
      INSERT INTO crm.r4_canonical_receipts(
        customer_id, source_type, intake_receipt_id, canonical_amount, received_date,
        verification_state, verified_by, verified_at, gst_record, destination, mode, reference, created_by
      ) VALUES (
        v_src_cust, 'INTAKE_V3', v_src_id, v_src_amt, v_src_date,
        v_src_state, v_src_ver_by, v_src_ver_at, v_src_gst, v_src_dest, v_src_mode, v_src_ref, u
      ) RETURNING * INTO v_rec;
    ELSE
      RAISE EXCEPTION 'R4B_INVALID_SOURCE_TYPE' USING ERRCODE = '22023';
    END IF;
    INSERT INTO crm.r4_receipt_details(
      canonical_receipt_id, gst_type, payment_method, transaction_ref, created_by
    ) VALUES (
      v_rec.id, v_src_gst,
      CASE WHEN upper(v_src_mode) IN ('UPI','BANK_TRANSFER','NEFT','RTGS','IMPS','CASH','CHEQUE','CARD','OTHER') THEN upper(v_src_mode) ELSE 'OTHER' END,
      NULLIF(btrim(coalesce(v_src_ref, '')), ''),
      u
    );
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'LEGACY_RECEIPT_REGISTERED', crm.r4b_receipt_snapshot(v_rec.id), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Existing receipt registered canonically'));
    v_out := crm.r4b_receipt_snapshot(v_rec.id);

  ELSIF p_action = 'payment_allocate' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF jsonb_typeof(p_data->'allocations') IS DISTINCT FROM 'array' OR jsonb_array_length(p_data->'allocations') = 0 THEN
      RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
    END IF;

    -- Consistent lock order: canonical_receipt -> periods -> services.
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;

    FOR v_item IN
      SELECT e.val FROM jsonb_array_elements(p_data->'allocations') e(val)
      ORDER BY (e.val->>'r4_period_id')::uuid, (e.val->>'r4_service_id')::uuid
    LOOP
      v_per_id := (v_item->>'r4_period_id')::uuid;
      v_svc_id := (v_item->>'r4_service_id')::uuid;
      v_amt := (v_item->>'amount')::numeric;
      IF v_amt IS NULL OR v_amt <= 0 OR v_amt <> round(v_amt, 2) THEN
        RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023';
      END IF;
      SELECT * INTO v_per FROM crm.r4_billing_periods WHERE id = v_per_id FOR UPDATE;
      SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;

      INSERT INTO crm.r4_payment_allocations(
        canonical_receipt_id, r4_period_id, r4_service_id, amount, reason, allocated_by, allocated_role
      ) VALUES (
        v_rec_id, v_per_id, v_svc_id, v_amt, coalesce(NULLIF(btrim(v_item->>'reason'), ''), v_why), u, v_actor_role
      ) RETURNING id INTO v_al_id;

      v_inst_id := NULLIF(v_item->>'installment_id', '')::uuid;
      IF v_inst_id IS NOT NULL THEN
        INSERT INTO crm.r4_installment_allocations(allocation_id, installment_id, amount, is_reversal)
        VALUES (v_al_id, v_inst_id, v_amt, false);
      END IF;

      -- Fulfill active promise & advance monthly renewal cycle when a service's period is paid in full.
      v_bal := crm.r4b_service_period_balance(v_per_id, v_svc_id);
      IF (v_bal->>'remaining')::numeric = 0 THEN
        UPDATE crm.r4_service_promises SET status = 'FULFILLED', closed_at = now()
        WHERE r4_service_id = v_svc_id AND r4_period_id = v_per_id AND status = 'ACTIVE';
        SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;
        SELECT * INTO v_rt FROM crm.r4_service_renewal_terms WHERE r4_service_id = v_svc_id FOR UPDATE;
        IF FOUND AND v_st.original_live IS NOT NULL AND NOT coalesce(v_st.held, false)
           AND v_per.sequence_no = v_rt.current_month + 1 AND v_rt.cycle_anchor IS NOT NULL THEN
          UPDATE crm.r4_service_renewal_terms SET
            current_month = v_per.sequence_no,
            next_due_date = (v_rt.cycle_anchor + make_interval(months => v_per.sequence_no + 1 - v_rt.anchor_month))::date,
            updated_at = now()
          WHERE r4_service_id = v_svc_id;
        END IF;
      END IF;
    END LOOP;

    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'PAYMENT_SPLIT_ALLOCATED', crm.r4b_receipt_snapshot(v_rec_id), v_why);
    v_out := crm.r4b_receipt_snapshot(v_rec_id);

  ELSIF p_action = 'assign_developer' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_role := (p_data->>'role')::crm.role;
    v_who := NULLIF(p_data->>'assignee_id', '')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_role NOT IN ('PRIMARY_DEV', 'MAJOR_DEV') THEN RAISE EXCEPTION 'R4B_INVALID_ROLE' USING ERRCODE = '22023'; END IF;
    IF v_who IS NOT NULL THEN
      PERFORM 1 FROM crm.profiles p JOIN crm.roles r ON r.user_id = p.id AND r.role = v_role
      WHERE p.id = v_who AND p.state = 'ACTIVE' FOR SHARE OF p;
      IF NOT FOUND OR EXISTS (SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id = v_who AND dp.role = v_role AND dp.suspended) THEN
        RAISE EXCEPTION 'INVALID_ASSIGNEE' USING ERRCODE = '22023';
      END IF;
    END IF;
    UPDATE crm.r4_service_assignments SET ended_at = now(), end_reason = coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'REASSIGNED')
    WHERE r4_service_id = v_svc_id AND role = v_role AND ended_at IS NULL;
    IF v_who IS NOT NULL THEN
      -- R4A r4_assignment_advance_guard() enforces verified advance on THIS exact service.
      INSERT INTO crm.r4_service_assignments(r4_service_id, role, assignee_id, assigned_by)
      VALUES (v_svc_id, v_role, v_who, u);
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_ASSIGN_DEV', jsonb_build_object('role', v_role, 'assignee_id', v_who), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Developer assigned'));
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'rm_set' THEN
    PERFORM crm.require_admin(u);
    v_cust_id := (p_data->>'customer_id')::uuid;
    v_who := NULLIF(p_data->>'rm_user_id', '')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT rm_user_id INTO v_prev_rm FROM crm.r4_customer_rm WHERE customer_id = v_cust_id FOR UPDATE;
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
    END IF;
    INSERT INTO crm.r4_customer_rm_history(customer_id, previous_rm_id, new_rm_id, reason, changed_by)
    VALUES (v_cust_id, v_prev_rm, v_who, v_why, u);
    v_out := jsonb_build_object('customer_id', v_cust_id, 'previous_rm_id', v_prev_rm, 'new_rm_id', v_who);

  ELSIF p_action IN ('service_first_live_approve', 'service_first_live_revoke') THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id FOR UPDATE;
    v_before := to_jsonb(v_st);
    v_bal := crm.r4_service_first_balance(v_svc_id);
    IF p_action = 'service_first_live_approve' THEN
      IF v_st.original_live IS NOT NULL OR coalesce(v_st.held, false)
         OR (v_bal->>'received')::numeric <= 0 OR (v_bal->>'remaining')::numeric <= 0
         OR v_st.first_live_approved_by IS NOT NULL THEN
        RAISE EXCEPTION 'R4B_FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE = '22023';
      END IF;
      UPDATE crm.r4_service_state SET first_live_approved_by = u, first_live_approved_at = clock_timestamp(), updated_at = now()
      WHERE r4_service_id = v_svc_id;
    ELSE
      IF v_st.original_live IS NOT NULL OR v_st.first_live_approved_by IS NULL THEN
        RAISE EXCEPTION 'R4B_FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE = '22023';
      END IF;
      UPDATE crm.r4_service_state SET first_live_approved_by = NULL, first_live_approved_at = NULL, updated_at = now()
      WHERE r4_service_id = v_svc_id;
    END IF;
    UPDATE crm.r4_services SET version = version + 1, updated_at = now() WHERE id = v_svc_id;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, upper(p_action), v_before, (SELECT to_jsonb(s) FROM crm.r4_service_state s WHERE s.r4_service_id = v_svc_id), v_why);
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'service_mark_live' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND OR v_svc.state <> 'ACTIVE' THEN RAISE EXCEPTION 'R4_SERVICE_NOT_ACTIVE' USING ERRCODE = '42501'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    v_dev_ok := EXISTS (
      SELECT 1 FROM crm.r4_service_assignments a
      JOIN crm.roles r ON r.user_id = u AND r.role = a.role
      WHERE a.r4_service_id = v_svc_id AND a.assignee_id = u AND a.ended_at IS NULL
    );
    IF NOT v_dev_ok THEN RAISE EXCEPTION 'R4B_ASSIGNED_DEVELOPER_REQUIRED' USING ERRCODE = '42501'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id FOR UPDATE;
    IF v_st.original_live IS NOT NULL THEN RAISE EXCEPTION 'R4B_ALREADY_LIVE' USING ERRCODE = '22023'; END IF;
    -- Enforces full first-period payment OR unused Admin/Super Admin early-Live exception on THIS service.
    PERFORM crm.r4_require_service_live(v_svc_id);
    v_before := crm.r4b_service_snapshot(v_svc_id);
    UPDATE crm.r4_service_state SET
      original_live = v_today,
      first_live_used_at = CASE WHEN first_live_approved_by IS NOT NULL THEN clock_timestamp() ELSE first_live_used_at END,
      updated_at = now()
    WHERE r4_service_id = v_svc_id;
    IF v_svc.billing_type = 'MONTHLY' THEN
      INSERT INTO crm.r4_service_renewal_terms(r4_service_id, original_anchor, cycle_anchor, anchor_month, current_month, next_due_date)
      VALUES (v_svc_id, v_today, v_today, 1, 1, (v_today + interval '1 month')::date)
      ON CONFLICT (r4_service_id) DO UPDATE SET
        original_anchor = coalesce(crm.r4_service_renewal_terms.original_anchor, v_today),
        cycle_anchor = coalesce(crm.r4_service_renewal_terms.cycle_anchor, v_today),
        anchor_month = coalesce(crm.r4_service_renewal_terms.anchor_month, 1),
        next_due_date = coalesce(crm.r4_service_renewal_terms.next_due_date, (v_today + interval '1 month')::date),
        updated_at = now();
    END IF;
    UPDATE crm.r4_services SET version = version + 1, updated_at = now() WHERE id = v_svc_id;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_FIRST_LIVE', v_before, crm.r4b_service_snapshot(v_svc_id), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Service went Live'));
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'service_hold' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    IF p_data->'confirmed_pause' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_REAL_CAMPAIGN_PAUSE' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id FOR UPDATE;
    IF v_st.original_live IS NULL OR coalesce(v_st.held, false) THEN RAISE EXCEPTION 'R4B_HOLD_NOT_AVAILABLE' USING ERRCODE = '22023'; END IF;
    v_before := crm.r4b_service_snapshot(v_svc_id);
    UPDATE crm.r4_service_state SET held = true, resume_authorized = false, first_promise_date = NULL, updated_at = now()
    WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_service_renewal_terms SET held_at = now(), updated_at = now()
    WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_service_promises SET status = 'CANCELLED', closed_at = now()
    WHERE r4_service_id = v_svc_id AND status = 'ACTIVE';
    UPDATE crm.r4_services SET state = 'PAUSED', version = version + 1, updated_at = now() WHERE id = v_svc_id;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_HOLD', v_before, crm.r4b_service_snapshot(v_svc_id), v_why);
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'service_resume_authorize' THEN
    PERFORM crm.require_admin(u);
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id FOR UPDATE;
    IF NOT coalesce(v_st.held, false) OR coalesce(v_st.resume_authorized, false) THEN
      RAISE EXCEPTION 'R4B_RESUME_NOT_AVAILABLE' USING ERRCODE = '22023';
    END IF;
    SELECT * INTO v_rt FROM crm.r4_service_renewal_terms WHERE r4_service_id = v_svc_id;
    -- Require verified allocation for THIS service's next renewal period.
    IF NOT EXISTS (
      SELECT 1 FROM crm.r4_billing_periods bp
      JOIN crm.r4_payment_allocations pa ON pa.r4_period_id = bp.id AND pa.r4_service_id = v_svc_id
      JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
      WHERE bp.sequence_no = coalesce(v_rt.current_month, 1) + 1
        AND cr.verification_state = 'VERIFIED'
      GROUP BY bp.id
      HAVING sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END) > 0
    ) THEN
      RAISE EXCEPTION 'R4B_VERIFY_RENEWAL_FIRST' USING ERRCODE = '42501';
    END IF;
    v_before := crm.r4b_service_snapshot(v_svc_id);
    UPDATE crm.r4_service_state SET resume_authorized = true, updated_at = now() WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_services SET version = version + 1, updated_at = now() WHERE id = v_svc_id;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_RESUME_AUTHORIZED', v_before, crm.r4b_service_snapshot(v_svc_id), v_why);
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'service_resume_live' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_svc.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R4B_STALE_VERSION' USING ERRCODE = '40001'; END IF;
    v_dev_ok := EXISTS (
      SELECT 1 FROM crm.r4_service_assignments a
      JOIN crm.roles r ON r.user_id = u AND r.role = a.role
      WHERE a.r4_service_id = v_svc_id AND a.assignee_id = u AND a.ended_at IS NULL
    );
    IF NOT v_dev_ok THEN RAISE EXCEPTION 'R4B_ASSIGNED_DEVELOPER_REQUIRED' USING ERRCODE = '42501'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id FOR UPDATE;
    IF NOT coalesce(v_st.held, false) OR NOT coalesce(v_st.resume_authorized, false) THEN
      RAISE EXCEPTION 'R4B_RESUME_AUTHORIZATION_REQUIRED' USING ERRCODE = '42501';
    END IF;
    v_before := crm.r4b_service_snapshot(v_svc_id);
    UPDATE crm.r4_service_state SET held = false, resume_authorized = false, updated_at = now() WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_service_renewal_terms SET
      current_month = current_month + 1,
      cycle_anchor = v_today,
      anchor_month = current_month + 1,
      next_due_date = (v_today + interval '1 month')::date,
      held_at = NULL,
      last_resumed_at = now(),
      updated_at = now()
    WHERE r4_service_id = v_svc_id;
    UPDATE crm.r4_services SET state = 'ACTIVE', version = version + 1, updated_at = now() WHERE id = v_svc_id;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_RESUME_LIVE', v_before, crm.r4b_service_snapshot(v_svc_id), coalesce(NULLIF(btrim(p_data->>'reason'), ''), 'Developer recorded resumed Live'));
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'service_promise_set' THEN
    v_svc_id := (p_data->>'r4_service_id')::uuid;
    v_per_id := (p_data->>'r4_period_id')::uuid;
    v_date := (p_data->>'promise_date')::date;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_svc FROM crm.r4_services WHERE id = v_svc_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SERVICE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    v_rm_ok := EXISTS (
      SELECT 1 FROM crm.r4_customer_rm rm JOIN crm.roles r ON r.user_id = u AND r.role = 'RM'
      WHERE rm.customer_id = v_svc.customer_id AND rm.rm_user_id = u
    );
    IF NOT v_is_admin AND NOT v_rm_ok THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;
    SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;
    IF coalesce(v_st.held, false) THEN RAISE EXCEPTION 'R4B_SERVICE_HELD' USING ERRCODE = '22023'; END IF;
    IF v_date IS NULL OR v_date < v_today THEN RAISE EXCEPTION 'R4B_INVALID_PROMISE_DATE' USING ERRCODE = '22023'; END IF;
    v_bal := crm.r4b_service_period_balance(v_per_id, v_svc_id);
    IF (v_bal->>'remaining')::numeric <= 0 THEN RAISE EXCEPTION 'R4B_PERIOD_ALREADY_PAID' USING ERRCODE = '22023'; END IF;
    UPDATE crm.r4_service_promises SET status = 'SUPERSEDED', closed_at = now()
    WHERE r4_service_id = v_svc_id AND r4_period_id = v_per_id AND status = 'ACTIVE';
    INSERT INTO crm.r4_service_promises(r4_service_id, r4_period_id, promise_date, promise_kind, reason, created_by, created_role)
    VALUES (v_svc_id, v_per_id, v_date, p_data->>'promise_kind', v_why, u, v_actor_role);
    IF p_data->>'promise_kind' = 'FIRST_BALANCE' THEN
      UPDATE crm.r4_service_state SET first_promise_date = v_date, updated_at = now() WHERE r4_service_id = v_svc_id;
    END IF;
    INSERT INTO crm.r4_package_actions(customer_id, r4_service_id, actor_id, actor_name, actor_role, action, after_state, reason)
    VALUES (v_svc.customer_id, v_svc_id, u, v_actor_name, v_actor_role, 'SERVICE_PROMISE_SET', jsonb_build_object('r4_period_id', v_per_id, 'promise_date', v_date, 'promise_kind', p_data->>'promise_kind'), v_why);
    v_out := crm.r4b_service_snapshot(v_svc_id);

  ELSIF p_action = 'correction_request' THEN
    PERFORM crm.require_admin(u);
    v_rec_id := (p_data->>'canonical_receipt_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_rec_id FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF v_rec.verification_state = 'VOID' THEN RAISE EXCEPTION 'R4B_RECEIPT_ALREADY_VOID' USING ERRCODE = '22023'; END IF;
    IF (p_data->>'operation') IN ('EDIT_AMOUNT_DATE', 'VOID_RECEIPT') AND v_rec.source_type <> 'R4_DIRECT' THEN
      RAISE EXCEPTION 'R4B_USE_COORDINATED_SOURCE_CORRECTION' USING ERRCODE = '42501';
    END IF;
    INSERT INTO crm.r4_payment_corrections(
      customer_id, canonical_receipt_id, operation, state, before_snapshot, requested_payload,
      reason, requested_by, requested_name, requested_role
    ) VALUES (
      v_rec.customer_id, v_rec.id, p_data->>'operation', 'PENDING',
      crm.r4b_receipt_snapshot(v_rec.id),
      coalesce(p_data->'payload', '{}'::jsonb),
      v_why, u, v_actor_name, v_actor_role
    ) RETURNING * INTO v_corr;
    v_out := to_jsonb(v_corr);

  ELSIF p_action = 'correction_reject' THEN
    PERFORM crm.require_admin(u);
    v_corr_id := (p_data->>'correction_id')::uuid;
    v_why := btrim(coalesce(p_data->>'reason', ''));
    IF length(v_why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE = '22023'; END IF;
    SELECT * INTO v_corr FROM crm.r4_payment_corrections WHERE id = v_corr_id FOR UPDATE;
    IF NOT FOUND OR v_corr.state <> 'PENDING' THEN RAISE EXCEPTION 'R4B_CORRECTION_NOT_PENDING' USING ERRCODE = '40001'; END IF;
    UPDATE crm.r4_payment_corrections SET
      state = 'REJECTED', reviewed_by = u, reviewed_name = v_actor_name, reviewed_role = v_actor_role,
      reviewed_at = now(), review_reason = v_why
    WHERE id = v_corr_id RETURNING * INTO v_corr;
    v_out := to_jsonb(v_corr);

  ELSIF p_action = 'correction_confirm' THEN
    PERFORM crm.require_admin(u);
    IF p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_CORRECTION' USING ERRCODE = '22023'; END IF;
    v_corr_id := (p_data->>'correction_id')::uuid;
    v_allow_drop := coalesce((p_data->>'allow_balance_drop')::boolean, false);
    IF v_allow_drop AND v_admin_role <> 'SUPER_ADMIN' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501'; END IF;

    -- Consistent lock order: correction -> canonical_receipt.
    SELECT * INTO v_corr FROM crm.r4_payment_corrections WHERE id = v_corr_id FOR UPDATE;
    IF NOT FOUND OR v_corr.state <> 'PENDING' THEN RAISE EXCEPTION 'R4B_CORRECTION_NOT_PENDING' USING ERRCODE = '40001'; END IF;
    SELECT * INTO v_rec FROM crm.r4_canonical_receipts WHERE id = v_corr.canonical_receipt_id FOR UPDATE;
    v_before := crm.r4b_receipt_snapshot(v_rec.id);

    IF v_corr.operation = 'EDIT_METADATA' THEN
      UPDATE crm.r4_receipt_details SET
        gst_type = coalesce(v_corr.requested_payload->>'gst_type', gst_type),
        taxable_amount = CASE WHEN v_corr.requested_payload ? 'taxable_amount' THEN NULLIF(v_corr.requested_payload->>'taxable_amount', '')::numeric ELSE taxable_amount END,
        gst_amount = CASE WHEN v_corr.requested_payload ? 'gst_amount' THEN NULLIF(v_corr.requested_payload->>'gst_amount', '')::numeric ELSE gst_amount END,
        payment_method = coalesce(v_corr.requested_payload->>'payment_method', payment_method),
        transaction_ref = CASE WHEN v_corr.requested_payload ? 'transaction_ref' THEN NULLIF(btrim(v_corr.requested_payload->>'transaction_ref'), '') ELSE transaction_ref END,
        version = version + 1
      WHERE canonical_receipt_id = v_rec.id;
      UPDATE crm.r4_canonical_receipts SET
        gst_record = coalesce(v_corr.requested_payload->>'gst_type', gst_record),
        destination = coalesce(NULLIF(btrim(v_corr.requested_payload->>'destination'), ''), destination),
        mode = coalesce(v_corr.requested_payload->>'payment_method', mode),
        reference = CASE WHEN v_corr.requested_payload ? 'transaction_ref' THEN NULLIF(btrim(v_corr.requested_payload->>'transaction_ref'), '') ELSE reference END
      WHERE id = v_rec.id;

    ELSIF v_corr.operation = 'REVERSE_ALLOCATION' THEN
      FOR v_txt IN SELECT value FROM jsonb_array_elements_text(v_corr.requested_payload->'allocation_ids') LOOP
        SELECT * INTO v_orig FROM crm.r4_payment_allocations
        WHERE id = v_txt::uuid AND canonical_receipt_id = v_rec.id AND NOT is_reversal FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ALLOCATION_NOT_FOUND' USING ERRCODE = '22023'; END IF;
        IF NOT v_allow_drop THEN
          SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_orig.r4_service_id;
          v_bal := crm.r4_service_first_balance(v_orig.r4_service_id);
          IF (v_st.original_live IS NOT NULL OR EXISTS (SELECT 1 FROM crm.r4_service_assignments WHERE r4_service_id = v_orig.r4_service_id AND ended_at IS NULL))
             AND (v_bal->>'received')::numeric - v_orig.amount <= 0 THEN
            RAISE EXCEPTION 'R4B_CORRECTION_WOULD_INVALIDATE_ACTIVE_SERVICE' USING ERRCODE = '22023';
          END IF;
        END IF;
        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
          reason, allocated_by, allocated_role
        ) VALUES (
          v_rec.id, v_orig.r4_period_id, v_orig.r4_service_id, v_orig.amount, true, v_orig.id,
          v_corr.reason, u, v_actor_role
        ) RETURNING id INTO v_rev_id;
        SELECT installment_id INTO v_orig_inst_id FROM crm.r4_installment_allocations WHERE allocation_id = v_orig.id;
        IF v_orig_inst_id IS NOT NULL THEN
          INSERT INTO crm.r4_installment_allocations(allocation_id, installment_id, amount, is_reversal)
          VALUES (v_rev_id, v_orig_inst_id, v_orig.amount, true);
        END IF;
      END LOOP;

    ELSIF v_corr.operation = 'REALLOCATE' THEN
      IF jsonb_typeof(v_corr.requested_payload->'reverse_allocation_ids') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_corr.requested_payload->'reverse_allocation_ids') = 0
         OR jsonb_typeof(v_corr.requested_payload->'new_allocations') IS DISTINCT FROM 'array'
         OR jsonb_array_length(v_corr.requested_payload->'new_allocations') = 0 THEN
        RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
      END IF;
      -- Reverse selected active allocations, then insert replacement allocations atomically.
      FOR v_txt IN SELECT value FROM jsonb_array_elements_text(v_corr.requested_payload->'reverse_allocation_ids') LOOP
        SELECT * INTO v_orig FROM crm.r4_payment_allocations
        WHERE id = v_txt::uuid AND canonical_receipt_id = v_rec.id AND NOT is_reversal FOR UPDATE;
        IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ALLOCATION_NOT_FOUND' USING ERRCODE = '22023'; END IF;
        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
          reason, allocated_by, allocated_role
        ) VALUES (
          v_rec.id, v_orig.r4_period_id, v_orig.r4_service_id, v_orig.amount, true, v_orig.id,
          v_corr.reason, u, v_actor_role
        ) RETURNING id INTO v_rev_id;
        SELECT installment_id INTO v_orig_inst_id FROM crm.r4_installment_allocations WHERE allocation_id = v_orig.id;
        IF v_orig_inst_id IS NOT NULL THEN
          INSERT INTO crm.r4_installment_allocations(allocation_id, installment_id, amount, is_reversal)
          VALUES (v_rev_id, v_orig_inst_id, v_orig.amount, true);
        END IF;
      END LOOP;
      -- Authorize replacement allocations strictly for this pending correction transaction.
      PERFORM set_config('adbird.r4b_correction_id', v_corr_id::text, true);
      FOR v_item IN
        SELECT e.val FROM jsonb_array_elements(v_corr.requested_payload->'new_allocations') e(val)
        ORDER BY (e.val->>'r4_period_id')::uuid, (e.val->>'r4_service_id')::uuid
      LOOP
        INSERT INTO crm.r4_payment_allocations(
          canonical_receipt_id, r4_period_id, r4_service_id, amount, reason, allocated_by, allocated_role
        ) VALUES (
          v_rec.id, (v_item->>'r4_period_id')::uuid, (v_item->>'r4_service_id')::uuid,
          (v_item->>'amount')::numeric, v_corr.reason, u, v_actor_role
        ) RETURNING id INTO v_al_id;
        v_inst_id := NULLIF(v_item->>'installment_id', '')::uuid;
        IF v_inst_id IS NOT NULL THEN
          INSERT INTO crm.r4_installment_allocations(allocation_id, installment_id, amount, is_reversal)
          VALUES (v_al_id, v_inst_id, (v_item->>'amount')::numeric, false);
        END IF;
      END LOOP;
      PERFORM set_config('adbird.r4b_correction_id', '', true);
      -- Verify active/live services were not invalidated unless Super Admin explicitly allowed.
      IF NOT v_allow_drop THEN
        FOR v_txt IN SELECT value FROM jsonb_array_elements_text(v_corr.requested_payload->'reverse_allocation_ids') LOOP
          SELECT r4_service_id INTO v_svc_id FROM crm.r4_payment_allocations WHERE id = v_txt::uuid;
          SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_svc_id;
          v_bal := crm.r4_service_first_balance(v_svc_id);
          IF (v_st.original_live IS NOT NULL OR EXISTS (SELECT 1 FROM crm.r4_service_assignments WHERE r4_service_id = v_svc_id AND ended_at IS NULL))
             AND (v_bal->>'received')::numeric <= 0 THEN
            RAISE EXCEPTION 'R4B_CORRECTION_WOULD_INVALIDATE_ACTIVE_SERVICE' USING ERRCODE = '22023';
          END IF;
        END LOOP;
      END IF;

    ELSIF v_corr.operation = 'EDIT_AMOUNT_DATE' THEN
      IF v_rec.source_type <> 'R4_DIRECT' THEN RAISE EXCEPTION 'R4B_USE_COORDINATED_SOURCE_CORRECTION' USING ERRCODE = '42501'; END IF;
      v_amt := coalesce((v_corr.requested_payload->>'canonical_amount')::numeric, v_rec.canonical_amount);
      v_date := coalesce((v_corr.requested_payload->>'received_date')::date, v_rec.received_date);
      IF v_amt <= 0 OR v_amt <> round(v_amt, 2) OR v_date > v_today THEN RAISE EXCEPTION 'R4B_INVALID_AMOUNT' USING ERRCODE = '22023'; END IF;
      IF v_corr.requested_payload ? 'reverse_allocation_ids' THEN
        FOR v_txt IN SELECT value FROM jsonb_array_elements_text(v_corr.requested_payload->'reverse_allocation_ids') LOOP
          SELECT * INTO v_orig FROM crm.r4_payment_allocations
          WHERE id = v_txt::uuid AND canonical_receipt_id = v_rec.id AND NOT is_reversal FOR UPDATE;
          IF NOT FOUND THEN RAISE EXCEPTION 'R4B_ALLOCATION_NOT_FOUND' USING ERRCODE = '22023'; END IF;
          INSERT INTO crm.r4_payment_allocations(
            canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
            reason, allocated_by, allocated_role
          ) VALUES (
            v_rec.id, v_orig.r4_period_id, v_orig.r4_service_id, v_orig.amount, true, v_orig.id,
            v_corr.reason, u, v_actor_role
          );
        END LOOP;
      END IF;
      -- R4A guards identity lock (if received_date changed with any alloc history) and amount >= net_alloc.
      UPDATE crm.r4_canonical_receipts SET canonical_amount = v_amt, received_date = v_date WHERE id = v_rec.id;
      IF v_corr.requested_payload ? 'taxable_amount' OR v_corr.requested_payload ? 'gst_amount' THEN
        UPDATE crm.r4_receipt_details SET
          taxable_amount = NULLIF(v_corr.requested_payload->>'taxable_amount', '')::numeric,
          gst_amount = NULLIF(v_corr.requested_payload->>'gst_amount', '')::numeric,
          version = version + 1
        WHERE canonical_receipt_id = v_rec.id;
      ELSIF v_amt <> v_rec.canonical_amount AND EXISTS (
        SELECT 1 FROM crm.r4_receipt_details WHERE canonical_receipt_id = v_rec.id AND taxable_amount IS NOT NULL
      ) THEN
        RAISE EXCEPTION 'R4B_GST_AMOUNT_MISMATCH' USING ERRCODE = '22023';
      END IF;

    ELSIF v_corr.operation = 'VOID_RECEIPT' THEN
      IF v_rec.source_type <> 'R4_DIRECT' THEN RAISE EXCEPTION 'R4B_USE_COORDINATED_SOURCE_CORRECTION' USING ERRCODE = '42501'; END IF;
      IF coalesce((v_corr.requested_payload->>'reverse_active')::boolean, false) THEN
        FOR v_orig IN
          SELECT pa.* FROM crm.r4_payment_allocations pa
          WHERE pa.canonical_receipt_id = v_rec.id AND NOT pa.is_reversal
            AND NOT EXISTS (SELECT 1 FROM crm.r4_payment_allocations rev WHERE rev.reverses_allocation_id = pa.id)
          ORDER BY pa.id FOR UPDATE
        LOOP
          IF NOT v_allow_drop THEN
            SELECT * INTO v_st FROM crm.r4_service_state WHERE r4_service_id = v_orig.r4_service_id;
            v_bal := crm.r4_service_first_balance(v_orig.r4_service_id);
            IF (v_st.original_live IS NOT NULL OR EXISTS (SELECT 1 FROM crm.r4_service_assignments WHERE r4_service_id = v_orig.r4_service_id AND ended_at IS NULL))
               AND (v_bal->>'received')::numeric - v_orig.amount <= 0 THEN
              RAISE EXCEPTION 'R4B_CORRECTION_WOULD_INVALIDATE_ACTIVE_SERVICE' USING ERRCODE = '22023';
            END IF;
          END IF;
          INSERT INTO crm.r4_payment_allocations(
            canonical_receipt_id, r4_period_id, r4_service_id, amount, is_reversal, reverses_allocation_id,
            reason, allocated_by, allocated_role
          ) VALUES (
            v_rec.id, v_orig.r4_period_id, v_orig.r4_service_id, v_orig.amount, true, v_orig.id,
            v_corr.reason, u, v_actor_role
          ) RETURNING id INTO v_rev_id;
          SELECT installment_id INTO v_orig_inst_id FROM crm.r4_installment_allocations WHERE allocation_id = v_orig.id;
          IF v_orig_inst_id IS NOT NULL THEN
            INSERT INTO crm.r4_installment_allocations(allocation_id, installment_id, amount, is_reversal)
            VALUES (v_rev_id, v_orig_inst_id, v_orig.amount, true);
          END IF;
        END LOOP;
      END IF;
      -- R4A r4_canonical_receipt_guard blocks VOID if net active allocations > 0.
      UPDATE crm.r4_canonical_receipts SET verification_state = 'VOID' WHERE id = v_rec.id;
    END IF;

    v_after := crm.r4b_receipt_snapshot(v_rec.id);
    UPDATE crm.r4_payment_corrections SET
      state = 'APPLIED', reviewed_by = u, reviewed_name = v_actor_name, reviewed_role = v_actor_role,
      reviewed_at = now(), review_reason = NULLIF(btrim(p_data->>'review_reason'), ''), after_snapshot = v_after
    WHERE id = v_corr_id RETURNING * INTO v_corr;
    INSERT INTO crm.r4_package_actions(customer_id, actor_id, actor_name, actor_role, action, before_state, after_state, reason)
    VALUES (v_rec.customer_id, u, v_actor_name, v_actor_role, 'CORRECTION_APPLIED_' || v_corr.operation, v_before, v_after, v_corr.reason);
    v_out := jsonb_build_object('correction', to_jsonb(v_corr), 'receipt', v_after);

  ELSE
    RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE = '22023';
  END IF;

  -- Persist idempotency response for replay safety.
  IF NOT v_read_only AND v_idem_key IS NOT NULL THEN
    INSERT INTO crm.r4_idempotency_keys(action, idempotency_key, actor_id, payload_hash, response)
    VALUES (p_action, v_idem_key, u, v_payload_hash, v_out);
  END IF;

  RETURN v_out;
END
$fn$;

REVOKE ALL ON FUNCTION
  crm.r4b_validate_proof(text, text),
  crm.r4b_receipt_details_guard(),
  crm.r4b_allocation_correction_guard(),
  crm.r4b_payment_correction_guard(),
  crm.r4b_installment_alloc_guard(),
  crm.r4b_service_period_balance(uuid, uuid),
  crm.r4b_receipt_balance(uuid),
  crm.r4b_service_snapshot(uuid),
  crm.r4b_receipt_snapshot(uuid),
  public.da_crm_r4_payments(text, text, jsonb)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.da_crm_r4_payments(text, text, jsonb) TO service_role;

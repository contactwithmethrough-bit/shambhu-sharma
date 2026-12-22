-- R4.1 Additive Service-Wise Billing & Assignment Foundation
-- Baseline Git HEAD: 392f049
-- Strictly additive DDL. Zero writes, updates, or deletes on existing R3D/legacy tables.
-- Do NOT execute via `supabase db push` while schema_migrations drift exists.
-- Validate on staging inside an unconditional BEGIN ... ROLLBACK transaction first.

DO $r4_baseline$
BEGIN
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.b1_access(uuid,uuid,text)'::regprocedure) IS DISTINCT FROM '8956132727edd10923731c9380cf90ad' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: crm.b1_access';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.b1_row(uuid,uuid,text)'::regprocedure) IS DISTINCT FROM '23524a8c6b9d7a958ef4c553d0c72fac' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: crm.b1_row';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.payment_v2_assignment_guard()'::regprocedure) IS DISTINCT FROM '4f7dae9b4ef0dc18bc5099b996d5b750' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: crm.payment_v2_assignment_guard';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'crm.r3c_first_balance(uuid)'::regprocedure) IS DISTINCT FROM 'f7d879d86564c4cdf5352001b64e82c1' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: crm.r3c_first_balance';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'public.da_crm_core(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '32d07f9cf790c02bb9b8e96c2b4afe65' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: public.da_crm_core';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'public.da_crm_lifecycle_v2(text,text,jsonb)'::regprocedure) IS DISTINCT FROM 'ceeeabf39f9f047d4929e6f0d8e51a28' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: public.da_crm_lifecycle_v2';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'public.da_crm_intake_v3(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '30488486db8e22281b10d0c50efd22d3' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: public.da_crm_intake_v3';
  END IF;
  IF (SELECT md5(replace(prosrc, chr(13), '')) FROM pg_proc WHERE oid = 'public.da_crm_r3d_services(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '3d8fa02bf0644875cf1f2e5a19ced7db' THEN
    RAISE EXCEPTION 'R4A_BASELINE_MISMATCH: public.da_crm_r3d_services';
  END IF;
END
$r4_baseline$;

-- Private sequences for human-readable service and package identifiers.
CREATE SEQUENCE crm.r4_service_number START WITH 1001;
CREATE SEQUENCE crm.r4_package_number START WITH 1001;
REVOKE ALL ON SEQUENCE crm.r4_service_number, crm.r4_package_number FROM PUBLIC, anon, authenticated, service_role;

-- 1. Independent purchased-service instances (allows multiple instances of the same catalog service).
-- Preserves legacy PRIMARY/OTHER, MAJOR/RECURRING, and missing/zero fees via NEEDS_REVIEW state.
CREATE TABLE crm.r4_services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  short_code text NOT NULL UNIQUE DEFAULT ('SV-' || nextval('crm.r4_service_number'::regclass)),
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  project_id uuid REFERENCES crm.projects(id) ON DELETE RESTRICT,
  catalog_service_id uuid NOT NULL REFERENCES crm.service_catalog(id) ON DELETE RESTRICT,
  instance_label text NOT NULL CHECK (length(btrim(instance_label)) BETWEEN 1 AND 120),
  category text NOT NULL CHECK (category IN ('PRIMARY', 'MAJOR')),
  billing_type text NOT NULL CHECK (billing_type IN ('MONTHLY', 'ONE_TIME', 'YEARLY', 'OTHER')),
  state text NOT NULL DEFAULT 'DRAFT' CHECK (state IN ('DRAFT', 'ACTIVE', 'PAUSED', 'DISCONTINUED', 'NEEDS_REVIEW')),
  agreed_amount numeric(14,2) CHECK (agreed_amount IS NULL OR (agreed_amount >= 0 AND agreed_amount <= 999999999999.99)),
  next_month_amount numeric(14,2) CHECK (next_month_amount IS NULL OR (next_month_amount > 0 AND next_month_amount <= 999999999999.99)),
  fee_effective_month integer CHECK (fee_effective_month IS NULL OR fee_effective_month >= 2),
  legacy_project_service_id uuid UNIQUE REFERENCES crm.project_services(id) ON DELETE RESTRICT,
  legacy_billing_preserved boolean NOT NULL DEFAULT false,
  review_note text CHECK (review_note IS NULL OR length(review_note) <= 1000),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, customer_id),
  CHECK ((next_month_amount IS NULL) = (fee_effective_month IS NULL)),
  CHECK (state <> 'ACTIVE' OR (billing_type IN ('MONTHLY', 'ONE_TIME') AND agreed_amount IS NOT NULL AND agreed_amount > 0) OR legacy_billing_preserved)
);
CREATE INDEX r4_services_customer_idx ON crm.r4_services(customer_id, state);
CREATE INDEX r4_services_project_idx ON crm.r4_services(project_id) WHERE project_id IS NOT NULL;
CREATE INDEX r4_services_catalog_idx ON crm.r4_services(catalog_service_id);

-- 2. One common RM per customer (customers without an RM are allowed).
CREATE TABLE crm.r4_customer_rm (
  customer_id uuid PRIMARY KEY REFERENCES crm.customers(id) ON DELETE RESTRICT,
  rm_user_id uuid NOT NULL,
  role crm.role NOT NULL DEFAULT 'RM' CHECK (role = 'RM'),
  assigned_by uuid NOT NULL REFERENCES crm.profiles(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  FOREIGN KEY (rm_user_id, role) REFERENCES crm.roles(user_id, role)
);

CREATE TABLE crm.r4_customer_rm_history (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  previous_rm_id uuid REFERENCES crm.profiles(id),
  new_rm_id uuid REFERENCES crm.profiles(id),
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  changed_by uuid NOT NULL REFERENCES crm.profiles(id),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX r4_customer_rm_history_customer_idx ON crm.r4_customer_rm_history(customer_id, changed_at DESC);

-- 3. Service-specific lifecycle, Live gate, hold/resume, and first-balance promise (NOT package-wide).
CREATE TABLE crm.r4_service_state (
  r4_service_id uuid PRIMARY KEY REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  original_live date,
  held boolean NOT NULL DEFAULT false,
  resume_authorized boolean NOT NULL DEFAULT false,
  first_promise_date date,
  first_live_approved_by uuid REFERENCES crm.profiles(id),
  first_live_approved_at timestamptz,
  first_live_used_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((first_live_approved_by IS NULL) = (first_live_approved_at IS NULL)),
  CHECK (first_live_used_at IS NULL OR first_live_approved_by IS NOT NULL),
  CHECK (NOT (held AND resume_authorized AND original_live IS NULL))
);

-- 4. Service-specific developer assignments (multiple devs allowed across sibling instances).
CREATE TABLE crm.r4_service_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  r4_service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  role crm.role NOT NULL CHECK (role IN ('PRIMARY_DEV', 'MAJOR_DEV')),
  assignee_id uuid NOT NULL,
  assigned_by uuid NOT NULL REFERENCES crm.profiles(id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  end_reason text,
  FOREIGN KEY (assignee_id, role) REFERENCES crm.roles(user_id, role),
  CHECK (ended_at IS NULL OR ended_at >= assigned_at)
);
CREATE UNIQUE INDEX r4_one_active_dev_per_service_role
  ON crm.r4_service_assignments(r4_service_id, role)
  WHERE ended_at IS NULL;
CREATE INDEX r4_service_assignments_assignee_idx
  ON crm.r4_service_assignments(assignee_id, role)
  WHERE ended_at IS NULL;

-- 5. Separate & combined billing packages (billing schedule + Admin-controlled renewal date).
-- Preserves legacy MAJOR/RECURRING via legacy_scope and billing_kind independence.
CREATE TABLE crm.r4_billing_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_code text NOT NULL UNIQUE DEFAULT ('BP-' || nextval('crm.r4_package_number'::regclass)),
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  mode text NOT NULL CHECK (mode IN ('SEPARATE', 'COMBINED')),
  billing_kind text NOT NULL CHECK (billing_kind IN ('RECURRING', 'ONE_TIME')),
  legacy_scope text CHECK (legacy_scope IS NULL OR legacy_scope IN ('PRIMARY', 'MAJOR', 'SHARED')),
  legacy_agreement_id uuid UNIQUE REFERENCES crm.billing_agreements(id) ON DELETE RESTRICT,
  current_month integer NOT NULL DEFAULT 1 CHECK (current_month > 0),
  original_anchor date,
  cycle_anchor date,
  anchor_month integer CHECK (anchor_month IS NULL OR anchor_month > 0),
  next_due date,
  promise_date date,
  first_promise_date date,
  version bigint NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, customer_id, billing_kind)
);
CREATE INDEX r4_billing_packages_customer_idx ON crm.r4_billing_packages(customer_id, billing_kind);

-- 6. Package membership (enforces same customer & billing kind; 1 active package per service).
CREATE TABLE crm.r4_package_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL,
  customer_id uuid NOT NULL,
  billing_kind text NOT NULL CHECK (billing_kind IN ('RECURRING', 'ONE_TIME')),
  r4_service_id uuid NOT NULL,
  added_by uuid NOT NULL REFERENCES crm.profiles(id),
  added_at timestamptz NOT NULL DEFAULT now(),
  removed_by uuid REFERENCES crm.profiles(id),
  removed_at timestamptz,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  FOREIGN KEY (package_id, customer_id, billing_kind) REFERENCES crm.r4_billing_packages(id, customer_id, billing_kind) ON DELETE RESTRICT,
  FOREIGN KEY (r4_service_id, customer_id) REFERENCES crm.r4_services(id, customer_id) ON DELETE RESTRICT,
  CHECK (removed_at IS NULL OR removed_at >= added_at)
);
CREATE UNIQUE INDEX r4_one_active_package_per_service
  ON crm.r4_package_members(r4_service_id)
  WHERE removed_at IS NULL;
CREATE INDEX r4_package_members_package_idx ON crm.r4_package_members(package_id) WHERE removed_at IS NULL;

-- 7. Frozen billing periods (posted amounts & per-service member snapshot are immutable).
CREATE TABLE crm.r4_billing_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES crm.r4_billing_packages(id) ON DELETE RESTRICT,
  sequence_no integer NOT NULL CHECK (sequence_no >= 0),
  expected_amount numeric(14,2) NOT NULL CHECK (expected_amount >= 0 AND expected_amount <= 999999999999.99),
  member_snapshot jsonb NOT NULL CHECK (jsonb_typeof(member_snapshot) = 'object'),
  effective_due_date date,
  frozen boolean NOT NULL DEFAULT true,
  legacy_period_id uuid UNIQUE REFERENCES crm.billing_periods(id) ON DELETE RESTRICT,
  posted_by uuid NOT NULL REFERENCES crm.profiles(id),
  posted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (package_id, sequence_no)
);

-- 8. Canonical cash receipt identity (prevents double-counting linked intake_v3 + payment_transactions).
CREATE TABLE crm.r4_canonical_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  source_type text NOT NULL CHECK (source_type IN ('LEGACY_TX', 'INTAKE_V3', 'R4_DIRECT')),
  legacy_transaction_id uuid UNIQUE REFERENCES crm.payment_transactions(id) ON DELETE RESTRICT,
  intake_receipt_id uuid UNIQUE REFERENCES crm.intake_v3_receipts(id) ON DELETE RESTRICT,
  canonical_amount numeric(14,2) NOT NULL CHECK (canonical_amount > 0 AND canonical_amount <= 999999999999.99),
  received_date date NOT NULL,
  verification_state text NOT NULL CHECK (verification_state IN ('PENDING', 'VERIFIED', 'VOID')),
  verified_by uuid REFERENCES crm.profiles(id),
  verified_at timestamptz,
  gst_record text CHECK (gst_record IS NULL OR gst_record IN ('WITH_GST', 'WITHOUT_GST', 'UNCONFIRMED')),
  destination text,
  mode text,
  reference text,
  created_by uuid NOT NULL REFERENCES crm.profiles(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((source_type = 'LEGACY_TX' AND legacy_transaction_id IS NOT NULL AND intake_receipt_id IS NULL)
      OR (source_type = 'INTAKE_V3' AND intake_receipt_id IS NOT NULL)
      OR (source_type = 'R4_DIRECT' AND legacy_transaction_id IS NULL AND intake_receipt_id IS NULL)),
  CHECK (verification_state <> 'VERIFIED' OR (verified_by IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE INDEX r4_canonical_receipts_customer_idx ON crm.r4_canonical_receipts(customer_id, verification_state);

-- 9. Audited, append-only service-level payment allocations (reversals are explicit rows).
CREATE TABLE crm.r4_payment_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  canonical_receipt_id uuid NOT NULL REFERENCES crm.r4_canonical_receipts(id) ON DELETE RESTRICT,
  r4_period_id uuid NOT NULL REFERENCES crm.r4_billing_periods(id) ON DELETE RESTRICT,
  r4_service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  amount numeric(14,2) NOT NULL CHECK (amount > 0 AND amount <= 999999999999.99),
  is_reversal boolean NOT NULL DEFAULT false,
  reverses_allocation_id uuid UNIQUE REFERENCES crm.r4_payment_allocations(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  allocated_by uuid NOT NULL REFERENCES crm.profiles(id),
  allocated_role text NOT NULL,
  allocated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (is_reversal = (reverses_allocation_id IS NOT NULL))
);
CREATE INDEX r4_payment_allocations_receipt_idx ON crm.r4_payment_allocations(canonical_receipt_id);
CREATE INDEX r4_payment_allocations_period_service_idx ON crm.r4_payment_allocations(r4_period_id, r4_service_id);
CREATE INDEX r4_payment_allocations_service_idx ON crm.r4_payment_allocations(r4_service_id);

-- 10. Immutable package/service/renewal/allocation audit log.
CREATE TABLE crm.r4_package_actions (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES crm.customers(id) ON DELETE RESTRICT,
  package_id uuid REFERENCES crm.r4_billing_packages(id) ON DELETE RESTRICT,
  r4_service_id uuid REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES crm.profiles(id),
  actor_name text NOT NULL,
  actor_role text NOT NULL,
  action text NOT NULL,
  before_state jsonb,
  after_state jsonb,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX r4_package_actions_customer_idx ON crm.r4_package_actions(customer_id, occurred_at DESC);

-- 11. Service-specific reminder preferences (outbound sending remains OFF).
CREATE TABLE crm.r4_service_reminders (
  r4_service_id uuid PRIMARY KEY REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
  paused boolean NOT NULL DEFAULT false,
  before_days integer CHECK (before_days BETWEEN 1 AND 30),
  on_due boolean NOT NULL DEFAULT true,
  after_days integer CHECK (after_days BETWEEN 1 AND 30),
  channel text NOT NULL CHECK (channel IN ('EMAIL', 'WHATSAPP', 'BOTH')),
  revision bigint NOT NULL DEFAULT 1 CHECK (revision > 0),
  updated_by uuid NOT NULL REFERENCES crm.profiles(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS and revoke all direct access on every R4 table (RPC-only boundary).
ALTER TABLE crm.r4_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_customer_rm ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_customer_rm_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_service_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_service_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_billing_packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_package_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_billing_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_canonical_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_payment_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_package_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r4_service_reminders ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON
  crm.r4_services,
  crm.r4_customer_rm,
  crm.r4_customer_rm_history,
  crm.r4_service_state,
  crm.r4_service_assignments,
  crm.r4_billing_packages,
  crm.r4_package_members,
  crm.r4_billing_periods,
  crm.r4_canonical_receipts,
  crm.r4_payment_allocations,
  crm.r4_package_actions,
  crm.r4_service_reminders
FROM PUBLIC, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Helper functions & transactional guards
-- ---------------------------------------------------------------------------

-- Canonical non-double-counted verified cash across existing legacy + intake_v3 tables.
-- Linked intake_v3 transactions in crm.intake_v3_allocations are counted ONCE via intake_v3_receipts.
CREATE FUNCTION crm.r4_canonical_cash_total()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH unlinked_legacy AS (
    SELECT coalesce(count(*), 0) AS cnt, coalesce(sum(t.amount), 0) AS total
    FROM crm.payment_transactions t
    WHERE t.verification_state = 'VERIFIED'
      AND NOT EXISTS (SELECT 1 FROM crm.intake_v3_allocations a WHERE a.transaction_id = t.id)
  ),
  intake_verified AS (
    SELECT coalesce(count(*), 0) AS cnt, coalesce(sum(r.amount), 0) AS total
    FROM crm.intake_v3_receipts r
    WHERE r.verification_state = 'VERIFIED'
  ),
  linked_tx AS (
    SELECT coalesce(count(*), 0) AS cnt, coalesce(sum(t.amount), 0) AS total
    FROM crm.intake_v3_allocations a
    JOIN crm.payment_transactions t ON t.id = a.transaction_id
    WHERE t.verification_state = 'VERIFIED'
  )
  SELECT jsonb_build_object(
    'unlinked_legacy_cnt', ul.cnt,
    'unlinked_legacy_total', ul.total,
    'intake_verified_cnt', iv.cnt,
    'intake_verified_total', iv.total,
    'linked_intake_tx_cnt', lt.cnt,
    'linked_intake_tx_excluded_total', lt.total,
    'canonical_verified_total', ul.total + iv.total
  )
  FROM unlinked_legacy ul CROSS JOIN intake_verified iv CROSS JOIN linked_tx lt;
$fn$;

-- Service-specific first billing balance (NOT package-wide).
CREATE FUNCTION crm.r4_service_first_balance(p_service_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  WITH svc AS (
    SELECT s.id, s.billing_type, s.agreed_amount
    FROM crm.r4_services s WHERE s.id = p_service_id
  ),
  first_period AS (
    SELECT bp.id, (bp.member_snapshot -> p_service_id::text ->> 'amount')::numeric AS snap_fee
    FROM svc
    JOIN crm.r4_package_members pm ON pm.r4_service_id = svc.id AND pm.removed_at IS NULL
    JOIN crm.r4_billing_periods bp ON bp.package_id = pm.package_id
      AND bp.sequence_no = CASE svc.billing_type WHEN 'MONTHLY' THEN 1 ELSE 0 END
  ),
  net_alloc AS (
    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) AS received
    FROM first_period fp
    JOIN crm.r4_payment_allocations pa ON pa.r4_period_id = fp.id AND pa.r4_service_id = p_service_id
    JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
    WHERE cr.verification_state = 'VERIFIED'
  )
  SELECT jsonb_build_object(
    'r4_service_id', p_service_id,
    'fee', coalesce((SELECT snap_fee FROM first_period), 0),
    'received', (SELECT received FROM net_alloc),
    'remaining', greatest(coalesce((SELECT snap_fee FROM first_period), 0) - (SELECT received FROM net_alloc), 0)
  );
$fn$;

-- Service-specific Live gate: requires full first-month/one-time verified allocation
-- OR an unused Admin/Super Admin early-Live exception scoped to THIS service.
CREATE FUNCTION crm.r4_require_service_live(p_service_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  bal jsonb;
  st crm.r4_service_state%ROWTYPE;
BEGIN
  SELECT * INTO st FROM crm.r4_service_state WHERE r4_service_id = p_service_id;
  bal := crm.r4_service_first_balance(p_service_id);
  IF (bal->>'fee')::numeric <= 0 OR (bal->>'received')::numeric <= 0 THEN
    RAISE EXCEPTION 'R4_SERVICE_ADVANCE_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF (bal->>'remaining')::numeric > 0 AND (
    st.first_live_approved_by IS NULL
    OR st.first_live_used_at IS NOT NULL
    OR NOT EXISTS (
      SELECT 1 FROM crm.roles r
      WHERE r.user_id = st.first_live_approved_by AND r.role IN ('ADMIN', 'SUPER_ADMIN')
    )
  ) THEN
    RAISE EXCEPTION 'R4_FULL_SERVICE_PAYMENT_REQUIRED' USING ERRCODE = '42501';
  END IF;
END
$fn$;

-- Service-scoped access helper: prevents cross-service and cross-customer leakage.
CREATE FUNCTION crm.r4_service_access(p_user uuid, p_service_id uuid, p_mode text)
RETURNS boolean
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM crm.r4_services s
    JOIN crm.customers c ON c.id = s.customer_id
    WHERE s.id = p_service_id
      AND NOT EXISTS (SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id = s.customer_id)
      AND (
        EXISTS (SELECT 1 FROM crm.roles r WHERE r.user_id = p_user AND r.role IN ('ADMIN', 'SUPER_ADMIN'))
        OR (p_mode = 'rm' AND EXISTS (
          SELECT 1 FROM crm.r4_customer_rm rm
          JOIN crm.roles r ON r.user_id = p_user AND r.role = 'RM'
          WHERE rm.customer_id = s.customer_id AND rm.rm_user_id = p_user
        ))
        OR (p_mode IN ('primary', 'major') AND s.state = 'ACTIVE' AND EXISTS (
          SELECT 1 FROM crm.r4_service_assignments a
          JOIN crm.roles r ON r.user_id = p_user AND r.role = a.role
          WHERE a.r4_service_id = s.id AND a.assignee_id = p_user AND a.ended_at IS NULL
            AND a.role = CASE p_mode WHEN 'primary' THEN 'PRIMARY_DEV'::crm.role ELSE 'MAJOR_DEV'::crm.role END
        ))
        OR (p_mode = 'customer' AND c.portal_user_id = p_user
          AND EXISTS (SELECT 1 FROM crm.roles r WHERE r.user_id = p_user AND r.role = 'CUSTOMER')
          AND NOT EXISTS (SELECT 1 FROM crm.roles r WHERE r.user_id = p_user AND r.role <> 'CUSTOMER'))
      )
  );
$fn$;

-- Trigger 1: Frozen billing periods cannot be edited or deleted.
CREATE FUNCTION crm.r4_frozen_period_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'R4_PERIOD_IMMUTABLE' USING ERRCODE = '42501';
  END IF;
  IF OLD.frozen AND (
    NEW.expected_amount IS DISTINCT FROM OLD.expected_amount
    OR NEW.member_snapshot IS DISTINCT FROM OLD.member_snapshot
    OR NEW.sequence_no IS DISTINCT FROM OLD.sequence_no
    OR NEW.package_id IS DISTINCT FROM OLD.package_id
    OR NEW.frozen IS DISTINCT FROM OLD.frozen
  ) THEN
    RAISE EXCEPTION 'R4_PERIOD_FROZEN' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_frozen_period_guard
  BEFORE UPDATE OR DELETE ON crm.r4_billing_periods
  FOR EACH ROW EXECUTE FUNCTION crm.r4_frozen_period_guard();

-- Trigger 2: Authoritative source validation, anti-double-count, and allocated receipt lock.
CREATE FUNCTION crm.r4_canonical_receipt_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_src_amt numeric;
  v_src_cust uuid;
  v_src_state text;
  v_src_date date;
  v_net_alloc numeric;
  v_any_alloc boolean;
BEGIN
  -- Validate authoritative source identity, amount, customer, date, and verification state.
  IF NEW.source_type = 'LEGACY_TX' THEN
    IF EXISTS (SELECT 1 FROM crm.intake_v3_allocations a WHERE a.transaction_id = NEW.legacy_transaction_id) THEN
      RAISE EXCEPTION 'R4_DUPLICATE_LINKED_INTAKE_TX' USING ERRCODE = '23505';
    END IF;
    SELECT t.amount, p.customer_id, t.verification_state, t.received_date
    INTO v_src_amt, v_src_cust, v_src_state, v_src_date
    FROM crm.payment_transactions t
    JOIN crm.billing_periods bp ON bp.id = t.period_id
    JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
    JOIN crm.projects p ON p.id = ba.project_id
    WHERE t.id = NEW.legacy_transaction_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SOURCE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF NEW.canonical_amount IS DISTINCT FROM v_src_amt THEN RAISE EXCEPTION 'R4_SOURCE_AMOUNT_MISMATCH' USING ERRCODE = '22023'; END IF;
    IF NEW.customer_id IS DISTINCT FROM v_src_cust THEN RAISE EXCEPTION 'R4_SOURCE_CUSTOMER_MISMATCH' USING ERRCODE = '42501'; END IF;
    IF NEW.verification_state IS DISTINCT FROM v_src_state THEN RAISE EXCEPTION 'R4_SOURCE_STATE_MISMATCH' USING ERRCODE = '22023'; END IF;
    IF NEW.received_date IS DISTINCT FROM v_src_date THEN RAISE EXCEPTION 'R4_SOURCE_DATE_MISMATCH' USING ERRCODE = '22023'; END IF;
  ELSIF NEW.source_type = 'INTAKE_V3' THEN
    IF NEW.legacy_transaction_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM crm.intake_v3_allocations a
      WHERE a.receipt_id = NEW.intake_receipt_id AND a.transaction_id = NEW.legacy_transaction_id
    ) THEN
      RAISE EXCEPTION 'R4_INVALID_INTAKE_LINK' USING ERRCODE = '22023';
    END IF;
    SELECT r.amount, p.customer_id, r.verification_state, r.received_date
    INTO v_src_amt, v_src_cust, v_src_state, v_src_date
    FROM crm.intake_v3_receipts r
    JOIN crm.projects p ON p.id = r.project_id
    WHERE r.id = NEW.intake_receipt_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'R4_SOURCE_NOT_FOUND' USING ERRCODE = '22023'; END IF;
    IF NEW.canonical_amount IS DISTINCT FROM v_src_amt THEN RAISE EXCEPTION 'R4_SOURCE_AMOUNT_MISMATCH' USING ERRCODE = '22023'; END IF;
    IF NEW.customer_id IS DISTINCT FROM v_src_cust THEN RAISE EXCEPTION 'R4_SOURCE_CUSTOMER_MISMATCH' USING ERRCODE = '42501'; END IF;
    IF NEW.verification_state IS DISTINCT FROM v_src_state THEN RAISE EXCEPTION 'R4_SOURCE_STATE_MISMATCH' USING ERRCODE = '22023'; END IF;
    IF NEW.received_date IS DISTINCT FROM v_src_date THEN RAISE EXCEPTION 'R4_SOURCE_DATE_MISMATCH' USING ERRCODE = '22023'; END IF;
  END IF;

  -- Lock allocated canonical receipt identity and active net amount on UPDATE.
  IF TG_OP = 'UPDATE' THEN
    SELECT EXISTS(SELECT 1 FROM crm.r4_payment_allocations WHERE canonical_receipt_id = OLD.id),
           coalesce(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
    INTO v_any_alloc, v_net_alloc
    FROM crm.r4_payment_allocations
    WHERE canonical_receipt_id = OLD.id;

    IF v_any_alloc AND (
      NEW.customer_id IS DISTINCT FROM OLD.customer_id
      OR NEW.source_type IS DISTINCT FROM OLD.source_type
      OR NEW.legacy_transaction_id IS DISTINCT FROM OLD.legacy_transaction_id
      OR NEW.intake_receipt_id IS DISTINCT FROM OLD.intake_receipt_id
      OR NEW.received_date IS DISTINCT FROM OLD.received_date
    ) THEN
      RAISE EXCEPTION 'R4_RECEIPT_IDENTITY_LOCKED' USING ERRCODE = '42501';
    END IF;

    IF v_net_alloc > 0 THEN
      IF NEW.verification_state IS DISTINCT FROM 'VERIFIED' THEN
        RAISE EXCEPTION 'R4_ALLOCATED_RECEIPT_STATE_LOCKED' USING ERRCODE = '42501';
      END IF;
      IF NEW.canonical_amount < v_net_alloc THEN
        RAISE EXCEPTION 'R4_AMOUNT_BELOW_ALLOCATED' USING ERRCODE = '22023';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_canonical_receipt_guard
  BEFORE INSERT OR UPDATE ON crm.r4_canonical_receipts
  FOR EACH ROW EXECUTE FUNCTION crm.r4_canonical_receipt_guard();

-- Trigger 2b: Protect active R4 allocations against subsequent legacy payment voids/corrections.
CREATE FUNCTION crm.r4_legacy_tx_allocation_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_net_alloc numeric;
BEGIN
  SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0)
  INTO v_net_alloc
  FROM crm.r4_canonical_receipts cr
  JOIN crm.r4_payment_allocations pa ON pa.canonical_receipt_id = cr.id
  WHERE cr.legacy_transaction_id = OLD.id;

  IF v_net_alloc > 0 AND (
    TG_OP = 'DELETE'
    OR NEW.amount IS DISTINCT FROM OLD.amount
    OR NEW.received_date IS DISTINCT FROM OLD.received_date
    OR NEW.period_id IS DISTINCT FROM OLD.period_id
    OR NEW.verification_state IS DISTINCT FROM OLD.verification_state
  ) THEN
    RAISE EXCEPTION 'R4_ACTIVE_ALLOCATION_BLOCKS_LEGACY_CHANGE' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_legacy_tx_allocation_guard
  BEFORE UPDATE OR DELETE ON crm.payment_transactions
  FOR EACH ROW EXECUTE FUNCTION crm.r4_legacy_tx_allocation_guard();

-- Trigger 2c: Protect active R4 allocations against subsequent intake_v3 receipt edits/deletes.
CREATE FUNCTION crm.r4_intake_receipt_allocation_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  v_net_alloc numeric;
BEGIN
  SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0)
  INTO v_net_alloc
  FROM crm.r4_canonical_receipts cr
  JOIN crm.r4_payment_allocations pa ON pa.canonical_receipt_id = cr.id
  WHERE cr.intake_receipt_id = OLD.id;

  IF v_net_alloc > 0 AND (
    TG_OP = 'DELETE'
    OR NEW.amount IS DISTINCT FROM OLD.amount
    OR NEW.project_id IS DISTINCT FROM OLD.project_id
    OR NEW.received_date IS DISTINCT FROM OLD.received_date
    OR NEW.verification_state IS DISTINCT FROM OLD.verification_state
  ) THEN
    RAISE EXCEPTION 'R4_ACTIVE_ALLOCATION_BLOCKS_INTAKE_CHANGE' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_intake_receipt_allocation_guard
  BEFORE UPDATE OR DELETE ON crm.intake_v3_receipts
  FOR EACH ROW EXECUTE FUNCTION crm.r4_intake_receipt_allocation_guard();

-- Trigger 3: Append-only, transactional, service-scoped payment allocation guard.
-- Blocks pending-correction receipts, unverified receipts, over-allocation, cross-customer/service leakage.
CREATE FUNCTION crm.r4_allocation_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  rec crm.r4_canonical_receipts%ROWTYPE;
  per crm.r4_billing_periods%ROWTYPE;
  pkg crm.r4_billing_packages%ROWTYPE;
  svc crm.r4_services%ROWTYPE;
  orig crm.r4_payment_allocations%ROWTYPE;
  net_receipt_used numeric;
  net_service_used numeric;
  snap_fee numeric;
BEGIN
  IF TG_OP IN ('UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'R4_ALLOCATION_IMMUTABLE' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO rec FROM crm.r4_canonical_receipts WHERE id = NEW.canonical_receipt_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'R4_RECEIPT_NOT_FOUND' USING ERRCODE = '22023'; END IF;

  SELECT * INTO per FROM crm.r4_billing_periods WHERE id = NEW.r4_period_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'R4_PERIOD_NOT_FOUND' USING ERRCODE = '22023'; END IF;

  SELECT * INTO pkg FROM crm.r4_billing_packages WHERE id = per.package_id;
  SELECT * INTO svc FROM crm.r4_services WHERE id = NEW.r4_service_id;

  -- Tenant & membership integrity.
  IF svc.id IS NULL OR rec.customer_id <> pkg.customer_id OR svc.customer_id <> pkg.customer_id THEN
    RAISE EXCEPTION 'R4_CROSS_CUSTOMER_ALLOCATION' USING ERRCODE = '42501';
  END IF;
  IF NOT (per.member_snapshot ? NEW.r4_service_id::text) THEN
    RAISE EXCEPTION 'R4_SERVICE_NOT_IN_PERIOD' USING ERRCODE = '22023';
  END IF;

  IF NEW.is_reversal THEN
    SELECT * INTO orig FROM crm.r4_payment_allocations WHERE id = NEW.reverses_allocation_id FOR UPDATE;
    IF NOT FOUND OR orig.is_reversal
       OR orig.canonical_receipt_id <> NEW.canonical_receipt_id
       OR orig.r4_period_id <> NEW.r4_period_id
       OR orig.r4_service_id <> NEW.r4_service_id
       OR orig.amount <> NEW.amount THEN
      RAISE EXCEPTION 'R4_INVALID_REVERSAL' USING ERRCODE = '22023';
    END IF;
    RETURN NEW;
  END IF;

  -- Only verified receipts may be allocated.
  IF rec.verification_state <> 'VERIFIED' THEN
    RAISE EXCEPTION 'R4_VERIFIED_RECEIPT_REQUIRED' USING ERRCODE = '42501';
  END IF;

  -- Block allocation if receipt (directly or via intake_v3 link) has a PENDING correction!
  IF rec.legacy_transaction_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM crm.payment_corrections pc
    WHERE pc.receipt_id = rec.legacy_transaction_id AND pc.state = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'R4_PENDING_CORRECTION_BLOCKS_ALLOCATION' USING ERRCODE = '40001';
  END IF;
  IF rec.intake_receipt_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM crm.intake_v3_allocations ia
    JOIN crm.payment_corrections pc ON pc.receipt_id = ia.transaction_id
    WHERE ia.receipt_id = rec.intake_receipt_id AND pc.state = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'R4_PENDING_CORRECTION_BLOCKS_ALLOCATION' USING ERRCODE = '40001';
  END IF;

  -- Prevent over-allocating canonical receipt.
  SELECT coalesce(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
  INTO net_receipt_used
  FROM crm.r4_payment_allocations
  WHERE canonical_receipt_id = rec.id;
  IF net_receipt_used + NEW.amount > rec.canonical_amount THEN
    RAISE EXCEPTION 'R4_EXCEEDS_RECEIPT_BALANCE' USING ERRCODE = '22023';
  END IF;

  -- Prevent over-allocating this service's frozen snapshot share for the period.
  snap_fee := coalesce((per.member_snapshot -> NEW.r4_service_id::text ->> 'amount')::numeric, 0);
  SELECT coalesce(sum(CASE WHEN is_reversal THEN -amount ELSE amount END), 0)
  INTO net_service_used
  FROM crm.r4_payment_allocations
  WHERE r4_period_id = per.id AND r4_service_id = svc.id;
  IF net_service_used + NEW.amount > snap_fee THEN
    RAISE EXCEPTION 'R4_EXCEEDS_SERVICE_BALANCE' USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_allocation_guard
  BEFORE INSERT OR UPDATE OR DELETE ON crm.r4_payment_allocations
  FOR EACH ROW EXECUTE FUNCTION crm.r4_allocation_guard();

-- Trigger 4: Service-specific developer assignment advance gate (NOT package-wide).
CREATE FUNCTION crm.r4_assignment_advance_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  svc crm.r4_services%ROWTYPE;
  bal jsonb;
BEGIN
  SELECT * INTO svc FROM crm.r4_services WHERE id = NEW.r4_service_id FOR UPDATE;
  IF NOT FOUND OR svc.state <> 'ACTIVE' THEN
    RAISE EXCEPTION 'R4_SERVICE_NOT_ACTIVE' USING ERRCODE = '42501';
  END IF;
  IF (NEW.role = 'PRIMARY_DEV' AND svc.category <> 'PRIMARY')
     OR (NEW.role = 'MAJOR_DEV' AND svc.category <> 'MAJOR') THEN
    RAISE EXCEPTION 'R4_ASSIGNMENT_ROLE_MISMATCH' USING ERRCODE = '22023';
  END IF;
  IF svc.billing_type NOT IN ('MONTHLY', 'ONE_TIME') OR coalesce(svc.agreed_amount, 0) <= 0 THEN
    RAISE EXCEPTION 'R4_SERVICE_BILLING_REVIEW_REQUIRED' USING ERRCODE = '42501';
  END IF;
  bal := crm.r4_service_first_balance(NEW.r4_service_id);
  IF (bal->>'received')::numeric <= 0 THEN
    RAISE EXCEPTION 'R4_VERIFY_SERVICE_ADVANCE_FIRST' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$fn$;
CREATE TRIGGER r4_assignment_advance_guard
  BEFORE INSERT ON crm.r4_service_assignments
  FOR EACH ROW EXECUTE FUNCTION crm.r4_assignment_advance_guard();

-- Trigger 5: Immutable audit log guard on crm.r4_package_actions & crm.r4_customer_rm_history.
CREATE FUNCTION crm.r4_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
BEGIN
  RAISE EXCEPTION 'R4_AUDIT_IMMUTABLE' USING ERRCODE = '42501';
END
$fn$;
CREATE TRIGGER r4_package_actions_immutable
  BEFORE UPDATE OR DELETE ON crm.r4_package_actions
  FOR EACH ROW EXECUTE FUNCTION crm.r4_append_only_guard();
CREATE TRIGGER r4_customer_rm_history_immutable
  BEFORE UPDATE OR DELETE ON crm.r4_customer_rm_history
  FOR EACH ROW EXECUTE FUNCTION crm.r4_append_only_guard();

-- Read-only legacy exception classifier (anonymized aggregate counts only, zero PII).
CREATE FUNCTION crm.r4_legacy_audit_report()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = ''
AS $fn$
  SELECT jsonb_build_object(
    'canonical_cash', crm.r4_canonical_cash_total(),
    'needs_review_services_other_or_missing', (
      SELECT count(*) FROM crm.project_services
      WHERE state = 'ACTIVE' AND (billing_type NOT IN ('MONTHLY', 'ONE_TIME') OR agreed_amount IS NULL OR agreed_amount <= 0)
    ),
    'legacy_major_recurring_agreements', (
      SELECT count(*) FROM crm.billing_agreements WHERE scope = 'MAJOR' AND billing_kind = 'RECURRING'
    ),
    'pending_corrections_blocking_allocation', (
      SELECT count(*) FROM crm.payment_corrections WHERE state = 'PENDING'
    ),
    'ambiguous_multi_service_verified_tx', (
      SELECT count(*) FROM crm.payment_transactions t
      JOIN crm.billing_periods bp ON bp.id = t.period_id
      JOIN crm.billing_agreements ba ON ba.id = bp.agreement_id
      WHERE t.verification_state = 'VERIFIED'
        AND (SELECT count(*) FROM crm.project_services s JOIN crm.service_catalog c ON c.id = s.service_id
             WHERE s.project_id = ba.project_id AND s.state = 'ACTIVE' AND c.category = ba.scope
               AND CASE s.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END = ba.billing_kind) > 1
    ),
    'customers_without_active_rm', (
      SELECT count(*) FROM crm.projects p
      WHERE p.deleted_at IS NULL AND p.state = 'OPERATIONAL'
        AND NOT EXISTS (
          SELECT 1 FROM crm.projects p2 JOIN crm.project_assignments a ON a.project_id = p2.id
          WHERE p2.customer_id = p.customer_id AND p2.deleted_at IS NULL AND p2.state = 'OPERATIONAL'
            AND a.role = 'RM' AND a.ended_at IS NULL
        )
    ),
    'email_dispatch_enabled', coalesce((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false)
  );
$fn$;

-- Minimal restricted public RPC entry point for R4.1 foundation inspection.
CREATE FUNCTION public.da_crm_r4_foundation(p_hash text, p_action text, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
BEGIN
  IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;
  IF p_action = 'audit_summary' THEN
    PERFORM crm.require_admin(u);
    RETURN crm.r4_legacy_audit_report();
  ELSIF p_action = 'check_service_access' THEN
    RETURN jsonb_build_object(
      'allowed', crm.r4_service_access(u, (p_data->>'r4_service_id')::uuid, p_data->>'mode')
    );
  ELSE
    RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE = '22023';
  END IF;
END
$fn$;

REVOKE ALL ON FUNCTION
  crm.r4_canonical_cash_total(),
  crm.r4_service_first_balance(uuid),
  crm.r4_require_service_live(uuid),
  crm.r4_service_access(uuid, uuid, text),
  crm.r4_frozen_period_guard(),
  crm.r4_canonical_receipt_guard(),
  crm.r4_legacy_tx_allocation_guard(),
  crm.r4_intake_receipt_allocation_guard(),
  crm.r4_allocation_guard(),
  crm.r4_assignment_advance_guard(),
  crm.r4_append_only_guard(),
  crm.r4_legacy_audit_report(),
  public.da_crm_r4_foundation(text, text, jsonb)
FROM PUBLIC, anon, authenticated, service_role;

GRANT EXECUTE ON FUNCTION public.da_crm_r4_foundation(text, text, jsonb) TO service_role;

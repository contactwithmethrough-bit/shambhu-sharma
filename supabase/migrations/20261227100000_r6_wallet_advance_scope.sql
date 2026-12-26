-- R6 additive migration. Apply to staging first; outbound reminders remain disabled.
BEGIN;
CREATE TABLE IF NOT EXISTS crm.r6_advance_months (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 plan_id uuid NOT NULL,
 request_key text NOT NULL,
 customer_id uuid NOT NULL REFERENCES crm.customers(id),
 r4_service_id uuid NOT NULL REFERENCES crm.r4_services(id),
 package_id uuid NOT NULL REFERENCES crm.r4_billing_packages(id),
 receipt_id uuid NOT NULL REFERENCES crm.r4_canonical_receipts(id),
 sequence_no integer NOT NULL CHECK(sequence_no>0),
 regular_fee numeric(14,2) NOT NULL CHECK(regular_fee>0),
 amount numeric(14,2) NOT NULL CHECK(amount>0 AND amount<=regular_fee),
 state text NOT NULL DEFAULT 'RESERVED' CHECK(state IN ('RESERVED','APPLIED','CANCELLED')),
 allocation_id uuid UNIQUE REFERENCES crm.r4_payment_allocations(id),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 created_role text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 reason text NOT NULL,
 cancelled_by uuid REFERENCES crm.profiles(id),
 cancelled_at timestamptz,
 cancel_reason text,
 UNIQUE(request_key,sequence_no),
 CHECK((state='APPLIED')=(allocation_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS r6_advance_one_month ON crm.r6_advance_months(package_id,r4_service_id,sequence_no) WHERE state<>'CANCELLED';
CREATE INDEX IF NOT EXISTS r6_advance_receipt ON crm.r6_advance_months(receipt_id,state);
CREATE INDEX IF NOT EXISTS r6_advance_service ON crm.r6_advance_months(r4_service_id,state);
ALTER TABLE crm.r6_advance_months ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r6_advance_months FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION crm.r6_reserved(p_receipt uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT coalesce(sum(amount),0) FROM crm.r6_advance_months WHERE receipt_id=p_receipt AND state='RESERVED'
$$;
-- Keep gross cash and existing allocation totals unchanged; reservations are not receipts.
CREATE OR REPLACE FUNCTION crm.r4b_receipt_balance(p_receipt_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('canonical_receipt_id',cr.id,'canonical_amount',cr.canonical_amount,
 'verification_state',cr.verification_state,'allocated',a.used,'reserved_advance',crm.r6_reserved(cr.id),
 'remaining',greatest(cr.canonical_amount-a.used-crm.r6_reserved(cr.id),0))
 FROM crm.r4_canonical_receipts cr
 CROSS JOIN LATERAL(SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END),0) AS used
 FROM crm.r4_payment_allocations pa WHERE pa.canonical_receipt_id=cr.id) a
 WHERE cr.id=p_receipt_id
$$;
-- Ordinary allocation paths cannot spend reserved funds. Applied rows are auditable.
CREATE OR REPLACE FUNCTION crm.r6_allocation_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE v_total numeric; v_used numeric;
BEGIN
 IF NEW.is_reversal THEN
  IF EXISTS(SELECT 1 FROM crm.r6_advance_months WHERE allocation_id=NEW.reverses_allocation_id AND state='APPLIED') THEN
   RAISE EXCEPTION 'R6_ADVANCE_APPLIED_USE_REFUND' USING ERRCODE='22023';
  END IF;
  RETURN NEW;
 END IF;
 SELECT canonical_amount INTO v_total FROM crm.r4_canonical_receipts WHERE id=NEW.canonical_receipt_id FOR UPDATE;
 SELECT coalesce(sum(CASE WHEN is_reversal THEN -amount ELSE amount END),0) INTO v_used FROM crm.r4_payment_allocations WHERE canonical_receipt_id=NEW.canonical_receipt_id;
 IF v_used+NEW.amount+crm.r6_reserved(NEW.canonical_receipt_id)>v_total THEN
  RAISE EXCEPTION 'R6_RESERVED_FUNDS' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r6_allocation_guard ON crm.r4_payment_allocations;
CREATE TRIGGER r6_allocation_guard BEFORE INSERT ON crm.r4_payment_allocations FOR EACH ROW EXECUTE FUNCTION crm.r6_allocation_guard();
CREATE OR REPLACE FUNCTION crm.r6_receipt_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.r6_advance_months WHERE receipt_id=OLD.id AND state='RESERVED') AND
 (NEW.canonical_amount IS DISTINCT FROM OLD.canonical_amount OR NEW.verification_state IS DISTINCT FROM OLD.verification_state OR NEW.customer_id IS DISTINCT FROM OLD.customer_id) THEN
 RAISE EXCEPTION 'R6_CANCEL_RESERVATION_FIRST' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r6_receipt_guard ON crm.r4_canonical_receipts;
CREATE TRIGGER r6_receipt_guard BEFORE UPDATE ON crm.r4_canonical_receipts FOR EACH ROW EXECUTE FUNCTION crm.r6_receipt_guard();
-- Refunds without a receipt allocation may consume undivided cash. Fail closed
-- until the operator releases unused reservations; normal refunds then remain unchanged.
CREATE OR REPLACE FUNCTION crm.r6_refund_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 PERFORM 1 FROM crm.customers WHERE id=NEW.customer_id FOR UPDATE;
 IF EXISTS(SELECT 1 FROM crm.r6_advance_months WHERE customer_id=NEW.customer_id AND state='RESERVED') THEN
 RAISE EXCEPTION 'R6_CANCEL_RESERVATION_FIRST' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r6_refund_guard ON crm.r4_payment_refunds;
CREATE TRIGGER r6_refund_guard BEFORE INSERT ON crm.r4_payment_refunds FOR EACH ROW EXECUTE FUNCTION crm.r6_refund_guard();

CREATE OR REPLACE FUNCTION crm.r6_service_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF (NEW.state IS DISTINCT FROM OLD.state OR NEW.agreed_amount IS DISTINCT FROM OLD.agreed_amount OR NEW.next_month_amount IS DISTINCT FROM OLD.next_month_amount) AND EXISTS(SELECT 1 FROM crm.r6_advance_months WHERE r4_service_id=OLD.id AND state='RESERVED') THEN
  RAISE EXCEPTION 'R6_CANCEL_RESERVATION_FIRST' USING ERRCODE='22023';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r6_service_guard ON crm.r4_services;
CREATE TRIGGER r6_service_guard BEFORE UPDATE ON crm.r4_services FOR EACH ROW EXECUTE FUNCTION crm.r6_service_guard();
REVOKE ALL ON FUNCTION crm.r6_service_guard() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.da_crm_r6_advance(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); r text; s crm.r4_services%ROWTYPE; cr crm.r4_canonical_receipts%ROWTYPE;
 pkg uuid; plan uuid; n integer; seq integer; fee numeric; reg numeric; avail numeric; why text; k text; cid uuid; old record;
BEGIN
 PERFORM crm.require_admin(u);
 SELECT CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='SUPER_ADMIN') THEN 'SUPER_ADMIN' ELSE 'ADMIN' END INTO r;
 IF p_action='list' THEN
  cid:=(p_data->>'customer_id')::uuid;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY a.sequence_no,a.created_at) FROM crm.r6_advance_months a WHERE a.customer_id=cid),'[]'::jsonb);
 END IF;
 why:=btrim(coalesce(p_data->>'reason','')); IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
 IF p_action='cancel' THEN
  plan:=(p_data->>'plan_id')::uuid;
  SELECT customer_id,receipt_id INTO cid,pkg FROM crm.r6_advance_months WHERE plan_id=plan LIMIT 1;
  IF cid IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM crm.customers WHERE id=cid FOR UPDATE;
  PERFORM 1 FROM crm.r4_canonical_receipts WHERE id=pkg FOR UPDATE;
  UPDATE crm.r6_advance_months SET state='CANCELLED',cancelled_by=u,cancelled_at=now(),cancel_reason=why WHERE plan_id=plan AND state='RESERVED';
  RETURN jsonb_build_object('plan_id',plan);
 ELSIF p_action<>'reserve' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 k:=btrim(coalesce(p_data->>'request_key','')); n:=(p_data->>'months')::integer; fee:=(p_data->>'monthly_fee')::numeric;
 IF length(k) NOT BETWEEN 8 AND 128 OR n IS NULL OR n NOT BETWEEN 1 AND 24 OR fee IS NULL OR fee<=0 OR fee<>round(fee,2) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT * INTO s FROM crm.r4_services WHERE id=(p_data->>'r4_service_id')::uuid;
 IF NOT FOUND OR s.state<>'ACTIVE' OR s.billing_type<>'MONTHLY' THEN RAISE EXCEPTION 'R6_ACTIVE_MONTHLY_ONLY' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM crm.customers WHERE id=s.customer_id FOR UPDATE;
 SELECT * INTO cr FROM crm.r4_canonical_receipts WHERE id=(p_data->>'receipt_id')::uuid FOR UPDATE;
 IF NOT FOUND OR cr.customer_id<>s.customer_id OR cr.verification_state<>'VERIFIED' THEN RAISE EXCEPTION 'R4_VERIFIED_RECEIPT_REQUIRED' USING ERRCODE='42501'; END IF;
 SELECT * INTO old FROM crm.r6_advance_months WHERE request_key=k LIMIT 1;
 IF FOUND THEN
  IF old.created_by<>u OR old.receipt_id<>cr.id OR old.r4_service_id<>s.id OR old.amount<>fee OR (SELECT count(*) FROM crm.r6_advance_months WHERE request_key=k)<>n OR old.reason<>why THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('plan_id',old.plan_id,'replayed',true);
 END IF;
 -- Conservative refund reconciliation: do not reserve funds on accounts with
 -- existing refunds until the remaining cash has been assessed by the ledger.
 IF EXISTS(SELECT 1 FROM crm.r4_payment_refunds WHERE customer_id=s.customer_id) THEN RAISE EXCEPTION 'R6_REFUND_REVIEW_REQUIRED' USING ERRCODE='22023'; END IF;
 SELECT pm.package_id INTO pkg FROM crm.r4_package_members pm WHERE pm.r4_service_id=s.id AND pm.removed_at IS NULL AND pm.billing_kind='RECURRING';
 IF pkg IS NULL THEN RAISE EXCEPTION 'R6_ACTIVE_MONTHLY_ONLY' USING ERRCODE='22023'; END IF;
 PERFORM 1 FROM crm.r4_billing_packages WHERE id=pkg FOR UPDATE;
 SELECT * INTO s FROM crm.r4_services WHERE crm.r4_services.id=s.id FOR UPDATE;
 IF s.state<>'ACTIVE' OR s.billing_type<>'MONTHLY' OR s.next_month_amount IS NOT NULL OR s.agreed_amount IS NULL OR fee>s.agreed_amount THEN RAISE EXCEPTION 'R6_REVIEW_FEE_SCHEDULE' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM crm.r4_service_state WHERE r4_service_id=s.id AND held) THEN RAISE EXCEPTION 'R4B_SERVICE_HELD' USING ERRCODE='22023'; END IF;
 reg:=s.agreed_amount;
 SELECT coalesce(max(sequence_no),0)+1 INTO seq FROM crm.r4_billing_periods WHERE package_id=pkg;
 IF seq<2 THEN RAISE EXCEPTION 'R6_INITIAL_PERIOD_REQUIRED' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM crm.r6_advance_months WHERE r4_service_id=s.id AND state='RESERVED') THEN RAISE EXCEPTION 'R6_CANCEL_RESERVATION_FIRST' USING ERRCODE='22023'; END IF;
 avail:=(crm.r4b_receipt_balance(cr.id)->>'remaining')::numeric;
 IF fee*n>avail THEN RAISE EXCEPTION 'R6_RESERVED_FUNDS' USING ERRCODE='22023'; END IF;
 plan:=gen_random_uuid();
 INSERT INTO crm.r6_advance_months(plan_id,request_key,customer_id,r4_service_id,package_id,receipt_id,sequence_no,regular_fee,amount,created_by,created_role,reason)
 SELECT plan,k,s.customer_id,s.id,pkg,cr.id,i,reg,fee,u,r,why FROM generate_series(seq,seq+n-1)i;
 RETURN jsonb_build_object('plan_id',plan,'reserved',fee*n,'months',n,'first_month',seq);
END $$;
-- The fee is changed ONLY on an unposted future period, never on an existing
-- frozen period. A changed service fee requires an explicit reservation review.
CREATE OR REPLACE FUNCTION crm.r6_prepare_period() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a record; actual numeric;
BEGIN
 FOR a IN SELECT * FROM crm.r6_advance_months WHERE package_id=NEW.package_id AND sequence_no=NEW.sequence_no AND state='RESERVED' ORDER BY receipt_id,id FOR UPDATE LOOP
  IF NOT (NEW.member_snapshot ? a.r4_service_id::text) THEN RAISE EXCEPTION 'R6_CANCEL_RESERVATION_FIRST' USING ERRCODE='22023'; END IF;
  actual:=(NEW.member_snapshot->a.r4_service_id::text->>'amount')::numeric;
  IF actual IS DISTINCT FROM a.regular_fee THEN RAISE EXCEPTION 'R6_REVIEW_FEE_SCHEDULE' USING ERRCODE='22023'; END IF;
  NEW.member_snapshot:=jsonb_set(NEW.member_snapshot,ARRAY[a.r4_service_id::text,'amount'],to_jsonb(a.amount));
  NEW.expected_amount:=NEW.expected_amount-a.regular_fee+a.amount;
 END LOOP;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION crm.r6_apply_period() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a record; aid uuid; rr record;
BEGIN
 FOR a IN SELECT * FROM crm.r6_advance_months WHERE package_id=NEW.package_id AND sequence_no=NEW.sequence_no AND state='RESERVED' ORDER BY receipt_id,id FOR UPDATE LOOP
  SELECT * INTO rr FROM crm.r4_canonical_receipts WHERE id=a.receipt_id FOR UPDATE;
  IF rr.verification_state<>'VERIFIED' OR rr.customer_id<>a.customer_id THEN RAISE EXCEPTION 'R4_VERIFIED_RECEIPT_REQUIRED' USING ERRCODE='42501'; END IF;
  -- This temporarily releases this slice inside the same transaction. If any
  -- allocation guard rejects, period creation and reservation changes roll back.
  UPDATE crm.r6_advance_months SET state='CANCELLED' WHERE id=a.id;
  INSERT INTO crm.r4_payment_allocations(canonical_receipt_id,r4_period_id,r4_service_id,amount,reason,allocated_by,allocated_role)
  VALUES(a.receipt_id,NEW.id,a.r4_service_id,a.amount,'Prepaid month applied',a.created_by,a.created_role) RETURNING id INTO aid;
  UPDATE crm.r6_advance_months SET state='APPLIED',allocation_id=aid WHERE id=a.id;
  UPDATE crm.r4_service_promises SET status='FULFILLED',closed_at=now() WHERE r4_period_id=NEW.id AND r4_service_id=a.r4_service_id AND status='ACTIVE';
  UPDATE crm.r4_service_renewal_terms rt SET current_month=NEW.sequence_no,
   next_due_date=(rt.cycle_anchor+make_interval(months=>NEW.sequence_no+1-rt.anchor_month))::date,updated_at=now()
   FROM crm.r4_service_state st WHERE rt.r4_service_id=a.r4_service_id AND st.r4_service_id=rt.r4_service_id
   AND st.original_live IS NOT NULL AND NOT coalesce(st.held,false) AND rt.cycle_anchor IS NOT NULL AND rt.current_month+1=NEW.sequence_no;
 END LOOP;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r6_prepare_period ON crm.r4_billing_periods;
CREATE TRIGGER r6_prepare_period BEFORE INSERT ON crm.r4_billing_periods FOR EACH ROW EXECUTE FUNCTION crm.r6_prepare_period();
DROP TRIGGER IF EXISTS r6_apply_period ON crm.r4_billing_periods;
CREATE TRIGGER r6_apply_period AFTER INSERT ON crm.r4_billing_periods FOR EACH ROW EXECUTE FUNCTION crm.r6_apply_period();

-- An explicit eligibility check for future reminder dispatch; no sender enabled.
CREATE OR REPLACE FUNCTION crm.r6_reminder_eligible(p_service uuid,p_period uuid,p_on date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM crm.r4_services s JOIN crm.r4_billing_periods bp ON bp.id=p_period AND bp.member_snapshot ? s.id::text
 LEFT JOIN crm.r4_service_state st ON st.r4_service_id=s.id LEFT JOIN crm.r4_service_reminders rm ON rm.r4_service_id=s.id
 WHERE s.id=p_service AND s.state='ACTIVE' AND NOT coalesce(st.held,false) AND NOT coalesce(rm.paused,false)
 AND (crm.r4b_service_period_balance(bp.id,s.id)->>'remaining')::numeric>0
 AND NOT EXISTS(SELECT 1 FROM crm.r4_service_promises pr WHERE pr.r4_service_id=s.id AND pr.r4_period_id=bp.id AND pr.status='ACTIVE' AND pr.promise_date>p_on))
$$;
REVOKE ALL ON FUNCTION crm.r6_reserved(uuid),crm.r6_allocation_guard(),crm.r6_receipt_guard(),crm.r6_refund_guard(),crm.r6_prepare_period(),crm.r6_apply_period(),crm.r6_reminder_eligible(uuid,uuid,date) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.da_crm_r6_advance(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r6_advance(text,text,jsonb) TO service_role;

-- One server-authorized projection for all four audiences. No internal notes,
-- bank proof, transaction references, or other customers' receipt amounts.
CREATE OR REPLACE FUNCTION public.da_crm_r6_wallet(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text; cid uuid; result jsonb; v_today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM crm.profiles WHERE id=u AND state='ACTIVE') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 mode:=CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN')) THEN 'ADMIN'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM') THEN 'RM'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('PRIMARY_DEV','MAJOR_DEV')) THEN 'DEV'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='CUSTOMER') AND NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role<>'CUSTOMER') THEN 'CUSTOMER' END;
 IF mode IS NULL OR p_action NOT IN ('list','version','detail') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='detail' THEN cid:=(p_data->>'customer_id')::uuid; IF cid IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF; END IF;
 WITH eligible_services AS (
 SELECT s.* FROM crm.r4_services s
 JOIN crm.customers c ON c.id=s.customer_id
 WHERE (cid IS NULL OR s.customer_id=cid)
 AND NOT EXISTS(SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id=c.id)
 AND EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (s.project_id IS NULL OR j.id=s.project_id))
 AND (mode='ADMIN' OR (mode='RM' AND EXISTS(SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id=c.id AND rm.rm_user_id=u))
 OR (mode='CUSTOMER' AND c.portal_user_id=u)
 OR (mode='DEV' AND EXISTS(SELECT 1 FROM crm.r4_service_assignments a JOIN crm.roles r ON r.user_id=u AND r.role=a.role
 WHERE a.r4_service_id=s.id AND a.assignee_id=u AND a.ended_at IS NULL
 AND ((s.category='PRIMARY' AND a.role='PRIMARY_DEV') OR (s.category='MAJOR' AND a.role='MAJOR_DEV'))
 AND NOT EXISTS(SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id=u AND dp.role=a.role AND dp.suspended))))
 ), sv AS (
 SELECT s.*,crm.r5_service_balance(s.id) AS bal,
 coalesce((SELECT jsonb_agg(jsonb_build_object('period_id',bp.id,'sequence_no',bp.sequence_no,'due_date',bp.effective_due_date)
 ||crm.r4b_service_period_balance(bp.id,s.id) ORDER BY bp.sequence_no)
 FROM crm.r4_billing_periods bp WHERE bp.member_snapshot ? s.id::text),'[]'::jsonb) AS periods,
 coalesce((SELECT jsonb_agg(jsonb_build_object('r4_period_id',pr.r4_period_id,'status',pr.status,'promise_date',pr.promise_date,'created_at',pr.created_at))
 FROM crm.r4_service_promises pr WHERE pr.r4_service_id=s.id AND pr.status='ACTIVE'),'[]'::jsonb) AS promises,
 coalesce((SELECT sum(a.amount) FROM crm.r6_advance_months a WHERE a.r4_service_id=s.id AND a.state='RESERVED'),0) AS advance,
 CASE WHEN p_action='detail' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('month',a.sequence_no,'amount',a.amount,'regular_fee',a.regular_fee,'state',a.state) ORDER BY a.sequence_no)
 FROM crm.r6_advance_months a WHERE a.r4_service_id=s.id),'[]'::jsonb) ELSE '[]'::jsonb END AS advance_history
 FROM eligible_services s
 ), sc AS (
 SELECT c.id,c.display_name,c.business_name,
 (SELECT j.id FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED'
 AND (mode<>'DEV' OR EXISTS(SELECT 1 FROM sv WHERE sv.project_id=j.id)) ORDER BY j.created_at DESC,j.id LIMIT 1) AS project_id,
 (SELECT j.project_code FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED'
 AND (mode<>'DEV' OR EXISTS(SELECT 1 FROM sv WHERE sv.project_id=j.id)) ORDER BY j.created_at DESC,j.id LIMIT 1) AS project_code,
 (SELECT jsonb_agg(bal||jsonb_build_object('id',s.id,'project_id',s.project_id,'instance_label',s.instance_label,'category',s.category,'billing_type',s.billing_type,'state',s.state,
 'periods',s.periods,'promises',s.promises,'advance_reserved',s.advance,'advance_history',s.advance_history) ORDER BY s.category,s.short_code) FROM sv s WHERE s.customer_id=c.id) AS services,
 CASE WHEN mode='DEV' THEN coalesce((SELECT sum((s.bal->>'gross_collected')::numeric) FROM sv s WHERE s.customer_id=c.id),0)
 ELSE coalesce((SELECT sum(cr.canonical_amount) FROM crm.r4_canonical_receipts cr WHERE cr.customer_id=c.id AND cr.verification_state='VERIFIED'),0) END AS received,
 CASE WHEN mode='DEV' THEN (SELECT max(cr.received_date) FROM crm.r4_payment_allocations pa JOIN crm.r4_canonical_receipts cr ON cr.id=pa.canonical_receipt_id JOIN sv s ON s.id=pa.r4_service_id WHERE s.customer_id=c.id AND cr.verification_state='VERIFIED' AND NOT pa.is_reversal)
 ELSE (SELECT max(cr.received_date) FROM crm.r4_canonical_receipts cr WHERE cr.customer_id=c.id AND cr.verification_state='VERIFIED') END AS received_date,
 CASE WHEN p_action='detail' AND mode<>'DEV' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('date',cr.received_date,'amount',cr.canonical_amount,'kind','RECEIVED') ORDER BY cr.received_date DESC,cr.id)
 FROM crm.r4_canonical_receipts cr WHERE cr.customer_id=c.id AND cr.verification_state='VERIFIED'),'[]'::jsonb)
 WHEN p_action='detail' AND mode='DEV' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('date',h.d,'amount',h.a,'kind','RECEIVED','service',h.label) ORDER BY h.d DESC)
 FROM (SELECT cr.received_date d,sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END) a,s.instance_label label
 FROM crm.r4_payment_allocations pa JOIN crm.r4_canonical_receipts cr ON cr.id=pa.canonical_receipt_id JOIN sv s ON s.id=pa.r4_service_id
 WHERE s.customer_id=c.id AND cr.verification_state='VERIFIED' GROUP BY cr.id,cr.received_date,s.id,s.instance_label HAVING sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END)>0) h),'[]'::jsonb)
 ELSE '[]'::jsonb END AS history,
 CASE WHEN p_action='detail' AND mode<>'DEV' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('date',rf.refund_date,'amount',rf.refund_amount,'kind','REFUND') ORDER BY rf.refund_date DESC) FROM crm.r4_payment_refunds rf WHERE rf.customer_id=c.id),'[]'::jsonb)
 WHEN p_action='detail' THEN coalesce((SELECT jsonb_agg(jsonb_build_object('date',rf.refund_date,'amount',ra.amount,'kind','REFUND','service',s.instance_label) ORDER BY rf.refund_date DESC)
 FROM crm.r4_refund_allocations ra JOIN crm.r4_payment_refunds rf ON rf.id=ra.refund_id JOIN sv s ON s.id=ra.r4_service_id WHERE s.customer_id=c.id),'[]'::jsonb) ELSE '[]'::jsonb END AS refunds
 FROM crm.customers c
 WHERE (cid IS NULL OR c.id=cid)
 AND NOT EXISTS(SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id=c.id)
 AND EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED')
 AND (mode='ADMIN' OR(mode='RM' AND EXISTS(SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id=c.id AND rm.rm_user_id=u))
 OR(mode='DEV' AND EXISTS(SELECT 1 FROM sv WHERE customer_id=c.id)) OR(mode='CUSTOMER' AND c.portal_user_id=u))
 )
 SELECT coalesce(jsonb_agg(to_jsonb(sc) ORDER BY sc.id),'[]'::jsonb) INTO result FROM sc;
 IF p_action='detail' AND jsonb_array_length(result)=0 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='version' THEN RETURN jsonb_build_object('version',md5(result::text||v_today::text)); END IF;
 RETURN jsonb_build_object('mode',mode,'rows',result,'version',md5(result::text||v_today::text));
END $$;
REVOKE ALL ON FUNCTION public.da_crm_r6_wallet(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r6_wallet(text,text,jsonb) TO service_role;
COMMIT;

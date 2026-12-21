-- Additive receipt correction/review; no existing payment rows rewritten by installation.
CREATE TABLE crm.payment_corrections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 project_id uuid NOT NULL REFERENCES crm.projects(id),
 receipt_id uuid NOT NULL REFERENCES crm.payment_transactions(id),
 operation text NOT NULL CHECK(operation IN ('EDIT','CANCEL')),
 state text NOT NULL CHECK(state IN ('PENDING','APPLIED','REJECTED')),
 before_receipt jsonb NOT NULL,
 before_month integer NOT NULL,
 target_period_id uuid NOT NULL REFERENCES crm.billing_periods(id),
 target_month integer NOT NULL,
 new_amount numeric(14,2) NOT NULL CHECK(new_amount>0),
 new_date date NOT NULL,
 new_reference text,
 reason text NOT NULL CHECK(length(trim(reason)) BETWEEN 1 AND 1000),
 requested_by uuid NOT NULL REFERENCES crm.profiles(id),
 requested_name text NOT NULL,
 requested_role text NOT NULL,
 requested_at timestamptz NOT NULL DEFAULT now(),
 reviewed_by uuid REFERENCES crm.profiles(id),
 reviewed_name text,
 reviewed_role text,
 reviewed_at timestamptz,
 review_reason text,
 after_receipt jsonb
);
CREATE UNIQUE INDEX payment_corrections_one_pending ON crm.payment_corrections(receipt_id) WHERE state='PENDING';
CREATE INDEX payment_corrections_project ON crm.payment_corrections(project_id,requested_at DESC);
ALTER TABLE crm.payment_corrections ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.payment_corrections FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_payment_correction(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; actor_role text; actor_name text; v text;
 receipt crm.payment_transactions%ROWTYPE; p0 crm.billing_periods%ROWTYPE; p1 crm.billing_periods%ROWTYPE;
 a crm.billing_agreements%ROWTYPE; st crm.payment_v2_state%ROWTYPE;
 c crm.payment_corrections%ROWTYPE; cid uuid; rid uuid; desired numeric; d date; ref text; why text; operation_name text;
 new_state text; total numeric; verified_remaining numeric; today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM crm.require_admin(u);
 SELECT CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='SUPER_ADMIN') THEN 'SUPER_ADMIN' ELSE 'ADMIN' END,full_name INTO actor_role,actor_name FROM crm.profiles WHERE id=u;
 pid:=(p_data->>'id')::uuid; v:=p_data->>'view';
 -- Original authorized detail gate; audit-mode reads remain available.
 PERFORM public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',v));
 IF p_action='history' THEN
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(x) ORDER BY requested_at DESC,id DESC) FROM crm.payment_corrections x WHERE project_id=pid),'[]'::jsonb);
 END IF;
 IF p_action NOT IN ('request','confirm','reject') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.projects WHERE id=pid AND deleted_at IS NULL AND version=(p_data->>'version')::bigint FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;

 IF p_action='request' THEN
  rid:=(p_data->>'receipt_id')::uuid; operation_name:=p_data->>'operation';
  why:=trim(COALESCE(p_data->>'reason',''));
  IF operation_name NOT IN ('EDIT','CANCEL') OR operation_name IS NULL OR length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
 ELSE
  cid:=(p_data->>'correction_id')::uuid;
  SELECT * INTO c FROM crm.payment_corrections WHERE id=cid AND project_id=pid AND state='PENDING' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'CORRECTION_NOT_PENDING' USING ERRCODE='40001'; END IF;
  rid:=c.receipt_id;
  IF p_action='reject' THEN
   why:=trim(COALESCE(p_data->>'reason',''));
   IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_corrections SET state='REJECTED',reviewed_by=u,reviewed_name=actor_name,reviewed_role=actor_role,reviewed_at=now(),review_reason=why WHERE id=cid;
   UPDATE crm.projects SET version=version+1 WHERE id=pid;
   RETURN public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view',v));
  END IF;
  IF p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_CORRECTION' USING ERRCODE='22023'; END IF;
  operation_name:=c.operation; why:=c.reason;
 END IF;
 SELECT t.* INTO receipt FROM crm.payment_transactions t JOIN crm.billing_periods bp ON bp.id=t.period_id JOIN crm.billing_agreements ba ON ba.id=bp.agreement_id WHERE t.id=rid AND ba.project_id=pid FOR UPDATE OF t;
 IF NOT FOUND OR receipt.verification_state NOT IN ('PENDING','VERIFIED') THEN RAISE EXCEPTION 'RECEIPT_NOT_EDITABLE' USING ERRCODE='22023'; END IF;
 SELECT * INTO p0 FROM crm.billing_periods WHERE id=receipt.period_id;
 SELECT * INTO a FROM crm.billing_agreements WHERE id=p0.agreement_id;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 IF p_action='request' THEN
  IF EXISTS(SELECT 1 FROM crm.payment_corrections WHERE receipt_id=rid AND state='PENDING') THEN RAISE EXCEPTION 'CORRECTION_ALREADY_PENDING' USING ERRCODE='40001'; END IF;
  IF operation_name='EDIT' THEN
   SELECT * INTO p1 FROM crm.billing_periods WHERE agreement_id=a.id AND sequence_no=(p_data->>'month')::int;
   IF NOT FOUND THEN RAISE EXCEPTION 'TARGET_MONTH_NOT_FOUND' USING ERRCODE='22023'; END IF;
   desired:=(p_data->>'amount')::numeric; d:=(p_data->>'date')::date;
   IF desired IS NULL OR desired<=0 OR desired>999999999999.99 OR desired<>round(desired,2) OR d IS NULL OR d>today OR COALESCE(p_data->>'mode','') NOT IN ('UPI','BANK','CASH','OTHER') OR length(COALESCE(p_data->>'reference',''))>200 THEN RAISE EXCEPTION 'INVALID_PAYMENT' USING ERRCODE='22023'; END IF;
   ref:=left(concat_ws(' · ',p_data->>'mode',NULLIF(p_data->>'reference','')),240);
  ELSE
   p1:=p0; desired:=receipt.amount; d:=receipt.received_date; ref:=receipt.reference;
  END IF;
 ELSE
  IF to_jsonb(receipt) IS DISTINCT FROM c.before_receipt THEN RAISE EXCEPTION 'RECEIPT_CHANGED_REJECT_CORRECTION' USING ERRCODE='40001'; END IF;
  SELECT * INTO p1 FROM crm.billing_periods WHERE id=c.target_period_id AND agreement_id=a.id AND sequence_no=c.target_month;
  IF NOT FOUND THEN RAISE EXCEPTION 'TARGET_MONTH_NOT_FOUND' USING ERRCODE='22023'; END IF;
  desired:=c.new_amount;d:=c.new_date;ref:=c.new_reference;
 END IF;
 IF st.project_id IS NOT NULL AND a.scope='PRIMARY' AND a.billing_kind='RECURRING' AND p1.sequence_no>st.current_month AND p1.id<>p0.id THEN RAISE EXCEPTION 'CANNOT_CHANGE_FUTURE_CYCLE' USING ERRCODE='22023'; END IF;
 IF operation_name='EDIT' THEN
  SELECT COALESCE(sum(t.amount),0) INTO total FROM crm.payment_transactions t WHERE t.period_id=p1.id AND t.id<>rid AND t.verification_state IN ('PENDING','VERIFIED');
  IF total+desired>p1.expected_amount THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_BALANCE' USING ERRCODE='22023'; END IF;
 END IF;
 -- Do not invalidate an already-authorized assignment, live cycle, or resume.
 IF receipt.verification_state='VERIFIED' AND st.project_id IS NOT NULL THEN
  SELECT COALESCE(sum(amount),0) INTO verified_remaining FROM crm.payment_transactions WHERE period_id=p0.id AND id<>rid AND verification_state='VERIFIED';
  IF operation_name='EDIT' AND p1.id=p0.id THEN verified_remaining:=verified_remaining+desired; END IF;
  IF verified_remaining<=0 AND (
     (p0.sequence_no=CASE WHEN a.scope='MAJOR' THEN 0 ELSE 1 END AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND ended_at IS NULL AND (role='RM' OR (a.scope='PRIMARY' AND role='PRIMARY_DEV') OR (a.scope='MAJOR' AND role='MAJOR_DEV'))))
     OR (a.scope='PRIMARY' AND a.billing_kind='RECURRING' AND ((st.original_live IS NOT NULL AND p0.sequence_no=st.current_month) OR (st.resume_authorized AND p0.sequence_no=st.current_month+1)))
    ) THEN RAISE EXCEPTION 'CORRECTION_WOULD_INVALIDATE_ACTIVE_PAYMENT' USING ERRCODE='22023'; END IF;
 END IF;
 IF p_action='request' THEN
  INSERT INTO crm.payment_corrections(project_id,receipt_id,operation,state,before_receipt,before_month,target_period_id,target_month,new_amount,new_date,new_reference,reason,requested_by,requested_name,requested_role)
  VALUES(pid,rid,operation_name,'PENDING',to_jsonb(receipt),p0.sequence_no,p1.id,p1.sequence_no,desired,d,ref,why,u,actor_name,actor_role) RETURNING id INTO cid;
 END IF;
 -- Pending entries can be fixed immediately; previously verified entries require a second explicit review.
 IF p_action='confirm' OR receipt.verification_state='PENDING' THEN
  new_state:=CASE WHEN operation_name='CANCEL' THEN 'VOID' ELSE receipt.verification_state END;
  IF operation_name='CANCEL' THEN
   UPDATE crm.payment_transactions SET verification_state='VOID' WHERE id=rid RETURNING * INTO receipt;
  ELSE
   UPDATE crm.payment_transactions SET period_id=p1.id,amount=desired,received_date=d,reference=ref,verification_state=new_state,
   verified_by=CASE WHEN new_state='VERIFIED' THEN u ELSE NULL END,verified_at=CASE WHEN new_state='VERIFIED' THEN now() ELSE NULL END
   WHERE id=rid RETURNING * INTO receipt;
  END IF;
  UPDATE crm.payment_corrections SET state='APPLIED',reviewed_by=u,reviewed_name=actor_name,reviewed_role=actor_role,reviewed_at=now(),after_receipt=to_jsonb(receipt) WHERE id=cid;
 END IF;
 UPDATE crm.projects SET version=version+1 WHERE id=pid;
 INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'PAYMENT_CORRECTION',pid,jsonb_build_object('correction_id',cid,'operation',operation_name,'phase',p_action));
 RETURN public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view',v));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_payment_correction(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_payment_correction(text,text,jsonb) TO service_role;

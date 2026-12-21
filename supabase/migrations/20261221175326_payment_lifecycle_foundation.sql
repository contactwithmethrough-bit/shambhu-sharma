-- New explicitly enrolled projects only. No triggers, provider calls or historical backfill.
CREATE TABLE crm.payment_lifecycle (
 project_id uuid PRIMARY KEY REFERENCES crm.projects(id) ON DELETE RESTRICT,
 live_date date,
 created_at timestamptz NOT NULL DEFAULT now(),
 created_by uuid NOT NULL REFERENCES crm.profiles(id)
);
ALTER TABLE crm.payment_lifecycle ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.payment_lifecycle FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_lifecycle_core(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; res jsonb; lc crm.payment_lifecycle%ROWTYPE;
 a uuid; b crm.billing_periods%ROWTYPE; item record; d date; next_seq int;
 was_live boolean; enrolled boolean; initial boolean; changed boolean;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action='create' THEN
  IF p_data->'lifecycle' IS DISTINCT FROM 'true'::jsonb THEN RETURN public.da_crm_core(p_hash,p_action,p_data); END IF;
  PERFORM crm.require_admin(u);
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  res:=public.da_crm_core(p_hash,p_action,p_data-'lifecycle');
  pid:=(res->>'id')::uuid;
  INSERT INTO crm.payment_lifecycle(project_id,created_by) VALUES(pid,u);
  INSERT INTO crm.audit_events(actor_id,action,target_id) VALUES(u,'PAYMENT_LIFECYCLE_ENROLLED',pid);
  RETURN res||jsonb_build_object('payment_lifecycle',jsonb_build_object('enabled',true,'live_date',null));
 END IF;
 IF p_action NOT IN ('detail','sync','service','progress','receipt','verify','period','void','correct_scope','edit','assign') THEN
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 pid:=(p_data->>'id')::uuid;
 SELECT EXISTS(SELECT 1 FROM crm.payment_lifecycle WHERE project_id=pid) INTO enrolled;
 IF NOT enrolled THEN RETURN public.da_crm_core(p_hash,p_action,p_data); END IF;
 IF p_action='detail' THEN
  res:=public.da_crm_core(p_hash,p_action,p_data);
  SELECT * INTO lc FROM crm.payment_lifecycle WHERE project_id=pid;
  RETURN res||jsonb_build_object('payment_lifecycle',jsonb_build_object('enabled',true,'live_date',lc.live_date));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) OR NOT crm.b1_access(u,pid,p_data->>'view') THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 SELECT state='DRAFT' INTO initial FROM crm.projects WHERE id=pid AND deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO lc FROM crm.payment_lifecycle WHERE project_id=pid FOR UPDATE;
 SELECT COALESCE(meta_status='META ADS IS LIVE',false) OR COALESCE(google_status='GOOGLE ADS IS LIVE',false) INTO was_live FROM crm.primary_progress WHERE project_id=pid;
 -- Campaign anchor is owned by the first live transition, not manually reset.
 IF p_action='progress' AND p_data->>'field'='campaign_start_date' AND EXISTS(
  SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND c.category='PRIMARY' AND s.billing_type='MONTHLY'
 ) THEN RAISE EXCEPTION 'LIFECYCLE_DATE_MANAGED' USING ERRCODE='22023'; END IF;
 res:=public.da_crm_core(p_hash,p_action,p_data);
 IF p_action='sync' AND initial THEN
  -- Aggregate agreed fees by existing CRM billing scopes. Other billing types remain manual.
  FOR item IN SELECT c.category AS scope,CASE s.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END AS kind,sum(s.agreed_amount) AS fee,
    count(*) FILTER(WHERE s.agreed_amount IS NULL OR s.agreed_amount<=0) AS invalid
   FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id
   WHERE s.project_id=pid AND s.state='ACTIVE' AND s.billing_type IN ('MONTHLY','ONE_TIME') AND c.category IN ('PRIMARY','MAJOR')
   GROUP BY 1,2
  LOOP
   IF item.invalid>0 THEN RAISE EXCEPTION 'AGREED_AMOUNT_REQUIRED' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.billing_agreements(project_id,scope,billing_kind) VALUES(pid,item.scope,item.kind) ON CONFLICT DO NOTHING;
   SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope=item.scope AND billing_kind=item.kind;
   INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount) VALUES(a,CASE item.kind WHEN 'RECURRING' THEN 1 ELSE 0 END,item.fee) ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'LIFECYCLE_FIRST_PERIOD',pid,jsonb_build_object('scope',item.scope,'kind',item.kind,'expected',item.fee)); END IF;
  END LOOP;
 END IF;
 IF p_action='progress' AND lc.live_date IS NULL AND NOT COALESCE(was_live,false)
  AND ((p_data->>'field'='meta_status' AND p_data->>'value'='META ADS IS LIVE') OR (p_data->>'field'='google_status' AND p_data->>'value'='GOOGLE ADS IS LIVE')) THEN
  SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope='PRIMARY' AND billing_kind='RECURRING';
  IF a IS NOT NULL THEN
   IF NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND ended_at IS NULL) OR NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND ended_at IS NULL) THEN RAISE EXCEPTION 'ASSIGN_TEAM_FIRST' USING ERRCODE='22023'; END IF;
   SELECT * INTO b FROM crm.billing_periods WHERE agreement_id=a AND sequence_no=1;
   IF b.id IS NULL OR b.expected_amount<=0 OR COALESCE((SELECT sum(amount) FROM crm.payment_transactions WHERE period_id=b.id AND verification_state='VERIFIED'),0)<b.expected_amount THEN RAISE EXCEPTION 'VERIFY_FIRST_PAYMENT' USING ERRCODE='22023'; END IF;
   d:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
   -- Use original audited progress mutation for the campaign date.
   res:=public.da_crm_core(p_hash,'progress',jsonb_build_object('id',pid,'view',p_data->>'view','version',res->'version','field','campaign_start_date','value',d));
   UPDATE crm.payment_lifecycle SET live_date=d WHERE project_id=pid;
   lc.live_date:=d;
   INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount,effective_due_date) VALUES(a,2,b.expected_amount,(d+interval '1 month')::date) ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'LIFECYCLE_RENEWAL_CREATED',pid,jsonb_build_object('month',2,'due',(d+interval '1 month')::date)); END IF;
  END IF;
 END IF;
 IF p_action='verify' AND lc.live_date IS NOT NULL THEN
  SELECT bp.* INTO b FROM crm.payment_transactions t JOIN crm.billing_periods bp ON bp.id=t.period_id JOIN crm.billing_agreements ba ON ba.id=bp.agreement_id
   WHERE t.id=(p_data->>'receipt_id')::uuid AND ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING';
  IF FOUND AND b.sequence_no>=2 AND b.expected_amount>0
    AND b.sequence_no=(SELECT max(sequence_no) FROM crm.billing_periods WHERE agreement_id=b.agreement_id)
    AND COALESCE((SELECT sum(amount) FROM crm.payment_transactions WHERE period_id=b.id AND verification_state='VERIFIED'),0)>=b.expected_amount THEN
   next_seq:=b.sequence_no+1; d:=(lc.live_date+make_interval(months=>next_seq-1))::date;
   INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount,effective_due_date) VALUES(b.agreement_id,next_seq,b.expected_amount,d) ON CONFLICT DO NOTHING;
   IF FOUND THEN INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'LIFECYCLE_RENEWAL_CREATED',pid,jsonb_build_object('month',next_seq,'due',d)); END IF;
  END IF;
 END IF;
 -- Refresh authorized projection after automatic inserts. No receipt data is returned to developers.
 res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',p_data->>'view'));
 RETURN res||jsonb_build_object('payment_lifecycle',jsonb_build_object('enabled',true,'live_date',lc.live_date));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_lifecycle_core(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_lifecycle_core(text,text,jsonb) TO service_role;

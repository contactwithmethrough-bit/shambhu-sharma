-- Additive foundation, deliberately not wired to existing API in this dry run.
-- Historical records and installed v1 function remain untouched.
CREATE TABLE crm.payment_v2_state (
 project_id uuid PRIMARY KEY REFERENCES crm.projects(id) ON DELETE RESTRICT,
 current_month int NOT NULL DEFAULT 1 CHECK(current_month>0),
 original_live date, cycle_anchor date, anchor_month int,
 next_due date, promise_date date, held boolean NOT NULL DEFAULT false, resume_authorized boolean NOT NULL DEFAULT false,
 created_by uuid NOT NULL REFERENCES crm.profiles(id)
);
CREATE TABLE crm.payment_v2_actions (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 project_id uuid NOT NULL REFERENCES crm.payment_v2_state(project_id),
 actor_id uuid NOT NULL REFERENCES crm.profiles(id),
 actor_name text NOT NULL, actor_role text NOT NULL,
 action text NOT NULL, before_state jsonb NOT NULL, after_state jsonb NOT NULL,
 reason text NOT NULL, occurred_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm.payment_v2_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.payment_v2_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.payment_v2_state,crm.payment_v2_actions FROM PUBLIC,anon,authenticated,service_role;

-- The assignment guard covers the original Save Only and email bridge,
-- since both use the same assignment table. Applies ONLY to new V2 projects.
CREATE FUNCTION crm.payment_v2_assignment_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id) AND NOT EXISTS(
 SELECT 1 FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id
 JOIN crm.payment_transactions t ON t.period_id=b.id
 WHERE a.project_id=NEW.project_id AND t.verification_state='VERIFIED' AND t.amount>0
 AND ((NEW.role='PRIMARY_DEV' AND a.scope='PRIMARY' AND b.sequence_no=1) OR
 (NEW.role='MAJOR_DEV' AND a.scope='MAJOR' AND b.sequence_no=0) OR NEW.role='RM')
 ) THEN RAISE EXCEPTION 'VERIFY_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION crm.payment_v2_assignment_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER payment_v2_assignment_guard BEFORE INSERT ON crm.project_assignments FOR EACH ROW EXECUTE FUNCTION crm.payment_v2_assignment_guard();

CREATE FUNCTION public.da_crm_lifecycle_v2(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; st crm.payment_v2_state%ROWTYPE; old jsonb;
 res jsonb; view_name text:=p_data->>'view'; admin_role text; rm_ok boolean;
 a uuid; b crm.billing_periods%ROWTYPE; it record; seq int;
 amount numeric; pending numeric; fee numeric; d date; today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
 why text; action_name text; fld text; val text; is_live boolean;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='SUPER_ADMIN') THEN 'SUPER_ADMIN'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='ADMIN') THEN 'ADMIN' END INTO admin_role;
 IF p_action='create' THEN
  IF p_data->'lifecycle' IS DISTINCT FROM 'true'::jsonb THEN RETURN public.da_crm_core(p_hash,p_action,p_data); END IF;
  PERFORM crm.require_admin(u);
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  res:=public.da_crm_core(p_hash,'create',p_data-'lifecycle');
  INSERT INTO crm.payment_v2_state(project_id,created_by) VALUES((res->>'id')::uuid,u);
  RETURN res||jsonb_build_object('payment_v2',jsonb_build_object('enabled',true,'current_month',1));
 END IF;
 IF p_action NOT IN ('detail','sync','service','assign','progress','receipt','verify','void','period','correct_scope','edit','payment_add','promise','extend','hold','resume','payment_log') THEN
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 pid:=(p_data->>'id')::uuid;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 IF NOT FOUND THEN
  IF p_action IN ('payment_add','promise','extend','hold','resume','payment_log') THEN RAISE EXCEPTION 'PROJECT_NOT_ENROLLED' USING ERRCODE='22023'; END IF;
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 IF p_action IN ('detail','payment_log') THEN
  res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
  IF p_action='payment_log' THEN
   IF admin_role IS NULL AND NOT (view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   RETURN COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY id DESC) FROM crm.payment_v2_actions l WHERE project_id=pid),'[]'::jsonb);
  END IF;
  RETURN res||jsonb_build_object('payment_v2',jsonb_build_object('enabled',true,'current_month',st.current_month,'original_live',st.original_live,'next_due',st.next_due,'promise_date',st.promise_date,'held',st.held,'resume_authorized',st.resume_authorized));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode)
 OR NOT crm.b1_access(u,pid,view_name) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.projects WHERE id=pid AND deleted_at IS NULL AND version=(p_data->>'version')::bigint FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid FOR UPDATE; old:=to_jsonb(st);
 IF p_action IN ('promise','extend','hold','resume') THEN
  rm_ok:=view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL)
  AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM');
  IF admin_role IS NULL AND NOT (p_action='promise' AND rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  why:=trim(COALESCE(p_data->>'reason',''));
  IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  IF st.original_live IS NULL OR st.next_due IS NULL THEN RAISE EXCEPTION 'CAMPAIGN_NOT_LIVE' USING ERRCODE='22023'; END IF;
  IF p_action='promise' THEN
   d:=(p_data->>'date')::date;
   IF st.held OR d IS NULL OR d<today OR d<st.next_due THEN RAISE EXCEPTION 'INVALID_PROMISE_DATE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET promise_date=d WHERE project_id=pid;
  ELSIF p_action='extend' THEN
   seq:=(p_data->>'days')::int;
   IF st.held OR seq IS NULL OR seq NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'INVALID_EXTENSION' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET next_due=next_due+seq,cycle_anchor=next_due+seq,anchor_month=current_month+1 WHERE project_id=pid;
  ELSIF p_action='hold' THEN
   IF st.held OR p_data->'confirmed_pause' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_REAL_CAMPAIGN_PAUSE' USING ERRCODE='22023'; END IF;
   res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
   FOR it IN SELECT * FROM (VALUES ('meta_status','META ADS IS LIVE','META ADS TEMPORARILY CLOSED'),('google_status','GOOGLE ADS IS LIVE','GOOGLE ADS TEMPORARILY CLOSED')) AS x(field,live_label,pause_label)
   WHERE EXISTS(SELECT 1 FROM crm.primary_progress pp WHERE pp.project_id=pid AND to_jsonb(pp)->>x.field=x.live_label) LOOP
    res:=public.da_crm_core(p_hash,'progress',jsonb_build_object('id',pid,'view',view_name,'version',res->'version','field',it.field,'value',it.pause_label));
   END LOOP;
   UPDATE crm.payment_v2_state SET held=true,promise_date=NULL,resume_authorized=false WHERE project_id=pid;
  ELSE
   -- Admin authorizes restart; developer records actual Live afterwards.
   IF NOT st.held OR st.resume_authorized THEN RAISE EXCEPTION 'RESUME_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   IF NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING' AND bp.sequence_no=st.current_month+1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'VERIFY_RENEWAL_FIRST' USING ERRCODE='42501'; END IF;
   UPDATE crm.payment_v2_state SET resume_authorized=true WHERE project_id=pid;
  END IF;
  UPDATE crm.projects SET version=version+1 WHERE id=pid;
  INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,COALESCE(admin_role,'RM'),upper(p_action),old,to_jsonb(s),why FROM crm.profiles p CROSS JOIN crm.payment_v2_state s WHERE p.id=u AND s.project_id=pid;
 ELSIF p_action='payment_add' THEN
  PERFORM crm.require_admin(u);
  seq:=(p_data->>'month')::int; amount:=(p_data->>'amount')::numeric; d:=(p_data->>'date')::date;
  IF seq IS NULL OR amount IS NULL OR amount<=0 OR amount<>round(amount,2) OR d IS NULL OR d>today THEN RAISE EXCEPTION 'INVALID_PAYMENT' USING ERRCODE='22023'; END IF;
  SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope=p_data->>'scope' AND billing_kind=CASE WHEN p_data->>'scope'='MAJOR' THEN 'ONE_TIME' ELSE 'RECURRING' END;
  IF p_data->>'scope' NOT IN ('PRIMARY','MAJOR') OR a IS NULL OR (p_data->>'scope'='MAJOR' AND seq<>0) OR (p_data->>'scope'='PRIMARY' AND (seq<1 OR seq>st.current_month+1 OR (seq>1 AND st.original_live IS NULL))) THEN RAISE EXCEPTION 'INVALID_MONTH_OR_SCOPE' USING ERRCODE='22023'; END IF;
  SELECT expected_amount INTO fee FROM crm.billing_periods WHERE agreement_id=a ORDER BY sequence_no DESC LIMIT 1;
  INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount,effective_due_date)
   VALUES(a,seq,fee,CASE WHEN seq>1 THEN st.next_due ELSE NULL END) ON CONFLICT DO NOTHING;
  SELECT * INTO b FROM crm.billing_periods WHERE agreement_id=a AND sequence_no=seq FOR UPDATE;
  SELECT COALESCE(sum(t.amount),0) INTO pending FROM crm.payment_transactions t WHERE period_id=b.id AND verification_state IN ('PENDING','VERIFIED');
  IF pending+amount>b.expected_amount THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_BALANCE' USING ERRCODE='22023'; END IF;
  res:=public.da_crm_core(p_hash,'receipt',jsonb_build_object('id',pid,'view',view_name,'version',p_data->'version','period_id',b.id,'amount',amount,'date',d,'reference',left(concat_ws(' · ',NULLIF(p_data->>'mode',''),NULLIF(p_data->>'reference','')),240)));
 ELSIF p_action='period' OR p_action='correct_scope' OR p_action='receipt' THEN
  -- V2 uses explicit payment_add and original verify/void; direct manual
  -- period edits and old receipt endpoint cannot bypass balance protection.
  RAISE EXCEPTION 'USE_PAYMENT_V2_ACTION' USING ERRCODE='22023';
 ELSE
  fld:=p_data->>'field'; val:=p_data->>'value';
  IF p_action='progress' AND fld='campaign_start_date' THEN RAISE EXCEPTION 'LIFECYCLE_DATE_MANAGED' USING ERRCODE='22023'; END IF;
  is_live:=p_action='progress' AND ((fld='meta_status' AND val='META ADS IS LIVE') OR (fld='google_status' AND val='GOOGLE ADS IS LIVE'));
  IF is_live AND st.held THEN
   IF NOT st.resume_authorized OR view_name IS DISTINCT FROM 'primary' OR NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND assignee_id=u AND ended_at IS NULL) OR NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING' AND bp.sequence_no=st.current_month+1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'RESUME_AUTHORIZATION_REQUIRED' USING ERRCODE='42501'; END IF;
  END IF;
  res:=public.da_crm_core(p_hash,p_action,p_data);
  IF p_action='sync' THEN
   FOR it IN SELECT c.category scope,CASE s.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END kind,sum(s.agreed_amount) fee,count(*) FILTER(WHERE s.agreed_amount IS NULL OR s.agreed_amount<=0) invalid
   FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND ((c.category='PRIMARY' AND s.billing_type='MONTHLY') OR (c.category='MAJOR' AND s.billing_type='ONE_TIME')) GROUP BY 1,2 LOOP
    IF it.invalid>0 THEN RAISE EXCEPTION 'AGREED_AMOUNT_REQUIRED' USING ERRCODE='22023'; END IF;
    INSERT INTO crm.billing_agreements(project_id,scope,billing_kind) VALUES(pid,it.scope,it.kind) ON CONFLICT DO NOTHING;
    SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope=it.scope AND billing_kind=it.kind;
    INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount) VALUES(a,CASE it.kind WHEN 'RECURRING' THEN 1 ELSE 0 END,it.fee) ON CONFLICT DO NOTHING;
   END LOOP;
  ELSIF p_action='progress' AND st.original_live IS NULL AND ((fld='meta_status' AND val='META ADS IS LIVE') OR (fld='google_status' AND val='GOOGLE ADS IS LIVE')) THEN
   IF NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND bp.sequence_no=1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'VERIFY_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
   IF NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND ended_at IS NULL) THEN RAISE EXCEPTION 'ASSIGN_TEAM_FIRST' USING ERRCODE='42501'; END IF;
   res:=public.da_crm_core(p_hash,'progress',jsonb_build_object('id',pid,'view',view_name,'version',res->'version','field','campaign_start_date','value',today));
   UPDATE crm.payment_v2_state SET original_live=today,cycle_anchor=today,anchor_month=1,next_due=(today+interval '1 month')::date WHERE project_id=pid;
  ELSIF is_live AND st.held THEN
   UPDATE crm.payment_v2_state SET held=false,resume_authorized=false,promise_date=NULL,current_month=current_month+1,cycle_anchor=today,anchor_month=current_month+1,next_due=(today+interval '1 month')::date WHERE project_id=pid;
   INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,'PRIMARY_DEV','RESUME_LIVE',old,to_jsonb(s),'Developer recorded actual Live' FROM crm.profiles p CROSS JOIN crm.payment_v2_state s WHERE p.id=u AND s.project_id=pid;
  ELSIF p_action='verify' AND NOT st.held THEN
   SELECT bp.* INTO b FROM crm.payment_transactions t JOIN crm.billing_periods bp ON bp.id=t.period_id JOIN crm.billing_agreements ba ON ba.id=bp.agreement_id WHERE t.id=(p_data->>'receipt_id')::uuid AND ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING';
   IF FOUND AND b.sequence_no=st.current_month+1 AND st.cycle_anchor IS NOT NULL THEN
    UPDATE crm.payment_v2_state SET current_month=b.sequence_no,next_due=(st.cycle_anchor+make_interval(months=>b.sequence_no+1-st.anchor_month))::date,promise_date=NULL WHERE project_id=pid;
   END IF;
  END IF;
 END IF;
 RETURN public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_lifecycle_v2(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_lifecycle_v2(text,text,jsonb) TO service_role;

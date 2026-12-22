DO $check$ BEGIN
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='public.da_crm_lifecycle_v2(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '497f10f736ac2184e7c5609f5e9b6d7f' THEN RAISE EXCEPTION 'LIFECYCLE_BASELINE_MISMATCH'; END IF;
END $check$;
ALTER TABLE crm.payment_v2_state ADD COLUMN first_promise_date date, ADD COLUMN first_live_approved_by uuid REFERENCES crm.profiles(id), ADD COLUMN first_live_approved_at timestamptz, ADD COLUMN first_live_used_at timestamptz;
CREATE FUNCTION crm.r3c_first_balance(pid uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 WITH periods AS (SELECT b.id,b.expected_amount FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id WHERE a.project_id=pid AND a.scope='PRIMARY' AND a.billing_kind='RECURRING' AND b.sequence_no=1),
 expected AS (SELECT greatest(coalesce(sum(expected_amount),0),(SELECT coalesce(sum(s.agreed_amount),0) FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND c.category='PRIMARY' AND s.billing_type='MONTHLY')) fee FROM periods),
 paid AS (SELECT coalesce(sum(t.amount),0) received FROM periods p JOIN crm.payment_transactions t ON t.period_id=p.id WHERE t.verification_state='VERIFIED')
 SELECT jsonb_build_object('fee',fee,'received',received,'remaining',greatest(fee-received,0)) FROM expected CROSS JOIN paid;
$fn$;
CREATE FUNCTION crm.r3c_require_first_live(pid uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE b jsonb; st crm.payment_v2_state%ROWTYPE;
BEGIN
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 b:=crm.r3c_first_balance(pid);
 IF (b->>'fee')::numeric<=0 OR (b->>'received')::numeric<=0 OR ((b->>'remaining')::numeric>0 AND (st.first_live_approved_by IS NULL OR st.first_live_used_at IS NOT NULL OR NOT EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=st.first_live_approved_by AND r.role IN ('ADMIN','SUPER_ADMIN')))) THEN RAISE EXCEPTION 'FULL_FIRST_PAYMENT_REQUIRED' USING ERRCODE='42501'; END IF;
END $fn$;
CREATE FUNCTION crm.r3c_first_live_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id AND original_live IS NULL) AND ((NEW.meta_status='META ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.meta_status IS DISTINCT FROM NEW.meta_status)) OR (NEW.google_status='GOOGLE ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.google_status IS DISTINCT FROM NEW.google_status))) THEN
  IF current_setting('adbird.r3c_first_live',true) IS DISTINCT FROM NEW.project_id::text THEN RAISE EXCEPTION 'USE_LIFECYCLE_FIRST_LIVE' USING ERRCODE='42501'; END IF;
  PERFORM crm.r3c_require_first_live(NEW.project_id);
 END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER r3c_first_live_guard BEFORE INSERT OR UPDATE ON crm.primary_progress FOR EACH ROW EXECUTE FUNCTION crm.r3c_first_live_guard();
REVOKE ALL ON FUNCTION crm.r3c_first_balance(uuid),crm.r3c_require_first_live(uuid),crm.r3c_first_live_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.da_crm_lifecycle_v2(p_hash text, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 IF p_action NOT IN ('detail','sync','service','assign','progress','receipt','verify','void','period','correct_scope','edit','payment_add','promise','extend','hold','resume','payment_log','first_promise','first_live_approve','first_live_revoke') THEN
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 pid:=(p_data->>'id')::uuid;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 IF NOT FOUND THEN
  IF p_action IN ('payment_add','promise','extend','hold','resume','payment_log','first_promise','first_live_approve','first_live_revoke') THEN RAISE EXCEPTION 'PROJECT_NOT_ENROLLED' USING ERRCODE='22023'; END IF;
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 IF p_action IN ('detail','payment_log') THEN
  res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
  IF p_action='payment_log' THEN
   IF admin_role IS NULL AND NOT (view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   RETURN COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY id DESC) FROM crm.payment_v2_actions l WHERE project_id=pid),'[]'::jsonb);
  END IF;
  RETURN res||jsonb_build_object('payment_v2',jsonb_build_object('enabled',true,'current_month',st.current_month,'original_live',st.original_live,'next_due',st.next_due,'promise_date',st.promise_date,'held',st.held,'resume_authorized',st.resume_authorized,'first_promise_date',CASE WHEN (crm.r3c_first_balance(pid)->>'remaining')::numeric>0 THEN st.first_promise_date END,'first_live_approved',st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL,'first_live_allowed',st.original_live IS NOT NULL OR ((crm.r3c_first_balance(pid)->>'fee')::numeric>0 AND (crm.r3c_first_balance(pid)->>'received')::numeric>0 AND ((crm.r3c_first_balance(pid)->>'remaining')::numeric=0 OR (st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL AND EXISTS(SELECT 1 FROM crm.roles rr WHERE rr.user_id=st.first_live_approved_by AND rr.role IN ('ADMIN','SUPER_ADMIN')))))));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode)
 OR NOT crm.b1_access(u,pid,view_name) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.projects WHERE id=pid AND deleted_at IS NULL AND version=(p_data->>'version')::bigint FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid FOR UPDATE; old:=to_jsonb(st);
 IF p_action IN ('first_promise','first_live_approve','first_live_revoke') THEN
  rm_ok:=view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL) AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM');
  IF admin_role IS NULL AND NOT (p_action='first_promise' AND rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  why:=trim(coalesce(p_data->>'reason',''));
  IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  SELECT (x->>'fee')::numeric,(x->>'received')::numeric INTO fee,amount FROM (SELECT crm.r3c_first_balance(pid) x) q;
  IF p_action='first_promise' THEN
   d:=(p_data->>'date')::date;
   IF fee<=0 OR amount>=fee OR d IS NULL OR d<today THEN RAISE EXCEPTION 'INVALID_FIRST_PROMISE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_promise_date=d WHERE project_id=pid;
  ELSIF p_action='first_live_approve' THEN
   IF st.original_live IS NOT NULL OR st.held OR amount<=0 OR amount>=fee OR st.first_live_approved_by IS NOT NULL THEN RAISE EXCEPTION 'FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_live_approved_by=u,first_live_approved_at=clock_timestamp() WHERE project_id=pid;
  ELSE
   IF st.original_live IS NOT NULL OR st.first_live_approved_by IS NULL THEN RAISE EXCEPTION 'FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_live_approved_by=NULL,first_live_approved_at=NULL WHERE project_id=pid;
  END IF;
  UPDATE crm.projects SET version=version+1 WHERE id=pid;
  INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,coalesce(admin_role,'RM'),upper(p_action),old,to_jsonb(t),why FROM crm.profiles p CROSS JOIN crm.payment_v2_state t WHERE p.id=u AND t.project_id=pid;
 ELSIF p_action IN ('promise','extend','hold','resume') THEN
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
  IF p_action='progress' AND split_part(fld,'_',1) IN ('meta','google','website','crm','seo','app','whatsapp') AND NOT EXISTS(SELECT 1 FROM crm.project_services ps JOIN crm.service_catalog c ON c.id=ps.service_id WHERE ps.project_id=pid AND ps.state='ACTIVE' AND c.service_key=CASE split_part(fld,'_',1) WHEN 'meta' THEN 'meta_ads' WHEN 'google' THEN 'google_ads' WHEN 'whatsapp' THEN 'whatsapp_api' ELSE split_part(fld,'_',1) END) THEN RAISE EXCEPTION 'SERVICE_NOT_ACTIVE' USING ERRCODE='42501'; END IF;
  IF p_action='progress' AND fld='campaign_start_date' THEN RAISE EXCEPTION 'LIFECYCLE_DATE_MANAGED' USING ERRCODE='22023'; END IF;
  is_live:=p_action='progress' AND ((fld='meta_status' AND val='META ADS IS LIVE') OR (fld='google_status' AND val='GOOGLE ADS IS LIVE'));
  IF is_live AND st.original_live IS NULL THEN
   IF view_name IS DISTINCT FROM 'primary' OR NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND assignee_id=u AND ended_at IS NULL) OR NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='PRIMARY_DEV') THEN RAISE EXCEPTION 'ASSIGNED_DEVELOPER_REQUIRED' USING ERRCODE='42501'; END IF;
   PERFORM crm.r3c_require_first_live(pid);
   PERFORM set_config('adbird.r3c_first_live',pid::text,true);
  END IF;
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
   UPDATE crm.payment_v2_state SET original_live=today,cycle_anchor=today,anchor_month=1,next_due=(today+interval '1 month')::date,first_live_used_at=CASE WHEN first_live_approved_by IS NOT NULL THEN clock_timestamp() END WHERE project_id=pid;
   PERFORM set_config('adbird.r3c_first_live','',true);
   INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,'PRIMARY_DEV','FIRST_LIVE',old,to_jsonb(t),'Actual campaign Live' FROM crm.profiles p CROSS JOIN crm.payment_v2_state t WHERE p.id=u AND t.project_id=pid;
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
END $function$;

-- One existing portal identity per customer, independently of leads mode.
CREATE UNIQUE INDEX r3c_customer_portal_unique ON crm.customers(portal_user_id) WHERE portal_user_id IS NOT NULL;
CREATE TABLE crm.customer_lead_preferences (
 customer_id uuid PRIMARY KEY REFERENCES crm.customers(id) ON DELETE RESTRICT,
 mode text NOT NULL CHECK(mode IN ('ADBIRD_CRM','GOOGLE_SHEET','EXTERNAL_CRM')),
 external_url text CHECK(external_url IS NULL OR (length(external_url)<=2000 AND external_url ~ '^https://')),
 version bigint NOT NULL CHECK(version>0),
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm.customer_lead_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.customer_lead_preferences FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.da_crm_customer_workspace(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=crm.actor(p_hash); kid uuid; k crm.customers%ROWTYPE; pref crm.customer_lead_preferences%ROWTYPE;
 adm boolean; rm_ok boolean; target uuid; md text; link text; why text; before_data jsonb; needle text; offst int; account_email text; account_login text; result jsonb;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 adm:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN'));
 IF p_action='list' THEN
  PERFORM crm.require_admin(u);
  needle:=coalesce(p_data->>'search',''); offst:=coalesce((p_data->>'offset')::int,0);
  IF length(needle)>200 OR offst NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.display_name,x.id) FROM (
    SELECT c.id,c.display_name,c.business_name,c.email,c.mobile,c.version,c.portal_user_id,p.login_id,p.state AS account_state,
     coalesce(q.mode,'NOT_SET') AS leads_mode
    FROM crm.customers c LEFT JOIN crm.profiles p ON p.id=c.portal_user_id LEFT JOIN crm.customer_lead_preferences q ON q.customer_id=c.id
    WHERE EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED')
     AND (needle='' OR strpos(lower(concat_ws(' ',c.display_name,c.business_name,c.mobile,c.email,c.id)),lower(needle))>0)
    ORDER BY c.display_name,c.id LIMIT 50 OFFSET offst
   ) x),'[]'::jsonb);
 END IF;
 IF p_action='my' THEN
  IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='CUSTOMER') OR EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role<>'CUSTOMER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT id INTO kid FROM crm.customers WHERE portal_user_id=u;
 ELSE
  IF p_action='read_project' THEN
   SELECT j.customer_id INTO kid FROM crm.projects j WHERE j.id=(p_data->>'project_id')::uuid AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (adm OR crm.b1_access(u,j.id,'rm'));
  ELSE
   kid:=(p_data->>'customer_id')::uuid;
  END IF;
 END IF;
 IF kid IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- Keep project -> customer lock ordering consistent with existing portal_link.
 IF p_action IN ('set_mode','link','provision') THEN
  PERFORM 1 FROM crm.projects WHERE customer_id=kid ORDER BY id FOR UPDATE;
  SELECT * INTO k FROM crm.customers WHERE id=kid FOR UPDATE;
 ELSE
  SELECT * INTO k FROM crm.customers WHERE id=kid;
 END IF;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM crm.projects WHERE customer_id=kid AND deleted_at IS NULL AND state<>'ARCHIVED') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 rm_ok:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM') AND EXISTS(SELECT 1 FROM crm.projects j JOIN crm.project_assignments a ON a.project_id=j.id WHERE j.customer_id=kid AND j.deleted_at IS NULL AND j.state='OPERATIONAL' AND a.role='RM' AND a.assignee_id=u AND a.ended_at IS NULL);
 IF p_action<>'my' AND NOT (adm OR rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO pref FROM crm.customer_lead_preferences WHERE customer_id=kid;
 IF p_action IN ('my','read','read_project') THEN
  RETURN jsonb_build_object('customer_id',kid,'name',k.display_name,'business',k.business_name,'mode',coalesce(pref.mode,'NOT_SET'),'external_url',pref.external_url,'mode_version',coalesce(pref.version,0),'customer_version',k.version,'account_linked',k.portal_user_id IS NOT NULL,
   'email',CASE WHEN adm THEN k.email END,'mobile',CASE WHEN adm THEN k.mobile END,
   'projects',coalesce((SELECT jsonb_agg(jsonb_build_object('id',j.id,'project_code',j.project_code,'state',j.state,
     'services',coalesce((SELECT jsonb_agg(jsonb_build_object('label',c.label,'category',c.category,'billing',s.billing_type,'amount',s.agreed_amount,'progress',CASE c.service_key WHEN 'meta_ads' THEN pp.meta_status WHEN 'google_ads' THEN pp.google_status WHEN 'website' THEN mp.website_status WHEN 'crm' THEN mp.crm_status WHEN 'seo' THEN mp.seo_status WHEN 'app' THEN mp.app_status WHEN 'whatsapp_api' THEN mp.whatsapp_status END) ORDER BY c.label)
       FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=j.id AND s.state='ACTIVE'),'[]'::jsonb),
     'team',coalesce((SELECT jsonb_agg(jsonb_build_object('role',a.role,'name',f.full_name) ORDER BY a.role) FROM crm.project_assignments a JOIN crm.profiles f ON f.id=a.assignee_id WHERE a.project_id=j.id AND a.ended_at IS NULL),'[]'::jsonb),
     'payments',coalesce((SELECT jsonb_agg(jsonb_build_object('scope',ba.scope,'month',bp.sequence_no,'fee',bp.expected_amount,'received',coalesce((SELECT sum(t.amount) FROM crm.payment_transactions t WHERE t.period_id=bp.id AND t.verification_state='VERIFIED'),0)) ORDER BY ba.scope,bp.sequence_no) FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id WHERE ba.project_id=j.id),'[]'::jsonb),
     'next_payment',CASE WHEN v.held THEN NULL ELSE v.next_due END,'on_hold',coalesce(v.held,false),
     'first_promise',CASE WHEN (crm.r3c_first_balance(j.id)->>'remaining')::numeric>0 THEN v.first_promise_date END,
     'renewal_promise',CASE WHEN v.held THEN NULL ELSE v.promise_date END
    ) ORDER BY j.created_at) FROM crm.projects j LEFT JOIN crm.primary_progress pp ON pp.project_id=j.id LEFT JOIN crm.major_progress mp ON mp.project_id=j.id LEFT JOIN crm.payment_v2_state v ON v.project_id=j.id
     WHERE j.customer_id=kid AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (adm OR p_action='my' OR crm.b1_access(u,j.id,'rm'))),'[]'::jsonb));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action IN ('prepare','provision') THEN
  PERFORM crm.require_admin(u);
  PERFORM crm.check_new_role(u,ARRAY['CUSTOMER']::crm.role[]);
  IF (p_data->>'version')::bigint IS DISTINCT FROM k.version THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  IF k.portal_user_id IS NOT NULL THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_LINKED_OR_INVALID' USING ERRCODE='22023'; END IF;
  account_login:=lower(trim(coalesce(p_data->>'login_id','')));
  account_email:=lower(trim(coalesce(p_data->>'email','')));
  IF account_login !~ '^[a-z0-9][a-z0-9._-]{2,63}$' OR length(account_email)>254 OR account_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR (nullif(trim(k.email),'') IS NOT NULL AND lower(trim(k.email))<>account_email) THEN RAISE EXCEPTION 'INVALID_ACCOUNT_DETAILS' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT 1 FROM crm.profiles f WHERE f.login_id=account_login OR lower(f.email)=account_email) THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_EXISTS_USE_LINK' USING ERRCODE='22023'; END IF;
  IF p_action='prepare' THEN RETURN jsonb_build_object('ready',true,'email',account_email); END IF;
  target:=(p_data->>'portal_user_id')::uuid;
  IF target IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=target AND lower(a.email)=account_email) THEN RAISE EXCEPTION 'INVALID_PORTAL_ACCOUNT' USING ERRCODE='22023'; END IF;
  result:=public.da_crm_create_user(p_hash,target,account_login,k.display_name,account_email,coalesce(k.mobile,''),ARRAY['CUSTOMER']::crm.role[]);
  UPDATE crm.customers SET portal_user_id=target,version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_ACCOUNT_LINK',kid,jsonb_build_object('before',NULL,'after',target,'reason','Created from customer record'));
  RETURN result;
 END IF;
 why:=trim(coalesce(p_data->>'reason',''));
 IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
 IF p_action='set_mode' THEN
  IF (p_data->>'version')::bigint IS DISTINCT FROM coalesce(pref.version,0) THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  md:=p_data->>'mode'; link:=nullif(trim(p_data->>'external_url'),'');
  IF md IS NULL OR md NOT IN ('ADBIRD_CRM','GOOGLE_SHEET','EXTERNAL_CRM') OR (link IS NOT NULL AND (length(link)>2000 OR link !~ '^https://')) OR (md='ADBIRD_CRM' AND link IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  before_data:=CASE WHEN pref.version IS NULL THEN NULL ELSE to_jsonb(pref) END;
  INSERT INTO crm.customer_lead_preferences(customer_id,mode,external_url,version,updated_by) VALUES(kid,md,link,1,u)
   ON CONFLICT(customer_id) DO UPDATE SET mode=excluded.mode,external_url=excluded.external_url,version=crm.customer_lead_preferences.version+1,updated_by=u,updated_at=clock_timestamp() RETURNING * INTO pref;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_LEADS_MODE',kid,jsonb_build_object('before',before_data,'after',to_jsonb(pref),'reason',why));
 ELSIF p_action='link' THEN
  PERFORM crm.require_admin(u);
  IF (p_data->>'version')::bigint IS DISTINCT FROM k.version THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  target:=(p_data->>'portal_user_id')::uuid;
  IF target IS NULL OR k.portal_user_id IS NOT NULL THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_LINKED_OR_INVALID' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM crm.profiles p WHERE p.id=target AND p.state='ACTIVE' AND EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=p.id AND r.role='CUSTOMER') AND NOT EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=p.id AND r.role<>'CUSTOMER') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_PORTAL_ACCOUNT' USING ERRCODE='22023'; END IF;
  UPDATE crm.customers SET portal_user_id=target,version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_ACCOUNT_LINK',kid,jsonb_build_object('before',NULL,'after',target,'reason',why));
 ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
 END IF;
 RETURN public.da_crm_customer_workspace(p_hash,'read',jsonb_build_object('customer_id',kid));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_customer_workspace(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_customer_workspace(text,text,jsonb) TO service_role;

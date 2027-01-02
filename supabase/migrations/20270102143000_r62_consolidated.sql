-- Digital AdBird CRM R62: exact reviewed SQL bodies; apply once after verified backup.
BEGIN;
SET LOCAL lock_timeout = '10s';
SET LOCAL statement_timeout = '120s';

-- R62 CALL_WORKFLOW (reviewed definition, transaction envelope consolidated)
DO $r62_guard$ BEGIN
 IF md5(replace(pg_get_functiondef('public.da_crm_leads(text,text,jsonb)'::regprocedure),chr(13),'')) IS DISTINCT FROM '027ab7ccb44d95bb7676229f59d0b5d3' THEN RAISE EXCEPTION 'R62 function baseline mismatch: public.da_crm_leads(text,text,jsonb)'; END IF;
 IF md5(replace(pg_get_functiondef('crm.c42_schedule(timestamptz,jsonb,timestamptz)'::regprocedure),chr(13),'')) IS DISTINCT FROM '0ed0b86ca90bf325673a19469a6159cd' THEN RAISE EXCEPTION 'R62 function baseline mismatch: crm.c42_schedule(timestamptz,jsonb,timestamptz)'; END IF;
 IF md5(replace(pg_get_functiondef('public.da_crm_followup_monitor(text,uuid,jsonb)'::regprocedure),chr(13),'')) IS DISTINCT FROM '5fcdb4bafc71b77f324f4b6e9762d253' THEN RAISE EXCEPTION 'R62 function baseline mismatch: public.da_crm_followup_monitor(text,uuid,jsonb)'; END IF;
END $r62_guard$;
CREATE OR REPLACE FUNCTION public.da_crm_leads(p_hash text, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=crm.actor(p_hash); pid uuid; cid uuid; kid uuid; lid uuid; fid uuid; target uuid; linked uuid; row_id uuid; req uuid; l crm.leads%ROWTYPE; f crm.lead_fields%ROWTYPE;
 admin_access boolean; cust_access boolean; writable boolean; fld text; val text; v bigint; at_time timestamptz; dt date; generated timestamptz; nm text; mob text; em text; city_name text; vals jsonb; old_state jsonb; batch jsonb; item jsonb; count_added int:=0; count_existing int:=0; offst int; needle text; month_start date; yn boolean; result jsonb; call_note text; call_continue boolean; note_only boolean; stage_keys text[]:=ARRAY['first_call','reminder_1','reminder_2','reminder_3']; stage_no integer; prev_no integer; prev jsonb; is_correction boolean:=false; attempt_at timestamptz; customer_attempt_at timestamptz;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_action IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 admin_access:=EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role IN ('ADMIN','SUPER_ADMIN'));
 IF p_action='list' THEN
  needle:=coalesce(p_data->>'search',''); offst:=coalesce((p_data->>'offset')::int,0);
  IF length(needle)>200 OR offst NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.customer,x.business,x.campaign,x.campaign_id) FROM (
   SELECT p.id AS project_id,c.id AS campaign_id,k.display_name AS customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status,
    crm.c2_access(u,p.id,true) AS can_manage,crm.c3_customer(u,p.id) AS customer_access
   FROM crm.campaigns c JOIN crm.campaign_businesses b ON b.id=c.business_id JOIN crm.projects p ON p.id=c.project_id JOIN crm.customers k ON k.id=p.customer_id
   WHERE (crm.c2_access(u,p.id,false) OR crm.c3_customer(u,p.id)) AND (c.leads_required OR EXISTS(SELECT 1 FROM crm.leads ll WHERE ll.campaign_id=c.id))
   AND (needle='' OR strpos(lower(concat_ws(' ',k.display_name,b.name,c.name,c.platform)),lower(needle))>0)
   ORDER BY k.display_name,b.name,c.name,c.id LIMIT 50 OFFSET offst
  ) x),'[]'::jsonb);
 END IF;
 IF p_action='portal_links' THEN
  PERFORM crm.require_admin(u);
  needle:=coalesce(p_data->>'search',''); offst:=coalesce((p_data->>'offset')::int,0);
  IF length(needle)>200 OR offst NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.customer,x.project_id) FROM (SELECT p.id AS project_id,k.display_name AS customer,k.business_name,k.portal_user_id,pr.login_id AS portal_login,pr.full_name AS portal_name FROM crm.projects p JOIN crm.customers k ON k.id=p.customer_id LEFT JOIN crm.profiles pr ON pr.id=k.portal_user_id WHERE p.state='OPERATIONAL' AND p.deleted_at IS NULL AND (needle='' OR strpos(lower(concat_ws(' ',k.display_name,k.business_name,p.project_code)),lower(needle))>0) ORDER BY k.display_name,p.id LIMIT 50 OFFSET offst) x),'[]');
 END IF;
 IF p_action='portal_link' THEN
  PERFORM crm.require_admin(u); pid:=(p_data->>'project_id')::uuid;
  SELECT p.customer_id INTO kid FROM crm.projects p WHERE p.id=pid AND p.state='OPERATIONAL' AND p.deleted_at IS NULL FOR UPDATE;
  IF kid IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT k.portal_user_id INTO linked FROM crm.customers k WHERE k.id=kid FOR UPDATE;
  IF NOT (p_data ? 'expected_portal_user_id') OR linked IS DISTINCT FROM (p_data->>'expected_portal_user_id')::uuid THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  IF p_data->>'login_id' IS NULL OR length(btrim(p_data->>'login_id'))>64 THEN RAISE EXCEPTION 'INVALID_PORTAL_LOGIN' USING ERRCODE='22023'; END IF;
  IF btrim(p_data->>'login_id')='' THEN target:=NULL; ELSE
   SELECT pr.id INTO target FROM crm.profiles pr WHERE pr.login_id=lower(btrim(p_data->>'login_id')) AND pr.state='ACTIVE' AND EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=pr.id AND r.role='CUSTOMER') AND NOT EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=pr.id AND r.role<>'CUSTOMER') FOR UPDATE;
   IF target IS NULL THEN RAISE EXCEPTION 'INVALID_PORTAL_LOGIN' USING ERRCODE='22023'; END IF;
   IF linked IS NOT NULL AND linked<>target THEN RAISE EXCEPTION 'UNLINK_FIRST' USING ERRCODE='22023'; END IF;
  END IF;
  UPDATE crm.customers SET portal_user_id=target,version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'LEAD_PORTAL_LINK',kid,jsonb_build_object('before',linked,'after',target));
  RETURN jsonb_build_object('linked',target IS NOT NULL);
 END IF;
 IF p_action NOT IN ('detail','field_add','field_edit','bulk_add','lead_edit','followup','history') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 cid:=(p_data->>'campaign_id')::uuid;
 SELECT c.project_id INTO pid FROM crm.campaigns c WHERE c.id=cid;
 IF pid IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- All writes serialize on the canonical project and customer, including link changes and reassignment.
 IF p_action NOT IN ('detail','history') THEN
  SELECT p.customer_id INTO kid FROM crm.projects p WHERE p.id=pid FOR UPDATE;
  PERFORM 1 FROM crm.customers k WHERE k.id=kid FOR UPDATE;
 END IF;
 cust_access:=crm.c3_customer(u,pid); writable:=crm.c2_access(u,pid,true);
 IF NOT (cust_access OR crm.c2_access(u,pid,false)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action NOT IN ('detail','history','followup') AND NOT writable THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='followup' AND NOT (writable OR cust_access) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='detail' THEN
  offst:=coalesce((p_data->>'offset')::int,0); needle:=coalesce(p_data->>'search',''); month_start:=nullif(p_data->>'month','')::date;
  IF offst NOT BETWEEN 0 AND 1000000 OR length(needle)>200 OR (month_start IS NOT NULL AND extract(day FROM month_start)<>1) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN jsonb_build_object('can_manage',writable,'can_followup',writable OR cust_access,'customer_access',cust_access,'server_time',clock_timestamp(),
   'fields',coalesce((SELECT jsonb_agg(jsonb_build_object('id',ff.id,'label',ff.label,'visible',ff.visible,'version',ff.version) ORDER BY ff.created_at,ff.id) FROM crm.lead_fields ff WHERE ff.campaign_id=cid AND (ff.visible OR writable)),'[]'),
   'rows',coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.lead_date DESC,x.entered_at DESC,x.id) FROM (
    SELECT ll.id,ll.lead_date,ll.generated_at,ll.name,ll.mobile,ll.email,ll.city,ll.entered_at,ll.talked,ll.responded,ll.followups,ll.first_customer_response_at,ll.version,
    coalesce((SELECT jsonb_object_agg(k.key,k.value) FROM jsonb_each(ll.custom_values) k JOIN crm.lead_fields ff ON ff.id::text=k.key AND ff.campaign_id=cid WHERE ff.visible),'{}') AS custom_values
    FROM crm.leads ll WHERE ll.campaign_id=cid AND (NOT (p_data ? 'lead_id') OR ll.id=(p_data->>'lead_id')::uuid) AND (month_start IS NULL OR (ll.lead_date>=month_start AND ll.lead_date<month_start+interval '1 month')) AND (needle='' OR strpos(lower(concat_ws(' ',ll.name,ll.mobile,ll.email,ll.city)),lower(needle))>0)
    ORDER BY ll.lead_date DESC,ll.entered_at DESC,ll.id LIMIT 50 OFFSET offst
   ) x),'[]'));
 END IF;
 IF p_action IN ('field_add','field_edit') THEN
  nm:=regexp_replace(btrim(coalesce(p_data->>'label','')),'[[:space:]]+',' ','g');
  IF length(nm) NOT BETWEEN 1 AND 100 OR lower(nm) IN ('name','mobile','mobile no.','mobile number','phone','email','email id','city','date','lead date','generated at','crm entry','customer response','talked','responsed','responded','first call','reminder 1','reminder 2','reminder 3','timestamp','entered at') THEN RAISE EXCEPTION 'INVALID_FIELD_LABEL' USING ERRCODE='22023'; END IF;
  IF p_action='field_add' THEN
   IF (SELECT count(*) FROM crm.lead_fields ff WHERE ff.campaign_id=cid)>=40 THEN RAISE EXCEPTION 'FIELD_LIMIT' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.lead_fields(campaign_id,label,created_by) VALUES(cid,nm,u) RETURNING * INTO f;
  ELSE
   fid:=(p_data->>'field_id')::uuid; SELECT * INTO f FROM crm.lead_fields ff WHERE ff.id=fid AND ff.campaign_id=cid FOR UPDATE;
   IF f.id IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   IF f.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
   IF jsonb_typeof(p_data->'visible') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   UPDATE crm.lead_fields SET label=nm,visible=(p_data->>'visible')::boolean,version=version+1 WHERE id=fid RETURNING * INTO f;
  END IF;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'LEAD_'||upper(p_action),pid,jsonb_build_object('campaign_id',cid,'field_id',f.id,'label',f.label,'visible',f.visible));
  RETURN jsonb_build_object('id',f.id,'version',f.version);
 END IF;
 IF p_action IN ('bulk_add','lead_edit') THEN
  IF p_action='bulk_add' THEN batch:=p_data->'rows'; IF jsonb_typeof(batch) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_ROWS' USING ERRCODE='22023'; END IF;
   IF jsonb_array_length(batch) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'INVALID_ROWS' USING ERRCODE='22023'; END IF;
  ELSE batch:=jsonb_build_array(p_data); END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(batch) LOOP
   IF jsonb_typeof(item) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_ROWS' USING ERRCODE='22023'; END IF;
   at_time:=clock_timestamp();
   IF coalesce(item->>'generated_at','')<>'' AND (item->>'generated_at') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]{1,6})?)?(Z|[+-][0-9]{2}:[0-9]{2})$' THEN RAISE EXCEPTION 'INVALID_GENERATED_TIME' USING ERRCODE='22023'; END IF;
   generated:=nullif(item->>'generated_at','')::timestamptz; dt:=coalesce(nullif(item->>'lead_date','')::date,(generated AT TIME ZONE 'Asia/Kolkata')::date,(at_time AT TIME ZONE 'Asia/Kolkata')::date);
   nm:=btrim(coalesce(item->>'name','')); mob:=btrim(coalesce(item->>'mobile','')); em:=btrim(coalesce(item->>'email','')); city_name:=btrim(coalesce(item->>'city',''));
   vals:=crm.c3_values(cid,coalesce(item->'custom_values','{}'));
   IF dt<date '2000-01-01' OR dt>(at_time AT TIME ZONE 'Asia/Kolkata')::date OR generated>at_time OR length(nm)>200 OR length(mob)>60 OR length(em)>254 OR length(city_name)>200 OR (mob='' AND em='') THEN RAISE EXCEPTION 'INVALID_LEAD_DETAILS' USING ERRCODE='22023'; END IF;
   IF p_action='bulk_add' THEN
    req:=(item->>'request_id')::uuid; IF req IS NULL THEN RAISE EXCEPTION 'REQUEST_ID_REQUIRED' USING ERRCODE='22023'; END IF;
    SELECT * INTO l FROM crm.leads ll WHERE ll.request_id=req;
    IF l.id IS NOT NULL THEN
     IF l.campaign_id<>cid OR l.entered_by<>u THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
     -- Retries do not edit an existing lead, reset timestamps, or duplicate it.
     count_existing:=count_existing+1; CONTINUE;
    END IF;
    INSERT INTO crm.leads(campaign_id,request_id,lead_date,generated_at,name,mobile,email,city,custom_values,entered_at,entered_by) VALUES(cid,req,dt,generated,nm,mob,em,city_name,vals,at_time,u) RETURNING id INTO row_id;
    INSERT INTO crm.lead_events(lead_id,actor_id,event_type,detail) VALUES(row_id,u,'CREATED',jsonb_build_object('lead_date',dt,'generated_at',generated)); count_added:=count_added+1;
   ELSE
    lid:=(item->>'lead_id')::uuid; SELECT * INTO l FROM crm.leads ll WHERE ll.id=lid AND ll.campaign_id=cid FOR UPDATE;
    IF l.id IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
    IF l.version IS DISTINCT FROM (item->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
    IF generated>l.entered_at THEN RAISE EXCEPTION 'INVALID_GENERATED_TIME' USING ERRCODE='22023'; END IF;
    old_state:=jsonb_build_object('lead_date',l.lead_date,'generated_at',l.generated_at,'name',l.name,'mobile',l.mobile,'email',l.email,'city',l.city,'custom_values',l.custom_values);
    UPDATE crm.leads SET lead_date=dt,generated_at=generated,name=nm,mobile=mob,email=em,city=city_name,custom_values=custom_values||vals,version=version+1 WHERE id=lid;
    INSERT INTO crm.lead_events(lead_id,actor_id,event_type,detail) VALUES(lid,u,'DETAILS',jsonb_build_object('before',old_state,'after',jsonb_build_object('lead_date',dt,'generated_at',generated,'name',nm,'mobile',mob,'email',em,'city',city_name,'custom_values',l.custom_values||vals))); count_added:=1;
   END IF;
  END LOOP;
  RETURN jsonb_build_object('saved',count_added,'already_saved',count_existing);
 END IF;
 lid:=(p_data->>'lead_id')::uuid;
 IF p_action='followup' THEN
  SELECT * INTO l FROM crm.leads ll WHERE ll.id=lid AND ll.campaign_id=cid FOR UPDATE;
 ELSE
  SELECT * INTO l FROM crm.leads ll WHERE ll.id=lid AND ll.campaign_id=cid;
 END IF;
 IF l.id IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='history' THEN
  offst:=coalesce((p_data->>'offset')::int,0); IF offst NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.id DESC) FROM (SELECT e.id,e.event_type,e.recorded_at,pr.full_name AS actor,e.detail FROM crm.lead_events e JOIN crm.profiles pr ON pr.id=e.actor_id WHERE e.lead_id=lid AND (NOT cust_access OR (e.actor_id=u AND e.event_type='FOLLOWUP')) ORDER BY e.id DESC LIMIT 50 OFFSET offst) x),'[]');
 END IF;
 IF l.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 fld:=p_data->>'field'; val:=p_data->>'value'; at_time:=clock_timestamp();
 call_note:=nullif(btrim(coalesce(p_data->>'note','')),'');
 IF length(call_note)>1000 OR (p_data ? 'note' AND jsonb_typeof(p_data->'note') NOT IN ('string','null')) THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
 IF p_data ? 'note_only' AND jsonb_typeof(p_data->'note_only') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
 note_only:=coalesce((p_data->>'note_only')::boolean,false);
 IF p_data ? 'follow_up_required' AND jsonb_typeof(p_data->'follow_up_required') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
 call_continue:=(p_data->>'follow_up_required')::boolean;
 IF fld IN ('talked','responded') THEN
  IF note_only OR call_note IS NOT NULL OR call_continue IS NOT NULL THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  IF val IS NULL OR val NOT IN ('true','false') THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  yn:=val::boolean; old_state:=to_jsonb(CASE WHEN fld='talked' THEN l.talked ELSE l.responded END);
  IF old_state=to_jsonb(yn) THEN RETURN jsonb_build_object('id',lid,'version',l.version); END IF;
  UPDATE crm.leads SET talked=CASE WHEN fld='talked' THEN yn ELSE talked END,responded=CASE WHEN fld='responded' THEN yn ELSE responded END,
   first_customer_response_at=CASE WHEN cust_access AND yn THEN coalesce(first_customer_response_at,at_time) ELSE first_customer_response_at END,version=version+1 WHERE id=lid;
 ELSE
  IF fld IS NULL OR fld NOT IN ('first_call','reminder_1','reminder_2','reminder_3') OR val IS NULL OR val NOT IN ('','CNR (Call not received)','SO (Switched off)','CW (Call waiting)','NN (No network)','NC (Not connected)','NI (No incoming)','IN (Invalid number)','CCB (Call cut busy)','INTRESTED','NOT INTRESTED','CONVERTED') THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  old_state:=l.followups->fld;
  IF note_only THEN
   IF call_note IS NULL OR val='' OR old_state->>'status' IS DISTINCT FROM val OR old_state->>'timestamp' IS NULL THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
   UPDATE crm.leads SET version=version+1 WHERE id=lid;
   INSERT INTO crm.lead_events(lead_id,actor_id,event_type,recorded_at,detail) VALUES(lid,u,'FOLLOWUP',at_time,jsonb_build_object('field',fld,'after',val,'note',call_note,'note_only',true,'customer_action',false));
   RETURN jsonb_build_object('id',lid,'version',l.version+1);
  END IF;
  -- Authorized customers can correct their own prior results, even after later calls.
  -- Do not rewrite original attempt timestamps or downstream records.
  is_correction:=old_state->>'timestamp' IS NOT NULL;
  attempt_at:=coalesce((old_state->>'timestamp')::timestamptz,at_time);
  IF val='INTRESTED' AND call_continue IS NULL THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  IF is_correction THEN
   IF coalesce(old_state->>'status','')=val AND (val<>'INTRESTED' OR (old_state->>'follow_up_required')::boolean IS NOT DISTINCT FROM call_continue) AND call_note IS NULL THEN RETURN jsonb_build_object('id',lid,'version',l.version); END IF;
   IF cust_access THEN
    SELECT coalesce((e.detail->>'attempt_at')::timestamptz,e.recorded_at) INTO customer_attempt_at
    FROM crm.lead_events e WHERE e.lead_id=lid AND e.event_type='FOLLOWUP' AND e.detail->>'field'=fld AND e.detail->>'customer_action'='true' AND coalesce(e.detail->>'note_only','false')<>'true' ORDER BY e.id DESC LIMIT 1;
   END IF;
  ELSE
  IF val='' THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  stage_no:=array_position(stage_keys,fld);
  FOR prev_no IN 1..stage_no-1 LOOP
   prev:=l.followups->stage_keys[prev_no];
   IF prev->>'timestamp' IS NULL OR NOT coalesce((prev->>'status' IN ('CNR (Call not received)','SO (Switched off)','CW (Call waiting)','NN (No network)','NC (Not connected)','NI (No incoming)','CCB (Call cut busy)') OR (prev->>'status'='INTRESTED' AND prev->>'follow_up_required'='true')),false) THEN
    RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023';
   END IF;
  END LOOP;
  FOR prev_no IN stage_no+1..4 LOOP
   IF l.followups->stage_keys[prev_no]->>'timestamp' IS NOT NULL THEN RAISE EXCEPTION 'INVALID_FOLLOWUP' USING ERRCODE='22023'; END IF;
  END LOOP;
  END IF;
  UPDATE crm.leads SET followups=followups||jsonb_build_object(fld,jsonb_strip_nulls(jsonb_build_object('status',val,'timestamp',attempt_at,'follow_up_required',CASE WHEN val='INTRESTED' THEN call_continue ELSE NULL END))),
   first_customer_response_at=CASE WHEN cust_access AND val<>'' AND NOT is_correction THEN coalesce(first_customer_response_at,at_time) ELSE first_customer_response_at END,version=version+1 WHERE id=lid;
 END IF;
 INSERT INTO crm.lead_events(lead_id,actor_id,event_type,recorded_at,detail) VALUES(lid,u,'FOLLOWUP',at_time,jsonb_strip_nulls(jsonb_build_object('field',fld,'before',old_state,'after',val,'customer_action',cust_access AND (NOT is_correction OR customer_attempt_at IS NOT NULL),'correction',is_correction,'attempt_at',CASE WHEN fld IN ('talked','responded') THEN NULL ELSE coalesce(customer_attempt_at,attempt_at) END,'note',CASE WHEN fld IN ('talked','responded') THEN NULL ELSE call_note END,'follow_up_required',CASE WHEN val='INTRESTED' THEN call_continue ELSE NULL END)));
 RETURN jsonb_build_object('id',lid,'version',l.version+1);
END $function$;

CREATE OR REPLACE FUNCTION crm.c42_schedule(entered timestamp with time zone, attempts jsonb, as_of timestamp with time zone)
 RETURNS TABLE(stage text, stage_no integer, due_at timestamp with time zone, recorded_at timestamp with time zone, outcome text, task_state text)
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
DECLARE stages text[]:=ARRAY['first_call','reminder_1','reminder_2','reminder_3']; item jsonb; previous_due timestamptz; previous_at timestamptz; block_reason text; i int;
BEGIN
 FOR i IN 1..4 LOOP
  stage:=stages[i]; stage_no:=i; item:=attempts->stage;
  outcome:=nullif(item->>'status',''); recorded_at:=(item->>'timestamp')::timestamptz;
  IF outcome IS NULL OR recorded_at IS NULL OR recorded_at>as_of THEN outcome:=NULL; recorded_at:=NULL; END IF;
  due_at:=NULL;
  IF block_reason IS NOT NULL THEN
   task_state:=CASE WHEN recorded_at IS NOT NULL THEN 'review' ELSE block_reason END;
  ELSE
   IF i=1 THEN due_at:=entered+interval '2 hours';
   ELSIF i=2 THEN due_at:=previous_at+interval '2 hours';
   ELSIF i=3 THEN due_at:=crm.c42_evening(greatest(previous_due,previous_at));
   ELSE due_at:=((greatest(previous_due,previous_at) AT TIME ZONE 'Asia/Kolkata')::date+1+time '09:00') AT TIME ZONE 'Asia/Kolkata'; END IF;
   IF recorded_at IS NULL THEN
    IF EXISTS (SELECT 1 FROM unnest(stages) WITH ORDINALITY AS later(k,n) WHERE n>i AND nullif(attempts->k->>'status','') IS NOT NULL AND (attempts->k->>'timestamp')::timestamptz<=as_of) THEN
     task_state:='review'; block_reason:='review';
    ELSE task_state:=CASE WHEN as_of>due_at THEN 'overdue' ELSE 'upcoming' END; block_reason:='waiting'; END IF;
   ELSIF recorded_at<entered OR (previous_at IS NOT NULL AND recorded_at<previous_at) THEN
    task_state:='review'; block_reason:='review';
   ELSE
    task_state:=CASE WHEN recorded_at<=due_at THEN 'completed_on_time' ELSE 'completed_late' END;
    IF outcome IN ('CONVERTED','NOT INTRESTED','IN (Invalid number)') OR (outcome='INTRESTED' AND item->>'follow_up_required'='false') THEN block_reason:='stopped';
    ELSIF outcome NOT IN ('CNR (Call not received)','SO (Switched off)','CW (Call waiting)','NN (No network)','NC (Not connected)','NI (No incoming)','CCB (Call cut busy)') AND NOT (outcome='INTRESTED' AND coalesce(item->>'follow_up_required','')='true') THEN
     IF i<4 THEN block_reason:='review'; END IF;
    END IF;
   END IF;
   previous_due:=due_at; previous_at:=recorded_at;
  END IF;
  RETURN NEXT;
 END LOOP;
END $function$;

CREATE OR REPLACE FUNCTION public.da_crm_followup_monitor(p_hash text, p_target uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a uuid:=crm.actor(p_hash); u uuid:=a; roles crm.role[]; tstate text; super_user boolean; as_of timestamptz:=statement_timestamp(); m date; lo timestamptz; hi timestamptz; offst int; needle text; status_filter text; result jsonb; layout_mode text; customer_filter uuid; campaign_filter uuid;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_target IS NOT NULL THEN
  PERFORM crm.require_admin(a);
  super_user:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=a AND role='SUPER_ADMIN');
  SELECT state INTO tstate FROM crm.profiles WHERE id=p_target;
  SELECT array_agg(role ORDER BY role) INTO roles FROM crm.roles WHERE user_id=p_target;
  IF p_target=a OR tstate IS DISTINCT FROM 'ACTIVE' OR roles IS NULL OR cardinality(roles)=0 OR NOT (roles <@ ARRAY['RM','PRIMARY_DEV','MAJOR_DEV','CUSTOMER']::crm.role[]) OR ('CUSTOMER'=ANY(roles) AND (NOT super_user OR cardinality(roles)<>1)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  u:=p_target;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM','CUSTOMER')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF coalesce(p_data->>'month','')<>'' AND coalesce(p_data->>'month','') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF coalesce(p_data->>'month','')<>'' THEN
 m:=((p_data->>'month')||'-01')::date;
 IF m<date '2000-01-01' OR m>date_trunc('month',as_of AT TIME ZONE 'Asia/Kolkata')::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 lo:=m::timestamp AT TIME ZONE 'Asia/Kolkata'; hi:=(m+interval '1 month') AT TIME ZONE 'Asia/Kolkata';
 ELSE lo:='-infinity'::timestamptz; hi:='infinity'::timestamptz; END IF;
 offst:=coalesce((p_data->>'offset')::int,0); needle:=coalesce(p_data->>'search',''); status_filter:=coalesce(p_data->>'status','all');
 IF offst NOT BETWEEN 0 AND 1000000 OR length(needle)>200 OR status_filter NOT IN ('all','upcoming','overdue','completed_on_time','completed_late','review','stopped','waiting') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;

 layout_mode:=coalesce(p_data->>'layout','');
 customer_filter:=nullif(p_data->>'customer_id','')::uuid;
 campaign_filter:=nullif(p_data->>'campaign_id','')::uuid;
 IF layout_mode IN ('customers','campaigns') THEN
  IF layout_mode='campaigns' AND customer_filter IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  WITH projects AS MATERIALIZED (
   SELECT p.id,p.customer_id,k.display_name AS customer FROM crm.projects p JOIN crm.customers k ON k.id=p.customer_id
   WHERE (crm.c2_access(u,p.id,false) OR crm.c3_customer(u,p.id)) AND (customer_filter IS NULL OR p.customer_id=customer_filter)
  ), eligible AS MATERIALIZED (
   SELECT c.id AS campaign_id,p.id AS project_id,p.customer_id,p.customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status
   FROM projects p JOIN crm.campaigns c ON c.project_id=p.id JOIN crm.campaign_businesses b ON b.id=c.business_id
   WHERE c.leads_required OR EXISTS(SELECT 1 FROM crm.leads l WHERE l.campaign_id=c.id)
  ), customers AS (
   SELECT p.customer_id,p.customer,(SELECT count(*) FROM eligible e WHERE e.customer_id=p.customer_id) AS campaign_count
   FROM (SELECT DISTINCT customer_id,customer FROM projects) p
   WHERE needle='' OR strpos(lower(p.customer),lower(needle))>0
  ), campaigns AS (
   SELECT * FROM eligible WHERE needle='' OR strpos(lower(concat_ws(' ',customer,business,campaign,platform)),lower(needle))>0
  ), cp AS (SELECT * FROM customers ORDER BY lower(customer),customer_id LIMIT 50 OFFSET offst),
  ep AS (SELECT * FROM campaigns ORDER BY lower(business),lower(campaign),campaign_id LIMIT 50 OFFSET offst)
  SELECT CASE WHEN layout_mode='customers' THEN jsonb_build_object('total',(SELECT count(*) FROM customers),'customers',coalesce((SELECT jsonb_agg(to_jsonb(cp) ORDER BY lower(customer),customer_id) FROM cp),'[]'::jsonb))
  ELSE jsonb_build_object('total',(SELECT count(*) FROM campaigns),'customer',(SELECT customer FROM projects LIMIT 1),'campaigns',coalesce((SELECT jsonb_agg(to_jsonb(ep) ORDER BY lower(business),lower(campaign),campaign_id) FROM ep),'[]'::jsonb)) END INTO result;
  RETURN result;
 END IF;
 IF campaign_filter IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm.campaigns c JOIN crm.projects p ON p.id=c.project_id WHERE c.id=campaign_filter AND (customer_filter IS NULL OR p.customer_id=customer_filter) AND (crm.c2_access(u,p.id,false) OR crm.c3_customer(u,p.id))) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 WITH visible AS MATERIALIZED (
 SELECT c.id AS campaign_id,p.id AS project_id,k.display_name AS customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status
 FROM crm.campaigns c JOIN crm.projects p ON p.id=c.project_id JOIN crm.customers k ON k.id=p.customer_id JOIN crm.campaign_businesses b ON b.id=c.business_id
 WHERE (crm.c2_access(u,p.id,false) OR crm.c3_customer(u,p.id)) AND (campaign_filter IS NULL OR c.id=campaign_filter) AND (customer_filter IS NULL OR p.customer_id=customer_filter) AND (campaign_filter IS NOT NULL OR needle='' OR strpos(lower(concat_ws(' ',k.display_name,b.name,c.name,c.platform)),lower(needle))>0)
 ), selected AS MATERIALIZED (
 SELECT v.*,l.id AS lead_id,l.name AS lead_name,l.entered_at,coalesce(a.attempts,'{}'::jsonb) AS attempts
 FROM visible v JOIN crm.leads l ON l.campaign_id=v.campaign_id
 LEFT JOIN LATERAL (
 SELECT jsonb_object_agg(e.field,jsonb_strip_nulls(jsonb_build_object('status',e.outcome,'timestamp',e.recorded_at,'follow_up_required',e.follow_up_required))) AS attempts FROM (
 SELECT DISTINCT ON (detail->>'field') detail->>'field' AS field,detail->>'after' AS outcome,detail->'follow_up_required' AS follow_up_required,coalesce((detail->>'attempt_at')::timestamptz,recorded_at) AS recorded_at
 FROM crm.lead_events WHERE lead_id=l.id AND event_type='FOLLOWUP' AND detail->>'customer_action'='true' AND coalesce(detail->>'note_only','false')<>'true' AND detail->>'field' IN ('first_call','reminder_1','reminder_2','reminder_3') AND recorded_at<=as_of ORDER BY detail->>'field',id DESC
 ) e
 ) a ON true
 WHERE l.entered_at>=lo AND l.entered_at<hi AND l.entered_at<=as_of AND (campaign_filter IS NULL OR needle='' OR strpos(lower(concat_ws(' ',l.name,l.mobile,l.email,l.city)),lower(needle))>0)
 ), tasks AS MATERIALIZED (
 SELECT s.campaign_id,s.project_id,s.customer,s.business,s.campaign,s.platform,s.objective,s.status,s.lead_id,s.lead_name,s.entered_at,t.*
 FROM selected s CROSS JOIN LATERAL (
  SELECT q.*, CASE WHEN q.task_state='stopped' THEN
   max(CASE WHEN q.task_state IN ('completed_on_time','completed_late') AND q.outcome IN ('CONVERTED','NOT INTRESTED','IN (Invalid number)') THEN q.outcome END)
    OVER (ORDER BY q.stage_no ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
   END AS closing_reason
  FROM crm.c42_schedule(s.entered_at,s.attempts,as_of) q
 ) t
 ), agg AS (
 SELECT count(*) AS total,count(*) FILTER(WHERE task_state='upcoming') AS upcoming,count(*) FILTER(WHERE task_state='overdue') AS overdue,count(*) FILTER(WHERE task_state='completed_on_time') AS completed_on_time,count(*) FILTER(WHERE task_state='completed_late') AS completed_late,count(*) FILTER(WHERE task_state='review') AS review,count(*) FILTER(WHERE task_state='stopped') AS stopped,count(*) FILTER(WHERE task_state='waiting') AS waiting FROM tasks
 ), matching AS (
 SELECT *,CASE task_state WHEN 'overdue' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'review' THEN 2 ELSE 3 END AS priority FROM tasks WHERE (status_filter='all' AND task_state NOT IN ('waiting','stopped')) OR task_state=status_filter
 ), lead_page AS (
 SELECT lead_id,min(priority) AS priority,min(due_at) AS first_due FROM matching WHERE p_data->>'layout'='lead' GROUP BY lead_id ORDER BY min(priority),min(due_at) NULLS LAST,lead_id LIMIT 51 OFFSET offst
 ), lead_display AS (
 SELECT p.priority,p.first_due,s.campaign_id,s.project_id,s.customer,s.business,s.campaign,s.platform,s.objective,s.status,s.lead_id,s.lead_name,s.entered_at,l.lead_date,l.generated_at,l.mobile,l.email,l.city,l.talked,l.responded,l.first_customer_response_at,l.followups AS sheet_followups,crm.c3_customer(u,s.project_id) AS customer_access,
 coalesce((SELECT jsonb_agg(jsonb_build_object('label',f.label,'value',l.custom_values->>f.id::text) ORDER BY f.created_at,f.id) FROM crm.lead_fields f WHERE f.campaign_id=s.campaign_id AND f.visible),'[]'::jsonb) AS custom_details,
 (SELECT jsonb_agg(to_jsonb(t) ORDER BY t.stage_no) FROM tasks t WHERE t.lead_id=s.lead_id) AS stages
 FROM lead_page p JOIN selected s ON s.lead_id=p.lead_id JOIN crm.leads l ON l.id=p.lead_id
 ), page AS (
 SELECT * FROM tasks WHERE (status_filter='all' AND task_state NOT IN ('waiting','stopped')) OR task_state=status_filter ORDER BY CASE task_state WHEN 'overdue' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'review' THEN 2 ELSE 3 END,due_at NULLS LAST,lead_id,stage_no LIMIT 51 OFFSET offst
 )
 SELECT jsonb_build_object('as_of',as_of,'summary',to_jsonb(agg),'rows',coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY CASE task_state WHEN 'overdue' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'review' THEN 2 ELSE 3 END,due_at NULLS LAST,lead_id,stage_no) FROM page WHERE p_data->>'layout' IS DISTINCT FROM 'lead'),'[]'::jsonb),'lead_rows',coalesce((SELECT jsonb_agg(to_jsonb(ld)-'priority'-'first_due' ORDER BY ld.priority,ld.first_due NULLS LAST,ld.lead_id) FROM lead_display ld),'[]'::jsonb)) INTO result FROM agg;
 RETURN result;
END $function$;


-- R62 WEEKLY_GROUPS (reviewed definition, transaction envelope consolidated)
DO $r62_guard$ BEGIN IF md5(replace(pg_get_functiondef('public.da_crm_r42_weekly_monitor(text,uuid,jsonb)'::regprocedure),chr(13),'')) IS DISTINCT FROM 'b90ef527ced039fa6d1083e41fe837a3' THEN RAISE EXCEPTION 'R62 weekly baseline mismatch'; END IF; END $r62_guard$;
CREATE OR REPLACE FUNCTION public.da_crm_r42_weekly_monitor(p_hash text, p_target uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE a uuid:=crm.actor(p_hash); u uuid:=a; target_roles crm.role[]; target_state text;
 m date; selected_week date; as_of timestamptz:=statement_timestamp(); today date:=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
 offst int; needle text; wanted text; answer jsonb; grouped boolean;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_target IS NOT NULL THEN
  PERFORM crm.require_admin(a);
  SELECT state INTO target_state FROM crm.profiles WHERE id=p_target;
  SELECT array_agg(role ORDER BY role) INTO target_roles FROM crm.roles WHERE user_id=p_target;
  IF p_target=a OR target_state IS DISTINCT FROM 'ACTIVE' OR target_roles IS NULL OR NOT (target_roles <@ ARRAY['RM','PRIMARY_DEV','MAJOR_DEV']::crm.role[]) OR NOT (target_roles && ARRAY['PRIMARY_DEV','RM']::crm.role[]) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  u:=p_target;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 offst:=coalesce((p_data->>'offset')::int,0); needle:=coalesce(p_data->>'search',''); wanted:=coalesce(p_data->>'status','');
 IF offst NOT BETWEEN 0 AND 1000000 OR length(needle)>200 OR wanted NOT IN ('','Submitted on time','Submitted late','Overdue','Pending','Not applicable') OR coalesce(p_data->>'month','') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 grouped:=coalesce(p_data->>'grouped','false')='true';
 m:=((p_data->>'month')||'-01')::date;
 IF m<date '2000-01-01' OR m>date_trunc('month',today)::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF nullif(p_data->>'week_start','') IS NOT NULL THEN
  IF (p_data->>'week_start') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  selected_week:=(p_data->>'week_start')::date;
  IF extract(isodow from selected_week)<>1 OR selected_week+6<m OR selected_week>(m+interval '1 month'-interval '1 day')::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 END IF;
 WITH weeks AS (
  SELECT generate_series((m-(extract(isodow from m)::int-1))::timestamp,(m+interval '1 month'-interval '1 day')::timestamp,interval '7 days')::date AS mon
 ), accessible AS MATERIALIZED (
  SELECT c.id AS campaign_id,k.display_name AS customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status,c.first_live_at
  FROM crm.campaigns c JOIN crm.campaign_businesses b ON b.id=c.business_id JOIN crm.projects p ON p.id=c.project_id JOIN crm.customers k ON k.id=p.customer_id
  WHERE crm.c2_access(u,c.project_id,false) AND (c.first_live_at IS NOT NULL OR EXISTS(SELECT 1 FROM crm.weekly_campaign_reports w WHERE w.campaign_id=c.id))
   AND (needle='' OR strpos(lower(concat_ws(' ',k.display_name,b.name,c.name,c.platform)),lower(needle))>0)
 ), eligibility AS MATERIALIZED (
  SELECT c.*,w.mon AS week_start,coalesce(r.range_start,greatest(w.mon,(c.first_live_at AT TIME ZONE 'Asia/Kolkata')::date)) AS range_start,w.mon+6 AS range_end,
    r.version,r.first_submitted_at,crm.c51_eligible(c.campaign_id,w.mon,as_of) AS eligible
  FROM accessible c CROSS JOIN weeks w LEFT JOIN crm.weekly_campaign_reports r ON r.campaign_id=c.campaign_id AND r.week_start=w.mon
  WHERE (selected_week IS NULL OR w.mon=selected_week)
 ), states AS MATERIALIZED (
  SELECT e.*, CASE WHEN e.version IS NOT NULL THEN CASE WHEN e.first_submitted_at<((e.week_start+7)::timestamp AT TIME ZONE 'Asia/Kolkata') THEN 'Submitted on time' ELSE 'Submitted late' END
   WHEN NOT e.eligible THEN 'Not applicable' WHEN today>e.week_start+6 THEN 'Overdue' ELSE 'Pending' END AS report_status
  FROM eligibility e WHERE e.eligible OR e.version IS NOT NULL OR (e.week_start<=today AND e.first_live_at IS NOT NULL AND e.range_end>=(e.first_live_at AT TIME ZONE 'Asia/Kolkata')::date)
 ), filtered AS MATERIALIZED (
  SELECT * FROM states WHERE (wanted='' AND report_status<>'Not applicable') OR report_status=wanted
 ), campaign_groups AS MATERIALIZED (
  SELECT DISTINCT customer,business,campaign,campaign_id FROM filtered
 ), campaign_page AS (
  SELECT campaign_id FROM campaign_groups ORDER BY customer,business,campaign,campaign_id LIMIT 50 OFFSET offst
 ), legacy_page AS (
  SELECT * FROM filtered ORDER BY customer,business,campaign,campaign_id,week_start LIMIT 50 OFFSET offst
 ), page AS (
  SELECT f.* FROM filtered f JOIN campaign_page g USING(campaign_id) WHERE grouped
  UNION ALL SELECT l.* FROM legacy_page l WHERE NOT grouped
 )
 SELECT jsonb_build_object(
  'rows',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY customer,business,campaign,campaign_id,week_start) FROM page q),'[]'::jsonb),
  'total',CASE WHEN grouped THEN (SELECT count(*) FROM campaign_groups) ELSE (SELECT count(*) FROM filtered) END,'grouped',grouped,
  'counts',(SELECT jsonb_build_object('on_time',count(*) FILTER(WHERE report_status='Submitted on time'),'late',count(*) FILTER(WHERE report_status='Submitted late'),'overdue',count(*) FILTER(WHERE report_status='Overdue'),'pending',count(*) FILTER(WHERE report_status='Pending')) FROM states),
  'weeks',(SELECT jsonb_agg(mon ORDER BY mon) FROM weeks),'month',m,'today',today
 ) INTO answer;
 RETURN answer;
END
$function$;

-- R62 ASSIGNMENT_IDENTITY (reviewed definition, transaction envelope consolidated)
DO $r62_assignment$
DECLARE
 source_def text:=replace(pg_get_functiondef('public.da_crm_r5_operations_role_split_impl(text,text,jsonb)'::regprocedure),chr(13),'');
 next_def text;
 old_service text:=$old_service$'id', s.id,
            'short_code', s.short_code,
            'catalog_service_id', s.catalog_service_id,$old_service$;
 new_service text:=$new_service$'id', s.id,
            'project_id', s.project_id,
            'short_code', s.short_code,
            'catalog_service_id', s.catalog_service_id,$new_service$;
 old_rm text:=$old_rm$'rm_user_id', rm.rm_user_id, 'name', p.full_name, 'assigned_at', rm.assigned_at$old_rm$;
 new_rm text:=$new_rm$'rm_user_id', rm.rm_user_id, 'name', p.full_name, 'assigned_at', rm.assigned_at, 'account_state', p.state$new_rm$;
BEGIN
 -- Normalize dollar-quoted multiline anchors as well as pg_get_functiondef.
 old_service:=replace(old_service,chr(13),'');
 new_service:=replace(new_service,chr(13),'');
 old_rm:=replace(old_rm,chr(13),'');
 new_rm:=replace(new_rm,chr(13),'');
 IF (length(source_def)-length(replace(source_def,old_service,'')))/length(old_service)<>1
 OR (length(source_def)-length(replace(source_def,old_rm,'')))/length(old_rm)<>1 THEN RAISE EXCEPTION 'R62 R5 identity anchor mismatch'; END IF;
 next_def:=replace(replace(source_def,old_service,new_service),old_rm,new_rm);
 IF md5(source_def) IS DISTINCT FROM '7771b964cbfd72b7b9eac55074b6eeff' THEN RAISE EXCEPTION 'R62 R5 baseline mismatch'; END IF;
 EXECUTE next_def;
END $r62_assignment$;

-- R62 SERVICE_PAYMENT_GUARDS (reviewed definition, transaction envelope consolidated)
DO $r62$ BEGIN
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r4_assignment_advance_guard()'::regprocedure) IS DISTINCT FROM 'fa19f9fc7d0eea4cdb7d90620f5b0f92' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r4_assignment_advance_guard'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r4_require_service_live(uuid)'::regprocedure) IS DISTINCT FROM 'f0d45bb0a4be387fc0cd7c2b26d29e1e' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r4_require_service_live'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r4_service_first_balance(uuid)'::regprocedure) IS DISTINCT FROM '0674dbb47745afd87bf9ba86618af1b9' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r4_service_first_balance'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r5_service_balance(uuid)'::regprocedure) IS DISTINCT FROM 'a5b8d8b49c3ac236e99c05f6fb553eee' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r5_service_balance'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r3c_require_first_live(uuid)'::regprocedure) IS DISTINCT FROM 'f38034dea9a9fe7f99177e2c8b9c397b' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r3c_require_first_live'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r3c_first_live_guard()'::regprocedure) IS DISTINCT FROM '1401fac69a61f858fc4dc17705329687' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r3c_first_live_guard'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r3d_campaign_live_guard()'::regprocedure) IS DISTINCT FROM '3c94548ff35dfac7882afceabdf521f8' THEN RAISE EXCEPTION 'R62 payment baseline mismatch: r3d_campaign_live_guard'; END IF;
END $r62$;
CREATE FUNCTION crm.r62_require_platform_first_paid(pid uuid, family text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE sid uuid; n integer;
BEGIN
 SELECT count(*), (array_agg(s.id ORDER BY s.id))[1] INTO n,sid
 FROM crm.r4_services s JOIN crm.service_catalog c ON c.id=s.catalog_service_id
 WHERE s.project_id=pid AND c.service_key=family AND s.state='ACTIVE';
 IF n<>1 THEN RAISE EXCEPTION 'R62_SERVICE_PAYMENT_IDENTITY_REQUIRED' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.r4_services WHERE id=sid FOR UPDATE;
 PERFORM crm.r4_require_service_live(sid);
END $$;
REVOKE ALL ON FUNCTION crm.r62_require_platform_first_paid(uuid,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION crm.r62_no_new_early_live() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.first_live_approved_by IS NOT NULL THEN
  IF TG_OP='INSERT' THEN RAISE EXCEPTION 'R62_EARLY_LIVE_DISABLED' USING ERRCODE='42501'; END IF;
  IF OLD.first_live_approved_by IS DISTINCT FROM NEW.first_live_approved_by OR OLD.first_live_approved_at IS DISTINCT FROM NEW.first_live_approved_at THEN RAISE EXCEPTION 'R62_EARLY_LIVE_DISABLED' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION crm.r62_no_new_early_live() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION crm.r62_first_live_state_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.original_live IS NOT NULL THEN
  IF TG_OP='INSERT' THEN PERFORM crm.r4_require_service_live(NEW.r4_service_id);
  ELSIF OLD.original_live IS NULL THEN PERFORM crm.r4_require_service_live(NEW.r4_service_id); END IF;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION crm.r62_first_live_state_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION crm.r62_major_live_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE was_live boolean:=false; live_stages text[]:=ARRAY['Website Deployment','WhatsApp API Live','Business Profile Live','App Published','SEO Active','PRODUCTION LIVE ON VPS FOR WEBSITE','FINALISED AND LIVE GMB'];
BEGIN
 IF TG_OP='UPDATE' THEN was_live:=OLD.live_url IS NOT NULL OR coalesce(OLD.work_stage=ANY(live_stages),false); END IF;
 IF NOT was_live AND (NEW.live_url IS NOT NULL OR coalesce(NEW.work_stage=ANY(live_stages),false)) THEN
  PERFORM 1 FROM crm.r4_services WHERE id=NEW.r4_service_id FOR UPDATE;
  PERFORM crm.r4_require_service_live(NEW.r4_service_id);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION crm.r62_major_live_guard() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION crm.r4_assignment_advance_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  svc crm.r4_services%ROWTYPE;
BEGIN
  SELECT * INTO svc FROM crm.r4_services WHERE id = NEW.r4_service_id FOR UPDATE;
  IF NOT FOUND OR svc.state <> 'ACTIVE' THEN
    RAISE EXCEPTION 'R4_SERVICE_NOT_ACTIVE' USING ERRCODE = '42501';
  END IF;
  IF (NEW.role = 'PRIMARY_DEV' AND svc.category <> 'PRIMARY')
     OR (NEW.role = 'MAJOR_DEV' AND svc.category <> 'MAJOR') THEN
    RAISE EXCEPTION 'R4_ASSIGNMENT_ROLE_MISMATCH' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM crm.roles r
    WHERE r.user_id = NEW.assignee_id AND r.role = NEW.role
  ) THEN
    RAISE EXCEPTION 'R4_ASSIGNEE_ROLE_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF coalesce((crm.r5_service_balance(NEW.r4_service_id)->>'advance_verified')::boolean,false) IS NOT TRUE THEN
    RAISE EXCEPTION 'R4_SERVICE_ADVANCE_REQUIRED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END
$$;
CREATE OR REPLACE FUNCTION crm.r4_require_service_live(p_service_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE
  bal jsonb;
  st crm.r4_service_state%ROWTYPE;
BEGIN
  SELECT * INTO st FROM crm.r4_service_state WHERE r4_service_id = p_service_id;
  IF st.original_live IS NOT NULL THEN RETURN; END IF;
  bal := crm.r4_service_first_balance(p_service_id);
  IF (bal->>'fee')::numeric <= 0 OR (bal->>'received')::numeric <= 0 THEN
    RAISE EXCEPTION 'R4_SERVICE_ADVANCE_REQUIRED' USING ERRCODE = '42501';
  END IF;
  IF (bal->>'remaining')::numeric > 0 THEN
    RAISE EXCEPTION 'R4_FULL_SERVICE_PAYMENT_REQUIRED' USING ERRCODE = '42501';
  END IF;
END
$$;
CREATE OR REPLACE FUNCTION crm.r4_service_first_balance(p_service_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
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
  ), refunds AS (
    SELECT coalesce(sum(ra.amount),0) AS refunded
    FROM crm.r4_refund_allocations ra WHERE ra.r4_service_id=p_service_id
    AND (ra.r4_period_id IS NULL OR ra.r4_period_id IN (SELECT id FROM first_period))
  ), net AS (
    SELECT greatest(net_alloc.received-refunds.refunded,0) AS received FROM net_alloc CROSS JOIN refunds
  )
  SELECT jsonb_build_object(
    'r4_service_id', p_service_id,
    'fee', coalesce((SELECT snap_fee FROM first_period), 0),
    'received', (SELECT received FROM net),
    'remaining', greatest(coalesce((SELECT snap_fee FROM first_period), 0) - (SELECT received FROM net), 0)
  );
$$;
CREATE OR REPLACE FUNCTION crm.r5_service_balance(p_service_id uuid) RETURNS jsonb
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO ''
    AS $$
  WITH svc AS (
    SELECT s.*, coalesce(st.held, false) AS held, st.original_live, rt.next_due_date, rt.current_month
    FROM crm.r4_services s
    LEFT JOIN crm.r4_service_state st ON st.r4_service_id = s.id
    LEFT JOIN crm.r4_service_renewal_terms rt ON rt.r4_service_id = s.id
    WHERE s.id = p_service_id
  ),
  periods_agg AS (
    SELECT coalesce(sum((bp.member_snapshot -> p_service_id::text ->> 'amount')::numeric), 0) AS total_billed
    FROM crm.r4_billing_periods bp
    WHERE bp.member_snapshot ? p_service_id::text
  ),
  allocs AS (
    SELECT coalesce(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0) AS gross_collected
    FROM crm.r4_payment_allocations pa
    JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
    WHERE pa.r4_service_id = p_service_id
      AND cr.verification_state = 'VERIFIED'
  ),
  refs AS (
    SELECT coalesce(sum(ra.amount), 0) AS refunded_amount
    FROM crm.r4_refund_allocations ra
    WHERE ra.r4_service_id = p_service_id
  )
  SELECT jsonb_build_object(
    'r4_service_id', s.id,
    'original_service_amount', s.original_service_amount,
    'agreed_amount', s.agreed_amount,
    'price_above_original', (s.original_service_amount IS NOT NULL AND s.agreed_amount IS NOT NULL AND s.agreed_amount > s.original_service_amount),
    'discount_amount', CASE
      WHEN s.original_service_amount IS NOT NULL AND s.agreed_amount IS NOT NULL AND s.original_service_amount > s.agreed_amount
        THEN round(s.original_service_amount - s.agreed_amount, 2)
      ELSE NULL
    END,
    'discount_pct', CASE
      WHEN s.original_service_amount IS NOT NULL AND s.original_service_amount > 0 AND s.agreed_amount IS NOT NULL AND s.original_service_amount > s.agreed_amount
        THEN round(((s.original_service_amount - s.agreed_amount) / s.original_service_amount) * 100.0, 2)
      ELSE NULL
    END,
    'fee', coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0),
    'gross_collected', a.gross_collected,
    'refunded_amount', r.refunded_amount,
    'net_collected', greatest(a.gross_collected - r.refunded_amount, 0),
    'raw_remaining', greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0),
    'waived', s.waived_remaining_due OR s.state = 'CLOSED',
    'waived_amount', CASE
      WHEN s.waived_remaining_due OR s.state = 'CLOSED'
        THEN greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0)
      ELSE 0
    END,
    'remaining', CASE
      WHEN s.waived_remaining_due OR s.state = 'CLOSED' THEN 0
      ELSE greatest(coalesce(NULLIF(p.total_billed, 0), s.agreed_amount, 0) - greatest(a.gross_collected - r.refunded_amount, 0), 0)
    END,
    'full_first_paid', ((crm.r4_service_first_balance(s.id)->>'fee')::numeric > 0 AND (crm.r4_service_first_balance(s.id)->>'remaining')::numeric = 0),
    'advance_verified', (a.gross_collected - r.refunded_amount) > 0,
    'held', s.held,
    'state', s.state,
    'original_live', s.original_live,
    'next_due_date', CASE WHEN s.state = 'CLOSED' OR s.held THEN NULL ELSE s.next_due_date END,
    'current_month', coalesce(s.current_month, 1)
  )
  FROM svc s, periods_agg p, allocs a, refs r;
$$;
CREATE OR REPLACE FUNCTION crm.r3c_require_first_live(pid uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
DECLARE b jsonb; st crm.payment_v2_state%ROWTYPE;
BEGIN
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 b:=crm.r3c_first_balance(pid);
 IF (b->>'fee')::numeric<=0 OR (b->>'received')::numeric<=0 OR (b->>'remaining')::numeric>0 THEN RAISE EXCEPTION 'FULL_FIRST_PAYMENT_REQUIRED' USING ERRCODE='42501'; END IF;
END $$;
CREATE OR REPLACE FUNCTION crm.r3c_first_live_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF NEW.meta_status='META ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.meta_status IS DISTINCT FROM NEW.meta_status) THEN
  PERFORM crm.r62_require_platform_first_paid(NEW.project_id,'meta_ads');
 END IF;
 IF NEW.google_status='GOOGLE ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.google_status IS DISTINCT FROM NEW.google_status) THEN
  PERFORM crm.r62_require_platform_first_paid(NEW.project_id,'google_ads');
 END IF;
 IF EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id AND original_live IS NULL) AND ((NEW.meta_status='META ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.meta_status IS DISTINCT FROM NEW.meta_status)) OR (NEW.google_status='GOOGLE ADS IS LIVE' AND (TG_OP='INSERT' OR OLD.google_status IS DISTINCT FROM NEW.google_status))) THEN
  IF current_setting('adbird.r3c_first_live',true) IS DISTINCT FROM NEW.project_id::text THEN RAISE EXCEPTION 'USE_LIFECYCLE_FIRST_LIVE' USING ERRCODE='42501'; END IF;
  PERFORM crm.r3c_require_first_live(NEW.project_id);
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION crm.r3d_campaign_live_guard() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO ''
    AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.projects WHERE id=NEW.project_id AND deleted_at IS NOT NULL) THEN RAISE EXCEPTION 'CUSTOMER_DELETED' USING ERRCODE='42501'; END IF;
 IF NEW.status='LIVE' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status OR OLD.project_id IS DISTINCT FROM NEW.project_id OR OLD.platform IS DISTINCT FROM NEW.platform) THEN
  -- A resumed campaign with unchanged identity and historical Live evidence retains its existing path.
  IF TG_OP='INSERT' OR OLD.first_live_at IS NULL OR OLD.project_id IS DISTINCT FROM NEW.project_id OR OLD.platform IS DISTINCT FROM NEW.platform THEN
   PERFORM crm.r62_require_platform_first_paid(NEW.project_id,CASE NEW.platform WHEN 'META' THEN 'meta_ads' ELSE 'google_ads' END);
  END IF;
 END IF;
 IF NEW.status='LIVE' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) AND EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id) THEN
  IF NOT EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=NEW.project_id AND s.state='ACTIVE' AND s.billing_type='MONTHLY' AND c.service_key=CASE NEW.platform WHEN 'META' THEN 'meta_ads' ELSE 'google_ads' END) OR NOT EXISTS(SELECT 1 FROM crm.payment_v2_state s WHERE project_id=NEW.project_id AND s.original_live IS NOT NULL AND NOT s.held) THEN RAISE EXCEPTION 'RECORD_ASSIGNED_DEVELOPER_LIVE_FIRST' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER r62_no_new_early_live BEFORE INSERT OR UPDATE OF first_live_approved_by,first_live_approved_at ON crm.r4_service_state FOR EACH ROW EXECUTE FUNCTION crm.r62_no_new_early_live();
CREATE TRIGGER r62_no_new_early_live BEFORE INSERT OR UPDATE OF first_live_approved_by,first_live_approved_at ON crm.payment_v2_state FOR EACH ROW EXECUTE FUNCTION crm.r62_no_new_early_live();
CREATE TRIGGER r62_first_live_state_guard BEFORE INSERT OR UPDATE OF original_live ON crm.r4_service_state FOR EACH ROW EXECUTE FUNCTION crm.r62_first_live_state_guard();
CREATE TRIGGER r62_major_live_guard BEFORE INSERT OR UPDATE OF work_stage,live_url ON crm.r4_major_work FOR EACH ROW EXECUTE FUNCTION crm.r62_major_live_guard();
DO $r62_read$ DECLARE d text:=replace(pg_get_functiondef('public.da_crm_r5_operations_role_split_impl(text,text,jsonb)'::regprocedure),chr(13),''); a text:=$anchor$coalesce((crm.r5_service_balance(s.id)->>'remaining')::numeric, 1) = 0$anchor$; b text:=$anchor$coalesce((crm.r5_service_balance(s.id)->>'full_first_paid')::boolean,false)$anchor$; BEGIN
 IF (length(d)-length(replace(d,a,'')))/length(a)<>2 OR position($identity$'project_id', s.project_id,$identity$ in d)=0 THEN RAISE EXCEPTION 'R62 payment R5 identity/read mismatch'; END IF;
 EXECUTE replace(d,a,b);
END $r62_read$;
COMMIT;

-- Already manually applied to staging in Phase 1C.5.2. Reconcile migration history before any db push.
-- Digital AdBird: monthly campaign report foundation (additive only).
-- Execute in digital-adbird-crm-staging SQL Editor only, as postgres.
-- No existing weekly/legacy objects are modified.

CREATE TABLE crm.monthly_campaign_reports (
 campaign_id uuid NOT NULL REFERENCES crm.campaigns(id),
 reporting_month date NOT NULL CHECK (extract(day from reporting_month)=1 AND reporting_month>=date '2000-01-01'),
 range_start date NOT NULL CHECK (range_start=reporting_month),
 range_end date NOT NULL CHECK (range_end=(reporting_month+interval '1 month'-interval '1 day')::date),
 metrics jsonb NOT NULL CHECK (jsonb_typeof(metrics)='object'),
 source jsonb NOT NULL CHECK (jsonb_typeof(source)='object'),
 notes text NOT NULL DEFAULT '' CHECK (length(notes)<=1500),
 first_submitted_at timestamptz NOT NULL,
 first_submitted_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL,
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 version integer NOT NULL CHECK(version>0),
 PRIMARY KEY(campaign_id,reporting_month)
);
CREATE TABLE crm.monthly_campaign_report_revisions (
 campaign_id uuid NOT NULL,
 reporting_month date NOT NULL,
 version integer NOT NULL CHECK(version>0),
 snapshot jsonb NOT NULL CHECK(jsonb_typeof(snapshot)='object'),
 archived_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(campaign_id,reporting_month,version),
 FOREIGN KEY(campaign_id,reporting_month) REFERENCES crm.monthly_campaign_reports(campaign_id,reporting_month)
);
CREATE TABLE crm.monthly_meta_binding (
 campaign_id uuid PRIMARY KEY REFERENCES crm.campaigns(id),
 external_id text NOT NULL CHECK(external_id ~ '^[0-9]{1,40}$'),
 bound_by uuid NOT NULL REFERENCES crm.profiles(id),
 bound_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE crm.monthly_metric_mappings (
 campaign_id uuid NOT NULL REFERENCES crm.campaigns(id),
 header_key text NOT NULL CHECK(header_key ~ '^[a-f0-9]{64}$'),
 mapping jsonb NOT NULL CHECK(jsonb_typeof(mapping)='object'),
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(campaign_id,header_key)
);
ALTER TABLE crm.monthly_campaign_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.monthly_campaign_report_revisions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.monthly_meta_binding ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.monthly_metric_mappings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE crm.monthly_campaign_reports,crm.monthly_campaign_report_revisions,crm.monthly_meta_binding,crm.monthly_metric_mappings FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION crm.c52_month_eligible(cid uuid, m date, as_of timestamptz)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path TO ''
AS $$
 WITH bounds AS (
  SELECT m::timestamp AT TIME ZONE 'Asia/Kolkata' AS lo,
  (m+interval '1 month')::timestamp AT TIME ZONE 'Asia/Kolkata' AS hi
 ), events AS (
  SELECT effective_at,new_status,lead(effective_at,1,as_of) OVER(ORDER BY effective_at,id) AS end_at
  FROM crm.campaign_events WHERE campaign_id=cid AND event_type='STATUS' AND effective_at<=as_of
 )
 SELECT EXISTS(SELECT 1 FROM events,bounds WHERE new_status='LIVE' AND effective_at<least(hi,as_of) AND end_at>greatest(lo,effective_at))
$$;
CREATE FUNCTION crm.c52_month_status(m date, submitted timestamptz, eligible boolean, as_of timestamptz)
RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path TO ''
AS $$
 SELECT CASE
 WHEN submitted IS NOT NULL THEN CASE WHEN submitted<((m+interval '1 month'+interval '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata') THEN 'Submitted on time' ELSE 'Submitted late' END
 WHEN NOT eligible THEN 'Not applicable'
 WHEN as_of>=((m+interval '1 month'+interval '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata') THEN 'Overdue'
 ELSE 'Pending' END
$$;
REVOKE ALL ON FUNCTION crm.c52_month_eligible(uuid,date,timestamptz),crm.c52_month_status(date,timestamptz,boolean,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_monthly_reports(p_hash text,p_target uuid,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE
 a uuid:=crm.actor(p_hash); u uuid:=a; target_roles crm.role[]; target_state text;
 rec crm.campaigns%ROWTYPE; report crm.monthly_campaign_reports%ROWTYPE;
 cid uuid; pid uuid; m date; range_end date; as_of timestamptz:=statement_timestamp();
 today date:=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
 open_at timestamptz; deadline_at timestamptz;
 offst integer; needle text; wanted text; result jsonb; audit_on boolean; write_ok boolean; eligible boolean;
 vals jsonb; source_data jsonb; ext text; weekly_bound text; monthly_bound text; bound text; hkey text;
 map jsonb; note text; ver integer; cnt numeric;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_action IS NULL OR p_action NOT IN ('list','detail','history','mapping','save') THEN
  RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
 END IF;
 audit_on:=coalesce((public.da_crm_me(p_hash)->>'auditMode')::boolean,false);
 IF p_target IS NOT NULL THEN
  PERFORM crm.require_admin(a);
  SELECT state INTO target_state FROM crm.profiles WHERE id=p_target;
  SELECT array_agg(role ORDER BY role) INTO target_roles FROM crm.roles WHERE user_id=p_target;
  IF p_action IN ('save','mapping') OR p_target=a OR target_state IS DISTINCT FROM 'ACTIVE' OR target_roles IS NULL
    OR NOT (target_roles <@ ARRAY['RM','PRIMARY_DEV','MAJOR_DEV']::crm.role[]) OR NOT (target_roles && ARRAY['PRIMARY_DEV','RM']::crm.role[]) THEN
   RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
  END IF;
  u:=p_target;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM')) THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 IF coalesce(p_data->>'month','') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 m:=((p_data->>'month')||'-01')::date;
 IF m<date '2000-01-01' OR m>date_trunc('month',today)::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 range_end:=(m+interval '1 month'-interval '1 day')::date;
 open_at:=(m+interval '1 month')::timestamp AT TIME ZONE 'Asia/Kolkata';
 deadline_at:=(m+interval '1 month'+interval '1 day')::timestamp AT TIME ZONE 'Asia/Kolkata';
 IF p_action='list' THEN
  offst:=coalesce((p_data->>'offset')::integer,0);needle:=coalesce(p_data->>'search','');wanted:=coalesce(p_data->>'status','');
  IF offst NOT BETWEEN 0 AND 1000000 OR length(needle)>200 OR wanted NOT IN ('','Submitted on time','Submitted late','Overdue','Pending','Not applicable') THEN
   RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
  END IF;
  WITH accessible AS MATERIALIZED (
   SELECT c.id AS campaign_id,k.display_name AS customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status AS campaign_status,
    c.first_live_at,r.version,r.first_submitted_at,crm.c52_month_eligible(c.id,m,as_of) AS eligible
   FROM crm.campaigns c JOIN crm.campaign_businesses b ON b.id=c.business_id
   JOIN crm.projects p ON p.id=c.project_id JOIN crm.customers k ON k.id=p.customer_id
   LEFT JOIN crm.monthly_campaign_reports r ON r.campaign_id=c.id AND r.reporting_month=m
   WHERE crm.c2_access(u,c.project_id,false)
     AND (r.version IS NOT NULL OR (c.first_live_at IS NOT NULL AND c.first_live_at<open_at))
     AND (needle='' OR strpos(lower(concat_ws(' ',k.display_name,b.name,c.name,c.platform)),lower(needle))>0)
  ), states AS MATERIALIZED (
   SELECT q.*,crm.c52_month_status(m,q.first_submitted_at,q.eligible,as_of) AS report_status FROM accessible q
  ), applicable AS (
   SELECT * FROM states WHERE report_status<>'Not applicable' OR wanted='Not applicable'
  ), page AS (
   SELECT * FROM applicable WHERE wanted='' OR report_status=wanted ORDER BY customer,business,campaign,campaign_id LIMIT 50 OFFSET offst
  )
  SELECT jsonb_build_object(
   'rows',coalesce((SELECT jsonb_agg(to_jsonb(p) ORDER BY p.customer,p.business,p.campaign,p.campaign_id) FROM page p),'[]'::jsonb),
   'total',(SELECT count(*) FROM applicable WHERE wanted='' OR report_status=wanted),
   'counts',(SELECT jsonb_build_object(
     'on_time',count(*) FILTER(WHERE report_status='Submitted on time'),
     'late',count(*) FILTER(WHERE report_status='Submitted late'),
     'overdue',count(*) FILTER(WHERE report_status='Overdue'),
     'pending',count(*) FILTER(WHERE report_status='Pending')) FROM states),
   'reminder',as_of>=deadline_at AND EXISTS(SELECT 1 FROM states WHERE report_status='Overdue'),
   'month',m,'range_end',range_end,'submission_opens',open_at,'deadline_exclusive',deadline_at,
   'today',today,'can_write',p_target IS NULL AND NOT audit_on AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=a AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV'))
  ) INTO result;
  RETURN result;
 END IF;
 cid:=(p_data->>'campaign_id')::uuid;
 SELECT * INTO rec FROM crm.campaigns WHERE id=cid;
 IF NOT FOUND OR NOT crm.c2_access(u,rec.project_id,false) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 write_ok:=p_target IS NULL AND NOT audit_on AND crm.c2_access(a,rec.project_id,true)
  AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=a AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV'));
 SELECT external_id INTO weekly_bound FROM crm.weekly_meta_binding WHERE campaign_id=cid;
 SELECT external_id INTO monthly_bound FROM crm.monthly_meta_binding WHERE campaign_id=cid;
 bound:=coalesce(weekly_bound,monthly_bound);
 eligible:=crm.c52_month_eligible(cid,m,as_of);
 SELECT * INTO report FROM crm.monthly_campaign_reports WHERE campaign_id=cid AND reporting_month=m;
 IF p_action='detail' THEN
  RETURN jsonb_build_object(
   'report',CASE WHEN report.version IS NOT NULL THEN to_jsonb(report) ELSE NULL END,
   'eligible',eligible,'range_start',m,'range_end',range_end,
   'status',crm.c52_month_status(m,report.first_submitted_at,eligible,as_of),
   'can_submit',write_ok AND as_of>=open_at AND (eligible OR report.version IS NOT NULL),
   'external_id',bound,'binding_conflict',weekly_bound IS NOT NULL AND monthly_bound IS NOT NULL AND weekly_bound<>monthly_bound,
   'platform',rec.platform,'today',today,'submission_opens',open_at,'deadline_exclusive',deadline_at);
 END IF;
 IF p_action='history' THEN
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.version DESC) FROM (
   SELECT version,snapshot,archived_at FROM crm.monthly_campaign_report_revisions
   WHERE campaign_id=cid AND reporting_month=m ORDER BY version DESC LIMIT 20) q),'[]'::jsonb);
 END IF;
 IF NOT write_ok OR as_of<open_at OR (NOT eligible AND report.version IS NULL) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='mapping' THEN
  IF rec.platform<>'META' THEN RAISE EXCEPTION 'META_ONLY' USING ERRCODE='22023'; END IF;
  hkey:=p_data->>'header_key'; IF hkey IS NULL OR hkey !~ '^[a-f0-9]{64}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT mapping INTO map FROM crm.monthly_metric_mappings WHERE campaign_id=cid AND header_key=hkey;
  RETURN jsonb_build_object('mapping',map,'external_id',bound,'binding_conflict',weekly_bound IS NOT NULL AND monthly_bound IS NOT NULL AND weekly_bound<>monthly_bound);
 END IF;
 pid:=rec.project_id;
 PERFORM 1 FROM crm.projects WHERE id=pid FOR UPDATE;
 SELECT * INTO rec FROM crm.campaigns WHERE id=cid AND project_id=pid FOR UPDATE;
 IF NOT FOUND OR NOT crm.c2_access(a,pid,true) OR coalesce((public.da_crm_me(p_hash)->>'auditMode')::boolean,false)
  OR NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=a AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV')) THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 SELECT * INTO report FROM crm.monthly_campaign_reports WHERE campaign_id=cid AND reporting_month=m FOR UPDATE;
 IF report.version IS NULL AND NOT crm.c52_month_eligible(cid,m,as_of) THEN RAISE EXCEPTION 'NOT_ELIGIBLE' USING ERRCODE='22023'; END IF;
 IF p_data->>'range_start' IS DISTINCT FROM m::text OR p_data->>'range_end' IS DISTINCT FROM range_end::text THEN RAISE EXCEPTION 'REPORT_DATE_MISMATCH' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p_data->'version') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 ver:=(p_data->>'version')::integer;
 IF ver IS DISTINCT FROM coalesce(report.version,0) THEN RAISE EXCEPTION 'STALE_REPORT' USING ERRCODE='40001'; END IF;
 vals:=crm.c51_metrics(p_data->'metrics');
 IF jsonb_typeof(vals->'budget') IS DISTINCT FROM 'number' OR jsonb_typeof(vals->'leads') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'REQUIRED_MANUAL_TOTALS' USING ERRCODE='22023'; END IF;
 IF jsonb_typeof(p_data->'confirmed_conversions') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_CONVERSIONS' USING ERRCODE='22023'; END IF;
 cnt:=(p_data->>'confirmed_conversions')::numeric;
 IF cnt<0 OR cnt>1000000000000 OR cnt<>trunc(cnt) THEN RAISE EXCEPTION 'INVALID_CONVERSIONS' USING ERRCODE='22023'; END IF;
 vals:=vals||jsonb_build_object('conversions',cnt,'conversion_basis','Developer confirmed monthly total');
 note:=coalesce(p_data->>'notes',''); IF length(note)>1500 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 source_data:=p_data->'source';
 IF jsonb_typeof(source_data) IS DISTINCT FROM 'object' OR octet_length(source_data::text)>6000 OR coalesce(source_data->>'kind','') NOT IN ('manual','meta_csv') THEN RAISE EXCEPTION 'INVALID_SOURCE' USING ERRCODE='22023'; END IF;
 IF source_data->>'kind'='manual' THEN source_data:=jsonb_build_object('kind','manual');
 ELSE
  IF rec.platform<>'META' THEN RAISE EXCEPTION 'META_ONLY' USING ERRCODE='22023'; END IF;
  ext:=source_data->>'external_id';hkey:=source_data->>'header_key';map:=source_data->'mapping';
  IF ext IS NULL OR ext !~ '^[0-9]{1,40}$' OR hkey IS NULL OR hkey !~ '^[a-f0-9]{64}$'
   OR NOT crm.c51_mapping_valid(map) OR map ?| ARRAY['leads','budget'] OR NOT(map ?| ARRAY['impressions','reach','clicks','spend'])
   OR source_data->>'start' IS DISTINCT FROM m::text OR source_data->>'end' IS DISTINCT FROM range_end::text
   OR source_data->>'currency' IS DISTINCT FROM 'INR' OR source_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN
   RAISE EXCEPTION 'INVALID_SOURCE' USING ERRCODE='22023';
  END IF;
  -- Never write to weekly binding or mappings.
  SELECT external_id INTO weekly_bound FROM crm.weekly_meta_binding WHERE campaign_id=cid;
  SELECT external_id INTO monthly_bound FROM crm.monthly_meta_binding WHERE campaign_id=cid;
  IF (weekly_bound IS NOT NULL AND weekly_bound<>ext) OR (monthly_bound IS NOT NULL AND monthly_bound<>ext) THEN
   RAISE EXCEPTION 'CAMPAIGN_ID_MISMATCH' USING ERRCODE='22023';
  END IF;
  IF monthly_bound IS NULL THEN
   INSERT INTO crm.monthly_meta_binding(campaign_id,external_id,bound_by) VALUES(cid,ext,a);
  END IF;
  source_data:=jsonb_build_object('kind','meta_csv','external_id',ext,'header_key',hkey,'mapping',map,'start',m,'end',range_end,'currency','INR','confirmed',true,
    'original',crm.c51_metrics((source_data->'original')-'budget'-'leads'-'refeed')-ARRAY['budget','leads','refeed','cpl']);
  INSERT INTO crm.monthly_metric_mappings(campaign_id,header_key,mapping,updated_by) VALUES(cid,hkey,map,a)
  ON CONFLICT(campaign_id,header_key) DO UPDATE SET mapping=excluded.mapping,updated_by=a,updated_at=clock_timestamp();
 END IF;
 IF nullif(p_data->>'customer_update_source','') IS NOT NULL THEN
  IF p_data->>'customer_update_source' NOT IN ('ADBRID_CRM','CUSTOMER_PERSONAL_CRM','GOOGLE_SHEET') THEN RAISE EXCEPTION 'INVALID_CUSTOMER_UPDATE_SOURCE' USING ERRCODE='22023'; END IF;
  source_data:=source_data||jsonb_build_object('customer_update_source',p_data->>'customer_update_source');
 END IF;
 IF report.version IS NOT NULL AND report.metrics=vals AND report.source=source_data AND report.notes=note THEN RETURN jsonb_build_object('version',report.version,'unchanged',true); END IF;
 IF report.version IS NULL THEN
  INSERT INTO crm.monthly_campaign_reports(campaign_id,reporting_month,range_start,range_end,metrics,source,notes,first_submitted_at,first_submitted_by,updated_at,updated_by,version)
  VALUES(cid,m,m,range_end,vals,source_data,note,clock_timestamp(),a,clock_timestamp(),a,1);
 ELSE
  INSERT INTO crm.monthly_campaign_report_revisions(campaign_id,reporting_month,version,snapshot) VALUES(cid,m,report.version,to_jsonb(report));
  UPDATE crm.monthly_campaign_reports SET metrics=vals,source=source_data,notes=note,updated_at=clock_timestamp(),updated_by=a,version=report.version+1
  WHERE campaign_id=cid AND reporting_month=m;
 END IF;
 INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(a,'MONTHLY_CAMPAIGN_REPORT_SAVED',cid,jsonb_build_object('month',m,'version',coalesce(report.version,0)+1,'source',source_data->>'kind'));
 RETURN jsonb_build_object('version',coalesce(report.version,0)+1,'unchanged',false);
END
$function$;
REVOKE ALL ON FUNCTION public.da_crm_monthly_reports(text,uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_monthly_reports(text,uuid,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';

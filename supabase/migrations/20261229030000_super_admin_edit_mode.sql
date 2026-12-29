BEGIN;
-- Edit Mode is opt-in for an actual Super Admin session only. No target impersonation.
ALTER TABLE crm.sessions ADD COLUMN IF NOT EXISTS super_edit_mode boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS crm.super_edit_mode_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 actor_id uuid NOT NULL,
 enabled boolean NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm.super_edit_mode_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE crm.super_edit_mode_events FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION crm.super_edit_active(p_hash text,u uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM crm.sessions s JOIN crm.profiles p ON p.id=s.user_id
 WHERE s.token_hash=p_hash AND s.user_id=u AND s.expires_at>now() AND NOT s.audit_mode AND s.super_edit_mode AND p.state='ACTIVE'
 AND EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role='SUPER_ADMIN'))
$$;
REVOKE ALL ON FUNCTION crm.super_edit_active(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.da_crm_super_edit_mode(p_hash text,p_action text,p_enabled boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); old_mode boolean;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='SUPER_ADMIN') OR crm.r7_mode(u) IS DISTINCT FROM 'ADMIN' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='read' THEN RETURN jsonb_build_object('enabled',crm.super_edit_active(p_hash,u)); END IF;
 IF p_action IS DISTINCT FROM 'set' OR p_enabled IS NULL THEN RAISE EXCEPTION 'INVALID MODE' USING ERRCODE='22023'; END IF;
 SELECT super_edit_mode INTO old_mode FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_enabled AND EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 UPDATE crm.sessions SET super_edit_mode=p_enabled WHERE token_hash=p_hash AND user_id=u;
 IF old_mode IS DISTINCT FROM p_enabled THEN INSERT INTO crm.super_edit_mode_events(actor_id,enabled) VALUES(u,p_enabled); END IF;
 RETURN jsonb_build_object('enabled',p_enabled);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_super_edit_mode(text,text,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_super_edit_mode(text,text,boolean) TO service_role;
CREATE OR REPLACE FUNCTION public.da_crm_project_review(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text:=crm.r7_mode(u); sid uuid; rid uuid; service crm.r4_services%ROWTYPE; v crm.r8_review_versions%ROWTYPE; out_data jsonb; off_n integer; act text; note text; rate text; source text; grp uuid; ver integer;
BEGIN
 IF mode IS NULL OR NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now())
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_action NOT IN ('services','list','submit','review','release','customer_decide')
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action NOT IN ('services','list') AND NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 off_n:=greatest(0,least(coalesce((p_data->>'offset')::integer,0),100000));
 IF p_action='services' THEN
  WITH scoped AS (
   SELECT s.id,c.display_name AS customer,c.business_name AS business,s.instance_label AS label,sc.service_key::text AS service_key,sc.label AS service_name,s.category,s.state,
   CASE WHEN s.state IN ('CLOSED','DISCONTINUED') THEN 'Permanently Closed'
    WHEN sc.service_key='meta_ads' THEN nullif(pp.meta_status::text,'')
    WHEN sc.service_key='google_ads' THEN nullif(pp.google_status::text,'')
    WHEN s.category='MAJOR' THEN CASE WHEN mode='CUSTOMER' THEN
       CASE WHEN mw.work_stage IN ('Requirement Collected','Website Design','Development','Testing','Final Delivery','Work in Progress','Website Development Completed','Website Delivered','Website Handed Over','Customer Revisions in Progress','Website Deployment','Website Testing','UI Design in Progress','Product & Service Integration','Website Development in Progress','Requirements Collected','Business Requirements Analysis','Workflow Planning','CRM Configuration','CRM Development','User Adoption & Training','Process Automation','Revenue Optimization','CRM Testing','CRM Delivered','CRM Handed Over','Business Information Collected','Business Account Setup','WhatsApp API Configuration','Meta Approval in Progress','Message Template Creation','Template Approval','Integration & Testing','WhatsApp API Live','Service Delivered','Requirements & Research','UI/UX Designing','App Development','App Testing','App Ready for Release','App Published','App Delivered','App Handed Over','Keyword Research','Competitor Analysis','Technical SEO Setup','Google Indexing Setup','Robots.txt Configuration','SEO Tools Integration','SEO Testing & Verification','SEO Active','SEO Project Closed','Business Profile Setup','Business Category Configuration','Business Verification','Local Keyword Research','Business Information Optimization','Website Integration','Business Profile Live') THEN mw.work_stage WHEN mw.work_stage IS NOT NULL THEN 'Work in Progress' END
       ELSE coalesce(mw.work_stage,CASE sc.service_key WHEN 'website' THEN mp.website_status::text WHEN 'crm' THEN mp.crm_status::text WHEN 'seo' THEN mp.seo_status::text WHEN 'app' THEN mp.app_status::text WHEN 'whatsapp_api' THEN mp.whatsapp_status::text END) END END AS stage,
   EXISTS(SELECT 1 FROM crm.r4_service_assignments a WHERE a.r4_service_id=s.id AND a.ended_at IS NULL AND a.role IN ('PRIMARY_DEV','MAJOR_DEV')) AS assigned
   FROM crm.r4_services s JOIN crm.customers c ON c.id=s.customer_id JOIN crm.service_catalog sc ON sc.id=s.catalog_service_id
   LEFT JOIN crm.primary_progress pp ON pp.project_id=s.project_id
   LEFT JOIN crm.major_progress mp ON mp.project_id=s.project_id
   LEFT JOIN crm.r4_major_work mw ON mw.r4_service_id=s.id
   WHERE crm.r7_can(u,s.customer_id,s.id)
    AND concat_ws(' ',c.display_name,c.business_name,s.instance_label) ILIKE '%'||coalesce(p_data->>'search','')||'%'
     ), filtered AS (
   SELECT * FROM scoped WHERE (coalesce(p_data->>'service_key','')='' OR service_key=p_data->>'service_key')
  ), grouped AS (
   SELECT service_key,service_name,stage,count(*) AS count FROM filtered GROUP BY service_key,service_name,stage
  ), paged AS (
   SELECT * FROM filtered WHERE NOT(p_data ? 'stage') OR coalesce(stage,'__NONE__')=p_data->>'stage'
   ORDER BY customer,id LIMIT 50 OFFSET off_n
  )
  SELECT CASE WHEN p_data->>'groups'='true' THEN (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.service_name,q.stage),'[]'::jsonb) FROM grouped q)
  ELSE (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.customer,q.id),'[]'::jsonb) FROM paged q) END INTO out_data;
  RETURN out_data;
 END IF;
 IF p_action='list' THEN
  sid:=nullif(p_data->>'service_id','')::uuid;
  SELECT coalesce(jsonb_agg(q.item ORDER BY q.submitted_at DESC,q.id),'[]'::jsonb) INTO out_data FROM (
   SELECT r.id,r.submitted_at, jsonb_build_object('id',r.id,'series_id',r.series_id,'version',r.version,'service_id',r.service_id,'title',r.title,'drive_url',r.drive_url,'kind',r.kind,'submitted_at',r.submitted_at,'customer_decision',r.customer_decision,'customer_note',r.customer_note,'customer_at',r.customer_at,'released_at',r.released_at,'latest',NOT EXISTS(SELECT 1 FROM crm.r8_review_versions z WHERE z.series_id=r.series_id AND z.version>r.version),'customer',c.display_name,'service',s.instance_label,'service_state',s.state)
   || CASE WHEN mode='CUSTOMER' THEN '{}'::jsonb ELSE jsonb_build_object('company_decision',r.company_decision,'rating',r.rating,'company_note',r.company_note,'submission_note',r.submission_note,'submitted_by',p.full_name,'reviewed_at',r.reviewed_at,'customer_source',r.customer_source,'customer_by',r.customer_by) END AS item
   FROM crm.r8_review_versions r JOIN crm.r4_services s ON s.id=r.service_id JOIN crm.customers c ON c.id=s.customer_id JOIN crm.profiles p ON p.id=r.submitted_by
   WHERE crm.r7_can(u,s.customer_id,s.id) AND (sid IS NULL OR s.id=sid)
    AND (mode<>'CUSTOMER' OR r.released_at IS NOT NULL)
    AND (coalesce(p_data->>'filter','all')='all' OR (mode<>'CUSTOMER' AND r.company_decision=p_data->>'filter') OR (p_data->>'filter'='CUSTOMER_PENDING' AND r.released_at IS NOT NULL AND r.customer_decision='PENDING'))
   ORDER BY r.submitted_at DESC,r.id LIMIT 50 OFFSET off_n
  ) q;
  RETURN out_data;
 END IF;
 IF p_action='submit' THEN
  sid:=(p_data->>'service_id')::uuid;
 ELSE
  rid:=(p_data->>'id')::uuid;
  SELECT service_id INTO sid FROM crm.r8_review_versions WHERE id=rid;
 END IF;
 SELECT * INTO service FROM crm.r4_services WHERE id=sid FOR UPDATE;
 IF NOT FOUND OR NOT crm.r7_can(u,service.customer_id,service.id) OR service.state IN ('CLOSED','DISCONTINUED','DRAFT')
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 note:=coalesce(p_data->>'note','');
 IF length(note)>1000 THEN RAISE EXCEPTION 'INVALID NOTE' USING ERRCODE='22023'; END IF;
 IF p_action='submit' THEN
  IF mode<>'DEV' AND NOT crm.super_edit_active(p_hash,u) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  grp:=gen_random_uuid();ver:=1;
  IF nullif(p_data->>'previous_id','') IS NOT NULL THEN
   SELECT * INTO v FROM crm.r8_review_versions WHERE id=(p_data->>'previous_id')::uuid AND service_id=sid;
   IF NOT FOUND OR v.company_decision='PENDING' OR EXISTS(SELECT 1 FROM crm.r8_review_versions WHERE series_id=v.series_id AND version>v.version)
   THEN RAISE EXCEPTION 'VERSION CHANGED' USING ERRCODE='40001'; END IF;
   grp:=v.series_id;ver:=v.version+1;
  END IF;
  INSERT INTO crm.r8_review_versions(service_id,series_id,version,title,drive_url,kind,submission_note,submitted_by)
  VALUES(sid,grp,ver,btrim(p_data->>'title'),p_data->>'drive_url',p_data->>'kind',note,u) RETURNING id INTO rid;
 ELSE
  SELECT * INTO v FROM crm.r8_review_versions WHERE id=rid FOR UPDATE;
  IF NOT FOUND OR EXISTS(SELECT 1 FROM crm.r8_review_versions WHERE series_id=v.series_id AND version>v.version)
  THEN RAISE EXCEPTION 'VERSION CHANGED' USING ERRCODE='40001'; END IF;
  act:=p_data->>'decision';
  IF p_action='review' THEN
   IF mode<>'ADMIN' OR v.company_decision<>'PENDING' OR act NOT IN ('APPROVED','CHANGES_REQUIRED') OR act IS NULL
   THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   rate:=p_data->>'rating';
   IF rate IS NULL OR rate NOT IN ('VERY POOR','POOR','AVERAGE','GOOD','EXCELLENT') THEN RAISE EXCEPTION 'INVALID RATING' USING ERRCODE='22023'; END IF;
   UPDATE crm.r8_review_versions SET company_decision=act,rating=rate,company_note=note,reviewed_by=u,reviewed_at=now() WHERE id=rid;
  ELSIF p_action='release' THEN
   IF mode<>'ADMIN' OR v.company_decision<>'APPROVED' OR v.released_at IS NOT NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   UPDATE crm.r8_review_versions SET released_at=now(),released_by=u WHERE id=rid;
  ELSIF p_action='customer_decide' THEN
   IF (mode NOT IN ('CUSTOMER','RM','DEV') AND NOT crm.super_edit_active(p_hash,u)) OR v.released_at IS NULL OR v.company_decision<>'APPROVED' OR v.customer_decision<>'PENDING' OR act NOT IN ('APPROVED','CHANGES_REQUIRED') OR act IS NULL
   THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   source:=CASE WHEN mode='CUSTOMER' THEN 'CUSTOMER' ELSE p_data->>'source' END;
   IF source IS NULL OR source NOT IN ('CUSTOMER','PHONE','WHATSAPP','EMAIL','OTHER') OR (mode<>'CUSTOMER' AND (source='CUSTOMER' OR length(btrim(note))=0)) THEN RAISE EXCEPTION 'INVALID SOURCE' USING ERRCODE='22023'; END IF;
   UPDATE crm.r8_review_versions SET customer_decision=act,customer_note=note,customer_by=u,customer_at=now(),customer_source=source WHERE id=rid;
  END IF;
 END IF;
 RETURN jsonb_build_object('id',rid);
END $$;
CREATE OR REPLACE FUNCTION public.da_crm_project_progress(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text:=crm.r7_mode(u); sid uuid; x crm.r9_service_snapshot%ROWTYPE; out_data jsonb;
 off_n integer:=0; wanted text; active_only boolean; note text; stage_choice text; project_result jsonb; field_key text; view_name text;
 write_ok boolean; can_write boolean; v_expected bigint; pgstate jsonb; key_text text; bucket_text text;
BEGIN
 IF mode IS NULL OR p_action IS NULL OR p_action NOT IN ('customer_catalog','customers','service_catalog','services','detail','save','history')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now())
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 write_ok:=EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode);
 IF p_action='save' AND NOT write_ok THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 off_n:=greatest(0,least(coalesce((p_data->>'offset')::integer,0),100000));
 active_only:=coalesce((p_data->>'active')::boolean,false);wanted:=coalesce(p_data->>'service_key','');
 IF p_action IN ('customers','customer_catalog') THEN
  IF mode NOT IN ('ADMIN','RM') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  WITH cs AS MATERIALIZED (
   SELECT c.id,c.display_name AS customer,c.business_name AS business,
    EXISTS(SELECT 1 FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text='OPERATIONAL') AS active,
    (SELECT p.id FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text<>'ARCHIVED' ORDER BY (p.state::text='OPERATIONAL') DESC,p.id LIMIT 1) AS project_id
   FROM crm.customers c WHERE crm.r7_can(u,c.id,NULL)
  ), memberships AS MATERIALIZED (
   SELECT m.* FROM crm.r9_customer_memberships m JOIN cs ON cs.id=m.customer_id WHERE NOT active_only OR m.active
  ), chosen AS (
   SELECT cs.* FROM cs WHERE (NOT active_only OR cs.active) AND (wanted='' OR EXISTS(SELECT 1 FROM memberships m WHERE m.customer_id=cs.id AND m.service_key=wanted))
   AND concat_ws(' ',cs.customer,cs.business) ILIKE '%'||coalesce(p_data->>'search','')||'%'
  ), cats AS (
   SELECT service_key,service_name,count(DISTINCT customer_id) AS count FROM memberships GROUP BY service_key,service_name
   UNION ALL SELECT sc.service_key::text,sc.label,0::bigint FROM crm.service_catalog sc WHERE mode='ADMIN' AND sc.active AND NOT EXISTS(SELECT 1 FROM memberships m WHERE m.service_key=sc.service_key::text)
  ), pg AS (
   SELECT c.id,c.customer,c.business,c.active,coalesce((SELECT m.project_id FROM memberships m WHERE m.customer_id=c.id AND m.service_key=wanted AND m.project_id IS NOT NULL ORDER BY m.active DESC,m.project_id LIMIT 1),c.project_id) AS project_id,
    coalesce((SELECT jsonb_agg(DISTINCT m.service_name) FROM memberships m WHERE m.customer_id=c.id),'[]'::jsonb) AS services
   FROM chosen c ORDER BY c.customer,c.id LIMIT 50 OFFSET off_n
  )
  SELECT CASE WHEN p_action='customer_catalog' THEN jsonb_build_object('total',(SELECT count(*) FROM chosen),'categories',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.service_name),'[]'::jsonb) FROM cats q))
   ELSE jsonb_build_object('total',(SELECT count(*) FROM chosen),'rows',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.customer,q.id),'[]'::jsonb) FROM pg q)) END INTO out_data;
  RETURN out_data;
 END IF;
 IF p_action IN ('services','service_catalog') THEN
  IF mode='CUSTOMER' AND p_data ? 'stage' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  WITH scoped AS MATERIALIZED (
   SELECT s.* FROM crm.r9_service_snapshot s WHERE crm.r7_can(u,s.customer_id,s.id)
    AND (coalesce(p_data->>'category','')='' OR s.category=p_data->>'category')
    AND (wanted='' OR s.service_key=wanted)
    AND concat_ws(' ',s.customer,s.business,s.service,s.project_code) ILIKE '%'||coalesce(p_data->>'search','')||'%'
  ), filtered AS (
   SELECT * FROM scoped WHERE (coalesce(p_data->>'bucket','')='' OR bucket=p_data->>'bucket')
   AND (NOT (p_data ? 'stage') OR coalesce(stage_label,'__NONE__')=p_data->>'stage')
  ), cats AS (
   SELECT service_key,service_name,category,count(*) AS count FROM scoped GROUP BY service_key,service_name,category
   UNION ALL SELECT sc.service_key::text,sc.label,sc.category::text,0::bigint FROM crm.service_catalog sc WHERE mode='ADMIN' AND sc.active AND (coalesce(p_data->>'category','')='' OR sc.category::text=p_data->>'category') AND (wanted='' OR sc.service_key::text=wanted) AND NOT EXISTS(SELECT 1 FROM scoped m WHERE m.service_key=sc.service_key::text)
  ), buckets AS (SELECT bucket,count(*) AS count FROM scoped GROUP BY bucket),
  stages AS (SELECT coalesce(stage_label,'__NONE__') AS stage,count(*) AS count FROM filtered GROUP BY stage_label),
  pg AS (SELECT * FROM filtered ORDER BY customer,id LIMIT 50 OFFSET off_n)
  SELECT CASE WHEN p_action='service_catalog' THEN jsonb_build_object('total',(SELECT count(*) FROM filtered),
   'categories',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.service_name),'[]'::jsonb) FROM cats q),
   'buckets',(SELECT coalesce(jsonb_agg(to_jsonb(q)),'[]'::jsonb) FROM buckets q),
   'stages',CASE WHEN mode='CUSTOMER' THEN '[]'::jsonb ELSE (SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.stage),'[]'::jsonb) FROM stages q) END)
   ELSE jsonb_build_object('total',(SELECT count(*) FROM filtered),'rows',
    (SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.id,'customer_id',q.customer_id,'project_id',q.project_id,'project_code',q.project_code,'customer',q.customer,'business',q.business,'label',q.service,'service_key',q.service_key,'service_name',q.service_name,'category',q.category,'state',q.service_state,'bucket',q.bucket,
    'stage',CASE WHEN mode='CUSTOMER' AND q.raw_stage IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm.r9_stage_labels WHERE value=q.raw_stage) THEN 'Work in Progress' ELSE q.stage_label END,
    'campaign_count',q.campaign_count,'campaign_live',q.campaign_live,'campaign_temporary',q.campaign_temporary,'campaign_permanent',q.campaign_permanent,
    'developer',CASE WHEN mode='CUSTOMER' THEN NULL ELSE q.developer END,'assigned_at',q.assigned_at) ORDER BY q.customer,q.id),'[]'::jsonb) FROM pg q)) END INTO out_data;
  RETURN out_data;
 END IF;
 sid:=(p_data->>'service_id')::uuid;
 IF p_action='save' THEN PERFORM 1 FROM crm.r4_services WHERE id=sid FOR UPDATE; END IF;
 SELECT * INTO x FROM crm.r9_service_snapshot WHERE id=sid;
 IF NOT FOUND OR NOT crm.r7_can(u,x.customer_id,x.id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 can_write:=write_ok AND (mode='DEV' OR crm.super_edit_active(p_hash,u)) AND x.service_state='ACTIVE'
 AND (mode='ADMIN' OR crm.r4_service_access(u,sid,lower(x.category)))
 AND (x.family NOT IN ('meta_ads','google_ads') OR (x.project_id IS NOT NULL AND x.project_state='OPERATIONAL'
 AND NOT EXISTS(SELECT 1 FROM crm.r4_services z JOIN crm.service_catalog c ON c.id=z.catalog_service_id WHERE z.project_id=x.project_id AND c.service_key=x.service_key AND z.id<>sid AND z.state='ACTIVE')
 AND (mode='ADMIN' OR EXISTS(SELECT 1 FROM crm.project_assignments a WHERE a.project_id=x.project_id AND a.role='PRIMARY_DEV' AND a.ended_at IS NULL AND a.assignee_id=u))
 AND x.bucket NOT IN ('LIVE','TEMPORARILY_CLOSED','PERMANENTLY_CLOSED','ON_HOLD','STATUS_UNVERIFIED')));
 IF p_action='detail' THEN
  RETURN jsonb_build_object('service_id',x.id,'label',x.service,'customer',x.customer,'business',x.business,'project_id',x.project_id,'project_code',x.project_code,
   'category',x.category,'state',x.service_state,'bucket',x.bucket,'stage',CASE WHEN mode='CUSTOMER' AND x.raw_stage IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm.r9_stage_labels WHERE value=x.raw_stage) THEN 'Work in Progress' ELSE x.stage_label END,
   'raw_stage',CASE WHEN mode='CUSTOMER' THEN NULL ELSE x.raw_stage END,'version',x.stage_version,'assign_date',x.assigned_at,'can_update',can_write,
   'choices',CASE WHEN can_write THEN (SELECT coalesce(jsonb_agg(jsonb_build_object('value',v.value,'label',v.label) ORDER BY v.sort_order),'[]'::jsonb) FROM crm.r9_stage_choices v WHERE v.family=x.family AND (x.family NOT IN ('meta_ads','google_ads') OR EXISTS(SELECT 1 FROM crm.dropdown_options d WHERE d.field_group=CASE x.family WHEN 'meta_ads' THEN 'meta_status' ELSE 'google_status' END AND d.label=v.value AND d.active))) ELSE '[]'::jsonb END);
 END IF;
 IF p_action='history' THEN
  SELECT coalesce(jsonb_agg(q.item ORDER BY q.id DESC),'[]'::jsonb) INTO out_data FROM (
   SELECT e.id,jsonb_build_object('id',e.id,'stage',coalesce(l.label,CASE WHEN mode='CUSTOMER' THEN 'Work in Progress' ELSE e.stage END),'created_at',e.created_at)
   || CASE WHEN mode='CUSTOMER' THEN '{}'::jsonb ELSE jsonb_build_object('actor',p.full_name,'source',e.source,'note',e.note,'previous_stage',crm.r9_label(e.previous_stage)) END AS item
   FROM crm.r9_stage_events e LEFT JOIN crm.r9_stage_labels l ON l.value=e.stage LEFT JOIN crm.profiles p ON p.id=e.actor_id WHERE e.service_id=sid ORDER BY e.id DESC LIMIT 50 OFFSET off_n
  ) q;
  RETURN out_data;
 END IF;
 IF NOT can_write THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 v_expected:=(p_data->>'version')::bigint;stage_choice:=p_data->>'stage';note:=coalesce(p_data->>'note','');
 IF v_expected IS DISTINCT FROM x.stage_version THEN RAISE EXCEPTION 'VERSION CHANGED' USING ERRCODE='40001'; END IF;
 IF length(note)>1000 OR stage_choice IS NULL OR NOT EXISTS(SELECT 1 FROM crm.r9_stage_choices WHERE family=x.family AND value=stage_choice)
 THEN RAISE EXCEPTION 'INVALID STAGE' USING ERRCODE='22023'; END IF;
 IF stage_choice IS NOT DISTINCT FROM x.raw_stage THEN RAISE EXCEPTION 'CHOOSE A DIFFERENT STAGE' USING ERRCODE='22023'; END IF;
 PERFORM set_config('adbird.r9_actor',u::text,true);PERFORM set_config('adbird.r9_source',CASE WHEN crm.super_edit_active(p_hash,u) THEN 'SUPER_ADMIN_EDIT' ELSE 'QUICK_UPDATE' END,true);PERFORM set_config('adbird.r9_note',note,true);
 IF x.family IN ('meta_ads','google_ads') THEN
  field_key:=CASE x.family WHEN 'meta_ads' THEN 'meta_status' ELSE 'google_status' END;
  IF NOT EXISTS(SELECT 1 FROM crm.dropdown_options WHERE field_group=field_key AND label=stage_choice AND active)
   OR stage_choice IN ('META ADS IS LIVE','GOOGLE ADS IS LIVE','META ADS TEMPORARILY CLOSED','GOOGLE ADS TEMPORARILY CLOSED','META ADS PERMANENTLY CLOSED','GOOGLE ADS PERMANENTLY CLOSED')
  THEN RAISE EXCEPTION 'INVALID STAGE' USING ERRCODE='22023'; END IF;
  -- All operational launch/hold/restart/closure decisions stay with the existing guarded workflow.
  view_name:=CASE mode WHEN 'ADMIN' THEN 'payment' ELSE 'primary' END;
  project_result:=public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',x.project_id,'view',view_name));
  IF (project_result->>'version')::bigint IS DISTINCT FROM v_expected OR (project_result->'payment_v2'->>'held')::boolean IS TRUE
   OR project_result->'primary'->>field_key IN ('META ADS IS LIVE','GOOGLE ADS IS LIVE')
  THEN RAISE EXCEPTION 'USE EXISTING CAMPAIGN OR PAYMENT WORKFLOW' USING ERRCODE='40001'; END IF;
  PERFORM public.da_crm_lifecycle_v2(p_hash,'progress',jsonb_build_object('id',x.project_id,'version',v_expected,'view',view_name,'field',field_key,'value',stage_choice));
 ELSIF x.category='MAJOR' THEN
  -- Existing R5 mutation retains scoped permissions, existing design/URL fields and audit.
  PERFORM public.da_crm_r5_operations(p_hash,'major_work_save',jsonb_build_object('r4_service_id',sid,'work_stage',stage_choice,'idempotency_key',gen_random_uuid()::text));
 ELSE
  INSERT INTO crm.r9_extra_progress(service_id,stage,updated_by) VALUES(sid,stage_choice,u)
  ON CONFLICT(service_id) DO UPDATE SET stage=EXCLUDED.stage,updated_by=u,updated_at=now(),version=crm.r9_extra_progress.version+1;
 END IF;
 PERFORM set_config('adbird.r9_actor','',true);PERFORM set_config('adbird.r9_source','',true);PERFORM set_config('adbird.r9_note','',true);
 IF NOT EXISTS(SELECT 1 FROM crm.r9_service_snapshot WHERE id=sid AND raw_stage=stage_choice) THEN RAISE EXCEPTION 'STAGE SAVE DID NOT MATCH' USING ERRCODE='40001'; END IF;
 RETURN jsonb_build_object('saved',true,'id',sid);
END $$;
CREATE OR REPLACE FUNCTION public.da_crm_r5_operations(p_hash text,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text:=crm.r7_mode(u);
BEGIN
 IF mode IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF crm.super_edit_active(p_hash,u) THEN
  RETURN public.da_crm_r5_operations_role_split_impl(p_hash,p_action,p_data);
 END IF;
 IF p_action IN ('primary_work_save','creative_save','creative_edit','creative_delete','campaign_cycle_select') AND mode<>'DEV' THEN RAISE EXCEPTION 'DEVELOPER EXECUTION ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='creative_approve' AND mode<>'ADMIN' THEN RAISE EXCEPTION 'MANAGEMENT APPROVAL ONLY' USING ERRCODE='42501'; END IF;
 IF p_action IN ('note_add','note_edit') AND (mode<>'RM' OR (p_action='note_add' AND coalesce(p_data->>'note_channel','')<>'RM')) THEN RAISE EXCEPTION 'RM NOTES ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='note_edit' AND NOT EXISTS(SELECT 1 FROM crm.r4_service_notes n WHERE n.id=(p_data->>'note_id')::uuid AND n.note_channel='RM' AND n.author_id=u) THEN RAISE EXCEPTION 'RM NOTES ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='major_work_save' THEN
  IF mode='ADMIN' THEN
   IF coalesce(p_data->>'design_approval','') NOT IN ('PENDING','APPROVED','CHANGES_REQUIRED') OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('r4_service_id','design_approval','idempotency_key')) THEN RAISE EXCEPTION 'MANAGEMENT APPROVAL ONLY' USING ERRCODE='42501'; END IF;
  ELSIF mode<>'DEV' OR p_data ? 'design_approval' THEN RAISE EXCEPTION 'DEVELOPER STAGE ONLY' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN public.da_crm_r5_operations_role_split_impl(p_hash,p_action,p_data);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_r5_operations(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r5_operations(text,text,jsonb) TO service_role;


COMMIT;

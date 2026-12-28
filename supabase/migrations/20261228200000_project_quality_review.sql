BEGIN;
CREATE TABLE IF NOT EXISTS crm.r8_review_versions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
 series_id uuid NOT NULL,
 version integer NOT NULL CHECK(version>0),
 title text NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 120),
 drive_url text NOT NULL CHECK(length(drive_url)<=1000 AND drive_url ~ '^https://drive[.]google[.]com/file/d/[A-Za-z0-9_-]+/view([?]resourcekey=[A-Za-z0-9_-]+)?$'),
 kind text NOT NULL CHECK(kind IN ('VIDEO','IMAGE','DOC','OTHER')),
 submission_note text NOT NULL DEFAULT '' CHECK(length(submission_note)<=1000),
 submitted_by uuid NOT NULL REFERENCES crm.profiles(id),
 submitted_at timestamptz NOT NULL DEFAULT now(),
 company_decision text NOT NULL DEFAULT 'PENDING' CHECK(company_decision IN ('PENDING','APPROVED','CHANGES_REQUIRED')),
 rating text CHECK(rating IN ('VERY POOR','POOR','AVERAGE','GOOD','EXCELLENT')),
 company_note text CHECK(length(company_note)<=1000),
 reviewed_by uuid REFERENCES crm.profiles(id), reviewed_at timestamptz,
 released_at timestamptz, released_by uuid REFERENCES crm.profiles(id),
 customer_decision text NOT NULL DEFAULT 'PENDING' CHECK(customer_decision IN ('PENDING','APPROVED','CHANGES_REQUIRED')),
 customer_note text CHECK(length(customer_note)<=1000),
 customer_by uuid REFERENCES crm.profiles(id), customer_at timestamptz,
 customer_source text CHECK(customer_source IN ('CUSTOMER','PHONE','WHATSAPP','EMAIL','OTHER')),
 UNIQUE(series_id,version)
);
CREATE INDEX IF NOT EXISTS r8_reviews_service_idx ON crm.r8_review_versions(service_id,submitted_at DESC);
ALTER TABLE crm.r8_review_versions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r8_review_versions FROM PUBLIC,anon,authenticated;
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
  IF mode NOT IN ('ADMIN','DEV') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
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
   IF mode NOT IN ('ADMIN','RM') OR v.company_decision<>'PENDING' OR act NOT IN ('APPROVED','CHANGES_REQUIRED') OR act IS NULL
   THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   rate:=p_data->>'rating';
   IF rate IS NULL OR rate NOT IN ('VERY POOR','POOR','AVERAGE','GOOD','EXCELLENT') THEN RAISE EXCEPTION 'INVALID RATING' USING ERRCODE='22023'; END IF;
   UPDATE crm.r8_review_versions SET company_decision=act,rating=rate,company_note=note,reviewed_by=u,reviewed_at=now() WHERE id=rid;
  ELSIF p_action='release' THEN
   IF mode NOT IN ('ADMIN','DEV','RM') OR v.company_decision<>'APPROVED' OR v.released_at IS NOT NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   UPDATE crm.r8_review_versions SET released_at=now(),released_by=u WHERE id=rid;
  ELSIF p_action='customer_decide' THEN
   IF mode NOT IN ('CUSTOMER','ADMIN','DEV') OR v.released_at IS NULL OR v.company_decision<>'APPROVED' OR v.customer_decision<>'PENDING' OR act NOT IN ('APPROVED','CHANGES_REQUIRED') OR act IS NULL
   THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   source:=CASE WHEN mode='CUSTOMER' THEN 'CUSTOMER' ELSE p_data->>'source' END;
   IF source IS NULL OR source NOT IN ('CUSTOMER','PHONE','WHATSAPP','EMAIL','OTHER') OR (mode<>'CUSTOMER' AND (source='CUSTOMER' OR length(btrim(note))=0)) THEN RAISE EXCEPTION 'INVALID SOURCE' USING ERRCODE='22023'; END IF;
   UPDATE crm.r8_review_versions SET customer_decision=act,customer_note=note,customer_by=u,customer_at=now(),customer_source=source WHERE id=rid;
  END IF;
 END IF;
 RETURN jsonb_build_object('id',rid);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_project_review(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_project_review(text,text,jsonb) TO service_role;
COMMIT;

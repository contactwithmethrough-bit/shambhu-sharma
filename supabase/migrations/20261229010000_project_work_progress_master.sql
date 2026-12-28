BEGIN;
CREATE TABLE IF NOT EXISTS crm.r9_stage_choices (
 family text NOT NULL, value text NOT NULL, label text NOT NULL, sort_order integer NOT NULL,
 PRIMARY KEY(family,value)
);
CREATE TABLE IF NOT EXISTS crm.r9_stage_labels (value text PRIMARY KEY,label text NOT NULL);
CREATE TABLE IF NOT EXISTS crm.r9_extra_progress (
 service_id uuid PRIMARY KEY REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
 stage text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(), updated_by uuid NOT NULL REFERENCES crm.profiles(id), version bigint NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS crm.r9_stage_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 service_id uuid NOT NULL REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
 stage text NOT NULL, previous_stage text, actor_id uuid REFERENCES crm.profiles(id), source text NOT NULL,
 note text NOT NULL DEFAULT '' CHECK(length(note)<=1000), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS r9_stage_events_service_idx ON crm.r9_stage_events(service_id,id DESC);
ALTER TABLE crm.r9_stage_choices ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r9_stage_labels ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r9_extra_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r9_stage_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r9_stage_choices,crm.r9_stage_labels,crm.r9_extra_progress,crm.r9_stage_events FROM PUBLIC,anon,authenticated;
INSERT INTO crm.r9_stage_choices(family,value,label,sort_order) VALUES
('website','Requirement Collected','Requirements Collected',1),
('website','Website Design','UI Designing',2),
('website','Development','Website Development',3),
('website','Product & Service Integration','Product & Service Integration',4),
('website','Testing','Website Testing',5),
('website','Website Deployment','Website Deployment',6),
('website','Website Development Completed','Website Completed',7),
('website','Final Delivery','Website Delivered',8),
('website','Customer Revisions in Progress','Customer Revisions in Progress',9),
('website','Website Handed Over','Website Handed Over',10),
('website','Work Not Started','Work Not Started',11),
('website','Work in Progress','Work in Progress',12),
('website','Awaiting Customer Response','Awaiting Customer Response',13),
('website','Awaiting Customer Approval','Awaiting Customer Approval',14),
('website','Work On Hold – Payment Pending','Work On Hold – Payment Pending',15),
('website','Issue Under Review','Issue Under Review',16),
('website','Project Completed','Project Completed',17),
('website','Project Handed Over','Project Handed Over',18),
('crm','Business Requirements Analysis','Business Requirements Analysis',1),
('crm','Workflow Planning','Workflow Planning',2),
('crm','CRM Configuration','CRM Configuration',3),
('crm','CRM Development','CRM Development',4),
('crm','User Adoption & Training','User Adoption & Training',5),
('crm','Process Automation','Process Automation',6),
('crm','Revenue Optimization','Revenue Optimization',7),
('crm','CRM Testing','CRM Testing',8),
('crm','CRM Delivered','CRM Delivered',9),
('crm','CRM Handed Over','CRM Handed Over',10),
('crm','Work Not Started','Work Not Started',11),
('crm','Work in Progress','Work in Progress',12),
('crm','Awaiting Customer Response','Awaiting Customer Response',13),
('crm','Awaiting Customer Approval','Awaiting Customer Approval',14),
('crm','Work On Hold – Payment Pending','Work On Hold – Payment Pending',15),
('crm','Issue Under Review','Issue Under Review',16),
('crm','Project Completed','Project Completed',17),
('crm','Project Handed Over','Project Handed Over',18),
('whatsapp_api','Business Information Collected','Business Information Collected',1),
('whatsapp_api','Business Account Setup','Business Account Setup',2),
('whatsapp_api','WhatsApp API Configuration','WhatsApp API Configuration',3),
('whatsapp_api','Meta Approval in Progress','Meta Approval in Progress',4),
('whatsapp_api','Message Template Creation','Message Template Creation',5),
('whatsapp_api','Template Approval','Template Approval',6),
('whatsapp_api','Integration & Testing','Integration & Testing',7),
('whatsapp_api','WhatsApp API Live','WhatsApp API Live',8),
('whatsapp_api','Service Delivered','Service Delivered',9),
('whatsapp_api','Work Not Started','Work Not Started',10),
('whatsapp_api','Work in Progress','Work in Progress',11),
('whatsapp_api','Awaiting Customer Response','Awaiting Customer Response',12),
('whatsapp_api','Awaiting Customer Approval','Awaiting Customer Approval',13),
('whatsapp_api','Work On Hold – Payment Pending','Work On Hold – Payment Pending',14),
('whatsapp_api','Issue Under Review','Issue Under Review',15),
('whatsapp_api','Project Completed','Project Completed',16),
('whatsapp_api','Project Handed Over','Project Handed Over',17),
('app','Requirements & Research','Requirements & Research',1),
('app','UI/UX Designing','UI/UX Designing',2),
('app','App Development','App Development',3),
('app','Integration & Testing','Integration & Testing',4),
('app','App Testing','App Testing',5),
('app','App Ready for Release','App Ready for Release',6),
('app','App Published','App Published',7),
('app','App Delivered','App Delivered',8),
('app','App Handed Over','App Handed Over',9),
('app','Work Not Started','Work Not Started',10),
('app','Work in Progress','Work in Progress',11),
('app','Awaiting Customer Response','Awaiting Customer Response',12),
('app','Awaiting Customer Approval','Awaiting Customer Approval',13),
('app','Work On Hold – Payment Pending','Work On Hold – Payment Pending',14),
('app','Issue Under Review','Issue Under Review',15),
('app','Project Completed','Project Completed',16),
('app','Project Handed Over','Project Handed Over',17),
('seo','Keyword Research','Keyword Research',1),
('seo','Competitor Analysis','Competitor Analysis',2),
('seo','Technical SEO Setup','Technical SEO Setup',3),
('seo','Google Indexing Setup','Google Indexing Setup',4),
('seo','Robots.txt Configuration','Robots.txt Configuration',5),
('seo','SEO Tools Integration','SEO Tools Integration',6),
('seo','SEO Testing & Verification','SEO Testing & Verification',7),
('seo','SEO Active','SEO Active',8),
('seo','SEO Project Closed','SEO Project Closed',9),
('seo','Work Not Started','Work Not Started',10),
('seo','Work in Progress','Work in Progress',11),
('seo','Awaiting Customer Response','Awaiting Customer Response',12),
('seo','Awaiting Customer Approval','Awaiting Customer Approval',13),
('seo','Work On Hold – Payment Pending','Work On Hold – Payment Pending',14),
('seo','Issue Under Review','Issue Under Review',15),
('seo','Project Completed','Project Completed',16),
('seo','Project Handed Over','Project Handed Over',17),
('gmb','Business Profile Setup','Business Profile Setup',1),
('gmb','Business Category Configuration','Business Category Configuration',2),
('gmb','Business Verification','Business Verification',3),
('gmb','Local Keyword Research','Local Keyword Research',4),
('gmb','Business Information Optimization','Business Information Optimization',5),
('gmb','Website Integration','Website Integration',6),
('gmb','Business Profile Live','Business Profile Live',7),
('gmb','Work Not Started','Work Not Started',8),
('gmb','Work in Progress','Work in Progress',9),
('gmb','Awaiting Customer Response','Awaiting Customer Response',10),
('gmb','Awaiting Customer Approval','Awaiting Customer Approval',11),
('gmb','Work On Hold – Payment Pending','Work On Hold – Payment Pending',12),
('gmb','Issue Under Review','Issue Under Review',13),
('gmb','Project Completed','Project Completed',14),
('gmb','Project Handed Over','Project Handed Over',15),
('social','Business Information Collected','Business Information Collected',1),
('social','Social Media Audit','Social Media Audit',2),
('social','Content Strategy Planning','Content Strategy Planning',3),
('social','Content Calendar Prepared','Content Calendar Prepared',4),
('social','Content Creation','Content Creation',5),
('social','Content Awaiting Approval','Content Awaiting Approval',6),
('social','Content Approved','Content Approved',7),
('social','Content Scheduled','Content Scheduled',8),
('social','Content Published','Content Published',9),
('social','Social Media Management Active','Social Media Management Active',10),
('social','Work Not Started','Work Not Started',11),
('social','Work in Progress','Work in Progress',12),
('social','Awaiting Customer Response','Awaiting Customer Response',13),
('social','Awaiting Customer Approval','Awaiting Customer Approval',14),
('social','Work On Hold – Payment Pending','Work On Hold – Payment Pending',15),
('social','Issue Under Review','Issue Under Review',16),
('social','Project Completed','Project Completed',17),
('social','Project Handed Over','Project Handed Over',18),
('other','Work Not Started','Work Not Started',1),
('other','Work in Progress','Work in Progress',2),
('other','Awaiting Customer Response','Awaiting Customer Response',3),
('other','Awaiting Customer Approval','Awaiting Customer Approval',4),
('other','Work On Hold – Payment Pending','Work On Hold – Payment Pending',5),
('other','Issue Under Review','Issue Under Review',6),
('other','Project Completed','Project Completed',7),
('other','Project Handed Over','Project Handed Over',8),
('meta_ads','I HAVE CALLED THE CUSTOMER','Customer Consultation Completed',1),
('meta_ads','ALL DATA COLLECTED','Business Information Collected',2),
('meta_ads','SCRIPT GENERATED FOR META AD','Script Prepared',3),
('meta_ads','SEND SCRIPT AUDIO TO CUSTOMER FOR META AD','Script Awaiting Approval',4),
('meta_ads','VIDEO MAKING FOR META AD','Video Production in Progress',5),
('meta_ads','VIDEO SEND TO CUSTOMER FOR META AD','Video Awaiting Approval',6),
('meta_ads','PAGE CREATED FOR META AD','Social Media Page Created',7),
('meta_ads','UNDER MATURITY FOR META AD','Account Preparation in Progress',8),
('meta_ads','READY TO RUN CAMPAIGN FOR META AD','Campaign Ready to Launch',9),
('meta_ads','PROJECT HANDOVER FOR META AD','Project Handed Over',10),
('meta_ads','DELAY FROM CUSTOMER SIDE','Awaiting Customer Response',11),
('meta_ads','IN PROGRESS','Work in Progress',12),
('meta_ads','FACING ISSUE WITH THE PROJECT','Issue Under Review',13),
('meta_ads','PROJECT WORK HOLD BECAUSE WEBSITE IS UNDER DEVELOPMENT','Awaiting Website Completion',14),
('google_ads','I HAVE CALLED THE CUSTOMER','Customer Consultation Completed',1),
('google_ads','DELAY FROM CUSTOMER SIDE','Awaiting Customer Response',2),
('google_ads','ACCOUNT CREATION FOR GOOGLE AD','Google Ads Account Setup',3),
('google_ads','CHOOSE CAMPAIGN GOAL FOR GOOGLE AD','Campaign Strategy Planning',4),
('google_ads','AD CONTENT CREATION FOR GOOGLE AD','Ad Content Creation',5),
('google_ads','VIDEO SEND TO CUTOMER FOR GOOGLE AD','Video Awaiting Approval',6),
('google_ads','AUDIENCE AND KEYWORDS RESEARCH FOR GOOGLE AD','Audience & Keyword Research',7),
('google_ads','READY TO RUN GOOGLE ADS','Campaign Ready to Launch',8),
('google_ads','GOOGLE ADS HANDOVER','Project Handed Over',9)
ON CONFLICT(family,value) DO UPDATE SET label=EXCLUDED.label,sort_order=EXCLUDED.sort_order;
INSERT INTO crm.r9_stage_labels(value,label) VALUES
('I HAVE CALLED THE CUSTOMER','Customer Consultation Completed'),
('ALL DATA COLLECTED','Business Information Collected'),
('SCRIPT GENERATED FOR META AD','Script Prepared'),
('SEND SCRIPT AUDIO TO CUSTOMER FOR META AD','Script Awaiting Approval'),
('VIDEO MAKING FOR META AD','Video Production in Progress'),
('VIDEO SEND TO CUSTOMER FOR META AD','Video Awaiting Approval'),
('VIDEO APPROVED FROM CUSTOMER SIDE FOR META AD','Video Approved'),
('PAGE CREATED FOR META AD','Social Media Page Created'),
('UNDER MATURITY FOR META AD','Account Preparation in Progress'),
('READY TO RUN CAMPAIGN FOR META AD','Campaign Ready to Launch'),
('META ADS IS LIVE','Campaign Live'),
('PROJECT HANDOVER FOR META AD','Project Handed Over'),
('META ADS TEMPORARILY CLOSED','Campaign Temporarily Paused'),
('META ADS PERMANENTLY CLOSED','Campaign Permanently Closed'),
('DELAY FROM CUSTOMER SIDE','Awaiting Customer Response'),
('IN PROGRESS','Work in Progress'),
('FACING ISSUE WITH THE PROJECT','Issue Under Review'),
('PROJECT WORK HOLD BECAUSE WEBSITE IS UNDER DEVELOPMENT','Awaiting Website Completion'),
('ACCOUNT CREATION FOR GOOGLE AD','Google Ads Account Setup'),
('CHOOSE CAMPAIGN GOAL FOR GOOGLE AD','Campaign Strategy Planning'),
('AD CONTENT CREATION FOR GOOGLE AD','Ad Content Creation'),
('VIDEO SEND TO CUTOMER FOR GOOGLE AD','Video Awaiting Approval'),
('VIDEO APPROVED FROM CUSTOMER SIDE FOR GOOGLE AD','Video Approved'),
('AUDIENCE AND KEYWORDS RESEARCH FOR GOOGLE AD','Audience & Keyword Research'),
('READY TO RUN GOOGLE ADS','Campaign Ready to Launch'),
('GOOGLE ADS IS LIVE','Campaign Live'),
('GOOGLE ADS HANDOVER','Project Handed Over'),
('GOOGLE ADS TEMPORARILY CLOSED','Campaign Temporarily Paused'),
('GOOGLE ADS PERMANENTLY CLOSED','Campaign Permanently Closed'),
('WEBSIE IS DELIVERED','Website Delivered'),
('WORK IN PENDING','Work Pending'),
('UI DESIGNING FOR WEBSITE','UI Designing'),
('LAY OUT DESIGNING WITH CODE FOR WEBSITE','Website Development'),
('PRODUCT AND SERVICESS LISTING FOR WEBSITE','Product & Service Integration'),
('PRODUCTION LIVE ON VPS FOR WEBSITE','Website Deployment'),
('WEBSITE COMPLETED','Website Completed'),
('WEBSITE IS UNDER IMPROVEMENT ACCORDING TO CUSTOMER','Customer Revisions in Progress'),
('WEBSITE HANDOVER','Website Handed Over'),
('WORK PAUSED BECAUSE OF REST PAYMENT','Work On Hold – Payment Pending'),
('DELIVERY IS HOLD BECAUSE OF REST PAYMENT','Delivery On Hold – Payment Pending'),
('DEVELOPMENT PAUSED BECAUSE OF REST PAYMENT','Development On Hold – Payment Pending'),
('KEYWORD RESEARCH IN SEO','Keyword Research'),
('COMPETITOR BUSINESS DATA ANALYSIS ON GOOGLE IN SEO','Competitor Analysis'),
('GOOGLE CRAWL SETUP IN SEO','Google Indexing Setup'),
('ROBOT. TXT FILE SETUP IN SEO','Robots.txt Configuration'),
('EXTERNAL TOOL INTERGATION IN SEO','SEO Tools Integration'),
('SEO TESTING AND LIVE','SEO Testing & Verification'),
('SEO PROJECT CLOSED','SEO Project Closed'),
('CREATE OR CLAIM PROFILE FOR GMB','Business Profile Setup'),
('ADD BUSINESS CATEGORY GMB','Business Category Configuration'),
('BUSINESS ADDRESS VERIFICATION FOR GMB','Business Verification'),
('COMPETITOR KEYWORDS RESEARCH FOR GMB LOCAL SEO','Local Keyword Research'),
('AD BUSINESS WEBSITE DATA FOR GMB','Business Website Information'),
('FINALISED AND LIVE GMB','Business Profile Live'),
('DATA COLLECTED FOR WHATSAPP API','Business Information Collected'),
('DATA TAKER WHATSAPP API','Business Information Gathering'),
('WHATSAPP ACCOUNT SETUP WHATSAPP API','Business Account Setup'),
('META MANAGER AP WHATSAPP APPROVEL','Meta Approval in Progress'),
('TEMPLATE CREATION WHATSAPP API','Message Template Creation'),
('WHATSAPP API SETUP COMPLETED AND DELIVERED','WhatsApp API Delivered'),
('CUSTOMER UNDERSTANDING CRM','Business Requirements Analysis'),
('PROCESS VISIBILLITY CRM','Workflow Planning'),
('ADOPTION CRM','User Adoption & Training'),
('AUTOMATION CRM','Process Automation'),
('REVENUE OPTIMIZATION','Revenue Optimization'),
('CRM COMPLETED AND DELIVERED','CRM Delivered'),
('PLANNING AND RESEARCH APP DEVELOPMENT','Requirements & Research'),
('DESIGN APP DEVELOPMENT','UI/UX Designing'),
('DEVELOPMENT','App Development'),
('TESTING APP DEVELOPMENT','App Testing'),
('APP DEVELOPMENT AND RELEASE','App Published'),
('APP DELIVERED','App Delivered'),
('HANDOVER','Project Handed Over'),
('WANT REVIEW','Request Quality Review'),
('Requirement Collected','Requirements Collected'),
('Website Design','UI Designing'),
('Development','Website Development'),
('Product & Service Integration','Product & Service Integration'),
('Testing','Website Testing'),
('Website Deployment','Website Deployment'),
('Website Development Completed','Website Completed'),
('Final Delivery','Website Delivered'),
('Customer Revisions in Progress','Customer Revisions in Progress'),
('Website Handed Over','Website Handed Over'),
('Work Not Started','Work Not Started'),
('Work in Progress','Work in Progress'),
('Awaiting Customer Response','Awaiting Customer Response'),
('Awaiting Customer Approval','Awaiting Customer Approval'),
('Work On Hold – Payment Pending','Work On Hold – Payment Pending'),
('Issue Under Review','Issue Under Review'),
('Project Completed','Project Completed'),
('Project Handed Over','Project Handed Over'),
('Business Requirements Analysis','Business Requirements Analysis'),
('Workflow Planning','Workflow Planning'),
('CRM Configuration','CRM Configuration'),
('CRM Development','CRM Development'),
('User Adoption & Training','User Adoption & Training'),
('Process Automation','Process Automation'),
('Revenue Optimization','Revenue Optimization'),
('CRM Testing','CRM Testing'),
('CRM Delivered','CRM Delivered'),
('CRM Handed Over','CRM Handed Over'),
('Business Information Collected','Business Information Collected'),
('Business Account Setup','Business Account Setup'),
('WhatsApp API Configuration','WhatsApp API Configuration'),
('Meta Approval in Progress','Meta Approval in Progress'),
('Message Template Creation','Message Template Creation'),
('Template Approval','Template Approval'),
('Integration & Testing','Integration & Testing'),
('WhatsApp API Live','WhatsApp API Live'),
('Service Delivered','Service Delivered'),
('Requirements & Research','Requirements & Research'),
('UI/UX Designing','UI/UX Designing'),
('App Development','App Development'),
('App Testing','App Testing'),
('App Ready for Release','App Ready for Release'),
('App Published','App Published'),
('App Delivered','App Delivered'),
('App Handed Over','App Handed Over'),
('Keyword Research','Keyword Research'),
('Competitor Analysis','Competitor Analysis'),
('Technical SEO Setup','Technical SEO Setup'),
('Google Indexing Setup','Google Indexing Setup'),
('Robots.txt Configuration','Robots.txt Configuration'),
('SEO Tools Integration','SEO Tools Integration'),
('SEO Testing & Verification','SEO Testing & Verification'),
('SEO Active','SEO Active'),
('SEO Project Closed','SEO Project Closed'),
('Business Profile Setup','Business Profile Setup'),
('Business Category Configuration','Business Category Configuration'),
('Business Verification','Business Verification'),
('Local Keyword Research','Local Keyword Research'),
('Business Information Optimization','Business Information Optimization'),
('Website Integration','Website Integration'),
('Business Profile Live','Business Profile Live'),
('Social Media Audit','Social Media Audit'),
('Content Strategy Planning','Content Strategy Planning'),
('Content Calendar Prepared','Content Calendar Prepared'),
('Content Creation','Content Creation'),
('Content Awaiting Approval','Content Awaiting Approval'),
('Content Approved','Content Approved'),
('Content Scheduled','Content Scheduled'),
('Content Published','Content Published'),
('Social Media Management Active','Social Media Management Active')
ON CONFLICT(value) DO UPDATE SET label=EXCLUDED.label;
-- Append a genuinely new explicit no-start option; existing labels/records remain unchanged.
INSERT INTO crm.dropdown_options(field_group,label,sort_order,color,active)
SELECT f.field_group,'WORK NOT STARTED',99,'#818791',true FROM (VALUES ('meta_status'),('google_status')) f(field_group)
WHERE NOT EXISTS(SELECT 1 FROM crm.dropdown_options d WHERE d.field_group=f.field_group AND d.label='WORK NOT STARTED');
INSERT INTO crm.r9_stage_choices(family,value,label,sort_order) VALUES
 ('meta_ads','WORK NOT STARTED','Work Not Started',0),('google_ads','WORK NOT STARTED','Work Not Started',0)
ON CONFLICT(family,value) DO NOTHING;
INSERT INTO crm.r9_stage_labels(value,label) VALUES('WORK NOT STARTED','Work Not Started') ON CONFLICT(value) DO NOTHING;
CREATE OR REPLACE FUNCTION crm.r9_family(k text,l text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN k IN ('meta_ads','google_ads','website','crm','whatsapp_api','app','seo') THEN k
 WHEN k IN ('gmb','google_my_business','google_business_profile') OR l ~* '(google my business|google business profile|gmb)' THEN 'gmb'
 WHEN k IN ('social_media_management','social_media','smm') OR l ~* 'social media' THEN 'social'
 ELSE 'other' END
$$;
CREATE OR REPLACE FUNCTION crm.r9_label(v text) RETURNS text LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT label FROM crm.r9_stage_labels WHERE value=v),v)
$$;
-- Canonical service read: legacy ads, unified major, supplemental stages only for other primary services.
CREATE OR REPLACE VIEW crm.r9_service_snapshot AS
WITH source AS (
 SELECT s.id,s.customer_id,s.project_id,s.category,s.state::text AS service_state,s.instance_label AS service,
  sc.service_key::text AS service_key,sc.label AS service_name,crm.r9_family(sc.service_key::text,sc.label) AS family,
  c.display_name AS customer,c.business_name AS business,p.project_code::text AS project_code,p.state::text AS project_state,
  CASE sc.service_key WHEN 'meta_ads' THEN nullif(pp.meta_status::text,'') WHEN 'google_ads' THEN nullif(pp.google_status::text,'')
   ELSE CASE WHEN s.category='MAJOR' THEN coalesce(nullif(mw.work_stage,''),CASE sc.service_key WHEN 'website' THEN mp.website_status::text WHEN 'crm' THEN mp.crm_status::text WHEN 'seo' THEN mp.seo_status::text WHEN 'app' THEN mp.app_status::text WHEN 'whatsapp_api' THEN mp.whatsapp_status::text END)
   ELSE ex.stage END END AS raw_stage,
  coalesce(mw.version,0) AS major_version,coalesce(ex.version,0) AS extra_version,coalesce(p.version,0) AS project_version,
  a.assigned_at, a.assignee_id, a.developer,
  coalesce(cp.total,0) AS campaign_count,coalesce(cp.live,0) AS campaign_live,coalesce(cp.temporary,0) AS campaign_temporary,
  coalesce(cp.permanent,0) AS campaign_permanent,coalesce(cp.held,0) AS campaign_held,coalesce(cp.delayed,0) AS campaign_delayed
 FROM crm.r4_services s JOIN crm.customers c ON c.id=s.customer_id JOIN crm.service_catalog sc ON sc.id=s.catalog_service_id
 LEFT JOIN crm.projects p ON p.id=s.project_id
 LEFT JOIN crm.primary_progress pp ON pp.project_id=s.project_id LEFT JOIN crm.major_progress mp ON mp.project_id=s.project_id
 LEFT JOIN crm.r4_major_work mw ON mw.r4_service_id=s.id LEFT JOIN crm.r9_extra_progress ex ON ex.service_id=s.id
 LEFT JOIN LATERAL (SELECT aa.assigned_at,aa.assignee_id,pr.full_name AS developer FROM crm.r4_service_assignments aa JOIN crm.profiles pr ON pr.id=aa.assignee_id
 WHERE aa.r4_service_id=s.id AND aa.ended_at IS NULL AND aa.role=CASE WHEN s.category='PRIMARY' THEN 'PRIMARY_DEV'::crm.role ELSE 'MAJOR_DEV'::crm.role END ORDER BY aa.assigned_at DESC LIMIT 1) a ON true
 LEFT JOIN LATERAL (SELECT count(*) total,count(*) FILTER(WHERE ca.status::text='LIVE') live,count(*) FILTER(WHERE ca.status::text='TEMPORARILY_CLOSED') temporary,
 count(*) FILTER(WHERE ca.status::text='PERMANENTLY_CLOSED') permanent,count(*) FILTER(WHERE ca.status::text='ON_HOLD') held,
 count(*) FILTER(WHERE ca.status::text='CUSTOMER_DELAY') delayed
 FROM crm.campaigns ca WHERE ca.project_id=s.project_id AND ((sc.service_key='meta_ads' AND ca.platform::text='META') OR (sc.service_key='google_ads' AND ca.platform::text='GOOGLE'))) cp ON true
), stages AS (
 SELECT x.*,crm.r9_label(raw_stage) AS stage_label,
 CASE WHEN service_state IN ('CLOSED','DISCONTINUED') THEN 'PERMANENTLY_CLOSED'
 WHEN family IN ('meta_ads','google_ads') AND campaign_count>0 THEN CASE
 WHEN campaign_live>0 THEN 'LIVE' WHEN campaign_permanent=campaign_count THEN 'PERMANENTLY_CLOSED'
 WHEN campaign_temporary>0 AND campaign_temporary+campaign_permanent=campaign_count THEN 'TEMPORARILY_CLOSED'
 WHEN campaign_held>0 THEN 'ON_HOLD' WHEN campaign_delayed>0 THEN 'CUSTOMER_DELAY' END END AS campaign_bucket
 FROM source x
)
SELECT z.*,CASE
 WHEN campaign_bucket IS NOT NULL THEN campaign_bucket
 WHEN service_state='PAUSED' THEN 'ON_HOLD'
 WHEN assigned_at IS NULL AND service_state='ACTIVE' AND raw_stage IS NULL THEN 'UNASSIGNED'
 WHEN raw_stage IS NULL AND assigned_at>=now()-interval '7 days' THEN 'NEWLY_ASSIGNED'
 WHEN raw_stage IS NULL THEN 'NO_STAGE'
 WHEN lower(raw_stage)='work not started' THEN 'NOT_STARTED'
 WHEN raw_stage IN ('META ADS IS LIVE','GOOGLE ADS IS LIVE','META ADS TEMPORARILY CLOSED','GOOGLE ADS TEMPORARILY CLOSED','META ADS PERMANENTLY CLOSED','GOOGLE ADS PERMANENTLY CLOSED') THEN CASE
 WHEN campaign_count=0 THEN 'STATUS_UNVERIFIED' ELSE 'IN_PROGRESS' END
 WHEN stage_label ~* '(handed over|handover)$' THEN 'HANDOVER'
 WHEN stage_label ~* '(delivered|final delivery)$' THEN 'DELIVERED'
 WHEN stage_label ~* '(completed|project closed)$' THEN 'COMPLETED'
 WHEN stage_label ~* '(awaiting customer response|delay from customer)' THEN 'CUSTOMER_DELAY'
 WHEN stage_label ~* '(on hold|awaiting website completion|work paused)' THEN 'ON_HOLD'
 WHEN stage_label ~* '(issue under review|facing issue)' THEN 'ISSUE'
 ELSE 'IN_PROGRESS' END AS bucket,
 CASE WHEN family IN ('meta_ads','google_ads') THEN project_version WHEN category='MAJOR' THEN major_version ELSE extra_version END AS stage_version
FROM stages z;
REVOKE ALL ON crm.r9_service_snapshot FROM PUBLIC,anon,authenticated;
-- Stage change audit for old and new entry points; unknown historical actors are never invented.
CREATE OR REPLACE FUNCTION crm.r9_audit_stage() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE n jsonb:=to_jsonb(NEW); o jsonb:=CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
 k text; v text; prev text; a uuid; aid text; sid uuid; kind text:=coalesce(nullif(current_setting('adbird.r9_source',true),''),'EXISTING_EDITOR');
 memo text:=coalesce(current_setting('adbird.r9_note',true),'');
BEGIN
 aid:=coalesce(nullif(current_setting('adbird.r9_actor',true),''),nullif(n->>'updated_by',''));
 IF aid ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN SELECT id INTO a FROM crm.profiles WHERE id=aid::uuid; END IF;
 IF TG_TABLE_NAME IN ('primary_progress','major_progress') THEN
  FOR k IN SELECT unnest(CASE WHEN TG_TABLE_NAME='primary_progress' THEN ARRAY['meta_status','google_status'] ELSE ARRAY['website_status','crm_status','seo_status','app_status','whatsapp_status'] END) LOOP
   v:=nullif(n->>k,'');prev:=nullif(o->>k,'');IF v IS NULL OR v IS NOT DISTINCT FROM prev THEN CONTINUE;END IF;
   FOR sid IN SELECT s.id FROM crm.r4_services s JOIN crm.service_catalog c ON c.id=s.catalog_service_id
    WHERE s.project_id=(n->>'project_id')::uuid AND c.service_key=CASE k WHEN 'meta_status' THEN 'meta_ads' WHEN 'google_status' THEN 'google_ads' WHEN 'whatsapp_status' THEN 'whatsapp_api' ELSE split_part(k,'_',1) END
    AND (TG_TABLE_NAME='primary_progress' OR NOT EXISTS(SELECT 1 FROM crm.r4_major_work w WHERE w.r4_service_id=s.id AND w.work_stage IS NOT NULL))
   LOOP INSERT INTO crm.r9_stage_events(service_id,stage,previous_stage,actor_id,source,note) VALUES(sid,v,prev,a,kind,left(memo,1000)); END LOOP;
  END LOOP;
 ELSE
  k:=CASE WHEN TG_TABLE_NAME='r4_major_work' THEN 'work_stage' ELSE 'stage' END;
  v:=nullif(n->>k,'');prev:=nullif(o->>k,'');
  IF v IS NOT NULL AND v IS DISTINCT FROM prev THEN
   sid:=coalesce(n->>'r4_service_id',n->>'service_id')::uuid;
   INSERT INTO crm.r9_stage_events(service_id,stage,previous_stage,actor_id,source,note) VALUES(sid,v,prev,a,kind,left(memo,1000));
  END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r9_primary_stage_audit ON crm.primary_progress;
CREATE TRIGGER r9_primary_stage_audit AFTER INSERT OR UPDATE ON crm.primary_progress FOR EACH ROW EXECUTE FUNCTION crm.r9_audit_stage();
DROP TRIGGER IF EXISTS r9_major_legacy_stage_audit ON crm.major_progress;
CREATE TRIGGER r9_major_legacy_stage_audit AFTER INSERT OR UPDATE ON crm.major_progress FOR EACH ROW EXECUTE FUNCTION crm.r9_audit_stage();
DROP TRIGGER IF EXISTS r9_major_stage_audit ON crm.r4_major_work;
CREATE TRIGGER r9_major_stage_audit AFTER INSERT OR UPDATE ON crm.r4_major_work FOR EACH ROW EXECUTE FUNCTION crm.r9_audit_stage();
DROP TRIGGER IF EXISTS r9_extra_stage_audit ON crm.r9_extra_progress;
CREATE TRIGGER r9_extra_stage_audit AFTER INSERT OR UPDATE ON crm.r9_extra_progress FOR EACH ROW EXECUTE FUNCTION crm.r9_audit_stage();
CREATE OR REPLACE VIEW crm.r9_customer_memberships AS
 SELECT s.customer_id,s.project_id,sc.service_key::text service_key,sc.label service_name,s.state::text='ACTIVE' AND EXISTS(SELECT 1 FROM crm.projects p WHERE p.customer_id=s.customer_id AND p.deleted_at IS NULL AND p.state::text='OPERATIONAL' AND (s.project_id IS NULL OR s.project_id=p.id)) AS active
 FROM crm.r4_services s JOIN crm.service_catalog sc ON sc.id=s.catalog_service_id
 WHERE s.project_id IS NULL OR EXISTS(SELECT 1 FROM crm.projects p WHERE p.id=s.project_id AND p.deleted_at IS NULL AND p.state::text<>'ARCHIVED')
 UNION ALL
 SELECT p.customer_id,p.id,sc.service_key::text,sc.label,ps.state::text='ACTIVE' AND p.state::text='OPERATIONAL'
 FROM crm.project_services ps JOIN crm.projects p ON p.id=ps.project_id JOIN crm.service_catalog sc ON sc.id=ps.service_id
 WHERE p.deleted_at IS NULL AND p.state::text<>'ARCHIVED'
 AND NOT EXISTS(SELECT 1 FROM crm.r4_services s WHERE s.legacy_project_service_id=ps.id OR (s.project_id=p.id AND s.catalog_service_id=sc.id));
REVOKE ALL ON crm.r9_customer_memberships FROM PUBLIC,anon,authenticated;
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
 can_write:=write_ok AND mode IN ('ADMIN','DEV') AND x.service_state='ACTIVE'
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
 PERFORM set_config('adbird.r9_actor',u::text,true);PERFORM set_config('adbird.r9_source','QUICK_UPDATE',true);PERFORM set_config('adbird.r9_note',note,true);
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
REVOKE ALL ON FUNCTION public.da_crm_project_progress(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_project_progress(text,text,jsonb) TO service_role;
REVOKE ALL ON FUNCTION crm.r9_audit_stage() FROM PUBLIC,anon,authenticated;
COMMIT;

BEGIN;
-- Adds individual work tasks without replacing the existing timeline or approval objects.
CREATE TABLE IF NOT EXISTS crm.r11_task_templates (
 family text NOT NULL, setup text NOT NULL, day_no integer NOT NULL, task_no integer NOT NULL CHECK(task_no BETWEEN 1 AND 20),
 label text NOT NULL, kind text NOT NULL CHECK(kind IN ('MANUAL','COMPANY','CUSTOMER','DESIGN','FINAL')),
 review_group text NOT NULL DEFAULT '', evidence text[] NOT NULL DEFAULT '{}',
 PRIMARY KEY(family,setup,day_no,task_no),
 FOREIGN KEY(family,setup,day_no) REFERENCES crm.r10_timeline_templates(family,setup,day_no) ON DELETE RESTRICT,
 CHECK((kind IN ('COMPANY','CUSTOMER'))=(review_group<>''))
);
INSERT INTO crm.r11_task_templates(family,setup,day_no,task_no,label,kind,review_group,evidence) VALUES
('meta_ads','NEW',1,1,'Customer contacted','MANUAL','',ARRAY['Customer Consultation Completed']::text[]),
('meta_ads','NEW',1,2,'Business information collected','MANUAL','',ARRAY['Business Information Collected']::text[]),
('meta_ads','NEW',1,3,'Facebook account setup','MANUAL','','{}'::text[]),
('meta_ads','NEW',2,1,'Facebook Page created','MANUAL','',ARRAY['Social Media Page Created']::text[]),
('meta_ads','NEW',2,2,'Instagram professional setup','MANUAL','','{}'::text[]),
('meta_ads','NEW',2,3,'Meta Business Suite setup','MANUAL','','{}'::text[]),
('meta_ads','NEW',3,1,'Profile and cover image','MANUAL','','{}'::text[]),
('meta_ads','NEW',3,2,'Content posting','MANUAL','','{}'::text[]),
('meta_ads','NEW',3,3,'Business profile optimization','MANUAL','','{}'::text[]),
('meta_ads','NEW',4,1,'Genuine page activity','MANUAL','','{}'::text[]),
('meta_ads','NEW',4,2,'Account security check','MANUAL','','{}'::text[]),
('meta_ads','NEW',4,3,'Advertising setup verification','MANUAL','','{}'::text[]),
('meta_ads','NEW',5,1,'Business and audience research','MANUAL','','{}'::text[]),
('meta_ads','NEW',5,2,'Ad script creation','MANUAL','',ARRAY['Script Prepared']::text[]),
('meta_ads','NEW',5,3,'Customer script approval','CUSTOMER','SCRIPT','{}'::text[]),
('meta_ads','NEW',6,1,'Video creation and editing','MANUAL','','{}'::text[]),
('meta_ads','NEW',6,2,'Company quality approval','COMPANY','VIDEO','{}'::text[]),
('meta_ads','NEW',6,3,'Customer video approval','CUSTOMER','VIDEO','{}'::text[]),
('meta_ads','NEW',7,1,'Campaign configuration','MANUAL','',ARRAY['Campaign Ready to Launch']::text[]),
('meta_ads','NEW',7,2,'Campaign testing and submission','MANUAL','','{}'::text[]),
('meta_ads','NEW',7,3,'Meta Ads launch','FINAL','','{}'::text[]),
('meta_ads','EXISTING',1,1,'Customer contacted','MANUAL','',ARRAY['Customer Consultation Completed']::text[]),
('meta_ads','EXISTING',1,2,'Business information collected','MANUAL','',ARRAY['Business Information Collected']::text[]),
('meta_ads','EXISTING',1,3,'Ad script creation','MANUAL','',ARRAY['Script Prepared']::text[]),
('meta_ads','EXISTING',1,4,'Customer script approval','CUSTOMER','SCRIPT','{}'::text[]),
('meta_ads','EXISTING',2,1,'Video creation and editing','MANUAL','','{}'::text[]),
('meta_ads','EXISTING',2,2,'Company quality approval','COMPANY','VIDEO','{}'::text[]),
('meta_ads','EXISTING',2,3,'Customer video approval','CUSTOMER','VIDEO','{}'::text[]),
('meta_ads','EXISTING',3,1,'Campaign configuration','MANUAL','',ARRAY['Campaign Ready to Launch']::text[]),
('meta_ads','EXISTING',3,2,'Campaign testing and submission','MANUAL','','{}'::text[]),
('meta_ads','EXISTING',3,3,'Meta Ads launch','FINAL','','{}'::text[]),
('google_ads','STANDARD',1,1,'Customer contacted','MANUAL','',ARRAY['Customer Consultation Completed']::text[]),
('google_ads','STANDARD',1,2,'Business requirements collected','MANUAL','','{}'::text[]),
('google_ads','STANDARD',1,3,'Campaign objectives agreed','MANUAL','','{}'::text[]),
('google_ads','STANDARD',2,1,'Google Ads account setup','MANUAL','',ARRAY['Google Ads Account Setup']::text[]),
('google_ads','STANDARD',2,2,'Billing and access checked','MANUAL','','{}'::text[]),
('google_ads','STANDARD',2,3,'Tracking requirements reviewed','MANUAL','','{}'::text[]),
('google_ads','STANDARD',3,1,'Campaign strategy planning','MANUAL','',ARRAY['Campaign Strategy Planning']::text[]),
('google_ads','STANDARD',3,2,'Audience and keyword research','MANUAL','',ARRAY['Audience & Keyword Research']::text[]),
('google_ads','STANDARD',3,3,'Campaign structure prepared','MANUAL','','{}'::text[]),
('google_ads','STANDARD',4,1,'Ad content creation','MANUAL','',ARRAY['Ad Content Creation']::text[]),
('google_ads','STANDARD',4,2,'Company creative approval','COMPANY','CREATIVE','{}'::text[]),
('google_ads','STANDARD',4,3,'Customer creative approval','CUSTOMER','CREATIVE','{}'::text[]),
('google_ads','STANDARD',4,4,'Campaign configuration','MANUAL','',ARRAY['Campaign Ready to Launch']::text[]),
('google_ads','STANDARD',5,1,'Campaign testing','MANUAL','','{}'::text[]),
('google_ads','STANDARD',5,2,'Submit campaign','MANUAL','','{}'::text[]),
('google_ads','STANDARD',5,3,'Google Ads launch','FINAL','','{}'::text[]),
('website','STANDARD',1,1,'Requirements collected','MANUAL','',ARRAY['Requirements Collected']::text[]),
('website','STANDARD',1,2,'Scope and content requirements reviewed','MANUAL','','{}'::text[]),
('website','STANDARD',2,1,'Website research','MANUAL','','{}'::text[]),
('website','STANDARD',2,2,'Page structure prepared','MANUAL','','{}'::text[]),
('website','STANDARD',3,1,'UI design concept','MANUAL','','{}'::text[]),
('website','STANDARD',3,2,'Initial screen layouts','MANUAL','','{}'::text[]),
('website','STANDARD',4,1,'UI design completed','MANUAL','','{}'::text[]),
('website','STANDARD',4,2,'Company design approval','DESIGN','','{}'::text[]),
('website','STANDARD',5,1,'Feedback incorporated','MANUAL','','{}'::text[]),
('website','STANDARD',5,2,'Design finalisation','MANUAL','','{}'::text[]),
('website','STANDARD',6,1,'Development environment ready','MANUAL','','{}'::text[]),
('website','STANDARD',6,2,'Website foundation developed','MANUAL','','{}'::text[]),
('website','STANDARD',7,1,'Core pages developed','MANUAL','','{}'::text[]),
('website','STANDARD',7,2,'Navigation implemented','MANUAL','','{}'::text[]),
('website','STANDARD',8,1,'Features implemented','MANUAL','','{}'::text[]),
('website','STANDARD',8,2,'Forms and interactions checked','MANUAL','','{}'::text[]),
('website','STANDARD',9,1,'Mobile layout','MANUAL','','{}'::text[]),
('website','STANDARD',9,2,'Desktop layout','MANUAL','','{}'::text[]),
('website','STANDARD',9,3,'Responsive behavior verified','MANUAL','','{}'::text[]),
('website','STANDARD',10,1,'Content integrated','MANUAL','','{}'::text[]),
('website','STANDARD',10,2,'Functionality integration','MANUAL','','{}'::text[]),
('website','STANDARD',11,1,'Product and service integration','MANUAL','',ARRAY['Product & Service Integration']::text[]),
('website','STANDARD',11,2,'Links and integrations checked','MANUAL','','{}'::text[]),
('website','STANDARD',12,1,'Website testing','MANUAL','','{}'::text[]),
('website','STANDARD',12,2,'Defects reviewed','MANUAL','','{}'::text[]),
('website','STANDARD',13,1,'Customer review','CUSTOMER','DELIVERY','{}'::text[]),
('website','STANDARD',13,2,'Requested revisions implemented','MANUAL','','{}'::text[]),
('website','STANDARD',14,1,'Deployment preparation','MANUAL','','{}'::text[]),
('website','STANDARD',14,2,'Website deployment','MANUAL','','{}'::text[]),
('website','STANDARD',15,1,'Final delivery checks','MANUAL','','{}'::text[]),
('website','STANDARD',15,2,'Website completion / delivery','FINAL','','{}'::text[]),
('crm','STANDARD',1,1,'Business requirements analysis','MANUAL','',ARRAY['Business Requirements Analysis']::text[]),
('crm','STANDARD',1,2,'Scope documented','MANUAL','','{}'::text[]),
('crm','STANDARD',2,1,'Workflow planning','MANUAL','','{}'::text[]),
('crm','STANDARD',2,2,'Process map prepared','MANUAL','','{}'::text[]),
('crm','STANDARD',3,1,'Data model mapped','MANUAL','','{}'::text[]),
('crm','STANDARD',3,2,'Role and permission mapping','MANUAL','','{}'::text[]),
('crm','STANDARD',4,1,'CRM configuration','MANUAL','','{}'::text[]),
('crm','STANDARD',4,2,'Environment checks','MANUAL','','{}'::text[]),
('crm','STANDARD',5,1,'Core CRM development','MANUAL','','{}'::text[]),
('crm','STANDARD',5,2,'Core data flow checked','MANUAL','','{}'::text[]),
('crm','STANDARD',6,1,'Module development','MANUAL','','{}'::text[]),
('crm','STANDARD',6,2,'Module interactions checked','MANUAL','','{}'::text[]),
('crm','STANDARD',7,1,'Access implementation','MANUAL','','{}'::text[]),
('crm','STANDARD',7,2,'Role isolation checked','MANUAL','','{}'::text[]),
('crm','STANDARD',8,1,'Integration development','MANUAL','','{}'::text[]),
('crm','STANDARD',8,2,'Integration connectivity checked','MANUAL','','{}'::text[]),
('crm','STANDARD',9,1,'Automation configured','MANUAL','','{}'::text[]),
('crm','STANDARD',9,2,'Automation tested','MANUAL','','{}'::text[]),
('crm','STANDARD',10,1,'Workflow validation','MANUAL','','{}'::text[]),
('crm','STANDARD',10,2,'Exception handling checked','MANUAL','','{}'::text[]),
('crm','STANDARD',11,1,'Reporting configured','MANUAL','','{}'::text[]),
('crm','STANDARD',11,2,'Operational checks','MANUAL','','{}'::text[]),
('crm','STANDARD',12,1,'CRM testing','MANUAL','','{}'::text[]),
('crm','STANDARD',12,2,'Defect review','MANUAL','','{}'::text[]),
('crm','STANDARD',13,1,'Training materials','MANUAL','','{}'::text[]),
('crm','STANDARD',13,2,'Customer feedback','CUSTOMER','DELIVERY','{}'::text[]),
('crm','STANDARD',14,1,'Final adjustments','MANUAL','','{}'::text[]),
('crm','STANDARD',14,2,'Regression checks','MANUAL','','{}'::text[]),
('crm','STANDARD',15,1,'Handover preparation','MANUAL','','{}'::text[]),
('crm','STANDARD',15,2,'CRM delivery','FINAL','','{}'::text[]),
('seo','STANDARD',1,1,'Keyword research','MANUAL','',ARRAY['Keyword Research']::text[]),
('seo','STANDARD',1,2,'Target pages reviewed','MANUAL','','{}'::text[]),
('seo','STANDARD',2,1,'Competitor analysis','MANUAL','',ARRAY['Competitor Analysis']::text[]),
('seo','STANDARD',2,2,'Initial recommendations documented','MANUAL','','{}'::text[]),
('seo','STANDARD',3,1,'Technical SEO setup','MANUAL','',ARRAY['Technical SEO Setup']::text[]),
('seo','STANDARD',3,2,'Technical checks','MANUAL','','{}'::text[]),
('seo','STANDARD',4,1,'Google indexing setup','MANUAL','',ARRAY['Google Indexing Setup']::text[]),
('seo','STANDARD',4,2,'Indexing configuration checked','MANUAL','','{}'::text[]),
('seo','STANDARD',5,1,'Robots.txt configuration','MANUAL','',ARRAY['Robots.txt Configuration']::text[]),
('seo','STANDARD',5,2,'Crawl settings verified','MANUAL','','{}'::text[]),
('seo','STANDARD',6,1,'SEO tools integration','MANUAL','',ARRAY['SEO Tools Integration']::text[]),
('seo','STANDARD',6,2,'Tracking configuration checked','MANUAL','','{}'::text[]),
('seo','STANDARD',7,1,'Initial SEO verification','MANUAL','','{}'::text[]),
('seo','STANDARD',7,2,'SEO activation','FINAL','','{}'::text[]),
('gmb','STANDARD',1,1,'Business information collected','MANUAL','','{}'::text[]),
('gmb','STANDARD',1,2,'Business profile setup','MANUAL','',ARRAY['Business Profile Setup']::text[]),
('gmb','STANDARD',2,1,'Business information optimization','MANUAL','',ARRAY['Business Information Optimization']::text[]),
('gmb','STANDARD',2,2,'Business category and local keywords checked','MANUAL','','{}'::text[]),
('gmb','STANDARD',3,1,'Verification submitted','MANUAL','','{}'::text[]),
('gmb','STANDARD',3,2,'Business profile live','FINAL','','{}'::text[]),
('social','STANDARD',1,1,'Business information collected','MANUAL','',ARRAY['Business Information Collected']::text[]),
('social','STANDARD',1,2,'Account access checked','MANUAL','','{}'::text[]),
('social','STANDARD',2,1,'Social media audit','MANUAL','',ARRAY['Social Media Audit']::text[]),
('social','STANDARD',2,2,'Current profile review','MANUAL','','{}'::text[]),
('social','STANDARD',3,1,'Content strategy planning','MANUAL','',ARRAY['Content Strategy Planning']::text[]),
('social','STANDARD',3,2,'Content themes agreed','MANUAL','','{}'::text[]),
('social','STANDARD',4,1,'Content calendar prepared','MANUAL','',ARRAY['Content Calendar Prepared']::text[]),
('social','STANDARD',4,2,'Posting schedule prepared','MANUAL','','{}'::text[]),
('social','STANDARD',5,1,'Content creation','MANUAL','','{}'::text[]),
('social','STANDARD',5,2,'Creative assets prepared','MANUAL','','{}'::text[]),
('social','STANDARD',6,1,'Company content approval','COMPANY','CREATIVE','{}'::text[]),
('social','STANDARD',6,2,'Customer content approval','CUSTOMER','CREATIVE','{}'::text[]),
('social','STANDARD',6,3,'Content scheduled','MANUAL','',ARRAY['Content Scheduled']::text[]),
('social','STANDARD',7,1,'Initial content published','MANUAL','',ARRAY['Content Published']::text[]),
('social','STANDARD',7,2,'Social media service active','FINAL','','{}'::text[]),
('whatsapp_api','STANDARD',1,1,'Business information collected','MANUAL','',ARRAY['Business Information Collected']::text[]),
('whatsapp_api','STANDARD',1,2,'Requirements reviewed','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',2,1,'Business account setup','MANUAL','',ARRAY['Business Account Setup']::text[]),
('whatsapp_api','STANDARD',2,2,'Access verified','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',3,1,'WhatsApp API configuration','MANUAL','',ARRAY['WhatsApp API Configuration']::text[]),
('whatsapp_api','STANDARD',3,2,'API connectivity checked','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',4,1,'Business verification submitted','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',4,2,'Platform response verified','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',5,1,'Message template creation','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',5,2,'Template submission and response checked','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',6,1,'Integration configured','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',6,2,'Integration and testing completed','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',7,1,'Activation checks','MANUAL','','{}'::text[]),
('whatsapp_api','STANDARD',7,2,'WhatsApp API live / delivered','FINAL','','{}'::text[]),
('app','STANDARD',1,1,'Requirements collected','MANUAL','','{}'::text[]),
('app','STANDARD',1,2,'Business objectives reviewed','MANUAL','','{}'::text[]),
('app','STANDARD',2,1,'Technical feasibility assessed','MANUAL','','{}'::text[]),
('app','STANDARD',2,2,'Research completed','MANUAL','','{}'::text[]),
('app','STANDARD',3,1,'Scope mapped','MANUAL','','{}'::text[]),
('app','STANDARD',3,2,'Workflow mapping completed','MANUAL','','{}'::text[]),
('app','STANDARD',4,1,'Architecture planned','MANUAL','','{}'::text[]),
('app','STANDARD',4,2,'Data approach reviewed','MANUAL','','{}'::text[]),
('app','STANDARD',5,1,'Screen structure drafted','MANUAL','','{}'::text[]),
('app','STANDARD',5,2,'Navigation flow mapped','MANUAL','','{}'::text[]),
('app','STANDARD',6,1,'UI/UX concept','MANUAL','','{}'::text[]),
('app','STANDARD',6,2,'Initial visual direction','MANUAL','','{}'::text[]),
('app','STANDARD',7,1,'Core screen designs','MANUAL','','{}'::text[]),
('app','STANDARD',7,2,'Core navigation designs','MANUAL','','{}'::text[]),
('app','STANDARD',8,1,'Supporting screens','MANUAL','','{}'::text[]),
('app','STANDARD',8,2,'Responsive layouts','MANUAL','','{}'::text[]),
('app','STANDARD',9,1,'Company UI review','COMPANY','DESIGN','{}'::text[]),
('app','STANDARD',9,2,'Customer UI feedback','CUSTOMER','DESIGN','{}'::text[]),
('app','STANDARD',10,1,'Design adjustments','MANUAL','','{}'::text[]),
('app','STANDARD',10,2,'Design finalisation','MANUAL','','{}'::text[]),
('app','STANDARD',11,1,'Development environment','MANUAL','','{}'::text[]),
('app','STANDARD',11,2,'App foundation','MANUAL','','{}'::text[]),
('app','STANDARD',12,1,'Authentication implemented','MANUAL','','{}'::text[]),
('app','STANDARD',12,2,'Navigation implemented','MANUAL','','{}'::text[]),
('app','STANDARD',13,1,'Core feature development','MANUAL','','{}'::text[]),
('app','STANDARD',13,2,'Feature checks','MANUAL','','{}'::text[]),
('app','STANDARD',14,1,'Core feature development continued','MANUAL','','{}'::text[]),
('app','STANDARD',14,2,'Interaction checks','MANUAL','','{}'::text[]),
('app','STANDARD',15,1,'Data model implementation','MANUAL','','{}'::text[]),
('app','STANDARD',15,2,'API integration','MANUAL','','{}'::text[]),
('app','STANDARD',16,1,'Module implementation','MANUAL','','{}'::text[]),
('app','STANDARD',16,2,'Module checks','MANUAL','','{}'::text[]),
('app','STANDARD',17,1,'Remaining modules','MANUAL','','{}'::text[]),
('app','STANDARD',17,2,'Module integration','MANUAL','','{}'::text[]),
('app','STANDARD',18,1,'Input validation','MANUAL','','{}'::text[]),
('app','STANDARD',18,2,'Permission verification','MANUAL','','{}'::text[]),
('app','STANDARD',19,1,'Device compatibility','MANUAL','','{}'::text[]),
('app','STANDARD',19,2,'UI layout checks','MANUAL','','{}'::text[]),
('app','STANDARD',20,1,'Feature integration','MANUAL','','{}'::text[]),
('app','STANDARD',20,2,'Cross-feature checks','MANUAL','','{}'::text[]),
('app','STANDARD',21,1,'Integration checks','MANUAL','','{}'::text[]),
('app','STANDARD',21,2,'Error handling checked','MANUAL','','{}'::text[]),
('app','STANDARD',22,1,'Functional testing','MANUAL','','{}'::text[]),
('app','STANDARD',22,2,'Defect log reviewed','MANUAL','','{}'::text[]),
('app','STANDARD',23,1,'Device testing','MANUAL','','{}'::text[]),
('app','STANDARD',23,2,'Performance checks','MANUAL','','{}'::text[]),
('app','STANDARD',24,1,'Bug fixes','MANUAL','','{}'::text[]),
('app','STANDARD',24,2,'Fix verification','MANUAL','','{}'::text[]),
('app','STANDARD',25,1,'Regression testing','MANUAL','','{}'::text[]),
('app','STANDARD',25,2,'Release defects reviewed','MANUAL','','{}'::text[]),
('app','STANDARD',26,1,'Customer release review','CUSTOMER','DELIVERY','{}'::text[]),
('app','STANDARD',26,2,'Feedback recorded','MANUAL','','{}'::text[]),
('app','STANDARD',27,1,'Final revisions','MANUAL','','{}'::text[]),
('app','STANDARD',27,2,'Final regression checks','MANUAL','','{}'::text[]),
('app','STANDARD',28,1,'Release preparation','MANUAL','','{}'::text[]),
('app','STANDARD',28,2,'Release configuration','MANUAL','','{}'::text[]),
('app','STANDARD',29,1,'Release verification','MANUAL','','{}'::text[]),
('app','STANDARD',29,2,'Publication requirements checked','MANUAL','','{}'::text[]),
('app','STANDARD',30,1,'Publication / delivery checks','MANUAL','','{}'::text[]),
('app','STANDARD',30,2,'App publication or delivery','FINAL','','{}'::text[])
ON CONFLICT(family,setup,day_no,task_no) DO NOTHING;
CREATE TABLE IF NOT EXISTS crm.r11_task_checks (
 service_id uuid NOT NULL REFERENCES crm.r10_timelines(service_id) ON DELETE RESTRICT,
 task_day integer NOT NULL CHECK(task_day BETWEEN 1 AND 545), task_no integer NOT NULL CHECK(task_no BETWEEN 1 AND 20),
 checked boolean NOT NULL, changed_at timestamptz NOT NULL DEFAULT now(), changed_by uuid REFERENCES crm.profiles(id),
 PRIMARY KEY(service_id,task_day,task_no)
);
CREATE TABLE IF NOT EXISTS crm.r11_review_links (
 service_id uuid NOT NULL REFERENCES crm.r10_timelines(service_id) ON DELETE RESTRICT,
 review_group text NOT NULL CHECK(review_group IN ('SCRIPT','VIDEO','CREATIVE','DESIGN','DELIVERY')),
 series_id uuid NOT NULL, linked_at timestamptz NOT NULL DEFAULT now(), linked_by uuid REFERENCES crm.profiles(id),
 PRIMARY KEY(service_id,review_group), UNIQUE(service_id,series_id)
);
CREATE TABLE IF NOT EXISTS crm.r11_task_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 service_id uuid NOT NULL REFERENCES crm.r10_timelines(service_id) ON DELETE RESTRICT,
 event_kind text NOT NULL CHECK(event_kind IN ('TASK_CHECK','TASK_UNCHECK','REVIEW_LINK')),
 task_day integer, task_no integer, review_group text, series_id uuid, previous_series_id uuid,
 actor_id uuid REFERENCES crm.profiles(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS r11_task_events_service_idx ON crm.r11_task_events(service_id,id DESC);
ALTER TABLE crm.r11_task_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r11_task_checks ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r11_review_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r11_task_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r11_task_templates,crm.r11_task_checks,crm.r11_review_links,crm.r11_task_events FROM PUBLIC,anon,authenticated,service_role;

-- Stable identities: original milestones keep day_no. Extension slots use days+1, days+2, ...
-- even though the final original milestone moves to a later displayed date.
CREATE OR REPLACE FUNCTION crm.r11_task_specs(sid uuid)
RETURNS TABLE(task_day integer,task_no integer,label text,kind text,review_group text,evidence text[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH p AS (SELECT * FROM crm.r10_timelines WHERE service_id=sid)
 SELECT t.day_no,t.task_no,t.label,t.kind,t.review_group,t.evidence
 FROM p JOIN crm.r11_task_templates t ON t.family=p.family AND t.setup=p.setup AND t.day_no<=p.days
 UNION ALL
 SELECT m.day_no,1,CASE WHEN m.day_no=p.days THEN 'Final delivery checks' ELSE m.task END,'MANUAL','',m.evidence
 FROM p JOIN crm.r10_timeline_days m ON m.service_id=p.service_id WHERE p.setup='CUSTOM'
 UNION ALL
 SELECT p.days,2,'Project completion / delivery','FINAL','','{}'::text[] FROM p WHERE p.setup='CUSTOM'
 UNION ALL
 SELECT g,1,'Extended project work completed','MANUAL','','{}'::text[]
 FROM p CROSS JOIN LATERAL generate_series(p.days+1,p.days+p.extra_days) g
$$;
CREATE OR REPLACE FUNCTION crm.r11_review_kind(grp text,file_kind text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(CASE grp WHEN 'SCRIPT' THEN file_kind IN ('DOC','OTHER')
 WHEN 'VIDEO' THEN file_kind='VIDEO' WHEN 'CREATIVE' THEN file_kind IN ('VIDEO','IMAGE','DOC','OTHER')
 WHEN 'DESIGN' THEN file_kind IN ('IMAGE','DOC','OTHER')
 WHEN 'DELIVERY' THEN file_kind IN ('VIDEO','IMAGE','DOC','OTHER') ELSE false END,false)
$$;

-- Only exact stage evidence or the latest version in the explicitly linked review series.
-- No title matching, inferred approval, calendar-based completion, or note disclosure.
CREATE OR REPLACE FUNCTION crm.r11_task_state(sid uuid)
RETURNS TABLE(task_day integer,task_no integer,label text,kind text,review_group text,done_at timestamptz,status text,source text,manual_editable boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH p AS MATERIALIZED (SELECT *,crm.r10_completed(service_id) AS completed FROM crm.r10_timelines WHERE service_id=sid),
 states AS (
 SELECT s.*,c.checked,c.changed_at,st.at AS stage_at,p.completed,
 v.id AS review_id,v.kind AS file_kind,v.company_decision,v.customer_decision,v.reviewed_at,v.customer_at,v.released_at,
 w.design_approval,w.approval_updated_at,
 CASE s.kind
 WHEN 'FINAL' THEN p.completed
 WHEN 'COMPANY' THEN CASE WHEN crm.r11_review_kind(s.review_group,v.kind) AND v.company_decision='APPROVED' THEN v.reviewed_at END
 WHEN 'CUSTOMER' THEN CASE WHEN crm.r11_review_kind(s.review_group,v.kind) AND v.company_decision='APPROVED' AND v.released_at IS NOT NULL AND v.customer_decision='APPROVED' THEN v.customer_at END
 WHEN 'DESIGN' THEN CASE WHEN w.design_approval='APPROVED' AND w.approval_updated_at>=p.assignment_at THEN w.approval_updated_at END
 ELSE least(st.at,CASE WHEN c.checked THEN c.changed_at END) END AS finished
 FROM p CROSS JOIN LATERAL crm.r11_task_specs(p.service_id) s
 LEFT JOIN crm.r11_task_checks c ON c.service_id=p.service_id AND c.task_day=s.task_day AND c.task_no=s.task_no
 LEFT JOIN LATERAL (SELECT min(e.created_at) AS at FROM crm.r9_stage_events e
 WHERE e.service_id=p.service_id AND e.created_at>=p.assignment_at AND e.created_at<=coalesce(p.completed,now()) AND crm.r9_label(e.stage)=ANY(s.evidence)) st ON true
 LEFT JOIN crm.r11_review_links l ON l.service_id=p.service_id AND l.review_group=s.review_group
 LEFT JOIN LATERAL (SELECT rv.* FROM crm.r8_review_versions rv WHERE rv.service_id=p.service_id AND rv.series_id=l.series_id
 ORDER BY rv.version DESC LIMIT 1) v ON true
 LEFT JOIN crm.r4_major_work w ON w.r4_service_id=p.service_id
 )
 SELECT t.task_day,t.task_no,t.label,t.kind,t.review_group,t.finished,
 CASE WHEN t.finished IS NOT NULL THEN 'COMPLETED'
 WHEN t.kind IN ('COMPANY','CUSTOMER') AND (t.review_id IS NULL OR NOT crm.r11_review_kind(t.review_group,t.file_kind)) THEN 'NOT_LINKED'
 WHEN t.kind='COMPANY' AND t.company_decision='CHANGES_REQUIRED' THEN 'CHANGES_REQUIRED'
 WHEN t.kind='CUSTOMER' AND (t.company_decision='CHANGES_REQUIRED' OR t.customer_decision='CHANGES_REQUIRED') THEN 'CHANGES_REQUIRED'
 WHEN t.kind='DESIGN' AND t.design_approval='CHANGES_REQUIRED' THEN 'CHANGES_REQUIRED'
 WHEN t.kind IN ('COMPANY','CUSTOMER','DESIGN') THEN 'AWAITING_APPROVAL'
 ELSE 'PENDING' END,
 CASE WHEN t.kind='FINAL' THEN 'PROJECT_STATUS' WHEN t.kind='DESIGN' THEN 'DESIGN_APPROVAL'
 WHEN t.kind IN ('COMPANY','CUSTOMER') THEN 'REVIEW' WHEN t.stage_at IS NOT NULL THEN 'WORK_STAGE' ELSE 'MANUAL' END,
 t.kind='MANUAL' AND t.stage_at IS NULL
 FROM states t
$$;

-- Read-only checklist is embedded in the existing day-wise schedule; do not reset or rewrite its dates.
CREATE OR REPLACE FUNCTION crm.r11_checklist_snapshot(sid uuid,base jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE t jsonb:=base->'timeline'; result jsonb; total_tasks integer; completed_tasks integer; review_groups_json jsonb:='[]'::jsonb;
BEGIN
 IF t IS NULL OR jsonb_typeof(t)<>'object' THEN RETURN base; END IF;
 WITH states AS MATERIALIZED (SELECT * FROM crm.r11_task_state(sid)),
 enriched AS (
 SELECT m.item||jsonb_build_object('task_day',k.task_day,'tasks',coalesce(q.tasks,'[]'::jsonb),'task_count',q.total,'completed_count',q.completed,
 'tasks_completed_at',CASE WHEN q.total>0 AND q.total=q.completed THEN q.last_done END) AS item
 FROM jsonb_array_elements(t->'milestones') AS m(item)
 CROSS JOIN LATERAL (SELECT coalesce((m.item->>'milestone')::integer,(m.item->>'day')::integer+1) AS task_day) k
 CROSS JOIN LATERAL (
 SELECT jsonb_agg(jsonb_build_object('id',a.task_no,'label',a.label,'kind',a.kind,'group',a.review_group,
 'status',a.status,'source',a.source,'done_at',a.done_at,'editable',a.manual_editable AND coalesce((base->>'can_edit')::boolean,false)) ORDER BY a.task_no) AS tasks,
 count(*) AS total,count(*) FILTER(WHERE a.done_at IS NOT NULL) AS completed,max(a.done_at) AS last_done
 FROM states a WHERE a.task_day=k.task_day
 ) q
 )
 SELECT coalesce(jsonb_agg(e.item ORDER BY (e.item->>'day')::integer),'[]'::jsonb),
 (SELECT count(*) FROM states),(SELECT count(*) FROM states WHERE done_at IS NOT NULL)
 INTO result,total_tasks,completed_tasks FROM enriched e;
 -- Only editors see attachment titles or identifiers. Customers receive task status, not internal review details.
 IF coalesce((base->>'can_edit')::boolean,false) THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('group',g.grp,'linked_series',l.series_id,'options',coalesce(opts.items,'[]'::jsonb)) ORDER BY g.grp),'[]'::jsonb)
  INTO review_groups_json
  FROM (SELECT DISTINCT s.review_group AS grp FROM crm.r11_task_specs(sid) s WHERE s.review_group<>'') g
  LEFT JOIN crm.r11_review_links l ON l.service_id=sid AND l.review_group=g.grp
  LEFT JOIN LATERAL (
   SELECT jsonb_agg(jsonb_build_object('series_id',v.series_id,'title',v.title,'version',v.version,'kind',v.kind) ORDER BY v.submitted_at DESC) AS items
   FROM (
    SELECT r.series_id,r.title,r.version,r.kind,r.submitted_at FROM crm.r8_review_versions r JOIN crm.r10_timelines p ON p.service_id=r.service_id
    WHERE r.service_id=sid AND crm.r11_review_kind(g.grp,r.kind)
    AND NOT EXISTS(SELECT 1 FROM crm.r8_review_versions z WHERE z.service_id=r.service_id AND z.series_id=r.series_id AND z.version>r.version)
    AND NOT EXISTS(SELECT 1 FROM crm.r8_review_versions z WHERE z.service_id=r.service_id AND z.series_id=r.series_id AND z.submitted_at<p.assignment_at)
    AND NOT EXISTS(SELECT 1 FROM crm.r11_review_links z WHERE z.service_id=sid AND z.series_id=r.series_id AND z.review_group<>g.grp)
    ORDER BY (r.series_id=l.series_id) DESC NULLS LAST,r.submitted_at DESC LIMIT 100
   ) v
  ) opts ON true;
 END IF;
 RETURN base||jsonb_build_object('timeline',t||jsonb_build_object('milestones',result,'task_count',total_tasks,'completed_task_count',completed_tasks,'review_groups',review_groups_json));
END $$;

-- Existing timeline API is the authority for dates, assignment, pause and extension rules.
-- Dedicated checklist actions use the same role/session gate and service-first lock order.
CREATE OR REPLACE FUNCTION public.da_crm_project_checklist(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); sid uuid; base jsonb; p crm.r10_timelines%ROWTYPE; task record;
 day_n integer; item_n integer; checked_value boolean; grp text; series uuid; previous uuid;
BEGIN
 IF p_action IS NULL OR p_action NOT IN ('read','start','extend','external_wait','external_resume','set_task','link_review')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID CHECKLIST REQUEST' USING ERRCODE='22023'; END IF;
 sid:=(p_data->>'service_id')::uuid;
 IF p_action IN ('read','start','extend','external_wait','external_resume') THEN
  base:=public.da_crm_project_timeline(p_hash,p_action,p_data);
  RETURN crm.r11_checklist_snapshot(sid,base);
 END IF;
 -- Recheck authoritative assignment and Edit Mode inside DB after locking the service.
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM crm.sessions ss WHERE ss.token_hash=p_hash AND ss.user_id=u AND ss.expires_at>now() AND NOT ss.audit_mode)
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.r4_services WHERE id=sid FOR UPDATE;
 base:=public.da_crm_project_timeline(p_hash,'read',jsonb_build_object('service_id',sid));
 IF NOT coalesce((base->>'can_edit')::boolean,false) THEN RAISE EXCEPTION 'ONLY ASSIGNED DEVELOPER OR SUPER ADMIN EDIT MODE' USING ERRCODE='42501'; END IF;
 SELECT * INTO p FROM crm.r10_timelines WHERE service_id=sid FOR UPDATE;
 IF NOT FOUND OR (p_data->>'version')::bigint IS DISTINCT FROM p.version THEN RAISE EXCEPTION 'TIMELINE VERSION CHANGED' USING ERRCODE='40001'; END IF;
 IF p_action='set_task' THEN
  day_n:=(p_data->>'task_day')::integer;item_n:=(p_data->>'task_id')::integer;
  IF jsonb_typeof(p_data->'checked') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID TASK STATE' USING ERRCODE='22023'; END IF;
  checked_value:=(p_data->>'checked')::boolean;
  SELECT * INTO task FROM crm.r11_task_state(sid) s WHERE s.task_day=day_n AND s.task_no=item_n;
  IF NOT FOUND OR task.kind<>'MANUAL' OR NOT task.manual_editable THEN RAISE EXCEPTION 'TASK IS CONTROLLED BY EXISTING WORKFLOW' USING ERRCODE='42501'; END IF;
  IF checked_value=(task.done_at IS NOT NULL) THEN RETURN crm.r11_checklist_snapshot(sid,base); END IF;
  INSERT INTO crm.r11_task_checks(service_id,task_day,task_no,checked,changed_at,changed_by)
  VALUES(sid,day_n,item_n,checked_value,now(),u)
  ON CONFLICT(service_id,task_day,task_no) DO UPDATE SET checked=EXCLUDED.checked,changed_at=EXCLUDED.changed_at,changed_by=EXCLUDED.changed_by;
  INSERT INTO crm.r11_task_events(service_id,event_kind,task_day,task_no,actor_id)
  VALUES(sid,CASE WHEN checked_value THEN 'TASK_CHECK' ELSE 'TASK_UNCHECK' END,day_n,item_n,u);
 ELSE
  grp:=p_data->>'review_group';series:=(p_data->>'series_id')::uuid;
  IF NOT EXISTS(SELECT 1 FROM crm.r11_task_specs(sid) s WHERE s.review_group=grp AND s.kind IN ('COMPANY','CUSTOMER'))
  OR NOT EXISTS(SELECT 1 FROM crm.r8_review_versions r WHERE r.service_id=sid AND r.series_id=series AND crm.r11_review_kind(grp,r.kind)
      AND NOT EXISTS(SELECT 1 FROM crm.r8_review_versions z WHERE z.service_id=r.service_id AND z.series_id=r.series_id AND z.version>r.version))
  OR EXISTS(SELECT 1 FROM crm.r8_review_versions r WHERE r.service_id=sid AND r.series_id=series AND r.submitted_at<p.assignment_at)
  OR EXISTS(SELECT 1 FROM crm.r11_review_links l WHERE l.service_id=sid AND l.series_id=series AND l.review_group<>grp)
  THEN RAISE EXCEPTION 'CHOOSE A MATCHING REVIEW FROM THIS SERVICE' USING ERRCODE='22023'; END IF;
  SELECT l.series_id INTO previous FROM crm.r11_review_links l WHERE l.service_id=sid AND l.review_group=grp;
  IF previous IS NOT DISTINCT FROM series THEN RETURN crm.r11_checklist_snapshot(sid,base); END IF;
  -- Assigned developer can set the source once. Super Admin Edit Mode can correct a mistaken link; logged.
  IF previous IS NOT NULL AND NOT crm.super_edit_active(p_hash,u) THEN RAISE EXCEPTION 'SUPER ADMIN EDIT MODE REQUIRED TO CHANGE REVIEW LINK' USING ERRCODE='42501'; END IF;
  INSERT INTO crm.r11_review_links(service_id,review_group,series_id,linked_at,linked_by) VALUES(sid,grp,series,now(),u)
  ON CONFLICT(service_id,review_group) DO UPDATE SET series_id=EXCLUDED.series_id,linked_at=EXCLUDED.linked_at,linked_by=EXCLUDED.linked_by;
  INSERT INTO crm.r11_task_events(service_id,event_kind,review_group,series_id,previous_series_id,actor_id) VALUES(sid,'REVIEW_LINK',grp,series,previous,u);
 END IF;
 UPDATE crm.r10_timelines SET version=version+1 WHERE service_id=sid;
 base:=public.da_crm_project_timeline(p_hash,'read',jsonb_build_object('service_id',sid));
 RETURN crm.r11_checklist_snapshot(sid,base);
END $$;
REVOKE ALL ON FUNCTION crm.r11_task_specs(uuid),crm.r11_review_kind(text,text),crm.r11_task_state(uuid),crm.r11_checklist_snapshot(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.da_crm_project_checklist(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_project_checklist(text,text,jsonb) TO service_role;
COMMIT;

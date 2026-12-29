BEGIN;
-- One independent timeline per actual service; assignment, stage and permission sources are reused.
CREATE TABLE IF NOT EXISTS crm.r10_timeline_templates (
 family text NOT NULL, setup text NOT NULL, day_no integer NOT NULL CHECK(day_no BETWEEN 1 AND 180),
 task text NOT NULL, evidence text[] NOT NULL DEFAULT '{}', PRIMARY KEY(family,setup,day_no)
);
INSERT INTO crm.r10_timeline_templates(family,setup,day_no,task,evidence) VALUES
('meta_ads','EXISTING',1,'Consultation, requirements & script',ARRAY['Script Prepared']::text[]),
('meta_ads','EXISTING',2,'Creative production, internal review & customer approval',ARRAY['Video Approved']::text[]),
('meta_ads','EXISTING',3,'Campaign setup, testing & launch','{}'::text[]),
('meta_ads','NEW',1,'Consultation, business details & account setup',ARRAY['Business Information Collected']::text[]),
('meta_ads','NEW',2,'Facebook Page & Business setup',ARRAY['Social Media Page Created']::text[]),
('meta_ads','NEW',3,'Page branding & genuine content posting','{}'::text[]),
('meta_ads','NEW',4,'Page activity & account preparation','{}'::text[]),
('meta_ads','NEW',5,'Script preparation',ARRAY['Script Prepared']::text[]),
('meta_ads','NEW',6,'Video production, quality review & customer approval',ARRAY['Video Approved']::text[]),
('meta_ads','NEW',7,'Campaign setup, testing & launch','{}'::text[]),
('google_ads','STANDARD',1,'Consultation & requirements',ARRAY['Customer Consultation Completed']::text[]),
('google_ads','STANDARD',2,'Google Ads account setup',ARRAY['Google Ads Account Setup']::text[]),
('google_ads','STANDARD',3,'Campaign strategy, audience & keyword research',ARRAY['Audience & Keyword Research']::text[]),
('google_ads','STANDARD',4,'Ad creative, review & campaign configuration',ARRAY['Campaign Ready to Launch']::text[]),
('google_ads','STANDARD',5,'Campaign testing & launch','{}'::text[]),
('website','STANDARD',1,'Requirements collection',ARRAY['Requirements Collected']::text[]),
('website','STANDARD',2,'Website research & structure','{}'::text[]),
('website','STANDARD',3,'UI design concept','{}'::text[]),
('website','STANDARD',4,'UI design and review','{}'::text[]),
('website','STANDARD',5,'Design finalisation','{}'::text[]),
('website','STANDARD',6,'Website development — foundation','{}'::text[]),
('website','STANDARD',7,'Website development — pages','{}'::text[]),
('website','STANDARD',8,'Website development — features','{}'::text[]),
('website','STANDARD',9,'Responsive layout and functionality','{}'::text[]),
('website','STANDARD',10,'Content and functionality integration','{}'::text[]),
('website','STANDARD',11,'Product & service integration',ARRAY['Product & Service Integration']::text[]),
('website','STANDARD',12,'Website testing','{}'::text[]),
('website','STANDARD',13,'Customer feedback and revisions','{}'::text[]),
('website','STANDARD',14,'Website deployment','{}'::text[]),
('website','STANDARD',15,'Website completion / delivery','{}'::text[]),
('crm','STANDARD',1,'Business requirements analysis',ARRAY['Business Requirements Analysis']::text[]),
('crm','STANDARD',2,'Workflow planning','{}'::text[]),
('crm','STANDARD',3,'Data and permission mapping','{}'::text[]),
('crm','STANDARD',4,'CRM configuration','{}'::text[]),
('crm','STANDARD',5,'CRM development — core','{}'::text[]),
('crm','STANDARD',6,'CRM development — modules','{}'::text[]),
('crm','STANDARD',7,'CRM development — access','{}'::text[]),
('crm','STANDARD',8,'CRM development — integrations','{}'::text[]),
('crm','STANDARD',9,'Process automation','{}'::text[]),
('crm','STANDARD',10,'Workflow validation','{}'::text[]),
('crm','STANDARD',11,'Reporting and operational checks','{}'::text[]),
('crm','STANDARD',12,'CRM testing','{}'::text[]),
('crm','STANDARD',13,'Training and customer feedback','{}'::text[]),
('crm','STANDARD',14,'Final adjustments','{}'::text[]),
('crm','STANDARD',15,'CRM completion / delivery','{}'::text[]),
('seo','STANDARD',1,'Keyword research',ARRAY['Keyword Research']::text[]),
('seo','STANDARD',2,'Competitor analysis',ARRAY['Competitor Analysis']::text[]),
('seo','STANDARD',3,'Technical SEO setup',ARRAY['Technical SEO Setup']::text[]),
('seo','STANDARD',4,'Indexing setup',ARRAY['Google Indexing Setup']::text[]),
('seo','STANDARD',5,'Robots.txt configuration',ARRAY['Robots.txt Configuration']::text[]),
('seo','STANDARD',6,'SEO tools integration',ARRAY['SEO Tools Integration']::text[]),
('seo','STANDARD',7,'Initial SEO verification & activation','{}'::text[]),
('gmb','STANDARD',1,'Business profile setup',ARRAY['Business Profile Setup']::text[]),
('gmb','STANDARD',2,'Business information & local optimisation',ARRAY['Business Information Optimization']::text[]),
('gmb','STANDARD',3,'Profile verification & live','{}'::text[]),
('social','STANDARD',1,'Business information collection',ARRAY['Business Information Collected']::text[]),
('social','STANDARD',2,'Social media audit',ARRAY['Social Media Audit']::text[]),
('social','STANDARD',3,'Content strategy planning',ARRAY['Content Strategy Planning']::text[]),
('social','STANDARD',4,'Content calendar',ARRAY['Content Calendar Prepared']::text[]),
('social','STANDARD',5,'Content creation','{}'::text[]),
('social','STANDARD',6,'Content approval & scheduling',ARRAY['Content Scheduled']::text[]),
('social','STANDARD',7,'Initial content publishing & service activation','{}'::text[]),
('whatsapp_api','STANDARD',1,'Business information collection',ARRAY['Business Information Collected']::text[]),
('whatsapp_api','STANDARD',2,'Business account setup',ARRAY['Business Account Setup']::text[]),
('whatsapp_api','STANDARD',3,'WhatsApp API configuration',ARRAY['WhatsApp API Configuration']::text[]),
('whatsapp_api','STANDARD',4,'Platform approval / business verification','{}'::text[]),
('whatsapp_api','STANDARD',5,'Message templates and review','{}'::text[]),
('whatsapp_api','STANDARD',6,'Integration and testing','{}'::text[]),
('whatsapp_api','STANDARD',7,'WhatsApp API activation / delivery','{}'::text[]),
('app','STANDARD',1,'Requirements and business objectives','{}'::text[]),
('app','STANDARD',2,'Technical feasibility and research','{}'::text[]),
('app','STANDARD',3,'Scope and workflow mapping','{}'::text[]),
('app','STANDARD',4,'Architecture planning','{}'::text[]),
('app','STANDARD',5,'Screen structure','{}'::text[]),
('app','STANDARD',6,'UI/UX concept','{}'::text[]),
('app','STANDARD',7,'UI/UX design — core screens','{}'::text[]),
('app','STANDARD',8,'UI/UX design — supporting screens','{}'::text[]),
('app','STANDARD',9,'UI review and feedback','{}'::text[]),
('app','STANDARD',10,'Design finalisation','{}'::text[]),
('app','STANDARD',11,'App development — foundation','{}'::text[]),
('app','STANDARD',12,'Authentication and navigation','{}'::text[]),
('app','STANDARD',13,'Core feature development','{}'::text[]),
('app','STANDARD',14,'Core feature development — continued','{}'::text[]),
('app','STANDARD',15,'Data and API integration','{}'::text[]),
('app','STANDARD',16,'App development — modules','{}'::text[]),
('app','STANDARD',17,'App development — modules continued','{}'::text[]),
('app','STANDARD',18,'Validation and permissions','{}'::text[]),
('app','STANDARD',19,'Device and UI compatibility','{}'::text[]),
('app','STANDARD',20,'Feature integration','{}'::text[]),
('app','STANDARD',21,'Integration checks','{}'::text[]),
('app','STANDARD',22,'Functional testing','{}'::text[]),
('app','STANDARD',23,'Device testing','{}'::text[]),
('app','STANDARD',24,'Bug fixes','{}'::text[]),
('app','STANDARD',25,'Regression testing','{}'::text[]),
('app','STANDARD',26,'Customer review','{}'::text[]),
('app','STANDARD',27,'Final revisions','{}'::text[]),
('app','STANDARD',28,'Release preparation','{}'::text[]),
('app','STANDARD',29,'Release verification','{}'::text[]),
('app','STANDARD',30,'App publication / delivery','{}'::text[])
ON CONFLICT(family,setup,day_no) DO UPDATE SET task=EXCLUDED.task,evidence=EXCLUDED.evidence;
CREATE TABLE IF NOT EXISTS crm.r10_timelines (
 service_id uuid PRIMARY KEY REFERENCES crm.r4_services(id) ON DELETE RESTRICT,
 family text NOT NULL, setup text NOT NULL CHECK(setup IN ('EXISTING','NEW','STANDARD','CUSTOM')),
 assignment_at timestamptz NOT NULL, days integer NOT NULL CHECK(days BETWEEN 1 AND 180),
 extra_days integer NOT NULL DEFAULT 0 CHECK(extra_days BETWEEN 0 AND 365),
 created_at timestamptz NOT NULL DEFAULT now(), created_by uuid REFERENCES crm.profiles(id),
 version bigint NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS crm.r10_timeline_days (
 service_id uuid NOT NULL REFERENCES crm.r10_timelines(service_id) ON DELETE RESTRICT,
 day_no integer NOT NULL CHECK(day_no BETWEEN 1 AND 180), task text NOT NULL, evidence text[] NOT NULL DEFAULT '{}',
 confirmed_at timestamptz, confirmed_by uuid REFERENCES crm.profiles(id), PRIMARY KEY(service_id,day_no)
);
CREATE TABLE IF NOT EXISTS crm.r10_timeline_events (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 service_id uuid NOT NULL REFERENCES crm.r10_timelines(service_id) ON DELETE RESTRICT,
 kind text NOT NULL CHECK(kind IN ('BASELINE_STAGE','CAMPAIGN_LIVE','EXTERNAL_WAIT','EXTERNAL_RESUME','CAMPAIGN_WAIT','CAMPAIGN_RESUME','EXTEND','MARK_DONE')),
 label text NOT NULL DEFAULT '', detail text NOT NULL DEFAULT '', actor_id uuid REFERENCES crm.profiles(id), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS r10_timeline_events_lookup ON crm.r10_timeline_events(service_id,created_at,id);
ALTER TABLE crm.r10_timeline_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r10_timelines ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r10_timeline_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r10_timeline_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r10_timeline_templates,crm.r10_timelines,crm.r10_timeline_days,crm.r10_timeline_events FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION crm.r10_duration(f text,s text) RETURNS integer
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE f WHEN 'meta_ads' THEN CASE s WHEN 'EXISTING' THEN 3 WHEN 'NEW' THEN 7 END
 WHEN 'google_ads' THEN 5 WHEN 'website' THEN 15 WHEN 'crm' THEN 15 WHEN 'seo' THEN 7
 WHEN 'gmb' THEN 3 WHEN 'social' THEN 7 WHEN 'whatsapp_api' THEN 7 WHEN 'app' THEN 30 END
$$;
CREATE OR REPLACE FUNCTION crm.r10_wait_kind(v text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE
 WHEN v IN ('Script Awaiting Approval','Video Awaiting Approval','Awaiting Customer Approval','Content Awaiting Approval') THEN 'CUSTOMER_APPROVAL'
 WHEN v IN ('Awaiting Customer Response') THEN 'CUSTOMER'
 WHEN v IN ('Meta Approval in Progress','Template Approval','Business Verification') THEN 'PLATFORM'
 WHEN v IN ('Work On Hold – Payment Pending','Work On Hold - Payment Pending') THEN 'PAYMENT'
 END
$$;
CREATE OR REPLACE FUNCTION crm.r10_terminal(f text,v text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE WHEN f IN ('meta_ads','google_ads') THEN false ELSE coalesce(
 v IN ('Project Completed','Project Handed Over')
 OR CASE f WHEN 'website' THEN v IN ('Website Completed','Website Delivered','Website Handed Over')
 WHEN 'crm' THEN v IN ('CRM Delivered','CRM Handed Over')
 WHEN 'seo' THEN v='SEO Active' WHEN 'gmb' THEN v='Business Profile Live'
 WHEN 'social' THEN v='Social Media Management Active'
 WHEN 'whatsapp_api' THEN v IN ('WhatsApp API Live','WhatsApp API Delivered','Service Delivered')
 WHEN 'app' THEN v IN ('App Published','App Delivered','App Handed Over') ELSE false END,false) END
$$;
-- Map only known customer-safe labels. Unknown custom values are not exposed as public notes.
CREATE OR REPLACE FUNCTION crm.r10_public_stage(f text,v text) RETURNS text
LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT label FROM crm.r9_stage_choices WHERE family=f AND value=v),
 (SELECT label FROM crm.r9_stage_labels WHERE value=v),CASE WHEN v IS NULL THEN 'No stage recorded' ELSE 'Work progress updated' END)
$$;
CREATE OR REPLACE FUNCTION crm.r10_init(sid uuid,f text,st text,assigned timestamptz,d integer,actor uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE raw text; delayed_count bigint;
BEGIN
 IF assigned IS NULL OR assigned>now() OR d IS NULL OR d NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'INVALID ASSIGNMENT OR DURATION' USING ERRCODE='22023'; END IF;
 IF (f='meta_ads' AND (st NOT IN ('NEW','EXISTING') OR d IS DISTINCT FROM crm.r10_duration(f,st)))
 OR (f<>'meta_ads' AND crm.r10_duration(f,'STANDARD') IS NOT NULL AND (st<>'STANDARD' OR d IS DISTINCT FROM crm.r10_duration(f,st)))
 OR (f<>'meta_ads' AND crm.r10_duration(f,'STANDARD') IS NULL AND st<>'CUSTOM') THEN RAISE EXCEPTION 'INVALID TIMELINE RULE' USING ERRCODE='22023'; END IF;
 INSERT INTO crm.r10_timelines(service_id,family,setup,assignment_at,days,created_by)
 VALUES(sid,f,st,assigned,d,actor) ON CONFLICT(service_id) DO NOTHING;
 IF NOT FOUND THEN RETURN false; END IF;
 IF st='CUSTOM' THEN
  INSERT INTO crm.r10_timeline_days(service_id,day_no,task)
  SELECT sid,g,CASE WHEN g=d THEN 'Project completion / delivery' WHEN g=1 THEN 'Requirements & planning' ELSE 'Scheduled project work' END FROM generate_series(1,d) g;
 ELSE
  INSERT INTO crm.r10_timeline_days(service_id,day_no,task,evidence)
  SELECT sid,day_no,task,evidence FROM crm.r10_timeline_templates WHERE family=f AND setup=st AND day_no<=d;
  IF NOT FOUND OR (SELECT count(*) FROM crm.r10_timeline_days WHERE service_id=sid)<>d THEN RAISE EXCEPTION 'TIMELINE TEMPLATE MISSING'; END IF;
 END IF;
 -- For existing work with no recorded stage event, record only the observed current stage now.
 SELECT ss.raw_stage,CASE WHEN ss.campaign_live=0 THEN ss.campaign_delayed ELSE 0 END INTO raw,delayed_count FROM crm.r9_service_snapshot ss WHERE ss.id=sid;
 IF delayed_count>0 THEN INSERT INTO crm.r10_timeline_events(service_id,kind,label) VALUES(sid,'CAMPAIGN_WAIT','CUSTOMER'); END IF;
 IF raw IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm.r9_stage_events WHERE service_id=sid AND created_at>=assigned)
 AND crm.r10_wait_kind(crm.r9_label(raw)) IS NOT NULL THEN
  INSERT INTO crm.r10_timeline_events(service_id,kind,label) VALUES(sid,'BASELINE_STAGE',crm.r9_label(raw));
 END IF;
 RETURN true;
END $$;
-- First assignment auto-creates fixed-duration timelines. Reassignment never resets a plan.
CREATE OR REPLACE FUNCTION crm.r10_assignment_create() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE x crm.r9_service_snapshot%ROWTYPE; d integer; first_assignment timestamptz;
BEGIN
 IF NEW.ended_at IS NOT NULL THEN RETURN NEW; END IF;
 SELECT * INTO x FROM crm.r9_service_snapshot WHERE id=NEW.r4_service_id;
 IF NOT FOUND OR x.service_state<>'ACTIVE' OR NEW.role::text<>(CASE WHEN x.category='PRIMARY' THEN 'PRIMARY_DEV' ELSE 'MAJOR_DEV' END)
 OR (x.bucket IN ('LIVE','PERMANENTLY_CLOSED') OR crm.r10_terminal(x.family,x.stage_label)) THEN RETURN NEW; END IF;
 IF x.family='meta_ads' THEN RETURN NEW; END IF;
 d:=crm.r10_duration(x.family,'STANDARD');
 IF d IS NOT NULL THEN
  SELECT min(a.assigned_at) INTO first_assignment FROM crm.r4_service_assignments a WHERE a.r4_service_id=x.id AND a.role=NEW.role;
  IF first_assignment IS NOT NULL AND first_assignment<=now() THEN PERFORM crm.r10_init(x.id,x.family,'STANDARD',first_assignment,d,NULL); END IF;
 END IF; RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r10_assignment_create ON crm.r4_service_assignments;
CREATE TRIGGER r10_assignment_create AFTER INSERT ON crm.r4_service_assignments FOR EACH ROW EXECUTE FUNCTION crm.r10_assignment_create();
-- Live completion evidence is captured at the real transition, not invented at read time.
CREATE OR REPLACE FUNCTION crm.r10_campaign_live() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE sid uuid; f text; delayed boolean; previous_kind text;
BEGIN
 IF TG_OP='UPDATE' THEN IF OLD.status=NEW.status AND OLD.project_id=NEW.project_id AND OLD.platform=NEW.platform THEN RETURN NEW; END IF; END IF;
 f:=CASE NEW.platform::text WHEN 'META' THEN 'meta_ads' WHEN 'GOOGLE' THEN 'google_ads' END;
 IF f IS NULL THEN RETURN NEW; END IF;
 -- A legacy project-platform stage cannot distinguish multiple simultaneous service instances.
 SELECT s.id INTO sid FROM crm.r9_service_snapshot s JOIN crm.r10_timelines t ON t.service_id=s.id
 WHERE s.project_id=NEW.project_id AND s.family=f AND s.service_state='ACTIVE'
 AND 1=(SELECT count(*) FROM crm.r9_service_snapshot z WHERE z.project_id=s.project_id AND z.family=f AND z.service_state='ACTIVE');
 IF sid IS NOT NULL THEN
  IF NEW.status::text='LIVE' THEN INSERT INTO crm.r10_timeline_events(service_id,kind,label) VALUES(sid,'CAMPAIGN_LIVE','Campaign Live'); END IF;
  SELECT (s.campaign_live=0 AND s.campaign_delayed>0) INTO delayed FROM crm.r9_service_snapshot s WHERE s.id=sid;
  SELECT kind INTO previous_kind FROM crm.r10_timeline_events e WHERE e.service_id=sid AND e.kind IN ('CAMPAIGN_WAIT','CAMPAIGN_RESUME') ORDER BY e.created_at DESC,e.id DESC LIMIT 1;
  IF delayed AND previous_kind IS DISTINCT FROM 'CAMPAIGN_WAIT' THEN INSERT INTO crm.r10_timeline_events(service_id,kind,label) VALUES(sid,'CAMPAIGN_WAIT','CUSTOMER');
  ELSIF NOT delayed AND previous_kind='CAMPAIGN_WAIT' THEN INSERT INTO crm.r10_timeline_events(service_id,kind) VALUES(sid,'CAMPAIGN_RESUME'); END IF;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r10_campaign_live ON crm.campaigns;
CREATE TRIGGER r10_campaign_live AFTER INSERT OR UPDATE OF status ON crm.campaigns FOR EACH ROW EXECUTE FUNCTION crm.r10_campaign_live();
-- First actual recorded terminal evidence, including historical stage events, never clock-based.
CREATE OR REPLACE FUNCTION crm.r10_completed(sid uuid) RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT min(t.at) FROM (
  SELECT e.created_at AS at FROM crm.r10_timelines p JOIN crm.r9_stage_events e ON e.service_id=p.service_id
   WHERE p.service_id=sid AND e.created_at>=p.assignment_at AND crm.r10_terminal(p.family,crm.r9_label(e.stage))
  UNION ALL SELECT e.created_at FROM crm.r10_timeline_events e JOIN crm.r10_timelines p ON p.service_id=e.service_id
   WHERE e.service_id=sid AND e.kind='CAMPAIGN_LIVE' AND p.family IN ('meta_ads','google_ads') AND e.created_at>=p.assignment_at
 ) t
$$;
-- Derived real pause intervals (stage history, released approval records, explicit external waiting).
-- Daily calendar semantics: a delay crossing midnight IST excludes that date once; same-day waiting adds zero full calendar days.
CREATE OR REPLACE FUNCTION crm.r10_wait_ranges(sid uuid,cutoff timestamptz) RETURNS TABLE(wait_from timestamptz,wait_until timestamptz,reason text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH p AS (SELECT * FROM crm.r10_timelines WHERE service_id=sid),
 stage_events AS (
 SELECT e.created_at AS at,e.id,crm.r9_label(e.stage) AS stage FROM crm.r9_stage_events e,p WHERE e.service_id=p.service_id AND e.created_at>=p.assignment_at AND e.created_at<=cutoff
 UNION ALL SELECT e.created_at,-e.id,e.label FROM crm.r10_timeline_events e,p WHERE e.service_id=p.service_id AND e.kind='BASELINE_STAGE' AND e.created_at<=cutoff
 ), stage_ranges AS (
 SELECT at,lead(at,1,cutoff) OVER(ORDER BY at,id) AS next_at,crm.r10_wait_kind(stage) AS kind FROM stage_events
 ), external AS (
 SELECT e.created_at AS at,lead(e.created_at,1,cutoff) OVER(ORDER BY e.created_at,e.id) AS next_at,e.kind,e.label
 FROM crm.r10_timeline_events e,p WHERE e.service_id=p.service_id AND e.kind IN ('EXTERNAL_WAIT','EXTERNAL_RESUME') AND e.created_at<=cutoff
 ), campaign_wait AS (
 SELECT e.created_at AS at,lead(e.created_at,1,cutoff) OVER(ORDER BY e.created_at,e.id) AS next_at,e.kind,e.label
 FROM crm.r10_timeline_events e,p WHERE e.service_id=p.service_id AND e.kind IN ('CAMPAIGN_WAIT','CAMPAIGN_RESUME') AND e.created_at<=cutoff
 ), intervals AS (
 SELECT r.at AS a,CASE WHEN r.kind='CUSTOMER_APPROVAL' THEN least(r.next_at,coalesce((SELECT min(v.customer_at) FROM crm.r8_review_versions v WHERE v.service_id=sid AND v.customer_at>=r.at),r.next_at)) ELSE r.next_at END AS b,r.kind AS why FROM stage_ranges r WHERE r.kind IS NOT NULL
 UNION ALL
 SELECT greatest(v.released_at,p.assignment_at),least(cutoff,coalesce(v.customer_at,cutoff),
   coalesce((SELECT min(n.submitted_at) FROM crm.r8_review_versions n WHERE n.series_id=v.series_id AND n.version>v.version),cutoff)),'CUSTOMER_APPROVAL'
 FROM crm.r8_review_versions v,p WHERE v.service_id=p.service_id AND v.released_at IS NOT NULL AND v.released_at<=cutoff
 UNION ALL SELECT e.at,e.next_at,e.label FROM external e WHERE e.kind='EXTERNAL_WAIT'
 UNION ALL SELECT e.at,e.next_at,e.label FROM campaign_wait e WHERE e.kind='CAMPAIGN_WAIT'
 ) SELECT a,b,why FROM intervals WHERE a<b
$$;
CREATE OR REPLACE FUNCTION crm.r10_snapshot(sid uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE p crm.r10_timelines%ROWTYPE; done_at timestamptz; cutoff timestamptz; start_date date; today date; paused boolean; result jsonb;
BEGIN
 SELECT * INTO p FROM crm.r10_timelines WHERE service_id=sid;
 IF NOT FOUND THEN RETURN NULL; END IF;
 done_at:=crm.r10_completed(sid);cutoff:=coalesce(done_at,now());
 today:=(cutoff AT TIME ZONE 'Asia/Kolkata')::date;start_date:=(p.assignment_at AT TIME ZONE 'Asia/Kolkata')::date;
 paused:=done_at IS NULL AND EXISTS(SELECT 1 FROM crm.r10_wait_ranges(sid,now()) w WHERE w.wait_until=now());
 WITH waits AS MATERIALIZED (SELECT * FROM crm.r10_wait_ranges(sid,cutoff)),
 pauses AS MATERIALIZED (
 SELECT DISTINCT d::date AS d FROM waits w CROSS JOIN LATERAL
 generate_series((w.wait_from AT TIME ZONE 'Asia/Kolkata')::date::timestamp,((w.wait_until AT TIME ZONE 'Asia/Kolkata')::date-1)::timestamp,interval '1 day') d
 WHERE d::date>=start_date
 ), schedule AS MATERIALIZED (
 SELECT d::date AS d,row_number() OVER(ORDER BY d)::integer AS n
 FROM generate_series(start_date::timestamp,(greatest(start_date,today)+p.days+p.extra_days+1)::timestamp,interval '1 day') d
 WHERE NOT EXISTS(SELECT 1 FROM pauses ps WHERE ps.d=d::date)
 ), milestones AS (
 SELECT m.day_no AS milestone,CASE WHEN m.day_no=p.days THEN p.days+p.extra_days ELSE m.day_no END AS pos,m.task,
 CASE WHEN m.day_no=p.days THEN done_at ELSE least(m.confirmed_at,(SELECT min(e.created_at) FROM crm.r9_stage_events e WHERE e.service_id=sid AND e.created_at>=p.assignment_at AND e.created_at<=cutoff AND crm.r9_label(e.stage)=ANY(m.evidence))) END AS actual
 FROM crm.r10_timeline_days m WHERE m.service_id=sid
 UNION ALL SELECT NULL,g,'Extended project work',NULL::timestamptz FROM generate_series(p.days,p.days+p.extra_days-1) g
 ), dated AS (
 SELECT m.*,s.d FROM milestones m JOIN schedule s ON s.n=m.pos
 ), details AS (
 SELECT d.*,CASE WHEN actual IS NOT NULL THEN 'COMPLETED' WHEN done_at IS NOT NULL THEN 'NOT_RECORDED' WHEN d.d<today THEN 'DELAYED' WHEN d.d=today THEN CASE WHEN paused THEN 'PAUSED' ELSE 'IN_PROGRESS' END ELSE 'UPCOMING' END AS status,
 (SELECT coalesce(jsonb_agg(jsonb_build_object('stage',crm.r10_public_stage(p.family,e.stage),'at',e.created_at) ORDER BY e.created_at,e.id),'[]'::jsonb)
 FROM crm.r9_stage_events e WHERE e.service_id=sid AND e.created_at>=p.assignment_at AND e.created_at<=cutoff AND (e.created_at AT TIME ZONE 'Asia/Kolkata')::date=d.d) AS updates
 FROM dated d
 )
 SELECT jsonb_build_object('setup',p.setup,'days',p.days,'extension_days',p.extra_days,'version',p.version,'start_date',start_date,
 'original_due',start_date+p.days-1,'expected_due',(SELECT d FROM schedule WHERE n=p.days+p.extra_days),'completed_at',done_at,
 'paused',paused,'pause_days',(SELECT count(*) FROM pauses),'today',(now() AT TIME ZONE 'Asia/Kolkata')::date,
 'wait_reasons',(SELECT coalesce(jsonb_agg(DISTINCT reason),'[]'::jsonb) FROM waits WHERE wait_until=cutoff AND paused),
 'external_wait',(SELECT CASE WHEN kind='EXTERNAL_WAIT' THEN label END FROM crm.r10_timeline_events WHERE service_id=sid AND kind IN ('EXTERNAL_WAIT','EXTERNAL_RESUME') ORDER BY created_at DESC,id DESC LIMIT 1),
 'milestones',(SELECT coalesce(jsonb_agg(jsonb_build_object('day',pos,'milestone',milestone,'date',d,'task',task,'actual_at',actual,'status',status,'updates',updates) ORDER BY pos),'[]'::jsonb) FROM details),
 'recent_updates',(SELECT coalesce(jsonb_agg(jsonb_build_object('stage',q.stage,'at',q.at) ORDER BY q.at DESC),'[]'::jsonb) FROM (SELECT crm.r10_public_stage(p.family,e.stage) AS stage,e.created_at AS at FROM crm.r9_stage_events e WHERE e.service_id=sid AND e.created_at>=p.assignment_at ORDER BY e.created_at DESC,e.id DESC LIMIT 20) q))
 INTO result;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.da_crm_project_timeline(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text:=crm.r7_mode(u); sid uuid; x crm.r9_service_snapshot%ROWTYPE; p crm.r10_timelines%ROWTYPE; detail jsonb; out_data jsonb;
 can_edit boolean; can_extend boolean; assigned timestamptz; duration integer; setup text; event_name text; val text; v bigint; day integer; done_at timestamptz;
BEGIN
 IF mode IS NULL OR p_action IS NULL OR p_action NOT IN ('read','start','mark_done','extend','external_wait','external_resume')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now()) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 sid:=(p_data->>'service_id')::uuid;
 IF p_action<>'read' THEN PERFORM 1 FROM crm.r4_services WHERE id=sid FOR UPDATE; END IF;
 SELECT * INTO x FROM crm.r9_service_snapshot WHERE id=sid;
 IF NOT FOUND OR NOT crm.r7_can(u,x.customer_id,sid) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 can_extend:=crm.super_edit_active(p_hash,u);
 can_edit:=(mode='DEV' OR can_extend) AND x.service_state='ACTIVE' AND EXISTS(SELECT 1 FROM crm.sessions ss WHERE ss.token_hash=p_hash AND ss.user_id=u AND ss.expires_at>now() AND NOT ss.audit_mode);
 SELECT min(a.assigned_at) INTO assigned FROM crm.r4_service_assignments a WHERE a.r4_service_id=sid AND a.role::text=(CASE WHEN x.category='PRIMARY' THEN 'PRIMARY_DEV' ELSE 'MAJOR_DEV' END);
 IF p_action='start' THEN
  IF NOT can_edit OR assigned IS NULL OR x.service_state<>'ACTIVE' OR (x.bucket IN ('LIVE','PERMANENTLY_CLOSED') OR crm.r10_terminal(x.family,x.stage_label)) THEN RAISE EXCEPTION 'FORBIDDEN OR PROJECT ALREADY COMPLETE' USING ERRCODE='42501'; END IF;
  setup:=CASE WHEN x.family='meta_ads' THEN p_data->>'setup' WHEN crm.r10_duration(x.family,'STANDARD') IS NULL THEN 'CUSTOM' ELSE 'STANDARD' END;
  duration:=CASE WHEN setup='CUSTOM' THEN (p_data->>'days')::integer ELSE crm.r10_duration(x.family,setup) END;
  IF setup IS NULL OR duration IS NULL OR duration NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'CHOOSE A VALID TIMELINE' USING ERRCODE='22023'; END IF;
  IF NOT crm.r10_init(sid,x.family,setup,assigned,duration,u) THEN RAISE EXCEPTION 'TIMELINE ALREADY EXISTS' USING ERRCODE='40001'; END IF;
 ELSIF p_action<>'read' THEN
  SELECT * INTO p FROM crm.r10_timelines WHERE service_id=sid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'START TIMELINE FIRST' USING ERRCODE='22023'; END IF;
  v:=(p_data->>'version')::bigint;
  IF v IS DISTINCT FROM p.version THEN RAISE EXCEPTION 'TIMELINE VERSION CHANGED' USING ERRCODE='40001'; END IF;
  done_at:=crm.r10_completed(sid);
  IF done_at IS NOT NULL OR x.service_state<>'ACTIVE' THEN RAISE EXCEPTION 'TIMELINE IS READ ONLY' USING ERRCODE='42501'; END IF;
  IF p_action='extend' THEN
   duration:=(p_data->>'days')::integer;val:=btrim(coalesce(p_data->>'reason',''));
   IF NOT can_extend THEN RAISE EXCEPTION 'SUPER ADMIN EDIT MODE REQUIRED' USING ERRCODE='42501'; END IF;
   IF duration IS NULL OR duration<1 OR p.extra_days+duration>365 OR length(val) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'INVALID EXTENSION' USING ERRCODE='22023'; END IF;
   UPDATE crm.r10_timelines SET extra_days=extra_days+duration WHERE service_id=sid;
   INSERT INTO crm.r10_timeline_events(service_id,kind,label,detail,actor_id) VALUES(sid,'EXTEND',duration::text,val,u);
  ELSE
   IF NOT can_edit THEN RAISE EXCEPTION 'ONLY ASSIGNED DEVELOPER OR SUPER ADMIN EDIT MODE' USING ERRCODE='42501'; END IF;
   IF p_action='mark_done' THEN
    day:=(p_data->>'day')::integer;
    IF day IS NULL OR day<1 OR day>=p.days THEN RAISE EXCEPTION 'FINAL COMPLETION MUST COME FROM ACTUAL PROJECT STATUS' USING ERRCODE='22023'; END IF;
    UPDATE crm.r10_timeline_days SET confirmed_at=now(),confirmed_by=u WHERE service_id=sid AND day_no=day AND confirmed_at IS NULL;
    IF NOT FOUND THEN RAISE EXCEPTION 'ALREADY CONFIRMED' USING ERRCODE='40001'; END IF;
    INSERT INTO crm.r10_timeline_events(service_id,kind,label,actor_id) VALUES(sid,'MARK_DONE',day::text,u);
   ELSE
    SELECT kind INTO event_name FROM crm.r10_timeline_events WHERE service_id=sid AND kind IN ('EXTERNAL_WAIT','EXTERNAL_RESUME') ORDER BY created_at DESC,id DESC LIMIT 1;
    val:=p_data->>'reason';
    IF p_action='external_wait' THEN
     IF event_name='EXTERNAL_WAIT' OR val IS NULL OR val NOT IN ('CUSTOMER','PLATFORM','PAYMENT') THEN RAISE EXCEPTION 'INVALID WAIT STATE' USING ERRCODE='22023'; END IF;
     INSERT INTO crm.r10_timeline_events(service_id,kind,label,actor_id) VALUES(sid,'EXTERNAL_WAIT',val,u);
    ELSE
     IF event_name IS DISTINCT FROM 'EXTERNAL_WAIT' THEN RAISE EXCEPTION 'NO EXTERNAL WAIT TO RESUME' USING ERRCODE='22023'; END IF;
     INSERT INTO crm.r10_timeline_events(service_id,kind,actor_id) VALUES(sid,'EXTERNAL_RESUME',u);
    END IF;
   END IF;
  END IF;
  UPDATE crm.r10_timelines SET version=version+1 WHERE service_id=sid;
 END IF;
 out_data:=crm.r10_snapshot(sid);
 RETURN jsonb_build_object('service_id',sid,'customer',x.customer,'business',x.business,'label',x.service,'family',x.family,'project_code',x.project_code,
 'stage',crm.r10_public_stage(x.family,x.raw_stage),'bucket',x.bucket,'assignment_date',CASE WHEN assigned IS NOT NULL THEN (assigned AT TIME ZONE 'Asia/Kolkata')::date END,
 'default_days',crm.r10_duration(x.family,'STANDARD'),'can_start',can_edit AND assigned IS NOT NULL AND x.service_state='ACTIVE' AND out_data IS NULL AND x.bucket NOT IN ('LIVE','PERMANENTLY_CLOSED') AND NOT crm.r10_terminal(x.family,x.stage_label),
 'can_edit',can_edit AND x.service_state='ACTIVE' AND coalesce(out_data->>'completed_at','')='',
 'can_extend',can_extend AND x.service_state='ACTIVE' AND coalesce(out_data->>'completed_at','')='',
 'timeline',out_data,'extension_history',(SELECT coalesce(jsonb_agg(jsonb_build_object('days',e.label,'at',e.created_at)||CASE WHEN mode='CUSTOMER' THEN '{}'::jsonb ELSE jsonb_build_object('reason',e.detail) END ORDER BY e.id),'[]'::jsonb) FROM crm.r10_timeline_events e WHERE e.service_id=sid AND e.kind='EXTEND'));
END $$;
REVOKE ALL ON FUNCTION crm.r10_duration(text,text),crm.r10_wait_kind(text),crm.r10_terminal(text,text),crm.r10_public_stage(text,text),crm.r10_init(uuid,text,text,timestamptz,integer,uuid),crm.r10_assignment_create(),crm.r10_campaign_live(),crm.r10_completed(uuid),crm.r10_wait_ranges(uuid,timestamptz),crm.r10_snapshot(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.da_crm_project_timeline(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_project_timeline(text,text,jsonb) TO service_role;
COMMIT;

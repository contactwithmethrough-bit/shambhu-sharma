-- V118: additive support/monitoring. Existing payment, campaign and notification data remain unchanged.
BEGIN;
CREATE TABLE IF NOT EXISTS crm.r7_tickets (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES crm.customers(id),
 service_id uuid,
 kind text NOT NULL CHECK(kind IN ('TICKET','QUERY')),
 subject text NOT NULL CHECK(char_length(btrim(subject)) BETWEEN 1 AND 160),
 description text NOT NULL CHECK(char_length(btrim(description)) BETWEEN 1 AND 2000),
 attachment_url text CHECK(attachment_url IS NULL OR (char_length(attachment_url)<=1000 AND attachment_url ~ '^https://[^[:space:]]+$')),
 status text NOT NULL DEFAULT 'OPEN' CHECK(status IN ('OPEN','IN_PROGRESS','RESOLVED','CLOSED')),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 rm_owner_id uuid REFERENCES crm.profiles(id),
 developer_owner_id uuid REFERENCES crm.profiles(id),
 first_due_on date, due_on date,
 reschedules integer NOT NULL DEFAULT 0 CHECK(reschedules>=0),
 resolved_at timestamptz, resolved_by uuid REFERENCES crm.profiles(id),
 version bigint NOT NULL DEFAULT 1 CHECK(version>0),
 request_key text NOT NULL CHECK(char_length(request_key) BETWEEN 8 AND 128),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(service_id,customer_id) REFERENCES crm.r4_services(id,customer_id),
 UNIQUE(created_by,request_key)
);
CREATE TABLE IF NOT EXISTS crm.r7_ticket_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 ticket_id uuid NOT NULL REFERENCES crm.r7_tickets(id),
 actor_id uuid NOT NULL REFERENCES crm.profiles(id),
 event_type text NOT NULL CHECK(event_type IN ('CREATED','DATE_SET','RESCHEDULED','RESOLVED','CONFIRMED','REOPENED','REPLY')),
 message text NOT NULL CHECK(char_length(btrim(message)) BETWEEN 1 AND 2000),
 old_due_on date,new_due_on date,
 ticket_version bigint NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(ticket_id,ticket_version)
);
-- Read receipts for computed due alerts: no fake notification rows or duplicate daily sends.
CREATE TABLE IF NOT EXISTS crm.r7_alert_reads (
 recipient_id uuid NOT NULL REFERENCES crm.profiles(id),
 alert_key text NOT NULL CHECK(char_length(alert_key) BETWEEN 1 AND 250),
 read_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(recipient_id,alert_key)
);
ALTER TABLE crm.r4_notifications ADD COLUMN IF NOT EXISTS r7_ticket_id uuid REFERENCES crm.r7_tickets(id);
CREATE INDEX IF NOT EXISTS r7_ticket_customer_idx ON crm.r7_tickets(customer_id,updated_at DESC);
CREATE INDEX IF NOT EXISTS r7_ticket_service_idx ON crm.r7_tickets(service_id,status,due_on);
CREATE INDEX IF NOT EXISTS r7_ticket_rm_idx ON crm.r7_tickets(rm_owner_id);
CREATE INDEX IF NOT EXISTS r7_ticket_dev_idx ON crm.r7_tickets(developer_owner_id);
CREATE INDEX IF NOT EXISTS r7_notice_ticket_idx ON crm.r4_notifications(r7_ticket_id) WHERE r7_ticket_id IS NOT NULL;
ALTER TABLE crm.r7_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r7_ticket_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r7_alert_reads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r7_tickets,crm.r7_ticket_events,crm.r7_alert_reads FROM PUBLIC,anon,authenticated,service_role;
-- Scope mirrors R6: customers own account; RM current customer assignment; dev current service/role.
CREATE OR REPLACE FUNCTION crm.r7_mode(u uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN')) THEN 'ADMIN'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM') THEN 'RM'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('PRIMARY_DEV','MAJOR_DEV')) THEN 'DEV'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='CUSTOMER') AND NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role<>'CUSTOMER') THEN 'CUSTOMER' END
 WHERE EXISTS(SELECT 1 FROM crm.profiles WHERE id=u AND state='ACTIVE')
$$;
CREATE OR REPLACE FUNCTION crm.r7_can(u uuid,cid uuid,sid uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM crm.customers c WHERE c.id=cid
 AND NOT EXISTS(SELECT 1 FROM crm.r3d_deleted_customers d WHERE d.customer_id=c.id)
 AND EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED')
 AND (sid IS NULL OR EXISTS(SELECT 1 FROM crm.r4_services s WHERE s.id=sid AND s.customer_id=c.id
 AND EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (s.project_id IS NULL OR s.project_id=j.id))))
 AND (crm.r7_mode(u)='ADMIN' OR (crm.r7_mode(u)='CUSTOMER' AND c.portal_user_id=u)
 OR (crm.r7_mode(u)='RM' AND EXISTS(SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id=c.id AND rm.rm_user_id=u))
 OR (crm.r7_mode(u)='DEV' AND sid IS NOT NULL AND EXISTS(
 SELECT 1 FROM crm.r4_service_assignments a JOIN crm.r4_services s ON s.id=a.r4_service_id
 JOIN crm.roles r ON r.user_id=u AND r.role=a.role
 WHERE a.r4_service_id=sid AND a.assignee_id=u AND a.ended_at IS NULL
 AND ((s.category='PRIMARY' AND a.role='PRIMARY_DEV') OR (s.category='MAJOR' AND a.role='MAJOR_DEV'))
 AND NOT EXISTS(SELECT 1 FROM crm.developer_profiles dp WHERE dp.user_id=u AND dp.role=a.role AND dp.suspended)))))
$$;
-- Send persisted ticket notifications to current authorized recipients, never to unrelated users.
CREATE OR REPLACE FUNCTION crm.r7_notice(t crm.r7_tickets,evt text,actor uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 INSERT INTO crm.r4_notifications(recipient_id,customer_id,r4_service_id,event_type,title,body,dedupe_key,r7_ticket_id)
 SELECT p.id,t.customer_id,t.service_id,'R7_'||evt,
 CASE WHEN evt='RESCHEDULED' AND t.reschedules>=2 AND crm.r7_mode(p.id)='ADMIN' THEN 'Escalation: repeated Reschedule'
 WHEN evt='CREATED' THEN CASE WHEN t.kind='QUERY' THEN 'New customer query' ELSE 'New support ticket' END
 WHEN evt='DATE_SET' THEN 'Resolution date confirmed'
 WHEN evt='RESCHEDULED' THEN 'Ticket rescheduled'
 WHEN evt='RESOLVED' THEN 'Ticket resolved — confirmation pending'
 WHEN evt='CONFIRMED' THEN 'Resolution confirmed'
 WHEN evt='REOPENED' THEN 'Ticket reopened' ELSE 'Ticket reply' END,
 'Open Customer Support to view this update.',
 'r7:ticket:'||t.id::text||':'||t.version::text||':'||p.id::text,t.id
 FROM crm.profiles p WHERE p.state='ACTIVE' AND (p.id<>actor OR (evt='RESCHEDULED' AND t.reschedules>=2 AND crm.r7_mode(p.id)='ADMIN'))
 AND crm.r7_can(p.id,t.customer_id,t.service_id)
 AND p.id IN (
 SELECT r.user_id FROM crm.roles r WHERE r.role IN ('ADMIN','SUPER_ADMIN')
 UNION SELECT c.portal_user_id FROM crm.customers c WHERE c.id=t.customer_id
 UNION SELECT rm.rm_user_id FROM crm.r4_customer_rm rm WHERE rm.customer_id=t.customer_id
 UNION SELECT a.assignee_id FROM crm.r4_service_assignments a WHERE a.r4_service_id=t.service_id AND a.ended_at IS NULL)
 ON CONFLICT(dedupe_key) DO NOTHING
$$;
-- Read-time reminders use real issued service periods, pause and promise guards. No scheduler
-- or external message send. Deterministic keys change only when a deadline/phase changes.
CREATE OR REPLACE FUNCTION crm.r7_alerts(u uuid) RETURNS TABLE(alert_key text,title text,body text,ticket_id uuid,customer_id uuid,due_on date)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 WITH today AS (SELECT (now() AT TIME ZONE 'Asia/Kolkata')::date d),
 pay AS MATERIALIZED (
 SELECT s.id sid,s.customer_id,c.display_name,s.instance_label,bp.id pid,bp.effective_due_date due,today.d,
 greatest(bp.effective_due_date,coalesce(pr.promise_date,bp.effective_due_date)) AS scheduled_due,
 CASE WHEN rm.r4_service_id IS NULL THEN 3 ELSE rm.before_days END AS lead_days,coalesce(rm.on_due,true) AS on_due,CASE WHEN rm.r4_service_id IS NULL THEN 1 ELSE rm.after_days END AS after_days
 FROM crm.r4_services s JOIN crm.customers c ON c.id=s.customer_id
 JOIN crm.r4_billing_periods bp ON bp.member_snapshot ? s.id::text
 CROSS JOIN today
 LEFT JOIN crm.r4_service_reminders rm ON rm.r4_service_id=s.id
 LEFT JOIN LATERAL (SELECT max(p.promise_date) promise_date FROM crm.r4_service_promises p
 WHERE p.r4_service_id=s.id AND p.r4_period_id=bp.id AND p.status='ACTIVE') pr ON true
 WHERE crm.r7_mode(u) IN ('RM','CUSTOMER') AND crm.r7_can(u,s.customer_id,s.id)
 AND bp.effective_due_date IS NOT NULL AND bp.effective_due_date<=today.d+30
 AND crm.r6_reminder_eligible(s.id,bp.id,today.d)
 )
 SELECT 'pay:'||p.sid||':'||p.pid||':'||p.scheduled_due||':'||CASE WHEN p.scheduled_due<p.d THEN 'late' WHEN p.scheduled_due=p.d THEN 'due' ELSE 'upcoming' END,
 CASE WHEN p.scheduled_due<p.d THEN 'Payment overdue' WHEN p.scheduled_due=p.d THEN 'Payment due today' ELSE 'Upcoming payment' END,
 p.display_name||' · '||p.instance_label||' · '||p.scheduled_due,NULL::uuid,p.customer_id,p.scheduled_due
 FROM pay p WHERE (p.scheduled_due>p.d AND p.lead_days IS NOT NULL AND p.scheduled_due<=p.d+p.lead_days) OR (p.scheduled_due=p.d AND p.on_due) OR (p.scheduled_due<p.d AND p.after_days IS NOT NULL AND p.scheduled_due+p.after_days<=p.d)
 UNION ALL
 SELECT 'ticket:'||t.id||':'||t.due_on||':'||t.reschedules||':'||CASE WHEN t.due_on<today.d THEN 'late' ELSE 'due' END,
 CASE WHEN t.due_on<today.d THEN 'Resolution overdue' ELSE 'Resolution due today' END,
 'Open Customer Support to review the due ticket.',t.id,t.customer_id,t.due_on
 FROM crm.r7_tickets t CROSS JOIN today
 WHERE t.status IN ('OPEN','IN_PROGRESS') AND t.due_on<=today.d AND crm.r7_mode(u)<>'CUSTOMER' AND crm.r7_can(u,t.customer_id,t.service_id)
$$;
CREATE OR REPLACE FUNCTION public.da_crm_r7_support(p_hash text,p_action text,p_data jsonb,p_target uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
#variable_conflict use_column
DECLARE actor uuid:=crm.actor(p_hash); u uuid:=coalesce(p_target,actor); mode text; t crm.r7_tickets%ROWTYPE;
 cid uuid; sid uuid; tid uuid; action_text text; event_text text; note text; old_date date; new_date date;
 month_start date; today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date; offset_n integer; result jsonb; key_text text;
 is_read boolean:=p_action IN ('catalog','tickets','detail','notifications','counts','monitor','performance','campaign_metrics');
BEGIN
 mode:=crm.r7_mode(u);
 IF crm.r7_mode(actor) IS NULL OR mode IS NULL OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR p_action IS NULL
 OR (p_target IS NOT NULL AND (crm.r7_mode(actor)<>'ADMIN' OR mode='ADMIN' OR NOT is_read))
 OR (NOT is_read AND NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=actor AND expires_at>now() AND NOT audit_mode))
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 offset_n:=greatest(0,least(coalesce((p_data->>'offset')::integer,0),1000000));
 IF p_action='catalog' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.display_name,q.id),'[]'::jsonb) INTO result FROM (
   SELECT c.id,c.display_name,c.business_name,coalesce((SELECT jsonb_agg(jsonb_build_object('id',s.id,'label',s.instance_label) ORDER BY s.instance_label)
   FROM crm.r4_services s WHERE s.customer_id=c.id AND s.state NOT IN ('DISCONTINUED','CLOSED') AND crm.r7_can(u,c.id,s.id)),'[]'::jsonb) services
   FROM crm.customers c WHERE (crm.r7_can(u,c.id,NULL) OR EXISTS(SELECT 1 FROM crm.r4_services s WHERE s.customer_id=c.id AND crm.r7_can(u,c.id,s.id)))
   AND (coalesce(p_data->>'search','')='' OR concat_ws(' ',c.display_name,c.business_name) ILIKE '%'||(p_data->>'search')||'%')
   ORDER BY c.display_name,c.id LIMIT 50 OFFSET offset_n) q;
  RETURN result;
 ELSIF p_action='tickets' THEN
  SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.updated_at DESC,q.id),'[]'::jsonb) INTO result FROM (
   SELECT t.id,t.kind,t.subject,t.status,t.due_on,t.reschedules,t.updated_at,t.version,c.display_name customer,s.instance_label service
   FROM crm.r7_tickets t JOIN crm.customers c ON c.id=t.customer_id LEFT JOIN crm.r4_services s ON s.id=t.service_id
   WHERE crm.r7_can(u,t.customer_id,t.service_id) AND (coalesce(p_data->>'status','all')='all' OR t.status=p_data->>'status')
   AND (coalesce(p_data->>'kind','all')='all' OR t.kind=p_data->>'kind')
   AND (coalesce(p_data->>'search','')='' OR concat_ws(' ',t.subject,c.display_name,c.business_name) ILIKE '%'||(p_data->>'search')||'%')
   ORDER BY t.updated_at DESC,t.id LIMIT 50 OFFSET offset_n) q;
  RETURN result;
 ELSIF p_action='detail' THEN
  tid:=(p_data->>'ticket_id')::uuid;
  SELECT * INTO t FROM crm.r7_tickets WHERE id=tid;
  IF NOT FOUND OR NOT crm.r7_can(u,t.customer_id,t.service_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  RETURN jsonb_build_object('ticket',to_jsonb(t)-'request_key'-'created_by'-'rm_owner_id'-'developer_owner_id'-'resolved_by','customer',(SELECT display_name FROM crm.customers WHERE id=t.customer_id),
   'service',(SELECT instance_label FROM crm.r4_services WHERE id=t.service_id),
   'rm',(SELECT p.full_name FROM crm.r4_customer_rm rm JOIN crm.profiles p ON p.id=rm.rm_user_id WHERE rm.customer_id=t.customer_id),
   'developer',(SELECT p.full_name FROM crm.r4_service_assignments a JOIN crm.profiles p ON p.id=a.assignee_id WHERE a.r4_service_id=t.service_id AND a.ended_at IS NULL ORDER BY a.assigned_at DESC LIMIT 1),
   'events',coalesce((SELECT jsonb_agg(jsonb_build_object('type',e.event_type,'message',e.message,'old_due_on',e.old_due_on,'new_due_on',e.new_due_on,'created_at',e.created_at,'actor',p.full_name) ORDER BY e.ticket_version) FROM crm.r7_ticket_events e JOIN crm.profiles p ON p.id=e.actor_id WHERE e.ticket_id=t.id),'[]'::jsonb));
 ELSIF p_action IN ('notifications','counts') THEN
  WITH notices AS (
   SELECT 'n:'||n.id::text key,n.title,n.body,n.r7_ticket_id ticket_id,n.customer_id,n.created_at,n.read_at,NULL::date due_on
   FROM crm.r4_notifications n WHERE n.recipient_id=u AND
    ((n.r7_ticket_id IS NULL AND ((n.customer_id IS NULL AND mode<>'CUSTOMER') OR (n.customer_id IS NOT NULL AND (crm.r7_can(u,n.customer_id,n.r4_service_id) OR (mode='DEV' AND n.r4_service_id IS NULL AND EXISTS(SELECT 1 FROM crm.r4_services ns WHERE ns.customer_id=n.customer_id AND crm.r7_can(u,ns.customer_id,ns.id)))))))
    OR EXISTS(SELECT 1 FROM crm.r7_tickets t WHERE t.id=n.r7_ticket_id AND crm.r7_can(u,t.customer_id,t.service_id)))
   UNION ALL
   SELECT a.alert_key,a.title,a.body,a.ticket_id,a.customer_id,now(),r.read_at,a.due_on
   FROM crm.r7_alerts(u) a LEFT JOIN crm.r7_alert_reads r ON r.recipient_id=u AND r.alert_key=a.alert_key
  ), page AS (SELECT * FROM notices ORDER BY read_at NULLS FIRST,created_at DESC,key LIMIT 50 OFFSET offset_n)
  SELECT jsonb_build_object('unread',(SELECT count(*) FROM notices WHERE read_at IS NULL),'rows',CASE WHEN p_action='counts' THEN '[]'::jsonb ELSE coalesce((SELECT jsonb_agg(to_jsonb(page) ORDER BY read_at NULLS FIRST,created_at DESC,key) FROM page),'[]'::jsonb) END) INTO result;
  RETURN result;
 ELSIF p_action='mark_read' THEN
  key_text:=p_data->>'key';
  IF key_text LIKE 'n:%' THEN
   UPDATE crm.r4_notifications n SET read_at=coalesce(n.read_at,now()) WHERE n.recipient_id=u AND n.id=substring(key_text from 3)::uuid
   AND ((n.r7_ticket_id IS NULL AND ((n.customer_id IS NULL AND mode<>'CUSTOMER') OR (n.customer_id IS NOT NULL AND (crm.r7_can(u,n.customer_id,n.r4_service_id) OR (mode='DEV' AND n.r4_service_id IS NULL AND EXISTS(SELECT 1 FROM crm.r4_services ns WHERE ns.customer_id=n.customer_id AND crm.r7_can(u,ns.customer_id,ns.id))))))) OR EXISTS(SELECT 1 FROM crm.r7_tickets t WHERE t.id=n.r7_ticket_id AND crm.r7_can(u,t.customer_id,t.service_id)));
   IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  ELSE
   IF NOT EXISTS(SELECT 1 FROM crm.r7_alerts(u) a WHERE a.alert_key=key_text) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   INSERT INTO crm.r7_alert_reads(recipient_id,alert_key) VALUES(u,key_text) ON CONFLICT DO NOTHING;
  END IF;
  RETURN jsonb_build_object('ok',true);
 ELSIF p_action='create' THEN
  cid:=(p_data->>'customer_id')::uuid;sid:=nullif(p_data->>'service_id','')::uuid;
  IF NOT crm.r7_can(u,cid,sid) OR (mode='DEV' AND sid IS NULL) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF p_data->>'kind'='TICKET' AND sid IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.r7_tickets(customer_id,service_id,kind,subject,description,attachment_url,created_by,rm_owner_id,developer_owner_id,request_key)
  VALUES(cid,sid,p_data->>'kind',btrim(p_data->>'subject'),btrim(p_data->>'description'),nullif(p_data->>'attachment_url',''),u,
   (SELECT rm_user_id FROM crm.r4_customer_rm WHERE customer_id=cid),
   (SELECT a.assignee_id FROM crm.r4_service_assignments a JOIN crm.r4_services s ON s.id=a.r4_service_id WHERE a.r4_service_id=sid AND a.ended_at IS NULL AND ((s.category='PRIMARY' AND a.role='PRIMARY_DEV') OR (s.category='MAJOR' AND a.role='MAJOR_DEV')) LIMIT 1),
   p_data->>'request_key') ON CONFLICT(created_by,request_key) DO NOTHING RETURNING * INTO t;
  IF NOT FOUND THEN
   SELECT * INTO t FROM crm.r7_tickets WHERE created_by=u AND request_key=p_data->>'request_key';
   IF t.customer_id IS DISTINCT FROM cid OR t.service_id IS DISTINCT FROM sid OR t.kind IS DISTINCT FROM p_data->>'kind' OR t.subject IS DISTINCT FROM btrim(p_data->>'subject') OR t.description IS DISTINCT FROM btrim(p_data->>'description') OR t.attachment_url IS DISTINCT FROM nullif(p_data->>'attachment_url','') THEN RAISE EXCEPTION 'R7_CONFLICT' USING ERRCODE='40001'; END IF;
   RETURN jsonb_build_object('id',t.id,'version',t.version);
  END IF;
  INSERT INTO crm.r7_ticket_events(ticket_id,actor_id,event_type,message,ticket_version) VALUES(t.id,u,'CREATED','Request created',t.version);
  PERFORM crm.r7_notice(t,'CREATED',u);
  RETURN jsonb_build_object('id',t.id,'version',t.version);
 ELSIF p_action='update' THEN
  tid:=(p_data->>'ticket_id')::uuid;action_text:=p_data->>'action';note:=btrim(coalesce(p_data->>'message',''));
  SELECT * INTO t FROM crm.r7_tickets WHERE id=tid FOR UPDATE;
  IF NOT FOUND OR NOT crm.r7_can(u,t.customer_id,t.service_id) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF t.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'R7_CONFLICT' USING ERRCODE='40001'; END IF;
  IF length(note)<1 OR length(note)>2000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  old_date:=t.due_on;
  IF action_text IN ('set_date','reschedule') AND mode<>'CUSTOMER' AND t.status IN ('OPEN','IN_PROGRESS') THEN
   new_date:=(p_data->>'due_on')::date;
   IF new_date IS NULL OR new_date<today OR new_date>today+365 OR (action_text='set_date' AND t.due_on IS NOT NULL) OR (action_text='reschedule' AND (t.due_on IS NULL OR new_date<=t.due_on)) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   t.first_due_on:=coalesce(t.first_due_on,new_date);t.due_on:=new_date;t.status:='IN_PROGRESS';
   IF action_text='reschedule' THEN t.reschedules:=t.reschedules+1;event_text:='RESCHEDULED';ELSE event_text:='DATE_SET';END IF;
  ELSIF action_text='resolve' AND mode<>'CUSTOMER' AND t.status IN ('OPEN','IN_PROGRESS') THEN
   t.status:='RESOLVED';t.resolved_at:=now();t.resolved_by:=u;event_text:='RESOLVED';
  ELSIF action_text='confirm' AND mode='CUSTOMER' AND t.status='RESOLVED' THEN
   t.status:='CLOSED';event_text:='CONFIRMED';
  ELSIF action_text='reopen' AND mode='CUSTOMER' AND t.status='RESOLVED' THEN
   t.status:='IN_PROGRESS';t.resolved_at:=NULL;t.resolved_by:=NULL;event_text:='REOPENED';
  ELSIF action_text='reply' AND t.status<>'CLOSED' THEN event_text:='REPLY';
  ELSE RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  UPDATE crm.r7_tickets SET status=t.status,first_due_on=t.first_due_on,due_on=t.due_on,reschedules=t.reschedules,resolved_at=t.resolved_at,resolved_by=t.resolved_by,version=version+1,updated_at=now() WHERE id=t.id RETURNING * INTO t;
  INSERT INTO crm.r7_ticket_events(ticket_id,actor_id,event_type,message,old_due_on,new_due_on,ticket_version) VALUES(t.id,u,event_text,note,old_date,t.due_on,t.version);
  PERFORM crm.r7_notice(t,event_text,u);
  RETURN jsonb_build_object('id',t.id,'version',t.version);
 ELSIF p_action='monitor' THEN
  WITH scoped AS MATERIALIZED (SELECT s.* FROM crm.r4_services s WHERE crm.r7_can(u,s.customer_id,s.id)), pg AS (
   SELECT s.*,c.display_name,c.business_name FROM scoped s JOIN crm.customers c ON c.id=s.customer_id
   WHERE coalesce(p_data->>'search','')='' OR concat_ws(' ',c.display_name,c.business_name,s.instance_label) ILIKE '%'||(p_data->>'search')||'%'
   ORDER BY c.display_name,s.id LIMIT 50 OFFSET offset_n
  ), st AS (SELECT t.* FROM crm.r7_tickets t WHERE crm.r7_can(u,t.customer_id,t.service_id))
  SELECT jsonb_build_object('customers',(SELECT count(DISTINCT customer_id) FROM scoped WHERE state='ACTIVE'),
   'primary',(SELECT count(*) FROM scoped WHERE category='PRIMARY' AND state='ACTIVE'),'major',(SELECT count(*) FROM scoped WHERE category='MAJOR' AND state='ACTIVE'),
   'open',(SELECT count(*) FROM st WHERE status IN ('OPEN','IN_PROGRESS')),'overdue',(SELECT count(*) FROM st WHERE status IN ('OPEN','IN_PROGRESS') AND due_on<today),
   'resolved',(SELECT count(*) FROM st WHERE status IN ('RESOLVED','CLOSED')),
   'escalated',(SELECT count(*) FROM st WHERE status IN ('OPEN','IN_PROGRESS') AND reschedules>=2),
   'unassigned_rm',(SELECT count(DISTINCT s.customer_id) FROM scoped s WHERE s.state='ACTIVE' AND NOT EXISTS(SELECT 1 FROM crm.r4_customer_rm rm WHERE rm.customer_id=s.customer_id)),
   'rows',coalesce((SELECT jsonb_agg(jsonb_build_object('customer',p.display_name,'business',p.business_name,'service',p.instance_label,'category',p.category,'state',p.state,'billing_type',p.billing_type,
   'balance',CASE WHEN mode IN ('ADMIN','RM') THEN crm.r5_service_balance(p.id) ELSE jsonb_build_object('original_live',crm.r5_service_balance(p.id)->'original_live','current_month',crm.r5_service_balance(p.id)->'current_month') END,'payment_dates',CASE WHEN mode IN ('ADMIN','RM') THEN coalesce((SELECT jsonb_agg(jsonb_build_object('due_date',bp.effective_due_date,'remaining',(crm.r4b_service_period_balance(bp.id,p.id)->>'remaining')::numeric,'promise_date',(SELECT max(pr.promise_date) FROM crm.r4_service_promises pr WHERE pr.r4_service_id=p.id AND pr.r4_period_id=bp.id AND pr.status='ACTIVE')) ORDER BY bp.sequence_no) FROM crm.r4_billing_periods bp WHERE bp.member_snapshot ? p.id::text AND (crm.r4b_service_period_balance(bp.id,p.id)->>'remaining')::numeric>0),'[]'::jsonb) ELSE '[]'::jsonb END) ORDER BY p.display_name,p.id) FROM pg p),'[]'::jsonb)) INTO result;
  RETURN result;
 ELSIF p_action='campaign_metrics' THEN
  IF mode='CUSTOMER' OR NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN','RM','PRIMARY_DEV')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF coalesce(p_data->>'month','') !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  month_start:=((p_data->>'month')||'-01')::date;
  IF month_start>date_trunc('month',today)::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  WITH scoped AS MATERIALIZED (
   SELECT c.id,c.name,c.platform,c.status,c.daily_budget,c.first_live_at,k.display_name customer,b.name business,r.metrics
   FROM crm.campaigns c JOIN crm.campaign_businesses b ON b.id=c.business_id JOIN crm.projects p ON p.id=c.project_id
   JOIN crm.customers k ON k.id=p.customer_id LEFT JOIN crm.monthly_campaign_reports r ON r.campaign_id=c.id AND r.reporting_month=month_start
   WHERE crm.c2_access(u,c.project_id,false) AND p.deleted_at IS NULL AND p.state<>'ARCHIVED'
   AND (r.metrics IS NOT NULL OR crm.c52_month_eligible(c.id,month_start,statement_timestamp()))
   AND (coalesce(p_data->>'search','')='' OR concat_ws(' ',k.display_name,b.name,c.name,c.platform) ILIKE '%'||(p_data->>'search')||'%')
  ), pg AS (SELECT * FROM scoped ORDER BY customer,name,id LIMIT 50 OFFSET offset_n)
  SELECT jsonb_build_object('count',(SELECT count(*) FROM scoped),'reported',(SELECT count(metrics) FROM scoped),
   'leads',(SELECT sum((metrics->>'leads')::numeric) FROM scoped),'spend',(SELECT sum((metrics->>'spend')::numeric) FROM scoped),
   'spend_coverage',(SELECT count(*) FROM scoped WHERE metrics->>'spend' IS NOT NULL),
   'conversions',(SELECT sum((metrics->>'conversions')::numeric) FROM scoped),
   'rows',coalesce((SELECT jsonb_agg(to_jsonb(pg) ORDER BY customer,name,id) FROM pg),'[]'::jsonb)) INTO result;
  RETURN result;
 ELSIF p_action='performance' THEN
  IF mode='CUSTOMER' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF p_data->>'role' NOT IN ('RM','DEVELOPER') OR p_data->>'role' IS NULL THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  WITH st AS MATERIALIZED (SELECT t.* FROM crm.r7_tickets t WHERE crm.r7_can(u,t.customer_id,t.service_id)),
  people AS (SELECT p.id,p.full_name FROM crm.profiles p WHERE p.state='ACTIVE'
   AND EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=p.id AND ((p_data->>'role'='RM' AND r.role='RM') OR (p_data->>'role'='DEVELOPER' AND r.role IN ('PRIMARY_DEV','MAJOR_DEV'))))
   AND (mode='ADMIN' OR p.id=u OR (mode='RM' AND p_data->>'role'='DEVELOPER' AND EXISTS(SELECT 1 FROM crm.r4_service_assignments a JOIN crm.r4_services s ON s.id=a.r4_service_id WHERE a.assignee_id=p.id AND a.ended_at IS NULL AND crm.r7_can(u,s.customer_id,s.id))))),
  stats AS (SELECT p.id,p.full_name,count(t.id) total,
   count(*) FILTER(WHERE t.status IN ('OPEN','IN_PROGRESS')) pending,
   count(*) FILTER(WHERE t.status IN ('OPEN','IN_PROGRESS') AND t.due_on<today) overdue,
   count(*) FILTER(WHERE t.status IN ('RESOLVED','CLOSED')) resolved,
   count(*) FILTER(WHERE t.resolved_at IS NOT NULL AND t.first_due_on IS NOT NULL) measured,
   count(*) FILTER(WHERE t.resolved_at IS NOT NULL AND t.first_due_on IS NOT NULL AND (t.resolved_at AT TIME ZONE 'Asia/Kolkata')::date<=t.first_due_on) on_time,
   count(*) FILTER(WHERE t.reschedules>=2) escalations
   FROM people p LEFT JOIN st t ON (CASE WHEN p_data->>'role'='RM' THEN t.rm_owner_id ELSE t.developer_owner_id END)=p.id GROUP BY p.id,p.full_name)
  SELECT coalesce(jsonb_agg(to_jsonb(stats) ORDER BY CASE WHEN measured>0 THEN on_time::numeric/measured END DESC NULLS LAST,measured DESC,full_name),'[]'::jsonb) INTO result FROM stats;
  RETURN result;
 ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
END $$;
REVOKE ALL ON FUNCTION crm.r7_mode(uuid),crm.r7_can(uuid,uuid,uuid),crm.r7_notice(crm.r7_tickets,text,uuid),crm.r7_alerts(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.da_crm_r7_support(text,text,jsonb,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r7_support(text,text,jsonb,uuid) TO service_role;
COMMIT;

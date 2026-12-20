-- Phase 1C.6.1A: held assignment email outbox. No existing row backfill, sender,
-- network call, or public RPC. Apply only after dry-run approval.
CREATE TABLE crm.c61_assignment_mail_events (
 audit_id bigint PRIMARY KEY REFERENCES crm.audit_events(id),
 project_id uuid NOT NULL REFERENCES crm.projects(id),
 assignment_id uuid NOT NULL UNIQUE REFERENCES crm.project_assignments(id),
 assigned_role text NOT NULL CHECK (assigned_role IN ('PRIMARY_DEV','MAJOR_DEV')),
 payload jsonb NOT NULL CHECK (jsonb_typeof(payload)='object'),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE crm.c61_assignment_mail_recipients (
 audit_id bigint NOT NULL REFERENCES crm.c61_assignment_mail_events(audit_id),
 recipient_key text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('CUSTOMER','PRIMARY_DEV','MAJOR_DEV','RM','MANAGER')),
 email text,
 status text NOT NULL CHECK (status IN ('HELD','WAITING_TEAM','INVALID_EMAIL')),
 PRIMARY KEY(audit_id,recipient_key)
);
ALTER TABLE crm.c61_assignment_mail_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.c61_assignment_mail_recipients ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.c61_assignment_mail_events,crm.c61_assignment_mail_recipients FROM PUBLIC,anon,authenticated,service_role;

-- Pure, synthetic-testable routing function. Only assignment events call this.
-- An equal normalized inbox gets one message per event; the customer-facing
-- template takes precedence, then project staff, then manager copy.
CREATE FUNCTION crm.c61_recipient_plan(p jsonb)
RETURNS TABLE(recipient_key text, kind text, email text, status text)
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 WITH candidates AS (
  SELECT 'customer:'||(p->'customer'->>'id') AS key,'CUSTOMER' AS role,p->'customer'->>'email' AS address,1 AS priority
  UNION ALL
  SELECT 'staff:'||(t->>'role')||':'||(t->>'id'),t->>'role',t->>'email',
    CASE t->>'role' WHEN 'PRIMARY_DEV' THEN 2 WHEN 'MAJOR_DEV' THEN 3 ELSE 4 END
  FROM jsonb_array_elements(COALESCE(p->'team','[]'::jsonb)) t
  WHERE t->>'role' IN ('PRIMARY_DEV','MAJOR_DEV','RM')
  UNION ALL
  SELECT 'manager:'||(m->>'id'),'MANAGER',m->>'email',5
  FROM jsonb_array_elements(COALESCE(p->'managers','[]'::jsonb)) m
 ), normalized AS (
  SELECT *,lower(btrim(address)) AS norm,
   COALESCE(length(btrim(address)) BETWEEN 3 AND 254 AND btrim(address) ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$',false) AS valid
  FROM candidates WHERE key IS NOT NULL
 ), ranked AS (
  SELECT *, row_number() OVER(PARTITION BY CASE WHEN valid THEN 'email:'||norm ELSE 'key:'||key END ORDER BY priority,key) AS n
  FROM normalized
 )
 SELECT key,role,CASE WHEN valid THEN norm ELSE NULL END,
  CASE WHEN NOT valid THEN 'INVALID_EMAIL'
   WHEN role IN ('CUSTOMER','MANAGER') AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(COALESCE(p->'team','[]'::jsonb)) t WHERE t->>'role'='RM') THEN 'WAITING_TEAM'
   ELSE 'HELD' END
 FROM ranked WHERE n=1
$$;
REVOKE ALL ON FUNCTION crm.c61_recipient_plan(jsonb) FROM PUBLIC,anon,authenticated,service_role;

-- Existing CORE_ASSIGN audit is inserted only after successful actual change.
-- Same assignee returns before audit; ordinary progress, RM-only edit, removal
-- and old historical data do not produce mail events.
CREATE FUNCTION crm.c61_capture_assignment_mail()
RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE
 a crm.project_assignments%ROWTYPE;
 data jsonb;
BEGIN
 IF NEW.action <> 'CORE_ASSIGN' OR NEW.detail->>'role' NOT IN ('PRIMARY_DEV','MAJOR_DEV')
    OR NULLIF(NEW.detail->>'assignee','') IS NULL THEN RETURN NEW; END IF;
 SELECT aa.* INTO a FROM crm.project_assignments aa
 JOIN crm.projects pr ON pr.id=aa.project_id
 WHERE aa.project_id=NEW.target_id AND aa.role::text=NEW.detail->>'role'
 AND aa.assignee_id::text=NEW.detail->>'assignee' AND aa.ended_at IS NULL
 AND pr.state='OPERATIONAL' AND pr.deleted_at IS NULL;
 IF NOT FOUND THEN RETURN NEW; END IF;
 SELECT jsonb_build_object('project_id',pr.id,'project_code',pr.project_code,'assigned_role',a.role::text,
   'assignment_id',a.id,'assigned_assignee_id',a.assignee_id,
   'customer',jsonb_build_object('id',cu.id,'name',cu.display_name,'business',cu.business_name,'contact',cu.mobile,'email',cu.email),
   'team',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'assignment_id',aa.id,'role',aa.role::text,'name',p.full_name,'email',p.email,'contact',p.mobile) ORDER BY aa.role::text)
     FROM crm.project_assignments aa JOIN crm.profiles p ON p.id=aa.assignee_id
     JOIN crm.roles r ON r.user_id=p.id AND r.role=aa.role
     WHERE aa.project_id=pr.id AND aa.ended_at IS NULL AND p.state='ACTIVE'
     AND NOT EXISTS(SELECT 1 FROM crm.developer_profiles d WHERE d.user_id=p.id AND d.role=aa.role AND d.suspended)), '[]'::jsonb),
   'managers',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'email',m.email) ORDER BY m.id)
     FROM crm.manager_recipients m WHERE m.active),'[]'::jsonb))
 INTO data FROM crm.projects pr JOIN crm.customers cu ON cu.id=pr.customer_id WHERE pr.id=a.project_id;
 IF data IS NULL THEN RETURN NEW; END IF;
 INSERT INTO crm.c61_assignment_mail_events(audit_id,project_id,assignment_id,assigned_role,payload)
 VALUES(NEW.id,a.project_id,a.id,a.role::text,data) ON CONFLICT DO NOTHING;
 IF FOUND THEN
 INSERT INTO crm.c61_assignment_mail_recipients(audit_id,recipient_key,kind,email,status)
 SELECT NEW.id,recipient_key,kind,email,status FROM crm.c61_recipient_plan(data);
 END IF;
 RETURN NEW;
END
$$;
REVOKE ALL ON FUNCTION crm.c61_capture_assignment_mail() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER c61_capture_assignment_mail AFTER INSERT ON crm.audit_events
FOR EACH ROW WHEN (NEW.action='CORE_ASSIGN') EXECUTE FUNCTION crm.c61_capture_assignment_mail();

-- No dispatcher or provider. Held rows cannot be delivered by this package.
-- Future dispatcher must re-read current active team, assignment IDs, recipients
-- and consent; supersede stale rows rather than mail removed staff.

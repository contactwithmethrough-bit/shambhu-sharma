-- Rollback test candidate; no dispatcher, no grants, no provider.
-- Live caller must obtain cutoff from a trusted server-side control and
-- the intent marker from a dedicated confirmed assignment UI flow.
CREATE FUNCTION crm.c61_dispatch_gate(p_audit bigint,p_key text,p_enable_from timestamptz)
RETURNS text LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE e crm.c61_assignment_mail_events%ROWTYPE;
 r crm.c61_assignment_mail_recipients%ROWTYPE;
 live jsonb;
BEGIN
 IF p_enable_from IS NULL OR p_enable_from>now() THEN RETURN 'DISABLED'; END IF;
 SELECT * INTO e FROM crm.c61_assignment_mail_events WHERE audit_id=p_audit;
 IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
 IF e.created_at<=p_enable_from THEN RETURN 'BEFORE_CUTOFF'; END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.audit_events a WHERE a.id=e.audit_id AND a.action='CORE_ASSIGN'
 AND a.target_id=e.project_id AND a.actor_id IS NOT NULL AND a.detail->>'mail_intent'='ASSIGNMENT_NOTIFICATION_V1')
 THEN RETURN 'NO_EXPLICIT_INTENT'; END IF;
 SELECT * INTO r FROM crm.c61_assignment_mail_recipients WHERE audit_id=p_audit AND recipient_key=p_key;
 IF NOT FOUND THEN RETURN 'NOT_FOUND'; END IF;
 IF r.status<>'HELD' OR r.email IS NULL THEN RETURN 'RECIPIENT_HELD'; END IF;
 IF EXISTS(SELECT 1 FROM crm.c61_assignment_mail_events newer WHERE newer.project_id=e.project_id AND newer.audit_id>e.audit_id)
 THEN RETURN 'SUPERSEDED'; END IF;
 SELECT jsonb_build_object('project_id',pr.id,'project_code',pr.project_code,'assigned_role',a.role::text,
   'assignment_id',a.id,'assigned_assignee_id',a.assignee_id,
   'customer',jsonb_build_object('id',cu.id,'name',cu.display_name,'business',cu.business_name,'contact',cu.mobile,'email',cu.email),
   'team',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',p.id,'assignment_id',aa.id,'role',aa.role::text,'name',p.full_name,'email',p.email,'contact',p.mobile) ORDER BY aa.role::text,aa.id)
     FROM crm.project_assignments aa JOIN crm.profiles p ON p.id=aa.assignee_id
     JOIN crm.roles rr ON rr.user_id=p.id AND rr.role=aa.role
     WHERE aa.project_id=pr.id AND aa.ended_at IS NULL AND p.state='ACTIVE'
     AND NOT EXISTS(SELECT 1 FROM crm.developer_profiles d WHERE d.user_id=p.id AND d.role=aa.role AND d.suspended)), '[]'::jsonb),
   'managers',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'email',m.email) ORDER BY m.id)
     FROM crm.manager_recipients m WHERE m.active),'[]'::jsonb))
 INTO live FROM crm.project_assignments a JOIN crm.projects pr ON pr.id=a.project_id JOIN crm.customers cu ON cu.id=pr.customer_id
 WHERE a.id=e.assignment_id AND a.project_id=e.project_id AND a.role::text=e.assigned_role AND a.ended_at IS NULL
 AND pr.state='OPERATIONAL' AND pr.deleted_at IS NULL;
 IF live IS NULL OR live IS DISTINCT FROM e.payload THEN RETURN 'STALE_SNAPSHOT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(live->'team') t WHERE t->>'assignment_id'=e.assignment_id::text)
 THEN RETURN 'STALE_SNAPSHOT'; END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.c61_recipient_plan(live) x WHERE x.recipient_key=r.recipient_key AND x.kind=r.kind AND x.email=r.email AND x.status='HELD')
 THEN RETURN 'STALE_RECIPIENT'; END IF;
 RETURN 'ELIGIBLE_FOR_LATER_CLAIM';
END $$;
REVOKE ALL ON FUNCTION crm.c61_dispatch_gate(bigint,text,timestamptz) FROM PUBLIC,anon,authenticated,service_role;

-- Private single-row kill switch. Permanently installed disabled.
CREATE TABLE crm.c61_dispatch_control(
 id integer PRIMARY KEY CHECK(id=1),
 enabled boolean NOT NULL DEFAULT false,
 enabled_from timestamptz,
 max_rolling_24h integer NOT NULL DEFAULT 300 CHECK(max_rolling_24h BETWEEN 1 AND 300),
 CHECK((NOT enabled) OR enabled_from IS NOT NULL)
);
INSERT INTO crm.c61_dispatch_control(id) VALUES(1);
CREATE TABLE crm.c61_delivery_attempts(
 audit_id bigint NOT NULL,
 recipient_key text NOT NULL,
 claim_token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 attempted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 status text NOT NULL DEFAULT 'CLAIMED' CHECK(status IN ('CLAIMED','ACCEPTED','REJECTED','UNKNOWN')),
 finished_at timestamptz,
 provider_message_id text CHECK(provider_message_id IS NULL OR length(provider_message_id) BETWEEN 1 AND 512),
 PRIMARY KEY(audit_id,recipient_key),
 FOREIGN KEY(audit_id,recipient_key) REFERENCES crm.c61_assignment_mail_recipients(audit_id,recipient_key),
 CHECK((status='CLAIMED' AND finished_at IS NULL AND provider_message_id IS NULL) OR
       (status='ACCEPTED' AND finished_at IS NOT NULL AND provider_message_id IS NOT NULL) OR
       (status IN ('REJECTED','UNKNOWN') AND finished_at IS NOT NULL AND provider_message_id IS NULL))
);
CREATE INDEX c61_delivery_attempts_time_idx ON crm.c61_delivery_attempts(attempted_at);
ALTER TABLE crm.c61_dispatch_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.c61_delivery_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.c61_dispatch_control,crm.c61_delivery_attempts FROM PUBLIC,anon,authenticated,service_role;

-- Single control-row lock makes quota accounting and per-recipient claim atomic.
-- Never expose this function to service_role or browser in this migration.
CREATE FUNCTION crm.c61_claim_delivery(p_audit bigint,p_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE c crm.c61_dispatch_control%ROWTYPE; t uuid; verdict text;
BEGIN
 SELECT * INTO c FROM crm.c61_dispatch_control WHERE id=1 FOR UPDATE;
 IF NOT FOUND OR NOT c.enabled OR c.enabled_from IS NULL THEN
  RETURN jsonb_build_object('status','DISABLED');
 END IF;
 IF EXISTS(SELECT 1 FROM crm.c61_delivery_attempts WHERE audit_id=p_audit AND recipient_key=p_key) THEN
  RETURN jsonb_build_object('status','ALREADY_CLAIMED');
 END IF;
 verdict:=crm.c61_dispatch_gate(p_audit,p_key,c.enabled_from);
 IF verdict<>'ELIGIBLE_FOR_LATER_CLAIM' THEN RETURN jsonb_build_object('status',verdict); END IF;
 IF (SELECT count(*) FROM crm.c61_delivery_attempts WHERE attempted_at>=clock_timestamp()-interval '24 hours')>=c.max_rolling_24h THEN
  RETURN jsonb_build_object('status','QUOTA_HELD');
 END IF;
 INSERT INTO crm.c61_delivery_attempts(audit_id,recipient_key) VALUES(p_audit,p_key)
 ON CONFLICT(audit_id,recipient_key) DO NOTHING RETURNING claim_token INTO t;
 IF t IS NULL THEN RETURN jsonb_build_object('status','ALREADY_CLAIMED'); END IF;
 RETURN jsonb_build_object('status','CLAIMED','token',t);
END $$;
REVOKE ALL ON FUNCTION crm.c61_claim_delivery(bigint,text) FROM PUBLIC,anon,authenticated,service_role;

-- Outcomes are terminal for automatic dispatch. UNKNOWN and abandoned CLAIMED
-- require manual reconciliation, never automatic repeat. Accepted is not delivered.
CREATE FUNCTION crm.c61_finish_delivery(p_token uuid,p_status text,p_message_id text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
 IF p_status IS NULL OR p_status NOT IN ('ACCEPTED','REJECTED','UNKNOWN') OR
 (p_status='ACCEPTED' AND (p_message_id IS NULL OR length(btrim(p_message_id)) NOT BETWEEN 1 AND 512)) OR
 (p_status<>'ACCEPTED' AND p_message_id IS NOT NULL) THEN RETURN false; END IF;
 UPDATE crm.c61_delivery_attempts SET status=p_status,finished_at=clock_timestamp(),provider_message_id=p_message_id
 WHERE claim_token=p_token AND status='CLAIMED';
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION crm.c61_finish_delivery(uuid,text,text) FROM PUBLIC,anon,authenticated,service_role;

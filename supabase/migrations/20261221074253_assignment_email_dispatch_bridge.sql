-- Phase 1C.6.1E2: disabled, server-only bridge. No scheduling or provider calls.
-- All direct database RPCs require the CRM admin session as well as service_role.
-- External network transmission is not part of this migration.
ALTER TABLE crm.c61_delivery_attempts ADD COLUMN send_authorized_at timestamptz;
ALTER TABLE crm.c61_delivery_attempts ADD COLUMN outcome_reason text
 CHECK (outcome_reason IS NULL OR length(outcome_reason) BETWEEN 1 AND 80);

CREATE FUNCTION crm.c61_require_dispatch_admin(p_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE u uuid; mode boolean;
BEGIN
 u:=crm.actor(p_hash);
 PERFORM crm.require_admin(u);
 SELECT s.audit_mode INTO mode FROM crm.sessions s
 WHERE s.token_hash=p_hash AND s.user_id=u AND s.expires_at>now() FOR SHARE;
 IF NOT FOUND OR mode IS DISTINCT FROM false THEN
  RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501';
 END IF;
 RETURN u;
END $$;
REVOKE ALL ON FUNCTION crm.c61_require_dispatch_admin(text) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION crm.c61_event_owned(p_audit bigint,p_actor uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(
  SELECT 1 FROM crm.c61_assignment_mail_events e JOIN crm.audit_events a ON a.id=e.audit_id
  WHERE e.audit_id=p_audit AND a.target_id=e.project_id AND a.action='CORE_ASSIGN'
    AND a.detail->>'mail_intent'='ASSIGNMENT_NOTIFICATION_V1'
    AND (a.actor_id=p_actor OR EXISTS(SELECT 1 FROM crm.roles WHERE user_id=p_actor AND role='SUPER_ADMIN'))
 )
$$;
REVOKE ALL ON FUNCTION crm.c61_event_owned(bigint,uuid) FROM PUBLIC,anon,authenticated,service_role;

-- One explicit assignment, with the actual returned audit event in the same transaction.
-- Lock the project BEFORE the existing core RPC; it already enforces version under that lock.
CREATE FUNCTION public.da_crm_c61_assign(p_hash text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; pid uuid; before_id bigint; event_id bigint; result jsonb; project_state crm.projects.state%TYPE;
BEGIN
 u:=crm.c61_require_dispatch_admin(p_hash);
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR
    NOT (p_data ?& ARRAY['id','version','view','role','assignee']) OR
    (p_data - ARRAY['id','version','view','role','assignee'])<>'{}'::jsonb OR
    COALESCE(p_data->>'role','') NOT IN ('PRIMARY_DEV','MAJOR_DEV') OR
    COALESCE(p_data->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
    COALESCE(p_data->>'assignee','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
    COALESCE(p_data->>'version','') !~ '^[1-9][0-9]{0,15}$' OR
    jsonb_typeof(p_data->'version') IS DISTINCT FROM 'number' OR
    COALESCE(p_data->>'view','') !~ '^[a-z_]{1,32}$'
 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 pid:=(p_data->>'id')::uuid;
 SELECT p.state INTO project_state FROM crm.projects p WHERE p.id=pid AND p.deleted_at IS NULL FOR UPDATE;
 IF NOT FOUND OR project_state::text<>'OPERATIONAL' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT COALESCE(max(e.audit_id),0) INTO before_id FROM crm.c61_assignment_mail_events e WHERE e.project_id=pid;
 result:=public.da_crm_core(p_hash,'assign',p_data||jsonb_build_object('mail_intent','ASSIGNMENT_NOTIFICATION_V1'));
 SELECT e.audit_id INTO event_id FROM crm.c61_assignment_mail_events e JOIN crm.audit_events a ON a.id=e.audit_id
 WHERE e.project_id=pid AND e.audit_id>before_id AND a.actor_id=u
 AND a.action='CORE_ASSIGN' AND a.detail->>'mail_intent'='ASSIGNMENT_NOTIFICATION_V1'
 AND e.assigned_role=p_data->>'role' AND e.payload->>'assigned_assignee_id'=lower(p_data->>'assignee')
 ORDER BY e.audit_id DESC LIMIT 1;
 -- Return bigint as string to avoid JS precision loss. Null on same-assignee save.
 RETURN jsonb_build_object('result',result,'audit_id',event_id::text);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_c61_assign(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_c61_assign(text,jsonb) TO service_role;

-- The bridge never accepts recipient addresses, message text or arbitrary payload from the caller.
-- Lists only eligible, not-yet-attempted keys for one explicitly identified event.
CREATE FUNCTION public.da_crm_c61_list(p_hash text,p_audit bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; c crm.c61_dispatch_control%ROWTYPE; keys jsonb; total bigint;
BEGIN
 u:=crm.c61_require_dispatch_admin(p_hash);
 IF NOT crm.c61_event_owned(p_audit,u) THEN RETURN jsonb_build_object('status','NOT_FOUND'); END IF;
 SELECT * INTO c FROM crm.c61_dispatch_control WHERE id=1;
 IF NOT FOUND OR NOT c.enabled OR c.enabled_from IS NULL THEN RETURN jsonb_build_object('status','DISABLED'); END IF;
 -- A bounded list, not an unbounded scan or arbitrary cross-project send.
 SELECT count(*) INTO total FROM crm.c61_assignment_mail_recipients r
 WHERE r.audit_id=p_audit AND r.status='HELD'
 AND NOT EXISTS(SELECT 1 FROM crm.c61_delivery_attempts a WHERE a.audit_id=r.audit_id AND a.recipient_key=r.recipient_key)
 AND crm.c61_dispatch_gate(p_audit,r.recipient_key,c.enabled_from)='ELIGIBLE_FOR_LATER_CLAIM';
 SELECT COALESCE(jsonb_agg(q.recipient_key ORDER BY q.recipient_key),'[]'::jsonb) INTO keys
 FROM (SELECT r.recipient_key FROM crm.c61_assignment_mail_recipients r
 WHERE r.audit_id=p_audit AND r.status='HELD'
 AND NOT EXISTS(SELECT 1 FROM crm.c61_delivery_attempts a WHERE a.audit_id=r.audit_id AND a.recipient_key=r.recipient_key)
 AND crm.c61_dispatch_gate(p_audit,r.recipient_key,c.enabled_from)='ELIGIBLE_FOR_LATER_CLAIM'
 ORDER BY r.recipient_key LIMIT 12) q;
 RETURN jsonb_build_object('status','READY','keys',keys,'remaining',total);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_c61_list(text,bigint) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_c61_list(text,bigint) TO service_role;

CREATE FUNCTION public.da_crm_c61_claim(p_hash text,p_audit bigint,p_key text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid;
BEGIN
 u:=crm.c61_require_dispatch_admin(p_hash);
 IF NOT crm.c61_event_owned(p_audit,u) OR p_key IS NULL OR length(p_key)>180 THEN RETURN jsonb_build_object('status','NOT_FOUND'); END IF;
 RETURN crm.c61_claim_delivery(p_audit,p_key);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_c61_claim(text,bigint,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_c61_claim(text,bigint,text) TO service_role;

-- One-time final authorization, immediately before HTTP call. No retry even if
-- authorization succeeded but its response was lost. External provider cannot share a DB transaction.
CREATE FUNCTION public.da_crm_c61_authorize(p_hash text,p_token uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; c crm.c61_dispatch_control%ROWTYPE; a crm.c61_delivery_attempts%ROWTYPE;
 r crm.c61_assignment_mail_recipients%ROWTYPE; payload jsonb; verdict text;
BEGIN
 u:=crm.c61_require_dispatch_admin(p_hash);
 SELECT * INTO c FROM crm.c61_dispatch_control WHERE id=1 FOR SHARE;
 SELECT * INTO a FROM crm.c61_delivery_attempts WHERE claim_token=p_token FOR UPDATE;
 IF NOT FOUND OR NOT crm.c61_event_owned(a.audit_id,u) THEN RETURN jsonb_build_object('status','NOT_FOUND'); END IF;
 IF a.status<>'CLAIMED' OR a.send_authorized_at IS NOT NULL THEN RETURN jsonb_build_object('status','ALREADY_AUTHORIZED_OR_FINISHED'); END IF;
 IF NOT COALESCE(c.enabled,false) OR c.enabled_from IS NULL THEN verdict:='DISABLED';
 ELSIF a.attempted_at<clock_timestamp()-interval '30 seconds' THEN verdict:='CLAIM_EXPIRED';
 ELSE verdict:=crm.c61_dispatch_gate(a.audit_id,a.recipient_key,c.enabled_from); END IF;
 IF verdict<>'ELIGIBLE_FOR_LATER_CLAIM' THEN
  UPDATE crm.c61_delivery_attempts SET outcome_reason=verdict WHERE claim_token=p_token;
  PERFORM crm.c61_finish_delivery(p_token,'REJECTED',NULL);
  RETURN jsonb_build_object('status',verdict);
 END IF;
 SELECT * INTO STRICT r FROM crm.c61_assignment_mail_recipients WHERE audit_id=a.audit_id AND recipient_key=a.recipient_key;
 SELECT e.payload INTO STRICT payload FROM crm.c61_assignment_mail_events e WHERE e.audit_id=a.audit_id;
 UPDATE crm.c61_delivery_attempts SET send_authorized_at=clock_timestamp() WHERE claim_token=p_token;
 RETURN jsonb_build_object('status','AUTHORIZED','email',r.email,'kind',r.kind,'payload',payload);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_c61_authorize(text,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_c61_authorize(text,uuid) TO service_role;

CREATE FUNCTION public.da_crm_c61_finish(p_hash text,p_token uuid,p_status text,p_message_id text,p_reason text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; a crm.c61_delivery_attempts%ROWTYPE; ok boolean;
BEGIN
 u:=crm.c61_require_dispatch_admin(p_hash);
 SELECT * INTO a FROM crm.c61_delivery_attempts WHERE claim_token=p_token FOR UPDATE;
 IF NOT FOUND OR NOT crm.c61_event_owned(a.audit_id,u) OR a.status<>'CLAIMED' OR a.send_authorized_at IS NULL THEN RETURN false; END IF;
 -- Allow only fixed outcome categories; no provider responses or secrets stored as reason.
 IF p_status='ACCEPTED' THEN
  IF p_reason IS NOT NULL THEN RETURN false; END IF;
 ELSIF p_status='REJECTED' THEN
  IF p_reason IS NULL OR p_reason NOT IN ('PROVIDER_REJECTED','INVALID_TEMPLATE','NO_KEY') THEN RETURN false; END IF;
 ELSIF p_status='UNKNOWN' THEN
  IF p_reason IS NULL OR p_reason NOT IN ('NETWORK_AMBIGUOUS','PROVIDER_AMBIGUOUS','INVALID_RESPONSE') THEN RETURN false; END IF;
 ELSE RETURN false; END IF;
 ok:=crm.c61_finish_delivery(p_token,p_status,p_message_id);
 IF ok THEN UPDATE crm.c61_delivery_attempts SET outcome_reason=p_reason WHERE claim_token=p_token; END IF;
 RETURN ok;
END $$;
REVOKE ALL ON FUNCTION public.da_crm_c61_finish(text,uuid,text,text,text) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_c61_finish(text,uuid,text,text,text) TO service_role;

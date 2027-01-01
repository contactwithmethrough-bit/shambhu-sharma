BEGIN;
CREATE TABLE IF NOT EXISTS crm.r61_push_subscriptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES crm.profiles(id) ON DELETE CASCADE,
 profile_version bigint NOT NULL,
 session_hash text NOT NULL,
 endpoint text NOT NULL UNIQUE CHECK(length(endpoint)<=2048),
 keys jsonb NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS r61_push_user_idx ON crm.r61_push_subscriptions(user_id);
ALTER TABLE crm.r61_push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r61_push_subscriptions FROM PUBLIC,anon,authenticated,service_role;

CREATE TABLE IF NOT EXISTS crm.r61_push_queue(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 subscription_id uuid NOT NULL REFERENCES crm.r61_push_subscriptions(id) ON DELETE CASCADE,
 notification_id uuid NOT NULL REFERENCES crm.r4_notifications(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(),
 next_attempt timestamptz NOT NULL DEFAULT now(),
 attempts integer NOT NULL DEFAULT 0,
 lease uuid,
 UNIQUE(subscription_id,notification_id)
);
CREATE INDEX IF NOT EXISTS r61_push_due_idx ON crm.r61_push_queue(next_attempt);
ALTER TABLE crm.r61_push_queue ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r61_push_queue FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.da_crm_r61_push_subscription(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; v bigint; ep text:=p_data->>'endpoint';
BEGIN
 u:=crm.actor(p_hash);
 IF NOT EXISTS(SELECT 1 FROM crm.sessions s WHERE s.token_hash=p_hash AND s.user_id=u AND s.expires_at>now() AND NOT s.audit_mode)
 OR coalesce((public.da_crm_me(p_hash)->>'mustChangePassword')::boolean,false) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF ep IS NULL OR length(ep)>2048 OR ep NOT LIKE 'https://%' OR p_action NOT IN ('enable','disable') THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action='disable' THEN
  DELETE FROM crm.r61_push_subscriptions WHERE endpoint=ep AND user_id=u;
 ELSE
  SELECT version INTO v FROM crm.profiles WHERE id=u AND state='ACTIVE' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF coalesce(p_data->'keys'->>'p256dh','') !~ '^[A-Za-z0-9_-]{87}$' OR coalesce(p_data->'keys'->>'auth','') !~ '^[A-Za-z0-9_-]{22}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  DELETE FROM crm.r61_push_subscriptions WHERE user_id=u AND expires_at<=now();
  -- Endpoint is a browser capability. Remove all old jobs on account/key reassignment.
  DELETE FROM crm.r61_push_subscriptions WHERE endpoint=ep AND (user_id<>u OR keys<>p_data->'keys' OR profile_version<>v);
  IF NOT EXISTS(SELECT 1 FROM crm.r61_push_subscriptions WHERE endpoint=ep AND user_id=u)
    AND (SELECT count(*) FROM crm.r61_push_subscriptions WHERE user_id=u)>=10 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.r61_push_subscriptions(user_id,profile_version,session_hash,endpoint,keys,expires_at)
  VALUES(u,v,p_hash,ep,p_data->'keys',now()+interval '30 days')
  ON CONFLICT(endpoint) DO UPDATE SET session_hash=excluded.session_hash,expires_at=excluded.expires_at
    WHERE crm.r61_push_subscriptions.user_id=excluded.user_id AND crm.r61_push_subscriptions.keys=excluded.keys;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION public.da_crm_r61_push_session_logout(p_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM crm.r61_push_subscriptions WHERE session_hash=p_hash;
 RETURN jsonb_build_object('ok',true);
END $$;
CREATE OR REPLACE FUNCTION crm.r61_enqueue_push()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO crm.r61_push_queue(subscription_id,notification_id)
 SELECT s.id,NEW.id FROM crm.r61_push_subscriptions s
 JOIN crm.profiles p ON p.id=s.user_id AND p.version=s.profile_version AND p.state='ACTIVE'
 WHERE s.user_id=NEW.recipient_id AND s.expires_at>now()
 ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS r61_queue_notification ON crm.r4_notifications;
CREATE TRIGGER r61_queue_notification AFTER INSERT ON crm.r4_notifications FOR EACH ROW EXECUTE FUNCTION crm.r61_enqueue_push();

CREATE OR REPLACE FUNCTION public.da_crm_r61_push_claim()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 DELETE FROM crm.r61_push_subscriptions s WHERE s.id IN (SELECT a.id FROM crm.r61_push_subscriptions a JOIN crm.profiles p ON p.id=a.user_id WHERE a.expires_at<=now() OR p.state<>'ACTIVE' OR p.version<>a.profile_version LIMIT 200);
 DELETE FROM crm.r61_push_queue WHERE id IN (SELECT id FROM crm.r61_push_queue WHERE created_at<now()-interval '1 day' OR (attempts>=4 AND next_attempt<=now()) LIMIT 200);
 WITH due AS (
  SELECT q.id FROM crm.r61_push_queue q JOIN crm.r61_push_subscriptions s ON s.id=q.subscription_id
  JOIN crm.profiles p ON p.id=s.user_id AND p.state='ACTIVE' AND p.version=s.profile_version
  JOIN crm.r4_notifications n ON n.id=q.notification_id AND n.recipient_id=s.user_id
  WHERE q.next_attempt<=now() AND q.attempts<4 AND q.created_at>=now()-interval '1 day'
  AND s.expires_at>now() AND n.read_at IS NULL
  AND ((n.r7_ticket_id IS NULL AND ((n.customer_id IS NULL AND crm.r7_mode(s.user_id)<>'CUSTOMER') OR
   (n.customer_id IS NOT NULL AND (crm.r7_can(s.user_id,n.customer_id,n.r4_service_id) OR
    (crm.r7_mode(s.user_id)='DEV' AND n.r4_service_id IS NULL AND EXISTS(SELECT 1 FROM crm.r4_services ns WHERE ns.customer_id=n.customer_id AND crm.r7_can(s.user_id,ns.customer_id,ns.id)))))))
   OR EXISTS(SELECT 1 FROM crm.r7_tickets t WHERE t.id=n.r7_ticket_id AND crm.r7_can(s.user_id,t.customer_id,t.service_id)))
  ORDER BY q.next_attempt LIMIT 15 FOR UPDATE OF q SKIP LOCKED
 ), claimed AS (
  UPDATE crm.r61_push_queue q SET lease=gen_random_uuid(),attempts=q.attempts+1,next_attempt=now()+interval '2 minutes'
  FROM due WHERE q.id=due.id RETURNING q.*
 )
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',q.id,'lease',q.lease,'notification_id',q.notification_id,'subscription',jsonb_build_object('endpoint',s.endpoint,'keys',s.keys))),'[]'::jsonb)
 INTO result FROM claimed q JOIN crm.r61_push_subscriptions s ON s.id=q.subscription_id;
 RETURN result;
END $$;
CREATE OR REPLACE FUNCTION public.da_crm_r61_push_finish(p_id uuid,p_lease uuid,p_status integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE sid uuid; a integer;
BEGIN
 SELECT subscription_id,attempts INTO sid,a FROM crm.r61_push_queue WHERE id=p_id AND lease=p_lease FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('ok',false); END IF;
 IF p_status IN (404,410) THEN DELETE FROM crm.r61_push_subscriptions WHERE id=sid;
 ELSIF p_status BETWEEN 200 AND 299 OR a>=4 OR (p_status BETWEEN 400 AND 499 AND p_status<>429) THEN
  DELETE FROM crm.r61_push_queue WHERE id=p_id;
 ELSE UPDATE crm.r61_push_queue SET lease=NULL,next_attempt=now()+make_interval(mins=>a*2) WHERE id=p_id;
 END IF;
 RETURN jsonb_build_object('ok',true);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_r61_push_subscription(text,text,jsonb),public.da_crm_r61_push_session_logout(text),public.da_crm_r61_push_claim(),public.da_crm_r61_push_finish(uuid,uuid,integer),crm.r61_enqueue_push() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_r61_push_subscription(text,text,jsonb),public.da_crm_r61_push_session_logout(text),public.da_crm_r61_push_claim(),public.da_crm_r61_push_finish(uuid,uuid,integer) TO service_role;
COMMIT;

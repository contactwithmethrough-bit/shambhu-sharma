-- Draft migration: apply only after rollback-only staging validation.
-- No provider, scheduler, trigger or notification sending.
CREATE TABLE crm.payment_reminder_preferences (
 project_id uuid NOT NULL REFERENCES crm.projects(id),
 scope text NOT NULL CHECK (scope IN ('SHARED','PRIMARY','MAJOR')),
 kind text NOT NULL CHECK (kind IN ('RECURRING','ONE_TIME')),
 paused boolean NOT NULL DEFAULT false,
 before_days integer CHECK (before_days BETWEEN 1 AND 30),
 on_due boolean NOT NULL DEFAULT true,
 after_days integer CHECK (after_days BETWEEN 1 AND 30),
 channel text NOT NULL CHECK (channel IN ('EMAIL','WHATSAPP','BOTH')),
 revision bigint NOT NULL DEFAULT 1 CHECK (revision>0),
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(project_id,scope,kind)
);
ALTER TABLE crm.payment_reminder_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.payment_reminder_preferences FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_payment_planner(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid; pid uuid; sc text; kd text; pref crm.payment_reminder_preferences%ROWTYPE; audit boolean; rev bigint; pr_state text; project_data jsonb; before_n integer; after_n integer; ch text;
BEGIN
 u:=crm.actor(p_hash);
 PERFORM crm.require_admin(u);
 SELECT s.audit_mode INTO audit FROM crm.sessions s WHERE s.token_hash=p_hash AND s.user_id=u AND s.expires_at>now() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF COALESCE(p_action,'') NOT IN ('read','save') OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR
 COALESCE(p_data->>'id','') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' OR
 COALESCE(p_data->>'scope','') NOT IN ('SHARED','PRIMARY','MAJOR') OR COALESCE(p_data->>'kind','') NOT IN ('RECURRING','ONE_TIME')
 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 pid:=(p_data->>'id')::uuid;sc:=p_data->>'scope';kd:=p_data->>'kind';
 -- Reuse existing project access rules. Never trust browser role or project identifiers alone.
 project_data:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view','payment'));
 IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(project_data->'periods','[]'::jsonb)) v WHERE v->>'scope'=sc AND v->>'kind'=kd) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action='save' THEN
  IF audit IS DISTINCT FROM false THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF NOT (p_data ?& ARRAY['revision','paused','before_days','on_due','after_days','channel']) OR
    (p_data - ARRAY['id','scope','kind','revision','paused','before_days','on_due','after_days','channel'])<>'{}'::jsonb OR
    jsonb_typeof(p_data->'revision') IS DISTINCT FROM 'number' OR COALESCE(p_data->>'revision','') !~ '^[0-9]{1,15}$' OR
    jsonb_typeof(p_data->'paused') IS DISTINCT FROM 'boolean' OR jsonb_typeof(p_data->'on_due') IS DISTINCT FROM 'boolean' OR
    (p_data->'before_days'<>'null'::jsonb AND (jsonb_typeof(p_data->'before_days') IS DISTINCT FROM 'number' OR COALESCE(p_data->>'before_days','') !~ '^([1-9]|[12][0-9]|30)$')) OR
    (p_data->'after_days'<>'null'::jsonb AND (jsonb_typeof(p_data->'after_days') IS DISTINCT FROM 'number' OR COALESCE(p_data->>'after_days','') !~ '^([1-9]|[12][0-9]|30)$')) OR
    COALESCE(p_data->>'channel','') NOT IN ('EMAIL','WHATSAPP','BOTH')
  THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  SELECT state INTO pr_state FROM crm.projects WHERE id=pid AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR pr_state<>'OPERATIONAL' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  rev:=(p_data->>'revision')::bigint; before_n:=(p_data->>'before_days')::integer; after_n:=(p_data->>'after_days')::integer;ch:=p_data->>'channel';
  SELECT * INTO pref FROM crm.payment_reminder_preferences WHERE project_id=pid AND scope=sc AND kind=kd;
  IF rev<>COALESCE(pref.revision,0) THEN RAISE EXCEPTION 'STALE_PREFERENCE' USING ERRCODE='40001'; END IF;
  INSERT INTO crm.payment_reminder_preferences(project_id,scope,kind,paused,before_days,on_due,after_days,channel,revision,updated_by)
  VALUES(pid,sc,kd,(p_data->>'paused')::boolean,before_n,(p_data->>'on_due')::boolean,after_n,ch,1,u)
  ON CONFLICT(project_id,scope,kind) DO UPDATE SET paused=excluded.paused,before_days=excluded.before_days,on_due=excluded.on_due,
  after_days=excluded.after_days,channel=excluded.channel,revision=crm.payment_reminder_preferences.revision+1,updated_by=u,updated_at=now()
  RETURNING * INTO pref;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'PAYMENT_REMINDER_PREFERENCE',pid,jsonb_build_object('scope',sc,'kind',kd,'revision',pref.revision,'paused',pref.paused,'before_days',pref.before_days,'on_due',pref.on_due,'after_days',pref.after_days,'channel',pref.channel));
 ELSE
  SELECT * INTO pref FROM crm.payment_reminder_preferences WHERE project_id=pid AND scope=sc AND kind=kd;
 END IF;
 RETURN jsonb_build_object('revision',COALESCE(pref.revision,0),'paused',COALESCE(pref.paused,false),
 'before_days',CASE WHEN pref.revision IS NULL THEN 3 ELSE pref.before_days END,'on_due',COALESCE(pref.on_due,true),
 'after_days',CASE WHEN pref.revision IS NULL THEN 2 ELSE pref.after_days END,'channel',COALESCE(pref.channel,'EMAIL'));
END $$;
REVOKE ALL ON FUNCTION public.da_crm_payment_planner(text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_payment_planner(text,text,jsonb) TO service_role;

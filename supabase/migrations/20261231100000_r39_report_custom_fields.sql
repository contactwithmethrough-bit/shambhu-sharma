-- R39: additive report columns. Run in the intended database after verifying backup.
-- Existing weekly/monthly report RPCs remain authoritative for access, status, submission and revisions.
BEGIN;
DO $$
BEGIN
 IF to_regprocedure('public.da_crm_weekly_reports(text,uuid,text,jsonb)') IS NULL
 OR to_regprocedure('public.da_crm_monthly_reports(text,uuid,text,jsonb)') IS NULL THEN
  RAISE EXCEPTION 'R39 requires existing weekly and monthly reporting RPCs';
 END IF;
END $$;
CREATE TABLE crm.r39_report_columns (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 campaign_id uuid NOT NULL REFERENCES crm.campaigns(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('weekly','monthly')),
 label text NOT NULL CHECK(length(btrim(label)) BETWEEN 1 AND 50),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE UNIQUE INDEX r39_report_columns_unique ON crm.r39_report_columns(campaign_id,kind,lower(btrim(label)));
CREATE TABLE crm.r39_report_values (
 campaign_id uuid NOT NULL REFERENCES crm.campaigns(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('weekly','monthly')),
 period date NOT NULL,
 values_json jsonb NOT NULL CHECK(jsonb_typeof(values_json)='object'),
 version integer NOT NULL CHECK(version>0),
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(campaign_id,kind,period)
);
CREATE TABLE crm.r39_report_value_revisions (
 campaign_id uuid NOT NULL,
 kind text NOT NULL,
 period date NOT NULL,
 version integer NOT NULL,
 values_json jsonb NOT NULL CHECK(jsonb_typeof(values_json)='object'),
 updated_by uuid NOT NULL REFERENCES crm.profiles(id),
 updated_at timestamptz NOT NULL,
 PRIMARY KEY(campaign_id,kind,period,version),
 FOREIGN KEY(campaign_id,kind,period) REFERENCES crm.r39_report_values(campaign_id,kind,period) ON DELETE CASCADE
);
ALTER TABLE crm.r39_report_columns ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r39_report_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.r39_report_value_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE crm.r39_report_columns,crm.r39_report_values,crm.r39_report_value_revisions FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_r39_report_entry(p_hash text,p_target uuid,p_kind text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
 actor_id uuid; cid uuid; day_key date; report_detail jsonb; week_detail jsonb; result jsonb;
 can_write boolean; field_list jsonb; existing crm.r39_report_values%ROWTYPE;
 new_values jsonb; custom_version integer; label_text text; k text; v jsonb; n numeric; history_data jsonb;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('weekly','monthly') OR p_action IS NULL OR p_action NOT IN ('columns','column_add','save')
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 actor_id:=crm.actor(p_hash);
 cid:=(p_data->>'campaign_id')::uuid;
 IF cid IS NULL OR coalesce(p_data->>'month','') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 -- The underlying detail RPC checks account/role and campaign scope. Period eligibility remains its decision.
 IF p_kind='weekly' THEN
  report_detail:=public.da_crm_weekly_reports(p_hash,p_target,'detail',jsonb_build_object('campaign_id',cid,'month',p_data->>'month'));
  IF coalesce(p_data->>'week_start','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  day_key:=(p_data->>'week_start')::date;
  SELECT item INTO week_detail FROM jsonb_array_elements(report_detail->'rows') AS q(item) WHERE item->>'week_start'=day_key::text;
  IF week_detail IS NULL THEN RAISE EXCEPTION 'NOT_ELIGIBLE' USING ERRCODE='22023'; END IF;
  can_write:=coalesce((week_detail->>'can_submit')::boolean,false);
 ELSE
  report_detail:=public.da_crm_monthly_reports(p_hash,p_target,'detail',jsonb_build_object('campaign_id',cid,'month',p_data->>'month'));
  day_key:=((p_data->>'month')||'-01')::date;
  can_write:=coalesce((report_detail->>'can_submit')::boolean,false);
 END IF;
 IF p_action<>'columns' THEN
  IF p_target IS NOT NULL OR NOT can_write THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  -- Serialize additions and saves per campaign/type. Original RPC also locks the underlying report/project.
  PERFORM pg_advisory_xact_lock(hashtextextended('r39:'||cid::text||':'||p_kind,0));
 END IF;
 IF p_action='column_add' THEN
  label_text:=btrim(coalesce(p_data->>'label',''));
  IF length(label_text) NOT BETWEEN 1 AND 50 OR label_text ~ '[[:cntrl:]]'
    OR lower(label_text) IN ('total leads','leads','actual amount spent','actual amount spent (inr)','amount spent','total conversions','conversions','total budget','total budget (inr)','weekly total budget','weekly total budget (inr)','daily budget','daily budget (inr)','impressions','reach','clicks','clicks (all)','total data refeed','data refeed','cpl','cpm','cpc','ctr','frequency','cost per lead','budget utilization','campaign id','campaign name','reporting starts','reporting ends','currency','customer update source','developer observations')
    THEN RAISE EXCEPTION 'INVALID_FIELD_LABEL' USING ERRCODE='22023'; END IF;
  IF (SELECT count(*) FROM crm.r39_report_columns WHERE campaign_id=cid AND kind=p_kind)>=20 THEN RAISE EXCEPTION 'FIELD_LIMIT' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.r39_report_columns(campaign_id,kind,label,created_by) VALUES(cid,p_kind,label_text,actor_id);
 END IF;
 SELECT * INTO existing FROM crm.r39_report_values WHERE campaign_id=cid AND kind=p_kind AND period=day_key;
 IF p_action='save' THEN
  new_values:=p_data->'custom_values';
  IF jsonb_typeof(new_values) IS DISTINCT FROM 'object' OR octet_length(new_values::text)>8192 OR jsonb_typeof(p_data->'custom_version') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'INVALID_CUSTOM_VALUES' USING ERRCODE='22023'; END IF;
  custom_version:=(p_data->>'custom_version')::integer;
  IF custom_version IS DISTINCT FROM coalesce(existing.version,0) THEN RAISE EXCEPTION 'STALE_REPORT' USING ERRCODE='40001'; END IF;
  FOR k,v IN SELECT key,value FROM jsonb_each(new_values) LOOP
   IF NOT EXISTS(SELECT 1 FROM crm.r39_report_columns WHERE campaign_id=cid AND kind=p_kind AND id::text=k) THEN RAISE EXCEPTION 'INVALID_CUSTOM_VALUES' USING ERRCODE='22023'; END IF;
   IF jsonb_typeof(v) NOT IN ('number','null') THEN RAISE EXCEPTION 'INVALID_CUSTOM_VALUES' USING ERRCODE='22023'; END IF;
   IF jsonb_typeof(v)='number' THEN n:=(v::text)::numeric;IF n<0 OR n>1000000000000 OR round(n,2)<>n THEN RAISE EXCEPTION 'INVALID_CUSTOM_VALUES' USING ERRCODE='22023'; END IF; END IF;
  END LOOP;
  -- A report save must not silently discard unknown existing values.
  new_values:=coalesce(existing.values_json,'{}'::jsonb)||new_values;
  IF p_kind='weekly' THEN
   result:=public.da_crm_weekly_reports(p_hash,p_target,'save',p_data-ARRAY['custom_values','custom_version','month']);
  ELSE
   result:=public.da_crm_monthly_reports(p_hash,p_target,'save',p_data-ARRAY['custom_values','custom_version']);
  END IF;
  -- Same transaction as the standard report. A failure rolls both back.
  IF new_values IS DISTINCT FROM coalesce(existing.values_json,'{}'::jsonb) THEN
   IF existing.version IS NOT NULL THEN
    INSERT INTO crm.r39_report_value_revisions(campaign_id,kind,period,version,values_json,updated_by,updated_at)
     VALUES(cid,p_kind,day_key,existing.version,existing.values_json,existing.updated_by,existing.updated_at);
   END IF;
   INSERT INTO crm.r39_report_values(campaign_id,kind,period,values_json,version,updated_by)
    VALUES(cid,p_kind,day_key,new_values,coalesce(existing.version,0)+1,actor_id)
    ON CONFLICT(campaign_id,kind,period) DO UPDATE SET values_json=excluded.values_json,version=excluded.version,updated_by=excluded.updated_by,updated_at=clock_timestamp();
  END IF;
  RETURN result;
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'label',label) ORDER BY created_at,id),'[]'::jsonb) INTO field_list FROM crm.r39_report_columns WHERE campaign_id=cid AND kind=p_kind;
 SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.version DESC),'[]'::jsonb) INTO history_data FROM
  (SELECT version,values_json,updated_at FROM crm.r39_report_value_revisions WHERE campaign_id=cid AND kind=p_kind AND period=day_key ORDER BY version DESC LIMIT 20) q;
 RETURN jsonb_build_object('fields',field_list,'values',coalesce(existing.values_json,'{}'::jsonb),'version',coalesce(existing.version,0),'history',history_data,'can_write',can_write AND p_target IS NULL);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_r39_report_entry(text,uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_r39_report_entry(text,uuid,text,text,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;

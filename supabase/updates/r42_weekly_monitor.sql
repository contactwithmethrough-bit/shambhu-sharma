-- R42 additive read-only report monitoring. Install only on the verified CRM database.
BEGIN;
CREATE OR REPLACE FUNCTION public.da_crm_r42_weekly_monitor(p_hash text,p_target uuid,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
DECLARE a uuid:=crm.actor(p_hash); u uuid:=a; target_roles crm.role[]; target_state text;
 m date; selected_week date; as_of timestamptz:=statement_timestamp(); today date:=(statement_timestamp() AT TIME ZONE 'Asia/Kolkata')::date;
 offst int; needle text; wanted text; answer jsonb;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_target IS NOT NULL THEN
  PERFORM crm.require_admin(a);
  SELECT state INTO target_state FROM crm.profiles WHERE id=p_target;
  SELECT array_agg(role ORDER BY role) INTO target_roles FROM crm.roles WHERE user_id=p_target;
  IF p_target=a OR target_state IS DISTINCT FROM 'ACTIVE' OR target_roles IS NULL OR NOT (target_roles <@ ARRAY['RM','PRIMARY_DEV','MAJOR_DEV']::crm.role[]) OR NOT (target_roles && ARRAY['PRIMARY_DEV','RM']::crm.role[]) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  u:=p_target;
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 offst:=coalesce((p_data->>'offset')::int,0); needle:=coalesce(p_data->>'search',''); wanted:=coalesce(p_data->>'status','');
 IF offst NOT BETWEEN 0 AND 1000000 OR length(needle)>200 OR wanted NOT IN ('','Submitted on time','Submitted late','Overdue','Pending','Not applicable') OR coalesce(p_data->>'month','') !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 m:=((p_data->>'month')||'-01')::date;
 IF m<date '2000-01-01' OR m>date_trunc('month',today)::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF nullif(p_data->>'week_start','') IS NOT NULL THEN
  IF (p_data->>'week_start') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  selected_week:=(p_data->>'week_start')::date;
  IF extract(isodow from selected_week)<>1 OR selected_week+6<m OR selected_week>(m+interval '1 month'-interval '1 day')::date THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 END IF;
 WITH weeks AS (
  SELECT generate_series((m-(extract(isodow from m)::int-1))::timestamp,(m+interval '1 month'-interval '1 day')::timestamp,interval '7 days')::date AS mon
 ), accessible AS MATERIALIZED (
  SELECT c.id AS campaign_id,k.display_name AS customer,b.name AS business,c.name AS campaign,c.platform,c.objective,c.status,c.first_live_at
  FROM crm.campaigns c JOIN crm.campaign_businesses b ON b.id=c.business_id JOIN crm.projects p ON p.id=c.project_id JOIN crm.customers k ON k.id=p.customer_id
  WHERE crm.c2_access(u,c.project_id,false) AND (c.first_live_at IS NOT NULL OR EXISTS(SELECT 1 FROM crm.weekly_campaign_reports w WHERE w.campaign_id=c.id))
   AND (needle='' OR strpos(lower(concat_ws(' ',k.display_name,b.name,c.name,c.platform)),lower(needle))>0)
 ), eligibility AS MATERIALIZED (
  SELECT c.*,w.mon AS week_start,coalesce(r.range_start,greatest(w.mon,(c.first_live_at AT TIME ZONE 'Asia/Kolkata')::date)) AS range_start,w.mon+6 AS range_end,
    r.version,r.first_submitted_at,crm.c51_eligible(c.campaign_id,w.mon,as_of) AS eligible
  FROM accessible c CROSS JOIN weeks w LEFT JOIN crm.weekly_campaign_reports r ON r.campaign_id=c.campaign_id AND r.week_start=w.mon
  WHERE (selected_week IS NULL OR w.mon=selected_week)
 ), states AS MATERIALIZED (
  SELECT e.*, CASE WHEN e.version IS NOT NULL THEN CASE WHEN e.first_submitted_at<((e.week_start+7)::timestamp AT TIME ZONE 'Asia/Kolkata') THEN 'Submitted on time' ELSE 'Submitted late' END
   WHEN NOT e.eligible THEN 'Not applicable' WHEN today>e.week_start+6 THEN 'Overdue' ELSE 'Pending' END AS report_status
  FROM eligibility e WHERE e.eligible OR e.version IS NOT NULL OR (e.week_start<=today AND e.first_live_at IS NOT NULL AND e.range_end>=(e.first_live_at AT TIME ZONE 'Asia/Kolkata')::date)
 ), filtered AS MATERIALIZED (
  SELECT * FROM states WHERE (wanted='' AND report_status<>'Not applicable') OR report_status=wanted
 ), page AS (
  SELECT * FROM filtered ORDER BY customer,business,campaign,campaign_id,week_start LIMIT 50 OFFSET offst
 )
 SELECT jsonb_build_object(
  'rows',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY customer,business,campaign,campaign_id,week_start) FROM page q),'[]'::jsonb),
  'total',(SELECT count(*) FROM filtered),
  'counts',(SELECT jsonb_build_object('on_time',count(*) FILTER(WHERE report_status='Submitted on time'),'late',count(*) FILTER(WHERE report_status='Submitted late'),'overdue',count(*) FILTER(WHERE report_status='Overdue'),'pending',count(*) FILTER(WHERE report_status='Pending')) FROM states),
  'weeks',(SELECT jsonb_agg(mon ORDER BY mon) FROM weeks),'month',m,'today',today
 ) INTO answer;
 RETURN answer;
END
$function$;
REVOKE ALL ON FUNCTION public.da_crm_r42_weekly_monitor(text,uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r42_weekly_monitor(text,uuid,jsonb) TO service_role;
NOTIFY pgrst,'reload schema';
COMMIT;

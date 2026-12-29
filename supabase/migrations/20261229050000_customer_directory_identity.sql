-- Narrow read-only query enhancement; preserve existing session, role, write and review guards.
BEGIN;
DO $migration$
DECLARE definition text; old_block text := $old$ IF p_action IN ('customers','customer_catalog') THEN
  IF mode NOT IN ('ADMIN','RM') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  WITH cs AS MATERIALIZED (
   SELECT c.id,c.display_name AS customer,c.business_name AS business,
    EXISTS(SELECT 1 FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text='OPERATIONAL') AS active,
    (SELECT p.id FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text<>'ARCHIVED' ORDER BY (p.state::text='OPERATIONAL') DESC,p.id LIMIT 1) AS project_id
   FROM crm.customers c WHERE crm.r7_can(u,c.id,NULL)
  ), memberships AS MATERIALIZED (
   SELECT m.* FROM crm.r9_customer_memberships m JOIN cs ON cs.id=m.customer_id WHERE NOT active_only OR m.active
  ), chosen AS (
   SELECT cs.* FROM cs WHERE (NOT active_only OR cs.active) AND (wanted='' OR EXISTS(SELECT 1 FROM memberships m WHERE m.customer_id=cs.id AND m.service_key=wanted))
   AND concat_ws(' ',cs.customer,cs.business) ILIKE '%'||coalesce(p_data->>'search','')||'%'
  ), cats AS (
   SELECT service_key,service_name,count(DISTINCT customer_id) AS count FROM memberships GROUP BY service_key,service_name
   UNION ALL SELECT sc.service_key::text,sc.label,0::bigint FROM crm.service_catalog sc WHERE mode='ADMIN' AND sc.active AND NOT EXISTS(SELECT 1 FROM memberships m WHERE m.service_key=sc.service_key::text)
  ), pg AS (
   SELECT c.id,c.customer,c.business,c.active,coalesce((SELECT m.project_id FROM memberships m WHERE m.customer_id=c.id AND m.service_key=wanted AND m.project_id IS NOT NULL ORDER BY m.active DESC,m.project_id LIMIT 1),c.project_id) AS project_id,
    coalesce((SELECT jsonb_agg(DISTINCT m.service_name) FROM memberships m WHERE m.customer_id=c.id),'[]'::jsonb) AS services
   FROM chosen c ORDER BY c.customer,c.id LIMIT 50 OFFSET off_n
  )
  SELECT CASE WHEN p_action='customer_catalog' THEN jsonb_build_object('total',(SELECT count(*) FROM chosen),'categories',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.service_name),'[]'::jsonb) FROM cats q))
   ELSE jsonb_build_object('total',(SELECT count(*) FROM chosen),'rows',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.customer,q.id),'[]'::jsonb) FROM pg q)) END INTO out_data;
  RETURN out_data;
 END IF;
$old$;
 new_block text := $new$ IF p_action IN ('customers','customer_catalog') THEN
  IF mode NOT IN ('ADMIN','RM') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  WITH cs AS MATERIALIZED (
   SELECT c.id,c.display_name AS customer,c.business_name AS business,
    EXISTS(SELECT 1 FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text='OPERATIONAL') AS active,
    (SELECT p.id FROM crm.projects p WHERE p.customer_id=c.id AND p.deleted_at IS NULL AND p.state::text<>'ARCHIVED' ORDER BY (p.state::text='OPERATIONAL') DESC,p.id LIMIT 1) AS project_id
   FROM crm.customers c WHERE crm.r7_can(u,c.id,NULL)
  ), memberships AS MATERIALIZED (
   SELECT m.* FROM crm.r9_customer_memberships m JOIN cs ON cs.id=m.customer_id WHERE NOT active_only OR m.active
  ), chosen AS (
   SELECT cs.* FROM cs WHERE (NOT active_only OR cs.active) AND (NOT coalesce((p_data->>'inactive')::boolean,false) OR NOT cs.active) AND (wanted='' OR EXISTS(SELECT 1 FROM memberships m WHERE m.customer_id=cs.id AND m.service_key=wanted))
   AND concat_ws(' ',cs.customer,cs.business) ILIKE '%'||coalesce(p_data->>'search','')||'%'
  ), cats AS (
   SELECT m.service_key,m.service_name,sc.category::text AS category,count(DISTINCT m.customer_id) AS count FROM memberships m JOIN crm.service_catalog sc ON sc.service_key::text=m.service_key GROUP BY m.service_key,m.service_name,sc.category
   UNION ALL SELECT sc.service_key::text,sc.label,sc.category::text,0::bigint FROM crm.service_catalog sc WHERE mode='ADMIN' AND sc.active AND NOT EXISTS(SELECT 1 FROM memberships m WHERE m.service_key=sc.service_key::text)
  ), pg AS (
   SELECT c.id,c.customer,c.business,c.active,coalesce((SELECT m.project_id FROM memberships m WHERE m.customer_id=c.id AND m.service_key=wanted AND m.project_id IS NOT NULL ORDER BY m.active DESC,m.project_id LIMIT 1),c.project_id) AS project_id,
    coalesce((SELECT jsonb_agg(DISTINCT m.service_name) FROM memberships m WHERE m.customer_id=c.id),'[]'::jsonb) AS services
   FROM chosen c ORDER BY c.customer,c.id LIMIT 50 OFFSET off_n
  )
  SELECT CASE WHEN p_action='customer_catalog' THEN jsonb_build_object('total',(SELECT count(*) FROM chosen),'categories',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.service_name),'[]'::jsonb) FROM cats q))
   ELSE jsonb_build_object('total',(SELECT count(*) FROM chosen),'rows',(SELECT coalesce(jsonb_agg(to_jsonb(q) ORDER BY q.customer,q.id),'[]'::jsonb) FROM pg q)) END INTO out_data;
  RETURN out_data;
 END IF;
$new$;
BEGIN
 definition := pg_get_functiondef('public.da_crm_project_progress(text,text,jsonb)'::regprocedure);
 IF strpos(definition,new_block)>0 THEN RETURN; END IF;
 IF strpos(definition,old_block)=0 THEN RAISE EXCEPTION 'Unexpected project progress function version; customer directory migration not applied'; END IF;
 EXECUTE replace(definition,old_block,new_block);
END
$migration$;
COMMIT;

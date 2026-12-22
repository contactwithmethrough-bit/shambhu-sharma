DO $check$ BEGIN
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.b1_access(uuid,uuid,text)'::regprocedure) IS DISTINCT FROM '07a65fa3e5aef1ed7539841aee06372d' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: crm.b1_access(uuid,uuid,text)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.b1_row(uuid,uuid,text)'::regprocedure) IS DISTINCT FROM '111de5dd4e4b82a83299c5e5b0d70d5b' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: crm.b1_row(uuid,uuid,text)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.payment_v2_assignment_guard()'::regprocedure) IS DISTINCT FROM 'c61c066179cd9472fc0ba21838d31284' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: crm.payment_v2_assignment_guard()'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='crm.r3c_first_balance(uuid)'::regprocedure) IS DISTINCT FROM '532ce45696facc70607b754bff4f1cd9' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: crm.r3c_first_balance(uuid)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='public.da_crm_core(text,text,jsonb)'::regprocedure) IS DISTINCT FROM 'ddf698c3765a2214832dec186aec6eda' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: public.da_crm_core(text,text,jsonb)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='public.da_crm_customer_workspace(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '318ad0ae1b8ee080e70cad457fe0df5d' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: public.da_crm_customer_workspace(text,text,jsonb)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='public.da_crm_intake_v3(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '019a018736fa9578bc4fb27076c19a80' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: public.da_crm_intake_v3(text,text,jsonb)'; END IF;
 IF (SELECT md5(replace(prosrc,chr(13),'')) FROM pg_proc WHERE oid='public.da_crm_lifecycle_v2(text,text,jsonb)'::regprocedure) IS DISTINCT FROM '5152f31b516147ac876badc5dfbd5b99' THEN RAISE EXCEPTION 'R3D_BASELINE_MISMATCH: public.da_crm_lifecycle_v2(text,text,jsonb)'; END IF;
END $check$;
-- R3D candidate. Test in rollback-only transaction before any migration approval.
ALTER TABLE crm.customer_lead_preferences ADD COLUMN report_mode text NOT NULL DEFAULT 'NOT_SET' CHECK(report_mode IN ('NOT_SET','ADBIRD_CRM','EXTERNAL_SHEET')), ADD COLUMN report_url text CHECK(report_url IS NULL OR (length(report_url)<=2000 AND report_url ~ '^https://[^[:space:]]+$'));
CREATE SEQUENCE crm.r3d_project_number START WITH 1001;
ALTER TABLE crm.projects ADD COLUMN short_code text;
UPDATE crm.projects SET short_code='DA-'||nextval('crm.r3d_project_number'::regclass);
ALTER TABLE crm.projects ALTER COLUMN short_code SET DEFAULT ('DA-'||nextval('crm.r3d_project_number'::regclass));
ALTER TABLE crm.projects ALTER COLUMN short_code SET NOT NULL;
ALTER TABLE crm.projects ADD CONSTRAINT r3d_short_code_unique UNIQUE(short_code);
REVOKE ALL ON SEQUENCE crm.r3d_project_number FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION crm.r3c_first_balance(pid uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 WITH periods AS (SELECT b.id,b.expected_amount FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id WHERE a.project_id=pid AND a.scope='PRIMARY' AND a.billing_kind='RECURRING' AND b.sequence_no=1),
 expected AS (SELECT coalesce(sum(expected_amount),0) fee FROM periods),
 paid AS (SELECT coalesce(sum(t.amount),0) received FROM periods p JOIN crm.payment_transactions t ON t.period_id=p.id WHERE t.verification_state='VERIFIED')
 SELECT jsonb_build_object('fee',fee,'received',received,'remaining',greatest(fee-received,0)) FROM expected CROSS JOIN paid;
$fn$;
CREATE OR REPLACE FUNCTION crm.b1_access(u uuid, pid uuid, v text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 SELECT EXISTS(SELECT 1 FROM crm.projects p WHERE p.id=pid AND p.deleted_at IS NULL AND p.state<>'ARCHIVED' AND (
  EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role IN ('ADMIN','SUPER_ADMIN')) OR
  (p.state='OPERATIONAL' AND EXISTS(SELECT 1 FROM crm.project_assignments a WHERE a.project_id=pid AND a.assignee_id=u AND a.ended_at IS NULL AND (v='rm' OR EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND c.category=CASE v WHEN 'primary' THEN 'PRIMARY' WHEN 'major' THEN 'MAJOR' END)) AND a.role=CASE v WHEN 'primary' THEN 'PRIMARY_DEV'::crm.role WHEN 'major' THEN 'MAJOR_DEV'::crm.role WHEN 'rm' THEN 'RM'::crm.role END))
 ))
$function$;
CREATE FUNCTION crm.r3d_tracking(pid uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $fn$
 WITH st AS (SELECT * FROM crm.payment_v2_state WHERE project_id=pid AND original_live IS NOT NULL),
 events AS (
  SELECT action,occurred_at,lead(occurred_at) OVER(ORDER BY occurred_at,id) AS next_at
  FROM crm.payment_v2_actions WHERE project_id=pid AND action IN ('FIRST_LIVE','HOLD','RESUME_LIVE')
 ), active AS (
  SELECT sum(greatest(0,((coalesce(next_at,now()) AT TIME ZONE 'Asia/Kolkata')::date-(occurred_at AT TIME ZONE 'Asia/Kolkata')::date))) AS days FROM events WHERE action IN ('FIRST_LIVE','RESUME_LIVE')
 ), asof AS (
  SELECT st.*,CASE WHEN held THEN (SELECT max((occurred_at AT TIME ZONE 'Asia/Kolkata')::date) FROM events WHERE action='HOLD') ELSE (now() AT TIME ZONE 'Asia/Kolkata')::date END AS d FROM st
 )
 SELECT coalesce((SELECT jsonb_build_object('weeks',CASE WHEN days IS NOT NULL AND EXISTS(SELECT 1 FROM events WHERE action='FIRST_LIVE') THEN floor(days/7.0)::int END,
 'months',CASE WHEN cycle_anchor IS NOT NULL AND anchor_month IS NOT NULL AND d IS NOT NULL AND EXISTS(SELECT 1 FROM events WHERE action='FIRST_LIVE') THEN greatest(0,anchor_month-1+CASE WHEN d<cycle_anchor THEN -1 ELSE extract(year FROM age(d,cycle_anchor))::int*12+extract(month FROM age(d,cycle_anchor))::int END) END) FROM asof CROSS JOIN active),'{}'::jsonb)
$fn$;
REVOKE ALL ON FUNCTION crm.r3d_tracking(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION crm.b1_row(u uuid, pid uuid, v text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE outj jsonb; admin boolean; BEGIN
 IF NOT crm.b1_access(u,pid,v) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 admin:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN'));
 SELECT to_jsonb(p)-'customer_id'-'partner_id' || jsonb_build_object('customer',to_jsonb(c)-'portal_user_id','primary',to_jsonb(pp),'major',CASE WHEN admin OR v IN ('major','rm') THEN to_jsonb(mp) ELSE NULL END,
 'services',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id,'service_id',s.service_id,'label',cat.label,'category',cat.category,'billing_type',s.billing_type,'state',s.state) || CASE WHEN admin OR v='rm' THEN jsonb_build_object('agreed_amount',s.agreed_amount) ELSE '{}'::jsonb END ORDER BY cat.label) FROM crm.project_services s JOIN crm.service_catalog cat ON cat.id=s.service_id WHERE s.project_id=pid),'[]'::jsonb),
 'assignments',COALESCE((SELECT jsonb_agg(jsonb_build_object('role',a.role,'id',a.assignee_id,'name',pr.full_name,'state',pr.state,'assigned_at',a.assigned_at,'days',GREATEST(1,(now() AT TIME ZONE 'Asia/Kolkata')::date-(a.assigned_at AT TIME ZONE 'Asia/Kolkata')::date+1)) ORDER BY a.role) FROM crm.project_assignments a JOIN crm.profiles pr ON pr.id=a.assignee_id WHERE a.project_id=pid AND a.ended_at IS NULL AND (a.role='RM' OR EXISTS(SELECT 1 FROM crm.project_services ss JOIN crm.service_catalog cc ON cc.id=ss.service_id WHERE ss.project_id=pid AND ss.state='ACTIVE' AND cc.category=CASE a.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' WHEN 'MAJOR_DEV' THEN 'MAJOR' END))),'[]'::jsonb),
 'live',crm.b1_live(pid),'has_major',crm.b1_major(pid)) INTO outj FROM crm.projects p JOIN crm.customers c ON c.id=p.customer_id LEFT JOIN crm.primary_progress pp ON pp.project_id=p.id LEFT JOIN crm.major_progress mp ON mp.project_id=p.id WHERE p.id=pid;
 IF admin OR v='rm' THEN
 outj:=outj||jsonb_build_object('periods',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',b.id,'scope',a.scope,'kind',a.billing_kind,'month',b.sequence_no,'expected',b.expected_amount,'due',b.effective_due_date,'status',b.manual_payment_status,'verified_total',COALESCE((SELECT sum(t.amount) FROM crm.payment_transactions t WHERE t.period_id=b.id AND t.verification_state='VERIFIED'),0),'receipts',COALESCE((SELECT jsonb_agg((to_jsonb(t)-'created_by'-'verified_by') - CASE WHEN admin THEN ARRAY[]::text[] ELSE ARRAY['reference'] END ORDER BY t.received_date,t.id) FROM crm.payment_transactions t WHERE t.period_id=b.id),'[]'::jsonb)) ORDER BY a.scope,a.billing_kind,b.sequence_no) FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id WHERE a.project_id=pid),'[]'::jsonb));
 END IF;
 outj:=outj||jsonb_build_object('lead_mode',coalesce((SELECT mode FROM crm.customer_lead_preferences WHERE customer_id=(SELECT customer_id FROM crm.projects WHERE id=pid)),'NOT_SET'),'lead_url',(SELECT external_url FROM crm.customer_lead_preferences WHERE customer_id=(SELECT customer_id FROM crm.projects WHERE id=pid)),'report_mode',coalesce((SELECT report_mode FROM crm.customer_lead_preferences WHERE customer_id=(SELECT customer_id FROM crm.projects WHERE id=pid)),'NOT_SET'),'report_url',(SELECT report_url FROM crm.customer_lead_preferences WHERE customer_id=(SELECT customer_id FROM crm.projects WHERE id=pid)));
 IF (admin OR v='rm') AND EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=pid) THEN
  outj:=outj||jsonb_build_object('payment_v2',(SELECT jsonb_build_object('enabled',true,'current_month',s.current_month,'original_live',s.original_live,'next_due',s.next_due,'promise_date',s.promise_date,'held',s.held,'first_promise_date',CASE WHEN (crm.r3c_first_balance(pid)->>'remaining')::numeric>0 THEN s.first_promise_date END,'first_live_approved',s.first_live_approved_by IS NOT NULL AND s.first_live_used_at IS NULL) FROM crm.payment_v2_state s WHERE project_id=pid));
 END IF;
 IF admin AND EXISTS(SELECT 1 FROM crm.intake_v3_projects WHERE project_id=pid) THEN
 outj:=outj||jsonb_build_object('intake_v3',jsonb_build_object('enabled',true,'verified_total',coalesce((SELECT sum(amount) FROM crm.intake_v3_receipts WHERE project_id=pid AND verification_state='VERIFIED'),0)));
 END IF;
 outj:=outj||jsonb_build_object('tracking',crm.r3d_tracking(pid));
 outj:=outj||jsonb_build_object('note_history',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC) FROM (SELECT a.created_at,a.detail->>'field' AS field,a.detail->>'new' AS note,coalesce(a.detail->>'actor_name',f.full_name) AS actor,a.detail->'actor_roles' AS roles FROM crm.audit_events a LEFT JOIN crm.profiles f ON f.id=a.actor_id WHERE a.target_id=pid AND a.action='PROGRESS_CHANGED' AND a.detail->>'field' IN ('developer_note','rm_note') ORDER BY a.created_at DESC LIMIT 100) q),'[]'::jsonb));
 RETURN outj; END $function$;
CREATE OR REPLACE FUNCTION public.da_crm_core(p_hash text, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=crm.actor(p_hash); adm boolean; v text:=p_data->>'view'; pid uuid; p crm.projects%ROWTYPE; c_id uuid; a_id uuid; r crm.role; who uuid; old_id uuid; k text; val text; oldj jsonb; patch jsonb:='{}'::jsonb; tm text;  cat uuid; sc text; bk text; seq int; per uuid; receipt uuid; res jsonb; allowed text[]; offst int; ver bigint; changed boolean; BEGIN
 adm:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN'));
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 IF p_action='options' THEN
  RETURN jsonb_build_object('dropdowns',COALESCE((SELECT jsonb_agg(to_jsonb(d) ORDER BY field_group,sort_order) FROM crm.dropdown_options d WHERE active),'[]'::jsonb),'catalog',CASE WHEN adm THEN COALESCE((SELECT jsonb_agg(to_jsonb(c) ORDER BY label) FROM crm.service_catalog c WHERE active),'[]'::jsonb) ELSE '[]'::jsonb END,'assignees',CASE WHEN adm THEN COALESCE((SELECT jsonb_agg(jsonb_build_object('id',pr.id,'name',pr.full_name,'role',rr.role,'suspended',COALESCE(dp.suspended,false)) ORDER BY pr.full_name) FROM crm.profiles pr JOIN crm.roles rr ON rr.user_id=pr.id LEFT JOIN crm.developer_profiles dp ON dp.user_id=pr.id AND dp.role=rr.role WHERE pr.state='ACTIVE' AND rr.role IN ('PRIMARY_DEV','MAJOR_DEV','RM')),'[]'::jsonb) ELSE '[]'::jsonb END);
 END IF;
 IF p_action='directory' THEN
  PERFORM crm.require_admin(u);
  RETURN jsonb_build_object('people',COALESCE((SELECT jsonb_agg(crm.user_json(pr.id)||jsonb_build_object('role',rr.role,'suspended',dp.suspended,'performance_rating',dp.performance_rating,'rm_rating',dp.rm_rating,'role_projects',(SELECT count(*) FROM crm.project_assignments aa JOIN crm.projects pp ON pp.id=aa.project_id WHERE aa.assignee_id=pr.id AND aa.role=rr.role AND aa.ended_at IS NULL AND pp.deleted_at IS NULL AND pp.state<>'ARCHIVED')) ORDER BY pr.full_name,rr.role) FROM crm.profiles pr JOIN crm.roles rr ON rr.user_id=pr.id LEFT JOIN crm.developer_profiles dp ON dp.user_id=pr.id AND dp.role=rr.role WHERE rr.role IN ('PRIMARY_DEV','MAJOR_DEV','RM')),'[]'::jsonb),'managers',COALESCE((SELECT jsonb_agg(to_jsonb(m) ORDER BY name) FROM crm.manager_recipients m),'[]'::jsonb));
 END IF;
 IF p_action='suspension' THEN
  PERFORM crm.require_admin(u); who:=(p_data->>'id')::uuid; r:=(p_data->>'role')::crm.role; ver:=(p_data->>'version')::bigint;
  IF r IS NULL OR r NOT IN ('PRIMARY_DEV','MAJOR_DEV') OR jsonb_typeof(p_data->'suspended') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  UPDATE crm.profiles SET version=version+1 WHERE id=who AND version=ver;
  IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  UPDATE crm.developer_profiles SET suspended=(p_data->>'suspended')::boolean,suspension_reason=NULLIF(p_data->>'reason','') WHERE user_id=who AND role=r;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_DEVELOPER' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'DEVELOPER_SUSPENSION_CHANGED',who,p_data-'version'); RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_action='manager_save' THEN
  PERFORM crm.require_admin(u); who:=NULLIF(p_data->>'id','')::uuid;
  IF length(trim(COALESCE(p_data->>'name',''))) NOT BETWEEN 1 AND 120 OR length(COALESCE(p_data->>'email','')) NOT BETWEEN 3 AND 254 OR (p_data->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR jsonb_typeof(p_data->'active') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  IF who IS NULL THEN INSERT INTO crm.manager_recipients(name,email,mobile,active) VALUES(trim(p_data->>'name'),lower(trim(p_data->>'email')),NULLIF(p_data->>'mobile',''),(p_data->>'active')::boolean) RETURNING id INTO who;
  ELSE UPDATE crm.manager_recipients SET name=trim(p_data->>'name'),email=lower(trim(p_data->>'email')),mobile=NULLIF(p_data->>'mobile',''),active=(p_data->>'active')::boolean,version=version+1 WHERE id=who AND version=(p_data->>'version')::bigint; IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF; END IF;
  INSERT INTO crm.audit_events(actor_id,action,target_id) VALUES(u,'MANAGER_RECIPIENT_SAVED',who); RETURN jsonb_build_object('ok',true);
 END IF;
 IF p_action IN ('list','detail','summary') THEN
  IF v IS NULL OR v NOT IN ('payment','monthly','major','live','google_live','primary','rm') OR (v IN ('payment','monthly','live','google_live') AND NOT adm AND NOT (v IN ('live','google_live') AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM'))) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF NOT adm AND NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role=CASE v WHEN 'primary' THEN 'PRIMARY_DEV'::crm.role WHEN 'major' THEN 'MAJOR_DEV'::crm.role WHEN 'rm' THEN 'RM'::crm.role WHEN 'live' THEN 'RM'::crm.role WHEN 'google_live' THEN 'RM'::crm.role END) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF p_action='detail' THEN RETURN crm.b1_row(u,(p_data->>'id')::uuid,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END); END IF;
  IF p_action='summary' THEN
   RETURN (SELECT jsonb_build_object('total',count(*),'live',count(*) FILTER(WHERE crm.b1_live(pr.id)),'google_live',count(*) FILTER(WHERE crm.b3_google_live(pr.id)),'weeks',COALESCE((SELECT jsonb_object_agg(n,cnt) FROM (SELECT pp.weeks_completed::text n,count(*) cnt FROM crm.projects x JOIN crm.primary_progress pp ON pp.project_id=x.id WHERE x.state='OPERATIONAL' AND crm.b1_access(u,x.id,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END) AND pp.weeks_completed IS NOT NULL GROUP BY pp.weeks_completed) q),'{}'::jsonb),'months',COALESCE((SELECT jsonb_object_agg(n,cnt) FROM (SELECT pp.months_completed::text n,count(*) cnt FROM crm.projects x JOIN crm.primary_progress pp ON pp.project_id=x.id WHERE x.state='OPERATIONAL' AND crm.b1_access(u,x.id,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END) AND pp.months_completed IS NOT NULL GROUP BY pp.months_completed) q),'{}'::jsonb)) FROM crm.projects pr WHERE pr.state='OPERATIONAL' AND crm.b1_access(u,pr.id,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END));
  END IF;
  offst:=COALESCE((p_data->>'offset')::int,0); IF offst<0 OR offst>1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN COALESCE((SELECT jsonb_agg(crm.b1_row(u,q.id,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END)) FROM (SELECT pr.id FROM crm.projects pr JOIN crm.customers cu ON cu.id=pr.customer_id WHERE crm.b1_access(u,pr.id,CASE WHEN v IN ('live','google_live') AND NOT adm THEN 'rm' ELSE v END) AND (v='payment' OR pr.state='OPERATIONAL') AND (v<>'major' OR crm.b1_major(pr.id)) AND (v<>'live' OR crm.b1_live(pr.id)) AND (v<>'google_live' OR crm.b3_google_live(pr.id)) AND (p_data->>'kind' IS DISTINCT FROM 'major' OR crm.b1_major(pr.id)) AND (COALESCE(p_data->>'search','')='' OR strpos(lower(concat_ws(' ',cu.display_name,cu.business_name,cu.mobile,pr.project_code,pr.short_code)),lower(p_data->>'search'))>0) ORDER BY pr.created_at DESC,pr.id LIMIT 50 OFFSET offst) q),'[]'::jsonb);
 END IF;
 IF p_action='create' THEN
  PERFORM crm.require_admin(u);
  IF length(trim(COALESCE(p_data->>'name',''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.customers(display_name,mobile,email,business_name,address) VALUES(trim(p_data->>'name'),nullif(p_data->>'mobile',''),nullif(p_data->>'email',''),nullif(p_data->>'business',''),nullif(p_data->>'address','')) RETURNING id INTO c_id;
  INSERT INTO crm.projects(project_code,customer_id,legacy_partner_label,billing_type_display) VALUES('DA-'||gen_random_uuid()::text,c_id,nullif(p_data->>'partner',''),nullif(p_data->>'billing','')) RETURNING id INTO pid;
  INSERT INTO crm.audit_events(actor_id,action,target_id) VALUES(u,'PROJECT_DRAFT_CREATED',pid);
  RETURN crm.b1_row(u,pid,'payment');
 END IF;
 pid:=(p_data->>'id')::uuid; ver:=(p_data->>'version')::bigint;
 SELECT * INTO p FROM crm.projects WHERE id=pid FOR UPDATE;
 IF NOT FOUND OR NOT crm.b1_access(u,pid,v) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='sync' AND adm AND p.state='OPERATIONAL' THEN RETURN crm.b1_row(u,pid,v); END IF;
 IF ver IS DISTINCT FROM p.version THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 IF p_action='progress' THEN
  IF p_data->>'field' IN ('weeks_completed','months_completed','leads_sheet_url','report_sheet_url') THEN RAISE EXCEPTION 'TRACKING_AUTOMATIC' USING ERRCODE='42501'; END IF;
  IF p.state<>'OPERATIONAL' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  k:=p_data->>'field'; val:=NULLIF(p_data->>'value','');
  IF k IN ('developer_note','rm_note') AND nullif(trim(val),'') IS NULL THEN RAISE EXCEPTION 'NOTE_REQUIRED' USING ERRCODE='22023'; END IF;
  IF k IS NULL OR length(COALESCE(val,''))>3000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  allowed:=CASE WHEN adm THEN ARRAY['google_status','google_video_url','google_approval','meta_status','meta_video_url','meta_approval','developer_note','rm_note','campaign_start_date','leads_sheet_url','report_sheet_url','weeks_completed','months_completed','website_url','website_status','whatsapp_status','crm_status','app_status','seo_status'] WHEN v='primary' THEN ARRAY['google_status','google_video_url','google_approval','meta_status','meta_video_url','meta_approval','developer_note','campaign_start_date','weeks_completed','months_completed'] WHEN v='rm' THEN ARRAY['rm_note'] WHEN v='major' THEN ARRAY['website_url','website_status','whatsapp_status','crm_status','app_status','seo_status'] ELSE ARRAY[]::text[] END;
  IF NOT k=ANY(allowed) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF NOT adm AND k IN ('google_approval','meta_approval') AND val IS DISTINCT FROM 'WANT REVIEW' THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF k IN ('website_status','whatsapp_status','crm_status','app_status','seo_status') AND NOT EXISTS(SELECT 1 FROM crm.dropdown_options WHERE field_group=k AND active) THEN RAISE EXCEPTION 'DROPDOWN_NOT_VERIFIED' USING ERRCODE='22023'; END IF;
  IF k IN ('google_status','meta_status','google_approval','meta_approval','website_status','whatsapp_status','crm_status','app_status','seo_status') AND val IS NOT NULL AND NOT EXISTS(SELECT 1 FROM crm.dropdown_options WHERE field_group=k AND label=val AND active) THEN RAISE EXCEPTION 'INVALID_DROPDOWN' USING ERRCODE='22023'; END IF;
  IF k LIKE '%_url' AND val IS NOT NULL AND val !~ '^https://[^[:space:]]+$' THEN RAISE EXCEPTION 'INVALID_LINK' USING ERRCODE='22023'; END IF;
  IF k IN ('weeks_completed','months_completed') AND val IS NOT NULL AND val !~ '^[0-9]{1,9}$' THEN RAISE EXCEPTION 'INVALID_COUNT' USING ERRCODE='22023'; END IF;
  tm:=CASE k WHEN 'weeks_completed' THEN 'weeks_updated_at' WHEN 'months_completed' THEN 'months_updated_at' WHEN 'google_status' THEN 'google_status_at' WHEN 'google_approval' THEN 'google_approval_at' WHEN 'meta_status' THEN 'meta_status_at' WHEN 'meta_approval' THEN 'meta_approval_at' WHEN 'developer_note' THEN 'developer_note_at' WHEN 'rm_note' THEN 'rm_note_at' WHEN 'website_status' THEN 'website_status_at' WHEN 'whatsapp_status' THEN 'whatsapp_status_at' WHEN 'crm_status' THEN 'crm_status_at' WHEN 'app_status' THEN 'app_status_at' WHEN 'seo_status' THEN 'seo_status_at' ELSE NULL END;
  IF k IN ('website_url','website_status','whatsapp_status','crm_status','app_status','seo_status') THEN
   IF NOT crm.b1_major(pid) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.major_progress(project_id) VALUES(pid) ON CONFLICT DO NOTHING;
   SELECT to_jsonb(x) INTO oldj FROM crm.major_progress x WHERE project_id=pid;
   IF oldj->>k IS NOT DISTINCT FROM val THEN RETURN crm.b1_row(u,pid,v); END IF;
   patch:=jsonb_build_object(k,val); IF tm IS NOT NULL THEN patch:=patch||jsonb_build_object(tm,CASE WHEN val IS NULL THEN NULL ELSE now() END); END IF;
   -- k and tm are whitelisted identifiers; values are parameters.
   EXECUTE format('UPDATE crm.major_progress SET %I=$1%s, version=version+1 WHERE project_id=$3',k,CASE WHEN tm IS NULL THEN '' ELSE format(', %I=$2',tm) END) USING val,CASE WHEN val IS NULL THEN NULL ELSE now() END,pid;
  ELSE
   SELECT to_jsonb(x) INTO oldj FROM crm.primary_progress x WHERE project_id=pid;
   IF oldj->>k IS NOT DISTINCT FROM val AND k NOT IN ('developer_note','rm_note') THEN RETURN crm.b1_row(u,pid,v); END IF;
   EXECUTE format('UPDATE crm.primary_progress SET %I=$1%s%s, version=version+1 WHERE project_id=$3',k,CASE WHEN k IN ('weeks_completed','months_completed') THEN '::int' WHEN k='campaign_start_date' THEN '::date' ELSE '' END,CASE WHEN tm IS NULL THEN '' ELSE format(', %I=$2',tm) END) USING val,CASE WHEN val IS NULL THEN NULL ELSE now() END,pid;
  END IF;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'PROGRESS_CHANGED',pid,jsonb_build_object('field',k,'old',oldj->k,'new',val,'actor_name',(SELECT full_name FROM crm.profiles WHERE id=u),'actor_roles',(SELECT jsonb_agg(role) FROM crm.roles WHERE user_id=u)));
 ELSE
  PERFORM crm.require_admin(u);
  CASE p_action
   WHEN 'edit' THEN
    IF length(trim(COALESCE(p_data->>'name',''))) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
    UPDATE crm.customers SET display_name=trim(p_data->>'name'),mobile=nullif(p_data->>'mobile',''),email=nullif(p_data->>'email',''),business_name=nullif(p_data->>'business',''),address=nullif(p_data->>'address',''),version=version+1 WHERE id=p.customer_id;
    UPDATE crm.projects SET legacy_partner_label=nullif(p_data->>'partner',''),billing_type_display=nullif(p_data->>'billing','') WHERE id=pid;
   WHEN 'sync' THEN
    IF p.state='OPERATIONAL' THEN RETURN crm.b1_row(u,pid,v); END IF;
    IF NOT EXISTS(SELECT 1 FROM crm.project_services WHERE project_id=pid AND state='ACTIVE') THEN RAISE EXCEPTION 'ADD_SERVICE_FIRST' USING ERRCODE='22023'; END IF;
    UPDATE crm.projects SET state='OPERATIONAL',synced_at=now() WHERE id=pid;
    INSERT INTO crm.primary_progress(project_id) VALUES(pid) ON CONFLICT DO NOTHING;
   WHEN 'service' THEN
    IF EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=pid) AND p.state='OPERATIONAL' THEN RAISE EXCEPTION 'USE_SERVICE_REVISION' USING ERRCODE='42501'; END IF;
    cat:=(p_data->>'service_id')::uuid; bk:=p_data->>'billing_type';
    IF NOT EXISTS(SELECT 1 FROM crm.service_catalog WHERE id=cat AND active) OR bk IS NULL OR bk NOT IN ('MONTHLY','YEARLY','ONE_TIME','OTHER') THEN RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE='22023'; END IF;
    INSERT INTO crm.project_services(project_id,service_id,billing_type,agreed_amount) VALUES(pid,cat,bk,NULLIF(p_data->>'amount','')::numeric) ON CONFLICT(project_id,service_id) DO UPDATE SET billing_type=EXCLUDED.billing_type,agreed_amount=EXCLUDED.agreed_amount;
   WHEN 'assign' THEN
    r:=(p_data->>'role')::crm.role; who:=NULLIF(p_data->>'assignee','')::uuid;
    IF r IS NULL OR r NOT IN ('PRIMARY_DEV','MAJOR_DEV','RM') OR (p.state<>'OPERATIONAL' AND r<>'RM') THEN RAISE EXCEPTION 'INVALID_ASSIGNMENT' USING ERRCODE='22023'; END IF;
    SELECT assignee_id INTO old_id FROM crm.project_assignments WHERE project_id=pid AND role=r AND ended_at IS NULL;
    IF old_id IS NOT DISTINCT FROM who THEN RETURN crm.b1_row(u,pid,v); END IF;
    IF who IS NOT NULL THEN
     PERFORM 1 FROM crm.profiles x JOIN crm.roles y ON y.user_id=x.id AND y.role=r WHERE x.id=who AND x.state='ACTIVE' FOR SHARE OF x;
     IF NOT FOUND OR EXISTS(SELECT 1 FROM crm.developer_profiles WHERE user_id=who AND role=r AND suspended) THEN RAISE EXCEPTION 'INVALID_ASSIGNEE' USING ERRCODE='22023'; END IF;
    END IF;
    UPDATE crm.project_assignments SET ended_at=now(),end_reason='REASSIGNED' WHERE project_id=pid AND role=r AND ended_at IS NULL;
    IF who IS NOT NULL THEN INSERT INTO crm.project_assignments(project_id,role,assignee_id,assigned_by) VALUES(pid,r,who,u); END IF;
    IF r='MAJOR_DEV' AND who IS NOT NULL THEN INSERT INTO crm.major_progress(project_id) VALUES(pid) ON CONFLICT DO NOTHING; END IF;
   WHEN 'correct_scope' THEN
    per:=(p_data->>'period_id')::uuid; sc:=p_data->>'scope';
    IF sc IS NULL OR sc NOT IN ('PRIMARY','MAJOR','SHARED') THEN RAISE EXCEPTION 'INVALID_SCOPE' USING ERRCODE='22023'; END IF;
    SELECT a.id,a.scope,a.billing_kind INTO a_id,tm,bk FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id WHERE a.project_id=pid AND b.id=per FOR UPDATE OF a;
    IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
    IF sc=tm THEN RETURN crm.b1_row(u,pid,v); END IF;
    IF (SELECT count(*) FROM crm.billing_periods WHERE agreement_id=a_id)<>1 OR EXISTS(SELECT 1 FROM crm.payment_transactions t JOIN crm.billing_periods b ON b.id=t.period_id WHERE b.agreement_id=a_id) OR EXISTS(SELECT 1 FROM crm.billing_agreements WHERE project_id=pid AND scope=sc AND billing_kind=bk) THEN RAISE EXCEPTION 'UNSAFE_SCOPE_CORRECTION' USING ERRCODE='22023'; END IF;
    UPDATE crm.billing_agreements SET scope=sc WHERE id=a_id;
    INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'BILLING_SCOPE_CORRECTED',pid,jsonb_build_object('period_id',per,'from',tm,'to',sc));
   WHEN 'period' THEN
    sc:=p_data->>'scope'; bk:=p_data->>'kind'; seq:=(p_data->>'month')::int;
    IF sc IS NULL OR sc NOT IN ('PRIMARY','MAJOR','SHARED') OR bk IS NULL OR bk NOT IN ('ONE_TIME','RECURRING') OR seq IS NULL OR (bk='ONE_TIME' AND seq<>0) OR (bk='RECURRING' AND seq<1) THEN RAISE EXCEPTION 'INVALID_PERIOD' USING ERRCODE='22023'; END IF;
    INSERT INTO crm.billing_agreements(project_id,scope,billing_kind) VALUES(pid,sc,bk) ON CONFLICT(project_id,scope,billing_kind) DO NOTHING;
    SELECT id INTO a_id FROM crm.billing_agreements WHERE project_id=pid AND scope=sc AND billing_kind=bk;
    INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount,effective_due_date,manual_payment_status) VALUES(a_id,seq,(p_data->>'expected')::numeric,NULLIF(p_data->>'due','')::date,NULLIF(p_data->>'status','')) ON CONFLICT(agreement_id,sequence_no) DO UPDATE SET expected_amount=EXCLUDED.expected_amount,effective_due_date=EXCLUDED.effective_due_date,manual_payment_status=EXCLUDED.manual_payment_status;
   WHEN 'receipt' THEN
    per:=(p_data->>'period_id')::uuid;
    IF NOT EXISTS(SELECT 1 FROM crm.billing_periods b JOIN crm.billing_agreements a ON a.id=b.agreement_id WHERE b.id=per AND a.project_id=pid) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
    receipt:=NULLIF(p_data->>'receipt_id','')::uuid;
    IF receipt IS NULL THEN INSERT INTO crm.payment_transactions(period_id,amount,received_date,reference,created_by) VALUES(per,(p_data->>'amount')::numeric,(p_data->>'date')::date,NULLIF(p_data->>'reference',''),u);
    ELSE UPDATE crm.payment_transactions SET amount=(p_data->>'amount')::numeric,received_date=(p_data->>'date')::date,reference=NULLIF(p_data->>'reference','') WHERE id=receipt AND period_id=per AND verification_state='PENDING'; IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF; END IF;
   WHEN 'verify','void' THEN
    receipt:=(p_data->>'receipt_id')::uuid;
    UPDATE crm.payment_transactions t SET verification_state=CASE WHEN p_action='verify' THEN 'VERIFIED' ELSE 'VOID' END,verified_by=CASE WHEN p_action='verify' THEN u ELSE t.verified_by END,verified_at=CASE WHEN p_action='verify' THEN now() ELSE t.verified_at END FROM crm.billing_periods b JOIN crm.billing_agreements a ON a.id=b.agreement_id WHERE t.id=receipt AND t.period_id=b.id AND a.project_id=pid AND ((p_action='verify' AND t.verification_state='PENDING') OR (p_action='void' AND t.verification_state<>'VOID'));
    IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_RECEIPT' USING ERRCODE='22023'; END IF;
   ELSE RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023';
  END CASE;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CORE_'||upper(p_action),pid,p_data-'view'-'id'-'version');
 END IF;
 UPDATE crm.projects SET version=version+1 WHERE id=pid;
 RETURN crm.b1_row(u,pid,v);
END $function$;
CREATE OR REPLACE FUNCTION public.da_crm_lifecycle_v2(p_hash text, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; st crm.payment_v2_state%ROWTYPE; old jsonb;
 res jsonb; view_name text:=p_data->>'view'; admin_role text; rm_ok boolean;
 a uuid; b crm.billing_periods%ROWTYPE; it record; seq int; kd text;
 amount numeric; pending numeric; fee numeric; d date; today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
 why text; action_name text; fld text; val text; is_live boolean;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='SUPER_ADMIN') THEN 'SUPER_ADMIN'
 WHEN EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='ADMIN') THEN 'ADMIN' END INTO admin_role;
 IF p_action='create' THEN
  IF p_data->'lifecycle' IS DISTINCT FROM 'true'::jsonb THEN RETURN public.da_crm_core(p_hash,p_action,p_data); END IF;
  PERFORM crm.require_admin(u);
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  res:=public.da_crm_core(p_hash,'create',p_data-'lifecycle');
  INSERT INTO crm.payment_v2_state(project_id,created_by) VALUES((res->>'id')::uuid,u);
  RETURN res||jsonb_build_object('payment_v2',jsonb_build_object('enabled',true,'current_month',1));
 END IF;
 IF p_action NOT IN ('detail','sync','service','assign','progress','receipt','verify','void','period','correct_scope','edit','payment_add','promise','extend','hold','resume','payment_log','first_promise','first_live_approve','first_live_revoke') THEN
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 pid:=(p_data->>'id')::uuid;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid;
 IF NOT FOUND THEN
  IF p_action IN ('payment_add','promise','extend','hold','resume','payment_log','first_promise','first_live_approve','first_live_revoke') THEN RAISE EXCEPTION 'PROJECT_NOT_ENROLLED' USING ERRCODE='22023'; END IF;
  RETURN public.da_crm_core(p_hash,p_action,p_data);
 END IF;
 IF p_action IN ('detail','payment_log') THEN
  res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
  IF p_action='payment_log' THEN
   IF admin_role IS NULL AND NOT (view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL)) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
   RETURN COALESCE((SELECT jsonb_agg(to_jsonb(l) ORDER BY id DESC) FROM crm.payment_v2_actions l WHERE project_id=pid),'[]'::jsonb);
  END IF;
  RETURN res||jsonb_build_object('payment_v2',jsonb_build_object('enabled',true,'current_month',st.current_month,'original_live',st.original_live,'next_due',st.next_due,'promise_date',st.promise_date,'held',st.held,'resume_authorized',st.resume_authorized,'first_promise_date',CASE WHEN (crm.r3c_first_balance(pid)->>'remaining')::numeric>0 THEN st.first_promise_date END,'first_live_approved',st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL,'first_live_allowed',st.original_live IS NOT NULL OR ((crm.r3c_first_balance(pid)->>'fee')::numeric>0 AND (crm.r3c_first_balance(pid)->>'received')::numeric>0 AND ((crm.r3c_first_balance(pid)->>'remaining')::numeric=0 OR (st.first_live_approved_by IS NOT NULL AND st.first_live_used_at IS NULL AND EXISTS(SELECT 1 FROM crm.roles rr WHERE rr.user_id=st.first_live_approved_by AND rr.role IN ('ADMIN','SUPER_ADMIN')))))));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode)
 OR NOT crm.b1_access(u,pid,view_name) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM crm.projects WHERE id=pid AND deleted_at IS NULL AND version=(p_data->>'version')::bigint FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 SELECT * INTO st FROM crm.payment_v2_state WHERE project_id=pid FOR UPDATE; old:=to_jsonb(st);
 IF p_action IN ('first_promise','first_live_approve','first_live_revoke') THEN
  rm_ok:=view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL) AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM');
  IF admin_role IS NULL AND NOT (p_action='first_promise' AND rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  why:=trim(coalesce(p_data->>'reason',''));
  IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  SELECT (x->>'fee')::numeric,(x->>'received')::numeric INTO fee,amount FROM (SELECT crm.r3c_first_balance(pid) x) q;
  IF p_action='first_promise' THEN
   d:=(p_data->>'date')::date;
   IF fee<=0 OR amount>=fee OR d IS NULL OR d<today THEN RAISE EXCEPTION 'INVALID_FIRST_PROMISE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_promise_date=d WHERE project_id=pid;
  ELSIF p_action='first_live_approve' THEN
   IF st.original_live IS NOT NULL OR st.held OR amount<=0 OR amount>=fee OR st.first_live_approved_by IS NOT NULL THEN RAISE EXCEPTION 'FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_live_approved_by=u,first_live_approved_at=clock_timestamp() WHERE project_id=pid;
  ELSE
   IF st.original_live IS NOT NULL OR st.first_live_approved_by IS NULL THEN RAISE EXCEPTION 'FIRST_LIVE_APPROVAL_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET first_live_approved_by=NULL,first_live_approved_at=NULL WHERE project_id=pid;
  END IF;
  UPDATE crm.projects SET version=version+1 WHERE id=pid;
  INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,coalesce(admin_role,'RM'),upper(p_action),old,to_jsonb(t),why FROM crm.profiles p CROSS JOIN crm.payment_v2_state t WHERE p.id=u AND t.project_id=pid;
 ELSIF p_action IN ('promise','extend','hold','resume') THEN
  rm_ok:=view_name='rm' AND EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='RM' AND assignee_id=u AND ended_at IS NULL)
  AND EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM');
  IF admin_role IS NULL AND NOT (p_action='promise' AND rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  why:=trim(COALESCE(p_data->>'reason',''));
  IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  IF st.original_live IS NULL OR st.next_due IS NULL THEN RAISE EXCEPTION 'CAMPAIGN_NOT_LIVE' USING ERRCODE='22023'; END IF;
  IF p_action='promise' THEN
   d:=(p_data->>'date')::date;
   IF st.held OR d IS NULL OR d<today OR d<st.next_due THEN RAISE EXCEPTION 'INVALID_PROMISE_DATE' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET promise_date=d WHERE project_id=pid;
  ELSIF p_action='extend' THEN
   seq:=(p_data->>'days')::int;
   IF st.held OR seq IS NULL OR seq NOT BETWEEN 1 AND 180 THEN RAISE EXCEPTION 'INVALID_EXTENSION' USING ERRCODE='22023'; END IF;
   UPDATE crm.payment_v2_state SET next_due=next_due+seq,cycle_anchor=next_due+seq,anchor_month=current_month+1 WHERE project_id=pid;
  ELSIF p_action='hold' THEN
   IF st.held OR p_data->'confirmed_pause' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_REAL_CAMPAIGN_PAUSE' USING ERRCODE='22023'; END IF;
   res:=public.da_crm_core(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
   FOR it IN SELECT * FROM (VALUES ('meta_status','META ADS IS LIVE','META ADS TEMPORARILY CLOSED'),('google_status','GOOGLE ADS IS LIVE','GOOGLE ADS TEMPORARILY CLOSED')) AS x(field,live_label,pause_label)
   WHERE EXISTS(SELECT 1 FROM crm.primary_progress pp WHERE pp.project_id=pid AND to_jsonb(pp)->>x.field=x.live_label) LOOP
    res:=public.da_crm_core(p_hash,'progress',jsonb_build_object('id',pid,'view',view_name,'version',res->'version','field',it.field,'value',it.pause_label));
   END LOOP;
   UPDATE crm.payment_v2_state SET held=true,promise_date=NULL,resume_authorized=false WHERE project_id=pid;
  ELSE
   -- Admin authorizes restart; developer records actual Live afterwards.
   IF NOT st.held OR st.resume_authorized THEN RAISE EXCEPTION 'RESUME_NOT_AVAILABLE' USING ERRCODE='22023'; END IF;
   IF NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING' AND bp.sequence_no=st.current_month+1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'VERIFY_RENEWAL_FIRST' USING ERRCODE='42501'; END IF;
   UPDATE crm.payment_v2_state SET resume_authorized=true WHERE project_id=pid;
  END IF;
  UPDATE crm.projects SET version=version+1 WHERE id=pid;
  INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,COALESCE(admin_role,'RM'),upper(p_action),old,to_jsonb(s),why FROM crm.profiles p CROSS JOIN crm.payment_v2_state s WHERE p.id=u AND s.project_id=pid;
 ELSIF p_action='payment_add' THEN
  PERFORM crm.require_admin(u);
  seq:=(p_data->>'month')::int; amount:=(p_data->>'amount')::numeric; d:=(p_data->>'date')::date;
  IF seq IS NULL OR amount IS NULL OR amount<=0 OR amount<>round(amount,2) OR d IS NULL OR d>today THEN RAISE EXCEPTION 'INVALID_PAYMENT' USING ERRCODE='22023'; END IF;
  kd:=coalesce(p_data->>'kind',CASE WHEN p_data->>'scope'='MAJOR' THEN 'ONE_TIME' ELSE 'RECURRING' END);
  SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope=p_data->>'scope' AND billing_kind=kd;
  IF p_data->>'scope' NOT IN ('PRIMARY','MAJOR') OR a IS NULL OR (kd='ONE_TIME' AND seq<>0) OR (kd='RECURRING' AND (p_data->>'scope'<>'PRIMARY' OR seq<1 OR seq>st.current_month+1 OR (seq>1 AND st.original_live IS NULL))) THEN RAISE EXCEPTION 'INVALID_MONTH_OR_SCOPE' USING ERRCODE='22023'; END IF;
  SELECT expected_amount INTO fee FROM crm.billing_periods WHERE agreement_id=a AND sequence_no=seq;
  IF NOT FOUND THEN
   IF kd<>'RECURRING' THEN RAISE EXCEPTION 'BILLING_PERIOD_REQUIRED' USING ERRCODE='22023'; END IF;
   SELECT coalesce(sum(s.agreed_amount),0) INTO fee FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND c.category='PRIMARY' AND s.billing_type='MONTHLY';
   IF fee<=0 THEN RAISE EXCEPTION 'NO_ACTIVE_MONTHLY_SERVICES' USING ERRCODE='22023'; END IF;
  END IF;
  INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount,effective_due_date)
   VALUES(a,seq,fee,CASE WHEN seq>1 THEN st.next_due ELSE NULL END) ON CONFLICT DO NOTHING;
  SELECT * INTO b FROM crm.billing_periods WHERE agreement_id=a AND sequence_no=seq FOR UPDATE;
  SELECT COALESCE(sum(t.amount),0) INTO pending FROM crm.payment_transactions t WHERE period_id=b.id AND verification_state IN ('PENDING','VERIFIED');
  IF pending+amount>b.expected_amount THEN RAISE EXCEPTION 'PAYMENT_EXCEEDS_BALANCE' USING ERRCODE='22023'; END IF;
  res:=public.da_crm_core(p_hash,'receipt',jsonb_build_object('id',pid,'view',view_name,'version',p_data->'version','period_id',b.id,'amount',amount,'date',d,'reference',left(concat_ws(' · ',NULLIF(p_data->>'mode',''),NULLIF(p_data->>'reference','')),240)));
 ELSIF p_action='period' OR p_action='correct_scope' OR p_action='receipt' THEN
  -- V2 uses explicit payment_add and original verify/void; direct manual
  -- period edits and old receipt endpoint cannot bypass balance protection.
  RAISE EXCEPTION 'USE_PAYMENT_V2_ACTION' USING ERRCODE='22023';
 ELSE
  fld:=p_data->>'field'; val:=p_data->>'value';
  IF p_action='progress' AND split_part(fld,'_',1) IN ('meta','google','website','crm','seo','app','whatsapp') AND NOT EXISTS(SELECT 1 FROM crm.project_services ps JOIN crm.service_catalog c ON c.id=ps.service_id WHERE ps.project_id=pid AND ps.state='ACTIVE' AND c.service_key=CASE split_part(fld,'_',1) WHEN 'meta' THEN 'meta_ads' WHEN 'google' THEN 'google_ads' WHEN 'whatsapp' THEN 'whatsapp_api' ELSE split_part(fld,'_',1) END) THEN RAISE EXCEPTION 'SERVICE_NOT_ACTIVE' USING ERRCODE='42501'; END IF;
  IF p_action='progress' AND fld='campaign_start_date' THEN RAISE EXCEPTION 'LIFECYCLE_DATE_MANAGED' USING ERRCODE='22023'; END IF;
  is_live:=p_action='progress' AND ((fld='meta_status' AND val='META ADS IS LIVE') OR (fld='google_status' AND val='GOOGLE ADS IS LIVE'));
  IF is_live AND NOT EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND s.billing_type='MONTHLY' AND c.service_key=CASE fld WHEN 'meta_status' THEN 'meta_ads' ELSE 'google_ads' END) THEN RAISE EXCEPTION 'ONE_TIME_USE_HANDOVER' USING ERRCODE='42501'; END IF;
  IF is_live AND st.original_live IS NULL THEN
   IF view_name IS DISTINCT FROM 'primary' OR NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND assignee_id=u AND ended_at IS NULL) OR NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='PRIMARY_DEV') THEN RAISE EXCEPTION 'ASSIGNED_DEVELOPER_REQUIRED' USING ERRCODE='42501'; END IF;
   PERFORM crm.r3c_require_first_live(pid);
   PERFORM set_config('adbird.r3c_first_live',pid::text,true);
  END IF;
  IF is_live AND st.held THEN
   IF NOT st.resume_authorized OR view_name IS DISTINCT FROM 'primary' OR NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND assignee_id=u AND ended_at IS NULL) OR NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING' AND bp.sequence_no=st.current_month+1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'RESUME_AUTHORIZATION_REQUIRED' USING ERRCODE='42501'; END IF;
  END IF;
  res:=public.da_crm_core(p_hash,p_action,p_data);
  IF p_action='sync' THEN
   FOR it IN SELECT c.category scope,CASE s.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END kind,sum(s.agreed_amount) fee,count(*) FILTER(WHERE s.agreed_amount IS NULL OR s.agreed_amount<=0) invalid
   FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND ((c.category='PRIMARY' AND s.billing_type IN ('MONTHLY','ONE_TIME')) OR (c.category='MAJOR' AND s.billing_type='ONE_TIME')) GROUP BY 1,2 LOOP
    IF it.invalid>0 THEN RAISE EXCEPTION 'AGREED_AMOUNT_REQUIRED' USING ERRCODE='22023'; END IF;
    INSERT INTO crm.billing_agreements(project_id,scope,billing_kind) VALUES(pid,it.scope,it.kind) ON CONFLICT DO NOTHING;
    SELECT id INTO a FROM crm.billing_agreements WHERE project_id=pid AND scope=it.scope AND billing_kind=it.kind;
    INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount) VALUES(a,CASE it.kind WHEN 'RECURRING' THEN 1 ELSE 0 END,it.fee) ON CONFLICT DO NOTHING;
   END LOOP;
  ELSIF p_action='progress' AND st.original_live IS NULL AND ((fld='meta_status' AND val='META ADS IS LIVE') OR (fld='google_status' AND val='GOOGLE ADS IS LIVE')) THEN
   IF NOT EXISTS(SELECT 1 FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id JOIN crm.payment_transactions t ON t.period_id=bp.id WHERE ba.project_id=pid AND ba.scope='PRIMARY' AND bp.sequence_no=1 AND t.verification_state='VERIFIED' AND t.amount>0) THEN RAISE EXCEPTION 'VERIFY_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
   IF NOT EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid AND role='PRIMARY_DEV' AND ended_at IS NULL) THEN RAISE EXCEPTION 'ASSIGN_TEAM_FIRST' USING ERRCODE='42501'; END IF;
   res:=public.da_crm_core(p_hash,'progress',jsonb_build_object('id',pid,'view',view_name,'version',res->'version','field','campaign_start_date','value',today));
   UPDATE crm.payment_v2_state SET original_live=today,cycle_anchor=today,anchor_month=1,next_due=(today+interval '1 month')::date,first_live_used_at=CASE WHEN first_live_approved_by IS NOT NULL THEN clock_timestamp() END WHERE project_id=pid;
   PERFORM set_config('adbird.r3c_first_live','',true);
   INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,'PRIMARY_DEV','FIRST_LIVE',old,to_jsonb(t),'Actual campaign Live' FROM crm.profiles p CROSS JOIN crm.payment_v2_state t WHERE p.id=u AND t.project_id=pid;
  ELSIF is_live AND st.held THEN
   UPDATE crm.payment_v2_state SET held=false,resume_authorized=false,promise_date=NULL,current_month=current_month+1,cycle_anchor=today,anchor_month=current_month+1,next_due=(today+interval '1 month')::date WHERE project_id=pid;
   INSERT INTO crm.payment_v2_actions(project_id,actor_id,actor_name,actor_role,action,before_state,after_state,reason)
   SELECT pid,u,p.full_name,'PRIMARY_DEV','RESUME_LIVE',old,to_jsonb(s),'Developer recorded actual Live' FROM crm.profiles p CROSS JOIN crm.payment_v2_state s WHERE p.id=u AND s.project_id=pid;
  ELSIF p_action='verify' AND NOT st.held THEN
   SELECT bp.* INTO b FROM crm.payment_transactions t JOIN crm.billing_periods bp ON bp.id=t.period_id JOIN crm.billing_agreements ba ON ba.id=bp.agreement_id WHERE t.id=(p_data->>'receipt_id')::uuid AND ba.project_id=pid AND ba.scope='PRIMARY' AND ba.billing_kind='RECURRING';
   IF FOUND AND b.sequence_no=st.current_month+1 AND st.cycle_anchor IS NOT NULL THEN
    UPDATE crm.payment_v2_state SET current_month=b.sequence_no,next_due=(st.cycle_anchor+make_interval(months=>b.sequence_no+1-st.anchor_month))::date,promise_date=NULL WHERE project_id=pid;
   END IF;
  END IF;
 END IF;
 RETURN public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view',view_name));
END $function$;
CREATE OR REPLACE FUNCTION public.da_crm_intake_v3(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; rid uuid; reqid uuid; res jsonb; proj crm.projects%ROWTYPE;
 rec crm.intake_v3_receipts%ROWTYPE; amt numeric; d date; ids uuid[]; tid uuid; per uuid; sc text; mo int; kd text;
 today date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 PERFORM crm.require_admin(u);
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='create' THEN
  res:=public.da_crm_lifecycle_v2(p_hash,'create',p_data||jsonb_build_object('lifecycle',true));
  pid:=(res->>'id')::uuid;
  INSERT INTO crm.intake_v3_projects(project_id,created_by) VALUES(pid,u);
 ELSE
  pid:=(p_data->>'id')::uuid;
  IF crm.b1_access(u,pid,'payment') IS DISTINCT FROM true THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT * INTO proj FROM crm.projects WHERE id=pid AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF p_action<>'detail' AND proj.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  IF p_action='enroll' THEN
   IF proj.state<>'DRAFT' OR NOT EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=pid)
     OR EXISTS(SELECT 1 FROM crm.billing_agreements WHERE project_id=pid)
     OR EXISTS(SELECT 1 FROM crm.project_assignments WHERE project_id=pid)
   THEN RAISE EXCEPTION 'NOT_ELIGIBLE_FOR_INTAKE' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.intake_v3_projects(project_id,created_by) VALUES(pid,u);
  ELSE
   IF NOT EXISTS(SELECT 1 FROM crm.intake_v3_projects WHERE project_id=pid) THEN RAISE EXCEPTION 'NOT_ENROLLED' USING ERRCODE='22023'; END IF;
   IF p_action='advance_add' THEN
    IF proj.state<>'DRAFT' THEN RAISE EXCEPTION 'USE_REGULAR_PAYMENT' USING ERRCODE='22023'; END IF;
    reqid:=(p_data->>'request_id')::uuid; amt:=(p_data->>'amount')::numeric; d:=(p_data->>'date')::date;
    IF reqid IS NULL OR amt IS NULL OR NOT (amt>0 AND amt<=999999999999.99 AND amt=round(amt,2)) OR d IS NULL OR d>today
    OR length(trim(COALESCE(p_data->>'mode',''))) NOT BETWEEN 1 AND 80
    OR length(trim(COALESCE(p_data->>'destination',''))) NOT BETWEEN 1 AND 120
    OR length(COALESCE(p_data->>'reference',''))>240 THEN RAISE EXCEPTION 'INVALID_ADVANCE' USING ERRCODE='22023'; END IF;
    INSERT INTO crm.intake_v3_receipts(id,project_id,amount,received_date,mode,reference,gst_record,destination,created_by)
     VALUES(reqid,pid,amt,d,trim(p_data->>'mode'),NULLIF(trim(p_data->>'reference'),''),COALESCE(p_data->>'gst_record','UNCONFIRMED'),trim(p_data->>'destination'),u);
   ELSIF p_action='advance_verify' THEN
    IF p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_BANK_CHECK' USING ERRCODE='22023'; END IF;
    UPDATE crm.intake_v3_receipts SET verification_state='VERIFIED',verified_by=u,verified_at=now()
     WHERE id=(p_data->>'receipt_id')::uuid AND project_id=pid AND verification_state='PENDING';
    IF NOT FOUND THEN RAISE EXCEPTION 'RECEIPT_NOT_PENDING' USING ERRCODE='22023'; END IF;
   ELSIF p_action='allocate' THEN
    IF proj.state='DRAFT' THEN RAISE EXCEPTION 'SAVE_SERVICES_FIRST' USING ERRCODE='22023'; END IF;
    reqid:=(p_data->>'request_id')::uuid; rid:=(p_data->>'receipt_id')::uuid;
    amt:=(p_data->>'amount')::numeric; sc:=p_data->>'scope';
    IF reqid IS NULL OR sc IS NULL OR sc NOT IN ('PRIMARY','MAJOR') OR amt IS NULL OR NOT (amt>0 AND amt<=999999999999.99 AND amt=round(amt,2)) THEN RAISE EXCEPTION 'INVALID_ALLOCATION' USING ERRCODE='22023'; END IF;
    SELECT * INTO rec FROM crm.intake_v3_receipts WHERE id=rid AND project_id=pid AND verification_state='VERIFIED' FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'VERIFIED_RECEIPT_REQUIRED' USING ERRCODE='42501'; END IF;
    IF amt>rec.amount-COALESCE((SELECT sum(a.amount) FROM crm.intake_v3_allocations a WHERE a.receipt_id=rid),0) THEN RAISE EXCEPTION 'ADVANCE_EXCEEDS_UNALLOCATED' USING ERRCODE='22023'; END IF;
    kd:=coalesce(p_data->>'kind',CASE sc WHEN 'PRIMARY' THEN 'RECURRING' ELSE 'ONE_TIME' END);
    IF kd NOT IN ('RECURRING','ONE_TIME') OR (sc='MAJOR' AND kd<>'ONE_TIME') THEN RAISE EXCEPTION 'INVALID_ALLOCATION' USING ERRCODE='22023'; END IF;
    mo:=CASE kd WHEN 'RECURRING' THEN 1 ELSE 0 END;
    SELECT b.id INTO per FROM crm.billing_periods b JOIN crm.billing_agreements a ON a.id=b.agreement_id WHERE a.project_id=pid AND a.scope=sc AND a.billing_kind=kd AND b.sequence_no=mo;
    IF per IS NULL THEN RAISE EXCEPTION 'BILLING_PERIOD_REQUIRED' USING ERRCODE='22023'; END IF;
    SELECT COALESCE(array_agg(id),ARRAY[]::uuid[]) INTO ids FROM crm.payment_transactions WHERE period_id=per;
    res:=public.da_crm_lifecycle_v2(p_hash,'payment_add',jsonb_build_object('id',pid,'view','payment','version',proj.version,'scope',sc,'kind',kd,'month',mo,'amount',amt,'date',rec.received_date,'mode',rec.mode,'reference',rec.reference));
    SELECT id INTO STRICT tid FROM crm.payment_transactions WHERE period_id=per AND NOT(id=ANY(ids)) AND verification_state='PENDING' AND amount=amt AND received_date=rec.received_date;
    res:=public.da_crm_lifecycle_v2(p_hash,'verify',jsonb_build_object('id',pid,'view','payment','version',res->'version','receipt_id',tid));
    IF NOT EXISTS(SELECT 1 FROM crm.payment_transactions WHERE id=tid AND verification_state='VERIFIED' AND amount=amt) THEN RAISE EXCEPTION 'ALLOCATION_VERIFICATION_FAILED'; END IF;
    INSERT INTO crm.intake_v3_allocations(id,receipt_id,transaction_id,amount,created_by) VALUES(reqid,rid,tid,amt,u);
   ELSIF p_action<>'detail' THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023';
   END IF;
  END IF;
  IF p_action NOT IN ('detail','allocate') THEN UPDATE crm.projects SET version=version+1 WHERE id=pid; END IF;
 END IF;
 res:=public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view','payment'));
 RETURN res||jsonb_build_object('intake_v3',jsonb_build_object('enabled',true,
  'receipts',COALESCE((SELECT jsonb_agg(to_jsonb(r)||jsonb_build_object('allocated',COALESCE((SELECT sum(a.amount) FROM crm.intake_v3_allocations a WHERE a.receipt_id=r.id),0)) ORDER BY r.created_at) FROM crm.intake_v3_receipts r WHERE r.project_id=pid),'[]'::jsonb),
  'verified_total',COALESCE((SELECT sum(amount) FROM crm.intake_v3_receipts WHERE project_id=pid AND verification_state='VERIFIED'),0),
  'unallocated_verified',COALESCE((SELECT sum(amount) FROM crm.intake_v3_receipts WHERE project_id=pid AND verification_state='VERIFIED'),0)-COALESCE((SELECT sum(a.amount) FROM crm.intake_v3_allocations a JOIN crm.intake_v3_receipts r ON r.id=a.receipt_id WHERE r.project_id=pid),0)));
END $fn$;
CREATE OR REPLACE FUNCTION crm.payment_v2_assignment_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF NEW.role IN ('PRIMARY_DEV','MAJOR_DEV') AND NOT EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=NEW.project_id AND s.state='ACTIVE' AND c.category=CASE NEW.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' ELSE 'MAJOR' END) THEN RAISE EXCEPTION 'SERVICE_NOT_ACTIVE' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id) AND NOT EXISTS(
 SELECT 1 FROM crm.billing_agreements a JOIN crm.billing_periods b ON b.agreement_id=a.id
 JOIN crm.payment_transactions t ON t.period_id=b.id
 WHERE a.project_id=NEW.project_id AND t.verification_state='VERIFIED' AND t.amount>0
 AND ((NEW.role='PRIMARY_DEV' AND a.scope='PRIMARY' AND ((a.billing_kind='RECURRING' AND b.sequence_no=1) OR (a.billing_kind='ONE_TIME' AND b.sequence_no=0))) OR
 (NEW.role='MAJOR_DEV' AND a.scope='MAJOR' AND b.sequence_no=0) OR NEW.role='RM')
 ) THEN RAISE EXCEPTION 'VERIFY_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $fn$;
-- Atomic, owner-admin service revision. No posted monthly period or receipt is modified.
CREATE FUNCTION public.da_crm_r3d_services(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=crm.actor(p_hash); pid uuid:=(p_data->>'id')::uuid; p crm.projects%ROWTYPE;
 v crm.payment_v2_state%ROWTYPE; item jsonb; cat crm.service_catalog%ROWTYPE; prev crm.project_services%ROWTYPE;
 amt numeric; bk text; state_name text; why text:=trim(coalesce(p_data->>'reason','')); scope_name text; kind_name text;
 aid uuid; period crm.billing_periods%ROWTYPE; total numeric; received numeric; pending numeric; new_due numeric; ver bigint;
BEGIN
 PERFORM crm.require_admin(u);
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) OR NOT crm.b1_access(u,pid,'payment') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM crm.projects WHERE id=pid FOR UPDATE;
 IF p.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
 SELECT * INTO v FROM crm.payment_v2_state WHERE project_id=pid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'PROJECT_NOT_ENROLLED' USING ERRCODE='22023'; END IF;
 IF p_action='revise' THEN
  IF jsonb_typeof(p_data->'services') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(p_data->'services') NOT BETWEEN 1 AND 30 OR (SELECT count(DISTINCT x->>'service_id') FROM jsonb_array_elements(p_data->'services') x)<>jsonb_array_length(p_data->'services') THEN RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE='22023'; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(p_data->'services') LOOP
   SELECT * INTO cat FROM crm.service_catalog WHERE id=(item->>'service_id')::uuid AND active;
   IF NOT FOUND OR cat.category NOT IN ('PRIMARY','MAJOR') THEN RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE='22023'; END IF;
   amt:=(item->>'amount')::numeric; bk:=item->>'billing_type'; state_name:=item->>'state';
   IF amt IS NULL OR amt<=0 OR amt>999999999999.99 OR amt<>round(amt,2) OR bk IS NULL OR NOT (cat.category='PRIMARY' AND bk IN ('MONTHLY','ONE_TIME') OR cat.category='MAJOR' AND bk='ONE_TIME') OR state_name IS NULL OR state_name NOT IN ('ACTIVE','DISCONTINUED','PAUSED') THEN RAISE EXCEPTION 'INVALID_SERVICE' USING ERRCODE='22023'; END IF;
   SELECT * INTO prev FROM crm.project_services WHERE project_id=pid AND service_id=cat.id;
   IF p.state='OPERATIONAL' AND prev.id IS NOT NULL AND prev.billing_type<>bk THEN RAISE EXCEPTION 'BILLING_TYPE_CHANGE_REQUIRES_REVIEW' USING ERRCODE='22023'; END IF;
   -- The CRM cannot stop real ads. Require the existing hold flow first.
   IF state_name<>'ACTIVE' AND prev.state='ACTIVE' AND cat.service_key IN ('meta_ads','google_ads') AND (EXISTS(SELECT 1 FROM crm.campaigns WHERE project_id=pid AND status='LIVE' AND upper(platform)=CASE cat.service_key WHEN 'meta_ads' THEN 'META' ELSE 'GOOGLE' END) OR EXISTS(SELECT 1 FROM crm.primary_progress WHERE project_id=pid AND CASE cat.service_key WHEN 'meta_ads' THEN meta_status='META ADS IS LIVE' ELSE google_status='GOOGLE ADS IS LIVE' END)) THEN RAISE EXCEPTION 'PAUSE_CAMPAIGN_FIRST' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.project_services(project_id,service_id,billing_type,agreed_amount,state) VALUES(pid,cat.id,bk,amt,state_name)
   ON CONFLICT(project_id,service_id) DO UPDATE SET billing_type=excluded.billing_type,agreed_amount=excluded.agreed_amount,state=excluded.state;
   INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'R3D_SERVICE_REVISION',pid,jsonb_build_object('before',CASE WHEN prev.id IS NULL THEN NULL ELSE to_jsonb(prev) END,'after',item,'reason',why,'effective',CASE WHEN p.state='DRAFT' THEN 'ON_ACTIVATION' WHEN bk='MONTHLY' THEN 'NEXT_UNPOSTED_MONTH' ELSE 'AGREEMENT_ADJUSTMENT_REQUIRED' END));
  END LOOP;
  IF p.state='OPERATIONAL' THEN
   -- Initial agreements for genuinely new billing groups; existing one-time balances
   -- stay unchanged and may only be changed by the explicit adjustment operation.
   FOR scope_name,kind_name,total IN SELECT c.category,CASE s.billing_type WHEN 'MONTHLY' THEN 'RECURRING' ELSE 'ONE_TIME' END,sum(s.agreed_amount) FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' GROUP BY 1,2 LOOP
    INSERT INTO crm.billing_agreements(project_id,scope,billing_kind) VALUES(pid,scope_name,kind_name) ON CONFLICT DO NOTHING RETURNING id INTO aid;
    IF FOUND THEN
     INSERT INTO crm.billing_periods(agreement_id,sequence_no,expected_amount) VALUES(aid,CASE kind_name WHEN 'RECURRING' THEN 1 ELSE 0 END,total);
    END IF;
   END LOOP;
   UPDATE crm.project_assignments a SET ended_at=clock_timestamp(),end_reason='SERVICE_DISCONTINUED' WHERE project_id=pid AND ended_at IS NULL AND role IN ('PRIMARY_DEV','MAJOR_DEV') AND NOT EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=pid AND s.state='ACTIVE' AND c.category=CASE a.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' ELSE 'MAJOR' END);
  END IF;
 ELSIF p_action='adjust_once' THEN
  IF p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'CONFIRM_ADJUSTMENT' USING ERRCODE='22023'; END IF;
  SELECT b.* INTO period FROM crm.billing_periods b JOIN crm.billing_agreements a ON a.id=b.agreement_id WHERE a.project_id=pid AND a.scope=p_data->>'scope' AND a.billing_kind='ONE_TIME' AND b.sequence_no=0 FOR UPDATE OF b;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_PERIOD' USING ERRCODE='22023'; END IF;
  SELECT coalesce(sum(amount) FILTER(WHERE verification_state='VERIFIED'),0),coalesce(sum(amount) FILTER(WHERE verification_state='PENDING'),0) INTO received,pending FROM crm.payment_transactions WHERE period_id=period.id;
  new_due:=(p_data->>'outstanding')::numeric;
  IF new_due IS NULL OR new_due<0 OR new_due<pending OR new_due>999999999999.99-received OR new_due<>round(new_due,2) THEN RAISE EXCEPTION 'INVALID_ADJUSTMENT' USING ERRCODE='22023'; END IF;
  UPDATE crm.billing_periods SET expected_amount=received+new_due WHERE id=period.id;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'R3D_ONE_TIME_ADJUSTMENT',pid,jsonb_build_object('period_id',period.id,'before',period.expected_amount,'after',received+new_due,'verified_preserved',received,'new_outstanding',new_due,'reason',why));
 ELSE RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023'; END IF;
 UPDATE crm.projects SET version=version+1 WHERE id=pid;
 RETURN public.da_crm_lifecycle_v2(p_hash,'detail',jsonb_build_object('id',pid,'view','payment'));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_r3d_services(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r3d_services(text,text,jsonb) TO service_role;
-- Customer-level deletion marker distinguishes these deletions from older project archives.
CREATE TABLE crm.r3d_deleted_customers(
 customer_id uuid PRIMARY KEY REFERENCES crm.customers(id),
 project_ids uuid[] NOT NULL,
 deleted_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 deleted_by uuid NOT NULL REFERENCES crm.profiles(id),
 reason text NOT NULL
);
ALTER TABLE crm.r3d_deleted_customers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.r3d_deleted_customers FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION crm.r3d_no_deleted_login() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF NEW.state='ACTIVE' AND EXISTS(SELECT 1 FROM crm.customers c JOIN crm.r3d_deleted_customers d ON d.customer_id=c.id WHERE c.portal_user_id=NEW.id) THEN RAISE EXCEPTION 'CUSTOMER_DELETED' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER r3d_no_deleted_login BEFORE UPDATE OF state ON crm.profiles FOR EACH ROW EXECUTE FUNCTION crm.r3d_no_deleted_login();
REVOKE ALL ON FUNCTION crm.r3d_no_deleted_login() FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.da_crm_r3d_customer(p_hash text,p_action text,p_data jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE u uuid:=crm.actor(p_hash); kid uuid; pid uuid; k crm.customers%ROWTYPE; pref crm.customer_lead_preferences%ROWTYPE; adm boolean; role_name text;
 why text:=trim(coalesce(p_data->>'reason','')); ids uuid[]; mark crm.r3d_deleted_customers%ROWTYPE; md text; url text; before_data jsonb; report_mode text; report_url text;
BEGIN
 adm:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN'));
 IF p_action='deleted_list' THEN
  PERFORM crm.require_admin(u);
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id',c.id,'name',c.display_name,'business',c.business_name,'version',c.version,'deleted_at',d.deleted_at,'reason',d.reason) ORDER BY d.deleted_at DESC) FROM crm.r3d_deleted_customers d JOIN crm.customers c ON c.id=d.customer_id),'[]'::jsonb);
 END IF;
 IF p_action IN ('delete','restore') THEN
  PERFORM crm.require_admin(u);
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  kid:=(p_data->>'customer_id')::uuid;
  PERFORM 1 FROM crm.projects WHERE customer_id=kid ORDER BY id FOR UPDATE;
  SELECT * INTO k FROM crm.customers WHERE id=kid FOR UPDATE;
  IF NOT FOUND OR k.version IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  IF length(why) NOT BETWEEN 1 AND 1000 OR p_data->'confirmed' IS DISTINCT FROM 'true'::jsonb THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
  IF p_action='delete' THEN
   IF EXISTS(SELECT 1 FROM crm.projects j JOIN crm.campaigns c ON c.project_id=j.id WHERE j.customer_id=kid AND c.status='LIVE') OR EXISTS(SELECT 1 FROM crm.projects j JOIN crm.primary_progress p ON p.project_id=j.id WHERE j.customer_id=kid AND (p.meta_status='META ADS IS LIVE' OR p.google_status='GOOGLE ADS IS LIVE')) THEN RAISE EXCEPTION 'PAUSE_CAMPAIGN_FIRST' USING ERRCODE='22023'; END IF;
   SELECT array_agg(id) INTO ids FROM crm.projects WHERE customer_id=kid AND deleted_at IS NULL AND state<>'ARCHIVED';
   IF ids IS NULL THEN RAISE EXCEPTION 'CUSTOMER_NOT_ACTIVE' USING ERRCODE='22023'; END IF;
   INSERT INTO crm.r3d_deleted_customers(customer_id,project_ids,deleted_by,reason) VALUES(kid,ids,u,why);
   UPDATE crm.projects SET deleted_at=clock_timestamp(),version=version+1 WHERE id=ANY(ids);
   UPDATE crm.project_assignments SET ended_at=clock_timestamp(),end_reason='CUSTOMER_DELETED' WHERE project_id=ANY(ids) AND ended_at IS NULL;
   INSERT INTO crm.payment_reminder_preferences(project_id,scope,kind,paused,before_days,on_due,after_days,channel,revision,updated_by)
   SELECT DISTINCT a.project_id,a.scope,a.billing_kind,true,NULL::integer,false,NULL::integer,'EMAIL',1,u FROM crm.billing_agreements a WHERE a.project_id=ANY(ids)
   ON CONFLICT(project_id,scope,kind) DO UPDATE SET paused=true,revision=crm.payment_reminder_preferences.revision+1,updated_by=u,updated_at=clock_timestamp();
   IF k.portal_user_id IS NOT NULL THEN
    IF EXISTS(SELECT 1 FROM crm.roles WHERE user_id=k.portal_user_id AND role<>'CUSTOMER') THEN RAISE EXCEPTION 'INVALID_PORTAL_ACCOUNT' USING ERRCODE='22023'; END IF;
    UPDATE crm.profiles SET state='INACTIVE',version=version+1 WHERE id=k.portal_user_id AND state<>'RESETTING';
    IF NOT FOUND THEN RAISE EXCEPTION 'ACCOUNT_RESET_IN_PROGRESS' USING ERRCODE='22023'; END IF;
    DELETE FROM crm.sessions WHERE user_id=k.portal_user_id;
   END IF;
  ELSE
   SELECT * INTO mark FROM crm.r3d_deleted_customers WHERE customer_id=kid FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'CUSTOMER_NOT_DELETED' USING ERRCODE='22023'; END IF;
   UPDATE crm.projects SET deleted_at=NULL,version=version+1 WHERE id=ANY(mark.project_ids) AND customer_id=kid;
   DELETE FROM crm.r3d_deleted_customers WHERE customer_id=kid;
   -- Login, team, external ads and reminders require separate explicit reactivation.
  END IF;
  UPDATE crm.customers SET version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'R3D_CUSTOMER_'||upper(p_action),kid,jsonb_build_object('reason',why,'project_ids',coalesce(ids,mark.project_ids)));
  RETURN jsonb_build_object('ok',true);
 END IF;
 -- Narrow source-only endpoint: no billing details, credentials or unrelated projects.
 pid:=(p_data->>'project_id')::uuid;
 SELECT customer_id INTO kid FROM crm.projects WHERE id=pid AND deleted_at IS NULL AND state<>'ARCHIVED';
 IF kid IS NULL OR NOT (adm OR crm.b1_access(u,pid,'rm') OR crm.b1_access(u,pid,'primary') OR crm.b1_access(u,pid,'major')) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO pref FROM crm.customer_lead_preferences WHERE customer_id=kid;
 IF p_action='source_set' THEN
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  PERFORM 1 FROM crm.projects WHERE customer_id=kid ORDER BY id FOR UPDATE;
  PERFORM 1 FROM crm.customers WHERE id=kid FOR UPDATE;
  IF NOT (adm AND crm.b1_access(u,pid,'payment') OR NOT adm AND (crm.b1_access(u,pid,'rm') OR crm.b1_access(u,pid,'primary') OR crm.b1_access(u,pid,'major'))) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT * INTO pref FROM crm.customer_lead_preferences WHERE customer_id=kid FOR UPDATE;
  IF coalesce(pref.version,0) IS DISTINCT FROM (p_data->>'version')::bigint THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  md:=p_data->>'mode'; url:=nullif(trim(p_data->>'external_url'),'');
  IF length(why) NOT BETWEEN 1 AND 1000 OR md IS NULL OR md NOT IN ('ADBIRD_CRM','GOOGLE_SHEET','EXTERNAL_CRM') OR (url IS NOT NULL AND (length(url)>2000 OR url !~ '^https://[^[:space:]]+$')) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  report_mode:=coalesce(p_data->>'report_mode',pref.report_mode,'NOT_SET');
  report_url:=coalesce(nullif(trim(p_data->>'report_url'),''),pref.report_url);
  IF report_mode NOT IN ('NOT_SET','ADBIRD_CRM','EXTERNAL_SHEET') OR (report_url IS NOT NULL AND (length(report_url)>2000 OR report_url !~ '^https://[^[:space:]]+$')) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  before_data:=to_jsonb(pref);
  INSERT INTO crm.customer_lead_preferences(customer_id,mode,external_url,version,updated_by,report_mode,report_url) VALUES(kid,md,CASE WHEN md='ADBIRD_CRM' THEN NULL ELSE url END,1,u,report_mode,report_url)
  ON CONFLICT(customer_id) DO UPDATE SET mode=excluded.mode,external_url=excluded.external_url,report_mode=excluded.report_mode,report_url=excluded.report_url,version=crm.customer_lead_preferences.version+1,updated_by=u,updated_at=clock_timestamp() RETURNING * INTO pref;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_LEADS_MODE',kid,jsonb_build_object('before',before_data,'after',to_jsonb(pref),'reason',why,'actor_name',(SELECT full_name FROM crm.profiles WHERE id=u),'actor_roles',(SELECT jsonb_agg(role) FROM crm.roles WHERE user_id=u)));
 ELSIF p_action<>'source_read' THEN RAISE EXCEPTION 'INVALID_ACTION' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_object('mode',coalesce(pref.mode,'NOT_SET'),'version',coalesce(pref.version,0),'external_url',pref.external_url,'report_mode',coalesce(pref.report_mode,'NOT_SET'),'report_url',pref.report_url,'updated_at',pref.updated_at,'updated_by',(SELECT full_name FROM crm.profiles WHERE id=pref.updated_by),'history',coalesce((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.created_at DESC) FROM (SELECT a.created_at,coalesce(a.detail->>'actor_name',f.full_name) AS actor,a.detail->'actor_roles' AS roles,a.detail->>'reason' AS reason,a.detail#>>'{after,mode}' AS mode FROM crm.audit_events a LEFT JOIN crm.profiles f ON f.id=a.actor_id WHERE a.target_id=kid AND a.action='CUSTOMER_LEADS_MODE' ORDER BY a.created_at DESC LIMIT 30) q),'[]'::jsonb));
END $fn$;
REVOKE ALL ON FUNCTION public.da_crm_r3d_customer(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r3d_customer(text,text,jsonb) TO service_role;
-- Prevent alternate campaign-management route from bypassing advance-first.
CREATE FUNCTION crm.r3d_campaign_live_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.projects WHERE id=NEW.project_id AND deleted_at IS NOT NULL) THEN RAISE EXCEPTION 'CUSTOMER_DELETED' USING ERRCODE='42501'; END IF;
 IF NEW.status='LIVE' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status) AND EXISTS(SELECT 1 FROM crm.payment_v2_state WHERE project_id=NEW.project_id) THEN
  IF NOT EXISTS(SELECT 1 FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=NEW.project_id AND s.state='ACTIVE' AND s.billing_type='MONTHLY' AND c.service_key=CASE NEW.platform WHEN 'META' THEN 'meta_ads' ELSE 'google_ads' END) OR NOT EXISTS(SELECT 1 FROM crm.payment_v2_state s WHERE project_id=NEW.project_id AND s.original_live IS NOT NULL AND NOT s.held) THEN RAISE EXCEPTION 'RECORD_ASSIGNED_DEVELOPER_LIVE_FIRST' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER r3d_campaign_live_guard BEFORE INSERT OR UPDATE ON crm.campaigns FOR EACH ROW EXECUTE FUNCTION crm.r3d_campaign_live_guard();
REVOKE ALL ON FUNCTION crm.r3d_campaign_live_guard() FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.da_crm_customer_workspace(p_hash text, p_action text, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=crm.actor(p_hash); kid uuid; k crm.customers%ROWTYPE; pref crm.customer_lead_preferences%ROWTYPE;
 adm boolean; rm_ok boolean; target uuid; md text; link text; why text; before_data jsonb; needle text; offst int; account_email text; account_login text; result jsonb;
BEGIN
 IF jsonb_typeof(p_data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
 adm:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role IN ('ADMIN','SUPER_ADMIN'));
 IF p_action='list' THEN
  PERFORM crm.require_admin(u);
  needle:=coalesce(p_data->>'search',''); offst:=coalesce((p_data->>'offset')::int,0);
  IF length(needle)>200 OR offst NOT BETWEEN 0 AND 1000000 THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.display_name,x.id) FROM (
    SELECT c.id,c.display_name,c.business_name,c.email,c.mobile,c.version,c.portal_user_id,p.login_id,p.state AS account_state,
     coalesce(q.mode,'NOT_SET') AS leads_mode
    FROM crm.customers c LEFT JOIN crm.profiles p ON p.id=c.portal_user_id LEFT JOIN crm.customer_lead_preferences q ON q.customer_id=c.id
    WHERE EXISTS(SELECT 1 FROM crm.projects j WHERE j.customer_id=c.id AND j.deleted_at IS NULL AND j.state<>'ARCHIVED')
     AND (needle='' OR strpos(lower(concat_ws(' ',c.display_name,c.business_name,c.mobile,c.email,c.id)),lower(needle))>0)
    ORDER BY c.display_name,c.id LIMIT 50 OFFSET offst
   ) x),'[]'::jsonb);
 END IF;
 IF p_action='my' THEN
  IF NOT EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='CUSTOMER') OR EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role<>'CUSTOMER') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  SELECT id INTO kid FROM crm.customers WHERE portal_user_id=u;
 ELSE
  IF p_action='read_project' THEN
   SELECT j.customer_id INTO kid FROM crm.projects j WHERE j.id=(p_data->>'project_id')::uuid AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (adm OR crm.b1_access(u,j.id,'rm'));
  ELSE
   kid:=(p_data->>'customer_id')::uuid;
  END IF;
 END IF;
 IF kid IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 -- Keep project -> customer lock ordering consistent with existing portal_link.
 IF p_action IN ('set_mode','link','provision') THEN
  PERFORM 1 FROM crm.projects WHERE customer_id=kid ORDER BY id FOR UPDATE;
  SELECT * INTO k FROM crm.customers WHERE id=kid FOR UPDATE;
 ELSE
  SELECT * INTO k FROM crm.customers WHERE id=kid;
 END IF;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM crm.projects WHERE customer_id=kid AND deleted_at IS NULL AND state<>'ARCHIVED') THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 rm_ok:=EXISTS(SELECT 1 FROM crm.roles WHERE user_id=u AND role='RM') AND EXISTS(SELECT 1 FROM crm.projects j JOIN crm.project_assignments a ON a.project_id=j.id WHERE j.customer_id=kid AND j.deleted_at IS NULL AND j.state='OPERATIONAL' AND a.role='RM' AND a.assignee_id=u AND a.ended_at IS NULL);
 IF p_action<>'my' AND NOT (adm OR rm_ok) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 SELECT * INTO pref FROM crm.customer_lead_preferences WHERE customer_id=kid;
 IF p_action IN ('my','read','read_project') THEN
  RETURN jsonb_build_object('customer_id',kid,'name',k.display_name,'business',k.business_name,'mode',coalesce(pref.mode,'NOT_SET'),'external_url',pref.external_url,'mode_version',coalesce(pref.version,0),'customer_version',k.version,'account_linked',k.portal_user_id IS NOT NULL,
   'email',CASE WHEN adm THEN k.email END,'mobile',CASE WHEN adm THEN k.mobile END,
   'projects',coalesce((SELECT jsonb_agg(jsonb_build_object('id',j.id,'project_code',j.project_code,'short_code',j.short_code,'state',j.state,
     'services',coalesce((SELECT jsonb_agg(jsonb_build_object('label',c.label,'category',c.category,'billing',s.billing_type,'amount',s.agreed_amount,'progress',CASE c.service_key WHEN 'meta_ads' THEN pp.meta_status WHEN 'google_ads' THEN pp.google_status WHEN 'website' THEN mp.website_status WHEN 'crm' THEN mp.crm_status WHEN 'seo' THEN mp.seo_status WHEN 'app' THEN mp.app_status WHEN 'whatsapp_api' THEN mp.whatsapp_status END) ORDER BY c.label)
       FROM crm.project_services s JOIN crm.service_catalog c ON c.id=s.service_id WHERE s.project_id=j.id AND s.state='ACTIVE'),'[]'::jsonb),
     'team',coalesce((SELECT jsonb_agg(jsonb_build_object('role',a.role,'name',f.full_name) ORDER BY a.role) FROM crm.project_assignments a JOIN crm.profiles f ON f.id=a.assignee_id WHERE a.project_id=j.id AND a.ended_at IS NULL AND (a.role='RM' OR EXISTS(SELECT 1 FROM crm.project_services ss JOIN crm.service_catalog cc ON cc.id=ss.service_id WHERE ss.project_id=j.id AND ss.state='ACTIVE' AND cc.category=CASE a.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' ELSE 'MAJOR' END))),'[]'::jsonb),
     'payments',coalesce((SELECT jsonb_agg(jsonb_build_object('scope',ba.scope,'month',bp.sequence_no,'fee',bp.expected_amount,'received',coalesce((SELECT sum(t.amount) FROM crm.payment_transactions t WHERE t.period_id=bp.id AND t.verification_state='VERIFIED'),0)) ORDER BY ba.scope,bp.sequence_no) FROM crm.billing_agreements ba JOIN crm.billing_periods bp ON bp.agreement_id=ba.id WHERE ba.project_id=j.id),'[]'::jsonb),
     'next_payment',CASE WHEN v.held THEN NULL ELSE v.next_due END,'on_hold',coalesce(v.held,false),
     'first_promise',CASE WHEN (crm.r3c_first_balance(j.id)->>'remaining')::numeric>0 THEN v.first_promise_date END,
     'renewal_promise',CASE WHEN v.held THEN NULL ELSE v.promise_date END
    ) ORDER BY j.created_at) FROM crm.projects j LEFT JOIN crm.primary_progress pp ON pp.project_id=j.id LEFT JOIN crm.major_progress mp ON mp.project_id=j.id LEFT JOIN crm.payment_v2_state v ON v.project_id=j.id
     WHERE j.customer_id=kid AND j.deleted_at IS NULL AND j.state<>'ARCHIVED' AND (adm OR p_action='my' OR crm.b1_access(u,j.id,'rm'))),'[]'::jsonb));
 END IF;
 IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode) THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action IN ('prepare','provision') THEN
  PERFORM crm.require_admin(u);
  PERFORM crm.check_new_role(u,ARRAY['CUSTOMER']::crm.role[]);
  IF (p_data->>'version')::bigint IS DISTINCT FROM k.version THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  IF k.portal_user_id IS NOT NULL THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_LINKED_OR_INVALID' USING ERRCODE='22023'; END IF;
  account_login:=lower(trim(coalesce(p_data->>'login_id','')));
  account_email:=lower(trim(coalesce(p_data->>'email','')));
  IF account_login !~ '^[a-z0-9][a-z0-9._-]{2,63}$' OR length(account_email)>254 OR account_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' OR (nullif(trim(k.email),'') IS NOT NULL AND lower(trim(k.email))<>account_email) THEN RAISE EXCEPTION 'INVALID_ACCOUNT_DETAILS' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT 1 FROM crm.profiles f WHERE f.login_id=account_login OR lower(f.email)=account_email) THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_EXISTS_USE_LINK' USING ERRCODE='22023'; END IF;
  IF p_action='prepare' THEN RETURN jsonb_build_object('ready',true,'email',account_email); END IF;
  target:=(p_data->>'portal_user_id')::uuid;
  IF target IS NULL OR NOT EXISTS(SELECT 1 FROM auth.users a WHERE a.id=target AND lower(a.email)=account_email) THEN RAISE EXCEPTION 'INVALID_PORTAL_ACCOUNT' USING ERRCODE='22023'; END IF;
  result:=public.da_crm_create_user(p_hash,target,account_login,k.display_name,account_email,coalesce(k.mobile,''),ARRAY['CUSTOMER']::crm.role[]);
  UPDATE crm.customers SET portal_user_id=target,version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_ACCOUNT_LINK',kid,jsonb_build_object('before',NULL,'after',target,'reason','Created from customer record'));
  RETURN result;
 END IF;
 why:=trim(coalesce(p_data->>'reason',''));
 IF length(why) NOT BETWEEN 1 AND 1000 THEN RAISE EXCEPTION 'REASON_REQUIRED' USING ERRCODE='22023'; END IF;
 IF p_action='set_mode' THEN
  IF (p_data->>'version')::bigint IS DISTINCT FROM coalesce(pref.version,0) THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  md:=p_data->>'mode'; link:=nullif(trim(p_data->>'external_url'),'');
  IF md IS NULL OR md NOT IN ('ADBIRD_CRM','GOOGLE_SHEET','EXTERNAL_CRM') OR (link IS NOT NULL AND (length(link)>2000 OR link !~ '^https://')) OR (md='ADBIRD_CRM' AND link IS NOT NULL) THEN RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023'; END IF;
  before_data:=CASE WHEN pref.version IS NULL THEN NULL ELSE to_jsonb(pref) END;
  INSERT INTO crm.customer_lead_preferences(customer_id,mode,external_url,version,updated_by) VALUES(kid,md,link,1,u)
   ON CONFLICT(customer_id) DO UPDATE SET mode=excluded.mode,external_url=excluded.external_url,version=crm.customer_lead_preferences.version+1,updated_by=u,updated_at=clock_timestamp() RETURNING * INTO pref;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_LEADS_MODE',kid,jsonb_build_object('before',before_data,'after',to_jsonb(pref),'reason',why,'actor_name',(SELECT full_name FROM crm.profiles WHERE id=u),'actor_roles',(SELECT jsonb_agg(role) FROM crm.roles WHERE user_id=u)));
 ELSIF p_action='link' THEN
  PERFORM crm.require_admin(u);
  IF (p_data->>'version')::bigint IS DISTINCT FROM k.version THEN RAISE EXCEPTION 'STALE_VERSION' USING ERRCODE='40001'; END IF;
  target:=(p_data->>'portal_user_id')::uuid;
  IF target IS NULL OR k.portal_user_id IS NOT NULL THEN RAISE EXCEPTION 'ACCOUNT_ALREADY_LINKED_OR_INVALID' USING ERRCODE='22023'; END IF;
  PERFORM 1 FROM crm.profiles p WHERE p.id=target AND p.state='ACTIVE' AND EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=p.id AND r.role='CUSTOMER') AND NOT EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=p.id AND r.role<>'CUSTOMER') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'INVALID_PORTAL_ACCOUNT' USING ERRCODE='22023'; END IF;
  UPDATE crm.customers SET portal_user_id=target,version=version+1 WHERE id=kid;
  INSERT INTO crm.audit_events(actor_id,action,target_id,detail) VALUES(u,'CUSTOMER_ACCOUNT_LINK',kid,jsonb_build_object('before',NULL,'after',target,'reason',why));
 ELSE RAISE EXCEPTION 'INVALID_INPUT' USING ERRCODE='22023';
 END IF;
 RETURN public.da_crm_customer_workspace(p_hash,'read',jsonb_build_object('customer_id',kid));
END $function$;

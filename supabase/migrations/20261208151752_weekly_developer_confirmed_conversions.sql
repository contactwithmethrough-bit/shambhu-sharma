-- Phase 1C.5.2: require and retain the developer-confirmed weekly total.
-- The total is separate from imported Meta CSV metrics and is not derived from CRM leads.
DO $migration$
DECLARE
  function_definition text;
  old_conversion_block text;
  new_conversion_block text;
BEGIN
  function_definition := pg_get_functiondef(
    'public.da_crm_weekly_reports(text,uuid,text,jsonb)'::regprocedure
  );

  old_conversion_block :=
    'SELECT count(*) INTO cnt FROM crm.leads l WHERE l.campaign_id=cid AND l.lead_date BETWEEN start_date AND mon+6 AND EXISTS(SELECT 1 FROM jsonb_each(l.followups) x WHERE x.key IN (''first_call'',''reminder_1'',''reminder_2'',''reminder_3'') AND x.value->>''status''=''CONVERTED'');'
    || E'\n vals:=vals||jsonb_build_object(''conversions'',cnt,''conversion_basis'',''CRM lead-date cohort, currently converted at submission'');';

  new_conversion_block := $replacement$
 IF nullif(p_data->>'customer_update_source','') IS NOT NULL THEN
  IF p_data->>'customer_update_source' NOT IN ('ADBRID_CRM','CUSTOMER_PERSONAL_CRM','GOOGLE_SHEET') THEN
   RAISE EXCEPTION 'INVALID_CUSTOMER_UPDATE_SOURCE' USING ERRCODE='22023';
  END IF;
  src:=src||jsonb_build_object('customer_update_source',p_data->>'customer_update_source');
 END IF;
 IF p_data ? 'confirmed_conversions' THEN
  IF jsonb_typeof(p_data->'confirmed_conversions') IS DISTINCT FROM 'number'
     OR (p_data->>'confirmed_conversions') !~ '^(0|[1-9][0-9]{0,12})$'
     OR (p_data->>'confirmed_conversions')::numeric > 1000000000000 THEN
   RAISE EXCEPTION 'INVALID_CONVERSIONS' USING ERRCODE='22023';
  END IF;
  cnt:=(p_data->>'confirmed_conversions')::bigint;
  vals:=vals||jsonb_build_object('conversions',cnt,'conversion_basis','Developer confirmed weekly total');
 ELSE
  -- Keep the current deployed UI working during rollout; the API requires the field after deployment.
  SELECT count(*) INTO cnt FROM crm.leads l WHERE l.campaign_id=cid AND l.lead_date BETWEEN start_date AND mon+6 AND EXISTS(SELECT 1 FROM jsonb_each(l.followups) x WHERE x.key IN ('first_call','reminder_1','reminder_2','reminder_3') AND x.value->>'status'='CONVERTED');
  vals:=vals||jsonb_build_object('conversions',cnt,'conversion_basis','CRM lead-date cohort, currently converted at submission');
 END IF;
$replacement$;

  IF position(old_conversion_block IN function_definition)=0 THEN
    RAISE EXCEPTION 'WEEKLY_REPORT_CONVERSION_BASELINE_MISMATCH';
  END IF;

  EXECUTE replace(function_definition,old_conversion_block,new_conversion_block);
END
$migration$;

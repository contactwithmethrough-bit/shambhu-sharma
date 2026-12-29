BEGIN;
-- Restore independent developer/RM note channels; retain all other role guards.
CREATE OR REPLACE FUNCTION public.da_crm_r5_operations(p_hash text,p_action text,p_data jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); mode text:=crm.r7_mode(u);
BEGIN
 IF mode IS NULL THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF crm.super_edit_active(p_hash,u) THEN
  RETURN public.da_crm_r5_operations_role_split_impl(p_hash,p_action,p_data);
 END IF;
 IF p_action IN ('primary_work_save','creative_save','creative_edit','creative_delete','campaign_cycle_select') AND mode<>'DEV' THEN RAISE EXCEPTION 'DEVELOPER EXECUTION ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='creative_approve' AND mode<>'ADMIN' THEN RAISE EXCEPTION 'MANAGEMENT APPROVAL ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='note_add' AND NOT ((mode='RM' AND coalesce(p_data->>'note_channel','')='RM') OR (mode='DEV' AND coalesce(p_data->>'note_channel','')='DEVELOPER' AND nullif(p_data->>'r4_service_id','') IS NOT NULL)) THEN RAISE EXCEPTION 'OWN NOTES ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='note_add' AND NOT crm.r7_can(u,(p_data->>'customer_id')::uuid,nullif(p_data->>'r4_service_id','')::uuid) THEN RAISE EXCEPTION 'OWN NOTES ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='note_edit' AND NOT EXISTS(SELECT 1 FROM crm.r4_service_notes n WHERE n.id=(p_data->>'note_id')::uuid AND n.author_id=u AND ((mode='RM' AND n.note_channel='RM') OR (mode='DEV' AND n.note_channel='DEVELOPER' AND n.r4_service_id IS NOT NULL)) AND crm.r7_can(u,n.customer_id,n.r4_service_id)) THEN RAISE EXCEPTION 'OWN NOTES ONLY' USING ERRCODE='42501'; END IF;
 IF p_action='major_work_save' THEN
  IF mode='ADMIN' THEN
   IF coalesce(p_data->>'design_approval','') NOT IN ('PENDING','APPROVED','CHANGES_REQUIRED') OR EXISTS(SELECT 1 FROM jsonb_object_keys(p_data) k WHERE k NOT IN ('r4_service_id','design_approval','idempotency_key')) THEN RAISE EXCEPTION 'MANAGEMENT APPROVAL ONLY' USING ERRCODE='42501'; END IF;
  ELSIF mode<>'DEV' OR p_data ? 'design_approval' THEN RAISE EXCEPTION 'DEVELOPER STAGE ONLY' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN public.da_crm_r5_operations_role_split_impl(p_hash,p_action,p_data);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_r5_operations(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r5_operations(text,text,jsonb) TO service_role;


COMMIT;

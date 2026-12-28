BEGIN;
CREATE TABLE IF NOT EXISTS crm.user_workspace_profiles (
 user_id uuid PRIMARY KEY REFERENCES crm.profiles(id) ON DELETE CASCADE,
 display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80 AND display_name=btrim(display_name) AND display_name !~ '[[:cntrl:]]'),
 photo_data text CHECK (photo_data IS NULL OR (char_length(photo_data)<=160040 AND photo_data ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$')),
 updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm.user_workspace_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.user_workspace_profiles FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.da_crm_workspace_profile(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE u uuid:=crm.actor(p_hash); row_data crm.user_workspace_profiles%ROWTYPE; n text; photo text;
BEGIN
 IF u IS NULL OR NOT EXISTS(SELECT 1 FROM crm.profiles WHERE id=u AND state='ACTIVE')
 OR NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now())
 OR jsonb_typeof(p_data) IS DISTINCT FROM 'object'
 OR p_action IS NULL OR p_action NOT IN ('read','save')
 THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
 IF p_action='read' THEN
  IF p_data<>'{}'::jsonb THEN RAISE EXCEPTION 'INVALID PROFILE DATA' USING ERRCODE='22023'; END IF;
 ELSE
  IF NOT EXISTS(SELECT 1 FROM crm.sessions WHERE token_hash=p_hash AND user_id=u AND expires_at>now() AND NOT audit_mode)
  THEN RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE='42501'; END IF;
  IF NOT (p_data ? 'name' AND p_data ? 'photo') OR p_data - 'name' - 'photo'<>'{}'::jsonb
   OR jsonb_typeof(p_data->'name') IS DISTINCT FROM 'string' OR jsonb_typeof(p_data->'photo') NOT IN ('null','string')
  THEN RAISE EXCEPTION 'INVALID PROFILE DATA' USING ERRCODE='22023'; END IF;
  n:=btrim(p_data->>'name'); photo:=p_data->>'photo';
  IF char_length(n) NOT BETWEEN 1 AND 80 OR n ~ '[[:cntrl:]]'
   OR (photo IS NOT NULL AND (char_length(photo)>160040 OR photo !~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+={0,2}$'))
  THEN RAISE EXCEPTION 'INVALID PROFILE DATA' USING ERRCODE='22023'; END IF;
  INSERT INTO crm.user_workspace_profiles(user_id,display_name,photo_data) VALUES(u,n,photo)
  ON CONFLICT(user_id) DO UPDATE SET display_name=excluded.display_name,photo_data=excluded.photo_data,updated_at=now();
 END IF;
 SELECT * INTO row_data FROM crm.user_workspace_profiles WHERE user_id=u;
 RETURN jsonb_build_object('name',row_data.display_name,'photo',row_data.photo_data);
END $$;
REVOKE ALL ON FUNCTION public.da_crm_workspace_profile(text,text,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_workspace_profile(text,text,jsonb) TO service_role;
COMMIT;

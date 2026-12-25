-- Digital AdBird CRM: Real WebAuthn Passkey Auth (Face ID + Fingerprint)
-- Zero external dependencies. Uses crm.profiles(id), crm.actor(p_hash), crm.sessions.
-- Apply in Supabase SQL Editor (staging first, then production).

CREATE TABLE IF NOT EXISTS crm.passkeys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES crm.profiles(id) ON DELETE CASCADE,
  login_id text NOT NULL,
  credential_id text NOT NULL UNIQUE,
  public_key_spki text NOT NULL,
  alg integer NOT NULL CHECK (alg IN (-7, -257)),
  sign_count bigint NOT NULL DEFAULT 0 CHECK (sign_count >= 0),
  kind text NOT NULL DEFAULT 'passkey' CHECK (kind IN ('face', 'fingerprint', 'passkey')),
  label text NOT NULL DEFAULT '' CHECK (length(label) <= 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_crm_passkeys_user_id ON crm.passkeys(user_id);
CREATE INDEX IF NOT EXISTS idx_crm_passkeys_login_id ON crm.passkeys(login_id);

CREATE TABLE IF NOT EXISTS crm.passkey_challenges (
  challenge text PRIMARY KEY,
  user_id uuid REFERENCES crm.profiles(id) ON DELETE CASCADE,
  login_id text,
  purpose text NOT NULL CHECK (purpose IN ('register', 'login')),
  rp_id text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE crm.passkeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.passkey_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.passkeys FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON crm.passkey_challenges FROM PUBLIC, anon, authenticated, service_role;

-- 1. Create single-use 2-minute challenge
CREATE OR REPLACE FUNCTION public.da_crm_passkey_challenge(
  p_challenge text,
  p_purpose text,
  p_rp_id text,
  p_user_id uuid DEFAULT NULL,
  p_login_id text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF p_purpose NOT IN ('register', 'login') OR length(COALESCE(p_challenge, '')) < 20 OR length(COALESCE(p_rp_id, '')) < 3 THEN
    RAISE EXCEPTION 'INVALID_CHALLENGE' USING ERRCODE = '22023';
  END IF;
  DELETE FROM crm.passkey_challenges WHERE expires_at <= now();
  INSERT INTO crm.passkey_challenges(challenge, user_id, login_id, purpose, rp_id, expires_at)
  VALUES (p_challenge, p_user_id, p_login_id, p_purpose, p_rp_id, now() + interval '2 minutes');
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 2. Atomically consume single-use challenge (anti-replay)
CREATE OR REPLACE FUNCTION public.da_crm_passkey_consume_challenge(
  p_challenge text,
  p_purpose text,
  p_rp_id text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  row_data crm.passkey_challenges%ROWTYPE;
BEGIN
  DELETE FROM crm.passkey_challenges
  WHERE challenge = p_challenge
    AND purpose = p_purpose
    AND rp_id = p_rp_id
    AND expires_at > now()
  RETURNING * INTO row_data;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('found', false);
  END IF;
  RETURN jsonb_build_object(
    'found', true,
    'user_id', row_data.user_id,
    'login_id', row_data.login_id,
    'rp_id', row_data.rp_id
  );
END;
$$;

-- 3. Register a passkey for the authenticated user (blocks Audit Mode)
CREATE OR REPLACE FUNCTION public.da_crm_passkey_register(
  p_hash text,
  p_credential_id text,
  p_public_key_spki text,
  p_alg integer,
  p_kind text,
  p_label text
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  u uuid;
  audit boolean;
  me_json jsonb;
  l_id text;
  k text;
  new_id uuid;
BEGIN
  u := crm.actor(p_hash);
  SELECT s.audit_mode INTO audit
  FROM crm.sessions s
  WHERE s.token_hash = p_hash AND s.user_id = u AND s.expires_at > now()
  FOR SHARE;
  IF NOT FOUND OR audit THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  me_json := public.da_crm_me(p_hash);
  l_id := lower(trim(COALESCE(me_json->>'loginId', me_json->>'login_id', '')));
  IF l_id = '' THEN
    RAISE EXCEPTION 'LOGIN_ID_MISSING' USING ERRCODE = '22023';
  END IF;

  k := CASE WHEN p_kind IN ('face', 'fingerprint') THEN p_kind ELSE 'passkey' END;
  IF p_alg NOT IN (-7, -257) OR length(COALESCE(p_credential_id, '')) < 16 OR length(COALESCE(p_public_key_spki, '')) < 40 THEN
    RAISE EXCEPTION 'INVALID_PASSKEY' USING ERRCODE = '22023';
  END IF;

  INSERT INTO crm.passkeys(user_id, login_id, credential_id, public_key_spki, alg, kind, label)
  VALUES (u, l_id, p_credential_id, p_public_key_spki, p_alg, k, left(trim(COALESCE(p_label, '')), 80))
  RETURNING id INTO new_id;

  RETURN jsonb_build_object('ok', true, 'id', new_id, 'kind', k);
END;
$$;

-- 4. List current user's saved passkeys
CREATE OR REPLACE FUNCTION public.da_crm_passkey_list(p_hash text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  u uuid;
  out_arr jsonb;
BEGIN
  u := crm.actor(p_hash);
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', k.id,
    'kind', k.kind,
    'label', k.label,
    'created_at', k.created_at,
    'last_used_at', k.last_used_at
  ) ORDER BY k.created_at DESC), '[]'::jsonb)
  INTO out_arr
  FROM crm.passkeys k
  WHERE k.user_id = u;
  RETURN out_arr;
END;
$$;

-- 5. Delete current user's own passkey (blocks Audit Mode)
CREATE OR REPLACE FUNCTION public.da_crm_passkey_delete(p_hash text, p_id uuid)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  u uuid;
  audit boolean;
BEGIN
  u := crm.actor(p_hash);
  SELECT s.audit_mode INTO audit
  FROM crm.sessions s
  WHERE s.token_hash = p_hash AND s.user_id = u AND s.expires_at > now()
  FOR SHARE;
  IF NOT FOUND OR audit THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  DELETE FROM crm.passkeys WHERE id = p_id AND user_id = u;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- 6. Lookup credential(s) for login (server-side service_role only)
CREATE OR REPLACE FUNCTION public.da_crm_passkey_lookup(
  p_credential_id text DEFAULT NULL,
  p_login_id text DEFAULT NULL
)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  row_data crm.passkeys%ROWTYPE;
  ids jsonb;
BEGIN
  IF p_credential_id IS NOT NULL AND p_credential_id <> '' THEN
    SELECT * INTO row_data FROM crm.passkeys WHERE credential_id = p_credential_id LIMIT 1;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('found', false);
    END IF;
    RETURN jsonb_build_object(
      'found', true,
      'id', row_data.id,
      'user_id', row_data.user_id,
      'login_id', row_data.login_id,
      'credential_id', row_data.credential_id,
      'public_key_spki', row_data.public_key_spki,
      'alg', row_data.alg,
      'sign_count', row_data.sign_count,
      'kind', row_data.kind
    );
  END IF;

  IF p_login_id IS NOT NULL AND p_login_id <> '' THEN
    SELECT COALESCE(jsonb_agg(k.credential_id), '[]'::jsonb)
    INTO ids
    FROM crm.passkeys k
    WHERE k.login_id = lower(trim(p_login_id));
    RETURN jsonb_build_object('credential_ids', ids);
  END IF;

  RETURN jsonb_build_object('found', false, 'credential_ids', '[]'::jsonb);
END;
$$;

-- 7. Update sign_count and last_used_at after successful cryptographic verification
CREATE OR REPLACE FUNCTION public.da_crm_passkey_touch(p_id uuid, p_sign_count bigint)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  UPDATE crm.passkeys
  SET sign_count = GREATEST(sign_count, COALESCE(p_sign_count, 0)),
      last_used_at = now()
  WHERE id = p_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- Lock down all RPCs strictly to service_role
REVOKE ALL ON FUNCTION public.da_crm_passkey_challenge(text, text, text, uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_consume_challenge(text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_register(text, text, text, integer, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_list(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_delete(text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_lookup(text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.da_crm_passkey_touch(uuid, bigint) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.da_crm_passkey_challenge(text, text, text, uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_consume_challenge(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_register(text, text, text, integer, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_list(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_delete(text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_lookup(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.da_crm_passkey_touch(uuid, bigint) TO service_role;

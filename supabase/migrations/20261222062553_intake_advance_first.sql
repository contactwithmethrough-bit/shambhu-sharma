-- Rollback-only candidate. Existing V2 projects unchanged unless explicitly enrolled.
CREATE TABLE crm.intake_v3_projects (
 project_id uuid PRIMARY KEY REFERENCES crm.payment_v2_state(project_id),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE crm.intake_v3_receipts (
 id uuid PRIMARY KEY,
 project_id uuid NOT NULL REFERENCES crm.intake_v3_projects(project_id),
 amount numeric(14,2) NOT NULL CHECK(amount>0),
 received_date date NOT NULL,
 mode text NOT NULL,
 reference text,
 gst_record text NOT NULL CHECK(gst_record IN ('WITH_GST','WITHOUT_GST','UNCONFIRMED')),
 destination text NOT NULL,
 verification_state text NOT NULL DEFAULT 'PENDING' CHECK(verification_state IN ('PENDING','VERIFIED')),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now(),
 verified_by uuid REFERENCES crm.profiles(id),
 verified_at timestamptz,
 CHECK((verification_state='VERIFIED')=(verified_by IS NOT NULL AND verified_at IS NOT NULL))
);
CREATE INDEX intake_v3_receipts_project ON crm.intake_v3_receipts(project_id);
CREATE TABLE crm.intake_v3_allocations (
 id uuid PRIMARY KEY,
 receipt_id uuid NOT NULL REFERENCES crm.intake_v3_receipts(id),
 transaction_id uuid NOT NULL UNIQUE REFERENCES crm.payment_transactions(id),
 amount numeric(14,2) NOT NULL CHECK(amount>0),
 created_by uuid NOT NULL REFERENCES crm.profiles(id),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX intake_v3_allocations_receipt ON crm.intake_v3_allocations(receipt_id);
ALTER TABLE crm.intake_v3_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.intake_v3_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE crm.intake_v3_allocations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON crm.intake_v3_projects,crm.intake_v3_receipts,crm.intake_v3_allocations FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION crm.intake_v3_service_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.intake_v3_projects WHERE project_id=NEW.project_id) AND NOT EXISTS(
 SELECT 1 FROM crm.intake_v3_receipts WHERE project_id=NEW.project_id AND verification_state='VERIFIED'
 ) THEN RAISE EXCEPTION 'VERIFY_INTAKE_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER intake_v3_service_guard BEFORE INSERT OR UPDATE ON crm.project_services FOR EACH ROW EXECUTE FUNCTION crm.intake_v3_service_guard();
CREATE FUNCTION crm.intake_v3_activate_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF OLD.state='DRAFT' AND NEW.state IS DISTINCT FROM OLD.state AND EXISTS(SELECT 1 FROM crm.intake_v3_projects WHERE project_id=NEW.id) AND NOT EXISTS(
 SELECT 1 FROM crm.intake_v3_receipts WHERE project_id=NEW.id AND verification_state='VERIFIED'
 ) THEN RAISE EXCEPTION 'VERIFY_INTAKE_ADVANCE_FIRST' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER intake_v3_activate_guard BEFORE UPDATE OF state ON crm.projects FOR EACH ROW EXECUTE FUNCTION crm.intake_v3_activate_guard();
-- Prevent old corrections/void from changing allocated money without updating its source.
CREATE FUNCTION crm.intake_v3_link_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
BEGIN
 IF EXISTS(SELECT 1 FROM crm.intake_v3_allocations WHERE transaction_id=OLD.id) THEN
 RAISE EXCEPTION 'LINKED_ADVANCE_REQUIRES_COORDINATED_CORRECTION' USING ERRCODE='42501'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $fn$;
CREATE TRIGGER intake_v3_link_guard BEFORE UPDATE OR DELETE ON crm.payment_transactions FOR EACH ROW EXECUTE FUNCTION crm.intake_v3_link_guard();
REVOKE ALL ON FUNCTION crm.intake_v3_service_guard(),crm.intake_v3_activate_guard(),crm.intake_v3_link_guard() FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.da_crm_intake_v3(p_hash text,p_action text,p_data jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $fn$
DECLARE
 u uuid:=crm.actor(p_hash); pid uuid; rid uuid; reqid uuid; res jsonb; proj crm.projects%ROWTYPE;
 rec crm.intake_v3_receipts%ROWTYPE; amt numeric; d date; ids uuid[]; tid uuid; per uuid; sc text; mo int;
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
    mo:=CASE sc WHEN 'PRIMARY' THEN 1 ELSE 0 END;
    SELECT b.id INTO per FROM crm.billing_periods b JOIN crm.billing_agreements a ON a.id=b.agreement_id WHERE a.project_id=pid AND a.scope=sc AND a.billing_kind=CASE sc WHEN 'PRIMARY' THEN 'RECURRING' ELSE 'ONE_TIME' END AND b.sequence_no=mo;
    IF per IS NULL THEN RAISE EXCEPTION 'BILLING_PERIOD_REQUIRED' USING ERRCODE='22023'; END IF;
    SELECT COALESCE(array_agg(id),ARRAY[]::uuid[]) INTO ids FROM crm.payment_transactions WHERE period_id=per;
    res:=public.da_crm_lifecycle_v2(p_hash,'payment_add',jsonb_build_object('id',pid,'view','payment','version',proj.version,'scope',sc,'month',mo,'amount',amt,'date',rec.received_date,'mode',rec.mode,'reference',rec.reference));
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
REVOKE ALL ON FUNCTION public.da_crm_intake_v3(text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_intake_v3(text,text,jsonb) TO service_role;

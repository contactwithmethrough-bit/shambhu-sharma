-- Read-only service finance projection for assigned Primary/Major Developers.
-- The existing R5 customer_workspace remains unchanged (developer financial fields are masked).
CREATE OR REPLACE FUNCTION public.da_crm_r5_developer_payment_history(p_hash text, p_customer_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $fn$
DECLARE
  u uuid := crm.actor(p_hash);
  is_primary boolean;
  is_major boolean;
  result jsonb;
BEGIN
  IF u IS NULL OR p_customer_id IS NULL THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM crm.profiles p WHERE p.id=u AND p.state='ACTIVE')
     OR EXISTS (SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role IN ('SUPER_ADMIN','ADMIN','RM')) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;
  SELECT EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role='PRIMARY_DEV'),
         EXISTS(SELECT 1 FROM crm.roles r WHERE r.user_id=u AND r.role='MAJOR_DEV')
    INTO is_primary, is_major;
  IF NOT (is_primary OR is_major) THEN
    RAISE EXCEPTION 'FORBIDDEN' USING ERRCODE = '42501';
  END IF;

  WITH allowed AS (
    SELECT s.id,s.instance_label,s.short_code,s.category,s.agreed_amount
      FROM crm.r4_services s
      WHERE s.customer_id=p_customer_id
        AND EXISTS (
          SELECT 1 FROM crm.r4_service_assignments a
          WHERE a.r4_service_id=s.id AND a.assignee_id=u AND a.ended_at IS NULL
            AND ((s.category='PRIMARY' AND a.role='PRIMARY_DEV' AND is_primary)
              OR (s.category='MAJOR' AND a.role='MAJOR_DEV' AND is_major))
            AND NOT EXISTS (
              SELECT 1 FROM crm.developer_profiles dp
              WHERE dp.user_id=u AND dp.role=a.role AND dp.suspended
            )
        )
  ), scoped AS (
    SELECT s.*,crm.r5_service_balance(s.id) AS balance,
      COALESCE((
        SELECT jsonb_agg(jsonb_build_object('date',h.entry_date,'amount',h.amount,'kind',h.kind)
                         ORDER BY h.entry_date DESC,h.kind,h.sort_id)
        FROM (
          SELECT cr.received_date AS entry_date,
                 sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END) AS amount,
                 'RECEIVED'::text AS kind,cr.id::text AS sort_id
            FROM crm.r4_payment_allocations pa
            JOIN crm.r4_canonical_receipts cr ON cr.id=pa.canonical_receipt_id
            WHERE pa.r4_service_id=s.id AND cr.customer_id=p_customer_id
              AND cr.verification_state='VERIFIED'
              GROUP BY cr.id,cr.received_date
              HAVING sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END)>0
          UNION ALL
          SELECT rf.refund_date,sum(ra.amount),'REFUND'::text,rf.id::text
            FROM crm.r4_refund_allocations ra
            JOIN crm.r4_payment_refunds rf ON rf.id=ra.refund_id
            WHERE ra.r4_service_id=s.id AND rf.customer_id=p_customer_id
            GROUP BY rf.id,rf.refund_date
        ) h
      ),'[]'::jsonb) AS history
      FROM allowed s
  )
  SELECT jsonb_build_object('services',COALESCE(jsonb_agg(
    jsonb_build_object('id',id,'label',COALESCE(instance_label,short_code),'category',category,
      'agreed',agreed_amount,'billed',balance->'fee','received',balance->'net_collected',
      'outstanding',balance->'remaining','history',history)
    ORDER BY category,short_code),'[]'::jsonb))
  INTO result FROM scoped;
  -- No customer-level totals, receiving accounts, transaction refs, proofs, or unallocated funds.
  RETURN result;
END
$fn$;

REVOKE ALL ON FUNCTION public.da_crm_r5_developer_payment_history(text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.da_crm_r5_developer_payment_history(text,uuid) TO service_role;

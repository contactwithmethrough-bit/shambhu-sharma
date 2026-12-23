-- ============================================================================
-- Digital Adbird CRM — R4D Read-Only Post-Migration Reconciliation & Audit
-- Target: kudegfuoyuvneflouozl ONLY (PostgreSQL 17.12)
-- Strict read-only queries; zero writes.
-- ============================================================================

-- 1. Global Canonical Cash Reconciliation
SELECT
  crm.r4_canonical_cash_total() AS legacy_canonical_snapshot,
  (SELECT COALESCE(sum(cr.canonical_amount), 0) FROM crm.r4_canonical_receipts cr WHERE cr.verification_state = 'VERIFIED') AS r4_verified_total,
  (SELECT COALESCE(sum(CASE WHEN pa.is_reversal THEN -pa.amount ELSE pa.amount END), 0)
   FROM crm.r4_payment_allocations pa
   JOIN crm.r4_canonical_receipts cr ON cr.id = pa.canonical_receipt_id
   WHERE cr.verification_state = 'VERIFIED') AS r4_allocated_total,
  (SELECT COALESCE(sum(((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric), 0)
   FROM crm.r4_canonical_receipts cr WHERE cr.verification_state = 'VERIFIED') AS r4_unallocated_credit_total,
  COALESCE((SELECT enabled FROM crm.c61_dispatch_control LIMIT 1), false) AS email_dispatch_enabled;

-- 2. Unresolved / Review-Required Services (NEEDS_REVIEW, no invented fees)
SELECT rs.short_code, rs.instance_label, rs.category, rs.billing_type, rs.agreed_amount, rs.state, rs.review_note
FROM crm.r4_services rs
WHERE rs.state = 'NEEDS_REVIEW'
ORDER BY rs.short_code;

-- 3. Verified Receipts Left Unallocated (Ambiguous multi-service / Pending Correction)
SELECT
  cr.id AS canonical_receipt_id,
  cr.source_type,
  cr.canonical_amount,
  cr.received_date,
  ((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric AS unallocated_amount,
  EXISTS (SELECT 1 FROM crm.payment_corrections pc WHERE pc.receipt_id = cr.legacy_transaction_id AND pc.state = 'PENDING') AS has_pending_correction
FROM crm.r4_canonical_receipts cr
WHERE cr.verification_state = 'VERIFIED'
  AND ((crm.r4b_receipt_balance(cr.id))->>'remaining')::numeric > 0
ORDER BY cr.received_date, cr.id;

-- 4. Ambiguous Legacy Developer Assignments & Work-Start Eligibility Audit
SELECT
  pa.project_id,
  pa.role,
  pr.full_name AS legacy_assignee_name,
  count(rs.id) AS candidate_services_in_category
FROM crm.project_assignments pa
JOIN crm.profiles pr ON pr.id = pa.assignee_id
JOIN crm.r4_services rs ON rs.project_id = pa.project_id
 AND rs.category = CASE pa.role WHEN 'PRIMARY_DEV' THEN 'PRIMARY' WHEN 'MAJOR_DEV' THEN 'MAJOR' END
WHERE pa.role IN ('PRIMARY_DEV', 'MAJOR_DEV')
  AND pa.ended_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM crm.r4_service_assignments rsa
    WHERE rsa.r4_service_id = rs.id AND rsa.role = pa.role AND rsa.ended_at IS NULL
  )
GROUP BY pa.project_id, pa.role, pr.full_name
ORDER BY pa.project_id, pa.role;

-- 5. Assigned Services Work-Start Eligibility vs Payment Status
SELECT
  rs.short_code,
  rs.instance_label,
  rsa.role,
  pr.full_name AS assigned_developer,
  ((crm.r4_service_first_balance(rs.id))->>'received')::numeric > 0 AS advance_verified,
  ((crm.r4_service_first_balance(rs.id))->>'fee')::numeric > 0
    AND ((crm.r4_service_first_balance(rs.id))->>'remaining')::numeric = 0 AS full_first_paid
FROM crm.r4_service_assignments rsa
JOIN crm.r4_services rs ON rs.id = rsa.r4_service_id
JOIN crm.profiles pr ON pr.id = rsa.assignee_id
WHERE rsa.ended_at IS NULL
ORDER BY rs.short_code;

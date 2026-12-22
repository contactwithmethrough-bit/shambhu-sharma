# Digital Adbird CRM — Phase R4A Additive Foundation Checkpoint

- **Baseline Git HEAD:** `392f049` (*Speed up rapid-click and cold/idle page opening in CRM*)
- **Target Staging Project:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), **PostgreSQL `17.12.0.002`**
- **Migration File:** [`supabase/migrations/20261223010000_r4a_service_billing_foundation.sql`](supabase/migrations/20261223010000_r4a_service_billing_foundation.sql)
- **Status:** **Hardened & atomically applied to staging `kudegfuoyuvneflouozl`** after **`44/44` rollback-only staging assertions passed** (`19` original + `15` extended + `10` hardening). Applied directly in a single `BEGIN; SET LOCAL statement_timeout='30s'; ... COMMIT;` transaction with baseline MD5 guards (NOT via `supabase db push`). **No production DB changes, no emails sent, no commit, push, or deployment.**

## 1. Architecture Summary

Strictly additive, private `crm.r4_*` schema (`12` tables, `ENABLE ROW LEVEL SECURITY` on all `12`, zero policies, `REVOKE ALL` from `PUBLIC`, `anon`, `authenticated`, `service_role`):

- **Independent service instances:** `crm.r4_services` (`SV-1001+` short codes) — supports multiple instances of the same `catalog_service_id`, composite tenant key `(id, customer_id)`, and `next_month_amount` / `fee_effective_month` for next-month fee revisions.
- **One common RM per customer:** `crm.r4_customer_rm` + immutable `crm.r4_customer_rm_history` — customers without an assigned RM are allowed.
- **Service-specific lifecycle & Live gates:** `crm.r4_service_state` — advance verification, full-first-payment / Admin early-Live exception, hold, and resume are enforced **per `r4_service_id`**, never package-wide.
- **Service-specific developer assignments:** `crm.r4_service_assignments` — allows multiple active developers across sibling instances (`UNIQUE (r4_service_id, role) WHERE ended_at IS NULL`); `crm.r4_assignment_advance_guard()` requires verified positive allocation **to that exact service**.
- **Separate & combined billing packages:** `crm.r4_billing_packages` (`BP-1001+`) + `crm.r4_package_members` — Admin-controlled renewal date & shared billing schedule across same-customer, same-`billing_kind` members.
- **Frozen billing periods:** `crm.r4_billing_periods` — immutable `expected_amount` & per-service `member_snapshot` JSONB guarded by `crm.r4_frozen_period_guard()` (blocks `UPDATE` of frozen terms and `DELETE`).
- **Canonical receipt identity (anti double-counting):** `crm.r4_canonical_receipts` — enforces unique `legacy_transaction_id` / `intake_receipt_id`, blocks registering linked `intake_v3_allocations.transaction_id` rows as `LEGACY_TX` (`R4_DUPLICATE_LINKED_INTAKE_TX`).
- **Append-only service-level allocations:** `crm.r4_payment_allocations` — transactional `FOR UPDATE` guard blocks unverified receipts, pending corrections (`R4_PENDING_CORRECTION_BLOCKS_ALLOCATION`), cross-customer/service mismatches, over-allocations, and direct `UPDATE`/`DELETE` (reversals use explicit `is_reversal` rows).
- **Immutable audit & reminders:** `crm.r4_package_actions` (`r4_append_only_guard()`) and `crm.r4_service_reminders` (sending OFF).
- **Access & audit helpers:** `crm.r4_service_access()`, `crm.r4_service_first_balance()`, `crm.r4_require_service_live()`, `crm.r4_canonical_cash_total()`, `crm.r4_legacy_audit_report()`, and minimal `public.da_crm_r4_foundation(text,text,jsonb)` (`SECURITY DEFINER`, `service_role` only).

## 2. Hardening Added Before Installation

Before installation, two extended integrity assertions exposed gaps (`shrink_canonical_amount_below_alloc_blocked`, `inflated_legacy_tx_canonical_amount_blocked`). Installation was halted until the migration was hardened with:

1. **Hardened `crm.r4_canonical_receipt_guard()`** (`BEFORE INSERT OR UPDATE ON crm.r4_canonical_receipts`):
   - Validates `LEGACY_TX` against `crm.payment_transactions -> billing_periods -> billing_agreements -> projects` and `INTAKE_V3` against `crm.intake_v3_receipts -> projects`: raises `R4_SOURCE_NOT_FOUND`, `R4_SOURCE_AMOUNT_MISMATCH`, `R4_SOURCE_CUSTOMER_MISMATCH`, `R4_SOURCE_STATE_MISMATCH`, `R4_SOURCE_DATE_MISMATCH`, or `R4_INVALID_INTAKE_LINK`.
   - Continues blocking duplicate linked `intake_v3` transactions (`R4_DUPLICATE_LINKED_INTAKE_TX`).
   - Locks receipt identity columns (`customer_id`, `source_type`, `legacy_transaction_id`, `intake_receipt_id`, `received_date`) once any allocation history exists (`R4_RECEIPT_IDENTITY_LOCKED`).
   - While net active allocations `> 0`, locks `verification_state = 'VERIFIED'` (`R4_ALLOCATED_RECEIPT_STATE_LOCKED`) and `canonical_amount >= net_alloc` (`R4_AMOUNT_BELOW_ALLOCATED`).
2. **New `crm.r4_legacy_tx_allocation_guard()`** (`BEFORE UPDATE OR DELETE ON crm.payment_transactions`):
   - Raises `R4_ACTIVE_ALLOCATION_BLOCKS_LEGACY_CHANGE` if net active R4 allocations `> 0` and any of `DELETE`, `amount`, `received_date`, `period_id`, or `verification_state` changes — requiring an explicit R4 reversal before legacy correction/void.
3. **New `crm.r4_intake_receipt_allocation_guard()`** (`BEFORE UPDATE OR DELETE ON crm.intake_v3_receipts`):
   - Raises `R4_ACTIVE_ALLOCATION_BLOCKS_INTAKE_CHANGE` if net active R4 allocations `> 0` and any of `DELETE`, `amount`, `project_id`, `received_date`, or `verification_state` changes.
4. Both new trigger functions are included in `REVOKE ALL ... FROM PUBLIC, anon, authenticated, service_role`.

### Installed Triggers (`8` enabled, origin `O`)

- `crm.intake_v3_receipts.r4_intake_receipt_allocation_guard`
- `crm.payment_transactions.r4_legacy_tx_allocation_guard`
- `crm.r4_billing_periods.r4_frozen_period_guard`
- `crm.r4_canonical_receipts.r4_canonical_receipt_guard`
- `crm.r4_customer_rm_history.r4_customer_rm_history_immutable`
- `crm.r4_package_actions.r4_package_actions_immutable`
- `crm.r4_payment_allocations.r4_allocation_guard`
- `crm.r4_service_assignments.r4_assignment_advance_guard`

## 3. Legacy Exception Preservation

- `PRIMARY/OTHER` & missing/zero fees (`1` staging row) → supported via `state = 'NEEDS_REVIEW'`, `legacy_billing_preserved = true`, nullable `agreed_amount`.
- Legacy `MAJOR/RECURRING` billing (`1` staging agreement, `₹1,000`) → preserved via `legacy_scope = 'MAJOR'` + `billing_kind = 'RECURRING'`.
- Receipts with pending corrections (`1` staging `CANCEL/PENDING`) → **blocked from allocation** by `crm.r4_allocation_guard()` (`R4_PENDING_CORRECTION_BLOCKS_ALLOCATION`).
- Ambiguous multi-service verified receipts (`2` staging rows) → never auto-split; require explicit audited Admin allocation in R4.2+.
- Customers without an active RM (`3` operational staging customers) → permitted cleanly.
- Verified cash identity preserved: `₹53,580` unlinked legacy (`9` tx) + `₹3,000` verified `intake_v3` (`1` receipt) = **`₹56,580`** (`1` linked tx of `₹3,000` excluded from legacy sum).

## 4. Rollback-Only Staging Test Results (`44/44 Passed, 0 Failed`)

All three suites executed inside unconditional `BEGIN; ... ROLLBACK;` transactions on `kudegfuoyuvneflouozl` against the hardened migration:

### A. Original Suite (`19/19 Passed`)

| # | Test | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `rls_and_grants_locked` | PASS | `bad_rls=0 bad_grants=0 bad_fn=0` |
| 2 | `canonical_cash_56580` | PASS | `canonical_verified_total=56580.00`, `linked_intake_tx_excluded_total=3000.00` |
| 3 | `legacy_audit_matches_r4_0` | PASS | `other_or_missing=1`, `major_recurring=1`, `pending_corr=1`, `multi_svc_tx=2`, `no_rm=3`, `dispatch=false` |
| 4 | `multi_instance_same_service_and_no_rm` | PASS | Distinct `SV-*` instances created without mandatory RM |
| 5 | `preserve_primary_other_missing_fee` | PASS | `NEEDS_REVIEW` + `NULL` fee accepted |
| 6 | `preserve_major_recurring_package` | PASS | `legacy_scope='MAJOR'`, `billing_kind='RECURRING'` accepted |
| 7 | `block_double_count_linked_intake_tx` | PASS | Rejected with `R4_DUPLICATE_LINKED_INTAKE_TX` |
| 8 | `frozen_period_blocks_update` | PASS | Rejected with `R4_PERIOD_FROZEN` |
| 9 | `frozen_period_blocks_delete` | PASS | Rejected with `R4_PERIOD_IMMUTABLE` |
| 10 | `next_month_fee_revision_preserves_frozen` | PASS | Frozen period 1 stayed `18000`; `next_month_amount=12000` |
| 11 | `block_pending_correction_allocation` | PASS | Rejected with `R4_PENDING_CORRECTION_BLOCKS_ALLOCATION` |
| 12 | `block_cross_customer_allocation` | PASS | Rejected with `R4_CROSS_CUSTOMER_ALLOCATION` |
| 13 | `block_exceeds_service_balance` | PASS | Rejected with `R4_EXCEEDS_SERVICE_BALANCE` |
| 14 | `service_specific_assign_blocks_unpaid_sibling` | PASS | Unpaid sibling rejected with `R4_VERIFY_SERVICE_ADVANCE_FIRST` |
| 15 | `service_scoped_dev_isolation` | PASS | Assigned dev sees own service only; sibling & other customer return `false` |
| 16 | `live_gate_blocks_partial_without_exception` | PASS | Rejected with `R4_FULL_SERVICE_PAYMENT_REQUIRED` |
| 17 | `admin_exception_is_service_specific` | PASS | Unlocks target service only; unpaid sibling throws `R4_SERVICE_ADVANCE_REQUIRED` |
| 18 | `allocation_immutable_and_reversal_works` | PASS | Update blocked (`R4_ALLOCATION_IMMUTABLE`); reversal restores received to `0` |
| 19 | `audit_log_immutable` | PASS | Delete blocked (`R4_AUDIT_IMMUTABLE`) |

### B. Extended Suite (`15/15 Passed`)

| # | Test | Result | Expected Guard |
| --- | --- | --- | --- |
| E1 | `one_active_package_per_service` | PASS | `23505` unique violation |
| E2 | `package_member_billing_kind_fk` | PASS | `23503` FK violation |
| E3 | `frozen_member_snapshot_immutable` | PASS | `R4_PERIOD_FROZEN` |
| E4 | `duplicate_intake_receipt_blocked` | PASS | `23505` unique violation |
| E5 | `unverified_receipt_allocation_blocked` | PASS | `R4_VERIFIED_RECEIPT_REQUIRED` |
| E6 | `cross_service_not_in_period_blocked` | PASS | `R4_SERVICE_NOT_IN_PERIOD` |
| E7 | `receipt_over_allocation_across_siblings_blocked` | PASS | `R4_EXCEEDS_RECEIPT_BALANCE` |
| E8 | `reversal_amount_mismatch_blocked` | PASS | `R4_INVALID_REVERSAL` |
| E9 | `double_reversal_blocked` | PASS | `23505` unique violation |
| E10 | `reversal_of_reversal_blocked` | PASS | `R4_INVALID_REVERSAL` |
| E11 | `shrink_canonical_amount_below_alloc_blocked` | PASS | `R4_AMOUNT_BELOW_ALLOCATED` (fixed in hardening) |
| E12 | `inflated_legacy_tx_canonical_amount_blocked` | PASS | `R4_SOURCE_AMOUNT_MISMATCH` (fixed in hardening) |
| E13 | `duplicate_active_dev_on_same_service_blocked` | PASS | `23505` unique violation |
| E14 | `rpc_acl_service_role_only` | PASS | `service_role=true`, `anon=false`, `authenticated=false` |
| E15 | `customer_rm_history_immutable` | PASS | `R4_AUDIT_IMMUTABLE` |

### C. Hardening Suite (`10/10 Passed`)

| # | Test | Result | Expected Guard |
| --- | --- | --- | --- |
| H1 | `legacy_tx_wrong_customer_blocked` | PASS | `R4_SOURCE_CUSTOMER_MISMATCH` |
| H2 | `legacy_tx_wrong_date_blocked` | PASS | `R4_SOURCE_DATE_MISMATCH` |
| H3 | `legacy_tx_wrong_state_blocked` | PASS | `R4_SOURCE_STATE_MISMATCH` |
| H4 | `intake_v3_inflated_amount_blocked` | PASS | `R4_SOURCE_AMOUNT_MISMATCH` |
| H5 | `intake_v3_wrong_customer_blocked` | PASS | `R4_SOURCE_CUSTOMER_MISMATCH` |
| H6 | `allocated_receipt_identity_locked` | PASS | `R4_RECEIPT_IDENTITY_LOCKED` |
| H7 | `allocated_receipt_state_locked` | PASS | `R4_ALLOCATED_RECEIPT_STATE_LOCKED` |
| H8 | `legacy_tx_void_blocked_by_active_r4_alloc` | PASS | `R4_ACTIVE_ALLOCATION_BLOCKS_LEGACY_CHANGE` |
| H9 | `legacy_tx_void_allowed_after_reversal` | PASS | Permitted only after net active R4 allocation returns to `0` |
| H10 | `intake_v3_edit_blocked_by_active_r4_alloc` | PASS | `R4_ACTIVE_ALLOCATION_BLOCKS_INTAKE_CHANGE` |

## 5. Post-Apply Staging Verification (Read-Only Transaction)

Verified on `kudegfuoyuvneflouozl` inside `BEGIN READ ONLY; ... ROLLBACK;` after atomic installation:

- **`r4_tables_cnt`:** `12` (`r4_tables_without_rls`: `0`, `r4_policies`: `0`, `r4_direct_grants`: `0`)
- **`r4_triggers`:** `8` enabled (`O`) across `crm.r4_*`, `crm.payment_transactions`, and `crm.intake_v3_receipts`
- **`r4_rows_persisted`:** `0` across all `12` R4 tables (no synthetic test records persisted)
- **`rpc_acl` (`public.da_crm_r4_foundation(text,text,jsonb)`):** `service_role=true`, `anon=false`, `authenticated=false`
- **Canonical verified cash:** **`₹56,580`** (`unlinked_legacy`: `9` tx / `₹53,580`; `intake_verified`: `1` receipt / `₹3,000`; `linked_intake_tx`: `1` tx / `₹3,000` excluded)
- **Legacy counts unchanged:** `customers: 7`, `projects: 7`, `verified_tx: 10` (`₹56,580`), `void_tx: 2`, `intake_verified_sum: ₹3,000`, `pending_corrections: 1`
- **`email_dispatch_enabled`:** **`false`**

## 6. Concurrency & Locking Review (Caveat)

- **Static lock ordering verified:** `crm.r4_allocation_guard()` locks `crm.r4_canonical_receipts` `FOR UPDATE` → `crm.r4_billing_periods` `FOR UPDATE` → original `crm.r4_payment_allocations` row `FOR UPDATE` (for reversals). `crm.r4_assignment_advance_guard()` locks `crm.r4_services` `FOR UPDATE`.
- **Multi-session concurrent race testing was NOT executed** because `supabase db query --linked` runs one HTTP Management API transaction per invocation. True parallel two-session race testing requires two direct Postgres connections and should be run before R4.2+ production cutover.

## 7. Known Limitations & Git Scope

- **Staging only:** Applied directly to `kudegfuoyuvneflouozl` (never `supabase db push` while `supabase_migrations.schema_migrations` drift exists). No production database changes.
- **No frontend/API routes wired yet** — service-wise CRUD RPCs (`public.da_crm_r4`), `api/crm.mjs` integration, and UI screens belong to Phases R4.2–R4.4.
- **`server/assignment-email-worker.mjs` & `c61_*`** remain untouched and disabled (`email_dispatch_enabled = false`) until Phase R4.5.
- **Git staging scope:** Only [`supabase/migrations/20261223010000_r4a_service_billing_foundation.sql`](supabase/migrations/20261223010000_r4a_service_billing_foundation.sql) and [`PHASE_R4A_FOUNDATION_CHECKPOINT.md`](PHASE_R4A_FOUNDATION_CHECKPOINT.md) are staged. `supabase/.temp/` is excluded. No commit, push, or deployment has been performed.

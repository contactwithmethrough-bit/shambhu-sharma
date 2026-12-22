# Digital Adbird CRM — Phase R4B Service-Wise Payment Engine Checkpoint

- **Baseline Git HEAD:** `8e33fe9` (*CRM R4A - Service-Wise Billing Foundation and Payment Integrity*)
- **Applied R4A Migration:** [`supabase/migrations/20261223010000_r4a_service_billing_foundation.sql`](supabase/migrations/20261223010000_r4a_service_billing_foundation.sql) — **untouched and NOT rerun**
- **New Additive R4B Migration:** [`supabase/migrations/20261223020000_r4b_service_payment_engine.sql`](supabase/migrations/20261223020000_r4b_service_payment_engine.sql) (`SHA-256: 363057E7AC29ED98B1E274A6FA67B7264F8FC5CC2B95F4196D2DD508DA3D2954`)
- **Target Staging Project:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), **PostgreSQL `17.12.0.002`**
- **Status:** **Atomically installed on staging `kudegfuoyuvneflouozl` ONLY** (`schema_migrations` version `20261223020000` / `r4b_service_payment_engine` recorded in the same atomic transaction). Validated prior to install via **`35/35` rollback-only staging tests** and **`10/10` independent PostgreSQL `17.12` multi-session concurrency tests**. **NOT applied to production.** No `supabase db push`, no frontend/API changes, no emails sent, no commit, push, or deployment.

## 1. Baseline Guard Verification (9 R4A `prosrc` MD5 Hashes)

`supabase/migrations/20261223020000_r4b_service_payment_engine.sql` checks all 9 installed R4A `prosrc` MD5 hashes before creating any object:

- `public.da_crm_r4_foundation(text,text,jsonb)` (`3a0444202949b785e29b092b03426701`)
- `crm.r4_allocation_guard()` (`75c90deb717888250b5f8c726c837c47`)
- `crm.r4_canonical_receipt_guard()` (`c53f20cf802f8c8fcc47f566a2c92f2f`)
- `crm.r4_legacy_tx_allocation_guard()` (`b62b5718f1f42c96128d614107ebdaf4`)
- `crm.r4_intake_receipt_allocation_guard()` (`7c761a0054a74d44606a8176e6cc4c82`)
- `crm.r4_service_first_balance(uuid)` (`0674dbb47745afd87bf9ba86618af1b9`)
- `crm.r4_require_service_live(uuid)` (`f0d45bb0a4be387fc0cd7c2b26d29e1e`)
- `crm.r4_service_access(uuid,uuid,text)` (`003d857ea75afca59703a5d8db5fc70c`)
- `crm.r4_assignment_advance_guard()` (`7127da0228e44456ebc800039241b8ec`)

## 2. Architecture & Additive Objects

All `8` new private tables enforce `ENABLE ROW LEVEL SECURITY` with zero policies and `REVOKE ALL` from `PUBLIC`, `anon`, `authenticated`, and `service_role`:

1. `crm.r4_receiving_accounts` — Admin-managed bank/UPI/cash receiving accounts (`version`-checked).
2. `crm.r4_receipt_details` — 1:1 extension of `crm.r4_canonical_receipts` storing `gst_type`, `taxable_amount`, `gst_amount`, `payment_method`, `transaction_ref`, screenshot/proof linkage (`proof_provider`, `proof_ref`, `proof_mime`, `proof_sha256`, `proof_note`), and `source_gateway = 'MANUAL'` (`CHECK` enforces automatic gateway deferral).
3. `crm.r4_service_promises` — service- and period-scoped promise dates (`FIRST_BALANCE`, `RENEWAL`, `INSTALLMENT`), one `ACTIVE` promise per `(r4_service_id, r4_period_id)`.
4. `crm.r4_service_renewal_terms` — independent renewal cycle tracking per service instance (`original_anchor`, `cycle_anchor`, `anchor_month`, `current_month`, `next_due_date`, `held_at`, `last_resumed_at`).
5. `crm.r4_one_time_installments` — independent `ONE_TIME` installment milestones validated against the service's frozen period snapshot fee.
6. `crm.r4_installment_allocations` — append-only link between `crm.r4_payment_allocations` and `ONE_TIME` installments (synced on reversal).
7. `crm.r4_payment_corrections` — audited R4 correction & coordinated reversal requests (`EDIT_METADATA`, `EDIT_AMOUNT_DATE`, `VOID_RECEIPT`, `REVERSE_ALLOCATION`, `REALLOCATE`), one `PENDING` correction per receipt, finalized rows locked immutable.
8. `crm.r4_idempotency_keys` — server-side idempotency registry (`(action, idempotency_key)` with `actor_id` + `payload_hash` conflict detection).

### New Triggers (`4`) & Helpers (`5`)

- `crm.r4b_validate_proof(text, text)` — allows safe `https://` (`EXTERNAL_HTTPS` / `DRIVE_LINK`) and safe relative `SUPABASE_STORAGE` object keys (blocks `..`, leading slashes, whitespace, `://`, `http://`, `javascript:`).
- `crm.r4b_receipt_details_guard()` — validates GST math (`round(taxable_amount + gst_amount, 2) = canonical_amount`), proof linkage, and normalized duplicate `transaction_ref` across non-`VOID` receipts under `pg_advisory_xact_lock`.
- `crm.r4b_allocation_correction_guard()` — blocks NEW non-reversal allocations while an R4 correction is `PENDING` on the receipt (with strict transaction-local bypass `adbird.r4b_correction_id` exclusively inside `REALLOCATE` confirmation).
- `crm.r4b_payment_correction_guard()` — blocks deleting corrections or mutating `APPLIED`/`REJECTED` corrections.
- `crm.r4b_installment_alloc_guard()` — enforces append-only immutability, allocation matching, and milestone balance cap.
- Helpers: `crm.r4b_service_period_balance(uuid, uuid)`, `crm.r4b_receipt_balance(uuid)`, `crm.r4b_service_snapshot(uuid)`, `crm.r4b_receipt_snapshot(uuid)`.

### Restricted Public RPC (`service_role` only)

`public.da_crm_r4_payments(p_hash text, p_action text, p_data jsonb)` (`SECURITY DEFINER`, `SET search_path = ''`, revoked from `PUBLIC`/`anon`/`authenticated`, granted to `service_role` only):

- **Read actions (audit-mode permitted):** `accounts_list`, `service_detail`, `package_detail`, `receipt_detail`, `customer_ledger`, `list_overdue`, `audit_log`, `correction_history`
  - Developers receive boolean advance/live/hold status only (zero billing amounts or receipts).
  - Common RM sees assigned customer ledger with `receipts: []` redacted.
  - Customer portal users see own customer only (single `CUSTOMER` role required).
- **Write actions (non-`audit_mode` session + `idempotency_key` replay/conflict + `version` checks):**
  - `account_save`, `service_create`, `service_activate`, `service_discontinue`, `service_reactivate`, `service_schedule_fee_change`
  - `package_create`, `package_add_member`, `package_remove_member`, `package_set_renewal_date`
  - `period_create_initial`, `period_create_next`, `installment_define`
  - `receipt_record`, `receipt_attach_proof`, `receipt_verify`, `receipt_register_legacy`, `payment_allocate`
  - `assign_developer`, `rm_set`, `service_first_live_approve`, `service_first_live_revoke`, `service_mark_live`
  - `service_hold`, `service_resume_authorize`, `service_resume_live`, `service_promise_set`
  - `correction_request`, `correction_confirm`, `correction_reject`

## 3. Bug Caught & Fixed During Validation

- Initial rollback test run caught a real PL/pgSQL bug in `correction_confirm`: 4 `FOR ... IN SELECT value FROM jsonb_array_elements_text(...)` loops iterated into `v_item jsonb` instead of a `text` variable (`22P02: invalid input syntax for type json`). Fixed by declaring `v_txt text` and iterating `v_txt` across all 4 loops (`REVERSE_ALLOCATION`, `REALLOCATE` reverse & active-service check, `EDIT_AMOUNT_DATE`).
- Re-ran the full 35-assertion suite afterward → **`35/35 passed, 0 failed`**.

## 4. Rollback-Only Staging Test Results (`35/35 Passed, 0 Failed`)

Executed inside a single unconditional `BEGIN; ... ROLLBACK;` transaction on `kudegfuoyuvneflouozl`:

| # | Test | Result | Evidence |
| --- | --- | --- | --- |
| 1 | `r4b_rls_and_grants_locked` | PASS | `8 tables RLS=true, 0 policies, 0 direct grants` |
| 2 | `r4b_rpc_acl_service_role_only` | PASS | `service_role only` |
| 3 | `r4b_source_gateway_manual_only` | PASS | `23514` check constraint blocks non-`MANUAL` gateway |
| 4 | `r4b_multi_instance_same_service` | PASS | Created 2 distinct `meta_ads` + `google_ads` + `website` |
| 5 | `r4b_separate_and_combined_packages` | PASS | `COMBINED(m1,m2)`, `SEPARATE(g)`, `SEPARATE(w)` |
| 6 | `r4b_separate_package_blocks_second_member` | PASS | `R4B_SEPARATE_PACKAGE_SINGLE_SERVICE` |
| 7 | `r4b_frozen_initial_periods` | PASS | Combined M1 = `18000` frozen |
| 8 | `r4b_gst_mismatch_blocked` | PASS | `R4B_GST_AMOUNT_MISMATCH` |
| 9 | `r4b_invalid_proof_ref_blocked` | PASS | `R4B_INVALID_PROOF_REF` |
| 10 | `r4b_receiving_account_and_proof_record` | PASS | Recorded GST + account + ref + `SUPABASE_STORAGE` proof |
| 11 | `r4b_duplicate_transaction_ref_blocked` | PASS | `R4B_DUPLICATE_TRANSACTION_REF` (case/space normalized) |
| 12 | `r4b_idempotent_receipt_replay` | PASS | Replayed exact receipt without duplicate |
| 13 | `r4b_idempotency_conflict_blocked` | PASS | `R4B_IDEMPOTENCY_CONFLICT` |
| 14 | `r4b_verify_requires_bank_confirm` | PASS | `CONFIRM_BANK_CHECK` |
| 15 | `r4b_activate_blocked_before_advance` | PASS | `R4B_VERIFY_ADVANCE_BEFORE_ACTIVATE` |
| 16 | `r4b_split_allocation_single_receipt` | PASS | Allocated `10k + 6k = 16k`, remaining `2k` |
| 17 | `r4b_over_allocation_blocked` | PASS | `R4_EXCEEDS_RECEIPT_BALANCE` |
| 18 | `r4b_cross_service_and_cross_customer_blocked` | PASS | `R4_CROSS_CUSTOMER_ALLOCATION` |
| 19 | `r4b_service_specific_activate_and_assign` | PASS | M1/M2 activated + assigned; unpaid G blocked |
| 20 | `r4b_dev_isolation_zero_billing_leak` | PASS | Dev1 sees M1 status only, denied M2 |
| 21 | `r4b_audit_mode_blocks_writes` | PASS | `FORBIDDEN` |
| 22 | `r4b_live_gate_full_vs_partial_sibling` | PASS | `R4_FULL_SERVICE_PAYMENT_REQUIRED` |
| 23 | `r4b_early_live_exception_service_scoped` | PASS | M2 exception consumed; sibling G still blocked |
| 24 | `r4b_common_rm_and_service_promise` | PASS | RM1 allowed promise & redacted ledger; RM2 denied |
| 25 | `r4b_package_renewal_date_admin_controlled` | PASS | Admin updated combined `next_due`; RM blocked |
| 26 | `r4b_frozen_current_and_next_month_fee_change` | PASS | M1 stayed `18000`; M2 posted `20000` (`12k + 8k`) |
| 27 | `r4b_service_hold_and_resume_independent` | PASS | M2 held/resumed independently; M1 untouched |
| 28 | `r4b_one_time_installments_and_reversal` | PASS | Milestone cap enforced & reversal synced |
| 29 | `r4b_overdue_detection_service_wise` | PASS | Google M1 overdue; paid Meta M1 excluded |
| 30 | `r4b_correction_blocks_new_allocations` | PASS | `R4B_PENDING_CORRECTION_BLOCKS_ALLOCATION` |
| 31 | `r4b_correction_reallocate_atomic` | PASS | Atomic move `inst1 -> inst2` + `after_snapshot` + locked |
| 32 | `r4b_correction_void_direct_and_active_guard` | PASS | Live receipt protected; unallocated direct voided |
| 33 | `r4b_legacy_register_and_correction_guard` | PASS | `R4B_USE_COORDINATED_SOURCE_CORRECTION` |
| 34 | `r4b_legacy_double_count_blocked_and_cash_56580` | PASS | Canonical verified total = **`₹56,580`**; linked tx blocked |
| 35 | `r4b_customer_portal_isolation_and_email_off` | PASS | Customer sees own ledger only; email OFF |

## 5. Post-Rollback Staging Verification (Read-Only)

Verified on `kudegfuoyuvneflouozl` inside `BEGIN READ ONLY; ... ROLLBACK;`:

- `r4b_tables_persisted`: **`0`**
- `r4b_funcs_persisted`: **`0`**
- `r4a_tables`: **`12`**, `r4a_rows`: **`0`**
- `canonical_cash`: **`₹56,580`** (`unlinked_legacy`: `9` / `₹53,580`, `intake_verified`: `1` / `₹3,000`, `linked_intake_tx`: `1` / `₹3,000` excluded)
- `customers`: `7`, `projects`: `7`, `verified_tx_cnt`: `10` (`₹56,580`), `pending_corrections`: `1`
- `email_enabled`: **`false`**

## 6. Multi-Session Concurrency Verification (`10/10 Passed, 0 Failed`)

Executed against a **temporary, isolated, disposable `PostgreSQL 17.12` instance** (`embedded-postgres@17.12.0-beta.19`, `x86_64-windows`, `127.0.0.1:55439`, UTF-8, `persistent: false`) inside scratch space outside the repo, using **zero real customer data** (`Synth Test Corp` and synthetic UUIDs/sessions). Both R4A and R4B migrations executed **verbatim** (all R4A and all 9 R4B baseline MD5 guards passed). After execution, the server was stopped and both `data/` and `node_modules/` were deleted.

Two genuinely independent `pg.Client` TCP connections were verified via distinct backend PIDs (**`SessionA PID=14764`**, **`SessionB PID=9040`**):

| # | Test | Result | Actual Evidence |
| --- | --- | --- | --- |
| 1 | `distinct_backend_sessions` | PASS | `SessionA PID=14764, SessionB PID=9040` |
| 2 | `scenario_a_duplicate_transaction_ref_race` | PASS | `ok=1 err=1 rows=1 errMsg=R4B_DUPLICATE_TRANSACTION_REF` (case/space normalized) |
| 3 | `scenario_b1_duplicate_idempotency_same_payload` | PASS | `ok=2 sameId=true replays=1 rows=1` |
| 4 | `scenario_b2_duplicate_idempotency_conflict` | PASS | `ok=1 err=1 rows=1 errMsg=R4B_IDEMPOTENCY_CONFLICT` |
| 5 | `scenario_c_concurrent_allocation_balance_cap` | PASS | `ok=1 err=1 netAllocated=7000 errMsg=R4_EXCEEDS_RECEIPT_BALANCE` (two concurrent `₹7k` against `₹10k` receipt) |
| 6 | `scenario_d_allocation_vs_correction_lock_race` | PASS | `sawLockWait=true outcome=rejected msg=R4B_PENDING_CORRECTION_BLOCKS_ALLOCATION` (real `pg_stat_activity` `wait_event_type='Lock'` observed while Session A held `correction_request` open) |
| 7 | `scenario_h_double_correction_confirm_race` | PASS | `ok=1 err=1 errMsg=R4B_CORRECTION_NOT_PENDING` |
| 8 | `scenario_e_concurrent_early_live_exception_race` | PASS | `ok=1 err=1 auditCnt=1 errMsg=R4B_STALE_VERSION` (`first_live_used_at` set once) |
| 9 | `scenario_f_reverse_order_split_no_deadlock` | PASS | `ok=2 deadlock=false` (reverse input arrays `[svc2, svc1]` vs `[svc1, svc2]` serialized cleanly without `40P01`) |
| 10 | `scenario_g_multi_row_split_atomicity` | PASS | `rowsInserted=0 errMsg=R4_EXCEEDS_RECEIPT_BALANCE` (second failing split row rolled back first valid row) |

**No defects were found** in the R4B migration during multi-session concurrency testing; neither R4A nor R4B SQL was modified.

### Static Lock Ordering Verified

1. `pg_advisory_xact_lock('r4b_idem:' || action || ':' || key)`
2. `pg_advisory_xact_lock('r4b_txref:' || normalized_ref)`
3. `crm.r4_payment_corrections`
4. `crm.r4_canonical_receipts` (`FOR UPDATE`)
5. `crm.r4_billing_packages` (`FOR UPDATE`)
6. `crm.r4_billing_periods` (`ORDER BY id FOR UPDATE`)
7. `crm.r4_services` (`ORDER BY id FOR UPDATE`)
8. `crm.r4_payment_allocations` (`ORDER BY id FOR UPDATE`)

### Post-Concurrency Staging Check (Read-Only)

Re-verified on `kudegfuoyuvneflouozl` inside `BEGIN READ ONLY; ... ROLLBACK;`:

- `r4a_tables`: `12`, `r4a_rows`: `0`
- `r4b_tables`: `0`, `r4b_funcs`: `0`
- `canonical_verified_total`: **`₹56,580`** (`unlinked_legacy`: `9` / `₹53,580`, `intake_verified`: `1` / `₹3,000`, `linked_intake_tx`: `1` / `₹3,000` excluded)
- `customers`: `7`, `projects`: `7`, `verified_tx_cnt`: `10` (`₹56,580`), `pending_corrections`: `1`
- `email_enabled`: **`false`**

### Test Environment Note

- The disposable PostgreSQL `17.12` binaries (`embedded-postgres@17.12.0-beta.19`) ran solely inside conversation scratch space (`persistent: false`, no Windows service, no MSI, no registry edits, no repo dependencies) and were deleted immediately after testing.
- Because the disposable schema used minimal dependency table stubs (exact staging column definitions, zero rows, exact base64-exported baseline functions), staging rollback tests (`35/35`) remain the authoritative check for full live legacy constraints/triggers.

## 7. Atomic Staging Installation & Post-Install Verification (`kudegfuoyuvneflouozl`)

Applied in a single atomic transaction (`BEGIN; SET LOCAL statement_timeout = 30000; <exact 20261223020000_r4b_service_payment_engine.sql> INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ('20261223020000', 'r4b_service_payment_engine'); COMMIT;`) — exit code `0`.

Verified inside a separate `BEGIN READ ONLY; ... ROLLBACK;` transaction immediately afterward:

- **Read-only smoke checks:** `PASS` (`public.da_crm_r4_payments` rejects invalid session hash with `42501:SESSION_REQUIRED`; `crm.r4b_validate_proof` accepts `https://` and safe `SUPABASE_STORAGE` key and rejects `http://` and `../` with `R4B_INVALID_PROOF_REF`).
- **R4B tables:** `8` installed, `0` missing RLS, `0` policies, `0` direct grants (`PUBLIC`, `anon`, `authenticated`, `service_role`).
- **R4B triggers:** `4` enabled (`O`):
  - `crm.r4_installment_allocations.r4b_installment_alloc_guard`
  - `crm.r4_payment_allocations.r4b_allocation_correction_guard`
  - `crm.r4_payment_corrections.r4b_payment_correction_guard`
  - `crm.r4_receipt_details.r4b_receipt_details_guard`
- **R4B functions:** `10` total (`5` helpers + `4` trigger functions + `public.da_crm_r4_payments(text,text,jsonb)`), `0` internal `crm.r4b_*` execution leaks.
- **RPC ACL (`public.da_crm_r4_payments(text,text,jsonb)`):** `service_role=true`, `anon=false`, `authenticated=false`.
- **R4B rows persisted:** `0` across all `8` tables.
- **R4A preservation:** `20` total `crm.r4_*` tables (`12` R4A + `8` R4B), `8` R4A triggers intact, **`r4a_hashes_unchanged = true`** (all `9` `prosrc` MD5 hashes match verbatim), `0` rows in all `12` R4A tables.
- **Migration history (`supabase_migrations.schema_migrations`):** `20261223020000` (`r4b_service_payment_engine`) recorded alongside the `3` pre-existing legacy rows (`20261207155607`, `20261208151752`, `20261209185728`). Pre-existing drift remains for R4A and earlier migrations; **do NOT run `supabase db push`**.
- **Legacy counts & cash unchanged:** `customers=7`, `projects=7`, `verified_tx=10` (`₹56,580`), `void_tx=2`, `intake_verified_sum=₹3,000`, `pending_corrections=1`, `canonical_verified_total=₹56,580` (`unlinked_legacy: 9 / ₹53,580`, `intake_verified: 1 / ₹3,000`, `linked_intake_tx: 1 / ₹3,000` excluded).
- **`email_dispatch_enabled`:** **`false`**.

## 8. Scope & Safety Confirmation

- Applied R4A migration file was **not modified** and **not rerun**.
- Tested R4B SQL file was **not modified** (`SHA-256: 363057E7AC29ED98B1E274A6FA67B7264F8FC5CC2B95F4196D2DD508DA3D2954`).
- Staging only — **never production**.
- No `supabase db push`, no frontend/API edits, no emails sent, no real payment records created, no commit, push, or deployment.
- Automatic payment gateway integration remains deferred (`source_gateway = 'MANUAL'`).
- Screenshot upload storage buckets are not provisioned yet (`storage.buckets` is empty); R4B provides validated linkage metadata ready for future storage integration.

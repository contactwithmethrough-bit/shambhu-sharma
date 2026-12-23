# Digital Adbird CRM — Phase R4C.2 Secure API Integration Checkpoint

- **Baseline Git HEAD:** `10964e0` (*CRM R4B - Service-Wise Payment Engine and Staging Installation*)
- **Branch:** `main`
- **Status:** **Atomically installed & verified on staging `kudegfuoyuvneflouozl` ONLY** (`schema_migrations` version `20261223030000` / `r4c2_read_aggregates`). **Uncommitted locally; NOT applied to production; NO frontend changes; NO deployments.**
- **Canonical Verified Cash Baseline (from R4B staging checkpoint):** `₹56,580` (`email_dispatch_enabled = false`)

## 1. Changed & Added Files

| File | Type | Purpose |
| --- | --- | --- |
| [`api/crm.mjs`](api/crm.mjs) | Modified | Added `r4_foundation`, `r4_payments`, and `r4_payment_views` handlers, `r4ErrorMap` sanitized error mapping, `validDate`/`validMoney`/`validReason`/`validProof` validators, and audit-mode read entries |
| [`supabase/migrations/20261223030000_r4c2_read_aggregates.sql`](supabase/migrations/20261223030000_r4c2_read_aggregates.sql) | New (local draft) | Additive read-only RPC `public.da_crm_r4_payment_views(text,text,jsonb)` (`service_role` only, `STABLE SECURITY DEFINER`, zero table/R4A/R4B modifications) |
| [`MASTER_CHECKPOINT.md`](MASTER_CHECKPOINT.md) | Modified | Updated with R4C.2 local status |
| [`PHASE_R4C2_API_INTEGRATION_CHECKPOINT.md`](PHASE_R4C2_API_INTEGRATION_CHECKPOINT.md) | New | This checkpoint |

## 2. Implemented API Actions (`api/crm.mjs`)

- **`r4_foundation`** → `public.da_crm_r4_foundation`: `audit_summary`, `check_service_access`
- **`r4_payments`** → `public.da_crm_r4_payments`:
  - Reads (8, audit-mode permitted): `accounts_list`, `service_detail`, `package_detail`, `receipt_detail`, `customer_ledger`, `list_overdue`, `audit_log`, `correction_history`
  - Admin writes (27): `account_save`, `service_create`, `service_activate`, `service_discontinue`, `service_reactivate`, `service_schedule_fee_change`, `package_create`, `package_add_member`, `package_remove_member`, `package_set_renewal_date`, `period_create_initial`, `period_create_next`, `installment_define`, `receipt_record`, `receipt_attach_proof`, `receipt_verify`, `receipt_register_legacy`, `payment_allocate`, `assign_developer`, `rm_set`, `service_first_live_approve`, `service_first_live_revoke`, `service_hold`, `service_resume_authorize`, `correction_request`, `correction_confirm`, `correction_reject`
  - Developer writes (2): `service_mark_live`, `service_resume_live`
  - Admin/RM write (1): `service_promise_set`
  - Explicitly blocked: `receipt_reject` → returns `400` directing callers to `VOID_RECEIPT` via `correction_request`
- **`r4_payment_views`** → `public.da_crm_r4_payment_views` (7 read-only aggregate views, audit-mode permitted):
  - `overview_summary`, `customers_billing_list`, `receipts_list`, `list_upcoming_renewals`, `promises_list`, `service_reminder_read`, `developer_services_list`

## 3. Role & Permission Matrix

| Capability | `SUPER_ADMIN` | `ADMIN` | `RM` | `PRIMARY_DEV`/`MAJOR_DEV` | `CUSTOMER` | `auditMode=true` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `r4_foundation:audit_summary` | Yes | Yes | No | No | No | Read OK |
| `r4_foundation:check_service_access` | Yes | Yes | Yes | Yes | Yes | Read OK |
| `overview_summary`, `customers_billing_list`, `receipts_list` | Yes | Yes | No | No | No | Read OK |
| `accounts_list`, `receipt_detail`, `audit_log`, `correction_history` | Yes | Yes | No | No | No | Read OK |
| `list_overdue`, `list_upcoming_renewals`, `promises_list`, `service_reminder_read` | Yes | Yes | Assigned only | No | No | Read OK |
| `customer_ledger`, `package_detail` | Yes | Yes | Assigned (`receipts: []`) | No | Own (`receipts: []`) | Read OK |
| `service_detail` | Yes | Yes | Assigned | Assigned (booleans only) | Own | Read OK |
| `developer_services_list` | Yes | Yes | No | Assigned (booleans only) | No | Read OK |
| Admin writes (accounts, receipts, verify, allocate, corrections, services, packages) | Yes | Yes | No | No | No | Blocked (`403`) |
| `correction_confirm` with `allow_balance_drop=true` | Yes | Blocked (`403`) | No | No | No | Blocked (`403`) |
| `service_promise_set` | Yes | Yes | Assigned only | No | No | Blocked (`403`) |
| `service_mark_live`, `service_resume_live` | No | No | No | Assigned only | No | Blocked (`403`) |

## 4. Security & Integrity Controls

- `service_role` key stays strictly server-side inside `api/crm.mjs`.
- `targetId` / `module` spoofing rejected (`400`) on all three R4 actions.
- Same-origin, cookie session hash (`__Host-da-crm`), 8 KiB body cap, and `v2Available` staging host guard enforced.
- `idempotency_key` (`8..128` chars), `confirmed: true` (`receipt_verify`, `correction_confirm`), `confirmed_pause: true` (`service_hold`), proof URL/storage key sanitization, positive 2-decimal money, and `YYYY-MM-DD` date checks enforced.
- All known `R4_*` / `R4B_*` SQL errors mapped to safe HTTP statuses (`400`/`403`/`404`/`409`) without exposing SQL internals; unknown errors return generic `503`.
- `overview_summary` separates period-based collections from live balances and adds `r4_direct_verified_total` to `crm.r4_canonical_cash_total()` so registered `LEGACY_TX` / `INTAKE_V3` receipts and allocations are never double-counted.

## 5. Verification Results

- **Candidate Migration:** [`supabase/migrations/20261223030000_r4c2_read_aggregates.sql`](supabase/migrations/20261223030000_r4c2_read_aggregates.sql)
  - **SHA-256 (post-fix):** `CE3988E7B560D3D41B9B7B06BA2B7E5A6F134FB093F52BA7390AB9FF630D9ED3`
- **Defect Found & Fixed During Rollback Verification:**
  - `service_reminder_read` returned `NO_ERROR` with `r4_service_id: null` when called by `SUPER_ADMIN` with `{}` instead of rejecting with `22023:INVALID_INPUT`. Fixed in the unapplied candidate SQL (`NULLIF(...)::uuid` + explicit `IS NULL` check).
  - Test fixture note: Initial run also confirmed that canonically registering an existing `₹3,000` `LEGACY_TX` correctly counted it in `unallocated_verified` (`₹4,000 + ₹3,000 = ₹7,000`) while keeping `combined_non_double_counted_total = ₹76,580` (`₹56,580 + ₹20,000`, zero double-counting).
- **Syntax & Mocked API Contract Tests ([`tests/r4c2_api_test.mjs`](tests/r4c2_api_test.mjs)):** `node --check api/crm.mjs` **PASS**, **`12/12 PASS, 0 FAIL`** (audit mode, developer isolation, RM isolation, `allow_balance_drop` `SUPER_ADMIN`-only, `receipt_reject` blocked / `VOID_RECEIPT` forwarded, target spoofing blocked, payload validation, sanitized DB error mapping, customer isolation, receiving account permissions/validation, existing `me` route backward compatibility, RPC key forwarding).
- **Rollback-Only Staging SQL Tests ([`supabase/tests/r4c2_read_aggregates_rollback.sql`](supabase/tests/r4c2_read_aggregates_rollback.sql)) on `kudegfuoyuvneflouozl` (PostgreSQL `17.12`):** **`36/36 PASS, 0 FAIL`** inside a single unconditional `BEGIN; ... ROLLBACK;` transaction (zero `COMMIT`):
  - `SECURITY DEFINER`, `STABLE`, `search_path=""`, `service_role=true`, `anon=false`, `authenticated=false`.
  - Invalid & expired sessions rejected (`42501:SESSION_REQUIRED`).
  - Empty state & baseline canonical cash `₹56,580.00`, `email_dispatch_enabled=false`.
  - Date range validation (`from > to`, `> 366` days rejected with `22023:INVALID_INPUT`).
  - Exact math across all 7 aggregate actions (`overview_summary`, `customers_billing_list`, `receipts_list`, `list_upcoming_renewals`, `promises_list`, `service_reminder_read`, `developer_services_list`), `PENDING` (`₹9,000`) & `VOID` (`₹5,000`) excluded, `R4_DIRECT` (`₹20,000`) counted once, registered legacy (`₹3,000`) NOT double-counted (`combined=₹76,580`).
  - RM assigned-only isolation, `receipts: []` redaction, blocked from admin aggregate views.
  - Developer assigned-only `ACTIVE` service isolation with `leak_keys=0`.
  - Customer blocked (`42501`) from all 7 aggregate views (customer payment portal remains deferred).
  - Audit mode read OK, writes blocked (`42501:FORBIDDEN`).
  - Zero table mutations across all aggregate reads.
  - `service_reminder_read` null ID check passes (`22023:INVALID_INPUT`).

### Post-Rollback Read-Only Staging Evidence (`kudegfuoyuvneflouozl`)
- `has_r4c2_rpc`: **`0`** (did NOT persist)
- `r4_tables`: **`20`**, `r4a_9_hashes_ok`: **`true`**, `r4b_sr_exec=true`, `r4b_anon_exec=false`, `r4b_auth_exec=false`
- `customers`: **`7`**, `projects`: **`7`**, `verified_tx_cnt`: **`10`** (`₹56,580.00`), `pending_corrections`: **`1`**
- `canonical_cash`: **`₹56,580`** (`unlinked_legacy: 9 / ₹53,580`, `intake_verified: 1 / ₹3,000`, `linked_intake_tx_excluded: 1 / ₹3,000`)
- `email_dispatch_enabled`: **`false`**
- `schema_migrations`: `["20261207155607", "20261208151752", "20261209185728", "20261223020000"]` (unchanged)
- Persisted synthetic rows: `r4_services=0`, `r4_receipts=0`, `r4_allocs=0`, `r4_accounts=0`, `synth_profiles=0`, `synth_sessions=0`.

### Atomic Staging Installation & Post-Install Read-Only Evidence (`kudegfuoyuvneflouozl`)
- Installed in one atomic transaction (`BEGIN; SET LOCAL statement_timeout = 30000; <exact 20261223030000_r4c2_read_aggregates.sql> INSERT INTO supabase_migrations.schema_migrations(version, name) VALUES ('20261223030000', 'r4c2_read_aggregates'); COMMIT;`) — exit code `0`.
- `r4c2_count = 1`, `args = p_hash text, p_action text, p_data jsonb`, `secdef = true`, `volatile = s` (`STABLE`), `config = ["search_path=\"\""]`
- `r4c2_sr_exec = true`, `r4c2_anon_exec = false`, `r4c2_auth_exec = false`, `r4c2_all_7_actions_present = true`
- `r4_tables = 20`, `r4a_9_hashes_ok = true`, `r4b_sr_exec = true`, `r4b_anon_exec = false`, `r4b_auth_exec = false`
- `customers = 7`, `projects = 7`, `verified_tx_cnt = 10` (`₹56,580.00`), `pending_corrections = 1`
- `canonical_cash = ₹56,580` (`unlinked_legacy: 9 / ₹53,580`, `intake_verified: 1 / ₹3,000`, `linked_intake_tx_excluded: 1 / ₹3,000`)
- `email_dispatch_enabled = false`
- `schema_migrations`: `20261207155607`, `20261208151752`, `20261209185728`, `20261223020000`, **`20261223030000` (`r4c2_read_aggregates`)**
- Zero synthetic rows persisted: `r4_services=0`, `r4_receipts=0`, `r4_allocs=0`, `r4_accounts=0`, `synth_profiles=0`.

### Staging Deployment & Live HTTP Verification (`328f10b`)
- **Existing Vercel Deployment Reused (no manual deploy run):**
  - Deployment ID: `dpl_5NCUb8GnrHt1eyREcWZNJWckMMiC` (`READY`, `api/crm` `25.21KB` in `icn1`)
  - URL: `https://shambhu-sharma-bfhjhjas4-digital-adbird.vercel.app`
  - Aliases: `https://app.digitaladbird.com`, `https://shambhu-sharma-ecru.vercel.app`, `https://shambhu-sharma-git-main-digital-adbird.vercel.app`
  - Verified Git commit: `328f10bd99a2f61eb20a1eeec72ed9738ea6a7fb` (`main`)
  - Note: Vercel environment label is `production` on the `shambhu-sharma` staging CRM project; required `sensitive` env var names present (`CRM_SUPABASE_URL`, `CRM_SUPABASE_SERVICE_ROLE_KEY`, `CRM_SUPABASE_ANON_KEY`, `CRM_ORIGIN`). Values are write-only/encrypted and were not exposed.
- **Live HTTP Probes on `https://app.digitaladbird.com/api/crm` (`9/9 PASS`):**
  - `GET /api/crm` → `405 {"error":"Method not allowed"}`
  - Wrong `Origin` (`POST`) → `403 {"error":"Origin denied"}`
  - Unauthenticated `me`, `r4_payment_views:overview_summary`, `r4_payments:accounts_list` → `401 {"error":"Login required"}`
  - Invalid 43-char cookie on `r4_payment_views:overview_summary` & `me` → `401 {"error":"Login required"}`
  - Malformed cookie on `r4_payments:customer_ledger` → `401 {"error":"Login required"}`
  - Non-JSON `Content-Type` → `415 {"error":"JSON required"}`
- **Authenticated Live HTTP Tests (`BLOCKED — NOT EXECUTED`):**
  - Staging DB check (counts only, zero PII/hashes read): `active_sessions_total = 1` (`SUPER_ADMIN: 1`). Plaintext session cookies for `SUPER_ADMIN`, `RM`, `PRIMARY_DEV`/`MAJOR_DEV`, `CUSTOMER`, and `auditMode=true` are **not** available locally, and creating permanent test users/sessions is forbidden.
  - Blocked checks: authenticated `overview_summary`, all 7 aggregate actions over HTTP, RM isolation & redaction over HTTP, Developer isolation over HTTP, Customer rejection over HTTP, audit-mode write rejection over HTTP, post-auth target spoofing over HTTP.
- **Live Staging Baseline Confirmed (Read-Only):**
  - `canonical_verified_cash = ₹56,580.00`, `email_dispatch_enabled = false`, `r4_receipts = 0`, `r4_services = 0`.

### Pending / Not Executed (Requires Explicit Approval)
- Authenticated live HTTP end-to-end tests once owner/test session cookies are provided (**BLOCKED**).
- Frontend Option C integration (R4C.3 — **NOT started**).
- Checkpoint edits above are **uncommitted** (awaiting approval before commit/push).
- Existing R4A/R4B migrations untouched; no `supabase db push`, no migration history repair, no storage bucket creation, no email/WhatsApp dispatch, no manual deploy.

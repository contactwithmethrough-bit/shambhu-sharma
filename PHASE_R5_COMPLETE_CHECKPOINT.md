# Digital Adbird CRM — R5 Complete Checkpoint

- **Phase:** **R5 — Unified Customer Workspace, Financial Operations, Developer Handover, Work Progress, Notes & Navigation**
- **Repository:** `C:\DigitalAdbird-App\UI1574_Main` (`main`)
- **Pre-R5 Baseline:** `cd07d232166d207e7cf9d84ae95457b2de19e18a` (backup at `C:\DigitalAdbird-App\R5_PRE_BACKUP_cd07d23.zip`)
- **Staging Supabase Project:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`, PostgreSQL 17.12)
- **Email / WhatsApp External Dispatch:** Remains strictly **OFF (`false`)** (`crm.c61_dispatch_control.enabled = false`)

## 1. Database Migration (Installed on Staging)

- **Migration File:** [`supabase/migrations/20261224010000_r5_unified_operations.sql`](supabase/migrations/20261224010000_r5_unified_operations.sql)
- **SHA-256:** `1151AECCCCD4928995C1E56BCB4E0198AF6063500A55A02510EE8975607519BE`
- **Schema History Version:** `20261224010000` (`r5_unified_operations`)
- **Added / Extended Schema Objects:**
  - `crm.r4_services`: added `original_service_amount` (`NULL` default -> displays `'Not Set'`), `closed_at`, `closed_by`, `closure_reason`, `operational_stop_confirmed`, `waived_remaining_due`, plus `'CLOSED'` (`Permanently Closed`) state constraint.
  - `crm.r4_receipt_details`: added `bank_verified` (defaults `false` on new direct R5 saves unless explicitly checked), `bank_verified_by`, `bank_verified_at`, `receipt_kind`, `notes`.
  - `crm.r4_customer_lifecycle`: tracks clean customer closure without deleting customer rows or history when all services are closed.
  - `crm.r4_payment_refunds` & `crm.r4_refund_allocations`: immutable append-only refund ledger with triggers `crm.r5_refund_guard()` and `crm.r5_refund_alloc_guard()` blocking cumulative over-refunds and enforcing `operational_stop_confirmed` on permanent closure.
  - `crm.r4_campaign_cycles`: service-wise `INITIAL`, `CONTINUATION`, and `FRESH_START` cycles preserving historical `original_live` dates.
  - `crm.r4_service_creatives` & `crm.r4_creative_history`: multiple HTTPS Google Drive creatives/videos with parsed file IDs and approval workflow.
  - `crm.r4_major_work` & `crm.r4_website_links`: Website 5-stage progress + strict Design Approval (`PENDING`, `APPROVED`, `CHANGES_REQUIRED`) + staging/live URL history.
  - `crm.r4_service_notes` & `crm.r4_note_revisions`: role-isolated Developer/RM/Admin notes with edit revision history and attachments.
  - `crm.r4_notifications`: internal in-app notifications with `dedupe_key UNIQUE`.
- **RPC:** `public.da_crm_r5_operations(p_hash, p_action, p_data)` (`SECURITY DEFINER`, `SET search_path = ''`, granted strictly to `service_role`; `anon = false`, `authenticated = false`).
- **Rollback Verification Suite:** [`supabase/tests/r5_unified_operations_rollback.sql`](supabase/tests/r5_unified_operations_rollback.sql) — **PASS (`r5_rollback_ok: true`, `0` SQL errors)**.

## 2. Backend & Storage Integration

- **API Handler:** [`api/crm.mjs`](api/crm.mjs)
- **Routes Added:** `b.action === 'r5'` supporting all R5 read/write actions plus `proof_upload` and `proof_signed_url`.
- **Private Payment Proof Storage:** Private Supabase Storage bucket `r5-payment-proofs` (`public: false`) accessed exclusively server-side via `SUPABASE_SERVICE_ROLE_KEY`; validates JPG/PNG/WebP/PDF (`<= 3 MB`), computes SHA-256 digest, blocks path traversal (`..`), and restricts 120s signed URL generation strictly to `ADMIN` / `SUPER_ADMIN` (never exposed to `RM` or `Developer`).
- **Audit Mode & Role Isolation:** Enforced server-side across all `r5` operations and `customer_workspace` read projections.

## 3. Unified Customer Workspace & UI

- **Changed Frontend Files:** [`crm/index.html`](crm/index.html) (CSP `frame-src https://drive.google.com` & staging storage preview host, cache tags `?v=r5-1`), [`crm/crm.js`](crm/crm.js), [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css), [`crm/smart-workspace.css`](crm/smart-workspace.css).
- **Exact 3-Row Tab Order (Level 2 single-frame navigation):**
  - Row 1: `Overview`, `Customer`, `Payments`
  - Row 2: `Services`, `Assignments`, `Work progress`
  - Row 3: `Tracking & notes`
  - Switching across all 7 tabs stays at Level 2 (no extra history pushes).
- **Level-Based Back Navigation & Media/Form Safety:**
  - `Level 1` (List) <-> `Level 2` (7 Customer Workspace tabs) <-> `Level 3` (Forms/Modals/All Notes/Notifications) <-> `Level 4` (Nested Video Player / Proof Preview / Confirm / Unsaved Prompt).
  - Back closes nested Level 4 first, clears Google Drive video player `iframe[data-r5-video]` `src` cleanly on close, checks dirty form prompts (`Save` / `Discard` / `Continue Editing`), restores list scroll/filters/pagination, and binds Android Capacitor `backButton`.
- **Unified Payments, Services, Assignments, Work Progress & Notes:**
  - Single shared `Add First Payment` / `Add Payment` flow updating balances immediately while labeling `Recorded (Awaiting Bank Check)` honestly vs `Bank Verified`.
  - `Divide Payment`, `Edit`, `Cancel Entry`, `Refund Payment` (`PARTIAL`, `COMPLETE_SERVICE`, `COMPLETE_CUSTOMER` + `Continue` / `On Hold` / `Permanently Closed` + waive balance toggle), and standalone `Permanently Close Service` (`CLOSED`, red styling, stops active work/billing/reminders).
  - Service-wise `Primary` vs `Major` configuration with left-aligned uniform checkboxes, `Not Set` when Original Service Amount is absent (no fake `0%`), single `Save Services`.
  - Single `Assignments` hierarchy (`RM` gold -> `Primary` green -> `Major` rose -> Bulk & individual -> `Continue Existing Campaign` vs `Start Fresh Campaign` -> single `Save Assignments` -> History) with immediate old developer access revocation.
  - Multi-link Google Drive video player modal (`https://drive.google.com/file/d/<id>/preview`), Website 5 stages + Design Approval (`Pending`, `Approved`, `Changes Required`) + URL history, compact green Tracking (`?` formula tooltip + cycle history), compact purple Notes & Coordination + searchable `All Notes History` + In-App Notifications bell (`🔔`).

## 4. Automated Test Results

- **SQL Rollback Suite:** `PASS` (`r5_rollback_ok: true`, `0` SQL errors on `kudegfuoyuvneflouozl`)
- **Staging Atomic Installation & Post-Install Checks:** `PASS` (`r5_installed: true`, `migration_recorded: true`, `anon_exec: false`, `auth_exec: false`, `service_exec: true`, `email_dispatch: false`)
- **`node tests/r4c2_api_test.mjs`:** `12/12 PASS`
- **`node tests/r4c3_check.mjs`:** `9/9 PASS`
- **`node tests/r5_checks.mjs`:** `7/7 PASS` (API roles, Audit Mode, private proof storage, error sanitization, 3-row tab order, Level 3/4 modal stack & video-stop cleanup, pricing `Not Set` rule)
- **Manual Acceptance QA (Light/Dark/Co themes, Mobile Portrait/Landscape, Capacitor Android, Live Role E2E):** **PENDING** owner testing.

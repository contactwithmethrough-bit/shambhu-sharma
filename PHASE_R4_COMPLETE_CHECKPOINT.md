# Digital Adbird CRM — Consolidated R4 Unified Payment & Service-Wise Assignment Checkpoint

- **Baseline Commit:** `c13d50e3314312ddaae27b9a64f2fedd8e85810a` (`c13d50e`)
- **Staging Database:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), PostgreSQL `17.12.0.002`
- **Canonical Verified Cash Baseline:** **`₹56,580`** (`customers=7`, `projects=7`, `verified_tx=10`, `pending_corrections=1`, `email_dispatch_enabled=false`)
- **Architecture:** Single existing `Payment History` / `Payment Overview` / `Customer Payments` / `Customer Assignments` — **zero** standalone `Payment Management` module, **zero** duplicate billing cards or histories.

## 1. Completed Scope (R4C.4 + R4C.5 + R4C.6 + R4D Preparation)

- **Service-Wise Payments (in-place inside existing `Payments` tab):**
  - Reuses original green `.dp-group.sw-current-payment` card design per service (`mountUnifiedPayments` in [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), wired into [`crm/crm.js`](crm/crm.js)).
  - Displays fee, verified received, remaining balance (`white-space: nowrap`), payment status, campaign start, next payment date, `+ Add payment`, `History`, and `⋮` three-dot menu.
  - Shared unified `Add Payment` modal (`receipt_record`) with amount, date, mode, GST treatment/breakdown, receiving account (`accounts_list` / `account_save`), UTR, private proof reference (`SUPABASE_STORAGE` / `DRIVE_LINK` / `EXTERNAL_HTTPS` — never public), remarks, and idempotency key.
  - Multi-service allocation modal (`payment_allocate`) for splitting one verified receipt across same-customer services (blocks over-allocation, shows unallocated credit, zero double-counting).
  - Inline bank verification (`receipt_verify` with confirmation) and audited cancellation (`VOID_RECEIPT` via `correction_request`).
  - Integrated `Payment corrections` (`correction_history`, `correction_confirm`, `correction_reject`).
  - Service `⋮` menu lifecycle: `Service Details & History`, `Payment Promise Date` (`service_promise_set`), `Early-Start Exception` (`service_first_live_approve` / `revoke`), `Hold / Resume` (`service_hold` / `service_resume_authorize`), `Future Fee Change` (`service_schedule_fee_change`), `Receiving Accounts`.
  - Graceful fallback: when a customer has `0` R4 rows yet, existing working legacy cards remain intact with an honest muted note (zero fabricated `₹0` balances).
- **Service-Wise Developer Assignment (in-place inside existing `Manage Project Assignments`):**
  - `mountUnifiedAssignments` preserves customer-level RM assignment and adds individual per-service developer assignment (`assign_developer` — same eligible developer assignable to multiple services, different developers assignable to different services, strict `PRIMARY_DEV`/`MAJOR_DEV` eligibility) plus **bulk service selection + assign** bar.
- **Developer Work Screens (`Primary Project` / `Major Project`):**
  - Non-financial `Assigned Service Eligibility` card (boolean flags only, zero `₹`, bank, UTR, or proof) plus authorized `Mark Live` (`service_mark_live`) / `Resume Live` (`service_resume_live`) actions.
- **Global Theme Preservation & Mobile Fixes:**
  - Light (black text), Dark (white text), and Co (theme-based colours/gradients/glassmorphism) preserved strictly via CRM CSS variables.
  - Co theme phone status-bar contrast fix: dynamic `<meta name="theme-color">` sync (`#0f1d42` Co, `#000000` Dark, `#fafafa` Light) in [`crm/crm-ui1577-contrast.js`](crm/crm-ui1577-contrast.js).
  - Currency wrapping guard (`white-space: nowrap; font-variant-numeric: tabular-nums;`) and mobile floating-nav safe-area clearance (`scroll-padding-bottom` / `padding-bottom`) in [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css).
  - Cache tags bumped to **`?v=r4d-1`** in [`crm/index.html`](crm/index.html).
- **Controlled Demo Data Migration & Rollback Scripts (Ready — Pending Live SQL Execution):**
  - [`supabase/migrations/20261223040000_r4d_demo_data_migration.sql`](supabase/migrations/20261223040000_r4d_demo_data_migration.sql) — idempotent, non-destructive (`ON CONFLICT`, zero drops/deletes), seeds 4 active receiving accounts, migrates customer-level RM assignments, registers verified unlinked `LEGACY_TX` (excluding linked `intake_v3` tx) & verified `INTAKE_V3` receipts without double-counting or auto-splitting ambiguous rows.
  - [`supabase/tests/r4d_demo_migration_rollback.sql`](supabase/tests/r4d_demo_migration_rollback.sql) — rollback-only verification script asserting accounts, zero double-counting, canonical cash total, and `email_dispatch_enabled = false`.

## 2. Automated Test Results

- `node tests/r4c3_check.mjs`: **`9/9 PASS, 0 FAIL`** (`syntax_all_js_files`, `script_defer_order_r4_before_crm`, `cache_version_tags_r4d1`, `single_payment_history_and_original_cards`, `theme_status_bar_currency_and_mobile_clearance`, `unified_r4b_integrity_idempotency_and_audit_mode`, `plain_english_labels_preserved`, `runtime_exports_verified`, `migration_non_destructive_and_idempotent`).
- `node tests/r4c2_api_test.mjs`: **`12/12 PASS, 0 FAIL`** (Audit Mode read/write `403`, developer/RM isolation, Super Admin balance-drop override, `VOID_RECEIPT`, spoofing, payload validation, sanitized errors, customer rules, receiving accounts, backward compatibility, RPC contract keys).
- `node --check api/crm.mjs`: **PASS**.

## 3. Remaining Manual Steps & Blockers

1. **Live Staging SQL Execution (Blocker in local shell):** No `DATABASE_URL`, `supabase` CLI, or `pg` driver is present locally. Execute [`supabase/tests/r4d_demo_migration_rollback.sql`](supabase/tests/r4d_demo_migration_rollback.sql) first in Supabase SQL Editor (`kudegfuoyuvneflouozl`), confirm canonical cash = `₹56,580` and `email_dispatch_enabled = false`, then apply [`supabase/migrations/20261223040000_r4d_demo_data_migration.sql`](supabase/migrations/20261223040000_r4d_demo_data_migration.sql) atomically and record `20261223040000` in `supabase_migrations.schema_migrations`.
2. **Legacy parallel write retirement:** Intentionally kept active until step 1 is applied & reconciled on staging.
3. **Manual Authenticated Acceptance Testing:** Pending owner + ChatGPT walkthrough across `SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, `Audit Mode`, `360px`/`390px`/`430px`/landscape/desktop, and `Co`/`Dark`/`Light` themes.
4. **Email Dispatch:** Remains **OFF** (`false`).

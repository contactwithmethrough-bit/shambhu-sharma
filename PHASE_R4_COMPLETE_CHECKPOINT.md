# Digital Adbird CRM — Consolidated R4 Unified Payment & Service-Wise Assignment Checkpoint

- **Status:** **PERMANENTLY INSTALLED & RECONCILED ON STAGING `kudegfuoyuvneflouozl`** (`20261223040000_r4d_demo_data_migration`, actor `25480057-1ac9-4d7f-b4be-a350904720ee`, `schema_migrations` updated). UI deployed at `8cea31f` / `https://app.digitaladbird.com/crm/index.html`. Manual live CRM panel-wise testing remains **PENDING**.
- **Vercel Deployment:** `dpl_ARcCWNkYJAM3NgsRgMkYWqTmEQvY` (`READY`, `target: production`, `branch: main`)
- **Live CRM URL:** https://app.digitaladbird.com/crm/index.html
- **Live Asset Probes (`?v=r4d-1`, all HTTP `200`):** `/crm/index.html` (`hasTags=true`), `/crm/r4-payment-panel.js?v=r4d-1` (`79493` bytes, `hasUnified=true`), `/crm/crm.js?v=r4d-1` (`365450` bytes), `/crm/r4-payment-panel.css?v=r4d-1` (`18087` bytes), `/crm/crm-ui1577-contrast.js?v=r4d-1` (`12018` bytes, `hasThemeColor=true`).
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
- **Controlled Demo Data Migration & Rollback Scripts (FINAL ROLLBACK TEST PASSED — Pending Permanent Install):**
  - **Final Rollback Test Passed (`23 Dec 2026` on `kudegfuoyuvneflouozl`, explicit actor `25480057-1ac9-4d7f-b4be-a350904720ee`, `0` SQL execution errors):** `Accounts=4`, `Customer RM=5`, `Services=10` (`Needs review=1`), `Packages=7`, `Periods=8`, `Verified receipts=10`, `Verified total=₹56,580`, `Allocations=5`, `Allocated total=₹22,500`, `Unallocated total=₹34,080`, `Developer assignments=3`.
  - Targeted pre-install fixes verified in rollback run:
    1. **Assignment vs Work-Start Separation:** `crm.r4_assignment_advance_guard()` enforces `state='ACTIVE'`, `PRIMARY_DEV`↔`PRIMARY`/`MAJOR_DEV`↔`MAJOR` category match, and `crm.roles` membership without blocking assignment on `received <= 0`, while `crm.r4_require_service_live()`, `service_mark_live`, `service_resume_authorize`, and `developer_services_list` keep Live/work-start permission strictly gated on verified payment or Admin early-start exception.
    2. **Explicit Authorized Actor Only:** Failed closed unless `adbird.r4d_migration_actor` is explicitly set to an active `SUPER_ADMIN` UUID (`25480057-1ac9-4d7f-b4be-a350904720ee`).
  - [`supabase/migrations/20261223040000_r4d_demo_data_migration.sql`](supabase/migrations/20261223040000_r4d_demo_data_migration.sql) (`SHA-256: 9FFA7AF542FC0653C6D5BD58D8317932EDC090E0F8FC52C361BCC655890ECFDD`)
  - [`supabase/tests/r4d_demo_migration_rollback.sql`](supabase/tests/r4d_demo_migration_rollback.sql) (`SHA-256: F64882E169C0C1D3004B2B9D0BB0CEDF95985AC6E7DEE923264CBBBCB8937655`)
  - [`supabase/tests/r4d_post_migration_reconciliation.sql`](supabase/tests/r4d_post_migration_reconciliation.sql) (`SHA-256: DD3E836678A4705A984F23A55459FDC01B93772B87B089314B0D39BB551CEBB5`)

## 2. Automated Test Results

- `node tests/r4c3_check.mjs`: **`9/9 PASS, 0 FAIL`** (`syntax_all_js_files`, `script_defer_order_r4_before_crm`, `cache_version_tags_r4d1`, `single_payment_history_and_original_cards`, `theme_status_bar_currency_and_mobile_clearance`, `unified_r4b_integrity_idempotency_and_audit_mode`, `plain_english_labels_preserved`, `runtime_exports_verified`, `migration_non_destructive_and_idempotent`).
- `node tests/r4c2_api_test.mjs`: **`12/12 PASS, 0 FAIL`** (Audit Mode read/write `403`, developer/RM isolation, Super Admin balance-drop override, `VOID_RECEIPT`, spoofing, payload validation, sanitized errors, customer rules, receiving accounts, backward compatibility, RPC contract keys).
- `node --check api/crm.mjs`: **PASS**.

## 3. Permanent Staging Installation & Reconciliation Results (`kudegfuoyuvneflouozl`)

- **Pre-Flight (passed before install):** `r4_services=0`, `r4_receipts=0`, `r4_assignments=0`, original `guard_md5=7127da0228e44456ebc800039241b8ec`, `r4d_recorded=false`, `actor_valid=true`, `canonical_cash=56580.00`, `active_legacy_services=10`, `email_dispatch=false`.
- **Final Rollback Test:** `PASS` (`0` errors, twice-run idempotency verified, post-rollback R4 counts returned to `0` & `guard_md5=7127da0228e44456ebc800039241b8ec` unchanged).
- **Atomic Install + Pre-Commit Assertions + History (`20261223040000`):** `PASS` (`0` errors).
  - `r4_accounts = 4`, `r4_customer_rm = 5`, `r4_services = 10` (`NEEDS_REVIEW = 1`: `SV-1083`), `r4_packages = 7`, `r4_periods = 8`
  - `r4_verified_receipts = 10`, **`r4_verified_total = ₹56,580.00`**
  - `r4_allocations = 5` (**`₹22,500.00`**), `r4_unallocated = 5` receipts (**`₹34,080.00`**) → `₹22,500 + ₹34,080 = ₹56,580.00` exact!
  - `r4_dev_assignments = 3` (`SV-1082` `advance_verified=false` proving assignment independent of payment; `SV-1086` & `SV-1087` `advance_verified=true`).
  - Updated assignment guard MD5: `fa19f9fc7d0eea4cdb7d90620f5b0f92` (`crm.r4_require_service_live()` work-start payment gate preserved).
  - `email_dispatch_enabled = false`.
- **Unresolved Mappings Preserved for Manual Admin Review:**
  - `SV-1083` (`Meta Ads`, `PRIMARY`, `OTHER`, `agreed_amount=NULL`, `NEEDS_REVIEW`, linked legacy assignment `Test Developer`).
  - `5` unallocated verified receipts (`₹7,080`, `₹15,000`, `₹3,000` legacy + `₹3,000` intake_v3 + `₹6,000` legacy blocked by `PENDING` correction).
  - `2` multi-service sibling developer assignments (`jaynal mallita` on `e4d5406e-14fd-4647-acea-c936e7c34449` & `aa28eb92-2370-44cc-a12e-f90c1589c246`, `2` candidate services each).
- **Live CRM Panel-Wise Testing Requirements (PENDING):** Manual acceptance testing by owner + ChatGPT across `SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, `Audit Mode`, `360px`/`390px`/`430px`/landscape/desktop, and `Co`/`Dark`/`Light` themes.

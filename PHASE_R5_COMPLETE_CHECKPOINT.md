# Digital Adbird CRM — R5 Complete Checkpoint

- **Phase:** **R5 / R5.1 — Unified Customer Workspace, Financial Operations, Developer Handover, Work Progress, Notes & Navigation**
- **Repository:** `C:\DigitalAdbird-App\UI1574_Main` (`main`)
- **Pre-R5 / Pre-R5.1 Backups:** `C:\DigitalAdbird-App\R5_PRE_BACKUP_cd07d23.zip` (`cd07d23`), `C:\DigitalAdbird-App\R51_PRE_BACKUP_cur.zip` (`ce7acdb` over `03eccf6`)
- **Staging Supabase Project:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`, PostgreSQL 17.12)
- **Email / WhatsApp External Dispatch:** Remains strictly **OFF (`false`)** (`crm.c61_dispatch_control.enabled = false`)

## 1. Database Migrations (Installed on Staging)

- **R5 Migration File:** [`supabase/migrations/20261224010000_r5_unified_operations.sql`](supabase/migrations/20261224010000_r5_unified_operations.sql) (`20261224010000`, SHA-256 `1151AECCCCD4928995C1E56BCB4E0198AF6063500A55A02510EE8975607519BE`)
- **R5.1 Additive Operations Migration:** [`supabase/migrations/20261224020000_r51_complete_operations.sql`](supabase/migrations/20261224020000_r51_complete_operations.sql) (`20261224020000`, SHA-256 `E35BBEF12092A29E7F77B5DD02CC650BA5D1BB32701D1717D90563950C50B1EC`)
  - Added read actions `accounts_public`, `developer_dashboard`, `rm_dashboard`.
  - Added atomic `payment_redistribute` (adjust split across active services without double-counting receipts or reallocating refunded cash).
  - Added `primary_work_save`, `creative_edit`, RM/Admin `creative_approve`, refund `refund_proof_*` evidence fields & validation, and enriched `customer_workspace` with `customer_rm_history`, `service_assignments`, campaign table metrics (`crm.campaigns` / `weekly_campaign_reports` / `monthly_campaign_reports`), and `notifications_list`.
- **R5.1 Rollback Verification Suite:** [`supabase/tests/r51_complete_rollback.sql`](supabase/tests/r51_complete_rollback.sql) — **PASS (`r51_rollback_ok: true`, `0` SQL errors)**.

## 2. Backend & Storage Integration

- **API Handler:** [`api/crm.mjs`](api/crm.mjs)
- **Routes Added:** `b.action === 'r5'` supporting all R5 & R5.1 operations (`accounts_public`, `developer_dashboard`, `rm_dashboard`, `payment_redistribute`, `primary_work_save`, `creative_edit`, `creative_approve`, `refund_save` w/ proof & `operational_stop_confirmed`, `proof_upload`, `proof_signed_url`).
- **Role Security Hardening:**
  - `accounts_public` & `proof_signed_url` restricted strictly to `ADMIN` / `SUPER_ADMIN` (`Developer` & `RM` denied `403`).
  - `creative_approve` restricted strictly to `ADMIN` / `SUPER_ADMIN` / `RM` (`Developer` denied `403`).
  - `developer_dashboard` excludes all service fees, discounts, receipts, UTRs, and bank accounts.
  - `auditMode === true` allowed on R5 read ops only and returns `403` on all R5 writes.

## 3. Complete R5.1 Frontend Fixes Over Previous Incomplete `03eccf6` Deployment

- **Changed Frontend Files:** [`crm/index.html`](crm/index.html) (cache tags bumped to `?v=r51-1`), [`crm/crm.js`](crm/crm.js), [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css), [`crm/smart-workspace.css`](crm/smart-workspace.css).
- **Overview (`mountR5Overview`):** Renders `PRIMARY — MONTH X` summary + individual `META ADS` / `GOOGLE ADS` / etc. cards + `MAJOR SERVICES` cards when present + Gross/Refunded/Net when refunds exist; removed duplicate `Recent payments` (`sw-recent`), legacy `Advance Allocation`, `Payment Corrections`, and `Receiving Accounts` from customer workspace.
- **Navigation (`drawDetail` / `openDetail`):** Fixed tab persistence at Level 2 (`navEnter(base, ...)`) so switching across the 7 tabs (`Overview | Customer | Payments` / `Services | Assignments | Work Progress` / `Tracking & Notes`) never pushes extra Level-3 history entries.
- **Customer Assignments:** Replaced legacy `<details>Manage Project Assignments</details>` & legacy `PRIMARY_DEV`/`MAJOR_DEV`/`RM` dropdown forms cleanly with `.r5-assignments-host` rendering expandable RM + Dev cards, `Manage Assignments`, `Continue Existing Campaign` vs `Start Fresh Campaign` (with Start Date input), and `Remove Assignment`.
- **Payments, Proofs & Refunds:** `createProofInput` provides client-side thumbnail preview + remove before upload to private `r5-payment-proofs` bucket; `Divide Payment` & `Adjust Split` (`payment_redistribute`); `Refund Payment` supports `Partial`, `Complete Service`, and `Complete Customer` with `Refund Account`, `Refund Proof`, explicit waive/keep due, mandatory operational-stop checkbox, red permanent-closure styling, and internal notifications; consolidated Customer / Category / Service `History` modals.
- **Role Dashboards:** Wired `mountRoleServiceDashboard` (`PRIMARY_DEV` / `MAJOR_DEV`) and `mountRmDashboard` (`RM`) inside `drawList`.

## 4. Automated Test & Staging Integrity Results

- **SQL Rollback Suites:** `r5_unified_operations_rollback.sql` PASS (`0` errors); `r51_complete_rollback.sql` PASS (`r51_rollback_ok: true`, `0` SQL errors).
- **Staging Baseline Read-Only Verification (`kudegfuoyuvneflouozl`):** `r4_services=10`, `verified_receipts=10`, `verified_cash=₹56,580.00`, `allocations=5`, `refunds=0`, `dev_assignments=3`, `rm_assignments=5`, `receiving_accounts=4`, `r51_migration=1`, `da_crm_r5_operations` `SECURITY DEFINER`, `c61_dispatch_control.enabled=false`.
- **Syntax Checks:** `node --check api/crm.mjs`, `crm/crm.js`, `crm/r4-payment-panel.js` — **PASS**.
- **`node tests/r4c2_api_test.mjs`:** **12/12 PASS** (`0` failed).
- **`node tests/r4c3_check.mjs`:** **9/9 PASS** (`0` failed).
- **`node tests/r5_checks.mjs`:** **9/9 PASS** (`0` failed — covering auth, roles, `accounts_public` dev denial, `creative_approve` RM+Admin/dev denial, `payment_redistribute`, `refund_save`, `proof_upload`/`proof_signed_url`, Audit Mode `403`, error sanitization, 3-row tab order, Level-4 video player stop-on-Back, `PRIMARY — MONTH 1` Overview runtime render, zero financial exposure in Developer dashboard).
- **Manual Live Browser & Mobile/Capacitor QA:** **PENDING** owner verification on `https://app.digitaladbird.com/crm/index.html`.

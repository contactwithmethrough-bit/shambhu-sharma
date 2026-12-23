# Digital Adbird CRM — R5.2 UI Restoration, Theme Compliance & Workflow Integration Checkpoint

- **Phase:** **R5.2 — Original UI Restoration, Theme Compliance and Safe Feature Integration**
- **Repository:** `C:\DigitalAdbird-App\UI1574_Main` (`main`)
- **Pre-R5.2 Baseline:** `1a025378a34d29cbdc36ffbf51aa3aaf1c1b9f78` (Backup: `C:\DigitalAdbird-App\R52_PRE_BACKUP_1a02537.zip`)
- **Historical UI / Schema Reference Commits Verified:**
  - `c13d50e3314312ddaae27b9a64f2fedd8e85810a` (R4C.3.3 original CRM design reference)
  - `cd07d232166d207e7cf9d84ae95457b2de19e18a` (R4D completed baseline)
  - `03eccf610a36fea2d19e70dbe5e98db24d7ca910` (Initial R5 implementation)
  - `558e94733f7979f9f2b95e6f2f286f0570b1b81f` (R5.1 implementation)
  - `1a025378a34d29cbdc36ffbf51aa3aaf1c1b9f78` (R5.1.1 integration fixes)
- **Staging Supabase Project:** `kudegfuoyuvneflouozl` (PostgreSQL 17.12, no new schema migrations added)
- **External Email / WhatsApp Dispatch:** Strictly **OFF (`false`)**

---

## 1. Original UI Components Restored & R5 Features Retained

1. **Global Theme Tokens, Modals & Form Controls ([`crm/r4-payment-panel.css`](crm/r4-payment-panel.css)):**
   - Added theme-scoped `--r5-panel`, `--r5-field`, `--r5-ink`, `--r5-muted`, `--r5-edge`, `--r5-gold-*`, `--r5-green-*`, `--r5-purple-*`, `--r5-blue-*` on `:root` (`light`, `dark`, `co`) matching `smart-workspace.css` (`--pv3-*` / `--cp-*`) so `<dialog class="r4c3-dialog">` outside `#coreBody` inherits exact Light/Dark/Co parity.
   - Fixed global `crm.css` (`color: white` + tall inputs) leakage inside `.r4c3-dialog`, `.r4u-alloc-box`, `.r5-assign-card`, `.r5-services-card`, `<select>`, `<option>`, and checkboxes (`18px x 18px` strict size).
   - Replaced raw `<input type="file">` bar with compact `"Choose Screenshot / File"` button + preview + remove action.
2. **Overview & Payments Restoration ([`crm/r4-payment-panel.js`](crm/r4-payment-panel.js)):**
   - Wrapped Overview inside `#overviewLedger.pv2` so `.dp-group.sw-current-payment`, `.dp-kpi`, `.dp-paid`, `.dp-due`, and `.pv2-controls` reuse authentic CRM card borders, backgrounds, typography, and shadows across all themes.
   - Wrapped individual receipts inside styled `.r5-receipt-card` cards with clear metadata, verification badge, Proof modal access, and compact actions (`Divide Payment`, `Adjust Split`, `Confirm Bank`, `Edit`, `Refund`, `Cancel Entry`).
   - Removed redundant customer-level billing combination dropdown in `Add First Payment`; preserved per-service configuration & `Not Set` original-amount handling.
3. **Customer Details ([`crm/crm.js`](crm/crm.js), [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css)):**
   - Grouped `Delete customer`, `Customer login & leads mode`, and `Lead management source` inside `.actions.d-actions` so buttons wrap with clean gaps and full-width mobile rows prevent awkward email wrapping.
   - Wired explicit cache clear (`wsCache`, `da88Clear`, `da89Clear`) on clicking project `Refresh` (`[data-refresh]`).
4. **Services & Assignments ([`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css)):**
   - Selected Services use native `.cp-card` (`data-cp-tone="mint"` / `"rose"`); Add/Update selector aligns checkboxes (`18x18`), service names, status badges, and chevron cleanly.
   - Assignments render Golden RM (`tone-gold`), Green Primary Dev (`tone-green`), Purple Major Dev (`tone-purple`) expandable cards with zero badge overflow, readable dropdowns, `Change Developer`, `Remove Assignment`, `Assignment History`, expandable Bulk Assign, conditional `Fresh Campaign Start Date`, and single `Save Assignments`.
5. **Original Work Progress & DA-1006 Operational Restoration (§14, §15, §19):**
   - Preserved original `crm.js` Work Progress platform cards (`Google Ads Workspace` Gold, `Meta Ads Workspace` Blue, `Major` Purple) and existing dropdown controls (including `META ADS IS LIVE`) instead of deleting/replacing `workHost` with generic Stage dropdowns.
   - Added `isServiceLiveTruth()` and `serviceStartDateTruth()` checking `original_live`, `primary_work_stage`, `campaigns.status = 'LIVE'`, `campaigns.first_live_at`, `p.primary.meta_status`, and `p.primary.google_status` without inventing dates.
   - For staging diagnostic customer **DA-1006** (`asish yadav`): Overview and Payments clearly distinguish **Customer Verified Receipts (`₹22,080`)**, **Allocated to Services (`₹0`)**, and **Unallocated / Undivided (`₹22,080`)** without auto-splitting; Work Progress accurately reflects **`LIVE` Meta Ads (`04-12-2026`, Daily Budget `₹200`)** alongside `Pending` Google Ads (`Live: 1`).
6. **Single-Header Tracking & Notes (§16):**
   - Replaced duplicate legacy/new headers cleanly inside original `[data-cp-group="tracking"]` & `[data-cp-group="notes"]` panels so Green `Project Tracking` and Purple `Project Notes & Coordination` (`Developer Notes` Purple + `RM Notes` Gold + searchable date-grouped `All Notes History`) appear once without duplication.

---

## 2. Verification Evidence

- **`node --check` (`crm/crm.js`, `crm/r4-payment-panel.js`, `api/crm.mjs`):** `PASS`
- **`git diff --check`:** `PASS`
- **`node tests/r4c2_api_test.mjs`:** **12/12 PASS**
- **`node tests/r4c3_check.mjs`:** **9/9 PASS** (`?v=r52-1` verified)
- **`node tests/r5_checks.mjs`:** **9/9 PASS**
- **Real Headless Microsoft Edge CDP E2E (`e2e_edge_verify.mjs`):** **PASS (`0` console errors, `0` uncaught exceptions)** verifying:
  - DA-1006 across all 7 tabs (`Overview`, `Customer`, `Payments`, `Services`, `Assignments`, `Work progress`, `Tracking & notes`),
  - Light / Dark / Co computed surface & dropdown contrast, `<= 22px` checkbox bounds, assignment badge bounds, non-duplicate Tracking & Notes headers, video modal playback stop on Back, Retry recovery on simulated outage, `390x844` mobile portrait / `844x390` landscape / `1280x900` desktop zero horizontal overflow,
  - `PRIMARY_DEV` dashboard zero financial exposure, `RM` `Monthly Primary Projects` dashboard, and `Audit Mode` read-only control enforcement.
- **Staging Read-Only Financial Reconciliation (`kudegfuoyuvneflouozl`):** Verified canonical cash remains **`₹56,580.00`** (`10` verified receipts, `10` services, `0` refunds, `c61_dispatch_control.enabled = false`).
- **Pending Manual Owner Acceptance:** Physical mobile Android Capacitor & live authenticated session visual QA on https://app.digitaladbird.com/crm/index.html.

---

## 3. Rollback Instructions

- **Frontend / API Revert:** Restore pre-R5.2 archive from `C:\DigitalAdbird-App\R52_PRE_BACKUP_1a02537.zip` or create a new revert commit over the R5.2 commit without rewriting shared `main` history.
- **Database:** Zero database schema changes were introduced in R5.2 (`20261224010000` and `20261224020000` remain intact).

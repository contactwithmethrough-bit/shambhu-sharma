# Digital Adbird CRM — R4 Unified Payment System Architecture Revision

- **Baseline Git HEAD:** `b3156bdfac3efcfd6cd2b2f0b585cf65d3642909` (`b3156bd`, R4C.3.1 deployed on Vercel `dpl_HjH7NS7ZFKzJ2FP1LXwJzyxCASQd`)
- **Target Staging Database:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), PostgreSQL `17.12.0.002`
- **Status:** **PLANNING ONLY — Awaiting explicit owner approval before implementation.** No code, DB, migration, commit, push, or deployment changes made.
- **Owner Final Decision:** **"Single existing Payment History module. Original CRM design retained. R4 features integrated in place. No separate Payment Management module."** Because all existing customer/payment records are demo/test data, Digital Adbird CRM will upgrade the original existing `Payment History` and payment workflow in place on top of the authoritative R4A/R4B engine rather than maintaining parallel legacy/R4 systems or a separate `Payment Management` module.
- **R4C.3.3 Status:** **Implemented locally (uncommitted)** — restored simple `Payment History` (no duplicate top-level tabs), removed `.r4c3-mount` outside `Payments`, preserved original `sw-current-payment` cards & `Manage Project Assignments`, enforced Mandatory Global Theme Preservation Rule, bumped `?v=r4c33-1` — see [`PHASE_R4C33_CUSTOMER_WORKSPACE_CHECKPOINT.md`](PHASE_R4C33_CUSTOMER_WORKSPACE_CHECKPOINT.md) (`10/10` checks PASS). Final 4-screen architecture: `Payment Overview` (business summary) · `Payment History` (original list/search/filters) · `Customer Payments` (all customer billing/payment ops) · `Customer Assignments` (service-wise dev assignment).

---

## 1. Current Payment Architecture & Dependency Audit (Read-Only)

### A. Parallel Backend Paths Currently Active in [`api/crm.mjs`](api/crm.mjs)

| Surface / RPC | Lines in `api/crm.mjs` | Current Responsibility |
| --- | --- | --- |
| `da_crm_core` (`payment_add`, `payment_log`, etc.) | `289`, core dispatch | Legacy category-level (`PRIMARY`/`MAJOR`) periods, payments, action logs |
| `da_crm_intake_v3` (`intake_v3`) | `125`, `483–495`, `558` | Onboarding advance-first receipts (`DRAFT` projects) |
| `da_crm_payment_planner` (`payment_planner`) | `458–468` | Reminder preferences (`paused`, offsets, channel) per `project + scope + kind` |
| `da_crm_payment_correction` (`payment_correction`) | `121`, `470–481` | Legacy correction workflow (`request`/`confirm`/`reject`/`history`) |
| `da_crm_r4_foundation` (`r4_foundation`) | `134`, `335–347` | R4A audit summary & service access check (`service_role` only) |
| `da_crm_r4_payments` (`r4_payments`) | `134`, `376–456` | Authoritative R4B payment engine (`receipt_record`, `receipt_verify`, `payment_allocate`, `correction_*`, `assign_developer`, `rm_set`, `service_*`, `package_*`, `period_*`, `installment_define`, `service_promise_set`, `account_save`) |
| `da_crm_r4_payment_views` (`r4_payment_views`) | `134`, `348–374` | Read-only aggregates (`overview_summary`, `customers_billing_list`, `list_upcoming_renewals`, `promises_list`, `receipts_list`, `developer_services_list`) |

### B. Frontend Payment & Project Dependencies in [`crm/crm.js`](crm/crm.js) & [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js)

| Domain | Current File & Lines | Dependency Notes |
| --- | --- | --- |
| Customer onboarding payments (`intake_v3`) | `crm/crm.js` `1177`, `1269`, `1399`, `1419–1426`, `1761–1762` | Controls `DRAFT` advance receipt checks (`intakeEnabled`, `intakeVerified`, `intakePanel`) |
| Existing payment history & verification | `crm/crm.js` `1591` (`renderV2Payments`), `1686` (`payment_log`), `1695` (`payment_add`), `2224–2280` (`periodTotals`, `paymentHero`, `openPaymentOverview`) | Legacy category-level payment modal & cards; separate from `r4-payment-panel.js` |
| Monthly billing | `crm/crm.js` `1531`, `1591`, `2224`; `supabase/migrations/20261221175332_payment_v2_foundation.sql` | Generates category-level `periods` (`PRIMARY`/`MAJOR`); R4 replaces with frozen `crm.r4_billing_periods` |
| Primary & Major projects | `crm/crm.js` `1323` (`compactProjectWorkspace`), `2438` (`openCustomerWorkspace`) | Project assignments & billing still keyed by `PRIMARY`/`MAJOR` instead of `r4_service_id` |
| Developer work eligibility & activation | `crm/crm.js` `854`, `1177`, `1838`; R4A `crm.r4_assignment_advance_guard()`, `crm.r4_require_service_live()` | Legacy uses project-level advance gate; R4 enforces per-`r4_service_id` advance + Live gate |
| Payment Planner (reminders) | `crm/crm.js` `93`, `307`, `717`, `1732–1734` | Persists reminder preferences per `project + scope + kind`; can be re-keyed/upgraded to `r4_service_reminders` |
| Reports & dashboard calculations | `crm/crm.js` `1832–1854`, `2224`, `2322` (`collectionTrend`), `2465` (`continuityRows`) | Uses legacy `periods`/verified tx; must switch to R4 aggregates to prevent double-counting |
| Payment corrections | `crm/crm.js` `1608–1640` (`correction`, `correctionHistory`) | Legacy `payment_correction` modal vs. R4B `crm.r4_payment_corrections` (`EDIT_METADATA`, `EDIT_AMOUNT_DATE`, `VOID_RECEIPT`, `REVERSE_ALLOCATION`, `REALLOCATE`) |
| RM & Developer permissions | `crm/crm.js` `853–854`, `2434`; R4B `da_crm_r4_payments` | R4B enforces common RM (`receipts: []` redacted) and per-service dev (zero financial fields) server-side |

### C. Current Staging Data Snapshot (`kudegfuoyuvneflouozl`)
- Legacy demo tables: `customers=7`, `active_projects=7`, `legacy_active_services=10`, `legacy_active_assignments=11`, `verified_tx=10` (`₹56,580`), `void_tx=2`, `intake_verified=1` (`₹3,000`), `pending_corrections=1`.
- R4 tables (`20` private `crm.r4_*` tables): **`0` rows** across all tables.
- Email dispatch: **`false`**.

---

## 2. Retain, Upgrade, or Retire Matrix

| Existing Feature | Action | Target in Unified R4 System |
| --- | --- | --- |
| R4A foundation (`12` tables, `8` triggers, `da_crm_r4_foundation`) | **RETAIN** | Authoritative billing & integrity layer |
| R4B payment engine (`8` tables, `4` triggers, `da_crm_r4_payments`) | **RETAIN** | Single authoritative receipt, allocation, correction, lifecycle engine |
| R4C.2 read aggregates (`da_crm_r4_payment_views`) | **RETAIN** | Single read-aggregation layer (no duplicate receipt math) |
| Central `Payment Management` workspace (`r4-payment-panel.js`) | **UPGRADE** | Administrative hub; clean user-facing labels + full R4 write flows |
| Existing `Add Payment` form (`crm/crm.js:1695`) | **UPGRADE → REPLACE** | One reusable R4 `Record Payment` form (service, receiving account, GST, purpose, proof, multi-service allocation) shared by Customer Details & Central Payment Management |
| Existing `Payment History` (`crm/crm.js:1591`, `2434`) | **UPGRADE → REPLACE** | Single unified receipt & allocation history |
| Customer Details `Payments` workspace (`crm/crm.js:1531`, `1591`) | **UPGRADE → REPLACE** | Replace separate legacy billing cards + appended R4 box with one integrated `Service-Wise Billing` workspace |
| Existing `Payment Corrections` (`crm/crm.js:1608–1640`) | **UPGRADE → REPLACE** | Single R4B correction workflow (including `VOID_RECEIPT` for rejected pending receipts) |
| Customer Onboarding Advance (`intake_v3`) | **UPGRADE → REPLACE** | Route new onboarding advance receipts directly into R4B `receipt_record` / `receipt_verify` / `payment_allocate` |
| Payment Planner (`payment_planner`) | **UPGRADE** | Preserve reminder UX; wire to `crm.r4_service_reminders` (email dispatch remains OFF) |
| Developer Assignment (`PRIMARY_DEV`/`MAJOR_DEV` dropdowns) | **UPGRADE** | Independent per-service assignment/reassignment backed by `crm.r4_service_assignments` |
| Legacy `payment_add` / `payment_v2` / `intake_v3` write paths | **RETIRE (in R4D)** | Read-only archive after verified R4C.4/R4C.5 replacements & demo migration |
| Technical UI filters (`R4 Direct`, `Legacy Tx`, `Intake V3`) | **REMOVE FROM NORMAL UI** | Keep internal `source_type` enum intact in DB/API for audit provenance |

---

## 3. Simplified User-Facing Terminology (UI Labels Only)

Backend enum values (`VERIFIED`, `PENDING`, `VOID`, `R4_DIRECT`, `LEGACY_TX`, `INTAKE_V3`, etc.) remain **unchanged** for integrity and audit provenance. Only user-facing labels in `crm/r4-payment-panel.js` (`153` matches identified) and `crm/crm.js` change:

| Current UI Label | Approved User-Facing Label |
| --- | --- |
| `All verification` | **All Payment Status** |
| `Verified` | **Verified Payment** |
| `Pending` | **Pending Verification** |
| `Void` | **Cancelled Entry** |
| `Canonical Cash Reconciliation (No Double-Counting)` | **Total Payment Summary** |
| `Canonical Total` | **Total Verified Collection** |
| `Unallocated Only` | **Unassigned Payments Only** |
| `Unallocated Verified` | **Payments Awaiting Allocation** |
| `R4 Direct` / `Legacy Tx` / `Intake V3` source filter chips | **Removed** from normal UI (after confirming no operational need) |
| `R4`, `V3`, `legacy`, `canonical`, phase labels | **Removed** from normal CRM screens & empty states |

---

## 4. Manual Testing Findings & UI Improvements (Queued for R4C.3.2)

- **Horizontal swipeable tabs (mobile portrait):** Smooth `overflow-x: auto`, momentum scrolling, auto-scroll active tab into view (`scrollIntoView({ inline: 'center', block: 'nearest' })`).
- **Desktop mouse drag scrolling on tabs:** Pointer drag support with `user-select: none` while dragging (no accidental text selection) and click suppression on drag end.
- **Compact `Refresh` button on mobile:** Smaller padding/height, icon-aligned inside header row.
- **Tighter vertical spacing:** Reduce excess gap/padding above tabs and between cards.
- **Floating nav overlap guard:** Add safe bottom clearance so floating CRM controls never overlap payment tables/cards.
- **Theme contrast:** Verify crisp readability in `Co`, `Dark`, and `Light` themes; preserve currently working **landscape** layout and compact centered KPI cards.
- **Honest empty states:** Never show misleading `₹0` outstanding balances before billing data is initialized; remove wording that falsely implies legacy payments appear in the new Payment History.

---

## 5. Exact Files & Database Objects Affected (Planned — Not Yet Modified)

- **Frontend:** `crm/index.html` (asset version tags), `crm/r4-payment-panel.js` (labels, drag/swipe tabs, unified forms/modals in later phases), `crm/r4-payment-panel.css` (compact mobile layout, Refresh button, bottom clearance, Co/Dark/Light contrast), `crm/crm.js` (replace legacy `renderV2Payments`, `intakePanel`, `correction`, `payment_add` entry points with shared R4 workspace in R4C.3.2–R4C.5).
- **Backend API:** `api/crm.mjs` (proof upload signing in R4C.4, retire legacy write routes only in R4D).
- **Database Objects:**
  - *Retained untouched:* `20` `crm.r4_*` tables, `12` triggers, `public.da_crm_r4_foundation`, `public.da_crm_r4_payments`, `public.da_crm_r4_payment_views`.
  - *Future additive only (as needed & approved):* private Storage bucket + metadata check for payment proof (R4C.4); demo-data migration script & ambiguous-allocation review queue (R4D).
  - *Retired only after explicit R4D approval:* legacy write triggers/paths (data archived/backed up, never silently dropped).

---

## 6. Revised Implementation Sequence

1. **R4C.3.2 — Unified Payment UI Cleanup & Terminology**
   - Apply approved plain-English labels (keep backend enums intact).
   - Remove unnecessary source filter chips & misleading empty-state text.
   - Implement mobile horizontal swipe + auto-scroll active tab + desktop mouse-drag tab strip (no text selection).
   - Compact mobile `Refresh`, tighter vertical spacing, floating-nav clearance, Co/Dark/Light contrast check.
   - Consolidate Customer Details `Payments` mount plan so there is no permanent duplicate legacy + R4 box.
2. **R4C.4 — Unified Payment Entry, Verification, Receiving Accounts, Allocation & Private Proof**
   - Upgrade existing `Add Payment` modal to one reusable R4B form (`receipt_record`, GST, receiving account, purpose, UTR, conditional fields, private proof upload).
   - Pending verification queue (`receipt_verify`, `VOID_RECEIPT` rejection with reason & confirmation dialog).
   - Multi-service allocation screen (`payment_allocate`) for one verified receipt across same-customer services.
   - Receiving accounts settings (`accounts_list`, `account_save` — Super Admin/Admin permissions).
   - Share exact same form/records between Central Payment Management and Customer Details.
3. **R4C.5 — Installments, Renewals, Promises, Corrections & Service Lifecycle**
   - Independent per-service developer assignment & reassignment UI (`assign_developer`, `rm_set`).
   - Installment milestones (`installment_define`), renewal terms & future fee revisions (`service_schedule_fee_change`, `package_set_renewal_date`).
   - Payment promises (`service_promise_set`) separate from original due dates.
   - Unified audited corrections (`correction_request`/`confirm`/`reject`/`history`) replacing legacy `payment_correction` modal.
   - Service lifecycle controls (`hold`, `resume`, `early_live_approve`).
   - Re-key Payment Planner reminder controls onto `crm.r4_service_reminders` (email dispatch remains OFF).
4. **R4D — Controlled Demo-Data Migration, Legacy Retirement & Reconciliation**
   - Full read-only snapshot/backup of demo tables before migration.
   - Migrate unambiguous demo services/receipts into `crm.r4_*` via R4A/R4B contracts.
   - Flag ambiguous multi-service receipts (`2` staging rows), `PRIMARY/OTHER` missing-fee row (`1`), and pending correction (`1`) for manual Admin review (zero auto-splitting).
   - Reconcile total verified collection (`₹56,580` baseline before any new demo payments).
   - Retire legacy parallel write paths (`payment_add`, `intake_v3` writes, legacy `payment_correction`) behind explicit owner sign-off.
5. **Final Acceptance Testing (Manual, Owner + ChatGPT)**
   - Role-wise (`SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, `Audit Mode`).
   - Mobile portrait (`360px`–`430px`), landscape, desktop (`1440px`), and `Co` / `Dark` / `Light` themes.

---

## 7. Migration, Backup & Rollback Strategy (R4D)

- **Pre-migration Backup:** Export schema + data snapshot of `crm.customers`, `crm.projects`, `crm.payment_transactions`, `crm.billing_agreements`, `crm.billing_periods`, `crm.intake_v3_receipts`, and `crm.payment_corrections` prior to any backfill.
- **Transactional Rollback-First:** Every migration script runs inside `BEGIN; ... ROLLBACK;` on staging first, verifying exact row counts, zero double-counting, and `crm.r4_canonical_cash_total()` match before any atomic install.
- **No Destructive Drops:** Legacy tables remain read-only/archived until post-R4D sign-off.
- **Ambiguity Guard:** Never auto-split multi-service verified receipts or silently overwrite `NEEDS_REVIEW` / `CANCEL/PENDING` rows.
- **Instant Code Rollback:** Existing Git commit `b3156bd` remains clean rollback target until each phase passes manual acceptance testing.

---

## 8. Role Permissions (Unchanged & Enforced Server-Side)

| Role | Access |
| --- | --- |
| `SUPER_ADMIN` / `ADMIN` | Full authorized payment management operations (`SUPER_ADMIN` + approved `ADMIN` account controls per R4B) |
| `RM` | Assigned customer billing information only; receipt details redacted (`receipts: []`) |
| `PRIMARY_DEV` / `MAJOR_DEV` | Assigned service work eligibility & boolean lifecycle flags only; **zero** financial amounts, bank details, UTRs, or proofs |
| `Audit Mode` | Strictly read-only across all authorized screens; all write actions blocked in UI & backend |
| `CUSTOMER` | Customer payment portal remains deferred |

---

## 9. Pending Approval & Restrictions

- **Pending Owner Approval:** Explicit approval required before starting **R4C.3.2** implementation.
- **Current Manual Testing Status:** Still **PENDING / NOT PASSED** (UI polish findings recorded above).
- **Email Dispatch:** Remains **OFF** (`false`).
- **No changes executed in this planning task** to source code, database, migrations, Git history, or deployments.

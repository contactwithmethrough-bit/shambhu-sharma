# Digital Adbird CRM — Phase R4C.3 Central Payment Dashboard & Customer Service-Wise Billing Checkpoint

- **Baseline Commit:** `954ef63` (*CRM R4C.2/R4C.3 - Record staging deploy and add read-only R4 payment UI*)
- **Branch:** `main`
- **Status:** **Implemented locally (read-only Option C UI complete; uncommitted changes in `crm/crm.js` + checkpoints; NOT committed, pushed, or deployed; R4C.4 NOT started).**
- **Approved R4C.1 Preview Backup Path:** `C:\DigitalAdbird-App\R4C_HANDOVER_20261223_144045`
- **Staging Database:** `kudegfuoyuvneflouozl` (unchanged; canonical verified cash baseline `₹56,580`; `email_dispatch_enabled = false`)

## 1. Completed Implementation

- **Host Bridge Wiring ([`crm/crm.js`](crm/crm.js)):**
  - Wired `window.daR4Panel.configure(...)` with all 6 host hooks: `api`, `getUser` (exposing live `auditMode`), `enterRoute` (`navEnter`), `showCore` (`show('core')`), `getCoreBody` (`$('coreBody')`), and `showMessage` (`msg`).
  - Added read-only R4 action whitelists (`r4_foundation`, `r4_payments`, `r4_payment_views`) to `api()`'s frontend `auditMode` guard so Super Admin Audit Mode permits R4 reads while continuing to block all writes.
- **Previously Committed in `954ef63` (preserved untouched):**
  - [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css) — scoped `.r4c3-*` High Visibility Glassmorphism theme (Co/Dark/Light), centered KPIs, responsive table-to-card layout, reduced-motion safe.
  - [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js) — read-only Central Payment Management (`Overview`, `Customer Billing`, `Outstanding`, `Renewals`, `Promises`, `Payment History`, `Assigned Services` for devs) + inline `mountCustomerSection` for Customer Details (`Service-Wise Billing`), loading/empty/error states, separated Customer Name & Business Name.
  - [`crm/index.html`](crm/index.html) — includes `r4-payment-panel.css` and deferred `r4-payment-panel.js`.
  - Navigation hooks (`Payment Management` menu item, `navIcons`, `syncMenu`, `dashboardReads`, and `drawDetail` mount slot) in [`crm/crm.js`](crm/crm.js).

## 2. API Action Mapping (Read-Only)

| UI Screen | Namespace | Action | Notes |
| --- | --- | --- | --- |
| Overview (6 KPIs, reconciliation, trend) | `r4_payment_views` / `r4_foundation` | `overview_summary`, `audit_summary` | Period collection separate from live balances; zero double-counting |
| Customer Billing List | `r4_payment_views` | `customers_billing_list` | Search, status filter chips, pagination |
| Outstanding / Overdue | `r4_payments` | `list_overdue` | Admin global; RM assigned only |
| Upcoming Renewals | `r4_payment_views` | `list_upcoming_renewals` | Admin global; RM assigned only |
| Payment Promises | `r4_payment_views` | `promises_list` | Original due date kept separate from promise date |
| Payment History | `r4_payment_views` / `r4_payments` | `receipts_list`, `receipt_detail` | Verification/source/unallocated filters, read-only modal |
| Developer Assigned Services | `r4_payment_views` | `developer_services_list` | Boolean eligibility flags only |
| Customer Service-Wise Billing | `r4_payments` | `customer_ledger`, `service_detail` | Shared canonical view for both entry points |

## 3. Role Visibility Matrix

| Role | Menu / Screens | Data Scope & Redaction |
| --- | --- | --- |
| `SUPER_ADMIN` / `ADMIN` | All 6 Central Payment Management tabs + inline Customer Details section | Full authorized read visibility; no write controls in R4C.3 |
| `RM` | `Assigned Overdue`, `Renewals`, `Promises` + inline Customer Details section | Assigned customers only; `receipts: []` redacted server-side |
| `PRIMARY_DEV` / `MAJOR_DEV` | `Assigned Services` only (no inline billing mount) | Assigned `ACTIVE` services; boolean flags only (zero ₹, bank, UTR, or proof) |
| `CUSTOMER` | No Payment Management entry | Customer payment portal remains deferred |
| `auditMode = true` | Same read tabs as Super Admin | Read-only banner + writes blocked in both UI and backend |

## 4. Essential Local Test Results

- `vm.Script` syntax check (`crm/crm.js`, `crm/r4-payment-panel.js`): **PASS**
- Focused static integration checks (`r4c3_check.mjs` in scratch): **6/6 PASS**
  - `daR4Panel.configure` passes all 6 host hooks (`api`, `getUser`, `enterRoute`, `showCore`, `getCoreBody`, `showMessage`)
  - `crm/index.html` loads `r4-payment-panel.css` & `r4-payment-panel.js`
  - Audit Mode frontend whitelist allows all 3 R4 read namespaces
  - Zero hardcoded staging cash values (`56580` / `56,580`) in `r4-payment-panel.js`
  - Zero R4 write actions invoked by `r4-payment-panel.js`
  - Customer payment portal remains deferred
- *Note:* Existing R4C.2 SQL (`36/36 PASS`), mocked API (`12/12 PASS`), and live pre-auth HTTP (`9/9 PASS`) suites were **not** repeated.

## 5. Pending Authenticated Acceptance Tests (Manual Panel-Wise Instructions)

After commit/push/deploy of R4C.3, test manually using authorized CRM logins (do **not** share session cookies):

1. **Super Admin & Admin:**
   - Open `Payment Management` → verify `Overview` loads 6 centered KPI cards, canonical cash reconciliation (`₹56,580` when no `R4_DIRECT` rows exist), `Email Dispatch: OFF`, and collection trend chart (empty state if zero receipts in range).
   - Switch tabs (`Customer Billing`, `Outstanding`, `Renewals`, `Promises`, `Payment History`) and verify search, filters, empty states, and `Refresh`.
   - Open any customer project → verify `Service-Wise Billing (R4 Read-Only)` renders inline below Customer Details with separated Customer Name & Business Name and `Open Full View`.
   - Toggle **Audit Mode** → confirm all R4 read tabs still load and zero write controls appear.
   - Verify browser Back and header Back button navigate smoothly with no jitter.
2. **RM:**
   - Open `Payment Management` → verify only `Assigned Overdue`, `Renewals`, and `Promises` appear (no `Overview`, `Customer Billing`, or `Payment History`).
   - Open an assigned customer project → confirm `RM view` redaction notice and zero receipt/UTR/bank exposure.
3. **Developer (`PRIMARY_DEV` / `MAJOR_DEV`):**
   - Open `Payment Management` → verify only `Assigned Services` appears with boolean flags (`Advance Verified`, `Full First Paid`, `Live`, `Early-Live Approved`, `Held`) and **zero** `₹` amounts, bank details, UTRs, or proofs.
   - Open a project → confirm inline `Service-Wise Billing` section is hidden.
4. **Mobile (`360px`–`430px`) & Themes:**
   - Check `Co Theme`, `Dark`, and `Light` for contrast, no horizontal overflow, no overlapping badges, and readable table-to-card layouts.

## 6. Pending Limitations & Changed Files

- **Limitations:** Authenticated live HTTP & UI panel-wise verification pending manual testing after deploy; R4 write workflows (record/verify/allocate/corrections) intentionally deferred to R4C.4; R4 tables currently have `0` rows on staging until R4C.4/R4D.
- **Uncommitted Changes in This Turn:**
  - [`crm/crm.js`](crm/crm.js) (`window.daR4Panel.configure(...)` + Audit Mode R4 read whitelist)
  - [`PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md`](PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md) (new)
  - [`MASTER_CHECKPOINT.md`](MASTER_CHECKPOINT.md) (updated)

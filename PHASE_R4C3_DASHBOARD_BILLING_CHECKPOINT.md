# Digital Adbird CRM — Phase R4C.3 Central Payment Dashboard & Customer Service-Wise Billing Checkpoint

- **Baseline Commit:** `ccbd70a` → **Deployed Commit:** `b3156bdfac3efcfd6cd2b2f0b585cf65d3642909` (`b3156bd`, R4C.3.1 Visibility Hotfix)
- **Branch:** `main`
- **Status:** **R4C.3.1 committed, pushed & auto-deployed to Vercel (`dpl_HjH7NS7ZFKzJ2FP1LXwJzyxCASQd`, `READY`). Live CSS/JS assets & fixes verified HTTP `200`. Manual authenticated panel-wise testing pending. R4C.4 NOT started.**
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

## 6. Deployment Evidence, Pending Limitations & Changed Files

- **Vercel Auto-Deployment (reused, no manual deploy):**
  - Deployment ID: `dpl_CNjtatuAvzYV9gt4oL2PCQkYWfYf` (`READY`)
  - URL: `https://shambhu-sharma-cqh05cthl-digital-adbird.vercel.app`
  - Live CRM Alias: `https://app.digitaladbird.com` (also `https://shambhu-sharma-ecru.vercel.app`)
  - Deployed Git SHA: `ccbd70abee7c8305c64b8dbce0bd24e1d468dedd` (`main`)
  - Live Asset Probes: `/crm/index.html` (`200`, `hasR4=true`), `/crm/r4-payment-panel.css?v=r4c3-1` (`200`, `14575` bytes), `/crm/r4-payment-panel.js?v=r4c3-1` (`200`, `39696` bytes)
- **Limitations:** Authenticated live HTTP & UI panel-wise verification pending manual testing; R4 write workflows (record/verify/allocate/corrections) intentionally deferred to R4C.4; R4 tables currently have `0` rows on staging until R4C.4/R4D.
- **Committed in `ccbd70a`:**
  - [`crm/crm.js`](crm/crm.js) (`window.daR4Panel.configure(...)` + Audit Mode R4 read whitelist)
  - [`tests/r4c3_check.mjs`](tests/r4c3_check.mjs) (sanitized static integration checks)
  - [`PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md`](PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md)
  - [`MASTER_CHECKPOINT.md`](MASTER_CHECKPOINT.md)
- **Committed in `b3156bd` (R4C.3.1):** `crm/index.html`, `crm/crm.js`, `crm/r4-payment-panel.js`, `tests/r4c3_check.mjs`, `MASTER_CHECKPOINT.md`, `PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md`.
- **Uncommitted (post-deployment checkpoint updates):** `MASTER_CHECKPOINT.md`, `PHASE_R4C3_DASHBOARD_BILLING_CHECKPOINT.md`.

## 7. R4C.3.1 Visibility Hotfix (Committed, Pushed & Deployed)

- **Vercel Auto-Deployment (reused, no manual deploy):**
  - Deployment ID: `dpl_HjH7NS7ZFKzJ2FP1LXwJzyxCASQd` (`READY`, `target: production`, `branch: main`)
  - URL: `https://shambhu-sharma-lgg4z6ez7-digital-adbird.vercel.app`
  - Live CRM Alias: `https://app.digitaladbird.com` (also `https://shambhu-sharma-ecru.vercel.app`, `https://shambhu-sharma-digital-adbird.vercel.app`, `https://shambhu-sharma-git-main-digital-adbird.vercel.app`)
  - Verified Git SHA: `b3156bdfac3efcfd6cd2b2f0b585cf65d3642909` (`b3156bd`)
  - Live Asset Probes (`https://app.digitaladbird.com`):
    - `/crm/index.html`: `200` (`r4Idx=5`, `crmIdx=6`, `orderOK=true`, `cssTag=true`)
    - `/crm/crm.js?v=r4c31-1`: `200` (`365009` bytes, `mountAfterCompact=true`, `dedupeOK=true`)
    - `/crm/r4-payment-panel.js?v=r4c31-1`: `200` (`40122` bytes, `pendingNotice=true`)
    - `/crm/r4-payment-panel.css?v=r4c31-1`: `200` (`14575` bytes)

- **Defects Fixed:**
  1. **Script load order (`crm/index.html`):** Moved `r4-payment-panel.js` before `crm.js` (`defer` index `5 < 6`) so `window.daR4Panel` exists when `crm.js` runs `daR4Panel.configure(...)`.
  2. **Mount destruction (`crm/crm.js`):** Removed premature `studio.append(r4Slot)` before `compactProjectWorkspace(...)` (which runs `studio.replaceChildren(shell)`). Mounted `r4Slot` inside `root` strictly **after** `compactProjectWorkspace(...)` with `:scope > .r4c3-mount` deduplication.
  3. **Cache tags (`crm/index.html`):** Bumped `r4-payment-panel.css`, `r4-payment-panel.js`, and `crm.js` to `?v=r4c31-1`.
  4. **Misleading `₹0` empty state (`crm/r4-payment-panel.js`):** When `!services.length && !receipts.length`, `renderLedgerView` now skips `₹0` KPIs and renders a clear notice that R4 service-wise billing activation is pending while legacy records remain intact.
- **Test Results (`node tests/r4c3_check.mjs`):** **`8/8 PASS, 0 FAIL`** (syntax, `defer` order `5 < 6`, cache tags, mount survival & dedupe, `configure` hooks & Audit Mode whitelist, role visibility & no hardcoded cash, zero write ops, runtime VM `open()` & non-misleading empty legacy state).
- **Remaining Legacy-to-R4 Activation Requirements:** All 7 existing staging customers (including `Mukesh Patel — DA-1002`) currently have `0` rows in `crm.r4_*`. Populating them requires an approved R4D legacy-to-R4 backfill (zero auto-splitting) or new R4 creation workflows (R4C.4 / R4C.5).
- **Manual Live Testing Instructions (after R4C.3.1 deploy):** Hard-refresh (`Ctrl+Shift+R`) `https://app.digitaladbird.com/crm/index.html`, open `Payment Management` (Super Admin/Admin sees 6 tabs, RM sees 3 assigned tabs, Dev sees `Assigned Services` boolean flags only, Audit Mode read-only), and open `DA-1002` to confirm `Service-Wise Billing (R4 Read-Only)` renders inline below the workspace with the pending-activation notice (no misleading `₹0` dues, no duplicate mount on refresh/navigation).

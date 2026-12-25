# Digital Adbird CRM — Phase R5.2.5 Checkpoint

- **Date:** 2026-12-25
- **Repository:** `C:\DigitalAdbird-App\UI1574_Main`
- **Branch:** `main`
- **Starting Git Baseline HEAD:** `281350bd0f5d37a9e304a5e9a8192f5083588fa8`
- **Pre-R5.2.5 Source Backup:** `C:\DigitalAdbird-App\R525_PRE_BACKUP_281350bd.zip`
- **Asset Cache Version:** `r525-1` (updated for modified assets `crm.js`, `r4-payment-panel.js`, `crm-customer-workspace.css`)

## Confirmed Root Causes & Evidence

1. **Universal Outer Workspace Card (Issue A):**
   - Headless Edge CDP inspection (`DOM.getDocument`, `CSS.getMatchedStylesForNode`, `getComputedStyle`) confirmed `section#core.panel`, `#coreBody`, and `.cp-workspace.sw-workspace` already resolve to `backgroundColor: rgba(0, 0, 0, 0)`, `border: 0px`, `boxShadow: none`, `backdropFilter: none` via `crm-exact-ui.css` (`html:root body.da1573.workspace-active #workspace #workspaceContent > section.panel`) across Light, Dark, and Co themes.
2. **Payment Loading & Mount Lifecycle (Issue B):**
   - **DOM Detachment Bug (`crm/crm.js`):** In `compactProjectWorkspace` -> `select()`, switching away from `Payments` to another tab unconditionally moved `#paymentLedger` into `paymentHost` (`sw-payment-host`), which is detached from the DOM once `mountR5Overview` replaces `overviewHost` children with `#overviewLedger`. Any in-flight or subsequent `mountUnifiedPayments` render aborted on `!area.isConnected`, leaving `Loading customer payments…` stuck. Fixed by keeping `#paymentLedger` inside `panels.get('payments')` when unified R5 workspace is active.
   - **Stale Async Guard (`crm/r4-payment-panel.js`):** Added `r5MountSeq` mount token guard in `mountR5CustomerWorkspace` so superseded/stale async responses never overwrite newer customer or refresh state, while `r5Busy` and error states resolve cleanly.
3. **Customer Tab Redesign & Overview/Payments Polish:**
   - Redesigned `Payment History → View Details → Customer` into 6 independent Business-Overview-styled cards (`Customer Profile` [Gold], `Contact Details` [Blue], `Business Information` [Green], `Lead Management Source` [Blue], `Leads Mode` [Purple], `Customer Login` [Gold]) reusing `--da74-gold-*`, `--da74-sky-*`, `--da74-mint-*`, `--da74-due-*`, and `--rg-*-edge` tokens.
   - Preserved every existing field, button, disclosure, permission, and backend handler (`identityFields`, `change(p,'edit')`, `r3dDelete`, `r3dSource`, `swOpenCustomerSettings`).
   - Polished Overview & Payments `12px` card spacing, `tabular-nums` currency alignment, and responsive button grids.

## Modified Files

- `crm/crm.js`
- `crm/r4-payment-panel.js`
- `crm/crm-customer-workspace.css`
- `crm/index.html`
- `tests/r4c3_check.mjs`
- `MASTER_CHECKPOINT.md`
- `PHASE_R525_WORKSPACE_STABILIZATION_CHECKPOINT.md`

## Validation Summary

- **Automated Checks (Local):**
  - `node --check crm/crm.js` & `node --check crm/r4-payment-panel.js`: **PASS**
  - `node tests/r4c2_api_test.mjs`: **12/12 PASS**
  - `node tests/r4c3_check.mjs`: **9/9 PASS** (includes R5.2.5 customer cards & payment lifecycle checks)
  - `node tests/r5_checks.mjs`: **9/9 PASS**
  - `git diff --check`: **PASS** (0 whitespace errors)
- **Headless Edge CDP Matrix (Local Server + Mock Data):**
  - Themes: Light, Dark, Co — **PASS** (`0` JS/console errors, `outerBg: rgba(0, 0, 0, 0)`)
  - Viewports: `1280×900`, `390×844`, `844×390` — **PASS** (`overflowX: false`)
  - 7 tabs, 10x Overview/Payments toggle (`ledgerCountAfter10x: 1`), rapid tab switch during 400ms delayed load (`hasSummary: true`, `hasStaleLoading: false`), controlled 500 error state (`hasError: true`, `hasStaleLoading: false`), Back navigation (`backNav: true`) — **PASS**
- **Live Authenticated CRM & Physical Android:** **PENDING** (browser pane at `https://app.digitaladbird.com/crm/index.html` was at Sign in screen; awaiting owner sign-in and live acceptance after deployment approval).

## Safety & Rollback

- **Database / Migrations / Email Dispatch / Financial Logic:** Untouched (`0` migrations, `0` DB/payment/calculation changes, `email_dispatch=false`).
- **Rollback Plan:** Restore `C:\DigitalAdbird-App\R525_PRE_BACKUP_281350bd.zip` or `git checkout -- crm/ tests/` back to `281350bd0f5d37a9e304a5e9a8192f5083588fa8`.

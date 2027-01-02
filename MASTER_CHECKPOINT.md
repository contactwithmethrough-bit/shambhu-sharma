
## R5.1.1 - Workspace Integration Fix

- Date: 2026-12-24 02:04:52
- Previous deployed baseline: 558e947
- Workspace integration corrections prepared.
- JavaScript syntax and UTF-8 encoding repaired.
- R4C.2 API checks: 12/12 PASS.
- R4D regression checks: 9/9 PASS.
- R5 regression checks: 9/9 PASS.
- Total automated checks: 30/30 PASS.
- Authenticated browser E2E: PENDING.
- Live visual and functional acceptance: PENDING.
- No database migration included in this commit.
- No production cutover or dispatch activation.
- Status: Regression PASS - Live Acceptance Pending.

# Digital Adbird CRM — Master Checkpoint

- **Repository:** `C:\DigitalAdbird-App\UI1574_Main`
- **Git Baseline HEAD:** `1a025378a34d29cbdc36ffbf51aa3aaf1c1b9f78` (*R5.1.1 integration fixes*, recovered over `cd07d23` / `c13d50e`)
- **Pre-R5.2 Recoverable Backup:** `C:\DigitalAdbird-App\R52_PRE_BACKUP_1a02537.zip` (prior backups: `C:\DigitalAdbird-App\R5_PRE_BACKUP_cd07d23.zip`, `C:\DigitalAdbird-App\R51_PRE_BACKUP_cur.zip`)
- **Target Staging Database:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), **PostgreSQL `17.12.0.002`**
- **Approved R4C.1 Preview Backup:** `C:\DigitalAdbird-App\R4C_HANDOVER_20261223_144045`
- **Architecture Decision:** **"Single existing Payment History module. Original CRM design retained. R4/R5 features integrated in place. No separate Payment Management module."**
- **Latest Verified Milestone:** **R5.2 ORIGINAL UI RESTORATION, THEME COMPLIANCE & EXISTING WORKFLOW INTEGRATION READY FOR DEPLOY!** No unnecessary DB migrations added (`20261224010000` & `20261224020000` preserved cleanly; verified cash **`₹56,580.00`**, `10` services, `0` refunds, `email_dispatch=false`). Restored native `#overviewLedger`/`#paymentLedger` `.dp-group.sw-current-payment` cards, Light/Dark/Co dialog & dropdown contrast tokens, `18px` checkboxes, compact `.cp-card` Services & Assignments (Gold RM / Green Primary / Purple Major), original `crm.js` Work Progress cards & `DA-1006` authoritative `LIVE` (`04-12-2026`, `₹200/day`) + unallocated receipt (`₹22,080`) reconciliation, single-header Tracking & Notes, and `?v=r52-1` cache tags. Automated + real headless Edge E2E checks: `r4c2_api_test.mjs` `12/12 PASS`, `r4c3_check.mjs` `9/9 PASS`, `r5_checks.mjs` `9/9 PASS`, real headless Edge CDP E2E `PASS` (all 7 tabs, `SUPER_ADMIN` / `PRIMARY_DEV` / `RM` / `Audit Mode`, Light/Dark/Co, `390x844` / `844x390` / `1280x900`, `0` JS/console errors). Live phone authenticated acceptance by owner remains **PENDING** on deployed custom domain. See [`PHASE_R52_UI_RESTORATION_CHECKPOINT.md`](PHASE_R52_UI_RESTORATION_CHECKPOINT.md).

## Verified Milestone Chain

| Milestone | Git / Migration | Status | Evidence |
| --- | --- | --- | --- |
| R3E/R3F/UI perf | `392f049` | Committed | Instant navigation & Co/Light/Dark flicker fixes |
| R4A Foundation | `8e33fe9` / [`20261223010000_r4a_service_billing_foundation.sql`](supabase/migrations/20261223010000_r4a_service_billing_foundation.sql) | Committed & installed on staging | `12` RLS-locked tables, `8` triggers, `44/44` rollback tests; all `9` `prosrc` MD5 hashes unchanged |
| R4B Payment Engine | `10964e0` / [`20261223020000_r4b_service_payment_engine.sql`](supabase/migrations/20261223020000_r4b_service_payment_engine.sql) | Committed & installed on staging ONLY | `8` RLS-locked tables, `4` triggers, `10` functions (`da_crm_r4_payments` `service_role`-only), `35/35` staging rollback tests, `10/10` PG `17.12` multi-session concurrency tests, recorded in `schema_migrations` as `20261223020000` |
| R4C.2 API Integration | `328f10b` / [`api/crm.mjs`](api/crm.mjs) & [`20261223030000_r4c2_read_aggregates.sql`](supabase/migrations/20261223030000_r4c2_read_aggregates.sql) | Committed, pushed, installed on staging & deployed (`dpl_5NCUb8GnrHt1eyREcWZNJWckMMiC`) | `SHA-256: CE3988E7B560D3D41B9B7B06BA2B7E5A6F134FB093F52BA7390AB9FF630D9ED3`; `36/36` staging rollback SQL tests PASS, `12/12` mocked API tests PASS, `9/9` live pre-auth HTTP probes PASS on `https://app.digitaladbird.com/api/crm`; authenticated live HTTP tests pending |
| R4C.3 Read-Only Payment UI | `b3156bd` (R4C.3.1 hotfix over `ccbd70a`) / [`crm/index.html`](crm/index.html), [`crm/crm.js`](crm/crm.js), [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`tests/r4c3_check.mjs`](tests/r4c3_check.mjs) | **Committed, pushed & deployed (`dpl_HjH7NS7ZFKzJ2FP1LXwJzyxCASQd`, `READY`)** | Fixed `defer` order (`5 < 6`), `r4Slot` mount survival & dedupe after `compactProjectWorkspace`, `?v=r4c31-1` cache tags, and non-misleading legacy empty state; `8/8` local checks PASS; live asset probes HTTP `200` PASS; manual live testing pending |

| R4C.3.2 Existing UI Upgrade | `dab43ff` / [`PHASE_R4C32_UNIFIED_UI_CHECKPOINT.md`](PHASE_R4C32_UNIFIED_UI_CHECKPOINT.md) / [`crm/crm.js`](crm/crm.js), [`crm/index.html`](crm/index.html), [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`crm/r4-payment-panel.css`](crm/r4-payment-panel.css), [`tests/r4c3_check.mjs`](tests/r4c3_check.mjs) | **Committed, pushed & deployed (`dpl_HiGJnGmLYcQBukFv4Q45xDykY5se`, `READY`)** | Removed standalone `Payment Management` nav & `daR4Panel.open`; retained original `Payment History` with in-place tabs; `Customer Details` → `Open Payment History`; `Primary/Major Project` developer eligibility; `?v=r4c32-1` live HTTP `200` PASS; manual QA **PENDING** |
| R4D Staging Migration & UI | [`20261223040000_r4d_demo_data_migration.sql`](supabase/migrations/20261223040000_r4d_demo_data_migration.sql) & [`PHASE_R4_COMPLETE_CHECKPOINT.md`](PHASE_R4_COMPLETE_CHECKPOINT.md) | **Installed on staging (`20261223040000`) & UI deployed (`8cea31f`)** | Rollback test PASS (`0` errors); atomic install PASS; `₹56,580 = ₹22,500 alloc + ₹34,080 unalloc`; `10` services (`1 NEEDS_REVIEW`); `3` dev assignments (`SV-1082` unpaid assigned proves assignment ≠ work-start); `9/9` + `12/12` checks PASS; manual QA **PENDING** |
| R4 Unified Plan | [`PHASE_R4_UNIFIED_PAYMENT_CHECKPOINT.md`](PHASE_R4_UNIFIED_PAYMENT_CHECKPOINT.md) | **Approved (4-screen final architecture)** | `Payment Overview` (business summary) · `Payment History` (original list/search/filters) · `Customer Payments` (all customer billing/payment ops) · `Customer Assignments` (service-wise dev assignment) |

## Current Verified Staging Snapshot (`kudegfuoyuvneflouozl`)

- **R4 schema:** `20` private `crm.r4_*` tables (`12` R4A + `8` R4B), `0` missing RLS, `0` policies, `0` direct grants, `0` persisted rows across all `20` tables
- **R4B RPC ACL (`public.da_crm_r4_payments(text,text,jsonb)`):** `service_role=true`, `anon=false`, `authenticated=false`; `0` internal `crm.r4b_*` execution leaks
- **Migration SHA-256 (R4B):** `363057E7AC29ED98B1E274A6FA67B7264F8FC5CC2B95F4196D2DD508DA3D2954`
- **Legacy counts unchanged:** `customers=7`, `projects=7`, `verified_tx=10` (`₹56,580`), `void_tx=2`, `intake_verified_sum=₹3,000`, `pending_corrections=1`
- **Canonical verified cash:** **`₹56,580`** (`unlinked_legacy: 9 / ₹53,580`, `intake_verified: 1 / ₹3,000`, `linked_intake_tx: 1 / ₹3,000` excluded)
- **Email dispatch:** `email_dispatch_enabled = false`
- **Read-only smoke verification:** `PASS`

## Migration History Drift Note

`supabase_migrations.schema_migrations` now contains `5` entries (`20261207155607`, `20261208151752`, `20261209185728`, `20261223020000`, `20261223030000`). Pre-existing migrations including R4A (`20261223010000`) were applied directly without `schema_migrations` entries; **do NOT run `supabase db push`**.

## Uncommitted Files in This Milestone

- [`supabase/migrations/20261223020000_r4b_service_payment_engine.sql`](supabase/migrations/20261223020000_r4b_service_payment_engine.sql) (untouched tested SQL)
- [`PHASE_R4B_PAYMENT_ENGINE_CHECKPOINT.md`](PHASE_R4B_PAYMENT_ENGINE_CHECKPOINT.md) (updated with atomic staging install & verification)
- [`MASTER_CHECKPOINT.md`](MASTER_CHECKPOINT.md) (this file)

## Mandatory Global Theme Preservation Rule (Permanent CRM Design Requirement)

Applies to **R4C.3.3 and all future CRM development phases**:
- **Light Theme:** Black primary text.
- **Dark Theme:** White primary text.
- **Co Theme:** Existing theme-based text colours.
- Preserve original card colours, saturation, brightness, lightness, gradients, opacity, borders, shadows, and glassmorphism.
- Reuse existing theme variables (`--da74-panel`, `--da74-soft`, `--da74-edge`, `--da74-text`, `--da74-muted`, `--da1592-cta`), CSS tokens, and approved component styles.
- Do not introduce hardcoded colours that override theme behaviour.
- Maintain readable contrast for text, icons, buttons, badges, dropdowns, tables, and input fields in sunlight and low screen brightness across desktop, mobile, and landscape layouts.
- Preserve existing semantic status colours; do not redesign existing cards merely to introduce new functionality.

## Revised Final Architecture

- **`Payment Overview`:** Business-wide financial summary.
- **`Payment History`:** Original customer list, search, and filters.
- **`Customer Payments`:** All customer-specific billing and payment operations (reusing original green `Primary Month 1` / `Major` cards, `Add Payment`, `History`, `⋮` menu).
- **`Customer Assignments`:** Service-wise developer assignment (individual & bulk per service inside existing `Manage Project Assignments`, planned in R4C.5).

## Remaining Scope (Revised — Awaiting Owner Approval)

- **R4C.3.2:** Unified payment UI cleanup, plain-English labels (backend enums unchanged), horizontal swipe + desktop drag tabs, compact mobile `Refresh`, spacing & floating-nav clearance, Co/Dark/Light contrast, honest empty states.
- **R4C.4:** Replace legacy `Add Payment` with single reusable R4B form (receiving account, GST, purpose, UTR, private proof), verification queue (`VOID_RECEIPT` rejection), multi-service allocation, and receiving account management.
- **R4C.5:** Per-service developer assignment/reassignment, installments, renewals, promises, unified audited corrections, lifecycle controls, and Payment Planner re-keying (email dispatch remains OFF).
- **R4D:** Backup + controlled demo-data migration (manual review for ambiguous rows, zero auto-splitting), `₹56,580` reconciliation, and retirement of legacy parallel write paths.
- **Final Acceptance Testing:** Manual role-wise (`SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, `Audit Mode`) and mobile/landscape/desktop theme QA.
- **Production cutover:** Deferred until R4C.3.2–R4D and final manual QA are explicitly approved.


## R5.2.1 - Payment UI Visual Categorization

- Baseline: 3d45632 (R5.2).
- Scope: Overview and Payments UI corrections.
- Categorized service cards and receipt card styling implemented.
- Original CRM theme references inspected.
- Syntax and regression checks passed.
- R4C2: 12/12 PASS.
- R4C3: 9/9 PASS.
- R5: 9/9 PASS.
- Git diff check: PASS.
- Edge visual matrix verification: INCOMPLETE.
- Live mobile and Light/Dark/Co acceptance: PENDING.
- Loading lifecycle correction: live verification pending.
- No database migration included in this commit.
- Rollback baseline: 3d45632.

# R5.2.2 - Payment Loading and Async Mount Fix

Date: 2026-12-24 03:09:52

- Previous baseline: 4c77d1e57dc3f47f8bbbb2b9af794658b83d8760
- Legacy payment reset guarded for unified workspace.
- Payments and Assignments asynchronous mounting awaited.
- Busy flag completion improved.
- Asset cache version: r522-1.
- Automated validation: 30/30 PASS.
- Existing UI and Light, Dark, Co themes preserved by scope.
- No database migration or financial calculation changes.
- No payment records modified.
- Live authenticated mobile verification pending.
- Intermittent loading resolution not yet confirmed.
- Email dispatch configuration unchanged.
- Rollback baseline: 4c77d1e.

# R5.2.3 - Remove Universal Customer Workspace Card

Date: 2026-12-24 03:16:48

- Previous baseline: 4dc84ce
- Scoped CSS override for redundant outer workspace card.
- Outer background, border, shadow and padding removed by CSS.
- Individual card styling and theme variables unchanged.
- No JavaScript, database or payment logic changes.
- Asset cache version: r523-1.
- Automated validation: 30/30 PASS.
- Actual mobile and desktop visual verification pending.
- Light, Dark and Co visual verification pending.
- Rollback baseline: 4dc84ce.

# R5.2.4 - Customer Workspace Outer Shell Correction

Date: 2026-12-24 03:22:41

- Previous baseline: 078b4d5
- R5.2.3 deployed but failed live visual verification.
- Replaced ineffective outer card CSS override.
- Increased scoped selector specificity.
- Targeted coreBody and direct customer workspace shell.
- Existing individual cards and theme variables unchanged.
- No JavaScript, database or payment logic changes.
- Cache version: r524-1.
- Automated validation: 30/30 PASS.
- Actual outer card removal pending live verification.
- Light, Dark and Co visual verification pending.
- Rollback baseline: 078b4d5.


# R5.2.5 - Customer Workspace Stabilization & Final UI Polish

Date: 2026-12-25

- Previous baseline: `281350bd0f5d37a9e304a5e9a8192f5083588fa8`
- Pre-R5.2.5 backup: `C:\DigitalAdbird-App\R525_PRE_BACKUP_281350bd.zip`
- Confirmed `section#core.panel`, `#coreBody`, `.cp-workspace.sw-workspace` transparent across Light/Dark/Co via Edge CDP.
- Fixed unified R5 `#paymentLedger` DOM detachment on tab switch in `crm/crm.js` and added `r5MountSeq` stale-response guard in `crm/r4-payment-panel.js`.
- Redesigned Customer tab into 6 independent Business-Overview-styled cards (`Customer Profile`, `Contact Details`, `Business Information`, `Lead Management Source`, `Leads Mode`, `Customer Login`) with all fields/actions/permissions preserved.
- Polished Overview & Payments `12px` card spacing, `tabular-nums` currency alignment, and responsive button grids.
- Asset cache version: `r525-1` for modified assets.
- Automated validation: 30/30 PASS (`r4c2_api_test.mjs` 12/12, `r4c3_check.mjs` 9/9, `r5_checks.mjs` 9/9) + `git diff --check` PASS.
- Headless Edge CDP matrix (Light/Dark/Co, `1280x900`, `390x844`, `844x390`, rapid tab switch, 10x toggle, error state, Back nav): PASS (`0` JS errors).
- Live deployed authenticated acceptance & physical Android testing: PENDING owner approval and deployment.
- No database migration, financial calculation change, or email dispatch enabled.


## 30 December 2026 — Approved mobile dock and Workspace inline search
- Baseline: Header76 commit e8d044b (clean main). R5 UI-only candidate: Home shortcuts in a 56px magnetic rail and matching round Workspace control, Pending approvals moved to authorized top rail. No search on Home. Existing route permissions and data/API operations unchanged.
- Workspace root: clean title, no mobile logo/back button, existing notification retained; desktop back remains. Single actual global search input/results reparent into the floating pill, with viewport/keyboard positioning. Light/Dark/Co contrast tokens; other existing compact inner headings preserved.
- Existing route/action animations retained; new header departure uses existing motion timing and reduced-motion guard. Extremely short screens and audit/account banners preserve scrolling access rather than clipping actions.
- No SQL or API changes; authenticated mobile/desktop/theme/keyboard acceptance and staging deployment verification still pending.


## 30 December 2026 — R6 universal inner chrome and adaptive Home clearance
- Base: clean main 8de65af, owner tested R5 live. Approved corrections: all authenticated non-Home pages share clean left-aligned Workspace header; mobile Back hidden but native/browser history retained; desktop Back remains. Home remains the only expanded blue header.
- Separate floating Search pill on the LEFT and original 56px Workspace circle on the RIGHT; explicit CSS order. Existing globalQuery and results reused; focus expands Search and hides Workspace; keyboard dismissal, Escape, close or route change restore dock. No API, RBAC, DB or SQL changes.
- Home retains existing text/icon sizing, Needs attention heading uses existing Business overview 23px/17px short-viewport size and left alignment. Attention flexes into available vertical space; parent reserves dock height plus 18px clearance. Extremely constrained content scrolls above reserved dock, regular phones have no scroll range when content fits.
- Actual authenticated device acceptance, keyboard/Android and Vercel verification pending.


## 30 December 2026 — R7 Home attention strip
- Base: 2d7f3c2, R6 actual commit clean. Owner live screenshot rejected the oversized Needs attention label and explicitly approved only a slim blue strip without visible text.
- Mobile Home attention card heading only becomes 12 CSS px of original blue gradient; semantic heading text remains for accessibility but is not visible. R6 flexible rows, 18px dock reserve, typography of all actual visible content, other pages, search, role permissions, animation and theme behavior unchanged.
- CSS-only runtime patch with cache tag and regression checks. No database/API/SQL changes. Physical device acceptance and Vercel verification pending.


## 30 December 2026 - R8 Home original rounded priorities header, universal typography, outer focus outline
- Exact clean base: 059ba08 (R7). Owner supersedes R7 textless strip: restore original full-width 22px rounded attention card and 39.2px nominal blue gradient heading, center visible “Daily priorities and attention” using original 16px/700/1.2 and 10px 12px padding. No inset white gap or bottom strip.
- Universal same-category card title standard matches existing Workspace .da-ws-label: 16px / 500 / 1.3, descriptions 13px / 400. Apply to Home quick actions and attention rows; existing Workspace labels already match. Preserve other elements' semantic typography, themes, existing text colors, icon shapes, route permissions and data.
- Home magnetic dock: remove only outer wrapper focus-within outline; do not change rail geometry, order, icons, selection movement, timing, touch handlers, keyboard button focus styles, Workspace circle, inner Search or header animation. Retain existing reserve to prevent dock overlap; fallback scroll on exceptionally short displays unchanged.
- CSS plus one actual heading-text substitution; cache version and regression checks updated. No SQL/API/data changes. User applies ZIP, commits/pushes, and checks physical device.


## 30 December 2026 - R9 owner correction: upper Home overview typography locked to original
- Base: be7c589 (R8), clean main. Owner marked the complete upper Home overview card and clarified that only the LOWER attention card should receive the Workspace shared typography. Restore original pre-R8 upper tab labels, Add customer, Assign project, descriptions, Review work and Add payment (all variants/roles) exactly; no new styles or sizing for any upper card option. Remove only the two R8 overview typography selector entries; underlying stylesheet prefix confirmed identical to R7 commit 059ba08. Do not alter any text, icons, shapes, placement, theme or route in the upper card.
- Preserve R8 lower attention rows 16px/500/1.3, descriptions 13px/400, centered original blue rounded strip with Daily priorities and attention, and outer Home dock focus outline suppression. All header, Search, Workspace and magnetic animations unchanged. Existing Workspace labels already use the standard; universal same-category rule is not permission to override this intentionally distinct Home overview. No changes to JS, API, SQL, DB, role or permissions. CSS cache bumped; regression guard added to existing test. Owner applies, tests and manually commits/pushes.

## 30 December 2026 — R10 Classic Growth, stable header transition and foreground recovery
- Exact baseline: GitHub main c52c7acaa59fbaafdea49a3221b1b3292aeb63d0 (R9); preserve existing Home upper overview typography, dock, lower priorities card and current inner page structure.
- Owner approved Classic Growth: subtle six-bar rising graphic and ascending line only in Home blue header, positioned below the notification row, decorative, non-interactive, once per document launch, reduced-motion support. No fabricated live metrics. Do not replay when returning from Workspace or unlocking.
- Home → Workspace and shortcut: only blue header geometry animates; no header text/card clones, scaling or outgoing Home text overlays; destination title uses current heading, legacy mobile page entry effects suppressed. Desktop behavior retained.
- Web-layer foreground recovery: handle visibility, focus, page show and supported native app-state signals, retain last valid viewport through zero-size events, clear stale transitions and completed splash, restore missing visible route only via existing read-only navigation, no auto reload or write replay.
- 32 regression suites and changed runtime JS syntax checks passed in local fixture; real browser visual and physical Android minimize → lock → unlock → recent-app resume tests PENDING. Native Android source absent from this repo; renderer-level recovery may require separate APK patch if symptoms persist. No database/SQL/API/business logic changes.
- Status: ZIP prepared, not applied, committed, pushed or deployed. Apply script validates file baselines and rolls back touched files on error. Owner manually deploys and verifies. Maintain approved previews and placement-first, test/refine-later workflow.

## 30 December 2026 — R11 smooth navigation, local greeting and complete blue-layer exit
- Verified current remote main be6b41db5814d849a35c0e76366de1d2b21485da (R10 applied and pushed). Preserve current R9/R10 approved placement, logo, Classic Growth, typography, dock, theme and permission rules.
- Approved Home greeting: replace overview heading for every mobile shell role with Good morning (05:00–11:59), Good afternoon (12:00–16:59), Good evening (17:00–04:59), using device local time. Preserve existing font size/weight, Welcome + actual logged-in name; separate text/art regions, wrap headline if needed, truncate excessively long welcome names before artwork. Update at minute boundary and on foreground; no API or page reload.
- Closing: existing 280ms live header height transition remains, no cloned page/text. Decorative blue region clips to its own bounds and fades fully to zero, cleanup on height transitionend/transitioncancel with 450ms fallback and generation guard. No clipping of the fixed dock. Rapid route changes, background and reduced motion clear obsolete state.
- Performance: existing RAM response limit 112 entries / 6MiB, retained DOM 12 views / 24,000 nodes (6,000 max each); additional extension read cache 40 entries / 2MiB. Shared identical foreground request with independent subscriber cancellation; no speculative reads or new persistent storage. Extension TTL: workspace profile 60s, progress 20s, approvals 15s, checklist 10s; checklist poll bypasses cache. Existing authorized core response cache: options 15min, directory/meeting links 2min, other reads 45s; disk warm rows respect original expiry and generation. Retained core views approximately 60s from recorded read; Home revisits refresh metric values after 60s without rebuilding cards when retained snapshot remains valid. No replay/cache of payments, saves or uploads. Direct extension and raw writes invalidate before/after; role/account/audit/session changes invalidate. Preserve existing security/RBAC, financial logic and day-by-day tracking. No global fetch monkey-patch or SQL.
- Repeated DOM header title updates coalesced per frame, unchanged greeting/checklist output not rebuilt. Keep approved magnetic selection animation timing; no new full-page reloads.
- Validation: 33 local automated suites passed (including R11 independent cancellation, expiry, scope changes, fresh polls, write invalidation, header transition events/fallback and greeting boundaries); JS syntax and Git whitespace pass. Authenticated browser performance measurement, slow-network first visit, real Android lock/resume, rapid navigation and all-role/theme/device acceptance remain pending. Uncached or expired reads depend on actual network/server speed; zero-latency cannot be guaranteed. Native APK source absent from repo.
- Prepared ZIP only, not yet applied/committed/pushed. Use guarded installer, then owner commits/pushes. Placement → Development → Testing → Refinement; preserve all approved designs and report incomplete work across accounts.

## 30 December 2026 — R12 neutral Home magnetic pills, universal badges and typography
- Verified remote main 811288895f327386e4ba8e36d328b08a19b0f5c1 (R11 pushed); exact baseline blobs verified for edited files. Keep all R11 caching, greeting, growth, header, role/navigation and financial behavior unchanged.
- Owner approves removing the entire visible Daily priorities and attention title and blue strip; keep the original normal rounded card and rows, accessible section name, dividers, values and dock reserve. No placeholder bar.
- Photo A upper tile typography remains unchanged. Photo B lower titles use the original upper title scale clamp(12px,3.7vw,15px), weight 650, line-height 1.15; descriptions 11px/400/1.15. Preserve row layout, icon slot size, existing icon/text alignment and metric alignment.
- Shared Workspace option badge factory and reference glyphs used on Home action cards: Add customer blue, Assign project purple (solid user), Review work purple, Add payment green, Daily lead entry cyan, Project deadlines orange, Overdue payments red for urgency. Circular colored badges with white glyphs, existing 32/29/39px slots unchanged. Other role actions use same badge system and retain existing permissions.
- Top and bottom magnetic rails share existing light grey palette, white selected surface and dark ink (contrast-adaptive Dark/Co palette); Workspace circle white/dark icon in Light, adapts in Dark/Co. Keep existing rail dimensions, labels, icon order, fixed clearance, search behavior and 190ms slider transition. No changes to backend, SQL, stored data, cache logic or animation.
- 34 local automated suites passed, including R12 mock badge/order and CSS checks. Browser fixture could not launch because the Chromium executable is missing; authenticated browser and physical Android visual/contrast/resume checks remain pending. Apply script checks exact sources and rolls back touched files on failure. ZIP prepared only; no commit, push, deployment or DB writes.
- Latest standalone visual reference: INTERACTIVE_PREVIEWS/DA_CRM_R12_Neutral_Home.html (illustrative, sample data, not live CRM); preserve prior references for comparison. Permanent rule: use existing alignment for icon and text, do not redesign unrelated elements without explicit owner approval. Placement → development → testing → refinement.

## 30 December 2026 — R13 action alignment and Universal UI navigation icons
- Verified remote main b0e11c909a7722a0295d85a26edae97d840c7b69 (R12 applied and pushed). Owner approved the full Home alignment preview and the Royal Purple Workspace grid glyph. Existing Home content/ordering/role access, R12 heading-free attention card, typography, magnetic slider geometry and 190ms animation, R11 greeting/header/cache/foreground logic remain unchanged.
- Match all four quick-action badge slots: 32px diameter, 19px white glyphs, identical 8px two-column gap, 12px card inset, 9px inset in compact narrow/short viewports; keep existing short-viewport 31px badge behavior. Upper icons remain above their title/subtitle; lower icons/text/arrows align on the same row, with equal column starts and a centered non-layout-shifting separator. Single-action role layout stays full width. Compact labels may wrap rather than overlap the icon or arrow. Assign project uses the outline person/check icon shown in the approved preview (existing explicit icon fallback if shared reference lacks it).
- Retain the neutral rail and white selected pill. Home blue, Leads cyan, Reports green, Team purple; 24px circular badges with 15px white reference glyphs, existing labels/route visibility and 56px outer rail retained. Workspace remains a separate neutral surface, grid glyph Royal Purple #7454df in Light and lighter #b7a5ff for contrast in Dark/Co. Search/header and all unrelated card layouts unchanged.
- 35 local automated suites including execution of actual rail builder with role filtering, route clicks, icon fallback, CSS alignment guards and prior R12 checks. Static validation only; actual phone rendering/contrast remains pending. No DB, API, SQL, permissions, cache or data changes. No commit/push performed. Guarded installer validates SHA256 and baseline Git blobs, reverts touched files on error.
- Latest approved illustrative reference: INTERACTIVE_PREVIEWS/DA_CRM_R13_Aligned_Icons.html. Owner may ask to reproduce this preview in another account; keep it alongside prior references. Maintain placement-first → build → test → refine; no unapproved UI shifts.

## R14 wake and performance
DigitalAdBird R14 | 30 December 2026 | base 2f2b0f9
Extract and run Apply-CRM-R14-Wake.ps1 from clean main. Installer checks input blobs and SHA256, runs tests and restores touched files on failure. No SQL or push.
Web recovery after lock: coalesce duplicate wake events, retain last valid height, recheck at 350/1250ms, request repaint, restore an absent route at most once per wake via existing read-only callback. No forced page reload. Keep login/dialog/pending operations intact. Coalesce resize/scroll work per frame and reduce magnetic navigation wait from 190ms to 85ms, discard superseded taps. R13 visual reference remains current.
Phone verification pending: lock/unlock on Home, Workspace and a partly filled form, repeat from Recents and check scrolling, keyboard and rapid shortcuts. If only the installed app blanks, compare Chrome and provide Android wrapper source for native renderer investigation. No native Android code in this repository. Network latency and frame rate not measured.

## R15 Uniform Growth | 30 Dec 2026
Home uses 32px badges with 19px symbols, aligned priority rows and a 62px navigation rail. Six gradient bars rise once, followed by a single endpoint pulse. Reduced motion stays static. R14 wake behavior retained.
Run Apply-CRM-R15-Uniform-Growth.ps1 on clean main with R14 installed. Requires Git and Node. No SQL, automatic commit or push.
Open REFERENCE_PACK/INTERACTIVE_PREVIEWS/DA_CRM_R15_Uniform_Growth.html offline. This is a design sample. Test Home on Android at normal and enlarged text, check navigation clearance, lock/unlock and reduced motion before release.

## R16 Connected Opening | 30 Dec 2026
Run Apply-CRM-R16-Opening.ps1 from a clean R15 main. No database edits, commits or pushes. Mobile web launch uses the blue Home gradient, six bars and one endpoint. Home ready at 820 ms gives a 1.48 s opening. Login and retry fade. Legacy desktop launch retained.
Open REFERENCE_PACK/INTERACTIVE_PREVIEWS/DA_CRM_R16_Opening.html for the standalone demo. Check physical Android startup, lock, resume and slow connections before release.

## R17 Morning Light | 30 Dec 2026
Apply-CRM-R17-Morning-Light.ps1 requires clean main at R15 or R16, Git and Node. No automatic push, database edits or SQL. Previous reference previews are historical.
05-12 sunrise, 12-17 daylight, 17-20 sunset, 20-05 moonlight. Local device clock. Static after launch. Mobile intro runs in parallel with initialization, with an 820ms minimum before the transition and 2400ms ready fallback. Reduced motion and reported memory <=2GB skip the mobile intro. Existing wake logic retained.
Optional Android step after CRM validation: node Android-R17.mjs "PATH_TO_ANDROID_PROJECT" to check, then repeat with --apply. Target a Git-tracked AndroidX Theme.SplashScreen project with one launcher activity and explicit postSplashScreenTheme. Changes native startup to navy + white DA vector. The time-based artwork starts in the web layer. Rebuild, sync web assets if packaged locally, and install a new APK. Test cold start, login, normal and delayed Home, background, unlock, and font scaling on a real device. No native build included.

## R18 Digital Network | 30 Dec 2026
Apply-CRM-R18-Digital-Network.ps1 on clean R17 main. Updates the mobile Home illustration and connected web opening only. The fixed deep navy/blue gradient and 12-node network with three central rings replace the Morning Light landscape. The existing time-of-day greeting remains local to the phone. Existing icons, typography, card geometry, role filtering, cache and resume logic remain. Finite CSS/SVG motion, no network or database requests for artwork, static after startup. Opening handoff can begin after 520 ms if ready; actual load time varies. Reduced motion and devices reporting <=2 GB memory skip the mobile splash. Native R17 navy/DA resource stays unchanged; rebuild only if web assets are bundled or native resources are not yet installed.
No database edits, commit or push performed. Preview references for earlier versions are historical. Open INTERACTIVE_PREVIEWS/DA_CRM_R18_Digital_Network.html for the offline design preview. Verify Android cold start, Home, login, minimize/unlock and theme variants on-device.

## R19 Header Gradient Seam | 30 Dec 2026
Fix the horizontal color strip in the mobile Home header at the rounded card overlap. Both the header and its 28px lower extension use the same full-height R18 Digital Network gradient, aligned to its top and bottom. Existing responsive heights, corner radii, card positions, network art, motion, text, role routing and cached reads stay unchanged. CSS-only visual change with a stylesheet cache version bump. Apply on clean R18 main. No SQL, database edits, automatic commit or push. No native changes. Android visual verification pending.

## R20 Signature Reveal | 30 Dec 2026
Owner selected Signature Reveal first, with the compact original DigitalAdBird logo placement; Precision Fold remains a future alternative, not installed. Verified R19 main 3e7527847865d2c1235f28819ad0364dca010677 and every local baseline file matched the remote Git tree. Home only: original DA vector paths and purple #d946ef stay intact, 28px mark, up to 18px wordmark, existing centered brand/notification row. Restrained monochrome signature watermark replaces the network, with no glow, nodes, canvas, loop, image downloads or business metric. Navy gradient matches approved compact-placement preview; R19 shared canvas and rounded overlap preserved. Existing Home and inner cards, greeting, permission routing, cache, wake and desktop remain unchanged.
Mobile web splash shows the original mark and wordmark; when Home is ready, the mark travels to the measured real destination over 480ms after a 300ms minimum, the splash wordmark fades without scaling, and the blue layer recedes. Login/retry or unavailable target uses a brief fade. Reduced motion and reported memory <=2GB skip the intro. Background/resume and interrupted animation remove the overlay, with bounded 640ms handoff cleanup and existing 2400ms readiness fallback. No authorization bypass or replay. Native Android R17 navy DA resources remain unchanged; no rebuild required for already-installed native resources with remote web loading. Actual cold-start duration depends on session/network readiness.
41 automated suites passed (mock DOM/static, including updated historical artwork tests). Chromium executable unavailable, physical Android cold launch, lock/unlock, visual timing and contrast still need verification. No database change, SQL migration, automatic commit or push. Installer applies only from compatible clean main and rolls back touched paths on validation failure. Offline design sample: INTERACTIVE_PREVIEWS/DA_CRM_R20_Signature_Reveal.html.

## R21 Signature Timing | 30 Dec 2026
Owner approved a slightly slower premium Signature Reveal. Verified R20 remote main 12c399d6225d2dc166fa5ed872fc94c57cf10803; every local baseline file matched its remote Git blob. Timing only: mobile opening minimum 450ms (was 300ms), measured mark/header landing 750ms (was 480ms), opening tone 400ms and wordmark reveal 320ms, exit wordmark fade 180ms. Existing ease-out curve preserved, no bounce, text scaling, design/layout or additional loading work. Nominal 1.20 seconds when Home is ready by the minimum; actual time depends on readiness. Handoff cleanup raised to 950ms to avoid cutting off the animation. Existing 2400ms readiness fallback, login fade, reduced motion, low-memory skip, wake removal, desktop/native behavior and Home watermark unchanged. No SQL, DB changes, commit or push. Automated checks only; physical Android timing pending. Precision Fold remains unimplemented.

## R22 — DA Construct and universal brand navigation (2026-12-30)
- Approved mobile launch: centered original DA paths, D reveal then bright #F000B4 A; no traveling logo, clone, network, growth or DA watermark in Home. Ready handoff (750ms build + 950ms eased cut/dissolve; hard timeout and resume/reduced-motion safeguards).
- Original navy #141b40 / #192852 / #273d76 and bright accent #F000B4; shared CRM navigation/option badges and module headers use consistent semantic brand hues. Team & assignment amber #A66A12; payment/report green #397E38; leads teal #087C93; deadlines orange #C05D12; overdue red #B63753. Official provider artwork and payment-status meaning retained.
- Home nav: rounded shared dock, original Workspace action as equal fifth slot, navy badge. Role-filtered entries, real existing inner search, aligned 32px badge slots, Add payment left / Review work right.
- Native status-bar styling is a separate Android project update; OS white indicators depend on native install and physical test. No SQL migration; no auth, permission, or API-write changes.

### CRM R23 — Connected route header transition
- Base: R22 (14b8682). Mobile Home to Workspace or any inner route uses a single rounded navy paint plane with the original Home gradient and edge. Its clip and dissolve match the opening easing/fade, with a shorter 480ms route duration.
- The existing header height transition shares that duration. The real current title is retained with contrast-aware ink; there are no snapshots, text scaling, extra navigation reads, delayed route callbacks, or native/database changes.
- Cleanup follows the plane's own animation end/cancel, guarded by a route token and a 650ms fallback. Home return, background/resume and reduced motion cancel the temporary state.
- Updated asset versions and regression tests; physical Android visual confirmation remains pending.

### CRM R24 — Navy Android system bars
- Base: R23 (85548bf). Native safe-area top and bottom use the same brand navy #141B40; bottom paint is noninteractive and does not increase padding or alter route geometry. The web fallback excludes focused keyboard inputs and uses the existing keyboard inset. R23 route motion and DA Construct launch animation are unchanged.
- Separate Windows-local Android installer discovers the existing launcher Activity and launch/post-splash themes. Preserves native splash assets and plugins, sets navy system-bar surfaces and requests white foregrounds through platform APIs. For enforced edge-to-edge Android, paint-only native drawables protect live system insets, skip keyboard-owned bottom/side insets, and run bounded resume/focus repairs. No WebView reloads, inset consumption or polling.
- Native installer validates source shape, previews without modifying files, preserves existing launch logo/logic, backs up changes, and refuses conflicts. Web tests and Java/Kotlin installer fixtures passed. Android native source is not tracked in the hosted CRM repository; Gradle build and physical device verification must be done locally.

### CRM R25 — Route-aware system bars and cold-launch paint
- Base R24 (f5da02b). Reverted the always-navy native bar policy: Home and launch status inset retain brand navy/white foreground; Light-theme inner pages and all lower navigation insets match the original light surface/dark foreground. Dark and Co retain contrast with their own surface.
- Home departure clips the existing gradient to the top system inset (not compact title height); the native route bridge fades the actual status bar over the same 480ms, switches icon contrast as the surface changes, and keeps the bottom stable. Current title can reveal without any clone or stretch. No route delay, reads, writes or new animations on the opening logo.
- Native launch and post-splash backgrounds, first WebView background and early native-only web paint match #141B40, addressing the possible app-controlled black startup frame. The existing DA Construct mark/timing are untouched.
- Separate R25 Windows native installer upgrades exact R24 helper, registers a constrained Capacitor appearance-only plugin before super.onCreate, preserves splash artwork, backs up changed files, refuses conflicts, and uses AndroidX contrast controls on routes/focus/resume. Hosted web update alone cannot change native system icons. Java/Kotlin installer fixtures and web tests pass; native compile and physical startup/frame verification remain pending.

## R26 — Seamless system chrome
- R25 route bridge, launch first paint, 480ms route dissolve, geometry, docking, all role panels, colors and business behavior retained. Removed only web inset paint pseudo-elements and native decor overlay/bar colors. Transparent real system bars use AndroidX route-aware icon contrast; whole-window backdrop fallback for inset WebViews. Native launch theme/background retained.
- Android requires separate source upgrade, rebuild and device check; no database changes.
## R27 - Smooth Workspace navigation and Theme popup
- Base: R26 (00a8d1e6ad0343cea961ecbc3cc488ce7f735ac0). Approved 480ms forward/reverse mobile inner navigation: route-owned 24px compositor translation, one real destination view; no scale, ghost clone, opacity flash, deferred navigation or extra reads. Existing Home header departure, DA Construct, desktop animation, native bars and all role/data/cache behavior remain intact.
- Pending entry is scoped to the current navigation visit; first destination render (including cached nodes) starts once, with guarded completion fallback. Rapid navigation, abort, logout, reduced motion and background cancel temporary work. Browser history direction determines forward/reverse; native Back remains unchanged except it closes the Theme popup first.
- Account & Settings Theme uses a centered menu-style native modal with Light, Dark and Co Theme options, current-selection check and focus restoration. Existing appearance setter, storage and native status-bar contrast remain authoritative. No legacy More/Workspace strip, no duplicate preference storage. Existing standalone desktop More control retained.
- Scope: web source and tests only. No SQL, DB, native Android changes, API writes, deployment, commit or push. Automated regression validation and installer dry-copy validation; physical Android navigation/visual contrast must be checked after deployment.
## R28 - Seamless opening and directional Home navigation
- Base: R27 (0abaeec13ea4379fe443c80379f2d2a5d31fa157). Approved mobile opening retains the original DA Construct mark, wordmark, colors and 750ms readiness minimum. The 950ms handoff now holds one opaque navy surface until the existing mark/wordmark have faded, then dissolves it once into the real ready Home; removed the measured clipping/duplicate gradient plane. Existing login/retry fade, 2400ms readiness deadline, 1100ms cleanup, reduced-motion/low-memory and resume safeguards retained.
- Home to Workspace or any shortcut swaps immediately to the existing clean inner header; no header-height transition, outgoing paint plane or title fade. R27's one real destination view slides horizontally over 480ms, including direct Home departures. Internal-to-internal forward/reverse behavior remains R27. Returning to Home uses a 480ms top-to-bottom navy paint reveal at final fixed header geometry and a subtle 12px vertical content entry. The rounded edge is revealed separately without clipping the fixed dock or scaling text.
- Real inner-to-Home visits alone trigger the return reveal; initial authorized Home, splash handoff, repeated shell sync, reduced motion, rapid route changes, background and reset are guarded. Theme popup, theme engine, cache, role permissions, native system-bar bridge, existing layouts and all API/data behavior retained.
- 50 regression suites including the R28 directional lifecycle checks; web-only package, no SQL, native project changes, commit, push or deployment. Physical Android opening/frame smoothness and contrast remain pending manual verification.
## R29 - First-opening header handoff restoration
- Base R28 (5856cee9b71e320a31ee491db666a9c52771d8ef). Owner clarified first app opening must retain the original animated navy header landing. Restored that mobile DA Construct-to-Home visual only: after mark/name fade, the single existing sky surface clips to the measured Home header including rounded lower edge and dissolves. One bounded geometry measurement; no duplicate gradient, clone, text scaling, actual header resize or extra route reads. Existing 750ms minimum, total 950ms handoff, retry/login fade, timeout, reduced motion, low memory and resume guards retained.
- R28 outgoing Home chrome remains static; inner page motion and downward Home-return reveal unchanged. R27 Theme popup, native system-bar bridge, roles, cache, design and underlying functionality untouched.
- Web-only patch. 50 regression suites, expanded opening geometry, cancellation and invalid-target cases. Physical Android visual/frame verification pending. No SQL, native source changes, commit, push or deployment.

## R30 - Opening-only header reveal and unified page switching
- Base R29 (359009dc40a3a1564248c6e16bc75e95e0b0c60b). Approved preview: retain the original DA Construct and 750ms readiness minimum; the single sky contracts and gradually blends before reaching its final geometry. The 950ms handoff remains bounded, with 190ms lead-in, progressive opacity at 34%/63%/100%, and eased final landing. No additional overlay, clone, stretch, loading delay or route read. Existing login/retry, reduced motion, background and fallback paths retained.
- Header reveal only on cold opening. Removed the R28 return-only header/greeting/edge animation and route trigger; clean static Home/inner chrome even on direct Home, Back, repeated sync, reset and resume. All mobile route content now uses the existing 480ms horizontal R27 slide, reverse on Home return or Back. Existing magnetic dock, theme popup, native bars, typography, layout, roles, cache and functionality untouched.
- Web-only. 51 regression suites including dedicated opening-only lifecycle assertions; physical Android visual verification remains pending. No SQL, database, native source changes, commit, push or deployment.

## R31 - Native route-based status icon contrast
- Web baseline R30 (ac15cc933203b3a97aea3bf3cf3f0ede6d297aac), no hosted CRM code change. Owner reported black Android status icons against the navy header in Light theme. Confirmed competing MainActivity 700ms theme-only poll and appearance setter overriding DaSystemBarsR24's route contrast.
- Removed the legacy watcher/duplicate window paint and icon setters in MainActivity; retain original biometric, notification, Back, EdgeToEdge and force-dark behavior. Existing route-aware helper owns status/navigation contrast on launch, Home, inner routes, focus, configuration and resume; repair after Capacitor startup/config changes. Transparent bars and existing fallback backdrop preserved; no new inset/IME logic or overlays. Home/launch white icons in every theme; Light inner dark icons, Dark/Co inner white icons.
- R31 native installer validates exact native files and R30 checkpoint, backups before changes, no commit/push or database changes. APK rebuild and physical phone confirmation required; hosted web update alone is insufficient.
## R32 - Unified responsive desktop shell
- Base R30 web HEAD ac15cc933203b3a97aea3bf3cf3f0ede6d297aac with the applied R31 native status-bar checkpoint preserved. Existing desktop-capable device gate activates the same permission-aware Home, Workspace, search and magnetic dock renderer as mobile; legacy desktop rail is a fallback only when adaptive shell is absent. Shared cache and R30 route content transition remain; native wake recovery stays mobile-only.
- Desktop-only CSS at 900px/fine pointer: centered bounded content, two-column Home cards and Workspace groups where appropriate, clean inner title/notification/back, same icons, theme tokens and floating dock/search. Short windows can scroll content above the fixed dock; narrow/coarse screens retain original mobile CSS and layout. Existing mobile styles, splash, native APK, theme engine, authentication, roles, API and SQL unchanged.
- 52 automated regression suites passed in an isolated fixture. Actual authenticated desktop visual testing across roles, themes and window sizes remains pending; headless browser did not return usable output in this environment. No commit, push, deploy, database or native changes performed by installer.

## R33 - Compact scroll-aware inner chrome and route timing (candidate, 31 Dec 2026)
- Base: R32 3ee6c70, source-only update. One 54px shared Search + Workspace pill, approximately 65% mobile width, original Workspace glyph on the right, slide down 12px on downward scroll and restore on upward scroll, top/bottom, focus or route change. Existing search input/results, keyboard handling, Home dock and all theme tokens preserved. No visible scrollbar on inner content; scrolling still works.
- Remove decorative V117 module hero surface and identity; retain actual populated metric tiles as compact separate data, no change to API reads. Mobile compact title 20px, theme ink; downward pull at top expands centered title, normal scroll reveals compact title again. Existing notification and mobile/desktop Back rules retained.
- Safe route-owned destination animation retimed using cubic-bezier(0.22,1,0.36,1), 450ms from Home, 380ms forward, 360ms reverse, 150ms reduced-motion opacity fallback; will-change scoped to activity. Nav stack, cache, scroll restore, opening-only DA Construct and native bars unchanged. Full origin-container zoom and simultaneous mounted parent/destination parallax are NOT implemented: legacy shared render containers replace nodes, so this candidate retains single-destination motion rather than risking duplicate IDs, stale auth data or write targets. Real-device FPS and visual verification pending.
- 53 automated regression suites (52 existing, one added, historical timing/version expectations updated) and staged whitespace validation. No SQL, DB, native code, deploy, commit or push. User acceptance required before committing.

## R34 - Native-feeling two-layer route motion correction (31 Dec 2026)
- Exact R33 baseline 6a3cd77. R33 search/title/Workspace layout, all three themes, cold-opening DA Construct, system-bar policy, data cache, permissions and route history retained. The first animation here means opening a module, not changing Android cold launch.
- Browser View Transition API captures an outgoing visual layer at existing authorized read-route start and a live incoming layer on the first destination render; no second interactive DOM tree or duplicate IDs. Origin rectangle from the real visible tap (not hidden menu proxy), 450ms rounded reveal, 0.95 background depth/15% dim; 380ms forward push at 100% and parent parallax -28%/10% dim; 360ms inverse; 400ms close to stored origin. 150ms reduced motion. GPU-friendly translation, clip and uniform depth; no geometry animation of layout. Scoped 100ms press feedback.
- Rendering and read callback are not delayed until the animation completes. Bounded 350ms capture fallback for slow responses, unsupported browser fallback to existing R33 destination motion; rapid pointer, next route, aborted reads, session reset, background, viewport change and reduced-motion changes interrupt. No duplicate read execution; existing nav stack, scope and restore scroll remain authoritative. Native browser visual layers are used rather than literally keeping two live DOM pages mounted.
- 54 automated regression suites, clean staged diff, actual Chromium dummy-route browser test confirming both old/new animation names and 450/380/360/400ms durations. Android WebView support, authenticated device frame pacing and role-wide visual acceptance remain pending. No SQL, native, API, database, commit, push or deployment changes.

## R35 - Shared navigation continuity
- Base b5d3439. Ignore incidental pointer presses and viewport resizes. Interrupt on actual read navigation, orientation, background or session change. Catch the final synchronous first paint and visible tap proxies. Recover rejected browser capture with a scoped viewport animation.
- After 350ms or on unsupported engines use a single viewport layer (origin clip when available or directional 28% slide). No waiting for animation completion. Avoid document-wide title scans on row updates. Original roles, cache, API and native launch retained.
- Physical Android, authenticated role matrix and concurrent-user load testing pending. No capacity or FPS guarantee.

## R36 - Unified campaign performance reporting
- Base 10fe13d3363256842c745ea2a9331fe0779b4b33 (R35). Weekly and monthly share compact campaign identity, existing brand icons, consistent aligned icon/text columns, neutral surfaces, report-type selector, date/status rows and section-wise analytics.
- The four priority metrics remain immediately visible; audience, delivery, traffic, efficiency, budget and lead data use aligned rows. Budget utilization is display-only and shown only for valid spend and positive budget. Missing values remain distinct from zero; monthly metrics use saved monthly reports and are not aggregated from weeks.
- Existing report list filters, pagination, week status counts, Cards/Compact list/Sheet actions, submission permissions, CSV/manual input, notes, source provenance, revision history, deadline and back routes are retained. Report-specific styles are cleared on route replacement. No API, native shell, database or payment changes.
- 55 existing regression suites and R36 helper/contract checks passed in isolated R35 checkout. Authenticated real-device and desktop layout, permissions and actual report submission remain to be verified before deployment.

## R37 - Campaign report lists and context-aware Universal Search
- Base R36 (5e6307df9d6af7a4272e1a456f077dd0ebe5712e). Approved compact campaign identity card for weekly/monthly report lists: original platform and CRM badges, shared text axes, status, high-contrast navy action with white label. Detail, metrics, editors, existing tab switch and other pages remain R36.
- Remove duplicate local search from both report lists. Existing Universal Search routes exact weekly/monthly list contexts to their original authorized list API with debounced search and independent cancellation. Reset pagination, retain monthly period/status, update only the reports results, support clearing the active query, reject stale route/account/mode results. Other search contexts unchanged. Server-side matching and permissions remain those of the existing RPCs.
- No native, database, API, or SQL changes. 57 local regression suites passed, including R37 mock-context search checks. Actual authenticated report data, device/theme rendering and Windows installer execution require verification in deployment. No commit, push or deployment performed by this package generation.

## R38 - Responsive campaign report flow
- Base R37 b0e8b6df097f47376144620fd66988f46bc4da49. Store/restore the report layout marker on cached navigation, before show, including same-node restores; clear it on unrelated routes. Version the JS/CSS together to avoid stale report geometry.
- Weekly campaign month: compact identity and month selector, aligned KPI icons and count column, fixed single responsive weekly card flow, existing status filtering and permission-gated View/Edit/Submit. Remove duplicate in-content back controls. Leads retain display mode options. Compact header on all report routes.
- Weekly and monthly reports use grouped metric surfaces, wrapping label/value columns, neutral theme cards, responsive form grid and CSV import; monthly deadline, filters, revision details and original source controls retained. Source selection uses an accessible top-layer rounded dialog with Cancel/Apply/Back and native select fallback; the existing selection is canonical. No change to writes, API, CSV validation, role permissions or report calculation.
- Report-only scroll viewport reserves clearance above the Universal Search dock plus the existing visual-viewport keyboard inset; cards have content-driven height and no fixed stacking. The exact physical Android/desktop layout and keyboard behavior remain to be visually verified. 59 release regression suites (static and simulated DOM) passed locally; Windows installer, authenticated device rendering and deployment not executed here. No SQL, native, database, API or APK changes.

## R38.1 - Floating search scroll correction
- Android screenshot exposed R38's shortened report scroll viewport, cutting cards at an artificial horizontal boundary above the floating Search dock. Keep the report scroller at the shell's full height; reserve dock, safe-area and existing keyboard inset through scroll-content bottom padding and focus scroll padding only. Search remains fixed; ordinary content can scroll behind it, and at the end the final card/action can clear it. Scoped to active report content; all R38 cards and data flows retained.
- CSS cache tag bumped. 59 release regression suites passed (static / simulated DOM); actual Android rendering of this correction remains to be checked. No JS application logic, API, SQL, database, Android, commit or push change.

### R39 — Developer report entry and custom numeric columns (2026-12-31)
- Base R38.1 (b49df58e451e4cf764fb3264bcf7114f90607387). Retain floating search scroll clearance, role checks, native Android and all unrelated UI.
- Weekly/monthly entry: consistent responsive manual, Smart Meta CSV (Meta only), and Manage report columns; overdue eligible periods remain selectable and display a late-submission CTA. Server remains authoritative for permission, opening and deadline.
- Add up to 20 custom numeric fields per campaign and report type; values per reporting period, separate revisions, zero distinct from blank. No standard-column changes or CSV mapping of custom fields. Additive SQL must be applied before deployment, after backup and staging verification.
- 59 prior suites plus R39 contract test. No live database, Android or real browser tested. Weekly existing RPC implementation was not available in checked-in migration source; verify overdue writes with a real assigned developer in staging before deployment.

## R40 - Unified role Home and responsive report editor (2026-12-31)
- Base R39 90dc33f4d53a8e2ba64b2aafb1b81c471a7ee03f. Existing Super Admin editable Home unchanged. Other role Homes reuse its shell, action cards, typography, icons, theme and dock; select only enabled actions already authorized by the active Workspace scope. Do not invent counts or grant permissions to fill empty slots. Existing routes, role checks and cache ownership retained.
- Weekly/monthly editors open with compact report entry actions; manual fields have consistent insets and responsive grids, existing derived analytics use full-width aligned rows, existing three-column icon, compact source picker, submit/dock clearance. Meta CSV remains Meta-only. Existing R39 custom columns, canonical values, date rules, submission/revision and backend behavior unchanged.
- 61 release regression suites passed on a clean isolated R39-based fixture (including R40 role/route and layout contracts). Historical non-release tests not run. Authenticated Android/desktop, Light/Dark/Co visual acceptance and live submission remain pending; R39 migration and assigned-developer writes must be verified on staging before deployment. No new migration, native/APK, backend or database changes; no live commit/push/deploy from package creation.

## R41 - Google Ads Smart CSV-assisted weekly/monthly entry (2026-12-31)
- Base R40 fbe25b472ca0e7d8e4d4617bda44bcb2fc08959c. Add platform-specific Smart Google CSV Import action to authorized weekly and monthly Google report editors. Existing Meta import, custom columns, theme, navigation and unrelated views retained.
- Reuse existing bounded CSV/TSV parser, suggested and editable column mappings, exact dates, unique campaign-level rows, explicit INR, nonnegative numeric validation, confirmed campaign identity and stale route/account guards. Prefill only available impressions/reach/clicks/spend; preserve missing fields and manual totals (budget, leads, customer-confirmed conversions). Ratios use existing formulas. No autosave or new permissions.
- Existing RPC source contract is manual/meta_csv only; Google is CSV-assisted manual entry, not a native server-side Google source or persistent mapping/ID binding. Record developer-confirmed ID, period, currency and original imported values in observations (1500-character limit); existing revisions retain prior notes. Actual Google exports may require reformatting to header-first campaign rows with explicit ISO dates/currency; real export validation pending.
- 62 release regression suites passed on R40 fixture, including synthetic weekly and monthly CSV cases. Real authenticated device/browser and staging report-write verification pending. No new SQL, API, APK, database, commit, push or deployment changes.

## R42 - Unified weekly/monthly report monitoring (2026-12-31)
- Base R41 9732c47ee4ad6db8472a5676c7d09e901faef1bf. Both list views share the same vertical status group, filters, compact campaign rows and theme-driven layout on mobile and desktop. Weekly has month and week controls, monthly month only. Status options filter list without opening individual campaigns; list count is reporting periods, not unique campaigns.
- Add separate read-only service-role RPC (SQL in supabase/updates/r42_weekly_monitor.sql; CLI unavailable here, install explicitly and record in migration history via project workflow). Existing weekly list/detail/save unchanged. Scope copied from inspected staging weekly RPC, eligibility uses canonical c51_eligible, Monday/week ranges and first submission IST timing. Aggregate all matching accessible report periods before pagination, one DB read, no per-campaign network calls, no full reports/notes in list. Existing monthly RPC, permissions, CSV entry, deadlines and custom columns retained.
- 63 release regression suites passed on isolated R41 fixture. Staging read-only function definition inspection and EXPLAIN of aggregate SELECT passed; SQL function installation, authenticated role/status parity, real-device rendering and deployment pending. Do not deploy before installing SQL in each intended environment and verifying scoped results. No data changes, schema installation, commit/push or deployment performed by package generation.

## R42.1 - Report read navigation and visible feedback (2026-12-31)
- Base f354700 (R42). User confirmed staging SQL installed, function and grants verified (`service_role` only). Root cause of Reports not opening was `monitor` omitted from both read classification tables, so rawApi rejected navigation as an edit before making a network request. Add only the weekly monitor read to both tables; retain report writes, role checks, cache invalidation and SQL.
- Reuse the existing accessible message node as a fixed, theme-aware workspace overlay above the floating dock; restore original position on clear/sign-out. Avoid header clipping or shifting Home cards, retain non-workspace feedback. No new SQL, permissions, or APK changes.
- Regression suite includes actual rawApi read-path execution under simulated navigation, account scope, preserved write rejection and existing message lifecycle. Physical device and deployed authenticated navigation still require manual testing.

## R43 - Report sibling navigation and unified scroll motion (2026-12-31)
- Baseline R42.1 9bd402ceec2ff63cd4729e01930568785fe19ab6. Weekly and monthly are sibling selections in one history frame, preserving individual filter/scroll state. Leaf reports no longer render the report-type strip; Back first closes an open entry tool and otherwise restores the actual parent. Successful submission returns to the prior route rather than introducing an unrelated list.
- Inner shell supports compact left title, pull-to-expand title, natural full-height content scroll after compact title exits, and existing floating search/Workspace. Home cold reveal unaffected; origin expansion reserved for entry to Workspace itself. Subsequent routes use push/pop; Home return uses reverse slide. Isolate dock snapshot and remove square transition shadow. Existing Light/Dark/Co variables, icons, role guards, report data and native status bar behavior retained.
- 65 required regression suites passed in isolated source fixture. Simulated DOM/navigation and static CSS; actual Android/desktop rendering, touch feel, real FPS and authenticated deployment acceptance remain pending. No SQL, backend or APK changes; no commit/push/deploy from package generation.

## R44 - Full-viewport inner-page scroll (2026-12-31)
- Baseline R43 2f0d21825fdc7cbf7426c83a173781666c05c3a3 (pushed). Replace the reserved inner header grid track with an independent viewport-sized content plane and absolute header overlay. Top padding is inside the content scroller; progressive scroll-driven translation/opacity reveal the content under the header to the native status protection zone. Footer/dock and Home startup are unaffected.
- Pull from option rows as well as plain content, exclude edit/input/table/dock interactions; retain route-local title, expanded-to-compact crossfade, scroll-driven reverse, keyboard/search handling, short-list collapse, original native status protection, Light/Dark/Co tokens. Keep visible audit/account identity strips reserved for safety. No data, API, native or SQL changes.
- 66 required release regression suites including R44 simulated touch, scroll and layout contract. Browser headless startup unavailable in this environment; actual Android/desktop layout, smoothness and native safe-area acceptance remain pending. No commit/push/deploy by package generation.

## R55 - Universal CRM identity and daily monitoring navigation (2027-01-01)
- Base R54 5e249410eb92d17b0ef54caccd937a1f0d3b9f85. Consolidated previously planned R53 visual changes on top of the independently committed R53 scaling and R54 RAM/SWR/view-retention updates. Preserve pagination, API contracts and cache behavior; no backend, SQL or Android source changes.
- Reuse existing business/service icons in reports and monitoring; split daily overview, developer list, campaign list and detail; keep role checks, reporting and declaration controls. Scoped global dock search replaces supported redundant search-only controls, retaining required paginated search.
- Main CRM and async payment confirmations use themed dialog; synchronous dirty guard and independently owned dialogs retain existing behavior. Keep shared Workspace title rules; native safe-area protection and foreground-only route animation.
- 59 required checks including scale and RAM/SWR tests; ten historical checks failed on both R54 and this candidate. Authenticated Android/desktop visual checks and actual FPS remain pending. No database, commit, push or deployment by package creation.

## R56 - Universal CRM popup standardization (2027-01-01)
- Base R55 47aa84db10ca4d89e7430e37afe4d84e54ac7a71. Replace remaining JavaScript browser prompts and unsaved confirmation with guarded theme dialogs; meeting link archive uses same confirmation. Preserve existing permission checks and payment modal Save/Discard/Continue Editing.
- Apply shared responsive dialog geometry, theme surfaces, no square shadow, reduced-motion support and progressive closing CSS. Native Back closes independent wallet, report-source, phase/biometric dialogs before navigating; known in-app browser back restores the current history frame before a dirty-page decision. OS dialogs and browser-native pickers are outside CRM styling.
- Preserve existing header/search/dock, identity list, data/APIs and scaling/RAM optimizations. No SQL or Android source changes; physical device/real browser visual and navigation acceptance pending. 60 release checks in installer including new popup simulated test; ten historical R54/R55 failures excluded.

## R57 - Android native Back / themed exit bridge (2027-01-02)
- Base R56 b810387f36c8e6a0cd579cff573d62c97ebd7f20. Actual Android MainActivity invokes daAndroidBack() synchronously; false triggers the old native AlertDialog. Existing APK has no App plugin. Use a dedicated DACrmExit plugin (trusted HTTPS CRM path only), synchronous acknowledgement, asynchronous R56 confirmation and existing route/dirty/modal guards. Preserve the old shell fallback when web/bridge unavailable.
- Web release must deploy and separate native patch must be applied and rebuilt with original signing identity before physical verification. No native source overwritten by web installer, no DB/SQL changes. 61 required web suites; native compile and physical device checks pending.

## R58 - Universal neutral palette and touch focus

- Base: cf0e980 (R57). Approved light canvas #F0F0F2, white neutral cards, dark canvas #000000, charcoal #18181A neutral cards, clear text and internal dividers.
- Scoped to Light/Dark palettes; Co palette and semantic colors preserved. Neutral group borders removed without layout changes.
- Real input modality controls outlines and subtle touch feedback; keyboard focus preserved; expanded global search retains single pill, existing keyboard viewport and navigation logic.
- Existing R57 Android exit bridge unchanged. Hosted update only; native fallback background on non-edge-to-edge devices remains from installed APK. No SQL changes.
- Regression and device acceptance: see package VALIDATION.txt. No live deployment or physical device acceptance performed.

## R59 - Universal blurred modal and native control picker

- Base 4afc8a4 (R58). Every CRM HTML modal dialog uses a theme-aware 6px backdrop blur with dim fallback.
- Delegated custom single-select and date/month/time/datetime-local picker retains original native field, options, names, change/input events, constraints and existing source-picker handling. Disabled options and disconnected/stale sources cannot be committed.
- Android, Workspace and browser Back prioritize picker before underlying dialogs/route; Light/Dark/Co colors and other UI preserved.
- File chooser, system permission prompts and OS keyboard remain native; no new SQL/native APK required for hosted changes. Real Android WebView, browser rendering and deployment acceptance pending.

## R60 - Universal cold-opening animation

- Base ab55f6c (R59). Desktop and tablet now reuse the existing phone DA Construct logo, navy sky, timing and header reveal on every fresh document load/refresh. Legacy desktop ring/progress splash removed from the active launch path.
- Existing responsive Home dimensions and header geometry, login/retry fade, reduced-motion/low-memory safety, background/resume cleanup, authentication and Workspace-only navigation motion preserved. No new SQL or native APK required. Native OS launch screen remains separate.
- Live device/browser rendering and deployment acceptance pending; see release validation.

## R61 - Browser Web Push opt-in (staging setup required)
- Existing persisted r4_notifications feed queued per opted-in browser, with current R7 scope rechecked at claim. Calculated read-time alerts are NOT automatically materialized or pushed. Generic encrypted lock-screen message opens the authenticated Notifications center; existing native notification transport is untouched.
- P-256 VAPID, RFC8291 encrypted push payload, strict provider HTTPS allowlist, no redirect, service-only queue, 30-day browser renewal, logout removal, bounded leasing/retry, expired endpoints removed. No authenticated CRM caching.
- Requires additive R61 SQL, stable VAPID key, dedicated worker secret and one-minute scheduler activation after staging deploy. No APK rebuild. No live delivery or database deployment verified by packaging.


## R62 - Consolidated CRM UI, reporting, call workflow and service eligibility

- Base: R61 1244b14bab4e99fe72994ed84657733ad8a7ac65.
- New Customer / Record Payment, payment period rows, Leads and calling, weekly/monthly reporting, developer monitoring, Service Monitoring and Assign Project UI based on approved R62 candidate. Existing role-based workflows and R61 native/web shell retained.
- Service-wise verified positive payment allows new developer assignment and ordinary work; first Live requires full first-period payment. Old early-Live approval no longer bypasses payment. Existing assigned/live records are not revoked; ambiguous legacy platform identity blocks first Live.
- User-reported isolated PostgreSQL call/weekly and R5 runtime tests passed (synthetic records); latest review runner completed with R62 PAYMENT REVIEW PASSED and 45/45 synthetic browser components across three themes and five widths. 68 local source suites passed. Actual signed-in route/device/keyboard, real production and concurrent transactions still not validated.
- SQL: 20270102143000_r62_consolidated.sql; reviewed SQL bodies combined into one transaction. Apply after local backup and before deployment. Do not rerun a committed migration.
- No APK rebuild included.

## R63 - Restore approved R62 UI (UI-only)
- Base adfc62218d4f298a1c13bf630d5dadd030c86cac (R62.1). Restore the original approved R62 intake icon renderer and remove the additional header glyph and per-field palette added in R62.1. Other approved report, monitor, lead, payment, service and assignment views already match the R62 candidate source except for later functional guards and responsive corrections.
- Retain R62 browser alignment/contrast fixes (call chevron, payment wrap, assignment center, field fit, selected filter), all payment gates and SQL, permissions, call correction, notes, weekly grouping, R61 push and existing theme/popups/navigation. No SQL, backend, APK or customer-record changes.
- Cache version bumped; previous stale cache version test updated. Source-only package with guarded local apply, manual commit/push. Live authenticated/device visual acceptance is not proven.

## R64 - Consolidated approved universal UI refinement
- Base a8143edd1df7295eb83a9f9738d677c893c95673 (R63). Restore color-coded existing icon library in Add/Edit Customer, remove legacy lead card action/name collision, full-width Call/WhatsApp/options action strip, actual local WhatsApp brand icon, shared blurred three-dot menu with scope/stale guards. Preserve actual contact, call stage/notes, edit, desktop table and audit handlers.
- Refine 4/5/6 weekly period layout, customer detail status summary, filters, developer status strip, service status visibility, payment period alignment and assignment role/filter columns; existing theme surfaces and semantic hues. Preserve all distinct services/projects, no inferred grouping. R7 monitor lacks stable customer/project identifiers; grouping by labels remains intentionally excluded. Assignment filtering remains limited to loaded page; no full-table fan-out.
- No backend, SQL, native APK, data, payment rule, R61 web push, or permission changes. 70 selected source suites passed; historical excluded checks remain excluded. Manual authenticated device and exact preview verification remain unproven.

### R65 — Approved intake and assignment layout
- Add/Edit Customer: rounded form cards, integrated compact action, full-width desktop address.
- Assign Project: separate identity cards, one current-page status picker, compact RM/Primary/Major counts from the existing scoped service summary; absent categories hidden. Original status decisions and project dispatch unchanged. Desktop adapts to grid.
- UI-only; no SQL, APK, payment or notification changes. Actual device/production review pending.

### R66 — Approved payment, monitoring and lead sheet corrections
- Record Payment: rounded grouped surface, original business badges and straight inset separators.
- Daily monitoring overview: single deadline/date, compact filter trigger, short statuses, grouped navigation; detail: original customer/service identity, integrated metric/card actions and notes.
- Weekly/monthly report status labels concise; report navigation and data untouched.
- Lead Sheet: List + Sheet only; device default and local display preference; short statuses and separate full response timing, fixed minimum columns, sticky name/header, bounded 50-row render, preserved original access/actions and missing three-dot geometry repaired.
- UI-only; no data, SQL, payment rules, call stage logic, notification or APK changes. Synthetic source tests are not device/production validation.

### R67 - Approved universal lead-sheet alignment
- Separate Customer response card, compact warning and expandable calculation; grouped Leads card with straight inset separators, aligned date/timing and inline icon-only Call, WhatsApp, and options. List/Sheet selector shares the Leads header; empty state rounded.
- Customer identity platform aligned with name/business; account navigation row uses existing action and chevron. Keep read-only access label and all original permission guards; no dial or WhatsApp for audit/RM. Sheet retains original columns and actions, compact icon cells.
- UI-only; no SQL, APK, data, payment, call state or push changes. 73 selected source suites; offline Edge synthetic actual table/action render and scoped CSS checked at 320/390/1280px content widths. Authenticated production and physical-device visual verification pending.

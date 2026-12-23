# Digital Adbird CRM — Master Checkpoint

- **Repository:** `C:\DigitalAdbird-App\UI1574_Main`
- **Git Baseline HEAD:** `ccbd70a` (*CRM R4C.3 - Complete Payment Dashboard and Customer Billing Integration*)
- **Target Staging Database:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`), **PostgreSQL `17.12.0.002`**
- **Approved R4C.1 Preview Backup:** `C:\DigitalAdbird-App\R4C_HANDOVER_20261223_144045`
- **Latest Verified Milestone:** **R4C.3.1 Visibility Hotfix implemented locally (uncommitted) on top of deployed `ccbd70a` (`dpl_CNjtatuAvzYV9gt4oL2PCQkYWfYf`).** Fixes `defer` load order (`r4-payment-panel.js` before `crm.js`), `compactProjectWorkspace` DOM wipe of `r4Slot`, cache tags (`?v=r4c31-1`), and non-misleading legacy pending-activation empty state (`8/8` checks PASS). Commit/push/deploy & manual live testing pending.

## Verified Milestone Chain

| Milestone | Git / Migration | Status | Evidence |
| --- | --- | --- | --- |
| R3E/R3F/UI perf | `392f049` | Committed | Instant navigation & Co/Light/Dark flicker fixes |
| R4A Foundation | `8e33fe9` / [`20261223010000_r4a_service_billing_foundation.sql`](supabase/migrations/20261223010000_r4a_service_billing_foundation.sql) | Committed & installed on staging | `12` RLS-locked tables, `8` triggers, `44/44` rollback tests; all `9` `prosrc` MD5 hashes unchanged |
| R4B Payment Engine | `10964e0` / [`20261223020000_r4b_service_payment_engine.sql`](supabase/migrations/20261223020000_r4b_service_payment_engine.sql) | Committed & installed on staging ONLY | `8` RLS-locked tables, `4` triggers, `10` functions (`da_crm_r4_payments` `service_role`-only), `35/35` staging rollback tests, `10/10` PG `17.12` multi-session concurrency tests, recorded in `schema_migrations` as `20261223020000` |
| R4C.2 API Integration | `328f10b` / [`api/crm.mjs`](api/crm.mjs) & [`20261223030000_r4c2_read_aggregates.sql`](supabase/migrations/20261223030000_r4c2_read_aggregates.sql) | Committed, pushed, installed on staging & deployed (`dpl_5NCUb8GnrHt1eyREcWZNJWckMMiC`) | `SHA-256: CE3988E7B560D3D41B9B7B06BA2B7E5A6F134FB093F52BA7390AB9FF630D9ED3`; `36/36` staging rollback SQL tests PASS, `12/12` mocked API tests PASS, `9/9` live pre-auth HTTP probes PASS on `https://app.digitaladbird.com/api/crm`; authenticated live HTTP tests pending |
| R4C.3 Read-Only Payment UI | `ccbd70a` + uncommitted R4C.3.1 hotfix / [`crm/index.html`](crm/index.html), [`crm/crm.js`](crm/crm.js), [`crm/r4-payment-panel.js`](crm/r4-payment-panel.js), [`tests/r4c3_check.mjs`](tests/r4c3_check.mjs) | **R4C.3 deployed (`dpl_CNjtatuAvzYV9gt4oL2PCQkYWfYf`); R4C.3.1 hotfix local (uncommitted)** | Fixed `defer` order (`5 < 6`), `r4Slot` mount survival & dedupe after `compactProjectWorkspace`, `?v=r4c31-1` cache tags, and non-misleading legacy empty state; `8/8` reproducible checks PASS; manual live testing pending |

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

## Remaining Scope (NOT Started)

- **R4C:** Backend API wiring (`api/crm.mjs`) connecting `public.da_crm_r4_payments` and `public.da_crm_r4_foundation` behind existing server-side auth, plus optional Supabase Storage bucket wiring for receipt screenshots.
- **R4D:** Service-wise frontend UI screens & legacy backfill/review workflows (Admin-reviewed `PRIMARY/OTHER`, `MAJOR/RECURRING`, `CANCEL/PENDING` correction, ambiguous multi-service verified receipts — zero auto-splitting).
- **R4E:** Reminder/email dispatch enablement review (`c61_dispatch_control.enabled` remains `false`).
- **Production cutover:** Deferred until R4B–R4E complete and are explicitly approved.

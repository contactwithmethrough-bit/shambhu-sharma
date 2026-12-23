# Digital Adbird CRM — R5.1 Completion Audit

- **Repository:** `C:\DigitalAdbird-App\UI1574_Main` (`main`)
- **Staging Supabase:** `kudegfuoyuvneflouozl` (`digital-adbird-crm-staging`, PostgreSQL 17.12)
- **Recoverable Pre-R5.1 Backup:** `C:\DigitalAdbird-App\R51_PRE_BACKUP_cur.zip` (prior `cd07d23` backup at `C:\DigitalAdbird-App\R5_PRE_BACKUP_cd07d23.zip`)
- **Audit Scope:** Sections 1–29 requirement-by-requirement verification and forensic diagnosis of why prior `03eccf6` live deployment lacked complete R5 functionality.

---

## 1. Root-Cause Diagnosis of Previous `03eccf6` Deployment Gap

Live probes confirmed `https://app.digitaladbird.com/crm/index.html` previously served `03eccf6` (`?v=r5-1`), which had six code-level integration defects resolved in R5.1:
1. `Overview` lacked the `PRIMARY — MONTH X` summary + individual service cards + `MAJOR SERVICES` cards and kept a duplicate `Recent payments` (`sw-recent`) card.
2. `Assignments` kept legacy `<details>Manage Project Assignments</details>` and legacy `PRIMARY_DEV`/`MAJOR_DEV`/`RM` dropdown forms alongside `.r5-assignments-host`.
3. `Services`, `Work progress`, and `Tracking & notes` prepended R5 markup without cleanly replacing legacy panels or wiring `primary_work_save`, `creative_edit`, and RM `creative_approve`.
4. `Payments` left legacy panels on pre-migration customers (such as `DA-1016` with `0` R4 services) and left `Receiving Accounts` inside customer workspaces.
5. `openDetail` and `drawDetail` pushed extra history entries on tab switches while `da89Save` cached half-loaded views.
6. `drawList` did not mount the service-scoped `developer_dashboard` or `rm_dashboard` views.

---

## 2. Section-by-Section Implementation Matrix (Sections 1–29)

| Spec Section | Requirement | Implementation Location | Verification Status |
| --- | --- | --- | --- |
| **§1 Diagnosis & Recovery** | Backup repo before editing; forward-fix cleanly without rewriting shared Git history | `C:\DigitalAdbird-App\R51_PRE_BACKUP_cur.zip`; forward additive migration `20261224020000` | Verified locally & on staging |
| **§2 Global UI & Themes** | Preserve Light (dark text), Dark (white text), Co (theme glass), semantic statuses (`Permanently Closed` red, `Overdue` red, `Submitted Late` orange, `Live` green, `On Hold` orange), `>=12px` card spacing, aligned checkbox rows | `crm/r4-payment-panel.css`, `crm/smart-workspace.css` | CSS rules & contrast tokens verified locally; live Light/Dark/Co phone & desktop visual QA **PENDING** |
| **§3–§4 List & 3-Row Workspace** | Single `Payment History` list/search/filters + corrections; exact 3-row Level-2 tabs (`Overview\|Customer\|Payments`, `Services\|Assignments\|Work Progress`, `Tracking & Notes`); header `Add Payment` & `Payments` buttons | `crm/crm.js` (`compactProjectWorkspace`, `drawDetail`) | Automated tab-order & Level-2 nav test PASS |
| **§5 Overview Tab** | `PRIMARY — MONTH X` + individual service cards + `MAJOR SERVICES` cards; Gross/Refunded/Net when refunds exist; remove duplicate `Recent payments`, `Advance Allocation`, `Payment Corrections`, `Receiving Accounts` | `crm/r4-payment-panel.js` (`mountR5Overview`), `crm/crm.js` | Runtime DOM test PASS (`PRIMARY — MONTH 1`, `META ADS`, `MAJOR SERVICES`) |
| **§6–§8 Payments, First Payment, Proofs & Split** | Unified `Add First Payment` / `Add Payment` (`MONTHLY`/`ONE_TIME`/`BOTH`), `Service Amount` (`Not Set` if unknown, explicit above-original diff), `Divide Payment` & `Adjust Split` (`payment_redistribute`), image proof preview/remove + private bucket `r5-payment-proofs`, consolidated History (`Customer`/`Primary`/`Major`/`Service`), Edit/Cancel | `crm/r4-payment-panel.js` (`openUnifiedAddPayment`, `openDivideModal`, `openFilteredHistoryModal`, `createProofInput`), `api/crm.mjs`, `20261224020000` | API tests PASS (`payment_redistribute`, `proof_upload`, `proof_signed_url`); staging `verified_cash=₹56,580.00` unchanged |
| **§9 Refunds & Permanent Closure** | `Partial` (`Continue`), `Complete Service` / `Complete Customer` (`Permanently Closed`), `Refund Account`, `Refund Proof`, explicit waive/keep due, mandatory operational-stop confirmation, RM & Dev red notifications with zero financial leakage | `crm/r4-payment-panel.js` (`openRefundModal`, `svcStateBadge`), `api/crm.mjs`, `20261224020000` | API contract & error sanitization tests PASS; zero fake refunds persisted on staging (`refunds=0`) |
| **§10–§12 Services, Assignments & Handover** | Separate Primary/Major selected cards, single `Add or Update Services` toggle, uniform `[Checkbox] Service [Arrow]`, common `Save Services`; single `Manage Assignments` hierarchy (`RM` -> `Primary` -> `Major` -> Bulk -> `Continue Existing Campaign` vs `Start Fresh Campaign` + Start Date), `Remove Assignment`, old dev immediate revocation | `crm/r4-payment-panel.js` (`mountR5Services`, `mountUnifiedAssignments`), `crm/crm.js` | `tests/r5_checks.mjs` & `r51_complete_rollback.sql` PASS |
| **§13–§16 Work Progress, GDrive Player, Website & Notes** | Project Summary + compact expandable Work cards (`primary_work_save`, weekly/monthly metrics), multiple GDrive videos w/ Level-4 player stopping playback on close/Back (`Edit Link`, `Creative History`, Admin/RM-only `creative_approve`), Website 5 stages + **Design Approval ONLY** + URL history, compact Green Tracking + `?` formula + `Tracking History`, Purple Developer Notes + Golden RM Notes + grouped-by-date `All Notes History` | `crm/r4-payment-panel.js` (`mountR5WorkProgress`, `openGDrivePlayerModal`, `mountR5TrackingAndNotes`), `api/crm.mjs`, `20261224020000` | Runtime Level-4 video stop test PASS; Dev `creative_approve` `403` / RM+Admin `200` PASS |
| **§17–§19 RM Dashboard, Dev Isolation, Audit Mode & Proofs** | Service-scoped `rm_dashboard` & `developer_dashboard`; Dev strictly isolated (`accounts_public` `403`, zero ₹/UTR/account names); Audit Mode read-only `200`, writes `403`; signed URLs `ADMIN`/`SUPER_ADMIN` only | `crm/r4-payment-panel.js`, `crm/crm.js`, `api/crm.mjs` | All role & isolation tests PASS (`r4c2_api_test.mjs` 12/12, `r5_checks.mjs` 9/9) |
| **§20–§23 Notifications, Level Nav & Security** | In-app notifications (`notifications_list`, `notifications_mark_read`); Level 1–4 stack unifying CRM Back, browser `popstate`, Android Capacitor `backButton`, unsaved dirty prompt; CSP `frame-src https://drive.google.com`; server-side `service_role` secret isolation | `crm/crm.js`, `crm/r4-payment-panel.js`, `crm/index.html`, `api/crm.mjs` | CSP, script `defer` order (`5 < 6`), and Capacitor listener checks PASS |
| **§24–§29 Cache, Migration, Checkpoints & Deploy** | Bump `?v=r51-1` across HTML/CSS/JS; staging rollback test + atomic install + history; preserved unresolved historical mappings (`1 NEEDS_REVIEW`, `₹34,080.00` unallocated); clean commit & Vercel deploy | `crm/index.html`, `MASTER_CHECKPOINT.md`, `PHASE_R5_COMPLETE_CHECKPOINT.md`, `tests/*` | Local test suites & staging read-only SQL checks PASS; live deployment check runs after `git push` |

---

## 3. Staging Database Baseline & Preserved Unresolved Items (`kudegfuoyuvneflouozl`)

- **Migrations Recorded:** Includes `20261224010000` and `20261224020000` (`da_crm_r5_operations(p_hash text, p_action text, p_data jsonb)` `SECURITY DEFINER`, `service_role` only).
- **Verified Counts:** `r4_services=10`, `verified_receipts=10`, `verified_cash=₹56,580.00`, `allocations=5`, `refunds=0`, `dev_assignments=3`, `rm_assignments=5`, `receiving_accounts=4`, `c61_dispatch_control.enabled=false`.
- **Preserved Ambiguities:** The 1 legacy `Meta Ads` `OTHER` billing service remains in `NEEDS_REVIEW` (`₹34,080.00` unallocated historical receipts retained without speculative auto-splitting).

---

## 4. Rollback & Recovery Procedure

- **Repository Rollback:** Restore pre-R5.1 working tree from `C:\DigitalAdbird-App\R51_PRE_BACKUP_cur.zip` or create a new revert commit from `cd07d23` without rewriting shared `main` history.
- **Database Rollback:** Schema changes in `20261224020000_r51_complete_operations.sql` are strictly additive inside `public.da_crm_r5_operations` (no dropped tables or altered R4A/R4B/R4D balances); re-applying the prior `20261224010000` function definition restores R5.0 RPC behavior cleanly without data loss.

---

## 5. Pending Owner / Live QA Items

- Live authenticated E2E verification across `SUPER_ADMIN`, `ADMIN`, `RM`, `PRIMARY_DEV`, `MAJOR_DEV`, and `Audit Mode` on `https://app.digitaladbird.com/crm/index.html`.
- Visual inspection of `Light`, `Dark`, and `Co` themes across desktop, phone portrait (`360px–430px`), and landscape.
- Physical Android Capacitor APK hardware back button & file picker screenshot upload verification.

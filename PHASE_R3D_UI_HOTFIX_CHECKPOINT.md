# R3D UI hotfix â€” 22 December 2026
Baseline: main / 4b3a8b4 (R3D Complete Workflow and One UI Fluid Animation).
- Removed R3D-specific fixed header lane override; original native safe-area and floating toolbar CSS remains.
- Payment Overview KPI drilldowns render grouped project/customer cards, matching billing periods, verified and outstanding totals, and View Details opens the current authorised Smart Workspace. Record Payment remains separate.
- Short project code centered between accessible list and refresh icons; explicit refresh spins and requests fresh authorised data.
- Retain eligible clean core view trees, including Payment History, project tabs and payment subpages; preserve scroll through existing history bridge. Reuse scoped authorised overview dataset during ordinary navigation; clear on explicit refresh, writes, session/context change. No persistent browser cache; date-bound snapshot reuse, bounded retained views. Cold/invalidated or sensitive/dirty views may still load; delayed indicators and skeletons only when needed. Existing reduced-motion preference respected.
- No changes to API, database, migration, financial rules, account permissions or email.
- Local syntax, existing payment/classification/service/correction tests and new mock grouping/navigation tests passed. No live browser or Android frame-timing/device verification; perform staging smoke checks on both themes, multiple mobile widths, Android Back/pull-refresh, role/account switch and payment mutation. Actual network/cold load may remain.
- Stage only; no commit/push/deploy in installer.

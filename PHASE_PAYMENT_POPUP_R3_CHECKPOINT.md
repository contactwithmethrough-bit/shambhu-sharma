# CRM compact project popup R3

Baseline: 60846a8 (compact popup dashboard and payment reminder planner). User reported white/light popup in Dark, mobile status-bar overlap, and loss of section navigation when opening Services.

UI-only scope: one reusable project dialog with Workspace-style compact two-column project menu; menu stays accessible from each opened section; active section highlighting; existing pane DOM, edit permissions, event handlers, form values and same-record refresh behavior preserved. Safe-area bounded dialog and internal scroll; explicit Light, Dark, Co and device-default scheme surfaces, service table label contrast, and payment card theme tokens.

Validation: local reconstructed baseline syntax and DOM navigation mocks; payment model regression checks. Actual checkout rechecks those before staging. Local visual browser unavailable; Android and desktop visual verification after deploying remain pending.

No API, database migration, reminder scheduler, email dispatcher, credentials, or customer data changes. Keep assignment and payment sending disabled. Commit/push only after staged checks.

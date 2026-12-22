# Digital Adbird CRM — R3D combined candidate
Baseline archive: ba7fbcbc4e872c236d2316346b76ec6900421057 (R3C).
Status: candidate; JavaScript syntax, legacy mock and model tests and 17 R3D permission mocks passed. Not yet approved for installation or deployment.
Changes: One UI-inspired fluid card transition, safer spacing/compact buttons and theme input contrast, shortened project reference; unified services revision and one-time balance adjustment; role-scoped assignments and service progress; pre-live promise and approved first-live exception; customer setup cards, soft deletion/restore, lead/report source and change history; notes and derived tracking.
Financial decision: existing posted recurring month unchanged; new amount starts next unposted month. Existing one-time outstanding can be modified only by an explicitly approved admin adjustment, preserving verified receipt amounts.
Safety: R3D SQL must run in a single transaction rolled back unconditionally on staging. Sending must remain OFF, no provider calls, no Git writes. Do not run db push. No apply/stage/commit/push scripts included.
Unverified/limitations:
- Actual PostgreSQL execution, locks, data compatibility and all SQL assertions are pending. The rollback-only test is the next gate; sequence gaps can occur during test transactions, even after rollback.
- Actual mobile browser rendering/animation, Android back, color and overlap checks pending (local browser unavailable).
- Operational billing-kind conversion for an existing service is deliberately rejected; it needs a separate financial review. Service pause may require campaign hold first; CRM is not capable of stopping external ads itself.
- Short codes appear in updated project UI when returned; other older module searches/IDs have not been comprehensively tested.
- Existing progress fields are reused, no invented GMB/SMM workflow. Older unrelated modules (reports, lead lists, import, customer portal) need cross-module deletion/scope tests.
- Restore does not automatically restart login, team assignments, reminders or campaigns. No real customer data in package; tests use synthetic fixtures.
- Missing historical events are not fabricated for elapsed tracking.

## Latest status
R3D rollback dry run passed after SQL integer type correction.
Staging foundation applied successfully.
Sending OFF. No synthetic records.
Mobile visual and panel-wise testing pending.

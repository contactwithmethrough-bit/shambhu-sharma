# Custom company domain - exact API origin fix
Baseline 93fcab8 (Phase 1C.6.1A). User confirmed new app.digitaladbird.com alias verified by Vercel with SSL; legacy URL remains active. Anonymous API probe: legacy 401, company alias 403.
- API accepts the exact company HTTPS alias only if configured CRM_ORIGIN is the existing legacy production URL. Both require request Origin to exactly match request URL origin. No wildcard or cross-origin CORS. All authentication, cookies, roles, other API actions and DB configuration left unchanged.
- Host-only secure cookies intentionally remain origin-specific; new domain users must log in again.
- Leave CRM_ORIGIN unchanged in Vercel. Other environment configurations retain their prior single-origin behavior.
- Local mock security tests included in delivery. Live Vercel deployment and role/session validation pending.
- No DNS changes, no old URL removal, no app APK rebuild, no UI changes, no mail activation. Existing websites remain untouched.
- Phase 1C.6.1A staging migration already applied and committed. Brevo integration pending.

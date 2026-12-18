# Android Phase 1 — candidate fixes
Baseline c5fcc60. Existing debug APK login, read/write and session persistence manually passed. Native Back and startup flicker failed.
Candidate: native Back delegates to CRM stack, exit confirmation, branded launcher and splash, session check and API retry. No database or auth policy changes.
Deploy crm/index.html and crm/crm.js to the existing staging host (after checking main has not changed); native files belong on android-app. Rebuild APK after pulling changes.
Pending: Android compilation, device tests, status bar appearance, initial offline WebView load, motion/jitter regression, production configuration. Do not mark passed before testing.

Updated launcher, splash and session loading artwork from user-supplied circular DA icon. Original CRM header unchanged.

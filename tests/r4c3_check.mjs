// Consolidated R4D syntax, load-order, security, theme, unified-payments & assignment checks.
// Zero credentials, zero real customer data, zero network calls.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// 1. JavaScript syntax checks
const crmJs = fs.readFileSync('crm/crm.js', 'utf8');
const r4Js = fs.readFileSync('crm/r4-payment-panel.js', 'utf8');
const contrastJs = fs.readFileSync('crm/crm-ui1577-contrast.js', 'utf8');
const html = fs.readFileSync('crm/index.html', 'utf8');
const r4Css = fs.readFileSync('crm/r4-payment-panel.css', 'utf8');
new vm.Script(crmJs, { filename: 'crm/crm.js' });
new vm.Script(r4Js, { filename: 'crm/r4-payment-panel.js' });
new vm.Script(contrastJs, { filename: 'crm/crm-ui1577-contrast.js' });
console.log('PASS: syntax_all_js_files');

// 2. Actual <script ... defer> execution order in crm/index.html
const deferScripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*\bdefer\b[^>]*>/gi)].map(m => m[1]);
const r4Idx = deferScripts.findIndex(s => s.includes('r4-payment-panel.js'));
const crmIdx = deferScripts.findIndex(s => /\/crm\.js(\?|$)/.test(s));
assert.ok(r4Idx !== -1 && crmIdx !== -1 && r4Idx < crmIdx, `Load order bug: ${r4Idx} < ${crmIdx}`);
console.log('PASS: script_defer_order_r4_before_crm', `(${r4Idx} < ${crmIdx})`);

// 3. Cache-busting version tags (?v=r525-1 for R5.2.5 modified assets)
for (const tag of ['r4-payment-panel.js?v=wallet-payment-115', 'crm.js?v=workspace-119', 'crm-customer-workspace.css?v=r525-1', 'crm-approved-mobile.css?v=1','crm-exact-ui.css?v=r527-customer-1', 'r4-payment-panel.css?v=r524-1', 'smart-workspace.css?v=r524-1', 'crm-ui1577-contrast.js?v=r542-rail-contrast-1']) {
  assert.ok(html.includes(tag), 'Missing cache tag: ' + tag);
}
console.log('PASS: cache_version_tags_r525_1');

// 3b. R5.2.5 Customer workspace cards & payment mount lifecycle invariants
assert.ok(crmJs.includes('r525-customer-cards') && crmJs.includes('r525-cust-card'), 'R5.2.5 independent customer cards required');
assert.ok(crmJs.includes('Customer Profile') && crmJs.includes('Contact Details') && crmJs.includes('Business Information') && crmJs.includes('Lead Management Source') && crmJs.includes('Leads Mode') && crmJs.includes('Customer Login'), 'All 6 customer workspace cards required');
assert.ok(crmJs.includes('else if(!unifiedR5){paymentHost.append(payment)'), 'Unified R5 mode must not detach #paymentLedger on tab switch');
assert.ok(r4Js.includes('r5MountSeq') && r4Js.includes('isStale'), 'R5 mount sequence guard against stale async responses required');
console.log('PASS: r525_customer_cards_and_payment_lifecycle');

// 4. Single Payment History & no standalone Payment Management module
assert.ok(!crmJs.includes("readButton('Payment Management'"), 'No standalone Payment Management nav allowed');
assert.ok(!crmJs.includes('daR4Panel?.open(') && !crmJs.includes('daR4Panel.open('), 'No standalone open() calls allowed');
assert.ok(crmJs.includes("['payment','Payment History']"), 'Original Payment History menu must remain');
assert.ok(crmJs.includes('sw-current-payment'), 'Original green payment cards must remain');
console.log('PASS: single_payment_history_and_original_cards');

// 5. Co theme status-bar contrast fix, currency wrapping & floating-nav safe-area clearance
assert.ok(contrastJs.includes("t==='co'?'#0f1d42'"), 'Missing Co theme status-bar theme-color sync');
assert.ok(r4Css.includes('white-space: nowrap;'), 'Missing currency nowrap guard');
assert.ok(r4Css.includes('scroll-padding-bottom: max(84px'), 'Missing mobile floating-nav clearance');
assert.ok(r4Css.includes('var(--da74-text, inherit)'), 'Must reuse CRM theme primary text token');
console.log('PASS: theme_status_bar_currency_and_mobile_clearance');

// 6. Unified payment integrity, Audit Mode, idempotency, cancellation, refunds & service-wise assignments
for (const op of ['first_payment_save', 'payment_save', 'payment_divide', 'receipt_cancel', 'receipt_edit', 'refund_save', 'service_close', 'assignments_save', 'account_save', 'service_promise_set', 'service_hold', 'service_resume_authorize', 'service_schedule_fee_change', 'service_mark_live', 'service_resume_live']) {
  assert.ok(r4Js.includes("'" + op + "'"), 'Missing R5/R4B action hook: ' + op);
}
assert.ok(!r4Js.includes("'service_first_live_approve'"), 'R62 intentionally disables early-Live approval');
assert.ok(r4Js.includes('idempotency_key'), 'Writes must supply idempotency_key');
assert.ok(r4Js.includes('mountUnifiedPayments') && r4Js.includes('mountUnifiedAssignments'), 'Missing unified mount hooks');
assert.ok(r4Js.includes('!r.isAudit'), 'Missing Audit Mode UI write guards');
assert.ok(!/56580|56,580/.test(r4Js), 'No hardcoded cash baseline allowed');
assert.ok(!/roles\.includes\(['"]CUSTOMER['"]\)/.test(r4Js), 'Customer portal must remain deferred');
console.log('PASS: unified_r4b_integrity_idempotency_and_audit_mode');

// 7. Plain-English labels preserved (no technical source dropdown)
for (const forbidden of ['All verification', 'R4 Direct', 'Legacy Tx', 'Intake V3', 'Canonical Cash Reconciliation', 'Canonical Total', 'Unallocated Only', 'Unallocated Verified']) {
  assert.ok(!r4Js.includes(forbidden), 'Forbidden UI label: ' + forbidden);
}
console.log('PASS: plain_english_labels_preserved');

// 8. Runtime check: execute r4-payment-panel.js in mock DOM & confirm exported APIs + no open()
const sandbox = {
  window: {},
  document: { createElement: () => ({ append() {}, replaceChildren() {}, setAttribute() {}, addEventListener() {}, classList: { add() {}, remove() {} }, dataset: {}, style: {} }), createElementNS: () => ({ setAttribute() {}, append() {} }), getElementById: () => null },
  Intl, Date, Number, Array, Object, Promise, Math, String, Boolean, Error, console
};
vm.runInNewContext(r4Js, sandbox, { filename: 'crm/r4-payment-panel.js' });
assert.equal(sandbox.window.daR4Panel.open, undefined, 'Standalone open() must NOT be exposed');
for (const fn of ['configure', 'renderInlineSection', 'mountCustomerSection', 'mountDeveloperEligibility', 'mountUnifiedPayments', 'mountUnifiedAssignments', 'mountR5CustomerWorkspace', 'mountRoleServiceDashboard', 'mountRmDashboard', 'openFilteredHistoryModal', 'openGDrivePlayerModal', 'bindTabScroll', 'openUnifiedAddPayment', 'openUnifiedCorrections', 'openAccountsModal']) {
  assert.equal(typeof sandbox.window.daR4Panel[fn], 'function', 'Missing export: ' + fn);
}
console.log('PASS: runtime_exports_verified');

// 9. Controlled migration safety checks
const migSql = fs.readFileSync('supabase/migrations/20261223040000_r4d_demo_data_migration.sql', 'utf8');
assert.ok(!/\bDROP\s+TABLE\b|\bTRUNCATE\b|\bDELETE\s+FROM\b/i.test(migSql), 'Migration must be strictly non-destructive');
assert.ok(migSql.includes('NOT EXISTS') && migSql.includes('intake_v3_allocations'), 'Migration must exclude linked intake tx to prevent double-counting');
assert.ok(migSql.includes('ON CONFLICT'), 'Migration must be idempotent');
console.log('PASS: migration_non_destructive_and_idempotent');

console.log('\nRESULT: 9/9 consolidated R4D checks passed, 0 failed');

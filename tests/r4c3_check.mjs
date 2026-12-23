// Reproducible R4C.3 / R4C.3.1 / R4C.3.2 syntax, load-order, nav-removal, labels & mount checks.
// Zero credentials, zero real customer data, zero network calls.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

// 1. JavaScript syntax checks
const crmJs = fs.readFileSync('crm/crm.js', 'utf8');
const r4Js = fs.readFileSync('crm/r4-payment-panel.js', 'utf8');
const html = fs.readFileSync('crm/index.html', 'utf8');
new vm.Script(crmJs, { filename: 'crm/crm.js' });
new vm.Script(r4Js, { filename: 'crm/r4-payment-panel.js' });
console.log('PASS: syntax_crm_js_and_r4_panel_js');

// 2. Actual <script ... defer> execution order in crm/index.html
const deferScripts = [...html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"[^>]*\bdefer\b[^>]*>/gi)].map(m => m[1]);
const r4Idx = deferScripts.findIndex(s => s.includes('r4-payment-panel.js'));
const crmIdx = deferScripts.findIndex(s => /\/crm\.js(\?|$)/.test(s));
assert.ok(r4Idx !== -1, 'r4-payment-panel.js missing defer tag');
assert.ok(crmIdx !== -1, 'crm.js missing defer tag');
assert.ok(r4Idx < crmIdx, `Load order bug: r4-payment-panel.js (${r4Idx}) must execute BEFORE crm.js (${crmIdx})`);
console.log('PASS: script_defer_order_r4_before_crm', `(${r4Idx} < ${crmIdx})`);

// 3. Cache-busting version tags for reliable browser & Capacitor WebView refresh
assert.ok(html.includes('./r4-payment-panel.js?v=r4c32-1'), 'Missing bumped r4-payment-panel.js version');
assert.ok(html.includes('./r4-payment-panel.css?v=r4c32-1'), 'Missing bumped r4-payment-panel.css version');
assert.ok(html.includes('./crm.js?v=r4c32-1'), 'Missing bumped crm.js version');
console.log('PASS: cache_version_tags_bumped');

// 4. Mount survival after compactProjectWorkspace (studio.replaceChildren) & no duplicate mount
const drawStart = crmJs.indexOf('function drawDetail(');
const drawEnd = crmJs.indexOf('const primaryFields=', drawStart);
const drawBody = crmJs.slice(drawStart, drawEnd);
const compactIdx = drawBody.indexOf('compactProjectWorkspace(');
const cleanupIdx = drawBody.indexOf("querySelectorAll(':scope > .r4c3-mount').forEach");
const mountIdx = drawBody.indexOf('window.daR4Panel.mountCustomerSection(');
assert.ok(compactIdx !== -1 && mountIdx !== -1, 'Missing compactProjectWorkspace or mountCustomerSection in drawDetail');
assert.ok(cleanupIdx > compactIdx && cleanupIdx < mountIdx, 'Duplicate-mount cleanup must run after compactProjectWorkspace and before mountCustomerSection');
assert.ok(mountIdx > compactIdx, 'Mount survival bug: mountCustomerSection must execute AFTER compactProjectWorkspace');
console.log('PASS: mount_survives_workspace_reconstruction_and_dedupes');

// 5. Host configure call & Audit Mode read whitelist
const cfgMatch = crmJs.match(/window\.daR4Panel\.configure\(\{([\s\S]*?)\}\);/);
assert.ok(cfgMatch, 'Missing daR4Panel.configure call');
for (const k of ['api', 'getUser', 'enterRoute', 'showCore', 'getCoreBody', 'showMessage']) {
  assert.ok(new RegExp('\\b' + k + '\\b').test(cfgMatch[1]), 'Missing configure key: ' + k);
}
for (const ns of ['r4_foundation:', 'r4_payments:', 'r4_payment_views:']) {
  assert.ok(crmJs.includes(ns), 'Missing Audit Mode read whitelist for ' + ns);
}
console.log('PASS: configure_hooks_and_audit_mode_whitelist');

// 6. Original Payment History retained, standalone Payment Management removed, no customer portal
assert.ok(!crmJs.includes("readButton('Payment Management'"), 'Standalone Payment Management menu entry must be removed');
assert.ok(!crmJs.includes("'Payment Management':"), 'Payment Management navIcon must be removed');
assert.ok(crmJs.includes("['payment','Payment History']"), 'Original Payment History menu entry must be retained');
assert.ok(crmJs.includes("readButton('Payment Overview',()=>openPaymentOverview())"), 'Original Payment Overview entry must be retained');
assert.ok(!/roles\.includes\(['"]CUSTOMER['"]\)/.test(r4Js), 'Customer portal must remain deferred');
assert.ok(!/56580|56,580/.test(r4Js), 'Hardcoded cash found in r4-payment-panel.js');
console.log('PASS: standalone_nav_removed_and_original_history_retained');

// 6b. Plain-English labels & no technical source filter dropdown
for (const forbidden of ['All verification', 'R4 Direct', 'Legacy Tx', 'Intake V3', 'Canonical Cash Reconciliation', 'Canonical Total', 'Unallocated Only', 'Unallocated Verified']) {
  assert.ok(!r4Js.includes(forbidden), 'Forbidden technical label remains in UI: ' + forbidden);
}
for (const required of ['All Payment Status', 'Verified Payment', 'Pending Verification', 'Cancelled Entry', 'Total Payment Summary', 'Total Verified Collection', 'Unassigned Payments Only', 'Payments Awaiting Allocation']) {
  assert.ok(r4Js.includes(required), 'Missing required plain-English label: ' + required);
}
console.log('PASS: plain_english_labels_and_source_filters_removed');

// 7. Zero write actions in read-only UI
const writeOps = [
  'account_save', 'service_create', 'service_activate', 'service_discontinue',
  'service_reactivate', 'service_schedule_fee_change', 'package_create',
  'package_add_member', 'package_remove_member', 'package_set_renewal_date',
  'period_create_initial', 'period_create_next', 'installment_define',
  'receipt_record', 'receipt_attach_proof', 'receipt_verify',
  'receipt_register_legacy', 'payment_allocate', 'assign_developer', 'rm_set',
  'service_first_live_approve', 'service_first_live_revoke', 'service_hold',
  'service_resume_authorize', 'service_mark_live', 'service_resume_live',
  'service_promise_set', 'correction_request', 'correction_confirm', 'correction_reject'
];
for (const op of writeOps) {
  assert.ok(!r4Js.includes("'" + op + "'"), 'Unexpected write op in R4C.3 UI: ' + op);
}
console.log('PASS: zero_write_ops_in_r4_ui');

// 8. Runtime simulation: execute r4-payment-panel.js in mock DOM, verify in-place APIs (no standalone module)
class FakeEl {
  constructor(tag) {
    this.tagName = tag; this.className = ''; this.textContent = '';
    this.children = []; this.dataset = {}; this.attrs = {}; this.isConnected = true;
    this.classList = { add() {}, remove() {} };
  }
  append(...nodes) { this.children.push(...nodes); }
  replaceChildren(...nodes) { this.children = nodes; }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener() {}
}
const allText = n => typeof n === 'string' ? n : (n?.textContent || '') + (n?.children || []).map(allText).join(' ');
const slot = new FakeEl('div');
const phSlot = new FakeEl('div');
const devSlot = new FakeEl('div');
let openedHistorySearch = null;
const sandbox = {
  window: {},
  document: { createElement: t => new FakeEl(t), createElementNS: (_, t) => new FakeEl(t), getElementById: () => null },
  Intl, Date, Number, Array, Object, Promise, Math, String, Boolean, Error, console
};
vm.runInNewContext(r4Js, sandbox, { filename: 'crm/r4-payment-panel.js' });
assert.ok(sandbox.window.daR4Panel, 'window.daR4Panel must exist immediately after script runs');
assert.equal(sandbox.window.daR4Panel.open, undefined, 'Standalone daR4Panel.open must NOT be exposed');
sandbox.window.daR4Panel.configure({
  api: async (ns, body) => {
    if (ns === 'r4_payment_views' && body.op === 'customers_billing_list') return { result: { rows: [], total: 0 } };
    if (ns === 'r4_payment_views' && body.op === 'developer_services_list') return { result: { rows: [] } };
    if (ns === 'r4_payments' && body.op === 'customer_ledger') return { result: { services: [], packages: [], receipts: [] } };
    return { result: {} };
  },
  getUser: () => ({ id: 'u1', roles: ['SUPER_ADMIN'], auditMode: false }),
  enterRoute: () => {},
  showCore: () => {},
  getCoreBody: () => new FakeEl('div'),
  showMessage: () => {},
  openPaymentHistory: q => { openedHistorySearch = q; }
});

// Verify in-place Payment History tab rendering (billing)
await sandbox.window.daR4Panel.renderInlineSection(phSlot, 'billing');
assert.ok(allText(phSlot).includes('No service-wise billing records'), 'Inline billing section must render inside Payment History');

// Verify Customer Details inline mount & pending-setup notice (no misleading ₹0)
sandbox.window.daR4Panel.mountCustomerSection(slot, { customer: { id: 'c1', display_name: 'Synth Legacy', business_name: 'Synth Biz' } }, q => { openedHistorySearch = q?.customer?.display_name; });
await new Promise(r => setImmediate(r));
const rendered = allText(slot);
assert.ok(rendered.includes('setup is pending'), 'Empty customer must show pending-setup notice');
assert.ok(rendered.includes('Open Payment History'), 'Customer Details must route to existing Payment History, not standalone view');
assert.ok(!rendered.includes('Open Full View'), 'Must NOT render Open Full View standalone dashboard trigger');
assert.ok(!rendered.includes('First Balance Due'), 'Must NOT render misleading ₹0 balance KPIs for unactivated customer');

// Verify developer eligibility inline mount (non-financial, no implied work permission change)
sandbox.window.daR4Panel.configure({
  api: async () => ({ result: { rows: [] } }),
  getUser: () => ({ id: 'd1', roles: ['PRIMARY_DEV'], auditMode: false }),
  enterRoute: () => {}, showCore: () => {}, getCoreBody: () => new FakeEl('div'), showMessage: () => {}
});
await sandbox.window.daR4Panel.mountDeveloperEligibility(devSlot);
assert.ok(allText(devSlot).includes('Existing project work access remains unchanged'), 'Developer empty state must not imply changed permissions');

// Verify crm.js wires all in-place integration paths
assert.ok(crmJs.includes("['history','Payment History'],['billing','Customer Billing'],['overdue','Outstanding'],['renewals','Renewals'],['promises','Payment Promises']"), 'Missing in-place Payment History tabs in crm.js');
assert.ok(crmJs.includes('mountDeveloperEligibility(devElig)'), 'Missing developer eligibility mount in existing Primary/Major Project screens');
assert.ok(!crmJs.includes('daR4Panel?.open(') && !crmJs.includes('daR4Panel.open('), 'No standalone Payment Management open() calls may remain in crm.js');
console.log('PASS: runtime_inplace_history_customer_and_dev_eligibility');

console.log('\nRESULT: 9/9 R4C.3.2 checks passed, 0 failed');

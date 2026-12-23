import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

for (const f of ['crm/crm.js', 'crm/r4-payment-panel.js']) {
  const src = fs.readFileSync(f, 'utf8');
  new vm.Script(src, { filename: f });
  console.log('SYNTAX_OK:', f);
}

const crmJs = fs.readFileSync('crm/crm.js', 'utf8');
const r4Js = fs.readFileSync('crm/r4-payment-panel.js', 'utf8');
const html = fs.readFileSync('crm/index.html', 'utf8');

const cfgMatch = crmJs.match(/window\.daR4Panel\.configure\(\{([\s\S]*?)\}\);/);
assert.ok(cfgMatch, 'Missing daR4Panel.configure call');
for (const k of ['api', 'getUser', 'enterRoute', 'showCore', 'getCoreBody', 'showMessage']) {
  assert.ok(new RegExp('\\b' + k + '\\b').test(cfgMatch[1]), 'Missing configure key: ' + k);
}
console.log('OK: daR4Panel.configure has all 6 host hooks');

assert.ok(html.includes('./r4-payment-panel.css'), 'Missing CSS include');
assert.ok(html.includes('./r4-payment-panel.js'), 'Missing JS include');
console.log('OK: crm/index.html loads R4C.3 CSS & JS');

for (const ns of ['r4_foundation:', 'r4_payments:', 'r4_payment_views:']) {
  assert.ok(crmJs.includes(ns), 'Missing Audit Mode read whitelist for ' + ns);
}
console.log('OK: Audit Mode frontend whitelist allows R4 reads');

assert.ok(!/56580|56,580/.test(r4Js), 'Hardcoded cash found in r4-payment-panel.js');
console.log('OK: zero hardcoded staging cash values');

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
console.log('OK: zero write ops in R4C.3 read-only UI');

assert.ok(!/roles\.includes\(['"]CUSTOMER['"]\)/.test(r4Js), 'Customer portal should remain deferred');
console.log('OK: customer payment portal remains deferred');

console.log('ALL_R4C3_CHECKS_PASS: 6/6');

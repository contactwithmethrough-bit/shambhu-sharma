// Sanitized reproducible API contract & security test suite for CRM R4C.2.
// Zero real credentials, zero real customer data, zero external network calls.
import assert from 'node:assert/strict';
import { makeHandler } from '../api/crm.mjs';

const ORIGIN = 'https://app.digitaladbird.com';
const SUPA = 'https://kudegfuoyuvneflouozl.supabase.co';
const TOKEN = 'a'.repeat(43);
const UUID1 = '11111111-1111-4111-8111-111111111111';
const UUID2 = '22222222-2222-4222-8222-222222222222';
const SECRET_SERVICE = 'SYNTH_SERVICE_ROLE_TEST_KEY';

function mockEnv() {
  return {
    CRM_SUPABASE_URL: SUPA,
    CRM_SUPABASE_SERVICE_ROLE_KEY: SECRET_SERVICE,
    CRM_SUPABASE_ANON_KEY: 'SYNTH_ANON_KEY',
    CRM_ORIGIN: 'https://shambhu-sharma-ecru.vercel.app'
  };
}

function makeFetcher(user, rpcHandler) {
  const calls = [];
  const fetcher = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, body });
    if (url.endsWith('/da_crm_me')) {
      return new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    const out = rpcHandler ? rpcHandler(url, body) : { status: 200, json: { ok: true } };
    return new Response(JSON.stringify(out.json), { status: out.status, headers: { 'Content-Type': 'application/json' } });
  };
  return { fetcher, calls };
}

async function post(handler, payload) {
  const req = new Request(ORIGIN + '/api/crm', {
    method: 'POST',
    headers: {
      Origin: ORIGIN,
      'Content-Type': 'application/json',
      Cookie: `__Host-da-crm=${TOKEN}`
    },
    body: JSON.stringify(payload)
  });
  const res = await handler(req);
  const text = await res.text();
  assert.ok(!text.includes(SECRET_SERVICE), 'Response leaked service_role key');
  return { status: res.status, json: JSON.parse(text) };
}

const tests = [];
const run = (name, fn) => tests.push({ name, fn });

// 1. Audit mode permits reads, blocks writes
run('audit_mode_read_ok_write_403', async () => {
  const { fetcher, calls } = makeFetcher({ id: UUID1, roles: ['SUPER_ADMIN'], auditMode: true });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'overview_summary', data: {} })).status, 200);
  assert.equal((await post(h, { action: 'r4_payments', op: 'customer_ledger', data: { customer_id: UUID1 } })).status, 200);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_record', data: { customer_id: UUID1, amount: 1000, received_date: '2026-12-23', payment_method: 'UPI', destination: 'Synth' } })).status, 403);
  assert.equal(calls.filter(c => c.url.endsWith('/da_crm_r4_payments')).length, 1);
});

// 2. Developer isolation
run('developer_isolation', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['PRIMARY_DEV'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'overview_summary', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'receipts_list', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'accounts_list', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_detail', data: { canonical_receipt_id: UUID1 } })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_record', data: { customer_id: UUID1, amount: 1000, received_date: '2026-12-23', payment_method: 'UPI', destination: 'X' } })).status, 403);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'developer_services_list', data: {} })).status, 200);
  assert.equal((await post(h, { action: 'r4_payments', op: 'service_detail', data: { r4_service_id: UUID1 } })).status, 200);
});

// 3. RM isolation
run('rm_isolation', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['RM'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payments', op: 'accounts_list', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_detail', data: { canonical_receipt_id: UUID1 } })).status, 403);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'overview_summary', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_verify', data: { canonical_receipt_id: UUID1, confirmed: true } })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'service_promise_set', data: { r4_service_id: UUID1, r4_period_id: UUID2, promise_date: '2026-12-28', promise_kind: 'RENEWAL', reason: 'Synth confirmed' } })).status, 200);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'list_upcoming_renewals', data: { days_ahead: 30 } })).status, 200);
});

// 4. allow_balance_drop restricted to SUPER_ADMIN
run('allow_balance_drop_super_admin_only', async () => {
  const { fetcher: fAdm } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false });
  const hAdm = makeHandler({ env: mockEnv(), fetcher: fAdm });
  assert.equal((await post(hAdm, { action: 'r4_payments', op: 'correction_confirm', data: { correction_id: UUID1, confirmed: true, allow_balance_drop: true } })).status, 403);
  assert.equal((await post(hAdm, { action: 'r4_payments', op: 'correction_confirm', data: { correction_id: UUID1, confirmed: true, allow_balance_drop: false } })).status, 200);

  const { fetcher: fSa } = makeFetcher({ id: UUID1, roles: ['SUPER_ADMIN'], auditMode: false });
  const hSa = makeHandler({ env: mockEnv(), fetcher: fSa });
  assert.equal((await post(hSa, { action: 'r4_payments', op: 'correction_confirm', data: { correction_id: UUID1, confirmed: true, allow_balance_drop: true } })).status, 200);
});

// 5. Reject unsupported receipt_reject & allow VOID_RECEIPT contract
run('receipt_reject_blocked_void_receipt_contract_ok', async () => {
  const { fetcher, calls } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  const r = await post(h, { action: 'r4_payments', op: 'receipt_reject', data: { canonical_receipt_id: UUID1 } });
  assert.equal(r.status, 400);
  assert.match(r.json.error, /VOID_RECEIPT/);

  const v = await post(h, { action: 'r4_payments', op: 'correction_request', data: { canonical_receipt_id: UUID1, operation: 'VOID_RECEIPT', reason: 'Synth rejection' } });
  assert.equal(v.status, 200);
  const rpcCall = calls.find(c => c.url.endsWith('/da_crm_r4_payments'));
  assert.equal(rpcCall.body.p_action, 'correction_request');
  assert.equal(rpcCall.body.p_data.operation, 'VOID_RECEIPT');
});

// 6. Block targetId/module spoofing
run('target_spoofing_blocked', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['SUPER_ADMIN'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payments', op: 'accounts_list', targetId: UUID2, data: {} })).status, 400);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'overview_summary', module: 'x', data: {} })).status, 400);
  assert.equal((await post(h, { action: 'r4_foundation', op: 'audit_summary', targetId: UUID2, data: {} })).status, 400);
});

// 7. Strict payload validation
run('payload_validation', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_verify', data: { canonical_receipt_id: UUID1, confirmed: false } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_record', data: { customer_id: UUID1, amount: 1000, received_date: '2026-12-23', payment_method: 'UPI', destination: 'Synth', proof_provider: 'SUPABASE_STORAGE', proof_ref: '../evil.png' } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_record', data: { customer_id: UUID1, amount: 1000, received_date: '2026-12-23', payment_method: 'UPI', destination: 'Synth', proof_provider: 'EXTERNAL_HTTPS', proof_ref: 'http://insecure.example/x.png' } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payments', op: 'receipt_record', data: { customer_id: UUID1, amount: 1000, received_date: '2026-12-23', payment_method: 'UPI', destination: 'Synth', idempotency_key: 'short' } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payments', op: 'payment_allocate', data: { canonical_receipt_id: UUID1, reason: 'Split', allocations: [{ r4_period_id: UUID1, r4_service_id: UUID2, amount: -5 }] } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'receipts_list', data: { limit: 500 } })).status, 400);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'service_reminder_read', data: {} })).status, 400);
});

// 8. Sanitized DB error mapping
run('sanitized_db_errors', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false }, () => ({
    status: 400, json: { code: '40001', message: 'R4B_PENDING_CORRECTION_BLOCKS_ALLOCATION' }
  }));
  const h = makeHandler({ env: mockEnv(), fetcher });
  const r = await post(h, { action: 'r4_payments', op: 'payment_allocate', data: { canonical_receipt_id: UUID1, reason: 'Test', allocations: [{ r4_period_id: UUID1, r4_service_id: UUID2, amount: 100 }] } });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'Pending correction blocks new allocations on this receipt');

  const { fetcher: fUnk } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false }, () => ({
    status: 500, json: { code: 'XX000', message: 'relation crm.internal_secret failed at line 99' }
  }));
  const hUnk = makeHandler({ env: mockEnv(), fetcher: fUnk });
  const rUnk = await post(hUnk, { action: 'r4_payments', op: 'accounts_list', data: {} });
  assert.equal(rUnk.status, 503);
  assert.equal(rUnk.json.error, 'Payment service operation failed');
});

// 9. Customer role isolation
run('customer_role_rules', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['CUSTOMER'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_payments', op: 'customer_ledger', data: { customer_id: UUID1 } })).status, 200);
  assert.equal((await post(h, { action: 'r4_payments', op: 'accounts_list', data: {} })).status, 403);
  assert.equal((await post(h, { action: 'r4_payments', op: 'service_promise_set', data: { r4_service_id: UUID1, r4_period_id: UUID2, promise_date: '2026-12-28', promise_kind: 'RENEWAL', reason: 'X' } })).status, 403);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'list_upcoming_renewals', data: {} })).status, 403);
});

// 10. Receiving account permissions & validation (ADMIN/SUPER_ADMIN allowed, RM/DEV denied)
run('receiving_account_permissions_and_validation', async () => {
  const { fetcher: fAdm } = makeFetcher({ id: UUID1, roles: ['ADMIN'], auditMode: false });
  const hAdm = makeHandler({ env: mockEnv(), fetcher: fAdm });
  assert.equal((await post(hAdm, { action: 'r4_payments', op: 'account_save', data: { code: 'SYNTH_01', label: 'Synth Bank', account_type: 'BANK', gst_default: 'WITH_GST' } })).status, 200);
  assert.equal((await post(hAdm, { action: 'r4_payments', op: 'account_save', data: { code: 'x', label: 'Bad', account_type: 'BANK' } })).status, 400);
  assert.equal((await post(hAdm, { action: 'r4_payments', op: 'account_save', data: { id: UUID1, label: 'Missing version' } })).status, 400);

  const { fetcher: fRm } = makeFetcher({ id: UUID1, roles: ['RM'], auditMode: false });
  assert.equal((await post(makeHandler({ env: mockEnv(), fetcher: fRm }), { action: 'r4_payments', op: 'account_save', data: { code: 'SYNTH_02', label: 'No', account_type: 'BANK' } })).status, 403);
});

// 11. Existing CRM API backward compatibility (me route unchanged)
run('existing_crm_api_me_backward_compatible', async () => {
  const { fetcher } = makeFetcher({ id: UUID1, roles: ['SUPER_ADMIN'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  const r = await post(h, { action: 'me' });
  assert.equal(r.status, 200);
  assert.equal(r.json.user.id, UUID1);
});

// 12. RPC payload forwarding contract check for r4_foundation & r4_payment_views
run('rpc_contract_keys_forwarded', async () => {
  const { fetcher, calls } = makeFetcher({ id: UUID1, roles: ['SUPER_ADMIN'], auditMode: false });
  const h = makeHandler({ env: mockEnv(), fetcher });
  assert.equal((await post(h, { action: 'r4_foundation', op: 'audit_summary', data: {} })).status, 200);
  assert.equal((await post(h, { action: 'r4_payment_views', op: 'overview_summary', data: { from_date: '2026-12-01', to_date: '2026-12-23' } })).status, 200);
  const fCall = calls.find(c => c.url.endsWith('/da_crm_r4_foundation'));
  const vCall = calls.find(c => c.url.endsWith('/da_crm_r4_payment_views'));
  assert.equal(fCall.body.p_action, 'audit_summary');
  assert.equal(vCall.body.p_action, 'overview_summary');
  assert.equal(vCall.body.p_data.from_date, '2026-12-01');
});

let passed = 0;
for (const t of tests) {
  await t.fn();
  passed++;
  console.log('PASS:', t.name);
}
console.log(`\nRESULT: ${passed}/${tests.length} passed, 0 failed`);

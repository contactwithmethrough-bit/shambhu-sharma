// Comprehensive R5 API, Storage, Pricing, Level-Based Navigation & UI Invariant Checks
// Zero real credentials, zero real customer PII, zero outbound network calls.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { makeHandler } from '../api/crm.mjs';

const ORIGIN = 'https://app.digitaladbird.com';
const TOKEN = 'B'.repeat(43);
const CUST_ID = '11111111-1111-4111-8111-111111111111';
const SVC_ID = '22222222-2222-4222-8222-222222222222';
const RCPT_ID = '33333333-3333-4333-8333-333333333333';

const env = {
  CRM_SUPABASE_URL: 'https://kudegfuoyuvneflouozl.supabase.co',
  CRM_SUPABASE_SERVICE_ROLE_KEY: 'srv-secret-test',
  CRM_SUPABASE_ANON_KEY: 'anon-test',
  CRM_ORIGIN: 'https://shambhu-sharma-ecru.vercel.app'
};

function mockReq(body, cookie = TOKEN) {
  return new Request(`${ORIGIN}/api/crm`, {
    method: 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/json',
      ...(cookie ? { cookie: `__Host-da-crm=${cookie}` } : {})
    },
    body: JSON.stringify(body)
  });
}

function makeMockFetcher({ user, dbErr = null, onRpc = null } = {}) {
  return async (url, init = {}) => {
    const u = String(url);
    if (u.endsWith('/rest/v1/rpc/da_crm_me')) {
      return new Response(JSON.stringify(user), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    if (u.includes('/storage/v1/bucket')) {
      return new Response(JSON.stringify({ name: 'r5-payment-proofs' }), { status: 200 });
    }
    if (u.includes('/storage/v1/object/sign/')) {
      return new Response(JSON.stringify({ signedURL: '/object/sign/r5-payment-proofs/k?token=tok' }), { status: 200 });
    }
    if (u.includes('/storage/v1/object/r5-payment-proofs/')) {
      return new Response(JSON.stringify({ Key: 'r5-payment-proofs/ok.png' }), { status: 200 });
    }
    if (u.endsWith('/rest/v1/rpc/da_crm_r5_operations')) {
      const payload = JSON.parse(init.body || '{}');
      if (onRpc) onRpc(payload);
      if (dbErr) {
        return new Response(JSON.stringify(dbErr), { status: 400, headers: { 'Content-Type': 'application/json' } });
      }
      return new Response(JSON.stringify({ ok: true, action: payload.p_action }), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response(JSON.stringify({ error: 'unexpected endpoint: ' + u }), { status: 500 });
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log('PASS:', name);
  passed++;
}

await test('r5_unauth_rejected', async () => {
  const h = makeHandler({ env, fetcher: makeMockFetcher({ user: null }) });
  const r = await h(mockReq({ action: 'r5', op: 'customer_workspace', data: { customer_id: CUST_ID } }, ''));
  assert.equal(r.status, 401);
});

await test('r5_customer_role_denied', async () => {
  const h = makeHandler({ env, fetcher: makeMockFetcher({ user: { id: 'u1', roles: ['CUSTOMER'], auditMode: false } }) });
  const r = await h(mockReq({ action: 'r5', op: 'customer_workspace', data: { customer_id: CUST_ID } }));
  assert.equal(r.status, 403);
});

await test('r5_audit_mode_read_ok_write_403', async () => {
  const h = makeHandler({ env, fetcher: makeMockFetcher({ user: { id: 'u1', roles: ['SUPER_ADMIN'], auditMode: true } }) });
  const rRead = await h(mockReq({ action: 'r5', op: 'customer_workspace', data: { customer_id: CUST_ID } }));
  assert.equal(rRead.status, 200);
  for (const op of ['first_payment_save', 'payment_save', 'payment_divide', 'refund_save', 'service_close', 'assignments_save', 'note_add', 'creative_save', 'proof_upload']) {
    const rWrite = await h(mockReq({ action: 'r5', op, data: { customer_id: CUST_ID, r4_service_id: SVC_ID, amount: 1000, received_date: '2026-12-24', refund_amount: 500, post_status: 'CONTINUE', reason: 'audit', note_text: 'hi', gdrive_url: 'https://drive.google.com/file/d/abc123def456/view' } }));
    assert.equal(rWrite.status, 403, `Audit mode must block write ${op}`);
  }
});

await test('r5_role_separation_and_proof_security', async () => {
  const hRm = makeHandler({ env, fetcher: makeMockFetcher({ user: { id: 'rm1', roles: ['RM'], auditMode: false } }) });
  for (const op of ['first_payment_save', 'payment_save', 'payment_divide', 'refund_save', 'service_close', 'assignments_save', 'proof_signed_url']) {
    const res = await hRm(mockReq({ action: 'r5', op, data: { customer_id: CUST_ID, r4_service_id: SVC_ID, canonical_receipt_id: RCPT_ID, allocations: [{ r4_service_id: SVC_ID, amount: 100 }], amount: 100, received_date: '2026-12-24', refund_amount: 50, post_status: 'CONTINUE', reason: 'rm test', operational_stop_confirmed: true, proof_ref: 'k/1.png' } }));
    assert.equal(res.status, 403, `RM must be denied admin action ${op}`);
  }
  const rmNote = await hRm(mockReq({ action: 'r5', op: 'note_add', data: { customer_id: CUST_ID, note_text: 'RM update' } }));
  assert.equal(rmNote.status, 200);

  const hAdmin = makeHandler({ env, fetcher: makeMockFetcher({ user: { id: 'ad1', roles: ['ADMIN'], auditMode: false } }) });
  const upBad = await hAdmin(mockReq({ action: 'r5', op: 'proof_upload', data: { customer_id: CUST_ID, mime: 'text/html', content_base64: 'PGI+' } }));
  assert.equal(upBad.status, 400);

  const tinyPng = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex').toString('base64');
  const upOk = await hAdmin(mockReq({ action: 'r5', op: 'proof_upload', data: { customer_id: CUST_ID, mime: 'image/png', content_base64: tinyPng } }));
  assert.equal(upOk.status, 200);
  const upBody = await upOk.json();
  assert.equal(upBody.result.proof_provider, 'SUPABASE_STORAGE');
  assert.ok(/^[a-f0-9]{64}$/.test(upBody.result.proof_sha256));

  const badSign = await hAdmin(mockReq({ action: 'r5', op: 'proof_signed_url', data: { proof_ref: '../secret' } }));
  assert.equal(badSign.status, 400);
  const okSign = await hAdmin(mockReq({ action: 'r5', op: 'proof_signed_url', data: { proof_ref: upBody.result.proof_ref } }));
  assert.equal(okSign.status, 200);
  const signBody = await okSign.json();
  assert.ok(signBody.result.url.startsWith('https://kudegfuoyuvneflouozl.supabase.co/storage/v1/object/sign/'));
});

await test('r5_error_sanitization_no_db_leak', async () => {
  for (const [code, expStatus] of [
    ['R5_REFUND_EXCEEDS_CASH', 400],
    ['R5_OPERATIONAL_STOP_CONFIRM_REQUIRED', 400],
    ['R5_SERVICE_PERMANENTLY_CLOSED', 403],
    ['R5_INVALID_DESIGN_APPROVAL', 400]
  ]) {
    const h = makeHandler({ env, fetcher: makeMockFetcher({ user: { id: 'ad1', roles: ['ADMIN'], auditMode: false }, dbErr: { message: code, code: '22023', detail: 'internal table leak' } }) });
    const res = await h(mockReq({ action: 'r5', op: 'customer_workspace', data: { customer_id: CUST_ID } }));
    assert.equal(res.status, expStatus);
    const body = await res.json();
    assert.ok(!JSON.stringify(body).includes('internal table leak'), 'Must not leak PG detail');
  }
});

await test('r5_ui_level_navigation_and_tab_order', async () => {
  const crmJs = fs.readFileSync('crm/crm.js', 'utf8');
  const html = fs.readFileSync('crm/index.html', 'utf8');
  const r4Css = fs.readFileSync('crm/r4-payment-panel.css', 'utf8');
  const swCss = fs.readFileSync('crm/smart-workspace.css', 'utf8');

  // Exact 3-row tab order in compactProjectWorkspace
  const order = ['overview', 'customer', 'payments', 'services', 'team', 'work', 'tracking'].map(k => crmJs.indexOf(`add('${k}'`));
  for (let i = 1; i < order.length; i++) {
    assert.ok(order[i] > order[i - 1] && order[i - 1] !== -1, 'Tabs must strictly match 3-row R5 workflow order');
  }
  assert.ok(!/function select\(name,user=false\)\{[\s\S]{0,450}navEnter\(/.test(crmJs), 'Switching 7 tabs inside Customer Workspace must stay at Level 2 (no navEnter push)');
  assert.ok(crmJs.includes("Capacitor?.Plugins?.App?.addListener"), 'Android hardware back handler must be wired');
  assert.ok(html.includes('frame-src https://drive.google.com'), 'CSP must allow safe Drive video preview frame');
  assert.ok(r4Css.includes('.r5-closed-banner') && swCss.includes('[data-sw-scope=CLOSED]'), 'Permanently Closed red styling required');
});

await test('r5_modal_stack_video_stop_and_pricing_edge_cases', async () => {
  const r4Js = fs.readFileSync('crm/r4-payment-panel.js', 'utf8');
  const created = new Map();
  const makeNode = (tag) => {
    const attrs = {};
    const listeners = {};
    const node = {
      tagName: tag.toUpperCase(),
      children: [],
      childNodes: [],
      classList: { add() {}, remove() {} },
      dataset: {},
      style: {},
      open: false,
      src: '',
      textContent: '',
      append(...args) { for (const a of args) if (a && typeof a === 'object') this.children.push(a); },
      prepend(...args) { for (const a of args) if (a && typeof a === 'object') this.children.unshift(a); },
      replaceChildren(...args) { this.children = args.filter(a => a && typeof a === 'object'); },
      setAttribute(k, v) { attrs[k] = v; },
      addEventListener(ev, fn) { (listeners[ev] ||= []).push(fn); },
      click() { for (const fn of listeners.click || []) fn({ preventDefault() {}, stopPropagation() {} }); },
      remove() {},
      querySelectorAll(sel) {
        const out = [];
        const walk = list => {
          for (const c of list || []) {
            if (!c || typeof c !== 'object') continue;
            if ((sel.includes('iframe') && c.tagName === 'IFRAME') || (sel === 'button' && c.tagName === 'BUTTON')) out.push(c);
            if (c.children?.length) walk(c.children);
          }
        };
        walk(this.children);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      showModal() { this.open = true; },
      close() { this.open = false; }
    };
    return node;
  };
  const sandbox = {
    window: { history: { pushState() {} } },
    history: { pushState() {} },
    document: {
      body: makeNode('body'),
      createElement: tag => makeNode(tag),
      createElementNS: () => makeNode('svg'),
      getElementById: id => created.get(id) || null,
      querySelector: () => null
    },
    Intl, Date, Number, Array, Object, Promise, Math, String, Boolean, Error, console
  };
  const origCE = sandbox.document.createElement;
  sandbox.document.createElement = tag => {
    const n = origCE(tag);
    Object.defineProperty(n, 'id', {
      set(v) { created.set(v, n); this._id = v; },
      get() { return this._id || ''; }
    });
    return n;
  };
  vm.runInNewContext(r4Js, sandbox, { filename: 'crm/r4-payment-panel.js' });
  sandbox.window.daR4Panel.configure({
    api: async () => ({ result: {} }),
    getUser: () => ({ id: 'ad1', roles: ['SUPER_ADMIN'], auditMode: false }),
    showMessage: () => {}
  });

  // Mount Work Progress with a GDrive video, click Play Preview, assert Level-4 iframe stops on Back
  const workHost = makeNode('div');
  sandbox.window.daR4Panel.mountR5WorkProgress(workHost, { id: 'p1' }, {
    customer_id: CUST_ID,
    services: [{
      id: SVC_ID, short_code: 'SV-1001', instance_label: 'Google Ads', category: 'PRIMARY', state: 'ACTIVE',
      creatives: [{ id: 'c1', title: 'Launch Reel', gdrive_url: 'https://drive.google.com/file/d/abc123def456/view', gdrive_file_id: 'abc123def456', approval_status: 'PENDING' }]
    }]
  });
  const playBtn = workHost.querySelectorAll('button').find(b => b.textContent.includes('Watch Video'));
  assert.ok(playBtn, 'Watch Video button must render');
  playBtn.click();
  const dlg = created.get('r5NestedDialog');
  assert.ok(dlg && dlg.open, 'Level 4 Creative Player dialog must open');
  const frame = dlg.querySelector('iframe');
  assert.ok(frame && frame.src.includes('https://drive.google.com/file/d/abc123def456/preview'));
  assert.equal(sandbox.window.daR4Panel.handleBack(), true, 'handleBack must intercept open Level 4 modal');
  assert.equal(dlg.open, false, 'Dialog must close on handleBack');
  assert.equal(frame.src, 'about:blank', 'Closing video modal must immediately clear iframe src');

  // Verify null/missing service amount renders "Not Set" and zero fake 0% discount
  assert.ok(r4Js.includes("origLabel: 'Not Set', discLabel: 'Not Set', aboveOriginal: false"));
  assert.ok(r4Js.includes("aboveOriginal: true"));
  assert.ok(r4Js.includes("s.state === 'CLOSED'"));
});

await test('r51_complete_api_actions_and_role_permissions', async () => {
  const seen = [];
  const DEV_USER = { id: 'dev1', roles: ['PRIMARY_DEV'], auditMode: false };
  const RM_USER = { id: 'rm1', roles: ['RM'], auditMode: false };
  const ADMIN_USER = { id: 'ad1', roles: ['SUPER_ADMIN'], auditMode: false };

  // Developer can read developer_dashboard & edit primary work/creatives, CANNOT read payments/accounts or approve creatives
  const hDev = makeHandler({ env, fetcher: makeMockFetcher({ user: DEV_USER, onRpc: p => seen.push(p) }) });
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'developer_dashboard', data: {} }))).status, 200);
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'primary_work_save', data: { customer_id: CUST_ID, r4_service_id: SVC_ID, requirement_collected: true, work_status: 'LIVE' } }))).status, 200);
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'creative_edit', data: { creative_id: CUST_ID, title: 'Edited Title', gdrive_url: 'https://drive.google.com/file/d/abc123def456/view' } }))).status, 200);
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'creative_approve', data: { creative_id: CUST_ID, decision: 'APPROVED' } }))).status, 403);
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'accounts_public', data: {} }))).status, 403);
  assert.equal((await hDev(mockReq({ action: 'r5', op: 'payment_redistribute', data: { customer_id: CUST_ID, allocations: [{ r4_service_id: SVC_ID, amount: 100 }] } }))).status, 403);

  // RM can read rm_dashboard & approve creative, CANNOT redistribute or save refund
  const hRm = makeHandler({ env, fetcher: makeMockFetcher({ user: RM_USER, onRpc: p => seen.push(p) }) });
  assert.equal((await hRm(mockReq({ action: 'r5', op: 'rm_dashboard', data: {} }))).status, 200);
  assert.equal((await hRm(mockReq({ action: 'r5', op: 'creative_approve', data: { creative_id: CUST_ID, decision: 'APPROVED', note: 'Looks good' } }))).status, 200);
  assert.equal((await hRm(mockReq({ action: 'r5', op: 'payment_redistribute', data: { customer_id: CUST_ID, allocations: [{ r4_service_id: SVC_ID, amount: 100 }] } }))).status, 403);

  // Admin can adjust split (payment_redistribute) & refund with proof metadata; invalid refund post_status rejected
  const hAdmin = makeHandler({ env, fetcher: makeMockFetcher({ user: ADMIN_USER, onRpc: p => seen.push(p) }) });
  assert.equal((await hAdmin(mockReq({ action: 'r5', op: 'accounts_public', data: {} }))).status, 200);
  assert.equal((await hAdmin(mockReq({ action: 'r5', op: 'payment_redistribute', data: { customer_id: CUST_ID, canonical_receipt_id: RCPT_ID, allocations: [{ r4_service_id: SVC_ID, amount: 3000 }], note: 'Adjust split' } }))).status, 200);
  assert.equal((await hAdmin(mockReq({ action: 'r5', op: 'refund_save', data: { customer_id: CUST_ID, r4_service_id: SVC_ID, refund_amount: 1000, refund_date: '2026-12-24', refund_account_id: CUST_ID, refund_scope: 'COMPLETE_CUSTOMER', post_status: 'PERMANENTLY_CLOSED', waive_remaining_due: true, reason: 'Cancelled', operational_stop_confirmed: true, refund_proof_provider: 'SUPABASE_STORAGE', refund_proof_ref: 'cust/ref.png', refund_proof_mime: 'image/png' } }))).status, 200);
  assert.equal((await hAdmin(mockReq({ action: 'r5', op: 'refund_save', data: { customer_id: CUST_ID, r4_service_id: SVC_ID, refund_amount: 1000, refund_date: '2026-12-24', post_status: 'PERMANENTLY_CLOSED', reason: 'No confirm', operational_stop_confirmed: false } }))).status, 400);
  assert.ok(seen.some(p => p.p_action === 'payment_redistribute'));
});

await test('r51_ui_overview_assignments_work_notes_and_dev_isolation', async () => {
  const r4Js = fs.readFileSync('crm/r4-payment-panel.js', 'utf8');
  const crmJs = fs.readFileSync('crm/crm.js', 'utf8');
  const r4Css = fs.readFileSync('crm/r4-payment-panel.css', 'utf8');

  // Ensure duplicate sw-recent removed & Overview/Services/Assignments/Work/Notes CSS + markup wired
  assert.ok(!crmJs.includes('Recent payments') || !crmJs.includes("className==='cp-card sw-recent'"), 'Duplicate Recent payments block must not appear in Customer Overview');
  assert.ok(crmJs.includes('r5-assignments-host') && !crmJs.includes("da157.details('Manage Project Assignments'"), 'Legacy Manage Project Assignments dropdowns must be replaced');
  assert.ok(crmJs.includes('mountRoleServiceDashboard') && crmJs.includes('mountRmDashboard'), 'Role-specific service dashboards must be wired');
  assert.ok(r4Js.includes("'Primary Project'") && r4Js.includes("'Month ' + mNo"), 'Overview must show Primary Project and its month separately');
  assert.ok(r4Js.includes('Design Approval (Design Only)') && r4Js.includes('isWeb'), 'Website stage must explicitly label Design Approval');
  assert.ok(r4Js.includes("'Developer Notes'") && r4Js.includes("'RM Notes'") && r4Css.includes('.r5-note-box.tone-purple') && r4Css.includes('.r5-note-box.tone-gold'));
  assert.ok(r4Js.includes('Continue Existing Campaign') && r4Js.includes('Start Fresh Campaign'));

  // Execute Developer Dashboard render in mock DOM and confirm ZERO ₹ / receipt / UTR / account leaks
  const makeNode = (tag) => {
    const node = {
      tagName: String(tag).toUpperCase(), children: [], className: '', textContent: '', value: '', isConnected: true,
      classList: { add() {}, remove() {} }, dataset: {}, style: {},
      append(...a) { for (const x of a) if (x && typeof x === 'object') this.children.push(x); },
      prepend(...a) { for (const x of a) if (x && typeof x === 'object') this.children.unshift(x); },
      replaceChildren(...a) { this.children = a.filter(x => x && typeof x === 'object'); },
      setAttribute() {}, addEventListener() {}, remove() {},
      querySelectorAll() { return []; }, querySelector() { return null; }
    };
    return node;
  };
  const collectText = (n) => {
    if (!n || typeof n !== 'object') return '';
    return [n.textContent || '', ...(n.children || []).map(collectText)].join(' ');
  };
  const devRoot = makeNode('div');
  const sb = {
    window: { history: { pushState() {} } }, history: { pushState() {} },
    document: { body: makeNode('body'), createElement: makeNode, createElementNS: () => makeNode('svg'), getElementById: () => null, querySelector: () => null },
    Intl, Date, Number, Array, Object, Promise, Math, String, Boolean, Error, console
  };
  vm.runInNewContext(r4Js, sb, { filename: 'crm/r4-payment-panel.js' });
  sb.window.daR4Panel.configure({
    api: async () => ({
      result: {
        role: 'PRIMARY_DEV',
        audit_mode: false,
        services: [{
          r4_service_id: SVC_ID, short_code: 'SV-1001', project_id: CUST_ID, project_code: 'DA-1002',
          customer_name: 'Demo Client', business_name: 'Demo Shop', instance_label: 'Meta Ads',
          category: 'PRIMARY', state: 'CLOSED', rm_name: 'Rahul RM', work_stage: 'CLOSED', running_days: 5,
          advance_verified: true, full_first_paid: false, first_live_approved: false
        }],
        closed_notices: [{ id: 'n1', title: 'Service Permanently Closed', body: 'Meta Ads closed. Work stopped.' }]
      }
    }),
    getUser: () => ({ id: 'dev1', roles: ['PRIMARY_DEV'], auditMode: false }),
    showMessage: () => {}
  });
  await sb.window.daR4Panel.mountRoleServiceDashboard(devRoot, { view: 'primary' });
  const rendered = collectText(devRoot);
  assert.ok(rendered.includes('Demo Shop') && rendered.includes('Meta Ads') && rendered.includes('Permanently Closed'));
  assert.ok(!/₹|UTR|Razorpay|Current Account|6000|8000|agreed_amount/i.test(rendered), 'Developer dashboard must expose ZERO financial values or bank details');

  // Verify Overview renders PRIMARY — MONTH N + individual service cards at runtime
  const ovRoot = makeNode('div');
  sb.window.daR4Panel.configure({
    api: async () => ({ result: {} }),
    getUser: () => ({ id: 'ad1', roles: ['SUPER_ADMIN'], auditMode: false }),
    showMessage: () => {}
  });
  sb.window.daR4Panel.mountR5Overview(ovRoot, { id: 'p1', customer: { id: CUST_ID } }, {
    customer_id: CUST_ID,
    receipts: [{canonical:{verification_state:'VERIFIED',canonical_amount:3000},balance:{allocated:3000,remaining:0}}],
    services: [
      { id: 's1', short_code: 'SV-1', instance_label: 'Meta Ads', category: 'PRIMARY', billing_type: 'MONTHLY', state: 'ACTIVE', current_month_number: 1, agreed_amount: 6000, verified_paid: 3000, remaining_due: 3000 },
      { id: 's2', short_code: 'SV-2', instance_label: 'Website', category: 'MAJOR', billing_type: 'ONE_TIME', state: 'ACTIVE', agreed_amount: 15000, verified_paid: 0, remaining_due: 15000 }
    ]
  });
  const ovTxt = collectText(ovRoot);
  assert.ok(ovTxt.includes('Total Verified Payment') && ovTxt.includes('₹3,000') && ovTxt.includes('Unallocated ₹0'),'Receipts summary remains visible with zero unallocated');
  assert.ok(ovTxt.includes('Primary Project') && ovTxt.includes('Month 1 · 1 service') && ovTxt.includes('Meta Ads') && ovTxt.includes('Major Project'), 'Overview runtime must show both project summaries, month and individual services');
});

console.log(`\nRESULT: ${passed}/${passed} R5 checks passed, 0 failed`);

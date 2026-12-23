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
  const playBtn = workHost.querySelectorAll('button').find(b => b.textContent.includes('Play Preview'));
  assert.ok(playBtn, 'Play Preview button must render');
  playBtn.click();
  const dlg = created.get('r5NestedDialog');
  assert.ok(dlg && dlg.open, 'Level 4 Creative Player dialog must open');
  const frame = dlg.querySelector('iframe');
  assert.ok(frame && frame.src.includes('https://drive.google.com/file/d/abc123def456/preview'));
  assert.equal(sandbox.window.daR4Panel.handleBack(), true, 'handleBack must intercept open Level 4 modal');
  assert.equal(dlg.open, false, 'Dialog must close on handleBack');
  assert.equal(frame.src, 'about:blank', 'Closing video modal must immediately clear iframe src');

  // Verify null/missing service amount renders "Not Set" and zero fake 0% discount
  assert.ok(r4Js.includes("return { origLabel: 'Not Set', discLabel: 'Not Set' }"));
  assert.ok(r4Js.includes("s.state === 'CLOSED'"));
});

console.log(`\nRESULT: ${passed}/${passed} R5 checks passed, 0 failed`);

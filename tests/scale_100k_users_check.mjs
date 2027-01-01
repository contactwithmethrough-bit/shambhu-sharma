import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const js = fs.readFileSync('crm/crm.js', 'utf8');
const api = fs.readFileSync('api/crm.mjs', 'utf8');
const sql = fs.readFileSync('supabase/migrations/20261231213000_scale_100k_users_pagination_indexes.sql', 'utf8');

const slice = (a, b) => {
 const start = js.indexOf(a);
 const end = js.indexOf(b, start + 1);
 assert.ok(start >= 0 && end > start, `Missing slice ${a} -> ${b}`);
 return js.slice(start, end);
};

// 1. SQL Migration structure & index contracts
assert.match(sql, /^\s*--[\s\S]*BEGIN;[\s\S]*COMMIT;\s*$/);
assert.equal(sql.split('$$').length % 2, 1);
assert.equal(sql.split('$fn$').length % 2, 1);
assert.match(sql, /CREATE INDEX IF NOT EXISTS customers_search_trgm_idx/);
assert.match(sql, /CREATE INDEX IF NOT EXISTS profiles_search_trgm_idx/);
assert.match(sql, /CREATE INDEX IF NOT EXISTS projects_search_trgm_idx/);
for (const stmt of sql.match(/CREATE INDEX[^;]+;/gi) || []) {
 assert.doesNotMatch(stmt, /concat_ws|::text/i, 'Index expressions must remain IMMUTABLE');
}
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.da_crm_list_users_page\(p_hash text, p_data jsonb DEFAULT '\{\}'::jsonb\)/);
assert.match(sql, /PERFORM crm\.require_admin\(u\);/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.da_crm_list_users_page\(text, jsonb\) FROM PUBLIC, anon, authenticated;/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.da_crm_list_users_page\(text, jsonb\) TO service_role;/);
assert.match(sql, /CREATE OR REPLACE FUNCTION public\.da_crm_r6_wallet\(p_hash text, p_action text, p_data jsonb\)/);
assert.match(sql, /WITH target_customers AS MATERIALIZED/);
assert.match(sql, /REVOKE ALL ON FUNCTION public\.da_crm_r6_wallet\(text, text, jsonb\) FROM PUBLIC, anon, authenticated;/);
assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.da_crm_r6_wallet\(text, text, jsonb\) TO service_role;/);
assert.ok(sql.includes('10000000'), 'Offset caps must support 10M+ records');

// 2. API boundary contracts
assert.match(api, /b\.action==='listUsersPage'/);
assert.match(api, /b\.action==='listUsers'\|\|b\.action==='listUsersPage'/);
assert.match(api, /d\.customer_ids\.length>250/);
assert.match(api, /limit<1\|\|limit>100\|\|!Number\.isInteger\(offset\)\|\|offset<0\|\|offset>10000000/);
assert.doesNotMatch(api, /offset>100000[^\d]|offset>1000000[^\d]/, 'No legacy 100k/1M offset caps left in api/crm.mjs');

// 3. Frontend eliminates all unpaginated listUsers calls
assert.equal([...js.matchAll(/api\(\s*['"]listUsers['"]/g)].length, 0, 'No unbounded api("listUsers") calls should remain in crm.js');
assert.match(js, /r6Wallet\('version'\)/);
assert.match(js, /next\.version===batch\.version/);

// 4. Behavioral checks on chunked r6_wallet & paginated user directory
const calls = [];
const makeNode = (tag = 'div', text = '', cls = '') => {
 const node = {
  tagName: String(tag).toUpperCase(),
  textContent: text ?? '',
  className: cls ?? '',
  classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  children: [],
  dataset: {},
  isConnected: true,
  hidden: false,
  append(...kids) { for (const k of kids) if (k != null) this.children.push(k); },
  prepend(...kids) { this.children.unshift(...kids); },
  insertBefore(n, ref) { const i = this.children.indexOf(ref); if (i >= 0) this.children.splice(i, 0, n); else this.children.push(n); },
  replaceChildren(...kids) { this.children = [...kids]; },
  click() { return this.onclick?.(); }
 };
 return node;
};
const nodes = {
 userList: makeNode('div'),
 createForm: makeNode('form'),
 coreBody: makeNode('div'),
 resetName: makeNode('span')
};
const ctx = vm.createContext({
 Promise, Set, Array, Number, Math, String, Error,
 document: { createDocumentFragment: () => makeNode('frag') },
 $: id => nodes[id] || makeNode('div'),
 el: (t, txt, cls) => makeNode(t, txt, cls),
 section: (p, title) => { const s = makeNode('section'); s.append(makeNode('h2', title)); p.append(s); return s; },
 readButton: (label, onclick) => Object.assign(makeNode('button', label), { onclick }),
 button: (label, onclick) => Object.assign(makeNode('button', label), { onclick }),
 form: (p, fields, submitLabel) => { const f = makeNode('form'); f.dataset.submit = submitLabel; p.append(f); return f; },
 replaceTableContent: (root, ...kids) => root.replaceChildren(...kids),
 info: (p, k, v) => p.append(makeNode('div', k + ': ' + v)),
 ui15AccountBadge: s => makeNode('span', s),
 ui15Badge: s => makeNode('span', s),
 textOrDash: v => v || '—',
 canManage: () => true,
 editable: () => true,
 auditMode: false,
 fullAccountRoles: ['RM', 'PRIMARY_DEV', 'MAJOR_DEV', 'CUSTOMER'],
 r3dUserTab: 'staff',
 target: null,
 navBack: () => {},
 navEnter: () => {},
 show: () => {},
 openPortalLinks: () => {},
 openCustomerWorkspace: () => {},
 openProjectFrom: () => {},
 daPearlFrost: { heading: (_k, t) => makeNode('h1', t) },
 me: { id: 'admin-1', roles: ['SUPER_ADMIN'] },
 accountView: null,
 privileged: () => true,
 da89Scope: () => false,
 r3eOverviewRead: null,
 enterAccountView: (id, kind, role) => ({ entered: true, id, kind, role }),
 api: async (action, body) => {
  calls.push({ action, body });
  if (action === 'r6_wallet') {
   const ids = body.data?.customer_ids || [];
   if (body.op === 'version') return { result: { version: 'ver-' + ids.length } };
   return { result: { mode: 'ADMIN', rows: ids.map(id => ({ id })), version: 'ver-' + ids.length } };
  }
  if (action === 'customer_workspace' && body.op === 'list') {
   return {
    result: Array.from({ length: 50 }, (_, i) => ({
     id: 'cust-' + (i + 1),
     display_name: 'Cust ' + (i + 1),
     business_name: 'Biz ' + (i + 1),
     email: 'c' + (i + 1) + '@example.test',
     leads_mode: 'ADBIRD_CRM',
     portal_user_id: 'pu-' + (i + 1),
     login_id: 'CUST' + (i + 1),
     account_state: i % 2 === 0 ? 'ACTIVE' : 'INACTIVE',
     account_version: 3
    }))
   };
  }
  if (action === 'listUsersPage') {
   const d = body.data || {};
   if (d.user_id) {
    return {
     users: [{ id: d.user_id, name: 'Test Customer', roles: ['CUSTOMER'], state: 'ACTIVE', loginId: 'CUST01', version: 2, email: 'cust@example.test', mobile: '9999999999', assignedProjects: 1 }],
     total: 1, hasMore: false
    };
   }
   const off = d.offset || 0;
   const lim = d.limit || 50;
   const isStaff = d.role_group === 'staff';
   return {
    users: Array.from({ length: off === 0 ? lim : 25 }, (_, i) => ({
     id: 'u-' + (off + i),
     name: (isStaff ? 'Staff ' : 'Cust ') + (off + i),
     loginId: 'ID' + (off + i),
     email: 'u' + (off + i) + '@example.test',
     assignedProjects: 2,
     state: 'ACTIVE',
     version: 1,
     roles: isStaff ? ['RM'] : ['CUSTOMER']
    })),
    total: 125,
    hasMore: off === 0
   };
  }
  return { result: {} };
 },
 core: async () => [],
 leads: async () => []
});

vm.runInContext(slice('const r6Wallet=(op,', 'function r6WalletProject('), ctx);
vm.runInContext(slice('// R3C: existing customer identity', 'async function r3dSource('), ctx);
vm.runInContext(slice('let staffListState=', 'function submit(id,fn)'), ctx);
vm.runInContext(slice('async function customerDirectoryData(', 'async function openCustomersDirectory('), ctx);
vm.runInContext(slice('async function openCustomerAccount(', '// Customers & Projects review:'), ctx);

const ids450 = Array.from({ length: 450 }, (_, i) => `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const walletBatch = await ctx.r6WalletListForIds(ids450);
const walletCalls = calls.filter(c => c.action === 'r6_wallet' && c.body.op === 'list');
assert.equal(walletCalls.length, 3);
assert.deepEqual(walletCalls.map(c => c.body.data.customer_ids.length), [200, 200, 50]);
assert.equal(walletBatch.rows.length, 450);

const versionCheck = await ctx.r6WalletVersionForIds(ids450);
assert.equal(versionCheck.version, walletBatch.version);

const dir = await ctx.customerDirectoryData('rahul', 0, 200);
const userPageCalls = calls.filter(c => c.action === 'listUsersPage');
assert.equal(userPageCalls.length, 2, '200 customer directory items load in two 100-row listUsersPage calls');
assert.equal(dir.users.length, 125);
assert.equal(dir.usersTotal, 125);

await ctx.loadUsers();
const staffCall = calls[calls.length - 1];
assert.equal(staffCall.action, 'listUsersPage');
assert.equal(staffCall.body.data.role_group, 'staff');
assert.equal(staffCall.body.data.limit, 50);

ctx.r3dUserTab = 'customers';
const beforeCustomerCalls = calls.length;
await ctx.loadUsers();
const custCalls = calls.slice(beforeCustomerCalls);
assert.ok(custCalls.every(c => c.action !== 'listUsers' && c.action !== 'listUsersPage'), 'Customers tab uses customer_workspace paginated list without fetching all users');
assert.equal(custCalls[0].action, 'customer_workspace');
assert.equal(custCalls[0].body.op, 'list');

const opened = await ctx.openCustomerAccount('00000000-0000-4000-8000-000000009999');
assert.deepEqual(opened, { entered: true, id: '00000000-0000-4000-8000-000000009999', kind: 'customer', role: 'CUSTOMER' });
const pkCall = calls[calls.length - 1];
assert.equal(pkCall.action, 'listUsersPage');
assert.equal(pkCall.body.data.user_id, '00000000-0000-4000-8000-000000009999');
assert.equal(pkCall.body.data.limit, 1);

const beforeMgmt = calls.length;
await ctx.openCustomerManagement('00000000-0000-4000-8000-000000008888');
const mgmtCalls = calls.slice(beforeMgmt);
assert.equal(mgmtCalls[0].action, 'listUsersPage');
assert.equal(mgmtCalls[0].body.data.user_id, '00000000-0000-4000-8000-000000008888');
assert.ok(nodes.coreBody.children.some(c => c.textContent?.includes('Test Customer')));

console.log('PASS: 100k+ pagination SQL indexes, bounded 200-ID r6_wallet chunking, paginated listUsersPage, and zero full-table user scans verified.');

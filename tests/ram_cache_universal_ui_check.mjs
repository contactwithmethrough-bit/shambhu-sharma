import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const js = fs.readFileSync('crm/crm.js', 'utf8');
const shell = fs.readFileSync('crm/crm-adaptive-shell.js', 'utf8');
const css = fs.readFileSync('crm/crm.css', 'utf8');

const slice = (a, b) => {
 const start = js.indexOf(a);
 const end = js.indexOf(b, start + 1);
 assert.ok(start >= 0 && end > start, `Missing slice ${a} -> ${b}`);
 return js.slice(start, end);
};

// 1. Structural contracts across RAM, SWR, and View Cache
assert.match(js, /const da88MaxEntries=320,da88MaxBytes=32\*1024\*1024;/);
assert.match(js, /daSwrMaxEntries=160,daSwrGlobalMax=2400,daSwrTtl=86400000/);
assert.match(js, /const da89MaxViews=64,da89MaxNodes=160000,da89MaxViewNodes=28000;/);
assert.match(js, /daSwrMarkStaleScope/);
assert.match(js, /if\(da89Views\.size<=16\)break;/);
assert.match(js, /new Promise\(resolve=>setTimeout\(resolve,260\)\)/);
assert.doesNotMatch(shell, /localStorage|fetch\(/);
assert.match(css, /\.crm-placeholder\.da-skeleton\{/);

// 2. Two-tier RAM cache & non-duplicating storage behavioral VM test
let now = 1_000_000;
let swrPuts = 0;
let revalidations = 0;
let clearedDisk = 0;
let markedStale = 0;
const actor = { id: 'admin-1', roles: ['SUPER_ADMIN'], superEditMode: false };

const ctx = vm.createContext({
 Map, Set, WeakMap, JSON, Math, Object, Array, String, Number, Boolean,
 Date: { now: () => now },
 me: actor,
 accountView: null,
 auditMode: false,
 navEpoch: 1,
 document: { hidden: false },
 dashboardReads: {},
 da88Ram: new Map(),
 da88Partitions: new Map(),
 da88MaxPartitions: 48,
 da88MaxTotalBytes: 128 * 1024 * 1024,
 da88Bytes: 0,
 da88TotalBytes: 0,
 da88Generation: 0,
 daSwrScopeKey: () => 'scope-1',
 daSwrPut: () => { swrPuts++; },
 daSwrClearScope: () => { clearedDisk++; },
 daSwrMarkStaleScope: () => { markedStale++; },
 daSwrRevalidate: () => { revalidations++; },
 daR11ReadClear: () => {},
 r3fClearWarm: () => {},
});

ctx.da88Bucket = function(panel = ctx.da88PanelId(), create = true) {
 if (!panel) return null;
 let b = ctx.da88Partitions.get(panel);
 if (!b && create) { b = { map: new Map(), bytes: 0, touched: now }; ctx.da88Partitions.set(panel, b); }
 return b;
};

vm.runInContext(
 slice('function da88PanelId(', 'function da88Bucket(') +
 slice('const da88MaxEntries=', 'const daSwrDbName=') +
 slice('function da88Clear(', '// UI.15.9.1:') +
 slice('function da89CoreKey(', 'function da89ReadTicket(') +
 slice('function da89AliasSafe(', 'async function da89MenuNavigation('),
 ctx
);

const ticket = ctx.da88Ticket('core', { op: 'list', data: { view: 'payment', offset: 0 } });
assert.ok(ticket);
assert.equal(ticket.softTtl, 180_000);
assert.equal(ticket.ttl, 1_800_000);

ctx.da88Put(ticket, { rows: [{ id: 'p1', name: 'Aarav' }] });
assert.equal(swrPuts, 1);

const bucket = ctx.da88Bucket(ticket.panelId, false);
const stored = bucket.map.get(ticket.key);
assert.equal(stored.parsed, undefined, 'Must not hold duplicate live parsed object graphs in RAM');
assert.equal(typeof stored.json, 'string');

// Fresh read (< 3 min) -> immediate hit, zero background revalidation
const fresh = ctx.da88Get(ticket);
assert.equal(fresh.rows[0].name, 'Aarav');
fresh.rows[0].name = 'MutatedByCaller';
assert.equal(ctx.da88Get(ticket).rows[0].name, 'Aarav', 'Caller mutation cannot corrupt cached entry');
assert.equal(revalidations, 0);

// Soft-expired read (> 3 min, < 30 min) -> instant 0ms stale hit + background SWR trigger
now += 185_000;
const softStale = ctx.da88Get(ticket);
assert.equal(softStale.rows[0].name, 'Aarav');
assert.equal(revalidations, 1, 'Soft-stale RAM entry serves instantly and triggers background revalidation');

// Cooldown prevents duplicate revalidation inside 45s
now += 10_000;
assert.equal(ctx.da88Get(ticket).rows[0].name, 'Aarav');
assert.equal(revalidations, 1);

// Hard-expired read (> 30 min) -> evicts and returns null
now += 1_900_000;
assert.equal(ctx.da88Get(ticket), null);

// Non-destructive write clears active RAM and marks disk SWR stale without wiping disk
ctx.da88Put(ticket, { rows: [] });
ctx.da88Clear(false);
assert.equal(markedStale, 1);
assert.equal(clearedDisk, 0);

// Explicit refresh/logout wipes disk SWR
ctx.da88Clear(true);
assert.equal(clearedDisk, 1);

// Universal UI route cache keys coverage
for (const key of [
 'r8-review:menu',
 'r8-review:r9:customers',
 'r4-billing',
 'r4-overdue',
 'r6-payment:123',
 'r10-service',
 'timeline:svc-1',
 'checklist:svc-1',
 'list:payment:',
]) {
 assert.ok(ctx.da89CoreKey(key), 'da89CoreKey should retain ' + key);
 assert.ok(ctx.da89AliasSafe(key), 'da89AliasSafe should allow ' + key);
}
assert.equal(ctx.da89CoreKey('payment-leaderboard'), false);
assert.equal(ctx.da89CoreKey('r4-record'), false);

console.log('PASS: low-GC single-string RAM cache, two-tier SWR, non-destructive disk invalidation, expanded da89 universal UI route retention.');

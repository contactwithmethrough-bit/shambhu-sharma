import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),panel=fs.readFileSync('crm/r4-payment-panel.js','utf8');
const slice=(src,a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
let calls=[],project,reads;
const setup=()=>{calls=[];project=deferred();reads=new Map();ctx.accountView=null;ctx.canOverview=()=>true;};
const ctx=vm.createContext({performance,accountView:null,canOverview:()=>true,
 r3fReadProject:(view,id,sig)=>{calls.push('project:'+id);return project.promise;},
 api:(action,{data},sig)=>{calls.push('workspace:'+data.customer_id);const d=deferred();reads.set(data.customer_id,d);return d.promise;}
});
vm.runInContext(slice(js,'function coldWalletWorkspace(','async function openWalletDetail('),ctx);
setup();
let ctrl=new AbortController(),job=ctx.coldReadWalletProject('payment','p','c',ctrl.signal);
assert.deepEqual(calls,['project:p','workspace:c'],'First click starts both requests without waiting');
reads.get('c').resolve({result:{id:'c'}});project.resolve({id:'p',customer:{id:'c'}});
assert.equal((await job)[1].id,'c');
setup();job=ctx.coldReadWalletProject('payment','p','stale',ctrl.signal);
reads.get('stale').resolve({result:{id:'stale'}});project.resolve({id:'p',customer:{id:'actual'}});
await new Promise(setImmediate);assert.ok(reads.has('actual'));reads.get('actual').resolve({result:{id:'actual'}});
assert.equal((await job)[1].id,'actual');
setup();ctx.accountView={};job=ctx.coldReadWalletProject('payment','p','c',ctrl.signal);
project.resolve({id:'p',customer:{id:'c'}});assert.equal((await job)[1],null);assert.deepEqual(calls,['project:p']);
setup();ctx.canOverview=()=>false;job=ctx.coldReadWalletProject('payment','p','c',ctrl.signal);
project.resolve({id:'p',customer:{id:'c'}});assert.equal((await job)[1],null);assert.deepEqual(calls,['project:p']);
setup();ctrl=new AbortController();job=ctx.coldReadWalletProject('payment','p','c',ctrl.signal);
ctrl.abort();project.resolve({id:'p',customer:{id:'c'}});reads.get('c').reject(new Error('aborted'));await assert.rejects(job);
setup();ctrl=new AbortController();job=ctx.coldReadWalletProject('payment','p','c',ctrl.signal);
project.resolve({id:'p',customer:{id:'c'}});reads.get('c').reject(Error('offline'));assert.equal((await job)[1],null);

let workspaceReads=0,role={isAdmin:true},out;
const pc=vm.createContext({host:{getUser:()=>({})},roleInfo:()=>role,wsCache:new Map(),r5Call:()=>{workspaceReads++;out=deferred();return out.promise;}});
vm.runInContext(slice(panel,'  function prepareCustomerWorkspace(','  function invalidateWorkspace('),pc);
let early=pc.prepareCustomerWorkspace('c',ctrl.signal);
assert.equal(workspaceReads,1);assert.equal(pc.wsCache.size,0,'No speculative insertion');
job=pc.readWorkspace('c',false,early);assert.equal(workspaceReads,1,'Mount adopts same in-flight promise');
out.resolve({id:'c'});assert.equal((await job).id,'c');
assert.equal(pc.prepareCustomerWorkspace('c',ctrl.signal),null);assert.equal(workspaceReads,1);
early=pc.prepareCustomerWorkspace('failure',ctrl.signal);job=pc.readWorkspace('failure',false,early);out.reject(Error('offline'));await assert.rejects(job);assert.ok(!pc.wsCache.has('failure'));
role={};assert.equal(pc.prepareCustomerWorkspace('x',ctrl.signal),null);
assert.ok(js.includes('detail.customer?.id===customerHint?earlyWorkspace:null'));
assert.ok(js.includes('loadOptions&&r3eNeedOptions()?core'));
assert.ok(js.includes('result.rows.length<500&&da89Scope(overviewTicket)'));
assert.ok(js.includes('openWalletDetail(p.id,p.customer?.id,preview)'));
assert.ok(js.includes('earlyWorkspace,refreshProject:'));
console.log('PASS: concurrent cold reads, correct project identity, scoped roles, cancellation, offline fallback, one in-flight workspace read, retry and guarded overview reuse.');
console.log('NOTE: mocked requests; real first-open timing depends on network and database.');

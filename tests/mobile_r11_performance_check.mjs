import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),shell=fs.readFileSync('crm/crm-adaptive-shell.js','utf8'),css=fs.readFileSync('crm/crm-adaptive-shell.css','utf8'),timeline=fs.readFileSync('crm/crm-live-timeline.js','utf8');
let now=10000,calls=0,network=[],writes=0,clears=0;
const ctx=vm.createContext({me:{id:'A',superEditMode:false},accountView:null,auditMode:false,navEpoch:2,da88Generation:0,document:{hidden:false},Date:{now:()=>now},AbortController,DOMException,JSON,Map,Error,
 navCopy:v=>JSON.parse(JSON.stringify(v)),da119ReadFetch:(_url,opts)=>{calls++;return new Promise((resolve,reject)=>{const abort=()=>reject(new DOMException('Aborted','AbortError'));if(opts.signal?.aborted)return abort();opts.signal?.addEventListener('abort',abort,{once:true});network.push({resolve:data=>resolve({r:{ok:true,status:200},data}),signal:opts.signal});});},
 fetch:async()=>{writes++;return {ok:true,json:async()=>({saved:true})}},dashboardRevision:0,da88Clear:()=>{ctx.da88Generation++;ctx.clearCache();clears++;},da89Clear:()=>{}
});
vm.runInContext(js.slice(js.indexOf('async function r3fRaceAbort'),js.indexOf('async function r3fReadProject'))+'\n'+js.slice(js.indexOf('const daR11ReadJobs='),js.indexOf('async function rawApi('))+'\nglobalThis.read=daR11ReadFetch;globalThis.clearCache=daR11ReadClear;globalThis.write=daR11WriteFetch;globalThis.cacheSize=()=>daR11ReadCache.size;globalThis.jobSize=()=>daR11ReadJobs.size;',ctx);
const opts=(signal,action='project_progress',op='detail',id='one')=>({method:'POST',body:JSON.stringify({action,op,data:{id}}),signal});
const a=new AbortController(), b=new AbortController();
const first=ctx.read('/api/crm',opts(a.signal),{retain:true}), second=ctx.read('/api/crm',opts(b.signal),{retain:true});
assert.equal(calls,1,'Identical concurrent reads share one request');a.abort();await assert.rejects(first,/Abort/);assert.equal(network[0].signal.aborted,false,'One subscriber cannot cancel the other');
network[0].resolve({result:{n:1}});const r=await second;r.data.result.n=99;
const cached=await ctx.read('/api/crm',opts(),{retain:true});assert.equal(cached.data.result.n,1);assert.equal(calls,1);
now+=20001;const expired=ctx.read('/api/crm',opts(),{retain:true});assert.equal(calls,2);network[1].resolve({result:{n:2}});await expired;
const fresh=ctx.read('/api/crm',opts(),{retain:true,fresh:true});assert.equal(calls,3);network[2].resolve({result:{n:3}});await fresh;
ctx.me={id:'B',superEditMode:false};const changed=ctx.read('/api/crm',opts(),{retain:true});assert.equal(calls,4);network[3].resolve({result:{n:4}});await changed;
await ctx.write('/api/crm',opts(undefined,'project_progress','save'));assert.equal(writes,1);assert.equal(clears,2);assert.equal(ctx.cacheSize(),0);
const c=new AbortController(), lone=ctx.read('/api/crm',opts(c.signal),{retain:true});c.abort();await assert.rejects(lone,/Abort/);assert(network[4].signal.aborted);assert.equal(ctx.jobSize(),0);
const oldScope=ctx.read('/api/crm',opts(),{retain:true});ctx.accountView={user:{id:'different'}};network[5].resolve({result:{n:6}});await assert.rejects(oldScope,/Workspace changed/);assert.equal(ctx.cacheSize(),0);
const relative=ctx.read('/api/crm',opts(undefined,'core','detail'),{retain:true});network[6].resolve({result:{n:7}});await relative;assert.equal(ctx.cacheSize(),0,'Core uses existing cache, not a duplicate retained cache');
const pending=ctx.read('/api/crm',opts(),{retain:true});ctx.clearCache();await assert.rejects(pending,/Abort/);
assert(timeline.includes('retain:true,fresh'));assert(timeline.includes('if(next!==signature)'));
assert(js.includes('const da119SpeculativeReads=false'));
assert(js.includes('expires:row.ts+ttl'));assert(js.includes('entry.expires>Date.now()'));
const classes=new Set(['da-shell-home']),events=new Map(),timers=new Map();let timer=0;
const hctx=vm.createContext({document:{hidden:false,body:{classList:{contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k)}},querySelectorAll:()=>[]},dockHeader:{addEventListener:(k,f)=>events.set(k,f),removeEventListener:(k)=>events.delete(k)},matchMedia:()=>({matches:false}),setTimeout:(f,ms)=>{timers.set(++timer,{f,ms});return timer},clearTimeout:t=>timers.delete(t)});
vm.runInContext(shell.slice(shell.indexOf('let daShellCollapseTimer='),shell.indexOf('// The approved Home header'))+'\nglobalThis.start=daShellHeaderReturn;globalThis.cancel=daShellCancelDeparture;globalThis.greet=daShellGreetingText;',hctx);
hctx.start();assert(classes.has('da-shell-returning'));events.get('animationend')({target:hctx.dockHeader,animationName:'daR28GreetingReveal',pseudoElement:''});assert(classes.has('da-shell-returning'));events.get('animationend')({target:hctx.dockHeader,animationName:'daR28HeaderDown',pseudoElement:'::before'});assert(!classes.has('da-shell-returning'));assert.equal(timers.size,0);
hctx.start();events.get('animationcancel')({target:hctx.dockHeader,animationName:'daR28HeaderDown',pseudoElement:'::before'});assert(!classes.has('da-shell-returning'));
hctx.start();[...timers.values()][0].f();assert(!classes.has('da-shell-returning'));
hctx.start();hctx.cancel();assert(!classes.has('da-shell-returning'));
assert.deepEqual([0,4,5,11,12,16,17,23].map(hctx.greet),['Good evening','Good evening','Good morning','Good morning','Good afternoon','Good afternoon','Good evening','Good evening']);
assert(css.includes('transition:none!important; /* R28: final geometry immediately')&&!css.includes('transition:height var(--da-route-duration)'));
assert(css.includes('#daShellGrowth{display:none!important}'));
assert(!shell.includes('cloneNode('));
console.log('PASS R11: shared read, independent cancel, scope separation, TTL, forced fresh poll, no retained core duplicates, write invalidation, animation end/cancel/fallback, time boundaries, growth clearance.');

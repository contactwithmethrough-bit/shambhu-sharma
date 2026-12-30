import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),ui=fs.readFileSync('crm/crm-support-v118.js','utf8'),html=fs.readFileSync('crm/index.html','utf8');
let now=0,seq=0,requests=[],writes=0,rawCalls=0,signouts=0;
const timers=new Map(),listeners={};
let text='—',visible=true;
const badge={isConnected:true,parentElement:{closest:()=>visible?null:{}},classList:{contains:()=>false},get textContent(){return text},set textContent(v){writes++;text=v}};
let behavior=async()=>({ok:true,json:async()=>({result:{unread:3}})});
const context=vm.createContext({
 me:{id:'owner',roles:['ADMIN']},accountView:null,auditMode:false,pending:false,readNavigation:null,
 document:{hidden:false,querySelectorAll:()=>[badge],addEventListener:(evt,fn)=>{listeners[evt]=fn}},
 Date:{now:()=>now},AbortController,Error,Number,
 setTimeout:(fn,ms)=>{timers.set(++seq,{fn,ms});return seq;},clearTimeout:id=>timers.delete(id),
 fetch:async(url,opts)=>{requests.push(opts);return behavior(opts);},
 rawApi:async()=>{rawCalls++;return {result:{ok:true}}},signedOut:()=>{signouts++}
});
const evalCode=s=>vm.runInContext(s,context);
vm.runInContext(ui.slice(0,ui.indexOf('function r7CustomerBell')),context);
async function tick(ms){
 now+=ms;
 const t=[...timers].find(([,x])=>x.ms===ms);assert.ok(t,'timer '+ms);
 timers.delete(t[0]);await t[1].fn();
}
evalCode('r7StartPoll()');assert.equal(requests.length,0);
context.pending=true;await tick(15000);assert.equal(requests.length,0,'foreground busy suppresses poll');
context.pending=false;await tick(60000);assert.equal(requests.length,1);assert.equal(text,'3');assert.equal(writes,1);
await tick(60000);assert.equal(writes,1,'same unread count does not mutate DOM');
visible=false;await tick(60000);assert.equal(requests.length,2,'invisible badge skips poll');
visible=true;context.document.hidden=true;await tick(60000);assert.equal(requests.length,2);
context.document.hidden=false;
behavior=async()=>({ok:false,status:403,json:async()=>({error:'Denied'})});
await tick(60000);assert.equal(rawCalls,0);assert.equal(signouts,0);assert.equal(text,'3');
let release;
behavior=opts=>new Promise(resolve=>{release=()=>resolve({ok:true,json:async()=>({result:{unread:99}})});});
now+=60000;const t=[...timers].find(([,x])=>x.ms===60000);timers.delete(t[0]);const work=t[1].fn();
assert.equal(requests.at(-1).signal.aborted,false);evalCode('r7PausePoll()');assert.equal(requests.at(-1).signal.aborted,true);release();await work;assert.equal(text,'3');
behavior=async()=>({ok:true,json:async()=>({result:{rows:[]}})});
const read=await evalCode("r7Api('tickets',{})");assert.equal(read.rows.length,0);assert.equal(rawCalls,0);
await evalCode("r7Api('mark_read',{key:'x'})");assert.equal(rawCalls,1,'writes retain old guarded API');
context.auditMode=true;await assert.rejects(evalCode("r7Api('mark_read',{key:'x'})"),/Read-only/);
context.auditMode=false;
evalCode('r7StopPoll()');assert.equal(timers.size,0);
for(const name of ['r3fWarmOne','r3fPumpWarm','r3fWarmProjects','r3fPumpMenu','r3fWarmMenuViews','r3fPrioritizeMenu','r3fProjectButton']){
 const start=js.indexOf('function '+name+'(');assert.ok(start>=0);assert.ok(js.slice(start,start+160).includes('if(!da119SpeculativeReads)return'),name);
}
assert.ok(js.includes('const da119SpeculativeReads=false'));
assert.ok(js.includes('da88Get(da88Read)')&&js.includes('da89RestoreCore(prev,retained,true)'),'visited page cache retained');
assert.ok(js.includes('r7PausePoll();'));
vm.runInContext(js.slice(js.indexOf('async function da119ReadFetch('),js.indexOf('async function rawApi(')),context);
behavior=opts=>new Promise((resolve,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted')),{once:true}));
const timed=evalCode("da119ReadFetch('/api/crm',{})");
const rejection=assert.rejects(timed,/Request timed out/);
const deadline=[...timers].find(([,x])=>x.ms===20000);assert.ok(deadline);
timers.delete(deadline[0]);deadline[1].fn();await rejection;
assert.equal(timers.size,0);
const outer=new AbortController();context.outer=outer;
const cancelled=evalCode("da119ReadFetch('/api/crm',{signal:outer.signal})");const aborted=assert.rejects(cancelled,/aborted/);outer.abort();await aborted;
assert.equal(timers.size,0);
assert.ok(js.includes("read?await daR11ReadFetch('/api/crm',options):await daR11WriteFetch("),'only reads use timeout');

assert.equal(html.split('crm.js?v=workspace-119').length,2);
assert.equal(html.split('crm-support-v118.js?v=119').length,2);
console.log('PASS: foreground-first loading, bounded isolated badge polling, cancellation, hidden/busy suppression, unchanged badge DOM, role guard, retained cache, asset versions.');
console.log('NOTE: simulated scheduler; live browser timing and production network speed are not measured.');

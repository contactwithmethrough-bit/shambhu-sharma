import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-master-ui.css','utf8');
const chunk=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j);};
let privileged=true;
const calls=[];
const listFrame={key:'list:payment:'},overviewFrame={key:'payment-overview'},home={key:'dashboard'};
const ctx={AbortController,privileged:()=>privileged,navCurrent:listFrame,navStack:[home],
 restoreNavFrame:async(frame,parents)=>{calls.push(['restore',frame.key]);ctx.navCurrent=frame;ctx.navStack=parents;},
 openCore:async(view,label)=>{calls.push(['openCore',view,label]);ctx.navStack.push(ctx.navCurrent);ctx.navCurrent=listFrame;},
 openPaymentOverview:async()=>{calls.push(['overview']);ctx.navStack.push(ctx.navCurrent);ctx.navCurrent=overviewFrame;}};
vm.createContext(ctx);vm.runInContext(chunk('async function r532OpenPaymentTab(', 'function r532PaymentHeader(')+chunk('function r532PaymentFilters(', 'async function drawList('),ctx);
await ctx.r532OpenPaymentTab('history');assert.equal(calls.length,0);
await ctx.r532OpenPaymentTab('overview');assert.deepEqual(calls,[['overview']]);assert.equal(ctx.navCurrent,overviewFrame);
await ctx.r532OpenPaymentTab('history');assert.equal(ctx.navCurrent,listFrame);assert.deepEqual(calls.at(-1),['restore','list:payment:']);assert.equal(ctx.navStack.length,1);
ctx.navCurrent=overviewFrame;ctx.navStack=[home];await ctx.r532OpenPaymentTab('history');assert.deepEqual(calls.at(-1),['openCore','payment','Payment History']);
privileged=false;const prev=calls.length;await ctx.r532OpenPaymentTab('overview');assert.equal(calls.length,prev);
const names=['all','paid','partial','overdue','held','promise','corrections','noServices'];
const filters={children:names.map(filter=>({dataset:{filter},setAttribute(k,v){this[k]=v;}}))};
const list={hidden:false},status={textContent:''};
const job=(id,model)=>({id,model,card:{hidden:false,classList:{toggle(k,v){this[k]=v;}}}});
const jobs=[job('paid',{paid:true,partial:false,overdue:false}),job('part',{paid:false,partial:true,overdue:false}),job('late',{paid:false,partial:false,overdue:true}),job('hold',{held:true}),job('promise',{promise:true}),job('none',{noServices:true}),job('unknown',null)];
let remembered='',valid=true,scope=true,authorized=true,generation=1,requests=[];
const apply=ctx.r532PaymentFilters({jobs,filters,list,status,valid:()=>valid,scopeValid:()=>scope,getGeneration:()=>generation,correctionAllowed:()=>authorized,
 remember:key=>remembered=key,
 readCorrection:(id,signal)=>new Promise(resolve=>requests.push({id,signal,resolve}))});
const shown=()=>jobs.filter(j=>!j.card.hidden).map(j=>j.id);
await apply('all');assert.equal(shown().length,7);assert.equal(requests.length,0);
for(const [key,id] of [['partial','part'],['paid','paid'],['overdue','late'],['held','hold'],['promise','promise'],['noServices','none']]){
 await apply(key);assert.deepEqual(shown(),[id]);assert.equal(remembered,key);assert.equal(filters.children.filter(f=>f['aria-pressed']==='true').length,1);assert.equal(requests.length,0);
}
let correction=apply('corrections');assert.equal(list.hidden,true);assert.deepEqual(shown(),[]);assert.equal(requests.length,3);
await apply('partial');assert.equal(list.hidden,false);assert.deepEqual(shown(),['part']);assert.ok(requests.every(r=>r.signal.aborted));
for(const r of requests)r.resolve([{state:'PENDING'}]);await correction;assert.deepEqual(shown(),['part']);assert.match(status.textContent,/1 of 7/);
requests=[];correction=apply('corrections');for(let i=0;i<7;i++){await new Promise(r=>setImmediate(r));requests[i].resolve(requests[i].id==='hold'?[{state:'PENDING'}]:[]);}
await correction;assert.equal(list.hidden,false);assert.deepEqual(shown(),['hold']);
await apply('all');assert.equal(shown().length,7);assert.equal(jobs[3].card.classList['ap2-corrections'],false);
authorized=false;requests=[];await apply('corrections');assert.equal(requests.length,0);assert.equal(remembered,'all');
authorized=true;correction=apply('corrections');generation++;for(const r of requests)r.resolve([]);await correction;assert.equal(list.hidden,false);assert.match(status.textContent,/unavailable/);
valid=false;await apply('partial');assert.deepEqual(shown(),[]);
// Cached aliases must validate mounted route/DOM rather than the original frame.
assert.match(js,/navCurrent\?\.key==='list:payment:'\+\(state.kind\|\|''\)&&root.contains\(filters\)&&filters.isConnected/);
assert.match(css,/:is\(\.ap2-cards,\.ap2-customer\)\[hidden\]\{display:none!important\}/);
assert.match(css,/\.r532-payment-header\.r532-payment-header .ap2-heading h1\{font-size:clamp\(16px,4\.7vw,19px\)!important/);
assert.match(js,/if\(integrated\)r532PaymentHeader\(root,'overview',button\('Refresh'/);
assert.match(js,/root.append\(grid\);ui15Alert\(root,t.entries.filter\(paymentOverdue\).length/);
assert.match(js,/const t=periodTotals\(rows\);\s*if\(filter==='all'\)/);
console.log('PASS: two-tab entry and cached parent return, role restriction, all filters, empty/unknown records, correction race cancellation, permission invalidation, hidden CSS and compact header.');

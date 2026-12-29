import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8');
const start=js.indexOf('function walletRowPreview(');
const end=js.indexOf(' const root=$(\'coreBody\'),m=walletWorkspaceModel',start);
assert.ok(start>=0&&end>start);
const calls=[],nodes=[];
const node=(tag,text,cls)=>({tag,text,cls,children:[],dataset:{},append(...children){this.children.push(...children);},setAttribute(){},});
let resolve,reject;
const ctx=vm.createContext({performance,console:{info(){}},me:{id:'actor'},accountView:null,canOverview:()=>true,
 r3fScope:()=>({actor:'actor'}),r3fValid:s=>s.actor==='actor'&&ctx.me?.id==='actor',da90Generation:1,istDate:()=> '2026-12-28',
 navCopy:x=>({...x}),viewState:{view:'payment'},readNavigation:{signal:new AbortController().signal},navCurrent:null,
 navEnter:(key,restore)=>{calls.push('enter');ctx.navCurrent={key,restore};},show:()=>calls.push('show'),
 scheduleRouteEntry:()=>calls.push('entry'),r3fReadyRead:()=>calls.push('ready'),r3fPrepare:fn=>fn(ctx.readNavigation.signal),
 coldReadWalletProject:()=>{calls.push('read');return new Promise((a,b)=>{resolve=a;reject=b;});},
 el:node,readButton:(text,fn)=>({...node('button',text),fn}),navBack:()=>{}, $:()=>({}),
 replaceTableContent:(root,screen)=>{nodes.push(screen);calls.push('draw');}
});
vm.runInContext(js.slice(start,end)+' return ready;\n}',ctx);
const p={id:'p',customer:{id:'c',display_name:'Customer',business_name:'Business'},short_code:'DA-123'};
const preview=ctx.walletRowPreview(p,'payment');
const flat=n=>[n,...n.children.flatMap(flat)];
let job=ctx.openWalletDetail('p','c',preview);
assert.deepEqual(calls,['enter','show','draw','entry','read'],'Card is mounted before request settles');
const loading=flat(nodes[0]);assert.ok(loading.some(n=>n.tag==='h2'&&n.text==='Customer'));assert.ok(loading.some(n=>n.tag==='small'&&n.text.startsWith('Business')));
assert.ok(loading.some(n=>n.text==='Loading payment details…'));
assert.ok(!loading.some(n=>/Add Payment|Corrections|₹/.test(n.text||'')));
assert.ok(nodes[0].cls.includes('r3f-streaming'));
resolve([p,{receipts:[]}]);await job;
assert.equal(calls.filter(x=>x==='enter').length,1);assert.equal(calls.at(-1),'ready');
calls.length=0;nodes.length=0;
ctx.da90Generation=2;
job=ctx.openWalletDetail('p','c',preview);
assert.deepEqual(calls,['read'],'Stale list cannot render identity');resolve([p,null]);await job;
assert.equal(calls.filter(x=>x==='enter').length,1);
ctx.da90Generation=1;calls.length=0;nodes.length=0;
job=ctx.openWalletDetail('p','c',preview);reject(Error('offline'));await assert.rejects(job);
assert.ok(flat(nodes.at(-1)).some(n=>n.text==='Retry'));
calls.length=0;nodes.length=0;
const controller=new AbortController();ctx.readNavigation={signal:controller.signal};
job=ctx.openWalletDetail('p','c',preview);controller.abort();resolve([p,null]);await assert.rejects(job);
assert.ok(!calls.includes('ready'));assert.equal(nodes.length,1,'Cancelled navigation cannot paint a later result');
assert.ok(js.includes('preview.generation===da90Generation'));assert.ok(js.includes('preview.day===istDate()'));
assert.ok(js.includes('walletPreviewAllowed(preview,state,id,customerHint)'));
console.log('PASS: immediate identity-only screen, no premature amounts/actions, one route, stale generation rejection, retry, cancellation.');
console.log('NOTE: mock navigation, real Android rendering and first-open API timings remain unmeasured.');

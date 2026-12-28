import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const js=fs.readFileSync('crm/crm.js','utf8'),html=fs.readFileSync('crm/index.html','utf8');
const slice=(a,b)=>{const start=js.indexOf(a),end=js.indexOf(b,start+1);assert.ok(start>=0&&end>start,a);return js.slice(start,end);};
const actor={id:'rm'},scope={actor,ctx:null,mode:false,epoch:1};
let allowed=true,valid=true,fetches=0,serviceReads=0,selector;
const row=(id,customer,state='OPERATIONAL')=>({id,customer:{id:customer},state,assignments:[{role:'RM',id:'rm'}],get services(){serviceReads++;return [{category:'PRIMARY',billing_type:'MONTHLY',state:'ACTIVE',label:'Meta Ads'}];},primary:{meta_status:'META ADS IS LIVE',campaign_start_date:'2026-12-01'}});
const rows=[row('a','1'),row('b','1'),row('c','2','ARCHIVED')];
const ctx=vm.createContext({
 AbortController,DOMException,Date,continuityPlatforms:{META:'Meta Ads',GOOGLE:'Google Ads'},
 monthlyPrimary:s=>s.category==='PRIMARY'&&s.billing_type==='MONTHLY'&&['ACTIVE','PAUSED'].includes(s.state),
 canOverview:()=>allowed,overviewView:()=> 'rm',r3fScope:()=>scope,r3fValid:s=>valid&&s===scope,istDate:()=> '2026-12-28',
 da90Generation:1,da89Scope:x=>!!x&&x.actor===actor&&x.epoch===scope.epoch&&x.generation===ctx.da90Generation&&x.day==='2026-12-28',
 r3eOverviewRead:null,rmOverview:()=>true,me:actor,readProjectPages:async()=>{fetches++;return {rows,complete:true};}
});
vm.runInContext(slice('const cpReviewBands=','function cpReviewCard('),ctx);
vm.runInContext(slice('async function readOverviewProjects(','function periodTotals('),ctx);
let model=await ctx.cpReviewData();
assert.equal(model.active.length,1);assert.equal(model.groups.length,2);assert.equal(serviceReads,0,'Customer counts do not touch other tabs’ services');
assert.equal(fetches,1);
await ctx.cpReviewData();assert.equal(fetches,1);
await ctx.readOverviewProjects();assert.equal(fetches,1,'Shared complete overview avoids a second network read');
assert.equal(model.primary.length,3);assert.ok(serviceReads>0);
const before=serviceReads;assert.equal(model.primary.length,3);assert.equal(serviceReads,before,'Tab computation memoized');
ctx.da90Generation++;await ctx.cpReviewData();assert.equal(fetches,2,'Generation invalidation refetches');
const cancel=new AbortController();cancel.abort();await assert.rejects(ctx.cpReviewData(cancel.signal),/abort/i);
ctx.da90Generation++;ctx.readProjectPages=async()=>({rows:[{...rows[0],assignments:[{role:'RM',id:'other'}]}],complete:true});
await assert.rejects(ctx.cpReviewData(),/Assigned project scope/);

vm.runInContext(slice('function cpReviewMountDeck(','async function cpReviewOpen('),ctx);
let active=0,total=0;
const entries=[{id:'Active',nodes:['active'],load:()=>active++},{id:'Total',nodes:['total'],load:()=>total++}];
function host(section){return {closest:()=>({wsReviewState:{section},wsReviewTab:'Customers'}),replaceChildren(...nodes){this.children=nodes;}};}
let h=host('Active');ctx.cpReviewMountDeck(h,entries);assert.deepEqual(h.children,['active']);assert.equal(active,1);assert.equal(total,0);
h=host('Total');ctx.cpReviewMountDeck(h,entries);assert.deepEqual(h.children,['total']);assert.equal(active,1);assert.equal(total,1);
assert.ok(js.includes("if(!state.section){"));
assert.ok(js.indexOf("if(!state.section){",js.indexOf('async function cpReviewOpen('))<js.indexOf('const data=await r3fPrepare(cpReviewData);',js.indexOf('async function cpReviewOpen(')));
vm.runInContext(slice('function dashboardPreviewWhenVisible(','async function dashboardCampaignPreview('),ctx);
let observer,launches=0;
const parent={isConnected:true};
ctx.$=()=>({contains:x=>x===parent});
ctx.IntersectionObserver=class{constructor(cb,options){this.cb=cb;this.options=options;observer=this;}observe(node){assert.equal(node,parent);}disconnect(){this.closed=true;}};
let ctrl=new AbortController();
ctx.dashboardPreviewWhenVisible(parent,()=>true,ctrl.signal,()=>launches++);
assert.equal(launches,0);observer.cb([{isIntersecting:false}]);assert.equal(launches,0);
observer.cb([{isIntersecting:true}]);observer.cb([{isIntersecting:true}]);
assert.equal(launches,1);assert.ok(observer.closed);
ctrl=new AbortController();ctx.dashboardPreviewWhenVisible(parent,()=>true,ctrl.signal,()=>launches++);ctrl.abort();
assert.ok(observer.closed);observer.cb([{isIntersecting:true}]);assert.equal(launches,1,'Leaving dashboard cancels deferred work');
ctx.IntersectionObserver=undefined;ctrl=new AbortController();ctx.dashboardPreviewWhenVisible(parent,()=>true,ctrl.signal,()=>launches++);assert.equal(launches,2,'Older browsers retain feature');
assert.ok(js.includes('await Promise.all([projectsJob,campaignsJob]);if(current()){snapshot.summaryReady=true;snapshot.resume?.(preview.signal);'));
assert.equal(js.split('!expanded||!visibleRows.includes(row)').length-1,2);
assert.ok(html.includes('crm.js?v=workspace-119-perf-10'));
console.log('PASS: lazy customer/major/monitoring section mount, memoized tab model, shared overview read, scope/abort guards, viewport-gated campaign loading, and cache version.');
console.log('NOTE: mocked API and DOM; actual mobile network speed, backend time and layout still require device testing.');

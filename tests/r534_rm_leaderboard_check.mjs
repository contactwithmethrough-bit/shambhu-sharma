import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-master-ui.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
const chunk=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j);};
let allowed=false,calls=0;
const ctx=vm.createContext({me:{id:'admin'},privileged:()=>allowed,accountView:null,auditMode:false,core:async()=>{calls++;return {people:[]};}});
vm.runInContext(chunk('function r533ReceiptMonths(', 'function r533Svg(')+chunk('const r534CanRank=', 'function r534LeaderboardLink('),ctx);
const person=(id,name,role='RM')=>({id,name,role});
const receipt=(amount,date,state='VERIFIED')=>({amount,received_date:date,verification_state:state});
const project=(id,assignments,total,receipts,customer=id)=>({id,assignments,customer:{id:customer},periods:[{expected:total,verified_total:total,receipts}]});
const A=person('a','RM Alpha'),B=person('b','RM Beta'),C=person('c','RM Gamma'),D=person('d','not an RM','ADMIN');
const rows=[project('p1',[A],100,[receipt(100,'2026-12-01'),receipt(999,'2026-12-02','PENDING')],'customer1'),project('p2',[A],20,[receipt(20,'2026-11-01')],'customer1'),project('p3',[B],200,[receipt(200,'2026-11-01')]),project('p4',[],900,[receipt(900,'2026-12-01')])];
const pack=ctx.r534RMGroups(rows,[A,B,C,D]),groups=pack.groups;
assert.equal(groups.length,3);assert.equal(pack.unassigned.length,1);
assert.equal(groups.find(x=>x.id==='a').customers.size,1);assert.equal(groups.find(x=>x.id==='a').rows.length,2);
assert.equal(groups.find(x=>x.id==='c').rows.length,0);
const data=ctx.r534RankData(groups,'2026-12-25');assert.equal(data.monthlyAvailable,true);
const result=(data,period,month)=>JSON.parse(JSON.stringify(ctx.r534RankOrder(data,period,month))).map(({id,value,rank})=>({id,value,rank}));
assert.deepEqual(result(data,'monthly','2026-12'),[{id:'a',value:10000,rank:1},{id:'b',value:0,rank:2},{id:'c',value:0,rank:2}]);
assert.deepEqual(result(data,'monthly','2026-11'),[{id:'b',value:20000,rank:1},{id:'a',value:2000,rank:2},{id:'c',value:0,rank:3}]);
assert.deepEqual(result(data,'lifetime',''),[{id:'b',value:20000,rank:1},{id:'a',value:12000,rank:2},{id:'c',value:0,rank:3}]);
assert.throws(()=>ctx.r534RMGroups([...rows,rows[0]],[A,B]),/attribution/);
assert.throws(()=>ctx.r534RMGroups([project('bad',[A,B],1,[])],[A,B]),/Conflicting/);
const missing=ctx.r534RankData(ctx.r534RMGroups([project('x',[A],1,undefined)],[]).groups,'2026-12-25');
assert.equal(ctx.r534RankOrder(missing,'monthly','2026-12'),null);assert.equal(result(missing,'lifetime','')[0].value,100);
assert.equal(await ctx.r534Directory(),null);assert.equal(calls,0);
allowed=true;ctx.accountView={user:{id:'rm'}};assert.equal(await ctx.r534Directory(),null);assert.equal(calls,0);
ctx.accountView=null;ctx.auditMode=true;assert.equal(await ctx.r534Directory(),null);assert.equal(calls,0);
ctx.auditMode=false;assert.equal((await ctx.r534Directory()).length,0);assert.equal(calls,1);
assert.match(js,/\['Payments',\(\)=>openCore\(overviewView\(\),overviewLabel\(\)\)\]/);
assert.match(js,/if\(\(rmId!==null\|\|filter==='leaderboard'\)&&!r534CanRank\(\)\)throw/);
assert.match(js,/const scoped=selected===null\?allRows:groups.groups.find\(g=>g.id===selected\).rows/);
assert.match(js,/\(\)=>openPaymentOverview\(key,selected\)/);
assert.match(js,/\(\)=>openPaymentOverview\('record',selected\)/);
assert.match(js,/if\(rmId!==null&&!groups\?\.groups.some\(g=>g.id===rmId\)\)throw/);
assert.match(js,/if\(b===null&&a>0\)r533SvgNode\(svg,'circle'/);
assert.match(js,/r534-month-history/);
assert.match(js,/r534Champion\(ranked\[0\],mode,month,ranked\[1\]\?\.rank===1\)/);
assert.match(js,/if\(ranked\[0\].value>0\)/);
assert.doesNotMatch(chunk('function da89CoreKey(', 'function da89ReadTicket('),/payment-leaderboard/);
assert.match(css,/r534-cup-reveal 1.75s[^;]* 1 both!important/);
assert.match(css,/prefers-reduced-motion:reduce[\s\S]*\.r534-trophy-motion[\s\S]*animation:none!important/);
assert.match(css,/\.r534-champion-main\{[^}]*grid-template-columns:minmax\(0,1.28fr\) minmax\(0,1fr\)/);
assert.match(css,/\.r534-champion h2\{font-size:clamp\(15px,4.6vw,21px\)/);
assert.match(css,/\.r534-kpis\{display:grid!important;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(html,/crm\.js\?v=r539-desktop-workspace-1/);
console.log('PASS: dashboard Payments goes to list; assigned/zero/unassigned RM scope; no duplicate projects, assignment conflict, monthly and lifetime rankings, ties, invalid dates, scoped drilldowns, admin-only directory, responsive champion and finite/reduced-motion animation.');
// Exercise the actual overview renderer with a minimal DOM/authorized-read harness.
class N{
 constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];this.dataset={};this.attributes={};this.isConnected=true;this.classList={add:(...c)=>{this.className+=' '+c.join(' ');}};}
 append(...n){this.children.push(...n);}
 replaceChildren(...n){this.children=[...n];}
 setAttribute(k,v){this.attributes[k]=v;}
 addEventListener(k,v){this['on'+k]=v;}
 find(cls){if(this.className.split(' ').includes(cls))return this;for(const c of this.children){const r=c.find?.(cls);if(r)return r;}return null;}
}
const root=new N('div'),nav=[],selectCalls=[],mockDoc={createDocumentFragment:()=>new N('fragment')};
let admin=true,readCalls=0,dirCalls=0,actor={id:'admin'};
const renderCtx=vm.createContext({
 document:mockDoc,me:actor,accountView:null,auditMode:false,pending:false,navEpoch:1,da90Generation:1,navCurrent:null,r3eOverviewRead:null,readNavigation:null,
 privileged:()=>admin,rmOverview:()=>!admin,canOverview:()=>true,overviewView:()=>admin?'payment':'rm',overviewLabel:()=>admin?'Payment History':'Monthly Primary Projects',
 istDate:()=> '2026-12-25',r3fPrepare:async fn=>fn(),da89Scope:()=>false,
 readOverviewProjects:async()=>{readCalls++;return {rows:admin?rows:[rows[0],rows[1]],complete:true}},core:async()=>{dirCalls++;return {people:[A,B,C]};},
 navEnter:(key,restore)=>{nav.push(key);renderCtx.navCurrent={key,restore};},show:()=>{},r3fReadyRead:()=>{},$:()=>root,
 replaceTableContent:(n,...children)=>n.replaceChildren(...children),el:(tag,txt,cls)=>new N(tag,txt,cls),readButton:(txt,fn)=>{const n=new N('button',txt);n.click=fn;return n;},
 r533PaymentHeader:()=>{},r533Analytics:(rs,t)=>{selectCalls.push({rows:Array.from(rs,p=>p.id),verified:t.verified});return new N('section','','r533-analytics');},
 paymentHero:(t)=>new N('section',String(t.verified)),v2Card:(name,value,detail,icon,fn)=>{const n=new N('button',name);n.click=fn;n.amount=value;return n;},
 ui15Alert:()=>{},paymentOverdue:()=>false,editable:()=>admin,approvedIcon:()=>new N('span'),money:n=>String(n),
 r533Svg:()=>Object.assign(new N('svg'),{removeAttribute:()=>{}}),r533SvgNode:()=>{},r534Leaderboard:(parent,gs)=>{parent.append(new N('section',String(gs.length),'leaderboard-mounted'));},
 r3ePaymentGroups:()=>[],r3fWarmProjects:()=>{},da89RememberControls:()=>{},openCore:()=>{}
});
vm.runInContext(chunk('function r533ReceiptMonths(', 'function r533Svg(')+chunk('function periodTotals(', 'function paymentHero(')+chunk('const r534CanRank=', 'function r534Trophy(')+chunk("async function openPaymentOverview(filter='all',rmId=null)",'// UI.13 trial:'),renderCtx);
await renderCtx.openPaymentOverview();assert.equal(nav.at(-1),'payment-overview');assert.equal(dirCalls,1);assert.equal(readCalls,1);
const picker=root.find('r534-scope').children.find(c=>c.tag==='select');picker.value='a';picker.onchange();
assert.deepEqual(selectCalls.at(-1),{rows:['p1','p2'],verified:12000});assert.equal(readCalls,1);assert.equal(dirCalls,1);
const received=root.find('r534-kpis').children[0];await received.click();assert.equal(nav.at(-1),'pay:verified:rm:a');
await renderCtx.openPaymentOverview('leaderboard');assert.equal(nav.at(-1),'payment-leaderboard');assert.ok(root.find('leaderboard-mounted'));
admin=false;renderCtx.me={id:'a'};const count=dirCalls;await renderCtx.openPaymentOverview();assert.equal(root.find('r534-scope'),null);assert.equal(root.find('r534-leader-link'),null);assert.equal(dirCalls,count);
assert.deepEqual(selectCalls.at(-1),{rows:['p1','p2'],verified:12000});
await assert.rejects(renderCtx.openPaymentOverview('leaderboard'),/restricted/);await assert.rejects(renderCtx.openPaymentOverview('all','b'),/restricted/);
console.log('PASS: actual analytics renderer simulation: selector no API/read or navigation, scoped detail, separate leaderboard, RM cannot select other RM or invoke leaderboard.');

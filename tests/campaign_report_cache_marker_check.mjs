import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync(process.argv[2]||'crm/crm.js','utf8');
const start=src.indexOf('function da89Save(){'),end=src.indexOf('function da89RememberControls(',start);
assert.ok(start>=0&&end>start);
const root={
 childNodes:[],dataset:{},querySelector:()=>null,querySelectorAll:()=>[],getElementsByTagName:()=>[]
};
const actor={},views=new Map();let visibleMarkers=[];
const ctx=vm.createContext({
 $:id=>id==='coreBody'?root:{hidden:false},me:actor,accountView:null,auditMode:false,
 da89Views:views,da89MaxViews:20,da89MaxNodes:1000,da89MaxViewNodes:1000,da89CoreKey:()=>true,
 da90Generation:1,navEpoch:1,istDate:()=> '2026-12-31',document:{documentElement:{dataset:{da77Theme:'light'}}},
 da89States:()=>({}),da89RestoreStates:()=>{},da89Scope:()=>true,readNavigation:null,
 window:{da77Contrast:{withSuspended:f=>f()}},show:()=>visibleMarkers.push(root.dataset.r36Report),
 replaceTableContent:(r,...nodes)=>{r.childNodes=nodes;delete r.dataset.ap2;delete r.dataset.r36Report;},
 queueTablesIn:()=>{},navEnter:()=>{}
});
vm.runInContext(src.slice(start,end),ctx);
const frames={};
for(const kind of ['weekly','monthly',null]){
 const f={key:kind?kind+'-reports':'directory',da89Ready:true,da90ReadGeneration:1,daR11ReadAt:Date.now()};
 root.childNodes=[{kind}];root.dataset=kind?{r36Report:kind}:{ap2:'5'};
 ctx.navCurrent=f;ctx.da89Save();frames[kind||'other']=f;
 assert.equal(views.get(f).r36Report,kind);
}
for(const kind of ['weekly','monthly','other','weekly']){
 const f=frames[kind];const entry=views.get(f);
 assert.equal(ctx.da89RestoreCore(f,entry),true);
 assert.equal(root.dataset.r36Report,kind==='other'?undefined:kind);
 assert.equal(root.dataset.ap2,kind==='other'?'5':undefined);
 assert.equal(visibleMarkers.at(-1),kind==='other'?undefined:kind);
}
// Cached same-node restore should repair a missing marker before showing.
delete root.dataset.r36Report;
assert.equal(ctx.da89RestoreCore(frames.weekly,views.get(frames.weekly)),true);
assert.equal(visibleMarkers.at(-1),'weekly');
console.log('PASS: report style marker restored before view display on weekly/monthly, same-node restore and cleared on unrelated routes.');

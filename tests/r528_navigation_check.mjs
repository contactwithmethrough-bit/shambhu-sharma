import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('crm/crm.js','utf8');
const between=(start,end)=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);assert.ok(a>=0&&b>a);return source.slice(a,b);};
// Exercise the actual production save/restore and replacement functions without network or browser.
const production=between('function replaceTableContent(', 'function queueTablesIn(')+
 between('function da89Save()', 'function da89RememberControls(');
const events=[];
const root={id:'coreBody',dataset:{},childNodes:[],cpSelectTab:null,querySelector(){return null;},querySelectorAll(){return [];},getElementsByTagName(){return [];},replaceChildren(...nodes){this.childNodes=nodes;events.push('replace');}};
const core={hidden:false},actor={},ctx={},views=new Map();
const document={documentElement:{dataset:{da77Theme:'light'}}};
let frame;
const sandbox={$:id=>id==='coreBody'?root:core,document,window:{da77Contrast:{withSuspended(fn){events.push('suspend');fn();events.push('resume');}}},
 da89Views:views,da89MaxViews:18,me:actor,accountView:ctx,auditMode:false,navEpoch:4,da90Generation:7,readNavigation:null,
 da89CoreKey:()=>true,istDate:()=> '2026-12-24',da89Scope:e=>!!e&&e.actor===actor&&e.ctx===ctx&&e.epoch===4&&e.generation===7,
 da89States:()=>({}),da89RestoreStates(){},show:id=>{assert.equal(id,'core');events.push(['show',root.dataset.ap2??null]);},
 queueTablesIn:()=>events.push(['queue',root.dataset.ap2??null]),swStopPaymentReads(){},destroyTablePans(){},navEnter(){events.push('enter');}
};
vm.createContext(sandbox);vm.runInContext(production,sandbox);
const keys={'1':'project:payment:x','5':'list:payment','6':'campaigns:all','7':'campaign:x','8':'list:major','9':'daily-entry','10':'lead-sheet:x','11':'weekly-reports'};
function save(marker,theme='light'){
 document.documentElement.dataset.da77Theme=theme;frame={key:keys[marker]||'directory',da89Ready:true,da90ReadGeneration:7};sandbox.navCurrent=frame;
 if(marker==null)delete root.dataset.ap2;else root.dataset.ap2=marker;
 root.childNodes=[{marker}];sandbox.da89Save();return {frame,entry:views.get(frame)};
}
function restore(saved,theme,otherMarker,identical=false){
 events.length=0;document.documentElement.dataset.da77Theme=theme;root.dataset.ap2=otherMarker;
 root.childNodes=identical?saved.entry.nodes.slice():[{otherMarker}];
 assert.equal(sandbox.da89RestoreCore(saved.frame,saved.entry,true),true);
 assert.equal(root.dataset.ap2??null,saved.entry.ap2);
 assert.equal(root.childNodes[0],saved.entry.nodes[0]);
 assert.ok(events.some(x=>Array.isArray(x)&&x[0]==='show'&&x[1]===saved.entry.ap2),'marker restored before show');
 assert.ok(events.some(x=>Array.isArray(x)&&x[0]==='queue'&&x[1]===saved.entry.ap2),'marker restored before table mount');
 assert.equal(events.includes('replace'),!identical);
 assert.equal(events.includes('suspend'),theme===saved.entry.theme);
}
for(const marker of [...Object.keys(keys),null]){
 const saved=save(marker);assert.equal(saved.entry.ap2,marker);
 for(const theme of ['light','co','dark'])for(const identical of [false,true])restore(saved,theme,'99',identical);
}
// Payment tab callback must run after the correct root marker is restored.
const project=save('1');project.entry.tab='payments';project.entry.selectTab=(name,user)=>{assert.equal(name,'payments');assert.equal(user,false);assert.equal(root.dataset.ap2,'1');events.push('tab');};
restore(project,'dark','5');assert.ok(events.includes('tab'));
// No stale state leaks on unauthorized or interrupted restoration.
root.dataset.ap2='6';assert.equal(sandbox.da89RestoreCore(project.frame,{...project.entry,actor:{}},true),false);assert.equal(root.dataset.ap2,'6');
sandbox.readNavigation={signal:{aborted:true}};assert.equal(sandbox.da89RestoreCore(project.frame,project.entry,true),false);assert.equal(root.dataset.ap2,'6');sandbox.readNavigation=null;
sandbox.replaceTableContent(root,{fresh:true});assert.equal(root.dataset.ap2,undefined);
assert.match(fs.readFileSync('crm/index.html','utf8'),/crm\.js\?v=r539-desktop-workspace-1/);
console.log('PASS: 54 cached navigation cases (8 redesigned screen types + unstyled routes × 3 themes × changed/identical nodes), project tabs, invalid/aborted restores, and fresh route reset.');

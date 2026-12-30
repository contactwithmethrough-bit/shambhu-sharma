import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=s=>readFileSync('crm/'+s,'utf8');
const shell=read('crm-adaptive-shell.js'),crm=read('crm.js'),css=read('crm-responsive-desktop-r32.css'),html=read('index.html');
assert(html.indexOf('crm-responsive-desktop-r32.css')>html.indexOf('crm-adaptive-shell.css'));
assert.match(css, /@media \(min-width:900px\) and \(hover:hover\) and \(pointer:fine\)/);
assert(css.includes('grid-template-columns:minmax(0,1.1fr) minmax(0,1fr)'));
assert(css.includes('padding:0 0 104px!important')&&css.includes('overflow-y:auto!important'));
assert(css.includes('#workspaceBack:not([hidden])')&&css.includes('.da-shell-search-expanded'));
assert(!css.includes('@keyframes')&&!css.includes('color:#')&&!css.includes('background:#'));
assert(crm.includes("r539Eligible()&&!(typeof daShellDesktop==='function'&&daShellDesktop())"));
assert(crm.includes("daShellUnified()&&canOverview())return daShellHomeDashboard()"));
assert(crm.includes("Boolean(snapshot.content.classList.contains('da-home-v1'))===daShellUnified()"));
assert(crm.includes("if(typeof daShellUnified==='function'&&daShellUnified()){daR27Play(frame,true);return;}"));
const classes=new Set();
const cls={contains:k=>classes.has(k),toggle(k,on){on?classes.add(k):classes.delete(k)},remove:k=>classes.delete(k)};
const label={hidden:true,textContent:''},title={hidden:true},intro={hidden:true},bar={append(){},insertBefore(){}};
const header={classList:{remove(){}},querySelector:()=>bar,append(n){if(n.id==='')currentPill=n},dataset:{}};
const search={hidden:false,querySelector:()=>label},account={hidden:false,querySelector:()=>label};
let wide=true,mobile=false,currentPill=null,created=0,mode=[],t=[];
const nodes={daShellTitle:title,daShellIntro:intro,globalSearch:{hidden:false},globalQuery:{},royalDock:bar};
const ctx=vm.createContext({
 me:{},navCurrent:null,r539DesktopActive:false,daShellGreetingTimer:0,
 r539Eligible:()=>wide,matchMedia:()=>({matches:mobile}),
 document:{body:{classList:cls},documentElement:{dataset:{da77Theme:'light'}},querySelectorAll:q=>q.includes('theme-color')?[{setAttribute:(_,v)=>t.push(v)}]:[]},
 $:id=>id==='daShellPill'?currentPill:nodes[id],
 el:()=>{created++;const n={id:'',append(){},insertBefore(){},remove(){currentPill=null}};currentPill=n;return n},
 dockHeader:header,dockSearchButton:search,dockAccount:account,
 daShellCancelDeparture(){},daShellDockMode(p,h){mode.push(h)},daShellGrowth(){},daShellGreeting(){},daShellEnsureWordmark(){},daShellTitle(){},clearTimeout(){},dockSearch(){}
});
vm.runInContext(shell.slice(shell.indexOf('function daShellMobile()'),shell.indexOf('// Rebuild a missing wordmark'))+'\nglobalThis.sync=daShellSync;globalThis.unified=daShellUnified;',ctx);
const nav=key=>{ctx.navCurrent={key};ctx.sync()};
nav('dashboard');assert(classes.has('da-shell-wide')&&classes.has('da-shell-home'));assert(ctx.unified());assert.equal(created,1);const first=currentPill;assert.equal(mode.at(-1),true);
for(const route of ['workspace-home','workspace-module:Leads Management','core','workspace-module:Team Management']){nav(route);assert(classes.has('da-shell-inner')&&classes.has('da-shell-wide'));assert.equal(currentPill,first);assert(!classes.has('da-shell-desktop-workspace'));assert.equal(mode.at(-1),false)}
nav('dashboard');assert.equal(mode.at(-1),true);assert.equal(created,1);
wide=false;mobile=true;nav('dashboard');assert(!classes.has('da-shell-wide')&&classes.has('da-shell-home'));assert.equal(currentPill,first);
wide=true;mobile=false;nav('workspace-home');assert(classes.has('da-shell-wide')&&classes.has('da-shell-workspace'));assert.equal(currentPill,first);
ctx.me={mustChangePassword:true};nav('dashboard');assert(!classes.has('da-shell-wide')&&!classes.has('da-shell-active'));assert.equal(currentPill,null);
ctx.me=null;nav('workspace-home');assert(!classes.has('da-shell-active'));
console.log('PASS R32: shared authorized Home/Workspace route lifecycle, persistent dock identity, desktop/mobile resize, static chrome, permission guard, responsive geometry and cache integration.');

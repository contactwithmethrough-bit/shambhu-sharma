import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const shell=readFileSync('crm/crm-adaptive-shell.js','utf8'),css=readFileSync('crm/crm-adaptive-shell.css','utf8'),launch=readFileSync('crm/crm-launch-auth.js','utf8'),crm=readFileSync('crm/crm.js','utf8');
const classes=new Set(),counts={returns:0,cancels:0},meta=[];
const cls={contains:k=>classes.has(k),toggle(k,on){on?classes.add(k):classes.delete(k)},remove:k=>classes.delete(k)};
const label={hidden:true,textContent:''},title={hidden:true},intro={hidden:true};
const bar={append(){},insertBefore(){}};
const header={classList:{remove(){}},querySelector:()=>bar,append(){},dataset:{}};
const search={hidden:false,querySelector:()=>label},account={hidden:false,querySelector:()=>label};
const pill={append(){},insertBefore(){},remove(){}};
let splash=false,activeMobile=true,hasPill=true;
const nodes={daShellTitle:title,daShellIntro:intro,globalSearch:{hidden:false},globalQuery:{},royalDock:bar};
const ctx=vm.createContext({
 me:null,navCurrent:null,r539DesktopActive:false,daShellGreetingTimer:0,
 document:{body:{classList:cls},documentElement:{dataset:{da77Theme:'light'}},
 querySelectorAll:q=>q.includes('theme-color')?[{setAttribute:(_,v)=>meta.push(v)}]:[]},
 $:id=>id==='daShellPill'?(hasPill?pill:null):id==='daFlightIntro'?(splash?{}:null):nodes[id],
 dockHeader:header,dockSearchButton:search,dockAccount:account,
 daShellMobile:()=>activeMobile,daShellCancelDeparture:()=>{counts.cancels++;classes.delete('da-shell-returning')},
 daShellHeaderReturn:()=>{counts.returns++;classes.add('da-shell-returning')},
 daShellDockMode(){},daShellGrowth(){},daShellGreeting(){},daShellEnsureWordmark(){},daShellTitle(){},clearTimeout(){},dockSearch(){}
});
vm.runInContext(shell.slice(shell.indexOf('let daShellLastRoute='),shell.indexOf('// Rebuild a missing wordmark'))+'\nglobalThis.sync=daShellSync;',ctx);
const nav=key=>{ctx.navCurrent=key?{key}:null;ctx.sync()};
ctx.me={};nav(null);nav('dashboard');assert.equal(counts.returns,0,'Initial Home is not a navigation return');
nav('workspace-home');assert.equal(counts.returns,0);assert(classes.has('da-shell-inner'));assert(!classes.has('da-shell-returning'));assert.equal(meta.at(-1),'#f5f5f3');
nav('workspace-module:Leads Management');assert.equal(counts.returns,0);
nav('dashboard');assert.equal(counts.returns,1);assert(classes.has('da-shell-returning'));assert.equal(meta.at(-1),'#141b40');
nav('dashboard');assert.equal(counts.returns,1);assert(classes.has('da-shell-returning'),'Repeated shell sync does not cancel return');
nav('workspace-home');assert(!classes.has('da-shell-returning'));
nav(null);nav('dashboard');assert.equal(counts.returns,2,'Navigation restore with transient null retains the previous inner frame');
nav('workspace-home');splash=true;nav('dashboard');assert.equal(counts.returns,2,'Splash is sole opening owner');splash=false;
hasPill=false;ctx.me=null;nav(null);hasPill=true;ctx.me={};nav('dashboard');assert.equal(counts.returns,2,'No return after logout/session reset');
const opening=launch.slice(launch.indexOf('  function finishFlight('),launch.indexOf('  function createSplash('));
assert(opening.includes('hero.getBoundingClientRect()')&&opening.includes('clipPath:landed')&&!opening.includes('scale('));
assert(opening.includes('offset:.72')&&opening.includes('duration:220')&&opening.includes('duration:200')&&opening.includes('delay:220'));
assert(opening.includes('reveal.onfinish=clear;reveal.oncancel=clear'));
assert(css.includes('transition:none!important; /* R28: final geometry immediately'));
assert(!css.includes('daRoutePlaneDissolve')&&!css.includes('daRouteTitleInk'));
assert(css.includes('.da-shell-home.da-shell-returning>header#daShellHeader.da1571-royal::before'));
assert(css.includes('.da-shell-home.da-shell-returning>main::before'));
assert(crm.includes("const start=home?'translate3d(0,12px,0)'"));
console.log('PASS R28: initial login/splash excluded, Home departure static chrome, nested route static chrome, one return per navigation, transient restore, rapid interruption, logout reset, single-plane startup and separate content motion.');

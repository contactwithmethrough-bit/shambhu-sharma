import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const js=read('crm/crm-adaptive-shell.js'),legacy=read('crm/crm-ui1575-corrections.js'),css=read('crm/crm-adaptive-shell.css'),html=read('crm/index.html');
assert.match(html,/<header id="daShellHeader" class="da1571-royal"/);
assert(html.includes('crm-ui1575-corrections.js?v=r539-desktop-workspace-1-shell-fix-2'));
assert(html.includes('crm-adaptive-shell.css?v=10-attention-typography-only')&&html.includes('crm-adaptive-shell.js?v=7-priority-heading'));
assert(legacy.includes("if(document.body.classList.contains('da-shell-active')){h.classList.remove('da1575-away-top','da1575-scrolling');return;}"));
assert(legacy.includes("if (document.body.classList.contains('da-shell-active') || was === y || !compact.matches) return;"));
assert(legacy.includes("if(document.body.classList.contains('da-shell-active') || !compact.matches || !document.body.classList.contains('workspace-active')"));
assert(js.includes("body.classList.remove('da1575-edge-ready')")&&js.includes("header.classList.remove('da1575-away-top','da1575-scrolling')"));
assert(css.includes('grid-area:1 / 1 / 2 / 2!important')&&css.includes('grid-area:2 / 1 / 3 / 2!important'));
assert(css.includes('background-image:var(--da-shell-blue)!important')&&css.includes('header#daShellHeader.da1571-royal'));
assert(/\.r-brand \.da-vector-mark\{display:block!important/.test(css));
assert(!css.includes('url("./da-ui1574-mark.webp")')&&css.includes('#dockSearch .r-label:not([hidden])'));
assert(css.includes('#dockAccount :is(.r-icon,svg,rect,path,line,polyline,circle)')&&css.includes('stroke:#fff!important'));
assert(css.includes('scroll-padding-bottom:calc(110px + env(safe-area-inset-bottom,0px))'));
assert(css.includes('[data-da-shell-title-copy]')&&js.includes("heading?.tagName==='H1'"));
assert(js.includes("searchLabel.textContent='Search';searchLabel.hidden=false"));
assert(!js.includes("uiIcon(icon,'da-home-"));
const start=js.indexOf('const daShellIconPaths='),end=js.indexOf('function daShellAction(');
const iconSource=js.slice(start,end);
const sandbox={el:(tag,t,cls)=>node(tag,cls),document:{createElementNS:(_,tag)=>node(tag)},result:null};
function node(tag,cls){return {tag,cls,attrs:{},children:[],setAttribute(k,v){this.attrs[k]=v;},append(n){this.children.push(n);}};}
vm.createContext(sandbox);
vm.runInContext(iconSource+';globalThis.result=Object.fromEntries(Object.keys(daShellIconPaths).map(k=>[k,daShellIcon(k,"test").children[0].children[0].attrs.d]));',sandbox);
const names=['users-round','user-plus','user-check','target','layers','clock','activity','shield-check','wallet'];
assert(names.every(k=>typeof sandbox.result[k]==='string'&&sandbox.result[k].startsWith('M')&&sandbox.result[k]!=='M4 4h16v16H4z'));
assert.equal(new Set(names.map(k=>sandbox.result[k])).size,names.length);
// Exercise the actual shell sync against a minimal DOM fixture, including switching back to desktop.
function mockNode(id=''){
 const set=new Set();
 return {id,hidden:false,children:[],classList:{contains:k=>set.has(k),add:(...a)=>a.forEach(k=>set.add(k)),remove:(...a)=>a.forEach(k=>set.delete(k)),toggle:(k,on)=>on?set.add(k):set.delete(k)},append(...a){this.children.push(...a);for(const n of a)n.parent=this;},insertBefore(n){this.append(n);},replaceChildren(...a){this.children=a;},querySelector(sel){return this[sel]||null;},remove(){delete nodes[this.id];},setAttribute(){},removeAttribute(){}};
}
const nodes={royalDock:mockNode('royalDock'),globalSearch:mockNode('globalSearch'),dockNotifications:mockNode('dockNotifications')};
const body=mockNode(),header=mockNode(),label=mockNode(),search=mockNode(),account=mockNode(),bar=mockNode('r-bar');
body.classList.add('da1575-edge-ready');header.classList.add('da1575-away-top','da1575-scrolling');header.dataset={};header['.r-bar']=bar;search['.r-label']=label;
const ctx={me:{name:'Super Admin'},r539DesktopActive:false,navCurrent:{key:'dashboard'},dockHeader:header,dockSearchButton:search,dockAccount:account,
 matchMedia:()=>({matches:true}),document:{body,querySelectorAll:()=>[]},$:k=>nodes[k]||null,
 el:(tag,t,cls)=>{const n=mockNode();Object.defineProperty(n,'id',{set(k){nodes[k]=n;},get(){return Object.keys(nodes).find(k=>nodes[k]===n)||'';}});return n;},
 canOverview:()=>true,rmOverview:()=>false,daShellDepart:()=>{},daShellHeaderDepart:()=>{},daShellCancelDeparture:()=>{},daShellGrowth:()=>{},daShellGreeting:()=>{},daShellGreetingTimer:0,clearTimeout:()=>{},daShellDockMode:()=>{},daShellTitle:()=>{}};
vm.createContext(ctx);
const syncSrc=js.slice(js.indexOf('function daShellMobile'),js.indexOf('function daShellDepart'));
vm.runInContext(syncSrc+';daShellSync();',ctx);
assert(body.classList.contains('da-shell-active')&&body.classList.contains('da-shell-home'));
assert(!body.classList.contains('da1575-edge-ready')&&!header.classList.contains('da1575-away-top')&&!header.classList.contains('da1575-scrolling'));
assert.equal(label.textContent,'Search');assert.equal(label.hidden,false);
assert.equal(search.parent.id,'daShellPill');assert.equal(nodes.globalSearch.parent.id,'daShellPill');assert.equal(account.parent.id,'daShellPill');
ctx.navCurrent={key:'workspace-home'};vm.runInContext('daShellSync()',ctx);
assert(!body.classList.contains('da-shell-home')&&body.classList.contains('da-shell-active')&&body.classList.contains('da-shell-inner'));
ctx.navCurrent={key:'workspace-module:Leads Management'};vm.runInContext('daShellSync()',ctx);assert(body.classList.contains('da-shell-inner'));
ctx.r539DesktopActive=true;vm.runInContext('daShellSync()',ctx);
assert(!body.classList.contains('da-shell-active'));assert(body.classList.contains('da-shell-desktop-workspace'));assert.equal(label.hidden,true);assert.equal(search.parent.id,'daShellPill');
ctx.navCurrent={key:'directory'};vm.runInContext('daShellSync()',ctx);assert(body.classList.contains('da-shell-desktop-workspace'));assert.equal(nodes.globalSearch.parent.id,'daShellPill');
ctx.navCurrent={key:'dashboard'};vm.runInContext('daShellSync()',ctx);assert(!body.classList.contains('da-shell-desktop-workspace'));
assert.equal(search.parent.id,'royalDock');assert.equal(nodes.globalSearch.parent.id,'r-bar');assert.equal(account.parent.id,'royalDock');
console.log('PASS: legacy owner guards, separate grid rows, single original mark, real search label, white Workspace glyph, bottom clearance, 9 explicit SVG icons and actual mobile/desktop shell sync (mock DOM).');

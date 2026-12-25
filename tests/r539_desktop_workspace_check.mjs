import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8');
const css=fs.readFileSync('crm/crm-desktop-workspace.css','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const phase=fs.readFileSync('crm/crm-ui1575-corrections.js','utf8');
assert.match(html,/crm\.js\?v=r546-brand-visibility-1/);
assert.match(html,/crm-desktop-workspace\.css\?v=r546-1/);
assert.match(html,/crm-ui1575-corrections\.js\?v=r539-desktop-workspace-1/);
assert.match(html,/id="dockAccountActions" class="r-menu" hidden/);
assert.match(phase,/const menu=document\.getElementById\('dockAccountActions'\)/);
assert.match(css,/@media \(min-width:900px\) and \(hover:hover\) and \(pointer:fine\)/);
assert.match(css,/r539-sidebar-open #workspace>\.layout\s*\{\s*grid-template-columns:clamp/);
assert.match(css,/r539-desktop #workspace #workspaceContent\s*\{\s*grid-column:2/);
assert.match(css,/#dockAccountActions #menuToggle \{display:none!important\}/);
assert.match(css,/\[data-search-open="true"\] #globalSearch:not\(\[hidden\]\)\s*\{\s*display:block!important;position:absolute/);
assert.match(js,/dockSearchButton\.hidden=!me\|\|\$\('globalSearch'\)\.hidden\|\|!\(dockMobile\.matches\|\|r539DesktopActive\)/);
assert.match(js,/if\(!dockPanel\.hidden/);
assert.match(js,/if\(r539DesktopActive&&document\.querySelector\('dialog\[open\]'\)\)return/);
for(const m of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)){
 if(m[1].includes('#dashboard')){
  assert.doesNotMatch(m[2],/(?:^|;)\s*(?:background|color|font(?:-size|-weight)?|-webkit-text-fill-color):/);
 }
}
// Execute actual production desktop gate and sidebar lifecycle with original node identities.
class Node{
 constructor(tag,cls=''){this.tagName=tag;this.children=[];this.attrs={};this.hidden=false;this.parentElement=null;this.listeners={};this.dataset={};this.classList=makeClasses();this.style={setProperty(k,v){this[k]=v},removeProperty(k){delete this[k]}};this.clientWidth=180;this.clientLeft=this.clientTop=this.scrollLeft=this.scrollTop=0;this.cls=cls;}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];if(k==='title')delete this.title;}
 contains(n){return this===n||this.children.some(x=>x.contains(n));}
 prepend(n){n.remove();this.children.unshift(n);n.parentElement=this;}
 getBoundingClientRect(){return {left:0,top:this.pos||0,width:this.clientWidth,height:this.tagName==='header'?64:32};}
 matches(){return true;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 insertBefore(n,b){n.remove();const i=this.children.indexOf(b);assert.ok(i>=0);this.children.splice(i,0,n);n.parentElement=this;}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
 remove(){if(this.parentElement){const a=this.parentElement.children;const i=a.indexOf(this);if(i>=0)a.splice(i,1);this.parentElement=null;}}
 focus(){this.focused=true;}
 querySelector(){return this.children[0]?.children.find(x=>x.tagName==='button')||null;}
 querySelectorAll(){return this.children.filter(x=>x.tagName==='button'&&x.dataset.menu);}
}
function makeClasses(){const s=new Set();return {add:(...ks)=>ks.forEach(k=>s.add(k)),remove:(...ks)=>ks.forEach(k=>s.delete(k)),toggle:(k,v)=>v?s.add(k):s.delete(k),contains:k=>s.has(k)}}
const layout=new Node('layout'),header=new Node('header'),nav=new Node('nav'),content=new Node('content'),panel=new Node('panel'),dock=new Node('button'),royalContext=new Node('ctx');
// Actual geometry contract: brand ends at y=44; the first real panel
// begins at y=64 and follows the RIGHT scroller, not the left rail.
const brand=new Node('brand'),activePanel=new Node('section');
brand.getBoundingClientRect=()=>({top:8,bottom:44,height:36,left:10,right:130});
let panelLeft=230;
activePanel.getBoundingClientRect=()=>({top:64-content.scrollTop,bottom:764-content.scrollTop,height:700,left:panelLeft,right:900});
header.querySelector=selector=>selector==='.r-brand'?brand:null;
content.querySelector=selector=>selector===':scope > .panel:not([hidden])'?activePanel:null;
content.querySelectorAll=selector=>selector===':scope > .panel'?[activePanel]:[];
const utility=new Node('button'),dashboard=new Node('button');utility.hidden=true;panel.append(utility);const team=new Node('button');dashboard.dataset.menu='Dashboard';team.dataset.menu='Team';team.pos=40;dashboard.setAttribute('aria-current','page');nav.append(dashboard,team);layout.append(nav,content);header.append(panel,royalContext);
const ids={menu:nav,workspaceContent:content,royalContext};
const classes=new Set(),classList={add:k=>classes.add(k),remove:(...ks)=>ks.forEach(k=>classes.delete(k)),toggle:(k,v)=>v?classes.add(k):classes.delete(k)};
const media={matches:true};
let mobileClosed=0,raf=null;
const body=new Node('body');body.classList=classList;
const c=vm.createContext({
 matchMedia:()=>media,window:{addEventListener(){}},navigator:{userAgent:'Mozilla Windows NT 10.0',platform:'Win32',maxTouchPoints:0,userAgentData:{mobile:false}},document:{body},me:null,
 $:id=>ids[id],dockPanel:panel,dockAccount:dock,dockHeader:header,closeMobileMenu:()=>mobileClosed++,resetScrollFeedback:()=>{},
 el:(tag,txt,cls)=>new Node(tag,cls),AbortController,MutationObserver:class{observe(){}disconnect(){}},ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:fn=>{raf=fn;return 1},cancelAnimationFrame:()=>{raf=null},da1571Royal:{icon:()=>new Node('svg')}
});
const start=js.indexOf('const r539DesktopMedia='),end=js.indexOf('\nfor(const [id,icon,label]',start);
assert.ok(start>=0&&end>start);vm.runInContext(js.slice(start,end),c);
const gate=(...args)=>vm.runInContext('r539DesktopDevice('+args.map(x=>JSON.stringify(x)).join(',')+')',c);
for(const args of [
 [true,'Windows NT 10','', 'Win32',0,'web'],
 [true,'Macintosh Intel Mac OS X',false,'MacIntel',0,'web'],
 [true,'X11 Linux x86_64',false,'Linux x86_64',0,'web'],
 [true,'CrOS',false,'Linux x86_64',0,'web'],
 [true,'Windows NT 10',false,'Win32',10,'web']
]) assert.equal(gate(...args),true);
for(const args of [
 [false,'Windows NT 10',false,'Win32',0,'web'],
 [true,'Android 14 Mobile',true,'Linux armv8',5,'web'],
 [true,'iPhone',true,'iPhone',5,'ios'],
 [true,'Macintosh Intel Mac OS X',false,'MacIntel',5,'web'],
 [true,'X11 Linux x86_64',false,'Linux x86_64',5,'web'],
 [true,'Windows NT 10',true,'Win32',0,'web'],
 [true,'Windows NT 10',false,'Win32',0,'android']
]) assert.equal(gate(...args),false);
const run=code=>vm.runInContext(code,c);
run('r539SyncDesktop()');assert.deepEqual(layout.children,[nav,content]);
c.me={mustChangePassword:false};run('r539SyncDesktop()');
assert.ok(classes.has('r539-desktop')&&classes.has('r539-sidebar-open'));
const rail=layout.children[0];assert.equal(rail.id,'r539-sidebar');
assert.equal(rail.children[1],nav);
assert.equal(panel.parentElement,header);assert.equal(panel.children[0],utility);assert.equal(utility.hidden,true);
assert.equal(panel.hidden,true);assert.equal(dock.attrs['aria-expanded'],'false');
assert.equal(dashboard.title,undefined);
raf();const pill=nav.children[0];assert.equal(pill.cls,'r544-pill');assert.equal(dashboard.classList.contains('r544-pill-target'),true);
nav.listeners.pointermove({pointerType:'mouse',buttons:0,target:{closest:()=>team}});raf();
assert.equal(team.classList.contains('r544-pill-target'),true);assert.equal(dashboard.classList.contains('r544-pill-target'),false);
assert.equal(pill.style.transform,'translate3d(0px,40px,0)');
nav.listeners.pointerleave();raf();assert.equal(dashboard.classList.contains('r544-pill-target'),true);
assert.match(css, /r539-desktop:is\(\.r539-desktop,#r545-shell-specificity\) > header\.da1571-royal \{[^}]*position:fixed!important;[^}]*background:transparent!important;background-image:none!important/);
assert.match(css, /r539-desktop > main \{[^}]*padding-block-start:0!important/);
assert.match(css, /padding:8px 7px;margin:var\(--r544-header-space,68px\) 0 0/);
const railSnapshot=JSON.stringify(rail.style),headerSpace=body.style['--r544-header-space'];
rail.scrollTop=17;
assert.match(css,/r539-desktop:not\(\.r539-sidebar-open\) > header\.da1571-royal\.r544-away-top \.r-brand/);
function checkScroll(y,hidden){
 content.scrollTop=y;content.listeners.scroll();
 assert.equal(header.classList.contains('r544-away-top'),hidden,'brand at right scroll '+y);
 assert.equal(JSON.stringify(rail.style),railSnapshot,'rail geometry unchanged');
 assert.equal(rail.scrollTop,17,'right scrolling leaves independent rail position alone');
 assert.equal(body.style['--r544-header-space'],headerSpace,'no changing header reserve while scrolling');
}
// Expanded: logo always visible, even if content is scrolled far above it.
for(const y of [1,20,100,500,0])checkScroll(y,false);
panelLeft=80;
run('r539SetOpen(false,true)');assert.equal(nav.parentElement,rail);assert.equal(panel.parentElement,header);assert.equal(panel.hidden,true);
assert.deepEqual(layout.children,[rail,content]);assert.deepEqual(header.children,[panel,royalContext]);
assert.equal(classes.has('r539-sidebar-open'),false);assert.equal(dock.attrs['aria-expanded'],'false');assert.equal(dashboard.title,'Dashboard');
// Collapsed: only the real overlap lane can hide the brand.
for(const [y,hidden] of [[1,false],[19,false],[20,true],[100,true],[19,false],[0,false]])checkScroll(y,hidden);
panelLeft=140;checkScroll(100,false);
panelLeft=80;checkScroll(100,true);
// Opening restores the brand immediately without resetting right scroll.
panelLeft=230;run('r539SetOpen(true,true)');
assert.equal(header.classList.contains('r544-away-top'),false);
assert.equal(content.scrollTop,100);
panelLeft=80;run('r539SetOpen(false,true)');
assert.equal(header.classList.contains('r544-away-top'),true);
checkScroll(0,false);
run('r539SyncDesktop()');assert.equal(classes.has('r539-sidebar-open'),false,'collapsed state stays on navigation');
run('r539SetOpen(true,true)');assert.equal(panel.hidden,true);assert.equal(dashboard.title,undefined);assert.equal(nav.parentElement,rail);
media.matches=false;run('r539SyncDesktop()');assert.equal(nav.parentElement,layout);assert.equal(panel.parentElement,header);assert.equal(classes.has('r539-desktop'),false);assert.equal(dashboard.title,'Dashboard');assert.equal(nav.contains(pill),false);
media.matches=true;run('r539SyncDesktop()');assert.equal(classes.has('r539-sidebar-open'),true,'default open after returning to desktop');
c.me=null;run('r539SyncDesktop()');assert.equal(panel.hidden,true);assert.deepEqual(layout.children,[nav,content]);
c.me={mustChangePassword:true};run('r539SyncDesktop()');assert.equal(classes.has('r539-desktop'),false);
c.me={mustChangePassword:false};run('r539SyncDesktop()');assert.equal(panel.hidden,true);
assert.ok(mobileClosed>=2);
console.log('PASS: desktop gate, rail lifecycle, magnetic movement and reset, floating header scroll, original role controls and theme/phase handlers.');

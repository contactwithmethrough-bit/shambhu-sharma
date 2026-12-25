import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8');
const css=fs.readFileSync('crm/crm-desktop-workspace.css','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const phase=fs.readFileSync('crm/crm-ui1575-corrections.js','utf8');
assert.match(html,/crm\.js\?v=r540-desktop-density-1/);
assert.match(html,/crm-desktop-workspace\.css\?v=r541-1/);
assert.match(html,/crm-ui1575-corrections\.js\?v=r539-desktop-workspace-1/);
assert.match(html,/id="dockAccountActions" class="r-menu" hidden/);
assert.match(phase,/const menu=document\.getElementById\('dockAccountActions'\)/);
assert.match(css,/@media \(min-width:900px\) and \(hover:hover\) and \(pointer:fine\)/);
assert.match(css,/r539-sidebar-open #workspace>\.layout\s*\{\s*grid-template-columns:clamp/);
assert.match(css,/r539-sidebar-open #workspace #workspaceContent\s*\{\s*grid-column:2/);
assert.match(css,/#dockAccountActions #menuToggle \{display:none!important\}/);
assert.match(css,/\[data-search-open="true"\] #globalSearch:not\(\[hidden\]\)\s*\{\s*display:block!important;position:absolute/);
assert.match(js,/dockSearchButton\.hidden=!me\|\|\$\('globalSearch'\)\.hidden\|\|!\(dockMobile\.matches\|\|r539DesktopActive\)/);
assert.match(js,/if\(!r539DesktopActive&&!dockPanel\.hidden/);
assert.match(js,/if\(r539DesktopActive&&document\.querySelector\('dialog\[open\]'\)\)return/);
for(const m of css.matchAll(/([^{}]+)\{([^{}]+)\}/g)){
 if(m[1].includes('#dashboard')){
  assert.doesNotMatch(m[2],/(?:^|;)\s*(?:background|color|font(?:-size|-weight)?|-webkit-text-fill-color):/);
 }
}
// Execute actual production desktop gate and sidebar lifecycle with original node identities.
class Node{
 constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.hidden=false;this.parentElement=null;this.listeners={};}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.listeners[k]=fn;}
 insertBefore(n,b){n.remove();const i=this.children.indexOf(b);assert.ok(i>=0);this.children.splice(i,0,n);n.parentElement=this;}
 append(...nodes){for(const n of nodes){n.remove();this.children.push(n);n.parentElement=this;}}
 remove(){if(this.parentElement){const a=this.parentElement.children;const i=a.indexOf(this);if(i>=0)a.splice(i,1);this.parentElement=null;}}
 focus(){this.focused=true;}
 querySelector(){return this.children[0]?.children.find(x=>x.tagName==='button')||null;}
}
const layout=new Node('layout'),header=new Node('header'),nav=new Node('nav'),content=new Node('content'),panel=new Node('panel'),dock=new Node('button'),royalContext=new Node('ctx');
const utility=new Node('button'),dashboard=new Node('button');utility.hidden=true;panel.append(utility);nav.append(dashboard);layout.append(nav,content);header.append(panel,royalContext);
const ids={menu:nav,workspaceContent:content,royalContext};
const classes=new Set(),classList={add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,v)=>v?classes.add(k):classes.delete(k)};
const media={matches:true};
let mobileClosed=0;
const c=vm.createContext({
 matchMedia:()=>media,window:{},navigator:{userAgent:'Mozilla Windows NT 10.0',platform:'Win32',maxTouchPoints:0,userAgentData:{mobile:false}},document:{body:{classList}},me:null,
 $:id=>ids[id],dockPanel:panel,dockAccount:dock,dockHeader:header,closeMobileMenu:()=>mobileClosed++,resetScrollFeedback:()=>{},
 el:(tag)=>new Node(tag),da1571Royal:{icon:()=>new Node('svg')}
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
assert.equal(rail.children[1],panel);assert.equal(rail.children[2],nav);
assert.equal(panel.children[0],utility);assert.equal(utility.hidden,true);assert.equal(nav.children[0],dashboard);
assert.equal(panel.hidden,false);assert.equal(dock.attrs['aria-expanded'],'true');
run('r539SetOpen(false,true)');assert.equal(nav.parentElement,layout);assert.equal(panel.parentElement,header);assert.equal(panel.hidden,true);
assert.deepEqual(layout.children,[nav,content]);assert.deepEqual(header.children,[panel,royalContext]);
assert.equal(classes.has('r539-sidebar-open'),false);assert.equal(dock.attrs['aria-expanded'],'false');
run('r539SyncDesktop()');assert.equal(panel.hidden,true,'closed state stays closed on navigation');
run('r539SetOpen(true,true)');assert.equal(panel.hidden,false);
media.matches=false;run('r539SyncDesktop()');assert.equal(nav.parentElement,layout);assert.equal(panel.parentElement,header);assert.equal(classes.has('r539-desktop'),false);
media.matches=true;run('r539SyncDesktop()');assert.equal(panel.hidden,false,'default open after returning to desktop');
c.me=null;run('r539SyncDesktop()');assert.equal(panel.hidden,true);assert.deepEqual(layout.children,[nav,content]);
c.me={mustChangePassword:true};run('r539SyncDesktop()');assert.equal(classes.has('r539-desktop'),false);
c.me={mustChangePassword:false};run('r539SyncDesktop()');assert.equal(panel.hidden,false);
assert.ok(mobileClosed>=2);
console.log('PASS: desktop-only device gating, default open, close/reopen, navigation state, responsive/mobile restoration, original role controls and theme/phase handlers; dashboard palette unchanged.');

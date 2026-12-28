import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),panel=fs.readFileSync('crm/r4-payment-panel.js','utf8'),css=fs.readFileSync('crm/crm-wallet-compact-v3.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
const alignCss=fs.readFileSync('crm/crm-option-focus.css','utf8');
const style=css.slice(css.indexOf('/* Customer option refresh:'));
assert.ok(style.length>0);
assert.ok(js.includes('customerOption:n.dataset.customerOption'));
assert.ok(js.includes('card.dataset.customerOption=iconKey'));
const keys=['contact','phone','calendar-days','layers','settings-2','user-round'];
const labels=['Customer Profile','Contact Details','Business Information','Lead Management Source','Leads Mode','Customer Login'];
for(let i=0;i<keys.length;i++)assert.ok(js.includes("'"+labels[i]+"','"+keys[i]+"'"));
for(const key of keys.slice(1))assert.ok(style.includes('[data-customer-option="'+key+'"]'));
assert.ok(style.includes('--cu-surface:#fdfdfe'));assert.ok(style.includes('[data-da77-theme="dark"],[data-da77-theme="co"]'));
assert.ok(style.includes('white-space:normal!important'));assert.ok(style.includes('overflow-wrap:anywhere!important'));assert.ok(style.includes('transition:none!important'));assert.ok(style.includes('min-height:48px!important'));assert.ok(style.includes('width:26px!important'));assert.ok(style.includes('background:var(--cu-icon)!important;background-image:none!important'));assert.ok(style.includes('fill:#fff!important;stroke:none!important'));assert.ok(!style.includes('--cu-icon-deep'));
for(const rule of style.replace(/\/\*[\s\S]*?\*\//g,'').split('}').filter(x=>x.trim()))assert.ok(rule.split('{')[0].includes('.cw29-customer .wallet-ws-deck'),'No unscoped style');
assert.ok(html.includes('115-customer-options-2'));assert.ok(html.includes('perf-10-customer-options-1'));
class Node {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.className='';this.hidden=false;this.isConnected=true;this.classList={contains:c=>this.className.split(' ').includes(c)};}
 detach(){if(this.parentNode){const a=this.parentNode.children;a.splice(a.indexOf(this),1);this.parentNode=null;}}
 append(...ns){for(const n of ns){n.detach();this.children.push(n);n.parentNode=this;}}
 prepend(n){n.detach();this.children.unshift(n);n.parentNode=this;}
 before(n){const p=this.parentNode,i=p.children.indexOf(this);n.detach();p.children.splice(i,0,n);n.parentNode=p;}
 replaceWith(n){const p=this.parentNode,i=p.children.indexOf(this);n.detach();p.children.splice(i,1,n);n.parentNode=p;this.parentNode=null;}
 remove(){this.detach();}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 addEventListener(k,v){this.events[k]=v;}
 querySelector(q){for(const n of this.children){if(q==='img'&&n.tagName==='IMG'||q.startsWith('.')&&n.classList.contains(q.slice(1)))return n;const hit=n.querySelector(q);if(hit)return hit;}return null;}
 closest(){return null;}
 getBoundingClientRect(){return {top:400,bottom:448};}
 animate(frames,options){this.animations??=[];const a={frames,options,cancel(){this.cancelled=true;}};this.animations.push(a);return a;}
 focus(){throw new Error("Unexpected forced focus during customer option selection");}
}
let visibleHost=null,seq=0,reduced=false;const scheduled=new Map(),viewport={scrollTop:100,getBoundingClientRect:()=>({top:0,bottom:800})};
const context={window:{matchMedia:()=>({matches:reduced})},document:{createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t),createComment:()=>new Node('comment'),getElementById:()=>viewport,querySelectorAll:q=>q.startsWith('#core:not')&&visibleHost?[visibleHost]:[]},console,
 requestAnimationFrame:()=>{throw new Error("Unexpected deferred positioning during option selection");},cancelAnimationFrame:id=>scheduled.delete(id)};
const flush=()=>{for(const [k,fn] of [...scheduled]){scheduled.delete(k);fn();}};
vm.runInNewContext(panel,context);
const mount=context.window.daR4Panel.mountWorkspaceDeck;
function exercise(ids,customer){
 const host=new Node(),entries=ids.map(i=>{const n=new Node('section'),icon=new Node('svg');host.append(n);return {id:'item-'+i,title:labels[i],tone:'customer',...(customer?{customerOption:keys[i]}:{}),icon,nodes:[n]};});
 const m=mount(host,entries),[deck,sheet]=host.children[0].children;
 assert.equal(deck.children.length,ids.length);
 deck.children.forEach((b,i)=>{assert.equal(b.dataset.customerOption,customer?keys[ids[i]]:undefined);const icon=b.children[0].children[0];if(customer){assert.equal(icon.attrs.class,'crm-customer-option-glyph');assert.equal(icon.children[0].attrs.fill,'currentColor');assert.equal(icon.children[0].attrs.stroke,'none');}else assert.equal(icon,entries[i].icon);});
 assert.equal(sheet.children[0].hidden,false);
 for(let i=0;i<ids.length;i++){m.select(entries[i].id);assert.equal(deck.children.filter(x=>x.getAttribute('aria-pressed')==='true').length,1);assert.equal(sheet.children.filter(x=>!x.hidden).length,1);assert.equal(deck.children[i].dataset.walletGroup,'single');}
 deck.children.at(-1).events.click();assert.ok(sheet.hidden);assert.equal(deck.dataset.walletMorph,'merged');
}
exercise([0,1,2,3,4,5],true);exercise([0,1,2,4,5],true);exercise([0,1,2],true);exercise([0,1],false);
function focusExercise(ids){
 const host=new Node(),changed=[];const entries=ids.map(i=>{const n=new Node('section');host.append(n);return{id:'item-'+i,title:labels[i],tone:'customer',customerOption:keys[i],nodes:[n]};});
 const opts={customer:true,onChange:k=>changed.push(k)};
 const mountResult=mount(host,entries,opts),[deck,sheet]=host.children[0].children;
 assert.equal(deck.dataset.customerFocus,'list');assert.ok(sheet.hidden);
 for(const b of deck.children){const [icon,copy]=b.children[0].children;assert.equal(icon.attrs.class,'crm-customer-option-glyph');assert.equal(copy.className,'crm-option-copy');assert.equal(copy.children[0].className,'wallet-ws-name');assert.equal(copy.children[1].className,'wallet-ws-sub');assert.equal(b.children.length,1);}
assert.equal(deck.children.filter(x=>!x.hidden).length,ids.length);
 visibleHost=host;sheet.getBoundingClientRect=()=>({top:448,bottom:900});
 for(const [i,entry] of entries.entries()){
  viewport.scrollTop=100;deck.children[i].events.click();flush();
  assert.equal(deck.dataset.customerFocus,'detail');assert.equal(deck.children.filter(x=>!x.hidden).length,1);
  assert.equal(sheet.children.filter(x=>!x.hidden).length,1);assert.equal(sheet.children[i].children[0],entry.nodes[0]);
  assert.equal(changed.at(-1),entry.customerOption);assert.equal(viewport.scrollTop,100);
  // Closing must not restore a stale scroll position after user scrolling.
  viewport.scrollTop=235;
  if(i%2)deck.children[i].events.click();else assert.equal(context.window.daR4Panel.handleCustomerFocusBack(),true);
  flush();assert.equal(viewport.scrollTop,235);assert.equal(deck.dataset.customerFocus,'list');assert.ok(sheet.hidden);
  assert.equal(changed.at(-1),null);assert.equal(deck.children.filter(x=>!x.hidden).length,ids.length);
  assert.equal(context.window.daR4Panel.handleCustomerFocusBack(),false);
 }
 sheet.getBoundingClientRect=()=>({top:448,bottom:650});viewport.scrollTop=100;deck.children[0].events.click();flush();assert.equal(viewport.scrollTop,100);host._customerFocusClose(false);assert.equal(deck.dataset.customerFocus,'list');assert.equal(changed.at(-1),null);
 host._walletWorkspaceRestore();assert.equal(host._customerFocusClose,undefined);assert.equal(host.children.length,ids.length);
 const restored=mount(host,entries,{...opts,initial:keys[ids.at(-1)]});const [d,s]=host.children[0].children;
 assert.equal(d.dataset.customerFocus,'detail');assert.equal(d.children.filter(b=>!b.hidden).length,1);assert.equal(s.children.at(-1).hidden,false);
 host._walletWorkspaceRestore();visibleHost=null;assert.equal(context.window.daR4Panel.handleCustomerFocusBack(),false);
}
focusExercise([0,1,2,3,4,5]);focusExercise([0,1,2,4,5]);focusExercise([0,1,2]);
assert.ok(js.includes('customer:true,initial:customerFocusFrame?.customerFocusOption'));
assert.ok(js.includes("panels.get(previous)?.querySelectorAll('[data-option-focus-host]')"));
assert.equal(js.match(/handleCustomerFocusBack\?\.\(\)/g).length,2);
assert.ok(style.includes('[data-customer-focus="detail"]>.wallet-ws-pass[data-customer-option][hidden]'));
assert.ok(html.includes('115-customer-options-2-focus-1')&&html.includes('perf-10-customer-options-1-focus-1'));
assert.ok(html.includes('wallet-payment-115-cold-1-customer-options-2-focus-2-stable'));
const deckCode=panel.slice(panel.indexOf('function mountWorkspaceDeck('),panel.indexOf('function handleCustomerFocusBack('));
assert.ok(!/scrollTop|scrollIntoView|scrollTo\s*\(|requestAnimationFrame|\.focus\s*\(/.test(deckCode),'Focus Mode must never force scrolling or focus');
// Shared decks preserve the same original detail nodes and brand assets.
const generic=new Node(),titles=['Customer Payment Summary','Primary Services','Major Services','Customer Payment History','Meta Ads','Google Ads','WhatsApp','Website'];
const brandCalls=[];
context.window.daReferenceIcons={appendBrand:(mark,key)=>{brandCalls.push(key);mark.append(new Node('img'));},create:()=>new Node('svg')};
const genericEntries=titles.map((title,i)=>{const n=new Node('section');generic.append(n);return{id:String(i),title,sub:i===0?'₹10,500 received':i===4?'Active · Monthly':'1 service',iconKey:i===0?'wallet':'layers',nodes:[n]};});
const changes=[];const gm=mount(generic,genericEntries,{focus:true,onChange:v=>changes.push(v)});
const [gd,gs]=generic.children[0].children;
assert.equal(gd.dataset.optionState,'list');assert.equal(gd.children.filter(b=>!b.hidden).length,8);
assert.deepEqual(brandCalls,['meta','google','whatsapp']);
for(const [i,b] of gd.children.entries()){
 const [badge,copy]=b.children[0].children;
 assert.equal(copy.className,'crm-option-copy');assert.equal(copy.children[0].textContent,titles[i]);assert.equal(copy.children[1].textContent,genericEntries[i].sub);assert.equal(b.children.length,1);
 if(i>=4&&i<=6){assert.equal(badge.dataset.optionBrand,['meta','google','whatsapp'][i-4]);assert.equal(badge.children[0].tagName,'IMG');}
}
gm.update('0','₹12,000 received');assert.equal(gd.children[0].children[0].children[1].children[1].textContent,'₹12,000 received');
// An existing original service image is reused directly, with no extra request.
const originalMark=new Node('span'),originalLogo=new Node('img');originalMark.append(originalLogo);
const reused=context.window.daR4Panel.optionBadge('Meta Ads',null,originalMark);
assert.equal(reused.children[0],originalLogo);assert.equal(reused.dataset.optionBrand,'meta');assert.equal(brandCalls.length,3);
const originalGlobe=new Node('span');originalGlobe.append(new Node('svg'));
assert.equal(context.window.daR4Panel.optionBadge('Website',null,originalGlobe).children[0],originalGlobe);
const unified=alignCss.slice(alignCss.indexOf('/* Shared selector type and alignment.'));
assert.ok(unified.includes('grid-template-columns:26px minmax(0,1fr)!important'));
assert.ok(unified.includes('align-items:center!important'));
assert.ok(unified.includes('font-size:17px!important;font-weight:500!important'));
assert.ok(unified.includes('font-size:12px!important;font-weight:400!important'));
assert.ok(unified.includes('> .wallet-ws-title > .crm-option-badge[data-option-brand] {'));
assert.ok(unified.includes('background:#f1f6ff!important'));
assert.ok(unified.includes('> img:not([hidden])'));
assert.ok(js.includes("const copy=el('span','','crm-option-copy');copy.append(name);"));
assert.ok(html.includes('crm-option-focus.css?v=2'));

gd.children[1].events.click();assert.equal(gd.children.filter(b=>!b.hidden).length,1);
assert.equal(gs.children[1].children[0],genericEntries[1].nodes[0]);assert.equal(changes.at(-1),'1');
assert.equal(gd.children[1].children[0].animations.at(-1).options.duration,160);assert.deepEqual(Object.keys(gs.children[1].animations[0].frames[0]),['opacity']);
gd.children[1].events.click();assert.equal(gd.dataset.optionState,'list');assert.ok(gs.hidden);
reduced=true;gd.children[2].events.click();assert.equal(gd.children[2].children[0].animations,undefined);
visibleHost=generic;assert.equal(context.window.daR4Panel.handleCustomerFocusBack(),true);assert.equal(gd.dataset.optionState,'list');
reduced=false;visibleHost=null;
console.log('PASS: shared section focus, real brand asset calls, opacity-only animation, reduced motion, same detail nodes and Back.');
console.log('PASS: focus mode lists, semantic restore, role subsets, real node identity, selected toggle, Back consumption, no extra hidden rows, manual-only scrolling on opening and closing short/long cards, and normal deck unchanged.');
console.log('PASS: stable semantic colors for role-dependent sections, solid CRM pictograms and preserved unrelated icon nodes, selection/collapse, grouped rows, theme/scoping and wrapping CSS contracts.');
console.log('NOTE: simulated DOM/static CSS; live mobile and desktop rendering not verified.');

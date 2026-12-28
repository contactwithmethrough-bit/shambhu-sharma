import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),panel=fs.readFileSync('crm/r4-payment-panel.js','utf8'),css=fs.readFileSync('crm/crm-wallet-compact-v3.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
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
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};this.events={};this.className='';this.hidden=false;this.classList={contains:c=>this.className.split(' ').includes(c)};}
 detach(){if(this.parentNode){const a=this.parentNode.children;a.splice(a.indexOf(this),1);this.parentNode=null;}}
 append(...ns){for(const n of ns){n.detach();this.children.push(n);n.parentNode=this;}}
 prepend(n){n.detach();this.children.unshift(n);n.parentNode=this;}
 before(n){const p=this.parentNode,i=p.children.indexOf(this);n.detach();p.children.splice(i,0,n);n.parentNode=p;}
 replaceWith(n){const p=this.parentNode,i=p.children.indexOf(this);n.detach();p.children.splice(i,1,n);n.parentNode=p;this.parentNode=null;}
 remove(){this.detach();}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 addEventListener(k,v){this.events[k]=v;}
}
const context={window:{},document:{createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t),createComment:()=>new Node('comment')},console};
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
console.log('PASS: stable semantic colors for role-dependent sections, solid CRM pictograms and preserved unrelated icon nodes, selection/collapse, grouped rows, theme/scoping and wrapping CSS contracts.');
console.log('NOTE: simulated DOM/static CSS; live mobile and desktop rendering not verified.');

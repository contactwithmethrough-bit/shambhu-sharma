import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8'),js=read('crm/crm.js'),css=read('crm/crm-r62-compact.css'),icons=read('crm/crm-reference-icons.js');
const cut=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
class N {
 constructor(tag,text='',cls=''){this.tag=tag;this.text=text;this.className=cls;this.children=[];this.dataset={};this.attrs={};this.hidden=false;this.classList={add:(...v)=>this.className+=' '+v.join(' '),contains:v=>this.className.split(' ').includes(v)};}
 get childNodes(){return this.children} get lastElementChild(){return this.children.at(-1)} get textContent(){return this.text+this.children.map(n=>n.textContent).join('')};set textContent(t){this.text=t;this.children=[]}
 append(...nodes){for(const n of nodes){if(n.parent)n.parent.children.splice(n.parent.children.indexOf(n),1);n.parent=this;this.children.push(n)}}
 replaceChildren(...ns){for(const n of this.children)n.parent=null;this.children=[];this.append(...ns)}
 insertBefore(n,b){const i=this.children.indexOf(b);n.parent=this;this.children.splice(i,0,n)}
 setAttribute(k,v){this.attrs[k]=v}
}
const el=(...a)=>new N(...a),heads=['Name','Lead date','Mobile','Email','City','Customer response','Response timing','Open'];
const table=el('table'),header=heads.map(x=>el('th',x)),rows=Array.from({length:50},(_,i)=>({dataset:{},hidden:false,cells:heads.map(h=>el('td',h==='Name'?'Lead '+i:h==='Response timing'?'26d 21h · 26d 19h overdue · Lead freshness risk':h))}));
const actions=rows.map(r=>{const b=el('button','Open');r.cells.at(-1).append(b);return b});
table.tHead={rows:[{cells:header}]};table.tBodies=[{rows}];
const wrap=el('div');wrap.querySelector=()=>table;
const parent=el('div','','lead-results');parent.append(wrap);
const root={dataset:{ap2:'10'}},storage=new Map(),ctx=vm.createContext({el,ap2:(tag,cls='',text='')=>el(tag,text,'ap2-'+cls),r36Icon:()=>el('icon'),ap2ToneFrom:()=> 'red',approvedAddIcon:()=>{},$:()=>root,MutationObserver:class{observe(){}},approvedViews:{},matchMedia:()=>({matches:true}),queueTablePan:()=>{},destroyTablePans:()=>{},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},parent,wrap,heads});
vm.runInContext(cut('function r66CompactTiming','function approvedTableView'),ctx);
assert.equal(vm.runInContext('ap2TableView(parent,wrap,heads)',ctx),true);
const [bar,host]=parent.children;
assert.deepEqual(bar.children.map(x=>x.text),['List','Sheet']);assert.equal(host.children.length,50);
assert(wrap.hidden);assert(!host.hidden);assert.equal(header[0].dataset.r66Column,'name');assert.equal(header.at(-2).dataset.r66Column,'timing');
assert.equal(host.children[0].children[1].lastElementChild.text,'26d 19h overdue');
assert.equal(rows[0].cells.at(-1).children.length,0);
bar.children[1].onclick();assert(!wrap.hidden);assert(host.hidden);assert.equal(rows[0].cells.at(-1).children[0],actions[0]);assert.equal(storage.get('daLeadViewR66'),'sheet');
bar.children[0].onclick();assert.equal(host.children.length,50);assert.equal(rows[49].cells.at(-1).children.length,0);bar.children[1].onclick();assert.equal(rows[49].cells.at(-1).children[0],actions[49]);
const sla=vm.runInNewContext(cut('function leadResponse(l','function leadResponseCell')+cut('function r66ResponseParts','async function readLeadResponses')+';r66ResponseParts',{el,leadResponseWindow:7200000,leadResponseLabels:{late:'Responded Late',overdue:'Delayed',on_time:'On Time',awaiting:'Awaiting Response'},elapsedLabel:n=>String(n)});
let [pill,timing]=sla({entered_at:'2027-01-02T00:00:00Z'},'2027-01-02T03:00:00Z');assert.equal(pill.text,'Delayed');assert.match(timing,/3600000 overdue · Lead freshness risk/);
[pill,timing]=sla({entered_at:'2027-01-02T00:00:00Z',first_customer_response_at:'2027-01-02T01:00:00Z'},'2027-01-02T03:00:00Z');assert.equal(pill.text,'On time');assert.equal(timing,'3600000');
const win={};vm.runInNewContext(icons,{window:win,document:{createElementNS:(ns,tag)=>el(tag)}});
const svg=win.daReferenceIcons.create('more-vertical');assert.equal(svg.children.length,3);assert(svg.children.every(x=>x.tag==='circle'));
assert.match(js,/r66Identity\(r,badge\)/);assert.match(js,/links\.append\(more\)/);assert.match(js,/deadline\.append\(dailyFilterLaunch\)/);
assert.match(css,/r66-payment-chooser>\.da-ws-row\+\.da-ws-row::before/);assert.match(css,/r66-sheet-scroll\[hidden\]/);assert.match(css,/r66-sheet :is\(th,td\)\[data-r66-column=name\]/);assert.match(css,/r66-sheet-scroll>\.r66-sheet/);assert.match(css,/r66-lead-grid \.ap2-leads\[hidden\]/);
assert.match(js,/!parent\.classList\.contains\('lead-results'\)&&rows\.length>40/);
console.log('PASS R66: actual 50-row List/Sheet renderer, reversible action ownership, sticky column tagging, preference, existing SLA timing, genuine three-dot SVG, scoped payment and monitor contracts. Mock DOM, not visual proof.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const ui=fs.readFileSync('crm/crm-support-v118.js','utf8'),js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-premium-finish.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
class Node {
 constructor(tag,text='',cls=''){this.tagName=tag;this.textContent=text;this.className=cls;this.children=[];this.dataset={};this.events={};this.attrs={};this.isConnected=true;this.classList={add:x=>this.className+=' '+x};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 get childElementCount(){return this.children.length;}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,v){this.events[k]=v;}
 querySelector(q){return find(this,n=>n.className.split(' ').includes(q.replace('.','')));}
}
function find(n,p){if(p(n))return n;for(const c of n.children){const x=find(c,p);if(x)return x;}return null;}
const el=(...a)=>new Node(...a),button=(t,f)=>Object.assign(el('button',t),{click:f});
const records=Array.from({length:55},(_,i)=>({key:'n:'+i,title:i===0?'RM Team Meeting':'Payment overdue',body:i===0?'Open Meeting Link Management to join this Zoom meeting.':'Payment due',created_at:'2026-12-28',read_at:null})).concat([{key:'n:old',title:'Old ticket',body:'Resolved',ticket_id:'t',created_at:'2026-12-27',read_at:'2026-12-27'}]);
let page,ctx,writeCount=0,writeAllowed=true,badge=0;
const api=async(op,d)=>{if(op==='mark_read'){const n=records.find(n=>n.key===d.key);assert.ok(n);n.read_at='2026-12-28';writeCount++;return {ok:true};}assert.equal(op,'notifications');const sorted=[...records].sort((a,b)=>Number(!!a.read_at)-Number(!!b.read_at));return {unread:records.filter(n=>!n.read_at).length,rows:sorted.slice(d.offset,d.offset+50).map(x=>({...x}))};};
ctx=vm.createContext({el,button,readButton:button,uiIcon:(x,c)=>el('span',x,c),r7Api:api,me:{id:'rm'},accountView:null,auditMode:false,navCurrent:{},r7Root:()=>{page=el('section','','r7-board');page.append(el('h1','Notifications','r7-hero'));return page;},r7CanWrite:()=>writeAllowed,r7Unread:0,r7PaintBadge:()=>{badge=ctx.r7Unread;},stamp:x=>x,canOpenMeetingLinks:()=>true,openMeetingLinks:()=>{},r7Ticket:()=>{},r7Role:()=> 'RM',v117Open:()=>{},openCore:()=>{}});
vm.runInContext(ui.slice(ui.indexOf('function r7NoticeKind('),ui.indexOf('async function r7Tickets(')),ctx);
await ctx.r7Notifications();
assert.equal(badge,55);
const unread=page.children.find(n=>n.className==='r7-premium-list');
assert.equal(unread.children.filter(x=>x.tagName==='details').length,50);
let first=unread.children[0];assert.ok(find(first,n=>n.textContent==='Open Meeting'));
await find(first,n=>n.textContent==='Mark as read').click();
assert.equal(badge,54);assert.equal(writeCount,1);assert.ok(!find(unread,n=>n.textContent==='RM Team Meeting'));
const history=page.children.find(n=>n.className==='r7-premium-history');
history.open=true;history.events.toggle();await new Promise(resolve=>setImmediate(resolve));
assert.ok(find(history,n=>n.textContent==='RM Team Meeting'));
await find(page,n=>n.textContent==='Mark all as read').click();
assert.equal(writeCount,55);assert.equal(badge,0);assert.ok(find(unread,n=>n.textContent==='You’re all caught up.'));
assert.ok(find(history,n=>n.textContent==='RM Team Meeting'));
writeAllowed=false;await ctx.r7Notifications();assert.equal(find(page,n=>n.textContent==='Mark all as read'),null);
assert.equal(ctx.r7NoticeKind({key:'pay:x',title:'Late payment'})[0],'red');
assert.equal(ctx.r7NoticeKind({key:'n:x',title:'Meeting'})[0],'blue');
assert.ok(css.includes('width:min(286px,calc(100vw - 20px))'));assert.ok(css.includes('min-height:44px!important'));
assert.ok(!css.includes('#173e37,#185447 66%,#216454'));assert.ok(!css.includes('.da1573-overview-kpis'));assert.ok(!css.includes('.pf-primary'));assert.ok(!css.includes('.da1573-verified'));assert.ok(js.includes("classList.replace('v116-card','premium-workspace-row')"));assert.ok(css.includes('background-image:none!important'));
assert.ok(js.includes('v117PositionWorkspace();'));assert.ok(js.includes("premium-workspace-list"));
assert.equal(html.split('crm-premium-finish.css?v=3').length-1,1);
assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
console.log('PASS: 55 unread alerts, single read to history, all pages mark-read, meeting action, read-only mode, popup and dashboard color contracts.');
console.log('NOTE: simulated server/DOM; real browser, role and push smoke tests still needed.');

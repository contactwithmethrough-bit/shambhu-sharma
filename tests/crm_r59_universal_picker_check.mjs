import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const handlers=new Map();
class E {
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.events={};this.dataset={};this._text='';this.value='';this.min='';this.max='';this.type='';this.selectedIndex=0;this.size=0;this.labels=[];this.disabled=false;this.readOnly=false;this.hidden=false;}
 get isConnected(){return this===body||!!this.parent?.isConnected;}
 get childNodes(){return this.children;}
 get lastChild(){return this.children.at(-1);}
 get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
 set textContent(t){this._text=t;this.children=[];}
 get options(){return this.querySelectorAll('option');}
 get validity(){return {valid:(!this.required||!!this.value)&&(!this.min||this.value>=this.min)&&(!this.max||this.value<=this.max)};}
 append(...children){for(const c of children){c.parent=this;this.children.push(c);}}
 replaceChildren(...children){for(const c of this.children)c.parent=null;this.children=[];this.append(...children);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(c=>c!==this);this.parent=null;}}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k]??null;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(n,fn){this.events[n]=fn;}
 dispatchEvent(e){this.events[e.type]?.(e);return true;}
 matches(q){return q===':disabled'&&this.disabled;}
 closest(q){if(q==='[hidden],[inert]'){if(this.hidden)return this;return this.parent?.closest(q)||null;}if(q==='select,input'){return ['SELECT','INPUT'].includes(this.tagName)?this:null;}return this.tagName.toLowerCase()===q?this:this.parent?.closest(q)||null;}
 querySelectorAll(q){return this.children.flatMap(e=>[...(e.tagName.toLowerCase()===q?[e]:[]),...e.querySelectorAll(q)]);}
 cloneNode(){const e=new E(this.tagName);for(const k of ['type','value','min','max','required'])e[k]=this[k];return e;}
 focus(){} showModal(){this.open=true;} close(){this.open=false;this.events.close?.();}
 click(){this.events.click?.({target:this,preventDefault(){}});}
}
const body=new E('body'), doc={body,createElement:t=>new E(t),addEventListener:(n,fn)=>handlers.set(n,fn)};
class Ev {constructor(type){this.type=type;}}
const context=vm.createContext({document:doc,HTMLDialogElement:E,window:{},Event:Ev,Date});vm.runInContext(read('crm/crm-r59-picker.js'),context);
const click=t=>{let prevented=false;handlers.get('click')({target:t,preventDefault(){prevented=true;},stopImmediatePropagation(){}});return prevented;};
const dialog=()=>body.children.find(e=>e.tagName==='DIALOG'&&e.open&&e.className==='r59-picker');
const button=t=>dialog().querySelectorAll('button').find(e=>e.textContent===t);
const source=new E('select');body.append(source);source.value='';source.setAttribute('aria-label','Report status');
const opt=(str)=>{const e=new E('option');e.textContent=str;return e;};const a=opt('All'),b=opt('Overdue'),c=opt('Disabled');c.disabled=true;const group=new E('optgroup');group.disabled=true;group.label='Unavailable';group.append(opt('Group option'));source.append(a,b,c,group);
let input=0,change=0;source.addEventListener('input',()=>input++);source.addEventListener('change',()=>change++);
assert(click(source));assert(dialog());assert(button('Disabled').disabled&&button('Group option').disabled);button('Overdue').click();assert.equal(source.selectedIndex,1);assert.equal(input,1);assert.equal(change,1);assert(!dialog());
assert(click(source));button('Cancel').click();assert.equal(source.selectedIndex,1);assert.equal(change,1);
assert(click(source));source.selectedIndex=0;button('Overdue').click();assert.equal(change,1,'stale rejected');
assert(click(source));source.disabled=true;button('Overdue').click();assert.equal(change,1);source.disabled=false;
assert(click(source));assert(context.window.daR59Picker.close());assert(!context.window.daR59Picker.close());
const month=new E('input');month.type='month';month.value='2027-01';month.min='2027-01';month.max='2027-03';month.required=true;body.append(month);assert(click(month));assert(button('Apr').disabled);button('Feb').click();button('Apply').click();assert.equal(month.value,'2027-02');
const date=new E('input');date.type='date';date.value='2028-02-28';date.min='2028-02-28';date.max='2028-03-01';date.required=true;body.append(date);assert(click(date));assert(!button('29').disabled);button('29').click();button('Apply').click();assert.equal(date.value,'2028-02-29');
const time=new E('input');time.type='time';time.value='09:00';time.min='08:00';time.max='10:00';time.required=true;body.append(time);assert(click(time));dialog().querySelectorAll('input')[0].value='11:00';button('Apply').click();assert(dialog());assert.equal(time.value,'09:00');dialog().querySelectorAll('input')[0].value='08:30';button('Apply').click();assert.equal(time.value,'08:30');
const parent=new E('dialog');body.append(parent);parent.showModal();const inner=new E('select');inner.append(opt('A'),opt('B'));parent.append(inner);assert(click(inner));assert(context.window.daR59Picker.close());assert(parent.open);assert(!dialog());
const css=read('crm/crm-r59-popups.css'),html=read('crm/index.html'),core=read('crm/crm.js');
assert.match(css,/dialog::backdrop\s*\{[\s\S]*?backdrop-filter:blur\(6px\)!important/);assert.match(css,/prefers-reduced-motion/);assert(html.indexOf('crm-r59-popups.css')>html.indexOf('crm-r56-popups.css'));assert(html.includes('crm-r59-picker.js?v=1'));
for(const marker of ['async function navBack(){','function requestWorkspaceBack(nativeEvent){','window.daAndroidBack=()=>{'])assert(core.slice(core.indexOf(marker),core.indexOf(marker)+150).includes('window.daR59Picker?.close?.()'));
assert(core.includes('const popupClosed=pickerClosed||r53CancelPopup()'));
console.log('PASS R59: delegated select, disabled/group options, cancel, stale guard, single event pair, date/month/time limits, nested close, modal blur and Back contracts (mock DOM/static).');

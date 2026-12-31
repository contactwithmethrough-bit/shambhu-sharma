import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const src=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-r36-report-layout.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
class N{
 constructor(tag,text='',klass=''){this.tag=tag;this.text=text;this.klass=klass;this.children=[];this.attrs={};this.events={};this.classList={add:k=>this.klass+=' '+k};this.isConnected=true;}
 append(...n){this.children.push(...n);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this.events[k]=fn;}
 dispatchEvent(e){this.events[e.type]?.(e);}
 get textContent(){return [this.text,...this.children.map(n=>n.textContent)].join(' ');}
 set textContent(v){this.text=v;}
 querySelector(q){return this.children.find(n=>n.tag===q)||null;}
 close(){this.open=false;this.events.close?.();}
 showModal(){this.open=true;}
 remove(){this.isConnected=false;}
 focus(){this.focused=true;}
}
let role=false,dialog=null,opened=null;
const ctx=vm.createContext({el:(...a)=>new N(...a),r36Row:(...a)=>new N('div',a.slice(2,4).join(' ')),ui15Badge:s=>new N('span',s),ui15WeeklyTone:()=>'',weeklyColumns:[['leads','Total Leads'],['spend','Amount Spent']],weeklyDisplay:(m,k)=>m?.[k]==null?'—':String(m[k]),r36Value:(k,v)=>new N('div',k+' '+v),roleExecPrimary:()=>role,readButton:(t,f)=>Object.assign(new N('button',t),{fn:f}),approvedIcon:k=>new N('svg',k),openWeeklyEditor:(...a)=>opened=a,HTMLDialogElement:N,Event:class{constructor(type){this.type=type;}},document:{body:{append:d=>dialog=d},querySelector:()=>dialog?.open?dialog:null}});
vm.runInContext(src.slice(src.indexOf('// R38: report-only card'),src.indexOf('function weeklySetInputs(')),ctx);
const w={range_start:'2026-12-04',range_end:'2026-12-06',status:'Submitted late',report:{metrics:{leads:0,spend:2500}},can_submit:true};
const node=ctx.r38WeekCard({},'2026-12',{},w,0);assert.match(node.textContent,/Total Leads 0/);assert.match(node.textContent,/View report/);node.children.at(-1).children[0].fn();assert.equal(opened.at(-1),w);
const pending={...w,report:null,status:'Pending'};
assert.equal(ctx.r38WeekCard({},'2026-12',{},pending,4).children.length,1);
role=true;assert.match(ctx.r38WeekCard({},'2026-12',{},pending,4).textContent,/Submit/);
assert.match(ctx.r38WeekCard({},'2026-12',{},w,0).textContent,/Edit/);
const field=new N('label'),select=new N('select');select.options=[{value:'',textContent:'Select update source'},{value:'ADBRID_CRM',textContent:'Digital Adbird CRM'},{value:'GOOGLE_SHEET',textContent:'Google Sheet'}];select.value='ADBRID_CRM';Object.defineProperty(select,'selectedOptions',{get:()=>select.options.filter(x=>x.value===select.value)});field.append(select);ctx.r38SourcePicker(field);assert.equal(select.hidden,true);
const trigger=field.children[1];const click=()=>trigger.events.click({preventDefault(){},stopPropagation(){}});click();assert.equal(dialog.open,true);const panel=dialog.children[0],radio=panel.children[1].children[2].children[1];radio.checked=true;radio.events.change();assert.equal(select.value,'ADBRID_CRM');panel.children[2].children[0].events.click();assert.equal(select.value,'ADBRID_CRM');assert.equal(trigger.focused,true);
click();const panel2=dialog.children[0],radio2=panel2.children[1].children[2].children[1];radio2.checked=true;radio2.events.change();panel2.children[2].children[1].events.click();assert.equal(select.value,'GOOGLE_SHEET');assert.equal(trigger.attrs['aria-expanded'],'false');assert.match(trigger.textContent,/Google Sheet/);
click();assert.equal(ctx.r38CloseSource(),true);assert.equal(ctx.r38CloseSource(),false);
const weekly=src.slice(src.indexOf('async function openWeeklyMonth('),src.indexOf('// R38:'));
assert.ok(weekly.includes('rows.forEach')&&weekly.includes('r38WeekCard')&&!weekly.includes('table(sec,')&&!weekly.includes('Back to campaign reports'));
assert.ok(src.includes("if(!lead&&$('coreBody').dataset.r36Report)")&&src.includes("r38SourcePicker(customerSourceField)")&&src.includes("r38SourcePicker(customerSource)"));
assert.match(css,/\.r38-week-list\{display:grid!important;grid-template-columns:minmax\(0,1fr\)/);
assert.match(css,/:has\(> #core:not\(\[hidden\]\) > #coreBody\[data-r36-report\]\)/);
const reportScrollRule=css.match(/#workspaceContent#workspaceContent:has\(> #core:not\(\[hidden\]\) > #coreBody\[data-r36-report\]\)\{([^}]+)\}/)?.[1];
assert.ok(reportScrollRule,'report-only scrolling rule');
assert.match(reportScrollRule,/\bheight:100%!important/);
assert.doesNotMatch(reportScrollRule,/height:(?:max|calc|min)\(|align-self:start/);
assert.match(reportScrollRule,/--r38-report-clearance:calc\(var\(--da-shell-dock-bottom,14px\) \+ 64px \+ 18px \+ var\(--da-shell-keyboard,0px\)\)/);
assert.match(reportScrollRule,/padding-bottom:var\(--r38-report-clearance\)!important/);
assert.match(reportScrollRule,/scroll-padding-bottom:var\(--r38-report-clearance\)!important/);
const shellCss=fs.readFileSync('crm/crm-adaptive-shell.css','utf8');
assert.match(shellCss,/#daShellPill#daShellPill\{position:fixed!important/);
assert.match(shellCss,/bottom:calc\(var\(--da-shell-dock-bottom\) \+ var\(--da-shell-keyboard,0px\)\)/);
assert.match(css,/@media\(max-width:370px\)/);assert.match(css,/dialog\.r38-source-dialog::backdrop/);
assert.match(html,/crm-r36-report-layout\.css\?v=1-r37-r38-scroll1/);assert.match(html,/r37-reports-r38-responsive/);
console.log('PASS R38: weekly permissions, zero-valued metrics, single cards, popup cancel/apply/back, native select value, responsive grid, full scroll viewport and end-of-content floating dock clearance contracts.');

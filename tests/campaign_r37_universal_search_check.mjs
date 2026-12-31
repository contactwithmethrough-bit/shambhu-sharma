import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('crm/crm.js','utf8');
const css=fs.readFileSync('crm/crm-r36-report-layout.css','utf8');
const shell=fs.readFileSync('crm/crm-adaptive-shell.js','utf8');
const block=src.slice(src.indexOf('// R37 — report list search'),src.indexOf('let weeklyListState='));
assert.ok(block.includes('async function r37SearchReports'));
const calls=[],root={dataset:{r36Report:'weekly'},querySelector(){return this.current;}};
const host=()=>({isConnected:true,replaceWith(next){this.isConnected=false;root.current=next;}});
root.current=host();
const result={hidden:false,replaceChildren(){this.cleared=true;}};
const scroll={scrollTop:49};
let release;
const context=vm.createContext({
 navCurrent:{key:'weekly-reports'},accountView:null,auditMode:false,pending:false,
 weeklyListState:{search:'',offset:50},monthlyListState:{search:'',month:'2026-11',status:'Pending',offset:50},
 $:id=>id==='coreBody'?root:scroll,navCopy:v=>({...v}),queueTablesIn:()=>{},r3fReadyRead:()=>{},
 weeklyAPI:async(op,state,signal)=>{calls.push({kind:'weekly',op,state,signal});return []},
 monthlyAPI:async(op,state,signal)=>{calls.push({kind:'monthly',op,state,signal});return {rows:[]}},
 r37MonthlyResults:()=>host(),openWeeklyReports:()=>{},openMonthlyReports:()=>{}
});
vm.runInContext(block+'\nr37WeeklyResults=()=>makeHost();',Object.assign(context,{makeHost:host}));
const signal=new AbortController().signal,valid=()=>!signal.aborted;
assert.equal(await context.r37SearchReports('  Aarav  ',result,valid,signal),true);
assert.equal(calls[0].kind,'weekly');assert.equal(calls[0].op,'monitor');assert.equal(calls[0].state.search,'Aarav');
assert.equal(calls[0].state.offset,0);assert.equal(calls[0].signal,signal);
assert.equal(context.weeklyListState.search,'Aarav');assert.equal(scroll.scrollTop,0);assert.equal(result.hidden,true);
assert.equal(await context.r37SearchReports('Aarav',result,valid,signal),true);assert.equal(calls.length,1);
assert.equal(await context.r37SearchReports('',result,valid,signal),true);assert.equal(context.weeklyListState.search,'');
context.navCurrent={key:'monthly-reports'};root.dataset.r36Report='monthly';
assert.equal(await context.r37SearchReports('school',result,valid,signal),true);
assert.equal(calls.at(-1).kind,'monthly');assert.equal(calls.at(-1).state.month,'2026-11');assert.equal(calls.at(-1).state.status,'Pending');assert.equal(calls.at(-1).state.offset,0);
assert.equal(context.monthlyListState.search,'school');
const previous=root.current;
context.monthlyAPI=()=>new Promise(resolve=>{release=resolve;});
const stale=context.r37SearchReports('stale',result,valid,signal);
context.navCurrent={key:'monthly-report:123'};release({rows:[]});
assert.equal(await stale,true);assert.equal(root.current,previous);assert.equal(context.monthlyListState.search,'school');
assert.equal(await context.r37SearchReports('other',result,valid,signal),false);
context.navCurrent={key:'monthly-reports'};
const controller=new AbortController();const aborted=context.r37SearchReports('aborted',result,()=>!controller.signal.aborted,controller.signal);
controller.abort();release({rows:[]});assert.equal(await aborted,true);assert.equal(root.current,previous);
assert.equal(context.monthlyListState.search,'school');
context.pending=true;
assert.equal(await context.r37SearchReports('pending',result,valid,signal),true);assert.equal(root.current,previous);
const weekly=src.slice(src.indexOf('async function openWeeklyReports('),src.indexOf('const weeklyColumns='));
const monthly=src.slice(src.indexOf('async function openMonthlyReports('),src.indexOf('const monthlyFields='));
assert.ok(!weekly.includes('ap2Search')&&!weekly.includes('form(root'));
assert.ok(!monthly.includes("control('search'")&&!monthly.includes("Search customer / campaign"));
assert.ok(monthly.includes("r42ReportFilters('monthly',s)")&&block.includes("control('month'")&&block.includes("control('status'"));
assert.ok(src.indexOf('if(await r37SearchReports(q,result,valid,signal))')<src.indexOf('const views=scopeViews()',src.indexOf('async function globalSearch')));
assert.match(src,/action\.classList\.add\('r37-open-report'\);action\.append\(approvedIcon\('chevron-right'\)\)/);
assert.match(css,/\.r37-report-results \.r36-record\{/);assert.match(css,/color:white!important;-webkit-text-fill-color:white!important/);
assert.match(shell,/Search campaign, customer, business/);
assert.match(src,/const reset=!!kind&&!q&&!!r37ReportListState\(kind\)\.search/);
console.log('PASS R37: contextual authorized read, clear, duplicate suppression, monthly filter retention, stale/aborted route guards, list-only cards and unchanged report actions.');

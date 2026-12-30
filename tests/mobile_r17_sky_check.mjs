import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync('crm/'+n,'utf8');
const js=read('crm-adaptive-shell.js'),css=read('crm-adaptive-shell.css'),launch=read('crm-launch-auth.js');
const create=()=>({setAttribute(k,v){this[k]=v}});
const art=create(), header=create();
const context={dockHeader:header,$:()=>art};
vm.runInNewContext(js.slice(js.indexOf('function daShellGreetingText'),js.indexOf('function daShellGreeting()')),context);
for(let h=0;h<24;h++){
 const phase=h<5?'night':h<12?'morning':h<17?'day':h<20?'evening':'night';
 context.daSkySync(h);
 assert.equal(art['data-da-sky'],phase);
 assert.equal(header['data-da-sky'],phase);
 assert.equal(context.daShellGreetingText(h),phase==='day'?'Good afternoon':phase==='morning'?'Good morning':'Good evening');
 assert(css.includes('[data-da-sky="'+phase+'"]'));
 const rule=launch.match(/layer.setAttribute\('data-da-sky',(.+)\);/)[1];
 assert.equal(vm.runInNewContext(rule,{hour:h}),phase);
}
assert(js.includes('daSkySync(now.getHours())'));
assert(!launch.includes('flightTint')&&!js.includes('daGrowthTint'));
assert.equal(read('index.html').split('r17-sky').length-1,3);
console.log('PASS R17: all 24 local hours, opening and Home phases, greetings and asset versions.');

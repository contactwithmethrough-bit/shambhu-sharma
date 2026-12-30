import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const read=n=>readFileSync('crm/'+n,'utf8');
const js=read('crm-adaptive-shell.js'),css=read('crm-adaptive-shell.css'),launch=read('crm-launch-auth.js');
const context={};
vm.runInNewContext(js.slice(js.indexOf('function daShellGreetingText'),js.indexOf('function daShellGreeting()')),context);
for(let h=0;h<24;h++){
 const greeting=h>=5&&h<12?'Good morning':h>=12&&h<17?'Good afternoon':'Good evening';
 assert.equal(context.daShellGreetingText(h),greeting);
}
assert(!js.includes('daSkySync')&&!launch.includes('data-da-sky')&&!css.includes('--sky17'));
assert.equal(read('index.html').split('r17-sky').length-1,3);
console.log('PASS R17: all 24 local hours, greetings and asset versions after replacing the landscape.');

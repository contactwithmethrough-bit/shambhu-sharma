import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = file => readFileSync('crm/'+file,'utf8');
const css=read('crm-adaptive-shell.css'), js=read('crm-adaptive-shell.js');
for (const selector of ['.da-home-icon','.da-shell-nav-icon[data-nav-tone]']) {
 assert(css.includes(selector+'{'+(selector.startsWith('.da-shell')?'display:grid!important;place-items:center!important;':'')+'width:32px!important;height:32px!important;flex:0 0 32px!important'));
 assert(css.includes(selector+' svg{width:19px!important;height:19px!important'));
}
assert(!css.includes('.da-home-icon{width:31px'));
assert(css.includes('gap:7px!important;padding:6px 15px'));
assert.equal(css.split('+ 62px + 18px').length-1,2);
assert(js.includes("id:'daGrowthTint'") && css.includes('url(#daGrowthTint)'));
for(let i=1;i<=6;i++) assert(css.includes('rect:nth-child('+i+'){animation-delay:'+(60+90*(i-1))+'ms}'));
assert(css.includes('daGrowthPoint .5s 1.23s both') && js.includes("'da-growth-enter'),1800"));
assert.equal(read('index.html').split('r15-growth-1').length-1,2);
console.log('PASS R15: uniform Home badges, aligned insets, rail reserve, six staggered bars and finite pulse.');

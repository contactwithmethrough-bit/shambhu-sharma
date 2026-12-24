import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-exact-ui.css','utf8'),html=fs.readFileSync('crm/index.html','utf8'),payment=fs.readFileSync('crm/r4-payment-panel.js','utf8');
for(const [name,source] of [['crm',js],['payment',payment]])new vm.Script(source,{filename:name});
assert(html.includes('crm-exact-ui.css?v=r526-reference-1'));
assert(html.indexOf('crm-exact-ui.css?v=')>html.indexOf('crm-approved-mobile.css?v='));
for(const n of [1,5,6,7,8,9,10,11]){assert(js.includes('ap2Screen(root,'+n+')'), 'Missing live screen '+n);assert(css.includes('data-ap2="'+n+'"'),'Missing style screen '+n);}
for(const n of [3,4])assert(css.includes('data-ap2-modal="'+n+'"'));
assert(payment.includes("dlg.dataset.ap2Modal = title === 'Add First Payment' ? '3' : '4'"));
assert(js.includes('function ap2TableView(')&&js.includes('for(const [td,nodes] of moved.splice(0))td.append(...nodes)'));
assert(js.includes("me.roles.includes('CUSTOMER')&&!auditMode)actions.append(customerDialControl"));
assert(css.includes('data-da77-theme=light')&&css.includes('data-da77-theme=co')&&css.includes('data-da77-theme=dark'));
assert(css.includes('color:#101d30!important;-webkit-text-fill-color:#101d30!important'));
assert(css.includes('ap2-dev-stats>div:nth-child(4)')&&css.includes('ap2-compact-metric'));
assert(!css.includes('https://'),'Do not load externally hosted preview assets');
console.log('PASS: reference CSS load, screen and payment modal wiring, native table action preservation, themes and contrast, no external preview assets.');

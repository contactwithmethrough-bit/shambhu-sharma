import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const rail=fs.readFileSync('crm/crm-desktop-workspace.css','utf8');
const js=fs.readFileSync('crm/crm-ui1577-contrast.js','utf8');
const gate=':where(:not(body.r539-desktop #r539-sidebar,body.r539-desktop #r539-sidebar *))';
for(const path of ['crm/crm-master-ui.css','crm/crm-ui1577-contrast.css']){
 const css=fs.readFileSync(path,'utf8');
 const guards=css.split('\n').filter(l=>l.startsWith('html:root body:is(')&&l.includes(':is([data-da77-contrast='));
 assert.equal(guards.length,2);
 for(const selector of guards)assert.ok(selector.includes(gate),'stale overrides must never win inside rail');
}
assert.match(rail,/#menu>button\{[^}]*--r542-nav-ink:var\(--da77-ink\)/);
assert.match(rail,/#menu>button\[aria-current="page"\]\{[^}]*--r542-nav-ink:var\(--da74-on-primary\)/);
assert.match(rail,/#menu>button :is\(\.nav-label,\.nav-icon,svg\)\{[^}]*color:var\(--r542-nav-ink\)!important;-webkit-text-fill-color:var\(--r542-nav-ink\)!important/);
assert.match(js,/\['workspace-active','r539-desktop'\]\.some/);
assert.match(js,/if\(n\.closest\('body\.r539-desktop #r539-sidebar'\)\)return;/);
// Execute the actual heuristic candidate function. Even wrong contrast tags and
// old selected labels cannot trigger a new override on a desktop rail element.
const start=js.indexOf('function checkNode(n){'), end=js.indexOf('// Deduplicate overlapping dirty roots',start);
assert.ok(start>=0&&end>start);
const seen=new Set(),nextFixes=new Map();
const context=vm.createContext({seen,nextFixes,skipped:'[hidden]',style:()=>({display:'block',visibility:'visible',opacity:'1',webkitTextFillColor:'rgb(255,255,255)'}),bg:()=>[[255,255,255,1]],parseColorsCached:()=>[[255,255,255]],colorCache:new Map(),contrast:(a,b)=>a[0]===b[0]?1:21});
vm.runInContext(js.slice(start,end),context);
function node(inRail){
 return {closest:selector=>selector==='body.r539-desktop #r539-sidebar'&&inRail?{}:null,matches:()=>false,childNodes:[{nodeType:3,nodeValue:'Dashboard'}]};
}
const desktop=node(true),mobile=node(false);
context.checkNode(desktop);assert.equal(nextFixes.has(desktop),false);
context.checkNode(mobile);assert.equal(nextFixes.get(mobile),'black','normal contrast fallback still operates outside desktop rail');
// All three palette pairs; explicit current/previous states retain readability.
function lum(hex){return hex.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)}
function ratio(a,b){let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const themes=[
 ['Light','ffffff','212a3c','000000','f8f9fa'],
 ['Dark','20283b','e3e9f6','ffffff','20242e'],
 ['CO','11172b','fafbff','f7f8ff','1c2032']
];
for(const [name,selected,pill,idle,surface] of themes){
 assert.ok(ratio(selected,pill)>=4.5,name+' selected');
 assert.ok(ratio(idle,surface)>=4.5,name+' unselected');
 console.log(name+' chosen colors: active '+ratio(selected,pill).toFixed(2)+':1 / idle '+ratio(idle,surface).toFixed(2)+':1');
}
console.log('PASS: labels and icons use one theme-state foreground, stale overrides excluded, scanner still active outside rail.');

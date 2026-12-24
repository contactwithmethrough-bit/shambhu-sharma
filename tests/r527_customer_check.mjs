import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync('crm/crm-exact-ui.css','utf8').split('/* R527 customer workspace:')[1];
assert.ok(css);
assert.match(css,/\.ap2-hero\.sw-hero\{[^}]*grid-template-columns:minmax\(0,1fr\)!important/s);
assert.match(css,/\.ap2-hero\.sw-hero > \*\{[^}]*grid-column:1\/-1!important/s);
assert.match(css,/\.ap2-hero-actions\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/s);
assert.match(css,/\.ap2-hero-actions>\.ap2-action\{[^}]*overflow-wrap:normal!important/s);
assert.match(css,/\.d-fields>\.d-metric\{[^}]*grid-template-columns:minmax\(0,0\.8fr\) minmax\(0,1\.2fr\)!important/s);
const lum=hex=>{const n=hex.replace('#','');const rgb=n.length===3?n.split('').map(x=>x+x):n.match(/../g);return rgb.map(x=>parseInt(x,16)/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0)};
const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const paletteSections=[...css.matchAll(/\[data-ap2="1"\]\{\s*--cp527-surface:[^}]+\}/g)];
assert.equal(paletteSections.length,3);
for(const {0:section} of paletteSections){
 const vars=Object.fromEntries([...section.matchAll(/--cp527-([\w-]+):(#\w+);/g)].map(m=>[m[1],m[2]]));
 for(const [a,b] of [['surface','ink'],['soft','ink'],['soft','muted'],['gold','gold-ink'],['blue','blue-ink'],['violet','violet-ink'],['mint','mint-ink']])assert.ok(contrast(vars[a],vars[b])>=4.5, a+' / '+b);
}
const js=fs.readFileSync('crm/crm.js','utf8');
assert.ok(js.includes("replace(/^\\s*\\+\\s*/,'')"));
const panel=fs.readFileSync('crm/r4-payment-panel.js','utf8');
assert.ok(panel.includes('Review the existing records below before adding a first payment.'));
assert.ok(panel.includes('Pre-Migration Records (Read-Only Reference)'));
console.log('PASS: customer header single-column reset, full-width actions, compact fields, and 3-theme text contrast (7 pairs each).');

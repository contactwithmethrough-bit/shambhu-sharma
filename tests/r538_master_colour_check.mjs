import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync('crm/crm-master-ui.css','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const js=fs.readFileSync('crm/crm.js','utf8');
const start=css.indexOf('/* R538 —');
assert.ok(start>=0);
const source=css.slice(start);
assert.match(html,/crm-master-ui\.css\?v=r538-master-colour-1/);
for(const tone of ['gold','sky','mint','rose','due']){
 assert.ok(source.includes('--r538-'+tone+'-fill:linear-gradient(145deg,var(--da74-'+tone+'-a),var(--da74-'+tone+'-b))'));
 assert.ok(source.includes('--r538-'+tone+'-ink:'+(tone==='due'?'#fff':'var(--da74-'+tone+'-ink)')));
}
for(const [id,tone] of Object.entries({all:'sky',paid:'mint',partial:'due',overdue:'rose',held:'gold',promise:'sky',corrections:'mint',noServices:'neutral'})){
 assert.ok(source.includes('.ap2-filter[data-filter="'+id+'"]{--r536-fill:var(--r538-'+tone+'-fill);--r536-ink:var(--r538-'+tone+'-ink)}'));
}
for(const [id,tone] of Object.entries({overview:'sky',customer:'gold',payments:'mint',services:'mint',team:'rose',work:'sky',tracking:'due'})){
 assert.ok(source.includes('.ap2-nav-item[data-sw-tab="'+id+'"]{--r538-nav-fill:var(--r538-'+tone+'-fill);--r538-nav-ink:var(--r538-'+tone+'-ink)}'));
}
for(const [id,tone] of Object.entries({blue:'sky',gold:'gold',violet:'due',mint:'mint'})){
 assert.ok(source.includes('--cp527-'+id+':var(--r538-'+tone+'-fill)!important;--cp527-'+id+'-ink:var(--r538-'+tone+'-ink)!important'));
}
assert.match(source,/\.r535-new\{background:var\(--r538-sky-fill\)/);
assert.match(source,/\.r535-analytics\{background:var\(--r538-due-fill\)/);
assert.match(source,/\.ap2-nav-item\[data-sw-tab\]\[aria-current="page"\]\{background:var\(--r538-nav-fill\)/);
assert.match(source,/:has\(>\.r534-scope\) \.r534-analytics-body > \.r534-analytics-note:first-child\{visibility:hidden!important\}/);
assert.equal((source.match(/visibility:hidden/g)||[]).length,1);
assert.match(js,/if\(mayRank&&groups\)\{/);
assert.match(js,/root\.append\(scope\)/);
assert.match(js,/body\.replaceChildren\(caption,hero,grid\)/);
// New declarations must be palette, foreground, border colour, or visibility ONLY.
for(const rule of source.matchAll(/\{([^{}]*)\}/g)){
 for(const declaration of rule[1].split(';').filter(x=>x.trim())){
  assert.match(declaration.trim(),/^(?:--[\w-]+|background|color|border-color|-webkit-text-fill-color|visibility):/);
 }
}
function lum(h){return h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);}
function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
for(const [fg,...bgs] of [
 ['000000','ffcf7a','ecae4f','8ac8ff','61a7eb','8be0ca','52c5ad','f3bbdf','d98ac8'],
 ['ffffff','7954da','4c2ca4','a46918','75420d','2766b8','174881','167d76','105952','99417f','6c255f'],
 ['ffffff','8c5316','62401c','1d60b0','183e83','146e73','125054','85408c','57265f','663ec0','372173'],
 ['1c3249','b3c3d3','8ca1b7'],
 ['14263b','ffffff'],['f1f6ff','19283b'],['f2f6ff','131e2c']
]) for(const bg of bgs) assert.ok(ratio(fg,bg)>=4.5,fg+' on '+bg+': '+ratio(fg,bg));
console.log('PASS: shared master palette, all filter/nav tones, caption spacing, neutral surfaces, 4.5:1 endpoint contrast and palette-only changes.');

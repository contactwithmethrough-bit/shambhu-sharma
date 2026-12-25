import assert from 'node:assert/strict';
import fs from 'node:fs';
const css=fs.readFileSync('crm/crm-master-ui.css','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const source=css.slice(css.indexOf('/* R537 —'));
assert.match(html,/crm-master-ui\.css\?v=r537-theme-contrast-1/);
assert.match(source,/--r537-kpi-radius:18px;--r537-kpi-min:98px;--r537-kpi-gap:10px/);
assert.match(source,/\.r534-kpis>\.v2-card\{[^}]*min-height:var\(--r537-kpi-min\)/);
assert.match(source,/\.r534-kpi-hero\{[^}]*--r534-a:var\(--da74-pay-a\);--r534-b:var\(--da74-pay-b\)/);
for (const [tone,token] of [['pending','sky'],['partial','due'],['overdue','rose']]){
  assert.match(source,new RegExp('data-r534-tone="'+tone+'"\\]\\{[^}]*--r534-a:var\\(--da74-'+token+'-a\\)'));
}
assert.match(source,/\.r534-kpis>\.v2-card\{[^}]*--r534-a:var\(--da74-mint-a\)/);
assert.match(source,/--r537-graph-surface:light-dark\(#ffffff,#151d28\)/);
assert.match(source,/data-da77-theme="co"[^}]*--r537-graph-surface:#1b253c/);
assert.match(source,/\.r533-chart-content\{[^}]*background:var\(--r537-graph-surface\)/);
assert.match(source,/\.r534-month-history\{[^}]*background:var\(--r537-graph-field\)/);
assert.match(source,/\.r533-period-controls button\[aria-pressed="true"\]\{[^}]*color:var\(--da74-on-primary\)/);
assert.match(source,/\.r533-chart-content :is\(svg text\)\{[^}]*fill:var\(--r537-graph-muted\)/);
assert.match(source,/\.v2-record-payment\{[^}]*border-radius:var\(--r537-chart-radius\)/);
assert.match(source,/\.r533-analytics\{[^}]*border-radius:var\(--r537-chart-radius\)/);
for(const color of ['black','white']) assert.match(source,new RegExp('data-da77-contrast="'+color+'".*\\{\\s*color:'+color+'!important'));
function lum(h){return h.match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);}
function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
assert.match(source,/--da74-pay-a:#0e8057/);
for(const [fg,...backgrounds] of [
 ['ffffff','0e8057','075d3e','7954da','4c2ca4','167d76','105952','2766b8','174881','99417f','6c255f'],
 ['000000','8be0ca','52c5ad','8ac8ff','61a7eb','f3bbdf','d98ac8'],
 ['f5f7fb','151d28','252f3f','1b413c','203852'],
 ['c7d2e3','151d28'],['f6f8ff','1b253c','263754','214c48','263e66'],
 ['cbd6eb','1b253c'],['43556b','ffffff'],['17263c','ffffff','eff4fa','dceee6','e0eafa'],
 ['ffe16c','106d4e','0c483b','663ec0','372173']
]) for(const bg of backgrounds) assert.ok(ratio(fg,bg)>=4.5,fg+' on '+bg+' '+ratio(fg,bg));
console.log('PASS: shared overview palette/geometry, theme-aware chart/control/legend surfaces and SVG colors, same Record Payment radius, computed contrast guard and 4.5:1 tested text-color pairs.');

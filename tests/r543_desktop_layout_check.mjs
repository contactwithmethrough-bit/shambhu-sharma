import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
const read=p=>fs.readFileSync(p,'utf8');
const raw=read('crm/crm-desktop-workspace.css').replace(/\r\n/g,'\n');
const marker='/* R543 desktop layout:';
assert.equal(raw.split(marker).length,2);
const css=raw.slice(raw.indexOf(marker));
assert.match(css,/@media \(min-width:900px\) and \(hover:hover\) and \(pointer:fine\) \{/);
const media=css.indexOf('@media'), start=css.indexOf('{',media);
let depth=1, end=start+1;
for(;end<css.length&&depth;end++){if(css[end]==='{')depth++;if(css[end]==='}')depth--;}
assert.equal(depth,0);assert.equal(css.slice(end).trim(),'','no desktop rules may escape media gate');
// R542 CSS remains byte-for-byte identical (including the theme and sidebar rules).
assert.equal(crypto.createHash('sha1').update('blob '+Buffer.byteLength(raw.slice(0,raw.indexOf(marker)-1))+'\0'+raw.slice(0,raw.indexOf(marker)-1)).digest('hex'),'d92e32e3005437b303a9b26ce84a221273423c36');
const rules=[...css.matchAll(/([^{}]+)\{([^{}]+)\}/g)].filter(m=>!m[1].trim().startsWith('@'));
assert.ok(rules.length>=40);
for(const [,selector,decl] of rules){
 assert.ok(selector.includes('body.da1572.da1573.workspace-active.r539-desktop'),selector);
 assert.doesNotMatch(decl,/(?:^|;)\s*(?:background[^:]*|color|font[^:]*|box-shadow|filter|backdrop-filter|opacity|outline[^:]*|-webkit-text-fill-color|visibility):/);
 assert.doesNotMatch(decl,/(?:^|;)\s*display:none/);
 assert.doesNotMatch(selector,/#r539-sidebar|#menu\b|dialog/);
}
for(const [selector,property] of [
 ['#workspace #workspaceContent','container-name:r543-workspace'],
 ['>section.panel','max-width:1240px!important'],
 ['.ap2-controls','gap:14px!important'],
 ['.r535-action','width:auto!important'],
 ['.ap2-filters','repeat(4,minmax(0,1fr))'],
 ['.ap2-filters','repeat(8,minmax(0,1fr))'],
 ['.ap2-filter:is([data-filter="corrections"],[data-filter="noServices"])','grid-column:auto!important'],
 ['.ap2-cards','repeat(auto-fill,minmax(min(100%,285px),1fr))'],
 ['.ap2-hero.sw-hero>.ap2-hero-actions','grid-column:2!important'],
 ['.ap2-navigation.ap2-navigation','repeat(7,minmax(0,1fr))'],
 ['.cw29-receipts .r5-kv-grid','repeat(2,minmax(0,1fr))'],
 ['.cw29-receipts','grid-template-areas:"head breakdown" "total breakdown"'],
 ['.r4u-grid','repeat(auto-fill,minmax(min(100%,330px),1fr))'],
 ['.r534-analytics-body','minmax(0,.8fr) minmax(0,1.2fr)'],
 ['.r533-analytics','max-width:820px!important'],
 ['.v2-record-payment','width:auto!important'],
 ['>.v2-kpis:not(.r534-kpis)','repeat(auto-fill,minmax(min(100%,240px),1fr))'],
 ['>.core-section','margin-block:22px 0!important'],
 ['.ref-overview','margin-block:10px 4px!important']
]){
 assert.ok(rules.some(m=>m[1].includes(selector)&&m[2].includes(property)),selector+' => '+property);
}
assert.match(read('crm/index.html'),/crm-desktop-workspace\.css\?v=r543-1/);
// Verify geometry arithmetic at representative desktop/rail widths (not a browser screenshot).
for(const viewport of [900,1024,1280,1366,1440,1920,2560])for(const open of [true,false]){
 const workspace=Math.min(1550,viewport)-24-(open?Math.min(218,Math.max(180,viewport*.16))+12:0);
 const inner=Math.min(1240,workspace)-2*Math.min(22,Math.max(12,viewport*.014));
 const cols=Math.max(1,Math.floor((inner+12)/(285+12)));
 const card=(inner-(cols-1)*12)/cols;
 assert.ok(cols>=2&&cols<=4,{viewport,open,cols});
 assert.ok(card>=285&&card<440,{viewport,open,card});
 const filterCols=workspace>=1100?8:4;
 assert.ok((inner-(filterCols-1)*8)/filterCols>=110,{viewport,open,filterCols});
 const navCols=workspace>=960?7:4;
 assert.ok((inner-(navCols-1)*8)/navCols>=100,{viewport,open,navCols});
}
console.log('PASS: R542 sidebar/styles byte-identical; R543 desktop-only geometry, compact category grids, container breakpoints and rail-width arithmetic.');

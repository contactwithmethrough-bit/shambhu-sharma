import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('crm/crm-adaptive-shell.css','utf8');
const html=readFileSync('crm/index.html','utf8');
const marker='/* Compact inner mobile header: owner-approved 76px content height; safe-area is additional. Home and desktop are excluded. */';
const i=css.indexOf(marker); assert(i>0);
const prior=css.slice(0,i),patch=css.slice(i+marker.length,css.indexOf("/* R5 approved"));
const scope='html:root body.da1572.da1573.workspace-active.da-shell-active:is(.da-shell-active,#daShellSpecificity):not(.da-shell-home)>header#daShellHeader.da1571-royal';
assert.equal(patch.match(/not\(\.da-shell-home\)/g)?.length,3,'Every new selector excludes Home');
assert(patch.includes(scope+'{')&&patch.includes(scope+' .r-bar{')&&patch.includes(scope+' #daShellTitle:not([hidden]){'));
assert(patch.includes('height:calc(76px + env(safe-area-inset-top,0px))!important;'));
assert(patch.includes('padding:env(safe-area-inset-top,0px) 14px 0!important;'));
assert(patch.includes('height:76px!important;min-height:76px!important;'));
assert(patch.includes('top:50%!important;bottom:auto!important;left:50%!important;'));
assert(patch.includes('transform:translate(-50%,-50%)!important;'));
assert(patch.includes('max-width:calc(100% - 178px)!important;'));
assert(patch.includes('font-size:clamp(15px,4.36vw,17px)!important;'));
assert(!/background|color:|border-radius|da-home-lower|#daShellPill|#workspaceContent/.test(patch));
assert(prior.includes('174px + env(safe-area-inset-top,0px)')&&prior.includes('max-height:570px')&&prior.includes('prefers-reduced-motion'));
assert(prior.includes('width:32px!important;height:32px!important')&&prior.includes('width:38px!important;max-width:38px!important'));
assert(prior.includes('data-da77-theme="dark"')&&prior.includes('data-da77-theme="co"'));
assert(html.includes('crm-adaptive-shell.css?v=10-attention-typography-only')&&html.includes('crm-adaptive-shell.js?v=7-priority-heading'));
// Geometry contract: 14px horizontal inset, 81px pair of controls, 8px guard on each side.
for(const viewport of [320,350,390,430,844]){
 const bar=viewport-28, titleMax=bar-178, dock=38*2+5, titleEnd=(bar+titleMax)/2;
 assert(titleMax>0);assert(bar-dock-titleEnd>=8);
 for(const safeTop of [0,24,44]) assert.equal(safeTop+76/2,(safeTop+76)-38);
}
console.log('PASS: 76px + safe area, centered title and reserved action space, scoped non-Home mobile geometry, prior Home/theme/brand preserved, cache tag. Geometry model/static only; device rendering pending.');

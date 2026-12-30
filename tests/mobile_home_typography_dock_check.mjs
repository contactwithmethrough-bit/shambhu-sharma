import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('crm/crm-adaptive-shell.css','utf8'),ws=readFileSync('crm/crm-workspace-page.css','utf8');
const i=css.indexOf('/* R8 approved original rounded heading');assert(i>0);const patch=css.slice(i),prior=css.slice(0,i);
assert(ws.includes('.da-ws-label{font-size:16px!important;font-weight:500!important;line-height:1.3!important'));
assert(ws.includes('.da-ws-row-sub{font-size:13px!important;font-weight:400!important'));
for(const name of ['.da-home-overview .da-home-quick','.da-home-attention-card .da-home-attention']) {
 assert(patch.includes(name+' .da-home-copy strong'));assert(patch.includes(name+' .da-home-copy small'));
}
assert(patch.includes('font-size:16px!important;font-weight:500!important;line-height:1.3!important'));
assert(patch.includes('font-size:13px!important;font-weight:400!important;line-height:1.25!important'));
const dock=patch.match(/[^\n]*#daShellPill#daShellPill:focus-within\{([^}]+)\}/)[0];
assert(dock.includes('.da-shell-home header#daShellHeader'));
assert(dock.endsWith('{outline:none!important;outline-offset:0!important;}'));
assert(prior.includes('#daShellPill:focus-within{outline:2px solid #5879d7!important;'));
assert(prior.includes('transition:transform 190ms cubic-bezier(.22,.9,.32,1.1);'));
assert(prior.includes('#daShellNavRail[data-selected="3"]::before{transform:translateX(300%);'));
assert(!/transition:|animation:|#daShellNavRail|#dockAccount|#globalSearch|#globalQuery/.test(patch));
console.log('PASS: card typography matches Workspace; only outer Home focus outline removed; magnetic slider and inner Search preserved.');

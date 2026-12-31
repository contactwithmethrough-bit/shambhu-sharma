import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('crm/crm-adaptive-shell.css','utf8'),ws=readFileSync('crm/crm-workspace-page.css','utf8');
const i=css.indexOf('/* R12 heading-free rounded card');assert(i>0);const patch=css.slice(i,css.indexOf("/* R12 — shared magnetic rail")),prior=css.slice(0,i);
assert(ws.includes('.da-ws-label{font-size:16px!important;font-weight:500!important;line-height:1.3!important'));
assert(ws.includes('.da-ws-row-sub{font-size:13px!important;font-weight:400!important'));
for(const name of ['.da-home-attention-card .da-home-attention']) {
 assert(patch.includes(name+' .da-home-copy strong'));assert(patch.includes(name+' .da-home-copy small'));
}
assert(patch.includes('font-size:clamp(12px,3.7vw,15px)!important;font-weight:650!important;line-height:1.15!important'));
// Original marked overview uses exactly its pre-R8 rules; never apply attention typography here.
assert(!patch.includes('.da-home-overview') && !patch.includes('.da-home-quick') && !patch.includes('.da-home-tiles') && !patch.includes('.da-home-compact-actions') && !patch.includes('.da-home-stats'));
assert(prior.includes('.da-home-copy strong{font-size:14px!important;font-weight:650!important'));
assert(prior.includes('.da-home-quick .da-home-tiles .da-home-copy strong{font-size:clamp(12px,3.7vw,15px)!important;line-height:1.15!important;'));
assert(prior.includes('.da-home-tiles .da-home-copy small{font-size:11px!important;line-height:1.15!important;'));
assert(prior.includes('.da-home-quick .da-home-compact-actions .da-home-copy strong{font-size:clamp(11px,3.3vw,14px)!important;line-height:1.15!important;'));
assert(prior.includes('.da-home-stats[data-count="4"] .da-home-stat-label{font-size:clamp(10px,3vw,13px)!important;'));

assert(patch.includes('font-size:11px!important;font-weight:400!important;line-height:1.15!important'));
const dock=patch.match(/[^\n]*#daShellPill#daShellPill:focus-within\{([^}]+)\}/)[0];
assert(dock.includes('.da-shell-home header#daShellHeader'));
assert(dock.endsWith('{outline:none!important;outline-offset:0!important;}'));
assert(prior.includes('#daShellPill:focus-within{outline:2px solid #5879d7!important;'));
assert(prior.includes('transition:transform 190ms cubic-bezier(.22,.9,.32,1.1);'));
assert(prior.includes('#daShellNavRail[data-selected="3"] button:nth-child(4){background:var(--da-shell-surface)!important'));
assert(!prior.includes('#daShellNavRail::before'));
assert(!/transition:|animation:|#daShellNavRail|#dockAccount|#globalSearch|#globalQuery/.test(patch));
console.log('PASS: lower card typography matches original upper tiles, upper overview original typography preserved; only outer Home focus outline removed; direct dock selection and inner Search preserved.');

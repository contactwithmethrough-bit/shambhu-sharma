import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync('crm/crm-adaptive-shell.css','utf8');
const html=readFileSync('crm/index.html','utf8');
const lower=css.match(/\.da-shell-home>main::before\{([^}]+)\}/)[1];
const upper=css.match(/\.da-shell-home>header#daShellHeader\.da1571-royal\{(background:var\(--da-net-bg\)[^}]+)\}/)[1];
const size='background-size:100% calc(var(--da-home-header-height) + var(--da-home-edge-height))!important';
for(const rule of [upper,lower]){
 assert(rule.includes('background:var(--da-net-bg)!important'));
 assert(rule.includes(size));
 assert(rule.includes('background-repeat:no-repeat!important'));
}
assert(upper.includes('background-position:0 0!important'));
assert(lower.includes('background-position:0 100%!important'));
assert(lower.includes('height:var(--da-home-edge-height)'));
assert(lower.includes('border-radius:0 0 25px 25px'));
assert(css.includes('--da-home-header-height:calc(174px + env(safe-area-inset-top,0px))'));
assert(css.includes('--da-home-header-height:calc(143px + env(safe-area-inset-top,0px))'));
assert(css.includes('height:var(--da-home-header-height)!important'));
assert(!css.includes('linear-gradient(115deg,#202a69,#2d3e91)'));
assert(html.match(/crm-adaptive-shell\.css\?v=[^"]+/)[0].split('&amp;')[0].endsWith('-r19-seam-r20-signature-r21-timing-r22-construct-r23-route-plane-r24-system-bars-r25-route-bars-r26-seamless-r28-seamless-motion-r30-opening-only-r40-universal'));
console.log('PASS R19: same gradient canvas at the Home overlap, matching top/bottom alignment at both heights, rounded corners and cache version.');

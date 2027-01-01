import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const script=read('crm/crm-r58-input-mode.js'), css=read('crm/crm-r58-universal-ui.css'), html=read('crm/index.html');
function boot(coarse){
 const handlers=new Map(),root={dataset:{}};
 const document={documentElement:root,addEventListener:(name,fn,opts)=>handlers.set(name,{fn,opts})};
 vm.runInNewContext(script,{document,window:{matchMedia:()=>({matches:coarse})}});
 const dispatch=(name,event={})=>handlers.get(name).fn(event);
 return {root,dispatch,handlers};
}
let t=boot(true); assert.equal(t.root.dataset.r58Input,'pointer');
t.dispatch('keydown',{key:'Escape'}); assert.equal(t.root.dataset.r58Input,'pointer'); // native back or popup dismissal
const input={closest:()=>true}; t.dispatch('keydown',{key:'Enter',target:input}); assert.equal(t.root.dataset.r58Input,'pointer');
t.dispatch('keydown',{key:'ArrowDown',target:input}); assert.equal(t.root.dataset.r58Input,'pointer');
t.dispatch('keydown',{key:'Tab',target:input}); assert.equal(t.root.dataset.r58Input,'keyboard');
t.dispatch('pointerdown'); assert.equal(t.root.dataset.r58Input,'pointer');
t.dispatch('keydown',{key:'Tab',isComposing:true}); assert.equal(t.root.dataset.r58Input,'pointer');
t.dispatch('keydown',{key:'ArrowDown'}); assert.equal(t.root.dataset.r58Input,'keyboard');
t.dispatch('touchstart'); assert.equal(t.root.dataset.r58Input,'pointer');
t=boot(false);assert.equal(t.root.dataset.r58Input,'keyboard');t.dispatch('mousedown');assert.equal(t.root.dataset.r58Input,'pointer');t.dispatch('keydown',{key:'Tab'});assert.equal(t.root.dataset.r58Input,'keyboard');
assert.equal(t.handlers.get('pointerdown').opts.passive,true);
assert(!/preventDefault|\.blur\(|\.focus\(|stopPropagation/.test(script));
assert.match(css,/\[data-da77-theme="light"\][\s\S]*?--r58-canvas:#f0f0f2; --r58-card:#ffffff/);
assert.match(css,/\[data-da77-theme="dark"\][\s\S]*?--r58-canvas:#000000; --r58-card:#18181a/);
assert(!css.includes('[data-da77-theme="co"]'));
assert.match(css,/@layer da-r58/); assert.match(css,/\[data-r58-input="pointer"\][^{}]*:focus\s*\{\s*outline:none!important/);
assert.match(css,/\[data-r58-input="keyboard"\][^{}]*:focus-visible\s*\{\s*outline:2px solid currentColor!important/);
assert.match(css,/#daShellPill[^{}]*#globalQuery:focus-visible/); assert.match(css,/prefers-reduced-motion:reduce/);
assert.match(css,/border-color:transparent!important; box-shadow:none!important/);
assert(html.indexOf('crm-r58-universal-ui.css')>html.indexOf('crm-r56-popups.css')); assert(html.includes('crm-r58-input-mode.js?v=1'));
assert(read('crm/crm-adaptive-shell.js').includes('visualViewport'));
assert(read('crm/crm.js').includes('r57ConfirmExit'));
console.log('PASS R58: both scoped palettes, input modality, touch/native Back, keyboard/IME, single search focus and reduced-motion contracts. Static and VM only.');

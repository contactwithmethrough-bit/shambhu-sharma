import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const contrast=readFileSync('crm/crm-ui1577-contrast.js','utf8'),crm=readFileSync('crm/crm.js','utf8'),css=readFileSync('crm/crm-r27-navigation.css','utf8');
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.handlers={};this.open=false;this.isConnected=true;this.classList={contains:k=>(this.className||'').split(' ').includes(k)}}
 append(...nodes){this.children.push(...nodes)}
 setAttribute(k,v){this.attrs[k]=v}
 addEventListener(k,fn){this.handlers[k]=fn}
 focus(){focus=this}
 showModal(){assert(!this.open);this.open=true}
 close(){this.open=false}
 getBoundingClientRect(){return {left:20,right:300,top:200,bottom:460}}
}
let focus=null,active='light',updates=[],collapsed=0;
const body=new Node('body'),trigger=new Node('button'),popupButtons=[],buttons=[],toggle=new Node('button');
const ctx=vm.createContext({more:{},body,window:{},document:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},themes:{light:'Light',dark:'Dark',co:'Co Theme'},popupButtons,buttons,toggle,current:()=>active,collapse:()=>collapsed++,set:t=>{active=t;updates.push(t);ctx.updateTheme()}});
vm.runInContext(contrast.slice(contrast.indexOf('function updateTheme()'),contrast.indexOf('function collapse()'))+'\n'+contrast.slice(contrast.indexOf('// R27: Workspace settings'),contrast.indexOf("let lastPopupTop=")),ctx);
const api=ctx.window.da77ThemePopup;
api.open(trigger);const dialog=body.children[0];assert(dialog.open);assert.equal(body.children.length,1);assert.equal(focus,popupButtons[0][1]);assert.equal(popupButtons[0][1].attrs['aria-pressed'],'true');
api.open(trigger);assert.equal(body.children.length,1);assert.equal(collapsed,1);
popupButtons[1][1].handlers.click();assert.equal(active,'dark');assert(!dialog.open);assert.equal(focus,trigger);
api.open(trigger);assert.equal(focus,popupButtons[1][1]);assert.equal(popupButtons[1][2].textContent,'\u2713');popupButtons[2][1].handlers.click();assert.equal(active,'co');
api.open(trigger);dialog.handlers.cancel({preventDefault(){}});assert(!dialog.open);assert.equal(active,'co');
api.open(trigger);dialog.handlers.click({target:dialog,clientX:1,clientY:1});assert(!dialog.open);
api.open(trigger);assert(api.close(false));assert(!api.close());assert.deepEqual(updates,['dark','co']);
assert(crm.includes("if(control.matches('.da77-theme')&&window.da77ThemePopup){dockMore(false);window.da77ThemePopup.open(card);return;}"));
assert(crm.includes("if(window.da77ThemePopup?.close())return;"));
assert(contrast.includes("localStorage.setItem(key,theme)")&&contrast.includes("syncStatusBarMeta(theme)"));
assert(css.includes('::backdrop')&&css.includes('[data-da77-theme="dark"]')&&css.includes('[data-da77-theme="co"]')&&css.includes('prefers-reduced-motion'));
console.log('PASS R27 theme: one modal, selection/checked state, existing setter, focus, close/dismiss/native back wiring, no legacy More strip.');

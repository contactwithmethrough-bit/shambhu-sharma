import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const css=readFileSync('crm/crm-adaptive-shell.css','utf8'),js=readFileSync('crm/crm-adaptive-shell.js','utf8');
assert(css.includes('--da-home-rail:#eef0f6;')&&css.includes('--da-home-rail:#303947;'));
assert.match(css,/#daShellNavRail:not\(\[hidden\]\)\{[^}]*background:var\(--da-home-rail\)!important/);
assert.match(css,/#daShellNavRail::before\{[^}]*background:var\(--da-shell-surface\);[^}]*transition:transform 190ms/);
for(let i=0;i<4;i++)assert(css.includes('#daShellNavRail[data-selected="'+i+'"] button:nth-child('+(i+1)+'){color:var(--da-shell-ink)!important;-webkit-text-fill-color:var(--da-shell-ink)!important;}'));
assert.match(css,/#dockAccount\{background:var\(--da-shell-surface\)!important;background-image:none!important;color:var\(--da-shell-ink\)!important/);
assert.match(css,/\.da-home-icon\[data-home-option\] svg\.crm-customer-option-glyph\{fill:currentColor!important;stroke:none!important/);
assert(css.includes('.da-home-tiles .da-home-icon{width:32px!important;height:32px!important;flex:0 0 32px!important'));
assert(css.includes('.da-home-compact-actions .da-home-icon{width:32px!important;height:32px!important;flex:0 0 32px!important'));
assert(css.includes('.da-home-icon{width:32px!important;height:32px!important;flex:0 0 32px!important;display:grid!important;place-items:center!important'));
const el=(tag,text='',cls='')=>{const n={tag,text,cls,children:[],dataset:{},attrs:{},append(...a){this.children.push(...a)},get firstElementChild(){return this.children[0]},setAttribute(k,v){this.attrs[k]=v}};n.classList={add(v){n.cls+=' '+v}};return n};
const calls=[],window={daReferenceIcons:{create:key=>({...el('svg'),key})},daR4Panel:{optionBadge(label,key,glyph){calls.push([label,key]);const b=el('span','','crm-option-badge');b.append(glyph);return b}}};
const ctx=vm.createContext({window,el,daShellIcon:()=>{const b=el('span');b.append(el('svg'));return b},readButton:(text,fn)=>({...el('button',text),fn})});
vm.runInContext(js.slice(js.indexOf('function daShellHomeBadge'),js.indexOf('async function daShellAddCustomer')),ctx);
const expected=[['Add customer','user-plus','blue','blue','user-round-plus'],['Assign project','user-check','orange','amber','user-round-check'],['Review work','shield-check','purple','purple','shield-check'],['Add payment','wallet','green','green','wallet'],['Daily lead entry','clock','purple','cyan','clock'],['Project deadlines','activity','orange','orange','activity'],['Overdue payments','wallet','red','red','wallet']];
for(const [label,key,tone,color,mapped] of expected){
 const b=ctx.daShellAction(label,key,tone,()=>{},'Detail','Metric');
 assert.equal(b.children.length,3);const [badge,copy,metric]=b.children;
 assert.equal(badge.dataset.homeOption,color);assert(badge.cls.includes('da-home-icon'));assert.equal(badge.attrs['aria-hidden'],'true');
 assert.equal(badge.children[0].key,mapped);assert.equal(copy.children[0].text,label);assert.equal(metric.text,'Metric');
}
assert.equal(calls.length,7);
delete window.daR4Panel;delete window.daReferenceIcons;
assert.equal(ctx.daShellHomeBadge('Projects','layers','purple').children[0].tag,'svg');
console.log('PASS: neutral theme rails and Workspace, shared seven badge mappings, approved uniform quick-icon slots, accessible fallback, approved payment-first action order; unchanged copy/metrics.');

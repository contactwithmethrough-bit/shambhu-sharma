import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=readFileSync('crm/crm-launch-auth.js','utf8');
const code=source.slice(source.indexOf('  const REDUCED'),source.indexOf('  function faceIconSvg'))+source.slice(source.indexOf('  let splash ='),source.indexOf('  /* ================= 2.'));
for(const mode of ['home','login','resume','hidden','reduced','low-memory','missing-target','invalid-height','animation-error','fallback','cancel']){
 const animations=[],timers=[];
 class Node{
  children=[];style={};classes=new Set();clientHeight=844;classList={add:k=>this.classes.add(k),remove:k=>this.classes.delete(k)};
  append(...nodes){this.children.push(...nodes)}
  appendChild(n){this.append(n)}
  remove(){this.removed=true}
  setAttribute(k,v){this[k]=v}
  animate(frames,opts){if(mode==='animation-error')throw Error('unsupported');const a={node:this,frames,opts};animations.push(a);return a}
  querySelector(q){return this.children.find(n=>'.'+n.className===q||'.'+n.class===q)||null}
  getBoundingClientRect(){return this.rect||{width:64,height:64,left:163,top:338,bottom:402}}
 }
 const body=new Node(),hero=new Node(),target=new Node();
 hero.rect={width:390,height:mode==='invalid-height'?0:174,left:0,top:0,bottom:174};
 target.rect={width:28,height:28,left:14,top:20,bottom:48};
 hero.querySelector=()=>mode==='missing-target'?null:target;
 const document={hidden:false,body,createElement:()=>new Node(),createElementNS:()=>new Node(),createTextNode:()=>new Node(),addEventListener(){},getElementById:()=>null,querySelector:q=>q.startsWith('.')?(mode==='missing-target'?null:hero):mode==='login'?hero:null};
 const ctx={getComputedStyle:()=>({getPropertyValue:()=>28}),navigator:{deviceMemory:mode==='low-memory'?2:4},Element:Node,window:{innerWidth:390,matchMedia:()=>({matches:mode==='reduced'}),addEventListener(){}},document,setTimeout:(fn,t)=>timers.push([fn,t])};
 vm.runInNewContext(code+';createSplash();',ctx);
 if(mode==='reduced'||mode==='low-memory'){assert.equal(body.children.length,0);continue}
 const layer=body.children[0];assert.equal(layer.children.length,3);
 assert.equal(layer.children[1].class,'flight-mark');assert.equal(animations.length,0);
 if(mode==='resume'||mode==='hidden')document.hidden=true;
 vm.runInNewContext(mode==='resume'?'resumeSplash()':'dismissSplash()',ctx);
 if(mode==='home'||mode==='fallback'||mode==='cancel'){
  assert.equal(animations.length,3);
  assert.deepEqual(Array.from(animations[0].frames,f=>f.opacity),[1,0]);
  assert(animations.every(a=>a.frames.every(f=>!('transform' in f))));
  assert(animations.slice(0,2).every(a=>a.frames.every(f=>!('clipPath' in f))));
  assert.equal(animations[0].opts.duration,220);
  assert.equal(animations[1].opts.duration,200);
  assert.equal(animations[2].node,layer.children[0]);
  assert.equal(animations[2].opts.duration+animations[2].opts.delay,950);
  assert.equal(animations[2].opts.delay,190);
  assert.equal(animations[2].opts.fill,'both');
  const frames=Array.from(animations[2].frames);
  assert.deepEqual(frames.map(f=>f.opacity),[1,1,.58,0]);
  assert.deepEqual(frames.map(f=>f.offset),[0,.34,.63,1]);
  const cut=frames.map(f=>Number(f.clipPath.match(/inset\(0px 0px ([\d.]+)px/)[1]));
  assert.equal(cut[0],0);assert.equal(cut[3],642);
  assert(cut[0]<cut[1]&&cut[1]<cut[2]&&cut[2]<cut[3]);
  assert.equal(frames[2].easing,'ease-out');
  assert(frames[2].opacity<1&&cut[2]<cut[3],'Blend before geometric landing');
  assert(animations[2].opts.delay+animations[2].opts.duration*.34>=animations[0].opts.duration);
  if(mode==='fallback')timers.find(t=>t[1]===1100)[0]();else if(mode==='cancel')animations[2].oncancel();else animations[2].onfinish();
 }else if(mode==='login'||mode==='missing-target'||mode==='invalid-height'){
  assert.equal(animations.length,1);assert.equal(animations[0].opts.duration,160);animations[0].onfinish();
 }
 assert(layer.removed,mode+' must release overlay');
}
console.log('PASS R16/R20: centered mark fade, single opaque plane contracting into the rounded Home header, non-scaling wordmark, login/missing target fade, hidden/resume cleanup, low-memory/reduced-motion skip, animation error and timeout (mock DOM).');

import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=readFileSync('crm/crm-launch-auth.js','utf8');
const code=source.slice(source.indexOf('  const REDUCED'),source.indexOf('  function faceIconSvg'))+source.slice(source.indexOf('  let splash ='),source.indexOf('  /* ================= 2.'));
for(const mode of ['home','login','resume','hidden','reduced','low-memory','missing-target','animation-error','fallback']){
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
 hero.rect={width:390,height:174,left:0,top:0,bottom:174};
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
 if(mode==='home'||mode==='fallback'){
  assert.equal(animations.length,3);
  assert.deepEqual(Array.from(animations[0].frames,f=>f.opacity),[1,0]);
  assert(animations.every(a=>a.frames.every(f=>!('transform' in f)&&!('clipPath' in f))));
  assert.equal(animations[0].opts.duration,220);
  assert.equal(animations[1].opts.duration,200);
  assert.equal(animations[2].node,layer);
  assert.equal(animations[2].opts.duration,950);
  assert.deepEqual(Array.from(animations[2].frames,f=>f.opacity),[1,1,0]);
  assert.equal(animations[2].frames[1].offset,.25);
  assert(animations[2].opts.duration*.25>=animations[0].opts.duration);
  if(mode==='fallback')timers.find(t=>t[1]===1100)[0]();else animations[2].onfinish();
 }else if(mode==='login'||mode==='missing-target'){
  assert.equal(animations.length,1);assert.equal(animations[0].opts.duration,160);animations[0].onfinish();
 }
 assert(layer.removed,mode+' must release overlay');
}
console.log('PASS R16/R20: centered mark fade, single opaque plane and seamless handoff, non-scaling wordmark, login/missing target fade, hidden/resume cleanup, low-memory/reduced-motion skip, animation error and timeout (mock DOM).');

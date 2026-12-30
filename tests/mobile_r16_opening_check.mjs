import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const source=readFileSync('crm/crm-launch-auth.js','utf8');
const code=source.slice(source.indexOf('  const REDUCED'),source.indexOf('  function faceIconSvg'))+source.slice(source.indexOf('  let splash ='),source.indexOf('  /* ================= 2.'));
for(const mode of ['home','login','resume','reduced']){
 const animations=[], timers=[];
 class Node {
  children=[];clientHeight=844;classList={add(){},remove(){}};
  append(...nodes){this.children.push(...nodes)}
  appendChild(n){this.append(n)}
  remove(){this.removed=true}
  setAttribute(k,v){this[k]=v}
  animate(frames,opts){const a={frames,opts};animations.push(a);return a}
  querySelector(q){return this.children.find(n=>'.'+n.className===q||'.'+n.class===q)||this}
  closest(){return this}
  getBoundingClientRect(){return {width:120,height:90,left:250,top:84,bottom:205}}
 }
 const body=new Node(), hero=new Node();
 const ctx={navigator:{},Element:Node,CSS:{supports:()=>true},window:{innerWidth:390,matchMedia:()=>({matches:mode==='reduced'}),addEventListener(){}},document:{body,createElement:()=>new Node(),createElementNS:()=>new Node(),createTextNode:()=>new Node(),addEventListener(){},getElementById:()=>hero,querySelector:q=>q.startsWith('.')||mode==='login'?hero:null},setTimeout:(fn,t)=>timers.push([fn,t])};
 vm.runInNewContext(code+';createSplash();',ctx);
 if(mode==='reduced'){assert.equal(body.children.length,0);continue}
 const layer=body.children[0];
 assert.equal(animations.length,1);
 vm.runInNewContext(mode==='resume'?'resumeSplash()':'dismissSplash()',ctx);
 if(mode!=='resume'){
 assert.equal(animations.at(-1).opts.duration||animations.at(-1).opts,mode==='login'?180:520);
 animations.at(-1).onfinish();
 }
 assert(layer.removed);
}
console.log('PASS R16: digital network, Home transition, login fade, resume cleanup and reduced motion (mock DOM).');

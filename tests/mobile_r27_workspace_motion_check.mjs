import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const js=readFileSync('crm/crm.js','utf8');
const snippet=js.slice(js.indexOf('let daR27Pending='),js.indexOf('const reducedRouteMotion=matchMedia'));
let calls=[],observers=[],microtasks=[];
const node={childNodes:[{}],contains:n=>n===node,animate:(frames,options)=>{const a={frames,options,cancel(){this.cancelled=true;this.oncancel?.()}};calls.push(a);return a;}};
const panel={id:'core'},workspace={querySelector:()=>panel};
const ctx=vm.createContext({$:id=>id==='coreBody'?node:workspace,routeVisit:0,routeEntry:null,routeLastFrame:null,navCurrent:null,me:{},readNavigation:null,reducedRouteMotion:{matches:false},document:{hidden:false,body:{classList:{contains:k=>k==='da-shell-inner'}}},daShellMobile:()=>true,queueMicrotask:f=>microtasks.push(f),MutationObserver:class{constructor(fn){this.fn=fn;observers.push(this)}observe(){this.active=true}disconnect(){this.active=false}}});
vm.runInContext(snippet+'\nglobalThis.arm=daR27Arm;globalThis.snap=daR27Snapshot;globalThis.play=daR27Play;globalThis.disarm=daR27Disarm;',ctx);
const a={key:'workspace-home'},b={key:'workspace-module:Leads Management'},c={key:'lead-list'},home={key:'dashboard'};
function arm(from,to,back=false){ctx.routeEntry?.cancel();ctx.disarm();ctx.routeVisit++;ctx.navCurrent=to;ctx.arm(to,from,ctx.snap(),back)}
function flush(){while(microtasks.length)microtasks.shift()()}
arm(a,b);flush();assert.equal(calls.length,0,'Do not animate stale Workspace while destination is loading');
node.childNodes=[{}];observers.at(-1).fn([]);assert.equal(calls.length,1);assert.equal(calls[0].frames[0].transform,'translate3d(24px,0,0)');assert.equal(calls[0].options.duration,480);assert.equal(calls[0].options.fill,'none');
ctx.play(b,true);assert.equal(calls.length,1,'Only one animation even when async completion also schedules');assert(!observers.at(-1).active);
arm(b,c);assert(calls[0].cancelled);node.childNodes=[{}];flush();assert.equal(calls.length,2);
arm(c,b,true);node.childNodes=[{}];flush();assert.equal(calls.length,3);assert.equal(calls[2].frames[0].transform,'translate3d(-24px,0,0)');
arm(b,c);const stale=observers.at(-1);arm(c,a);node.childNodes=[{}];stale.fn([]);flush();assert.equal(calls.length,4,'Stale callbacks cannot start animation on new page');
arm(home,a);flush();assert.equal(calls.length,4,'Home header transition remains sole owner');
arm(a,home);flush();assert.equal(calls.length,4);
ctx.reducedRouteMotion.matches=true;arm(a,b);node.childNodes=[{}];flush();assert.equal(calls.length,4);
ctx.reducedRouteMotion.matches=false;arm(a,b);ctx.readNavigation={signal:{aborted:true}};node.childNodes=[{}];flush();assert.equal(calls.length,4);assert(!observers.at(-1).active);
ctx.readNavigation=null;arm(a,b);ctx.document.hidden=true;flush();assert(!observers.at(-1).active);assert.equal(calls.length,4);
assert(js.includes('daR27Arm(navCurrent,daR27From,daR27Before,reverse)'));
assert(js.includes('navCurrent.position<=daR27From.position'));
assert(js.includes('if(daR27Pending?.frame===navCurrent)return;'));
assert(!snippet.includes('fetch(')&&!snippet.includes('cloneNode(')&&!snippet.includes('scale(')&&!snippet.includes('opacity:'));
console.log('PASS R27 route lifecycle: forward/reverse, delayed render, duplicate completion, interruption, stale callback, Home preservation, reduced motion, abort and hide.');

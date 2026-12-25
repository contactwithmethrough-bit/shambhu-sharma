import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8');
const between=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j);};
const code=between('function browserFrame(', 'function syncNav(')+
 between('async function navBack(', 'function show(')+
 between('function runRead(', 'function signedOut(')+
 between('function r531BindPaymentCard(', 'function swPaintListPayment(');
let pop,androidBack,onScreenBack,selected='',actualRestores=[];
const entries=[],calls=[];let cursor=-1;
const clone=x=>JSON.parse(JSON.stringify(x));
const history={
 get state(){return entries[cursor]??null;},
 pushState(s){calls.push('push');entries.splice(cursor+1);entries.push(clone(s));cursor++;},
 replaceState(s){calls.push('replace');if(cursor<0){cursor=0;entries.push(clone(s));}else entries[cursor]=clone(s);},
 go(n){calls.push(n);const target=cursor+n;assert.ok(target>=0&&target<entries.length,'traversal out of bounds');setTimeout(()=>{cursor=target;pop({state:history.state});},0);}
};
const node={hidden:false,addEventListener(_,cb){onScreenBack=cb;}};
const sandbox={
 history,navDocument:'doc',navEpoch:1,navFrames:new Map(),navStack:[],navCurrent:null,navQueued:null,navExpected:null,navBackTimer:null,navPushRoot:false,navReturning:false,navRestoring:false,navDeparture:null,
 me:{},accountView:null,interruptedFrame:null,readNavigation:null,pending:false,routeLastFrame:null,r3fQuiet:false,
 window:{addEventListener(name,cb){assert.equal(name,'popstate');pop=cb;},Capacitor:{Plugins:{App:{addListener(name,cb){assert.equal(name,'backButton');androidBack=cb;}}}},getSelection:()=>({toString:()=>selected})},
 $:()=>node,console,AbortController,setTimeout,clearTimeout,
 da89Save(){},da89MenuNavigation:async()=>false,da89RememberControls(){},da89CoreKey:()=>true,da89Menus:new Map(),da89Actions:new Map(),
 msg(){},syncNav(){},workspacePosition(){},scheduleRouteEntry(){},closeMobileMenu(){},restoreWorkspacePosition(){},
 restoreNavFrame:async(frame,stack)=>{actualRestores.push(frame.key);sandbox.navCurrent=frame;sandbox.navStack=[...stack];},
 exitAccountView:async()=>{throw Error('unexpected account exit');}
};
vm.createContext(sandbox);vm.runInContext(code,sandbox);
const frames=['dashboard','list:payment:','project:payment::DA-1016'].map((key,i)=>({key,id:i+1,position:null}));
function visit(i){sandbox.navCurrent=frames[i];sandbox.navStack=frames.slice(0,i);sandbox.writeBrowserFrame(frames[i],i,i!==0);sandbox.rememberFrame(frames[i],frames.slice(0,i));}
for(let i=0;i<3;i++)visit(i);
const settle=async()=>{for(let i=0;i<100;i++){await new Promise(r=>setTimeout(r,5));if(!sandbox.pending&&!sandbox.navQueued&&sandbox.navBackTimer===null)return;}assert.fail('navigation did not settle');};
calls.length=0;
history.go(-1);await settle();assert.equal(sandbox.navCurrent,frames[1]);assert.deepEqual(calls,[-1]);
history.go(-1);await settle();assert.equal(sandbox.navCurrent,frames[0]);assert.deepEqual(calls,[-1,-1]);
history.go(1);await settle();assert.equal(sandbox.navCurrent,frames[1]);
history.go(1);await settle();assert.equal(sandbox.navCurrent,frames[2]);assert.deepEqual(calls,[-1,-1,1,1]);
assert.deepEqual(actualRestores,['list:payment:','dashboard','list:payment:','project:payment::DA-1016']);
// Android and UI back use the browser once, duplicate events while traversing are ignored.
calls.length=0;
androidBack();androidBack();await settle();assert.equal(sandbox.navCurrent,frames[1]);assert.deepEqual(calls,[-1]);
onScreenBack();await settle();assert.equal(sandbox.navCurrent,frames[0]);assert.deepEqual(calls,[-1,-1]);
assert.equal(entries.length,3,'no phantom entries');
// A stale frame position cannot cause the app to navigate forward during reconciliation.
sandbox.navCurrent=frames[0];sandbox.navStack=[];frames[0].position=2;
calls.length=0;await sandbox.commitBrowserNavigation();assert.ok(!calls.some(x=>typeof x==='number'&&x>0));
frames[0].position=0;
// All non-control card content routes through the actual arrow handler. Native arrow clicks are not duplicated.
let tap,opened=0;
const card={addEventListener(type,cb){assert.equal(type,'click');tap=cb;}};
const button={disabled:false,isConnected:true,click(){opened++;}};
sandbox.r531BindPaymentCard(card,button);
const event=(control=false)=>({target:{closest:()=>control?button:null},defaultPrevented:false});
for(const content of ['title','amount','label','blank','status'])tap(event());
assert.equal(opened,5);tap(event(true));assert.equal(opened,5);
sandbox.pending=true;tap(event());sandbox.pending=false;assert.equal(opened,5);
button.disabled=true;tap(event());button.disabled=false;assert.equal(opened,5);
button.isConnected=false;tap(event());button.isConnected=true;assert.equal(opened,5);
selected='selected text';tap(event());selected='';assert.equal(opened,5);
const cancelled=event();cancelled.defaultPrevented=true;tap(cancelled);assert.equal(opened,5);
assert.match(js,/r531BindPaymentCard\(card,open\);list.append\(card\)/);
const css=fs.readFileSync('crm/crm-master-ui.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
assert.match(css,/\[data-ap2\]\[data-ap2="5"\]\s*\{[^}]*padding:0!important;[^}]*width:100%!important/s);
assert.match(css,/\.ap2-hero\.sw-hero\s*\{\s*box-shadow:inset 0 1px 1px #d4e5ff86,0 2px 4px #233d701c!important/);
assert.match(css,/\.ap2-navigation\.ap2-navigation\s*\{[^}]*box-shadow:none!important/s);
assert.match(html,/crm-master-ui\.css\?v=r536-stable-analytics-1/);assert.match(html,/crm\.js\?v=r536-stable-analytics-1/);
console.log('PASS: browser Back/Forward, Android duplicate Back, workspace Back, no forward reconciliation, full-card tap guards, scoped gutter and shadow rules.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const s=fs.readFileSync('crm/crm.js','utf8'),html=fs.readFileSync('crm/index.html','utf8');
let closeCount=0,routeCount=0,decision=null,modal=false,dirty=false,payment=false,theme=false,independent=false,visible=false;
const plugin={exitApp:async()=>{closeCount++}};
const ctx=vm.createContext({window:{Capacitor:{isPluginAvailable:n=>n==='DACrmExit',Plugins:{DACrmExit:plugin}},da77ThemePopup:{close:()=>theme},daR4Panel:{handleBack:()=>payment,confirmLeaveDirty:()=>!dirty}},me:{id:'a'},navCurrent:{id:'home'},accountView:null,navStack:[],pending:false,r53Confirm:()=>new Promise(r=>{decision=r;modal=true}),r53CancelPopup:()=>{if(!modal)return false;modal=false;decision(false);return true},r56CloseIndependentDialog:()=>independent,r43CloseReportTool:()=>false,document:{body:{classList:{contains:()=>false}}},dockPanel:{hidden:true},dockSearchButton:{getAttribute:()=>false},$:()=>({hidden:!visible}),clearGlobal:()=>{visible=false},requestWorkspaceBack:()=>routeCount++,msg:()=>{}});
vm.runInContext(s.slice(s.indexOf('function r57ExitBridge'),s.indexOf("const startup=$('sessionStartup');",s.indexOf('function r57ExitBridge'))),ctx);
const back=()=>ctx.window.daAndroidBack(),flush=()=>new Promise(r=>setImmediate(r));
assert.equal(back(),true);assert(modal);assert.equal(closeCount,0);assert.equal(back(),true);await flush();assert.equal(closeCount,0);
assert.equal(back(),true);modal=false;decision(true);await flush();assert.equal(closeCount,1);
assert.equal(back(),true);modal=false;ctx.navCurrent={id:'other'};decision(true);await flush();assert.equal(closeCount,1);
ctx.navStack=[{}];assert.equal(back(),true);assert.equal(routeCount,1);ctx.navStack=[];
for(const set of [v=>theme=v,v=>payment=v,v=>independent=v,v=>dirty=v,v=>visible=v]){set(true);assert.equal(back(),true);set(false);assert(!modal);}
ctx.window.Capacitor.isPluginAvailable=()=>false;assert.equal(back(),false,'older APK fallback remains');
assert(html.includes('exit=r57'));assert(s.includes('if(nativeEvent&&typeof nativeEvent.canGoBack===\'boolean\'&&!pending)r57ConfirmExit()'));
console.log('PASS R57: native callback synchronous acknowledgement, root confirmation, cancel/repeat Back, stale route rejection, modal and dirty priority, child route and legacy fallback.');

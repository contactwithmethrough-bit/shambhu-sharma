import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const js=read('crm/crm-native-bars-r25.js'),css=read('crm/crm-adaptive-shell.css'),boot=read('crm/crm-native-bars-r25.css'),html=read('crm/index.html');
assert(boot.includes('background:#141b40'));
assert(html.indexOf('crm-native-bars-r25.js')<html.indexOf('crm.css?v='));
assert(css.includes(' - env(safe-area-inset-top,0px))) 0px round'));
assert(css.includes('0%,32%{opacity:0}60%,100%{opacity:1}'));
assert(css.slice(css.indexOf('/* R25:')).includes('background:var(--da-shell-bg)'));
assert(!css.slice(css.indexOf('/* R25:')).includes('background:var(--da-system-bar-navy)'));
const classes=new Set(),events={},wEvents={},frames=[],calls=[];let observer,hasSplash=false;
const root={dataset:{}},body={classList:{contains:k=>classes.has(k)}};
let meta='';
const document={documentElement:root,body,readyState:'loading',hidden:false,
 getElementById:k=>hasSplash&&k==='daFlightIntro'?{}:null,
 querySelectorAll:()=>[{getAttribute:()=>meta,setAttribute:(_,v)=>meta=v,removeAttribute:()=>{}}],
 addEventListener:(k,v)=>events[k]=v};
const window={Capacitor:{getPlatform:()=>'android',Plugins:{DASystemBarsR25:{setMode:v=>{calls.push(JSON.stringify(v));return Promise.resolve();}}}},addEventListener:(k,v)=>wEvents[k]=v};
const ctx={window,document,navigator:{userAgent:''},MutationObserver:class{constructor(fn){observer=fn}observe(){}},requestAnimationFrame:f=>frames.push(f),setTimeout:()=>0,Promise};
vm.runInNewContext(js,ctx);
assert.equal(root.dataset.daR25Boot,'true');hasSplash=true;events.DOMContentLoaded();
assert.equal(JSON.parse(calls.at(-1)).mode,'launch');frames.shift()();assert.equal(root.dataset.daR25Boot,undefined);
hasSplash=false;classes.add('da-shell-home');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'home');
classes.delete('da-shell-home');classes.add('da-shell-collapsing');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'depart');
classes.delete('da-shell-collapsing');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'inner');assert.equal(meta,'#f5f5f3');
const before=calls.length;observer();assert.equal(calls.length,before);
root.dataset.da77Theme='dark';observer();assert.equal(JSON.parse(calls.at(-1)).dark,true);assert.equal(meta,'#171b23');
events.resume();assert.equal(calls.length,before+2);
const browser={window:{},document:{documentElement:{dataset:{}}},navigator:{userAgent:'Chrome'}};
vm.runInNewContext(js,browser);assert.deepEqual(browser.document.documentElement.dataset,{});
console.log('PASS R25: native-only launch paint, Home/depart/inner route bridge, deduplicated repair, theme contrast, top-edge dissolve, stable lower surface (mock DOM).');

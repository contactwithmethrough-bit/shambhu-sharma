import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const js=read('crm/crm-native-bars-r25.js'),css=read('crm/crm-adaptive-shell.css'),boot=read('crm/crm-native-bars-r25.css'),html=read('crm/index.html');
assert(boot.includes('background:#141b40'));
assert(html.indexOf('crm-native-bars-r25.js')<html.indexOf('crm.css?v='));
assert(!css.includes('daR28HeaderDown')&&!css.includes('calc(100% - var(--da-inner-header-height))'));
assert(css.includes('--da-inner-header-height:calc(64px + env(safe-area-inset-top,0px))'));
assert(!css.includes('@keyframes daRouteTitleInk'));
assert(!/data-da1583-native="true"[^\n]+::(?:before|after)\{/.test(css));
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
classes.delete('da-shell-home');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'inner');assert.equal(meta,'#f0f0f2');
classes.add('da-shell-home');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'home');assert.equal(meta,'#141b40');
classes.delete('da-shell-home');observer();assert.equal(JSON.parse(calls.at(-1)).mode,'inner');
const before=calls.length;observer();assert.equal(calls.length,before);
root.dataset.da77Theme='dark';observer();assert.equal(JSON.parse(calls.at(-1)).dark,true);assert.equal(meta,'#000000');
root.dataset.da77Theme='co';observer();assert.equal(meta,'#171b23');
root.dataset.da77Theme='dark';observer();assert.equal(meta,'#000000');
events.resume();assert.equal(calls.length,before+2);
const browser={window:{},document:{documentElement:{dataset:{}}},navigator:{userAgent:'Chrome'}};
vm.runInNewContext(js,browser);assert.deepEqual(browser.document.documentElement.dataset,{});
console.log('PASS R25/R30: native-only launch paint, static Home/inner direct route bridge, deduplicated repair, theme contrast, stable lower surface (mock DOM).');

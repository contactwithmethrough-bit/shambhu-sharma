import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync('crm/'+n,'utf8');
const launch=read('crm-launch-auth.js'),css=read('crm-adaptive-shell.css'),html=read('index.html');
const transition=Number(launch.match(/const duration=(\d+),easing=/)[1]);
const minimum=Number(launch.match(/splash.id==="daFlightIntro" \? (\d+) : 680/)[1]);
const cleanup=Number(launch.match(/setTimeout\(clear,(\d+)\)/)[1]);
assert.equal(minimum,450);assert.equal(transition,750);assert.equal(minimum+transition,1200);
assert(cleanup>=transition+150&&cleanup<=1000,'Fallback must not interrupt the landing');
assert(css.includes('animation:daSignatureTone .40s')&&css.includes('animation:daSignatureName .32s'));
assert(css.includes('animation:daSignatureName .36s ease-out both'),'Home watermark unchanged');
assert.equal(html.split('r21-timing').length-1,2);
const watch=launch.slice(launch.indexOf('  function watchSplashReady()'),launch.indexOf('  // An app backgrounded'));
for(const mode of ['ready','delayed','timeout']){
 const timers=[],intervals=[];let dismissed=0;
 const ctx={splash:{id:'daFlightIntro'},splashDismissed:false,splashMinElapsed:false,isAppReady:()=>mode==='ready'||ctx.ready,dismissSplash:()=>{dismissed++;ctx.splashDismissed=true;},setTimeout:(fn,ms)=>timers.push({fn,ms}),setInterval:(fn,ms)=>{intervals.push({fn,ms});return 1;},clearInterval:()=>{}};
 vm.runInNewContext(watch+'\nwatchSplashReady()',ctx);
 assert.equal(timers[0].ms,450);assert.equal(timers[1].ms,2400);assert.equal(intervals[0].ms,100);
 intervals[0].fn();assert.equal(dismissed,0,'Do not land before minimum');
 timers[0].fn();
 if(mode==='ready')assert.equal(dismissed,1);
 else if(mode==='delayed'){assert.equal(dismissed,0);ctx.ready=true;intervals[0].fn();assert.equal(dismissed,1);}
 else{assert.equal(dismissed,0);timers[1].fn();assert.equal(dismissed,1);}
}
console.log('PASS R21: 450ms reveal + 750ms landing = 1200ms when ready, 950ms handoff fallback, delayed readiness and hard timeout, unchanged Home watermark.');

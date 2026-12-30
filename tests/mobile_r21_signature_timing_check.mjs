import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync('crm/'+n,'utf8');
const launch=read('crm-launch-auth.js'),css=read('crm-adaptive-shell.css'),html=read('index.html');
const transition=Number(launch.match(/const duration=(\d+),easing=/)[1]);
const minimum=Number(launch.match(/splash.id==="daFlightIntro" \? (\d+) : 680/)[1]);
const cleanup=Number(launch.match(/setTimeout\(clear,(\d+)\)/)[1]);
assert.equal(minimum,750);assert.equal(transition,950);assert.equal(minimum+transition,1700);
assert(cleanup>=transition+150&&cleanup<=1200,'Fallback must not interrupt the landing');
assert(css.includes('animation:daConstructD 660ms')&&css.includes('animation:daConstructA 500ms 220ms'));
assert(css.includes('#daShellGrowth{display:none!important}'),'No watermark');
assert.equal(html.split('r21-timing').length-1,2);
const watch=launch.slice(launch.indexOf('  function watchSplashReady()'),launch.indexOf('  // An app backgrounded'));
for(const mode of ['ready','delayed','timeout']){
 const timers=[],intervals=[];let dismissed=0;
 const ctx={splash:{id:'daFlightIntro'},splashDismissed:false,splashMinElapsed:false,isAppReady:()=>mode==='ready'||ctx.ready,dismissSplash:()=>{dismissed++;ctx.splashDismissed=true;},setTimeout:(fn,ms)=>timers.push({fn,ms}),setInterval:(fn,ms)=>{intervals.push({fn,ms});return 1;},clearInterval:()=>{}};
 vm.runInNewContext(watch+'\nwatchSplashReady()',ctx);
 assert.equal(timers[0].ms,750);assert.equal(timers[1].ms,2400);assert.equal(intervals[0].ms,100);
 intervals[0].fn();assert.equal(dismissed,0,'Do not land before minimum');
 timers[0].fn();
 if(mode==='ready')assert.equal(dismissed,1);
 else if(mode==='delayed'){assert.equal(dismissed,0);ctx.ready=true;intervals[0].fn();assert.equal(dismissed,1);}
 else{assert.equal(dismissed,0);timers[1].fn();assert.equal(dismissed,1);}
}
console.log('PASS R21: 750ms construct + 950ms dissolve = 1700ms when ready, 1100ms fallback, delayed readiness and hard timeout, clean Home.');

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm-launch-auth.js','utf8'),html=fs.readFileSync('crm/index.html','utf8'),css=fs.readFileSync('crm/crm-adaptive-shell.css','utf8');
const section=js.slice(js.indexOf('  let splash = null;'),js.indexOf('  document.addEventListener(\'visibilitychange\', resumeSplash)'));
function make(width,{height=900,header=250,edge=30,ready=true,login=false,hidden=false,reduced=false,memory=8,animate=true}={}){
 const timers=[],polls=[],anims=[],children=[];
 class N{constructor(tag,cls='',text=''){this.tag=tag;this.className=cls;this.text=text;this.children=[];this.attrs={};this.clientHeight=height;this.removed=false;}setAttribute(k,v){this.attrs[k]=v;if(k==='class')this.className=v;}append(...n){this.children.push(...n);}appendChild(n){this.append(n);}remove(){this.removed=true;}querySelector(q){return this.children.find(n=>'.'+n.className===q);}animate(frames,options){const a={target:this,frames,options};anims.push(a);return a;}}
 const doc={hidden,body:{appendChild:n=>children.push(n)},createTextNode:t=>new N('#text','',t),querySelector:q=>q==='.da-shell-home #daShellHeader'?(login?null:{getBoundingClientRect:()=>({bottom:header,height:header})}):q.includes('#login:not')&&login?{}:null,getElementById:id=>id==='login'?{hidden:!login}:id==='workspace'?{hidden:!ready}:null};
 const ctx=vm.createContext({window:{innerWidth:width,matchMedia:()=>({matches:reduced})},navigator:{deviceMemory:memory},document:doc,REDUCED:reduced,Element:animate?N:class {},el:(...args)=>new N(...args),svgEl:(tag,attrs)=>{const n=new N(tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;},getComputedStyle:()=>({getPropertyValue:()=>String(edge)}),setTimeout:(f,ms)=>{timers.push({f,ms});},setInterval:(f,ms)=>{polls.push({f,ms});return 1;},clearInterval(){}});
 vm.runInContext(section,ctx);const call=code=>vm.runInContext(code,ctx);return {call,children,anims,timers,polls,doc};
}
for(const width of [360,768,769,1024,1440,2560]){
 const m=make(width);m.call('createSplash();createSplash();watchSplashReady();');assert.equal(m.children.length,1);const splash=m.children[0];assert.equal(splash.id,'daFlightIntro');assert.deepEqual(splash.children.map(x=>x.className),['flight-sky','flight-mark','flight-name']);assert.equal(splash.attrs['aria-hidden'],'true');assert.equal(m.timers[0].ms,920);assert.equal(m.timers[1].ms,2800);m.timers[0].f();assert.equal(m.anims.length,3);const sky=m.anims[2];assert.equal(sky.target.className,'flight-sky');assert.equal(sky.options.duration,520);assert.equal(sky.frames[3].clipPath,'inset(0px 0px 620px 0px round 0px 0px 25px 25px)');sky.onfinish();assert(splash.removed);m.call('createSplash()');assert.equal(m.children.length,1,'no replay within same document');
}
const phone=make(390,{height:800,header:220,edge:20});phone.call('createSplash();dismissSplash()');assert(phone.anims[2].frames[3].clipPath.includes('560px'));
const desktop=make(1440,{height:1000,header:180,edge:30});desktop.call('createSplash();dismissSplash()');assert(desktop.anims[2].frames[3].clipPath.includes('790px'));
const login=make(1440,{login:true});login.call('createSplash();watchSplashReady()');login.timers[0].f();assert.equal(login.anims.length,1);assert.equal(login.anims[0].options.duration,260);login.anims[0].onfinish();assert(login.children[0].removed);
for(const opts of [{hidden:true},{reduced:true},{memory:2},{animate:false}]){const m=make(1440,opts);m.call('createSplash()');assert.equal(m.children.length,0);}
const slow=make(1440,{ready:false});slow.call('createSplash();watchSplashReady()');slow.timers[0].f();assert.equal(slow.anims.length,0);slow.timers[1].f();assert(slow.anims.length>0);slow.timers.find(t=>t.ms===720).f();assert(slow.children[0].removed);
const resume=make(1440);resume.call('createSplash()');resume.doc.hidden=true;resume.call('resumeSplash()');assert(resume.children[0].removed);resume.doc.hidden=false;resume.call('createSplash()');assert.equal(resume.children.length,1);
assert(!section.includes('daLaunchSplash')&&!section.includes('window.innerWidth'));assert(html.includes('opening=r60'));assert(css.includes('#daFlightIntro .flight-d{animation:daConstructD 560ms'));
console.log('PASS R60: identical phone/tablet/desktop cold opening, same logo/timing, measured header clip, login fade, timeout, reduced-motion, low-memory and resume/no replay (mock DOM).');

/* R34: browser-composited two-view motion. No clone, duplicate ID, read or write replay. */
let daR34Active=null,daR34Pointer=null;
function daR34Rect(node){
 const r=node?.getBoundingClientRect?.(),w=document.documentElement.clientWidth,h=document.documentElement.clientHeight;
 if(!r||!w||!h||r.width<1||r.height<1||r.bottom<=0||r.right<=0||r.top>=h||r.left>=w)return null;
 const pct=(v,n)=>Math.max(0,Math.min(100,v/n*100));
 return [pct(r.top,h),pct(w-r.right,w),pct(h-r.bottom,h),pct(r.left,w)].map(v=>v.toFixed(3)+'%').join(' ');
}
function daR34Interrupt(){
 const t=daR34Active;
 if(!t)return;
 daR34Active=null;t.cancelled=true;clearTimeout(t.timer);t.release();
 try{t.vt?.skipTransition();}catch(_){}
 document.documentElement.removeAttribute('data-da-r34-motion');
 document.documentElement.style.removeProperty('--da-r34-origin');
 document.documentElement.style.removeProperty('--da-r34-bg');
}
function daR34Ready(entry){
 const t=daR34Active;
 if(!t||t.cancelled||t.rendered||t.signal.aborted||t.from!==entry.from||t.actor!==me||t.ctx!==accountView||t.mode!==auditMode||document.hidden)return false;
 const frame=entry.frame,from=entry.from,back=entry.back||frame.key==='dashboard';
 const topLevel=from.key==='dashboard'||from.key==='workspace-home';
 let kind=back?'pop':topLevel&&t.origin?'open':'push',origin=t.origin;
 if(back&&from.daR34Origin&&from.daR34Origin.parent===frame.id){
   kind='close';origin=from.daR34Origin.insets;
 }
 if(!back&&kind==='open')frame.daR34Origin={parent:from.id,insets:origin};
 else if(!back)delete frame.daR34Origin;
 if(reducedRouteMotion.matches)kind='reduce';
 const html=document.documentElement;
 html.dataset.daR34Motion=kind;
 if(origin)html.style.setProperty('--da-r34-origin',origin);
 // The same single semantic title is finalized before capturing the incoming view.
 if(typeof daShellTitle==='function')daShellTitle();
 t.rendered=true;clearTimeout(t.timer);t.release();
 return true;
}
function daR34Execute(execute,source,from,signal){
 if(!from||!me||me.mustChangePassword||!daShellUnified()||document.hidden||signal.aborted||typeof document.startViewTransition!=='function'||document.querySelector('dialog[open],#daFlightIntro,#daLaunchSplash,#daFaceScanBackdrop.open')||document.body.classList.contains('da-bio-unlocking'))return execute();
 if(source?.closest?.('form')||source?.dataset?.refresh==='true')return execute();
 // Actual visible tap wins over a hidden menu proxy. Only retain coordinates, never nodes.
 const click=daR34Pointer;
 daR34Pointer=null;
 const origin=click&&click.route===from&&performance.now()-click.at<700?click.insets:daR34Rect(source);
 let release,resolveResult,rejectResult,started=false;
 const gate=new Promise(r=>{release=r;});
 const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
 const t={from,origin,actor:me,ctx:accountView,mode:auditMode,signal,release,vt:null,timer:0,rendered:false,cancelled:false};
 daR34Active=t;
 function launch(){
   if(started)return;started=true;
   if(signal.aborted){resolveResult();return;}
   // Invoke the original read/navigation exactly once; animation completion never gates data.
   Promise.resolve().then(execute).then(value=>{
     if(!t.rendered&&daR34Active===t)daR34Interrupt();
     resolveResult(value);
   },error=>{
     if(daR34Active===t)daR34Interrupt();
     rejectResult(error);
   });
 }
 try{
   document.documentElement.dataset.daR34Motion='pending';
   if(typeof getComputedStyle==='function'){
     const bg=getComputedStyle(document.body).getPropertyValue('--da-shell-bg').trim();
     if(bg)document.documentElement.style.setProperty('--da-r34-bg',bg);
   }
   t.vt=document.startViewTransition(()=>{
     launch();
     return gate;
   });
   t.vt.ready.catch(()=>{if(daR34Active===t)daR34Interrupt();launch();});
   t.vt.finished.catch(()=>{}).finally(()=>{
     if(daR34Active===t){
       daR34Active=null;clearTimeout(t.timer);
       document.documentElement.removeAttribute('data-da-r34-motion');
       document.documentElement.style.removeProperty('--da-r34-origin');
 document.documentElement.style.removeProperty('--da-r34-bg');
     }
   });
   // Allow normal first paint while reads run; never hold a slow response beyond 350ms.
   t.timer=setTimeout(()=>{if(daR34Active===t&&!t.rendered){daR34Interrupt();launch();}},350);
   signal.addEventListener('abort',()=>{if(daR34Active===t)daR34Interrupt();launch();},{once:true});
 }catch(_){if(daR34Active===t)daR34Interrupt();launch();}
 return result;
}
document.addEventListener('pointerdown',()=>{if(daR34Active)daR34Interrupt();},true);
document.addEventListener('click',e=>{
 const target=e.target.closest?.('button,a,[role="button"]');
 if(!target||!e.isTrusted||target.disabled)return;
 const insets=daR34Rect(target);
 if(insets)daR34Pointer={at:performance.now(),route:navCurrent,insets};
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){daR34Pointer=null;daR34Interrupt();}});
window.addEventListener('pagehide',daR34Interrupt);
window.addEventListener('resize',daR34Interrupt);
reducedRouteMotion.addEventListener('change',daR34Interrupt);

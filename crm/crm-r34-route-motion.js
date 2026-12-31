/* R34: browser-composited two-view motion. No clone, duplicate ID, read or write replay. */
let daR34Active=null,daR34Pointer=null;
const daR35Origins=new WeakMap();
const daShortcutTrigger='.da-ws-row,.da-home-action,.da-home-stat,.da-shell-nav-item';

function daWorkspaceReveal(entry,trigger){
 if(!trigger?.insets||entry.back||reducedRouteMotion.matches)return false;
 const {frame,from}=entry;
 if(frame.key==='workspace-home')return from?.key!=='workspace-home';
 return !!(trigger.shortcut&&from&&frame.key!==from.key&&frame.key!=='dashboard');
}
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
 let origin=t.trigger.insets;
 let kind='push';
 if(back){
   const launch=t.launchOrigins.findLast(record=>record.parent===frame.id);
   kind=launch||frame.key==='dashboard'?'close':'pop';
   origin=launch?.insets;
 }else if(daWorkspaceReveal(entry,t.trigger)){
   kind='open';
   frame.daR34Origin={parent:from.id,insets:origin};
 }
 if(reducedRouteMotion.matches)kind='reduce';
 const html=document.documentElement;
 html.dataset.daR34Motion=kind;
 if(origin)html.style.setProperty('--da-r34-origin',origin);
 // The same single semantic title is finalized before capturing the incoming view.
 if(typeof daShellTitle==='function')daShellTitle();
 t.entry=entry;t.rendered=true;clearTimeout(t.timer);t.release();
 return true;
}
function daR34Execute(execute,source,from,signal){
 if(!from||!me||me.mustChangePassword||!daShellUnified()||document.hidden||signal.aborted||typeof document.startViewTransition!=='function'||document.querySelector('dialog[open],#daFlightIntro,#daLaunchSplash,#daFaceScanBackdrop.open')||document.body.classList.contains('da-bio-unlocking'))return execute();
 if(source?.closest?.('form')||source?.dataset?.refresh==='true')return execute();
 // Actual visible tap wins over a hidden menu proxy. Only retain coordinates, never nodes.
 const click=daR34Pointer;
 daR34Pointer=null;
 const recent=click&&click.route===from&&performance.now()-click.at<700;
 const trigger={insets:recent?click.insets:daR34Rect(source),shortcut:recent?click.shortcut:!!source?.matches?.(daShortcutTrigger)};
 if(trigger.insets)daR35Origins.set(signal,trigger);
 let release,resolveResult,rejectResult,started=false;
 const gate=new Promise(r=>{release=r;});
 const result=new Promise((resolve,reject)=>{resolveResult=resolve;rejectResult=reject;});
 const launchOrigins=[...navStack,from].map(frame=>frame.daR34Origin).filter(Boolean);
 const t={from,trigger,launchOrigins,actor:me,ctx:accountView,mode:auditMode,signal,release,vt:null,timer:0,rendered:false,cancelled:false};
 daR34Active=t;
 function launch(){
   if(started)return;started=true;
   if(signal.aborted||me!==t.actor||accountView!==t.ctx||auditMode!==t.mode){resolveResult();return;}
   // Invoke the original read/navigation exactly once; animation completion never gates data.
   Promise.resolve().then(execute).then(value=>{
     if(!t.rendered&&daR34Active===t){
       if(typeof daR27Pending!=='undefined'&&daR27Pending?.frame===navCurrent&&navCurrent!==from)daR27Play(navCurrent,true);
       if(!t.rendered)daR34Interrupt();
     }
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
   t.vt.ready.catch(()=>{
     if(daR34Active===t){
       daR34Interrupt();
       if(t.rendered&&t.entry?.frame===navCurrent&&!signal.aborted&&!document.hidden&&me===t.actor&&accountView===t.ctx&&auditMode===t.mode)daR35Fallback(t.entry);
     }
     launch();
   });
   t.vt.finished.catch(()=>{}).finally(()=>{
     if(daR34Active===t){
       daR34Active=null;clearTimeout(t.timer);
       document.documentElement.removeAttribute('data-da-r34-motion');
       document.documentElement.style.removeProperty('--da-r34-origin');
 document.documentElement.style.removeProperty('--da-r34-bg');
     }
   });
   // Allow normal first paint while reads run; release the snapshot early if a read is still pending.
   t.timer=setTimeout(()=>{if(daR34Active===t&&!t.rendered){daR34Interrupt();launch();}},200);
   signal.addEventListener('abort',()=>{if(daR34Active===t)daR34Interrupt();launch();},{once:true});
 }catch(_){if(daR34Active===t)daR34Interrupt();launch();}
 return result;
}

document.addEventListener('click',e=>{
 const target=e.target.closest?.('button,a,[role="button"]');
 if(!target||!e.isTrusted||target.disabled)return;
 const insets=daR34Rect(target);
 if(insets)daR34Pointer={at:performance.now(),route:navCurrent,insets,shortcut:target.matches(daShortcutTrigger)};
},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){daR34Pointer=null;daR34Interrupt();}});
window.addEventListener('pagehide',daR34Interrupt);
window.addEventListener('orientationchange',daR34Interrupt);
reducedRouteMotion.addEventListener('change',daR34Interrupt);

// Animate the bounded viewport, independent of the number of rows on the destination.
function daR35Fallback(entry){
 const view=$('workspaceContent');
 if(!view?.animate||!view.style||document.hidden||readNavigation?.signal.aborted)return false;
 const {frame,from}=entry,back=entry.back||frame.key==='dashboard';
 const trigger=daR35Origins.get(readNavigation?.signal);
 const origin=trigger?.insets;
 const open=!back&&daWorkspaceReveal(entry,trigger);
 const priorOrigin=from?.daR34Origin;
 const returnToOrigin=back&&priorOrigin&&priorOrigin.parent===frame.id;
 if(open)frame.daR34Origin={parent:from.id,insets:origin};
 const reduced=reducedRouteMotion.matches;
 const frames=reduced?[{opacity:.75},{opacity:1}]:open?
   [{clipPath:'inset('+origin+' round 32px)',opacity:.86},{clipPath:'inset(0% 0% 0% 0% round 0px)',opacity:1}]:
   [{translate:back?'-3% 0':'12% 0',opacity:.86},{translate:'0% 0',opacity:1}];
 const duration=reduced?110:open||returnToOrigin?220:260;
 const prior=view.style.willChange;
 try{
   const easing=reduced?'ease':'cubic-bezier(.25,.15,.75,.85)';
   const animation=view.animate(frames,{duration,easing,fill:'none'});
   view.style.willChange=reduced?'opacity':open?'clip-path, opacity':'translate, opacity';
   routeEntry=animation;
   const done=()=>{if(view.daR35Owner!==animation)return;view.style.willChange=view.daR35Prior;delete view.daR35Owner;delete view.daR35Prior;if(routeEntry===animation)routeEntry=null;};
   if(!view.daR35Owner)view.daR35Prior=prior;
   view.daR35Owner=animation;animation.onfinish=done;animation.oncancel=done;
   return true;
 }catch(_){return false;}
}

function daR35Tap(frame){return !!frame&&daR34Pointer?.route===frame&&performance.now()-daR34Pointer.at<700;}

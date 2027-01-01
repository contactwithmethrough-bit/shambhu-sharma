/* R34: browser-composited two-view motion. No clone, duplicate ID, read or write replay. */
let daR34Active=null,daR34Pointer=null;
const daR35Origins=new WeakMap();
const daShortcutTrigger='.da-ws-row,.da-home-action,.da-home-stat,.da-shell-nav-item';

function daWorkspaceReveal(entry,trigger){
 // Use smooth full-screen spatial slide without collapsing into or flashing a card reflection box.
 return false;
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
   kind='pop';
   origin=null;
 }else if(daWorkspaceReveal(entry,t.trigger)){
   kind='push';
 }
 if(reducedRouteMotion.matches)kind='reduce';
 const html=document.documentElement;
 html.dataset.daR34Motion=kind;
 html.style.removeProperty('--da-r34-origin');
 // The same single semantic title is finalized before capturing the incoming view.
 if(typeof daShellTitle==='function')daShellTitle();
 t.entry=entry;t.rendered=true;clearTimeout(t.timer);t.release();
 return true;
}
function daR34Execute(execute,source,from,signal){
 // Non-blocking route execution: never freeze the screen with ViewTransition bitmap snapshots
 // or snap-interrupt after 200ms. Incoming panel glides cleanly via daR27Play/scheduleRouteEntry
 // once the DOM is ready.
 if(from&&!signal.aborted&&!document.hidden){
  const click=daR34Pointer;daR34Pointer=null;
  const recent=click&&click.route===from&&performance.now()-click.at<700;
  const insets=recent?click.insets:daR34Rect(source);
  if(insets)daR35Origins.set(signal,{insets,shortcut:recent?click.shortcut:!!source?.matches?.(daShortcutTrigger)});
 }
 return execute();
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
 const viewport=$('workspaceContent'),panel=viewport?.querySelector?.(':scope > .panel:not([hidden]),:scope > section:not([hidden])');
 const view=panel?.id==='core'?$('coreBody'):panel?.id==='dashboard'?(panel.querySelector?.('.da-home-v1')||panel):panel||$('coreBody');
 if(!view?.animate||!view.style||document.hidden||readNavigation?.signal.aborted)return false;
 const {frame,from}=entry,back=entry.back||frame.key==='dashboard';
 const trigger=daR35Origins.get(readNavigation?.signal);
 const origin=trigger?.insets;
 const open=!back&&daWorkspaceReveal(entry,trigger);
 const priorOrigin=from?.daR34Origin;
 const returnToOrigin=back&&priorOrigin&&priorOrigin.parent===frame.id;
 if(open)frame.daR34Origin={parent:from.id,insets:origin};
 const reduced=reducedRouteMotion.matches;
 const frames=reduced?[{opacity:.88},{opacity:1}]:
   [{transform:frame?.key==='workspace-home'?'translate3d(0,12px,0)':back?'translate3d(-16px,0,0)':'translate3d(18px,0,0)',opacity:.92},{transform:'translate3d(0,0,0)',opacity:1}];
 const duration=reduced?150:frame.key==='workspace-home'?330:back?260:280;
 const prior=view.style.willChange;
 try{
   const easing=reduced?'ease':'cubic-bezier(0.22,1,0.36,1)';
   const animation=view.animate(frames,{duration,easing,fill:'none'});
   view.style.willChange=reduced?'opacity':'transform, opacity';
   routeEntry=animation;
   const done=()=>{if(view.daR35Owner!==animation)return;view.style.willChange=view.daR35Prior;delete view.daR35Owner;delete view.daR35Prior;if(routeEntry===animation)routeEntry=null;};
   if(!view.daR35Owner)view.daR35Prior=prior;
   view.daR35Owner=animation;animation.onfinish=done;animation.oncancel=done;
   return true;
 }catch(_){return false;}
}

function daR35Tap(frame){return !!frame&&daR34Pointer?.route===frame&&performance.now()-daR34Pointer.at<700;}

/* R33: route-local scroll chrome. No new route, data or keyboard owner. */
let daR33Route=null,daR33Key='',daR33Last=0,daR33Travel=0,daR33Frame=0,daR33Touch=null,daR43RevealAnimations=[];
function daR43CancelReveal(){for(const animation of daR43RevealAnimations)animation.cancel();daR43RevealAnimations=[];}
function daR43HeaderScroll(body,scroller,large){const extent=large?.offsetHeight||0;body.classList.toggle('da-r43-header-away',body.classList.contains('da-shell-inner')&&!body.classList.contains('da-shell-search-expanded')&&!document.querySelector('dialog[open]')&&scroller.scrollTop>extent+72);}
function daR33Lower(body,down){body.classList.toggle('da-r33-dock-lowered',down);}
function daR33Sync(){
 const body=document.body,scroller=$('workspaceContent'),title=$('daShellTitle');
 const active=body.classList.contains('da-shell-inner')&&!!me;
 const route=active?navCurrent:null;
 let large=$('daR33LargeTitle');
 if(route!==daR33Route||(route?.key||'')!==daR33Key){
   daR43CancelReveal();body.classList.remove('da-r43-header-away');
   daR33Route=route;daR33Key=route?.key||'';daR33Last=scroller.scrollTop;daR33Travel=0;daR33Touch=null;
   daR33Lower(body,false);body.classList.remove('da-r33-large-visible');
   large?.remove();large=null;
 }
 if(!active)return;
 if(large&&title?.textContent&&large.textContent!==title.textContent)large.textContent=title.textContent;
 if(body.classList.contains('da-shell-search-expanded'))daR33Lower(body,false);
 daR43HeaderScroll(body,scroller,large);
}
function daR33Scroll(){
 const body=document.body,scroller=$('workspaceContent'),top=Math.max(0,scroller.scrollTop);
 const delta=top-daR33Last;daR33Last=top;
 if(!body.classList.contains('da-shell-inner')||body.classList.contains('da-shell-search-expanded')||document.querySelector('dialog[open]')){
   daR33Travel=0;daR33Lower(body,false);body.classList.remove('da-r43-header-away');return;
 }
 if(delta){
   if(Math.sign(delta)!==Math.sign(daR33Travel))daR33Travel=0;
   daR33Travel+=delta;
 }
 if(top<=2||top+scroller.clientHeight>=scroller.scrollHeight-3||daR33Travel< -8)daR33Lower(body,false);
 else if(daR33Travel>12)daR33Lower(body,true);
 const large=$('daR33LargeTitle');
 body.classList.toggle('da-r33-large-visible',!!large&&top<large.offsetHeight-20);
 daR43HeaderScroll(body,scroller,large);
}
function daR33Reveal(){
 const title=$('daShellTitle'),scroller=$('workspaceContent'),body=document.body;
 if(!title?.textContent||$('daR33LargeTitle')||!body.classList.contains('da-shell-inner')||scroller.scrollTop>2)return;
 const large=el('div',title.textContent,'da-r33-large-title');large.id='daR33LargeTitle';large.setAttribute('aria-hidden','true');
 scroller.prepend(large);scroller.scrollTop=0;body.classList.add('da-r33-large-visible');body.classList.remove('da-r43-header-away');
 // One insertion; FLIP the actual visible content once. No animated height/top or duplicated text.
 const panel=scroller.querySelector?.(':scope > .panel:not([hidden])');
 if(!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&panel?.animate){
  daR43CancelReveal();const a=panel.animate([{transform:'translate3d(0,-'+large.offsetHeight+'px,0)'},{transform:'translate3d(0,0,0)'}],{duration:300,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'});daR43RevealAnimations=[a];a.onfinish=()=>{if(daR43RevealAnimations[0]===a)daR43RevealAnimations=[];};
 }
}
function daR33Install(){
 const scroller=$('workspaceContent');
 scroller.addEventListener('scroll',()=>{if(!daR33Frame)daR33Frame=requestAnimationFrame(()=>{daR33Frame=0;daR33Scroll();});},{passive:true});
 const touchStart=e=>{
   daR33Touch=null;
   if(e.touches.length!==1||scroller.scrollTop>2||e.target.closest('input,textarea,select,button,a,[contenteditable],.table-scroll')||document.querySelector('dialog[open]')||document.body.classList.contains('da-shell-search-expanded'))return;
   const p=e.touches[0];daR33Touch={x:p.clientX,y:p.clientY,route:navCurrent};
 };
 const touchEnd=e=>{
   const start=daR33Touch;daR33Touch=null;
   if(!start||start.route!==navCurrent||!e.changedTouches.length)return;
   const p=e.changedTouches[0],dy=p.clientY-start.y;
   if(dy>48&&dy>Math.abs(p.clientX-start.x)*1.5)daR33Reveal();
   else if(dy< -48&&-dy>Math.abs(p.clientX-start.x)*1.5&&scroller.scrollTop<=2&&$('daR33LargeTitle')){
     $('daR33LargeTitle').remove();document.body.classList.remove('da-r33-large-visible');
   }
 };
 for(const surface of [scroller,$('daShellHeader')]){surface.addEventListener('touchstart',touchStart,{passive:true});surface.addEventListener('touchcancel',()=>{daR33Touch=null;},{passive:true});surface.addEventListener('touchend',touchEnd,{passive:true});}
 scroller.addEventListener('wheel',e=>{if(e.deltaY< -30&&scroller.scrollTop<=2&&!e.target.closest('input,textarea,select,[contenteditable],.table-scroll')&&!document.querySelector('dialog[open]')&&!document.body.classList.contains('da-shell-search-expanded'))daR33Reveal();},{passive:true});
 $('daShellHeader').addEventListener('focusin',()=>{daR33Lower(document.body,false);document.body.classList.remove('da-r43-header-away');});
 document.addEventListener('visibilitychange',()=>{daR33Touch=null;daR33Travel=0;daR33Lower(document.body,false);});
 daR33Sync();
}
daR33Install();

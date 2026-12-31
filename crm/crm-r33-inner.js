/* R33: route-local scroll chrome. No new route, data or keyboard owner. */
let daR33Route=null,daR33Key='',daR33Last=0,daR33Travel=0,daR33Frame=0,daR33Touch=null,daR43RevealAnimations=[];
function daR43CancelReveal(){for(const animation of daR43RevealAnimations)animation.cancel();daR43RevealAnimations=[];}
// R44: follow actual scroll position with one compositor progress for the top chrome.
function daR44Progress(top,extent,headerHeight){return Math.max(0,Math.min(1,(top-extent-16)/Math.max(1,headerHeight-16)));}
function daR43HeaderScroll(body,scroller,large){
 const header=$('daShellHeader'),bar=header?.querySelector?.('.r-bar'),extent=large?.offsetHeight||0;
 const active=body.classList.contains('da-shell-inner')&&!body.classList.contains('da-shell-search-expanded')&&!document.querySelector('dialog[open]');
 const progress=active?daR44Progress(Math.max(0,scroller.scrollTop),extent,bar?.offsetHeight||64):0;
 const compact=large&&active?Math.max(0,Math.min(1,(scroller.scrollTop-extent+42)/42)):1;
 header?.style?.setProperty('--da-r44-away',String(progress));
 header?.style?.setProperty('--da-r44-compact',String(compact));
 scroller.style?.setProperty('--da-r44-away',String(progress));
 body.classList.toggle('da-r43-header-away',active&&progress>=1);
 body.classList.toggle('da-r33-large-visible',!!large&&active&&compact<1);
}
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
 if(!active){daR43HeaderScroll(body,scroller,null);return;}
 if(large&&title?.textContent&&large.textContent!==title.textContent)large.textContent=title.textContent;
 if(body.classList.contains('da-shell-search-expanded'))daR33Lower(body,false);
 daR43HeaderScroll(body,scroller,large);
}
function daR33Scroll(){
 const body=document.body,scroller=$('workspaceContent'),top=Math.max(0,scroller.scrollTop);
 const delta=top-daR33Last;daR33Last=top;
 if(!body.classList.contains('da-shell-inner')||body.classList.contains('da-shell-search-expanded')||document.querySelector('dialog[open]')){
   daR33Travel=0;daR33Lower(body,false);daR43HeaderScroll(body,scroller,null);return;
 }
 if(delta){
   if(Math.sign(delta)!==Math.sign(daR33Travel))daR33Travel=0;
   daR33Travel+=delta;
 }
 if(top<=2||top+scroller.clientHeight>=scroller.scrollHeight-3||daR33Travel< -8)daR33Lower(body,false);
 else if(daR33Travel>12)daR33Lower(body,true);
 const large=$('daR33LargeTitle');
 daR43HeaderScroll(body,scroller,large);
}
function daR33Reveal(){
 const title=$('daShellTitle'),scroller=$('workspaceContent'),body=document.body;
 if(!title?.textContent||$('daR33LargeTitle')||!body.classList.contains('da-shell-inner')||scroller.scrollTop>2)return;
 const large=el('div',title.textContent,'da-r33-large-title');large.id='daR33LargeTitle';large.setAttribute('aria-hidden','true');
 scroller.prepend(large);scroller.scrollTop=0;daR43HeaderScroll(body,scroller,large);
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
   const large=$('daR33LargeTitle'),shortEnd=large&&scroller.scrollTop<large.offsetHeight&&scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2;
   if(e.touches.length!==1||(scroller.scrollTop>2&&!shortEnd)||e.target.closest('input,textarea,select,[contenteditable],.table-scroll,#daShellPill,#royalDock')||document.querySelector('dialog[open]')||document.body.classList.contains('da-shell-search-expanded'))return;
   const p=e.touches[0];daR33Touch={x:p.clientX,y:p.clientY,route:navCurrent};
 };
 const touchMove=e=>{
   const start=daR33Touch;if(!start||start.route!==navCurrent||!e.touches.length)return;
   const p=e.touches[0],dy=p.clientY-start.y;
   const pulling=dy>0&&dy>Math.abs(p.clientX-start.x)*1.5&&scroller.scrollTop<=2;
   // Only claim an active downward pull at the top. Upward scrolling and taps remain native.
   if((start.handled||pulling&&!$('daR33LargeTitle'))&&e.cancelable)e.preventDefault();
   if(start.handled)return;
   if(dy>38&&pulling&&!$('daR33LargeTitle')){
     start.handled=true;daR33Reveal();
   }
 };
 const touchEnd=e=>{
   const start=daR33Touch;daR33Touch=null;
   if(!start||start.route!==navCurrent||!e.changedTouches.length)return;
   const p=e.changedTouches[0],dy=p.clientY-start.y;
   if(start.handled){if(e.cancelable)e.preventDefault();return;}
   if(dy>38&&dy>Math.abs(p.clientX-start.x)*1.5&&!$('daR33LargeTitle')){
     daR33Reveal();if(e.cancelable)e.preventDefault();
   }else if(dy< -48&&-dy>Math.abs(p.clientX-start.x)*1.5&&$('daR33LargeTitle')&&(scroller.scrollTop<=2||(scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2&&scroller.scrollTop<$('daR33LargeTitle').offsetHeight))){
     daR43CancelReveal();$('daR33LargeTitle').remove();daR43HeaderScroll(document.body,scroller,null);
     if(e.cancelable)e.preventDefault();
   }
 };
 for(const surface of [scroller,$('daShellHeader')].filter(Boolean)){
   surface.addEventListener('touchstart',touchStart,{passive:true});
   surface.addEventListener('touchmove',touchMove,{passive:false});
   surface.addEventListener('touchcancel',()=>{daR33Touch=null;},{passive:true});
   surface.addEventListener('touchend',touchEnd,{passive:false});
 }
 scroller.addEventListener('wheel',e=>{
   if(e.target.closest('input,textarea,select,[contenteditable],.table-scroll')||document.querySelector('dialog[open]')||document.body.classList.contains('da-shell-search-expanded'))return;
   if(e.deltaY< -30&&scroller.scrollTop<=2)daR33Reveal();
   const large=$('daR33LargeTitle');
   if(e.deltaY>30&&large&&scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2&&scroller.scrollTop<large.offsetHeight){
     daR43CancelReveal();large.remove();daR43HeaderScroll(document.body,scroller,null);
   }
 },{passive:true});
 $('daShellHeader').addEventListener('focusin',e=>{daR33Lower(document.body,false);if(e.target.closest('.r-bar')){const h=$('daShellHeader');h.style.setProperty('--da-r44-away','0');h.style.setProperty('--da-r44-compact','1');document.body.classList.remove('da-r43-header-away');}});
 document.addEventListener('visibilitychange',()=>{daR33Touch=null;daR33Travel=0;daR33Lower(document.body,false);});
 daR33Sync();
}
daR33Install();

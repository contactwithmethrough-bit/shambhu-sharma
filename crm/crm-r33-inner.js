/* R33: route-local scroll chrome. No new route, data or keyboard owner. */
let daR33Route=null,daR33Last=0,daR33Travel=0,daR33Frame=0,daR33Touch=null;
function daR33Lower(body,down){body.classList.toggle('da-r33-dock-lowered',down);}
function daR33Sync(){
 const body=document.body,scroller=$('workspaceContent'),title=$('daShellTitle');
 const active=body.classList.contains('da-shell-inner')&&!!me;
 const route=active?navCurrent:null;
 let large=$('daR33LargeTitle');
 if(route!==daR33Route){
   daR33Route=route;daR33Last=scroller.scrollTop;daR33Travel=0;daR33Touch=null;
   daR33Lower(body,false);body.classList.remove('da-r33-large-visible');
   large?.remove();large=null;
 }
 if(!active)return;
 if(body.classList.contains('da-shell-wide')&&large){large.remove();large=null;body.classList.remove('da-r33-large-visible');}
 if(large&&title?.textContent&&large.textContent!==title.textContent)large.textContent=title.textContent;
 if(body.classList.contains('da-shell-search-expanded'))daR33Lower(body,false);
}
function daR33Scroll(){
 const body=document.body,scroller=$('workspaceContent'),top=Math.max(0,scroller.scrollTop);
 const delta=top-daR33Last;daR33Last=top;
 if(!body.classList.contains('da-shell-inner')||body.classList.contains('da-shell-search-expanded')||document.querySelector('dialog[open]')){
   daR33Travel=0;daR33Lower(body,false);return;
 }
 if(delta){
   if(Math.sign(delta)!==Math.sign(daR33Travel))daR33Travel=0;
   daR33Travel+=delta;
 }
 if(top<=2||top+scroller.clientHeight>=scroller.scrollHeight-3||daR33Travel< -8)daR33Lower(body,false);
 else if(daR33Travel>12)daR33Lower(body,true);
 const large=$('daR33LargeTitle');
 body.classList.toggle('da-r33-large-visible',!!large&&top<large.offsetHeight-20);
}
function daR33Reveal(){
 const title=$('daShellTitle'),scroller=$('workspaceContent'),body=document.body;
 if(!title?.textContent||$('daR33LargeTitle')||!body.classList.contains('da-shell-inner')||body.classList.contains('da-shell-wide')||scroller.scrollTop>2)return;
 const large=el('div',title.textContent,'da-r33-large-title');large.id='daR33LargeTitle';large.setAttribute('aria-hidden','true');
 scroller.prepend(large);scroller.scrollTop=0;body.classList.add('da-r33-large-visible');
}
function daR33Install(){
 const scroller=$('workspaceContent');
 scroller.addEventListener('scroll',()=>{if(!daR33Frame)daR33Frame=requestAnimationFrame(()=>{daR33Frame=0;daR33Scroll();});},{passive:true});
 scroller.addEventListener('touchstart',e=>{
   daR33Touch=null;
   if(e.touches.length!==1||scroller.scrollTop>2||e.target.closest('input,textarea,select,[contenteditable],.table-scroll')||document.querySelector('dialog[open]')||document.body.classList.contains('da-shell-search-expanded'))return;
   const p=e.touches[0];daR33Touch={x:p.clientX,y:p.clientY,route:navCurrent};
 },{passive:true});
 scroller.addEventListener('touchcancel',()=>{daR33Touch=null;},{passive:true});
 scroller.addEventListener('touchend',e=>{
   const start=daR33Touch;daR33Touch=null;
   if(!start||start.route!==navCurrent||!e.changedTouches.length)return;
   const p=e.changedTouches[0],dy=p.clientY-start.y;
   if(dy>48&&dy>Math.abs(p.clientX-start.x)*1.5)daR33Reveal();
   else if(dy< -48&&-dy>Math.abs(p.clientX-start.x)*1.5&&scroller.scrollTop<=2&&$('daR33LargeTitle')){
     $('daR33LargeTitle').remove();document.body.classList.remove('da-r33-large-visible');
   }
 },{passive:true});
 $('daShellHeader').addEventListener('focusin',()=>daR33Lower(document.body,false));
 document.addEventListener('visibilitychange',()=>{daR33Touch=null;daR33Travel=0;daR33Lower(document.body,false);});
 daR33Sync();
}
daR33Install();

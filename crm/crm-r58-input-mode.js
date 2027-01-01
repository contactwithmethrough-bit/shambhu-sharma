/* R58: track real input modality, without changing focus or navigation. */
(() => {
 'use strict';
 const root=document.documentElement;
 const set=value=>{if(root.dataset.r58Input!==value)root.dataset.r58Input=value;};
 set(window.matchMedia('(hover: none), (pointer: coarse)').matches?'pointer':'keyboard');
 const pointer=()=>set('pointer');
 document.addEventListener('pointerdown',pointer,{capture:true,passive:true});
 // Older WebViews without PointerEvent still get touch modality.
 document.addEventListener('touchstart',pointer,{capture:true,passive:true});
 document.addEventListener('mousedown',pointer,{capture:true,passive:true});
 document.addEventListener('keydown',event=>{
  if(event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
  const editing=event.target?.closest?.('input,textarea,select,[contenteditable="true"]');
  if(event.key==='Tab'||(!editing&&['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(event.key)))set('keyboard');
 },true);
})();

/* Native-only boot paint and route system-bar bridge. No session or data calls. */
(() => {
 'use strict';
 const root=document.documentElement,bridge=window.Capacitor;
 let native=false;
 try{native=bridge?.getPlatform?.()==='android';}catch{}
 if(!native&&!(/Android/i.test(navigator.userAgent||'')&&/;\s*wv\b/i.test(navigator.userAgent||'')))return;
 root.dataset.da1583Native='true';
 root.dataset.daR25Boot='true';
 let last='',observer,started=false;
 const surface=()=>['dark','co'].includes(root.dataset.da77Theme)?'dark':'light';
 function sync(force=false){
  const b=document.body;if(!b)return;
  const launch=!!document.getElementById('daFlightIntro')||root.dataset.daR25Boot==='true';
  const mode=launch?'launch':b.classList.contains('da-shell-collapsing')?'depart':b.classList.contains('da-shell-home')?'home':'inner';
  const dark=surface()==='dark',signature=mode+':'+dark;
  const color=mode==='home'||mode==='launch'||mode==='depart'?'#141b40':root.dataset.da77Theme==='dark'?'#030303':dark?'#171b23':'#f5f5f3';
  document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{if(m.getAttribute('content')!==color)m.setAttribute('content',color);m.removeAttribute('media');});
  const plugin=window.Capacitor?.Plugins?.DASystemBarsR25;
  if(!plugin?.setMode||(!force&&last===signature))return;
  last=signature;
  try{Promise.resolve(plugin.setMode({mode,dark})).catch(()=>{if(last===signature)last='';});}catch{last='';}
 }
 function ready(){
  if(started||!document.body)return;started=true;
  observer=new MutationObserver(()=>sync());
  observer.observe(document.body,{attributes:true,attributeFilter:['class'],childList:true});
  observer.observe(root,{attributes:true,attributeFilter:['data-da77-theme','data-da-r25-boot']});
  sync(true);
  // Deferred launch script has created its original animation before this frame.
  requestAnimationFrame(()=>{delete root.dataset.daR25Boot;sync();});
 }
 document.addEventListener('DOMContentLoaded',ready,{once:true});
 if(document.readyState!=='loading')ready();
 const resume=()=>{if(!document.hidden)sync(true);};
 document.addEventListener('visibilitychange',resume);
 document.addEventListener('resume',resume);
 window.addEventListener('pageshow',resume);
 // Failure-safe boot paint: never keep an opaque screen indefinitely.
 setTimeout(()=>{delete root.dataset.daR25Boot;if(document.body)sync();},5000);
})();

/* Presentation only. Original payment action and permissions are preserved. */
(() => {
 'use strict';
 const compact = matchMedia('(max-width: 700px)');
 let cachedHeader=null, cachedWorkspace=null, cachedMain=null;
 const header = () => (cachedHeader&&cachedHeader.isConnected)?cachedHeader:(cachedHeader=document.querySelector('header.da1571-royal'));
 const showDock = () => header()?.classList.remove('da1575-scrolling');
 let idle = 0, scrollRaf = 0, pendingScrollTarget = null, previous = new WeakMap();
 // The existing workspace renderer resets scrollTop on new-page navigation and
 // restores it on Back. Read that real position; never reset the renderer ourselves.
 function syncBrand(){
   const h=header();if(!h)return;
   if(document.body.classList.contains('da-shell-active')){h.classList.remove('da1575-away-top','da1575-scrolling');return;}
   if(!compact.matches){if(h.classList.contains('da1575-away-top'))h.classList.remove('da1575-away-top');return;}
   const workspace=(cachedWorkspace&&cachedWorkspace.isConnected)?cachedWorkspace:(cachedWorkspace=document.getElementById('workspaceContent'));
   const owner=workspace||document.scrollingElement;
   const away=document.body.classList.contains('workspace-active') &&
     !!owner && Number(owner.scrollTop)>0;
   if(h.classList.contains('da1575-away-top')!==away)h.classList.toggle('da1575-away-top',away);
 }

 function keepDock(h) {
   const menu=h.querySelector('.r-menu:not([hidden])');
   return h.dataset.searchOpen === 'true' ||
     (menu && !menu.hidden) || (h.contains(document.activeElement) && document.activeElement.matches(':focus-visible'));
 }
 function applyScroll() {
   scrollRaf = 0;
   const target = pendingScrollTarget;
   if (!target) return;
   const y = target.scrollTop, was = previous.get(target);
   previous.set(target,y);
   syncBrand();
   if (document.body.classList.contains('da-shell-active') || was === y || !compact.matches) return;
   const h = header();
   clearTimeout(idle);
   if (h && !keepDock(h) && !document.getElementById("da1575-phase-dialog")?.open) h.classList.add('da1575-scrolling');
   idle = setTimeout(showDock, 190);
 }
 function scroll(e) {
   const workspace = (cachedWorkspace&&cachedWorkspace.isConnected)?cachedWorkspace:(cachedWorkspace=document.getElementById('workspaceContent'));
   const mainEl = (cachedMain&&cachedMain.isConnected)?cachedMain:(cachedMain=document.querySelector('main'));
   const target = e.target === document ? document.scrollingElement : e.target;
   if (!target || (target !== workspace && target !== document.scrollingElement && target !== mainEl)) return;
   pendingScrollTarget = target;
   if (!scrollRaf) scrollRaf = requestAnimationFrame(applyScroll);
 }
 document.addEventListener('scroll',scroll,{capture:true,passive:true});
 document.addEventListener('focusin',showDock);
 compact.addEventListener('change',()=>{showDock();syncBrand();});
 const norm = text => text.replace(/\s+/g,' ').trim();
 function findPayment(dash) {
   const b = [...dash.querySelectorAll('button,a[role="button"],a[href]')].find(n =>
     /^view payments\s*(?:[→›»]|->)?$/i.test(norm(n.textContent)) &&
     !n.disabled && n.getAttribute('aria-disabled') !== 'true' && !n.closest('[hidden]'));
   if (!b) return;
   let card = b.closest('.da1573-verified,.v2-hero');
   if (!card) {
     for (let p=b.parentElement;p && p!==dash;p=p.parentElement) {
       const t=norm(p.textContent);
       if (!t.includes('Total Verified Payments')) continue;
       if (t.includes('Daily Lead Entry Deadline') || t.includes('Business overview')) break;
       if (p.querySelector('progress,.v2-progress,.d-progress,.da1573-progress') || p.matches('.d-card,.d-panel,.da1573-surface')) {card=p;break;}
     }
   }
   if (!card || !norm(card.textContent).includes('Total Verified Payments')) return;
   card.dataset.da1575PayCard=''; b.dataset.da1575PayAction='';
 }
 function decorate() {
   const dash = document.getElementById('dashboard');
   if (dash) {
     findPayment(dash);
     for(const grid of dash.querySelectorAll('.d-kpis,.da1573-overview-kpis,.ref-kpis')) {
       const labels = [...grid.children].map(n=>norm(n.textContent));
       if (labels.length===4 && ['Customers','Live campaigns','Primary projects','Major projects'].every(label=>labels.some(t=>t.includes(label)))) {
         grid.classList.add('da1575-kpis');
         const tones=[['Customers','gold'],['Live campaigns','sky'],['Primary projects','mint'],['Major projects','rose']];
         for(const child of grid.children){const text=norm(child.textContent);const tone=tones.find(([label])=>text.includes(label));if(tone)child.dataset.da1575Kpi=tone[1];}
       }
     }
   }
   const workspace=document.getElementById('workspaceContent');
   if (workspace) for(const id of workspace.querySelectorAll('.d-id')) {
     if (norm(id.querySelector('.d-label')?.textContent || '') === 'Campaign Name') id.classList.add('da1575-campaign-name');
   }
 }
 document.addEventListener('click',e=>{
   const target=e.target instanceof Element ? e.target : e.target?.parentElement;
   const card=target?.closest('#dashboard [data-da1575-pay-card]');
   const interactive=target?.closest('button,a,input,select,textarea,summary,[role="button"]');
   if (!card || (interactive && interactive!==card && card.contains(interactive))) return;
   const button=card.querySelector('[data-da1575-pay-action]');
   if (button && !button.disabled && button.getAttribute('aria-disabled') !== 'true' && !button.closest('[hidden]')) button.click();
 });
 /* Reuse the existing footer's exact staging/version text. Never invent phase information. */
 let observedHeader=null, resizeHeader=null, lastHeight=0;
 function enhanceChrome(){
   const h=header(), footer=document.querySelector('body > footer');
   if(!h || !footer){if(document.body.classList.contains('da1575-phase-ready'))document.body.classList.remove('da1575-phase-ready','da1575-edge-ready');return;}
   const menu=document.getElementById('dockAccountActions');
   if(!menu){if(document.body.classList.contains('da1575-phase-ready'))document.body.classList.remove('da1575-phase-ready','da1575-edge-ready');return;} // leave original footer visible if real menu not found
   let dialog=document.getElementById('da1575-phase-dialog');
   if(!dialog){
     dialog=document.createElement('dialog');dialog.id='da1575-phase-dialog';
     dialog.setAttribute('aria-labelledby','da1575-phase-title');
     const head=document.createElement('div');head.className='da1575-dialog-head';
     const title=document.createElement('h2');title.id='da1575-phase-title';title.textContent='Phase details';
     const close=document.createElement('button');close.type='button';close.textContent='Close';close.addEventListener('click',()=>dialog.close());
     head.append(title,close);
     const details=document.createElement('p');details.id='da1575-phase-copy';
     dialog.append(head,details);document.body.append(dialog);
   }
   const copy=dialog.querySelector('#da1575-phase-copy');
   const phaseText=norm(footer.textContent);
   if(copy.textContent!==phaseText)copy.textContent=phaseText;
   if(!menu.querySelector('.da1575-phase-button')){
     const btn=document.createElement('button');btn.type='button';btn.className='r-control da1575-phase-button';btn.textContent='Phase details';
     btn.addEventListener('click',()=>{showDock();if(!dialog.open)dialog.showModal();});menu.append(btn);
   }
   if(!document.body.classList.contains('da1575-phase-ready'))document.body.classList.add('da1575-phase-ready');
   // Activate overlay only where established UI1572 workspace containment exists.
   function measure(){
     if(document.body.classList.contains('da-shell-active') || !compact.matches || !document.body.classList.contains('workspace-active') || !document.body.classList.contains('da1572')){
       if(document.body.classList.contains('da1575-edge-ready'))document.body.classList.remove('da1575-edge-ready');lastHeight=0;return;
     }
     const expanded=h.dataset.searchOpen==='true'||menu.getClientRects().length>0;
     if(expanded && lastHeight)return;
     const height=Math.ceil(h.getBoundingClientRect().height);
     if(height<20||height>220)return;
     if(height!==lastHeight){lastHeight=height;document.body.style.setProperty('--da1575-header-space',String(height)+'px');}
     if(!document.body.classList.contains('da1575-edge-ready'))document.body.classList.add('da1575-edge-ready');
   }
   if(observedHeader!==h){resizeHeader?.disconnect();resizeHeader=new ResizeObserver(measure);resizeHeader.observe(h);observedHeader=h;lastHeight=0;}
   measure();syncBrand();
   // Native Back first dismisses only the new informational dialog, then uses original navigation.
   const back=window.daAndroidBack;
   if(typeof back==='function'&&!back.da1575PhaseWrapped){
     const wrapped=function(...args){if(dialog.open){dialog.close();return true;}return back.apply(this,args);};
     wrapped.da1575PhaseWrapped=true;window.daAndroidBack=wrapped;
   }
 }
 function init(){
   decorate();enhanceChrome();
   let chromePending=false;
   const scheduleChrome=()=>{if(chromePending)return;chromePending=true;requestAnimationFrame(()=>{chromePending=false;enhanceChrome();});};
   const chromeObserver=new MutationObserver(scheduleChrome);
   chromeObserver.observe(document.body,{childList:true,attributes:true,attributeFilter:['class']});
   const initialHeader=document.querySelector('header');
   if(initialHeader)chromeObserver.observe(initialHeader,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','class','data-search-open']});
   compact.addEventListener('change',scheduleChrome);

   const root=document.getElementById('workspaceContent');
   if(!root) return;
   let pending=false;
   new MutationObserver(records=>{
     if(pending)return;
     const dash=document.getElementById('dashboard'),core=document.getElementById('core');
     if((!dash||dash.hidden)&&(!core||core.hidden))return;
     if(!records.some(r=>r.addedNodes.length))return;
     pending=true;
     requestAnimationFrame(()=>{pending=false;decorate();syncBrand();});
   }).observe(root,{childList:true,subtree:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

(() => {
 'use strict';
 const root=document.documentElement,key='da-crm-appearance',themes={light:'Light',dark:'Dark',co:'Co Theme'};
 function read(){try{return localStorage.getItem(key)}catch{return null}}
 const valid=theme=>Object.hasOwn(themes,theme);
 const saved=read();if(valid(saved))root.dataset.da77Theme=saved;
 function syncStatusBarMeta(t){
  try{
   const color=document.body?.classList.contains('da-shell-home')?'#141b40':t==='dark'?'#030303':document.body?.classList.contains('da-shell-active')?(t==='co'?'#171b23':'#f5f5f3'):t==='co'?'#0f1d42':'#fafafa';
   document.querySelectorAll('meta[name="theme-color"]').forEach(m=>{m.setAttribute('content',color);m.removeAttribute('media');});
   if(!document.querySelector('meta[name="theme-color"]')){
    const m=document.createElement('meta');m.setAttribute('name','theme-color');m.setAttribute('content',color);document.head?.append(m);
   }
  }catch{}
 }
 if(valid(saved))syncStatusBarMeta(saved);
 // Set the saved appearance before body paint. Initialize existing contrast and
 // menu handlers only when the document is available.
 function init(){
 const body=document.body,header=document.querySelector('header.da1571-royal');
 const dock=document.getElementById('dockAccount'),more=document.getElementById('dockAccountActions'),nav=document.getElementById('menu');
 const system=matchMedia('(prefers-color-scheme: dark)');
 let explicit=valid(saved);
 function current(){return explicit&&valid(root.dataset.da77Theme)?root.dataset.da77Theme:system.matches?'dark':'light'}
 root.dataset.da77Theme=current();
 function dark(){return current()!=='light'}
 function set(theme){if(valid(theme)){explicit=true;root.dataset.da77Theme=theme;syncStatusBarMeta(theme);try{localStorage.setItem(key,theme)}catch{}}updateTheme();schedule(true)}
 syncStatusBarMeta(current());
 let toggle,group;const buttons=[],popupButtons=[];
 function updateTheme(){if(!toggle)return;for(const [theme,b,check] of [...buttons,...popupButtons]){const active=current()===theme;b.setAttribute('aria-pressed',String(active));check.textContent=active?(b.classList.contains('da-r27-theme-choice')?'\u2713':'✓'):''}}
 function collapse(){if(!group)return;group.hidden=true;toggle.setAttribute('aria-expanded','false')}
 if(more){
   toggle=document.createElement('button');toggle.type='button';toggle.className='r-control da77-theme';toggle.setAttribute('aria-label','Choose theme');toggle.setAttribute('aria-controls','da1592-theme-options');toggle.setAttribute('aria-expanded','false');
   const icon=document.createElement('span');icon.className='da1593-theme-icon';icon.textContent='◐';icon.setAttribute('aria-hidden','true');
   const text=document.createElement('span');text.textContent='Theme';
   toggle.append(icon,text);
   group=document.createElement('div');group.id='da1592-theme-options';group.className='da1592-options';group.hidden=true;group.setAttribute('role','group');group.setAttribute('aria-label','Appearance');
   for(const [theme,name] of Object.entries(themes)){
     const b=document.createElement('button');b.type='button';b.setAttribute('aria-pressed','false');
     const swatch=document.createElement('span');swatch.className='da1592-swatch';swatch.dataset.theme=theme;swatch.setAttribute('aria-hidden','true');
     const title=document.createElement('span');title.textContent=name;
     const check=document.createElement('span');check.className='da1592-check';check.setAttribute('aria-hidden','true');
     b.append(swatch,title,check);b.addEventListener('click',()=>{set(theme);collapse();toggle.focus({preventScroll:true})});group.append(b);buttons.push([theme,b,check]);
   }
   toggle.addEventListener('click',()=>{group.hidden=!group.hidden;toggle.setAttribute('aria-expanded',String(!group.hidden))});
   const logout=more.querySelector('#logout');more.insertBefore(toggle,logout);more.insertBefore(group,logout);updateTheme();
   // Keep existing Phase details and Sign out controls, including role/hidden
   // state and listeners. Phase details may be inserted by its existing script.
   function signOutLast(){if(logout&&logout.parentElement===more&&more.lastElementChild!==logout)more.append(logout)}
   signOutLast();
   new MutationObserver(()=>{if(more.hidden)collapse();signOutLast()}).observe(more,{attributes:true,attributeFilter:['hidden'],childList:true});
 }
 // R27: Workspace settings open a real modal, not the hidden legacy More strip.
 if(more){
   let dialog=null,returnFocus=null;
   const svg=(paths)=>{
     const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg');
     icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');
     for(const d of paths){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);icon.append(p);}
     return icon;
   };
   const icons={light:['M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8','M12 2v2m0 16v2M2 12h2m16 0h2M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2'],dark:['M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z'],co:['M12 3a9 9 0 1 0 0 18h2a2 2 0 0 0 1-3.7 1.8 1.8 0 0 1 1-3.3h2a3 3 0 0 0 3-3c0-4.4-4-8-9-8Z','M7 10h.1M11 6.5h.1M16 8h.1']};
   function close(restore=true){
     if(!dialog?.open)return false;
     const focus=returnFocus;returnFocus=null;dialog.close();
     if(restore&&focus?.isConnected)focus.focus({preventScroll:true});
     return true;
   }
   function build(){
     dialog=document.createElement('dialog');dialog.id='daR27ThemeDialog';dialog.setAttribute('aria-labelledby','daR27ThemeTitle');
     const head=document.createElement('div');head.className='da-r27-theme-head';
     const title=document.createElement('h2');title.id='daR27ThemeTitle';title.textContent='Theme';
     const x=document.createElement('button');x.type='button';x.className='da-r27-theme-close';x.setAttribute('aria-label','Close theme window');x.append(svg(['m6 6 12 12M18 6 6 18']));x.addEventListener('click',()=>close());
     head.append(title,x);dialog.append(head);
     const list=document.createElement('div');list.className='da-r27-theme-list';
     for(const [theme,name] of Object.entries(themes)){
       const b=document.createElement('button');b.type='button';b.className='da-r27-theme-choice';
       const badge=document.createElement('span');badge.className='da-r27-theme-icon';badge.append(svg(icons[theme]));
       const label=document.createElement('span');label.textContent=name;
       const check=document.createElement('span');check.className='da-r27-theme-check';check.setAttribute('aria-hidden','true');
       b.append(badge,label,check);b.addEventListener('click',()=>{set(theme);close();});list.append(b);popupButtons.push([theme,b,check]);
     }
     dialog.append(list);
     dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
     dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();});
     body.append(dialog);
   }
   window.da77ThemePopup=Object.freeze({
     open(trigger){if(!dialog)build();if(dialog.open)return;returnFocus=trigger;collapse();updateTheme();dialog.showModal();popupButtons.find(([theme])=>theme===current())?.[1].focus({preventScroll:true});},
     close
   });
 }
 let lastPopupTop='',lastMoreTop='',lastDotWidth='';
 function place(){if(!header||!dock||dock.hidden)return;const r=dock.getBoundingClientRect(),h=header.getBoundingClientRect();if(r.height<1)return;
  const pt=Math.max(8,Math.ceil(r.bottom+10))+'px';
  const mt=Math.max(8,Math.ceil(r.bottom-h.top+10))+'px';
  const dw=Math.ceil(r.width)+'px';
  if(pt!==lastPopupTop){lastPopupTop=pt;body.style.setProperty('--da77-popup-top',pt);}
  if(mt!==lastMoreTop){lastMoreTop=mt;body.style.setProperty('--da77-more-top',mt);}
  if(dw!==lastDotWidth){lastDotWidth=dw;body.style.setProperty('--da77-dot-width',dw);}
 }
 if(header)new ResizeObserver(place).observe(header);
 addEventListener('resize',place,{passive:true});window.visualViewport?.addEventListener('resize',place,{passive:true});
 new MutationObserver(place).observe(body,{attributes:true,attributeFilter:['class']});
 place();
 // Contrast fallback: synchronously check the rendered panel, including off-screen
 // content, before the next paint. Never run a scan on scroll or focus.
 const scopeSelector='#workspaceContent,#menu,#dockAccountActions,#login,#sessionStartup,#accountViewBar,#auditModeBar';
 const candidateSelector='h1,h2,h3,h4,h5,p,span,strong,b,small,label,button,a,td,th,li,div,summary,input,select,textarea';
 const skipped='[hidden],.pf-campaign-row,.d-mint-details,svg,[aria-hidden=true]';
 const rgb=/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)|color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/gi;
 const clamp=(x,max)=>Math.max(0,Math.min(max,x));
 function colors(s){
   return [...String(s||'').matchAll(rgb)].map(m=>m[1]!==undefined
     ?[clamp(+m[1],255),clamp(+m[2],255),clamp(+m[3],255),clamp(m[4]===undefined?1:+m[4],1)]
     :[clamp(+m[5],1)*255,clamp(+m[6],1)*255,clamp(+m[7],1)*255,clamp(m[8]===undefined?1:+m[8],1)]);
 }
 function blend(a,b){return [0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1)}
 function lum(c){return c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)}
 function contrast(a,b){let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 let queued=false,rafId=0,chunkId=0,scanSeq=0,fullDirty=true,suspendDepth=0,deferredTimer=0;const marked=new Map(),dirtyRoots=new Set();
 function runScheduled(){
   queued=false;rafId=0;
   if(window.__daRouteAnimating||document.body?.classList.contains('da-nav-busy')){
     clearTimeout(deferredTimer);
     deferredTimer=setTimeout(()=>schedule(fullDirty),260);
     return;
   }
   scan();
 }
 function schedule(forceFull=false){
   if(forceFull){fullDirty=true;dirtyRoots.clear();}
   if(chunkId){cancelAnimationFrame(chunkId);chunkId=0;}
   scanSeq++;
   if(window.__daRouteAnimating||document.body?.classList.contains('da-nav-busy')){
     clearTimeout(deferredTimer);
     deferredTimer=setTimeout(()=>schedule(forceFull),260);
     return;
   }
   if(forceFull){
     if(rafId){cancelAnimationFrame(rafId);rafId=0;}
     if(!queued){queued=true;rafId=requestAnimationFrame(runScheduled);}
     return;
   }
   if(queued||rafId)return;
   rafId=requestAnimationFrame(runScheduled);
 }
 function parseColorsCached(s,colorCache){
   if(!s)return [];
   if(colorCache.has(s))return colorCache.get(s);
   const parsed=colors(s);colorCache.set(s,parsed);return parsed;
 }
 function scan(){
   // R3E: rAF-batched, subtree-scoped, diffed contrast pass. Protection stays fully active.
   const doFull=fullDirty||!dirtyRoots.size;
   const roots=doFull?[...document.querySelectorAll(scopeSelector)]:[...dirtyRoots].filter(n=>n?.isConnected);
   fullDirty=false;dirtyRoots.clear();
   if(!roots.length)return;
   // Prune disconnected marked nodes.
   for(const n of [...marked.keys()])if(!n.isConnected)marked.delete(n);
   const cache=new WeakMap(),styles=new WeakMap(),colorCache=new Map(),nextFixes=new Map(),seen=new Set();
   const style=n=>{if(!styles.has(n))styles.set(n,getComputedStyle(n));return styles.get(n)};
   function bg(n){
     if(!n||n===root)return [[...(dark()?[0,0,0]:[255,255,255]),1]];
     if(cache.has(n))return cache.get(n);
     const cs=style(n),c=parseColorsCached(cs.backgroundColor,colorCache)[0]||[0,0,0,0];
     const parent=c[3]>=.999?null:bg(n.parentElement);
     let base=c[3]>=.999?[c]:parent?.map(p=>blend(c,p));
     if(cs.backgroundImage!=='none'){
       if(!/gradient\(/i.test(cs.backgroundImage)||/url\(|color\((?!srgb\s)|oklch\(|oklab\(|lab\(|lch\(/i.test(cs.backgroundImage))base=null;
       else {
         const stops=parseColorsCached(cs.backgroundImage,colorCache).slice(0,3);
         if(stops.length&&stops.every(x=>x[3]>=.999))base=stops;
         else if(stops.length&&base)base=stops.flatMap(c=>base.map(p=>blend(c,p))).slice(0,12);
         else base=null;
       }
     }
     cache.set(n,base);return base;
   }
   function checkNode(n){
     // The desktop rail has explicit state-aware foreground tokens. A heuristic
     // override on a nested label can outlive aria-current during cached navigation.
     if(n.closest('body.r539-desktop #r539-sidebar'))return;
     if(seen.has(n)||n.closest(skipped))return;seen.add(n);
     if(!n.matches('input,select,textarea')){let t=false;for(const c of n.childNodes)if(c.nodeType===3&&c.nodeValue.trim()){t=true;break;}if(!t)return;}
     const cs=style(n);
     if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)<.8||n.matches(':disabled'))return;
     const back=bg(n),fg=parseColorsCached(cs.webkitTextFillColor||cs.color,colorCache)[0];
     if(!back?.length||!fg)return;
     const min=c=>Math.min(...back.map(b=>contrast(c,b)));
     if(min(fg)>=4.5)return;
     const black=min([0,0,0]),white=min([255,255,255]);
     if(Math.max(black,white)<4.5)return;
     nextFixes.set(n,black>=white?'black':'white');
   }
   // Deduplicate overlapping dirty roots.
   const uniqueRoots=[];
   for(const r of roots){
     const scope=r.closest(scopeSelector);if(!scope||scope.closest('[hidden]')||style(scope).display==='none')continue;
     if(roots.some(other=>other!==r&&other.contains(r)))continue;
     uniqueRoots.push(r);
   }
   const queue=[];
   for(const targetRoot of uniqueRoots){
     if(targetRoot.matches?.(candidateSelector))queue.push(targetRoot);
     for(const n of targetRoot.querySelectorAll(candidateSelector))queue.push(n);
   }
   let idx=0;
   const mySeq=scanSeq;
   function processNode(n){
     if(marked.has(n)){
       n.removeAttribute('data-da77-contrast');
       styles.delete(n);
       marked.delete(n);
     }
     checkNode(n);
   }
   const syncLimit=0;
   if(idx>=queue.length)return;
   function stepChunk(){
     chunkId=0;
     if(mySeq!==scanSeq||suspendDepth>0)return;
     if(window.__daRouteAnimating||document.body?.classList.contains('da-nav-busy')){
       chunkId=requestAnimationFrame(stepChunk);
       return;
     }
     const t0=performance.now();
     while(idx<queue.length){
       const n=queue[idx++];
       if(n.isConnected)processNode(n);
       if((idx&15)===0&&performance.now()-t0>=4)break;
     }
     for(const [n,ink] of nextFixes){if(n.isConnected){n.dataset.da77Contrast=ink;marked.set(n,ink);}}
     nextFixes.clear();
     if(idx<queue.length)chunkId=requestAnimationFrame(stepChunk);
   }
   chunkId=requestAnimationFrame(stepChunk);
 }
 system.addEventListener('change',()=>{if(!explicit){root.dataset.da77Theme=current();syncStatusBarMeta(current());}updateTheme();schedule(true)});
 // Ignore chrome motion and the magnetic pill's scrolling-only class.
 const keyClasses=s=>String(s||'').split(/\s+/).filter(x=>x&&!/^da1575-(scrolling|away-top)$|^mlg-pill-scroll-lock$/.test(x)).sort().join(' ');
 const bodyObserver=new MutationObserver(records=>{
   if(suspendDepth>0)return;
   let needFull=false,hit=false;
   for(const r of records){
     const target=r.target.nodeType===1?r.target:r.target.parentElement;
     if(!target)continue;
     if(target.closest('.da-fx-clock-wrap,.da-fx-clock-text,#daFxCheckBurst,#daFaceScanBackdrop,.crm-scroll-indicator,.da-pan-controls,#crmLoading')||(r.type==='characterData'&&target.closest('.da1573-deadline')))continue;
     if(target===body){
       if(r.type==='attributes'&&r.attributeName==='class'&&
         ['workspace-active','r539-desktop'].some(k=>String(r.oldValue||'').split(/\s+/).includes(k)!==body.classList.contains(k))){needFull=true;hit=true;break;}
       continue;
     }
     const scope=target.closest(scopeSelector);
     if(!scope)continue;
     if(r.type==='attributes'&&r.attributeName==='class'&&keyClasses(r.oldValue)===keyClasses(target.className))continue;
     hit=true;
     if(!fullDirty){
       if(dirtyRoots.size>=48){needFull=true;break;}
       dirtyRoots.add(r.type==='childList'?target:target.closest(candidateSelector)||scope);
     }
   }
   if(hit)schedule(needFull);
 });
 bodyObserver.observe(body,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','open','aria-current','aria-pressed','aria-expanded','data-ui15-tone','data-status']});
 new MutationObserver(()=>schedule(true)).observe(root,{attributes:true,attributeFilter:['data-da77-theme']});
 window.da77Contrast=Object.freeze({
   withSuspended(fn){suspendDepth++;try{return fn();}finally{bodyObserver.takeRecords();suspendDepth--;}} ,
   scheduleFull(){schedule(true);},
   scheduleDeferred(){clearTimeout(deferredTimer);deferredTimer=setTimeout(()=>{if(!window.__daRouteAnimating)schedule(false);},40);}
 });
 schedule(true);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

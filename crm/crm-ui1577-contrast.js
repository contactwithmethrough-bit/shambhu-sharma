(() => {
 'use strict';
 const root=document.documentElement,key='da-crm-appearance',themes={light:'Light',dark:'Dark',co:'Co Theme'};
 function read(){try{return localStorage.getItem(key)}catch{return null}}
 const valid=theme=>Object.hasOwn(themes,theme);
 const saved=read();if(valid(saved))root.dataset.da77Theme=saved;
 // Set the saved appearance before body paint. Initialize existing contrast and
 // menu handlers only when the document is available.
 function init(){
 const body=document.body,header=document.querySelector('header.da1571-royal');
 const dock=document.getElementById('dockAccount'),more=document.getElementById('dockAccountActions'),nav=document.getElementById('menu');
 const system=matchMedia('(prefers-color-scheme: dark)');
 function current(){return valid(root.dataset.da77Theme)?root.dataset.da77Theme:system.matches?'dark':'light'}
 function dark(){return current()!=='light'}
 function set(theme){if(valid(theme)){root.dataset.da77Theme=theme;try{localStorage.setItem(key,theme)}catch{}}updateTheme();schedule()}
 let toggle,group;const buttons=[];
 function updateTheme(){if(!toggle)return;for(const [theme,b,check] of buttons){const active=current()===theme;b.setAttribute('aria-pressed',String(active));check.textContent=active?'✓':''}}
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
 function place(){if(!header||!dock||dock.hidden)return;const r=dock.getBoundingClientRect(),h=header.getBoundingClientRect();if(r.height<1)return;
  body.style.setProperty('--da77-popup-top',Math.max(8,Math.ceil(r.bottom+10))+'px');
  body.style.setProperty('--da77-more-top',Math.max(8,Math.ceil(r.bottom-h.top+10))+'px');
  body.style.setProperty('--da77-dot-width',Math.ceil(r.width)+'px');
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
 let queued=false,marked=new Set();
 function schedule(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;scan()})}
 function scan(){
   // On a substantive render/theme change only. Measure all original styles
   // in a single read phase, then apply in one write phase, with no timer.
   // Corrections are not cleared while scrolling.
   for(const n of marked)n.removeAttribute('data-da77-contrast');
   marked.clear();
   const cache=new WeakMap(),styles=new WeakMap(),fixes=[];
   const style=n=>{if(!styles.has(n))styles.set(n,getComputedStyle(n));return styles.get(n)};
   function bg(n){
     if(!n||n===root)return [[...(dark()?[0,0,0]:[255,255,255]),1]];
     if(cache.has(n))return cache.get(n);
     const cs=style(n),c=colors(cs.backgroundColor)[0]||[0,0,0,0];
     const parent=c[3]>=.999?null:bg(n.parentElement);
     let base=c[3]>=.999?[c]:parent?.map(p=>blend(c,p));
     if(cs.backgroundImage!=='none'){
       if(!/gradient\(/i.test(cs.backgroundImage)||/url\(|color\((?!srgb\s)|oklch\(|oklab\(|lab\(|lch\(/i.test(cs.backgroundImage))base=null;
       else {
         const stops=colors(cs.backgroundImage);
         if(stops.length&&stops.every(x=>x[3]>=.999))base=stops;
         else if(stops.length&&base)base=stops.flatMap(c=>base.map(p=>blend(c,p))).slice(0,48);
         else base=null;
       }
     }
     cache.set(n,base);return base;
   }
   for(const scope of document.querySelectorAll(scopeSelector)){
     if(scope.closest('[hidden]')||style(scope).display==='none')continue;
     for(const n of scope.querySelectorAll(candidateSelector)){
       if(n.closest(skipped))continue;
       if(!n.matches('input,select,textarea')&&![...n.childNodes].some(x=>x.nodeType===3&&x.nodeValue.trim()))continue;
       const cs=style(n);
       if(cs.display==='none'||cs.visibility==='hidden'||Number(cs.opacity)<.8||n.matches(':disabled'))continue;
       const back=bg(n),fg=colors(cs.webkitTextFillColor||cs.color)[0];
       if(!back?.length||!fg)continue;
       const min=c=>Math.min(...back.map(b=>contrast(c,b)));
       if(min(fg)>=4.5)continue;
       const black=min([0,0,0]),white=min([255,255,255]);
       if(Math.max(black,white)<4.5)continue;
       fixes.push([n,black>=white?'black':'white']);
     }
   }
   for(const [n,ink] of fixes){n.dataset.da77Contrast=ink;marked.add(n)}
 }
 system.addEventListener('change',()=>{updateTheme();schedule()});
 // Ignore chrome motion and the magnetic pill's scrolling-only class.
 // The mutation callback runs before paint and scans only actual content changes.
 const keyClasses=s=>String(s||'').split(/\s+/).filter(x=>x&&!/^da1575-(scrolling|away-top)$|^mlg-pill-scroll-lock$/.test(x)).sort().join(' ');
 new MutationObserver(records=>{
   if(records.some(r=>{
     const target=r.target.nodeType===1?r.target:r.target.parentElement;
     if(!target)return false;
     if(target===body)return r.type==='attributes'&&r.attributeName==='class'&&
       /\bworkspace-active\b/.test(r.oldValue||'')!==body.classList.contains('workspace-active');
     if(!target.closest(scopeSelector))return false;
     if(r.type==='attributes'&&r.attributeName==='class'&&keyClasses(r.oldValue)===keyClasses(target.className))return false;
     return true;
   }))schedule();
 }).observe(body,{subtree:true,childList:true,characterData:true,attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','open','aria-current','aria-pressed','aria-expanded','data-ui15-tone','data-status']});
 new MutationObserver(schedule).observe(root,{attributes:true,attributeFilter:['data-da77-theme']});
 schedule();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

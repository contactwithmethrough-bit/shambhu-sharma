(() => {
 'use strict';
 const root=document.documentElement, body=document.body, header=document.querySelector('header.da1571-royal');
 const dock=document.getElementById('dockAccount'), more=document.getElementById('dockAccountActions'), nav=document.getElementById('menu');
 const system=matchMedia('(prefers-color-scheme: dark)');
 const key='da-crm-appearance';
 function read(){try{return localStorage.getItem(key)}catch{return null}}
 function set(theme){if(theme==='light'||theme==='dark'){root.dataset.da77Theme=theme;try{localStorage.setItem(key,theme)}catch{}}updateTheme();schedule();}
 const initial=read();if(['light','dark'].includes(initial))root.dataset.da77Theme=initial;
 function dark(){return root.dataset.da77Theme==='dark'||(!root.dataset.da77Theme&&system.matches)}
 let toggle;
 function updateTheme(){if(toggle){toggle.textContent=dark()?'Light mode':'Dark mode';toggle.setAttribute('aria-pressed',String(dark()));}}
 if(more){
   toggle=document.createElement('button');toggle.type='button';toggle.className='r-control da77-theme';toggle.setAttribute('aria-label','Switch light or dark mode');toggle.addEventListener('click',()=>{set(dark()?'light':'dark');if(!more.hidden)dock?.click();});
   more.insertBefore(toggle,more.querySelector('#logout'));updateTheme();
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
 // Contrast fallback: resolve real CSS colors, gradients and transparent ancestral fills.
 // Preserve semantic colors wherever readable, skip images/unknown backgrounds rather than guessing.
 const rgb=/rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/gi;
 function colors(s){return [...s.matchAll(rgb)].map(m=>[+m[1],+m[2],+m[3],m[4]===undefined?1:+m[4]])}
 function blend(a,b){return [0,1,2].map(i=>a[i]*a[3]+b[i]*(1-a[3])).concat(1)}
 function lum(c){return c.slice(0,3).map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)}
 function contrast(a,b){let x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
 let timer=0,marked=new Set();
 function schedule(){clearTimeout(timer);timer=setTimeout(scan,80)}
 function scan(){
   // Clear previous result before measuring current theme/source styles. Never overwrite inline source styles.
   for(const n of marked)n.removeAttribute('data-da77-contrast');marked.clear();
   const area=document.getElementById('workspaceContent');const cache=new WeakMap(),styles=new WeakMap();
   const style=n=>{if(!styles.has(n))styles.set(n,getComputedStyle(n));return styles.get(n)};
   function bg(n){
    if(!n||n===root)return [[...(dark()?[0,0,0]:[255,255,255]),1]];
    if(cache.has(n))return cache.get(n);
    const cs=style(n),parent=bg(n.parentElement),c=colors(cs.backgroundColor)[0]||[0,0,0,0];
    let base=c[3]>=.999?[c]:parent?.map(p=>blend(c,p));
    if(cs.backgroundImage!=='none'){
      if(!/gradient\(/i.test(cs.backgroundImage)||/url\(|color\(|oklch\(/i.test(cs.backgroundImage))base=null;
      else {const stops=colors(cs.backgroundImage);if(stops.length&&base)base=stops.flatMap(c=>base.map(p=>blend(c,p))).slice(0,48);else base=null;}
    }
    cache.set(n,base);return base;
   }
   for(const scope of [area,nav,more,document.getElementById('login'),document.getElementById('sessionStartup'),document.getElementById('accountViewBar'),document.getElementById('auditModeBar')]){
    if(!scope||scope.closest('[hidden]')||!scope.getClientRects().length)continue;
    for(const n of scope.querySelectorAll('h1,h2,h3,h4,h5,p,span,strong,b,small,label,button,a,td,th,li,div,summary,input,select,textarea')){
      if(n.closest('[hidden],.pf-campaign-row,.d-mint-details,svg,[aria-hidden=true]')||!n.getClientRects().length)continue;
      if(!n.matches('input,select,textarea')&&![...n.childNodes].some(n=>n.nodeType===3&&n.nodeValue.trim()))continue;
      const cs=style(n);if(cs.visibility==='hidden'||Number(cs.opacity)<.8||n.matches(':disabled'))continue;
      const rect=n.getBoundingClientRect();if(rect.bottom<0||rect.top>innerHeight||rect.right<0||rect.left>innerWidth)continue;
      const back=bg(n),fg=colors(cs.color)[0];if(!back?.length||!fg)continue;
      const min=c=>Math.min(...back.map(b=>contrast(c,b)));
      if(min(fg)>=4.5)continue;
      const black=min([0,0,0]),white=min([255,255,255]);if(Math.max(black,white)<4.5)continue;
      n.dataset.da77Contrast=black>=white?'black':'white';marked.add(n);
    }
   }
 }
 system.addEventListener('change',()=>{updateTheme();schedule()});
 document.addEventListener('scroll',schedule,{capture:true,passive:true});document.addEventListener('focusin',schedule);
 new MutationObserver(schedule).observe(body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','hidden','aria-current','aria-pressed','aria-expanded']});
 schedule();
})();

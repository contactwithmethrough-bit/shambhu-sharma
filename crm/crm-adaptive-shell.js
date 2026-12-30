/* Mobile app shell: existing navigation and authorized APIs remain the authority. */
function daShellMobile(){return !r539DesktopActive&&matchMedia('(max-width:899px), (pointer:coarse)').matches;}
function daShellSync(){
 const active=!!me&&!me.mustChangePassword&&daShellMobile(), home=active&&navCurrent?.key==='dashboard', workspace=active&&navCurrent?.key==='workspace-home';
 const desktopWorkspace=!!me&&!me.mustChangePassword&&r539DesktopActive&&navCurrent?.key!=='dashboard', floating=active||desktopWorkspace;
 const header=dockHeader, body=document.body;
 const searchLabel=dockSearchButton.querySelector('.r-label');
 if(active&&!home&&body.classList.contains('da-shell-home')){daShellDepart();daShellHeaderDepart();}
 if(home||!active)daShellCancelDeparture();
 let pill=$('daShellPill');
 if(floating&&!pill){
   pill=el('div','','da-shell-pill');pill.id='daShellPill';header.append(pill);
   pill.append(dockSearchButton,dockAccount);
   pill.insertBefore($('globalSearch'),dockAccount);
 }
 if(!floating&&pill){
   if(dockHeader.dataset.searchOpen==='true')dockSearch(false);
   body.classList.remove('da-shell-search-expanded');
   header.querySelector('.r-bar').insertBefore($('globalSearch'),$('royalDock'));
   const query=$('globalQuery');if(query)query.placeholder='Search customer, developer, RM.';
   $('royalDock').insertBefore(dockSearchButton,$('dockNotifications'));
   $('royalDock').append(dockAccount);pill.remove();
 }
 body.classList.toggle('da-shell-active',active);
 body.classList.toggle('da-shell-home',home);
 body.classList.toggle('da-shell-workspace',workspace);
 body.classList.toggle('da-shell-inner',active&&!home);
 body.classList.toggle('da-shell-desktop-workspace',desktopWorkspace);
 if(floating){dockAccount.hidden=false;daShellDockMode(pill,home);}
 if(!active){
   daShellGrowth(false);
   if(searchLabel){searchLabel.hidden=true;searchLabel.textContent='Open global search';}
   document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>n.removeAttribute('data-da-shell-title-copy'));
   return;
 }
 // Disable the older absolute/transparent header owner. The legacy enhancer
 // also has a guard so it cannot re-enable the overlay on ResizeObserver.
 body.classList.remove('da1575-edge-ready');
 header.classList.remove('da1575-away-top','da1575-scrolling');
 if(searchLabel){searchLabel.textContent='Search';searchLabel.hidden=false;}
 // The actual search input, results, notifications and Workspace button are retained.
 dockSearchButton.hidden=$('globalSearch').hidden||floating;
 dockAccount.hidden=false;
 let title=$('daShellTitle');
 if(!title){title=el('span','','da-shell-title');title.id='daShellTitle';header.querySelector('.r-bar').append(title);}
 title.hidden=home;
 let intro=$('daShellIntro');
 if(!intro){intro=el('div','','da-shell-intro');intro.id='daShellIntro';header.append(intro);}
 intro.hidden=!home;
 if(home)daShellGreeting();else clearTimeout(daShellGreetingTimer);
 daShellEnsureWordmark();
 daShellGrowth(home);
 daShellTitle();
}
// Rebuild a missing wordmark even if the WebView initially loads an older HTML shell.
function daShellEnsureWordmark(){
 const brand=dockHeader.querySelector('.r-brand');if(!brand)return;
 let word=brand.querySelector('#daShellWordmark')||brand.querySelector('.da-shell-wordmark');
 if(!word){word=el('span','','da-shell-wordmark');word.append(document.createTextNode('Digital'),el('span','Ad'),document.createTextNode('Bird'));brand.append(word);}
 word.id='daShellWordmark';word.setAttribute('aria-hidden','true');
}
// Route changes must never snapshot text or duplicate interactive cards.
let daShellCollapseTimer=0,daShellCollapseEnd=null,daShellCollapseId=0;
function daShellDepart(){
 document.querySelectorAll('.da-home-depart,.da-shell-header-depart').forEach(node=>node.remove());
}
function daShellFinishCollapse(id=daShellCollapseId){
 if(id!==daShellCollapseId)return;
 clearTimeout(daShellCollapseTimer);daShellCollapseTimer=0;
 if(daShellCollapseEnd){
  dockHeader.removeEventListener?.('transitionend',daShellCollapseEnd);
  dockHeader.removeEventListener?.('transitioncancel',daShellCollapseEnd);
  daShellCollapseEnd=null;
 }
 document.body.classList.remove('da-shell-collapsing');
}
function daShellHeaderDepart(){
 daShellFinishCollapse();const id=++daShellCollapseId;
 if(document.hidden||matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 document.body.classList.add('da-shell-collapsing');
 daShellCollapseEnd=e=>{
  if(e.target===dockHeader&&e.propertyName==='height')daShellFinishCollapse(id);
 };
 dockHeader.addEventListener?.('transitionend',daShellCollapseEnd);
 dockHeader.addEventListener?.('transitioncancel',daShellCollapseEnd);
 // Fallback for interrupted transitions and old WebViews, not the primary clock.
 daShellCollapseTimer=setTimeout(()=>daShellFinishCollapse(id),450);
}
function daShellCancelDeparture(){
 daShellFinishCollapse();daShellCollapseId++;
 daShellDepart();
}
let daShellGreetingTimer=0;
function daShellGreetingText(hour){return hour>=5&&hour<12?'Good morning':hour>=12&&hour<17?'Good afternoon':'Good evening';}
function daShellGreeting(){
 clearTimeout(daShellGreetingTimer);
 const intro=$('daShellIntro');
 if(!intro||intro.hidden||!me||document.hidden)return;
 const now=new Date(),welcome='Welcome, '+(me.name||'Digital Adbird'),greeting=daShellGreetingText(now.getHours());
 if(intro.children.length!==2)intro.replaceChildren(el('span',welcome),el('strong',greeting));
 else{
  if(intro.children[0].textContent!==welcome)intro.children[0].textContent=welcome;
  if(intro.children[1].textContent!==greeting)intro.children[1].textContent=greeting;
 }
 // Only one timer, aligned to the minute. Resume sync updates immediately.
 daShellGreetingTimer=setTimeout(daShellGreeting,60000-now.getSeconds()*1000-now.getMilliseconds()+20);
}
// Decorative, intentionally not a live business metric. Play once per document.
function daBuildNetwork(prefix){
 const svg=(tag,attrs)=>{const node=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;};
 const art=svg('svg',{class:'da-network',viewBox:'0 0 600 450','aria-hidden':'true',focusable:'false'});
 const defs=svg('defs',{}), glow=svg('radialGradient',{id:prefix+'Glow'});
 glow.append(svg('stop',{offset:'0%','stop-color':'#60dfff','stop-opacity':'.62'}),svg('stop',{offset:'100%','stop-color':'#3188ff','stop-opacity':'0'}));
 defs.append(glow);art.append(defs);
 const points=[[55,285],[155,115],[274,228],[376,65],[513,150],[452,319],[246,385],[94,370],[561,348],[315,128],[187,279],[394,208]];
 const links=svg('g',{class:'da-net-links'});
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++){
  const [x,y]=points[i],[u,v]=points[j];
  if(Math.hypot(x-u,y-v)>=195)continue;
  const start=x<u?points[i]:points[j],end=x<u?points[j]:points[i];
  links.append(svg('path',{d:'M'+start.join(' ')+' L'+end.join(' '),pathLength:'1',fill:'none',stroke:'#86cdff','stroke-opacity':'.48','stroke-width':'2.8','stroke-linecap':'round'}));
 }
 art.append(links);
 const nodes=svg('g',{class:'da-net-nodes'});
 points.forEach(([x,y],i)=>{
  const group=svg('g',{class:'da-net-node',style:'--node-delay:'+ (i%5)*35 +'ms'});
  if(i===2)for(const r of [34,56,79])group.append(svg('circle',{class:'da-net-ring',cx:x,cy:y,r,fill:'none',stroke:'#88dcff','stroke-opacity':'.42','stroke-width':'2'}));
  group.append(svg('circle',{cx:x,cy:y,r:i===2?46:32,fill:'url(#'+prefix+'Glow)'}),svg('circle',{cx:x,cy:y,r:i===2?15:6,fill:'#b1dfff'}),svg('circle',{cx:x,cy:y,r:i===2?9.3:3.72,fill:'#fff'}));
  nodes.append(group);
 });
 art.append(nodes);
 return art;
}
let daShellGrowthPlayed=false;
function daShellGrowth(home){
 let art=$('daShellGrowth');
 if(!home){if(art){art.hidden=true;art.classList.remove('da-growth-enter');}return;}
 if(!art){
   art=el('div','','da-shell-growth');art.id='daShellGrowth';
   art.setAttribute('aria-hidden','true');art.setAttribute('role','presentation');
   art.append(daBuildNetwork('daHomeNet'));dockHeader.append(art);
 }
 art.hidden=false;
 if(!daShellGrowthPlayed){
   daShellGrowthPlayed=true;
   if(!(window.navigator?.deviceMemory<=2)&&!$('daFlightIntro')&&!document.hidden&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
     art.classList.add('da-growth-enter');
     setTimeout(()=>art.classList.remove('da-growth-enter'),700);
   }
 }
}
// Reuse the original search field, its API, debounce and result event handlers.
function daShellDockMode(pill,home){
 const search=$('globalSearch'),query=$('globalQuery');
 if(!pill||!search||!query)return;
 // Reassert DOM order, only if a legacy layout actually moved the elements.
 if(search.parentElement!==pill||search.nextElementSibling!==dockAccount)pill.insertBefore(search,dockAccount);
 if(pill.dataset.route!==navCurrent?.key){
   if(dockHeader.dataset.searchOpen==='true')dockSearch(false);
   pill.dataset.route=navCurrent?.key||'';
 }
 dockSearchButton.hidden=true;
 const rail=$('daShellNavRail');
 if(home){
   if(dockHeader.dataset.searchOpen==='true')dockSearch(false);
   if(document.activeElement===query)query.blur();
   daShellHomeRail(pill);
 }else if(rail)rail.hidden=true;
 if(!document.body.classList.contains('da-shell-search-expanded'))query.placeholder='Search';
}
function daShellHomeRail(pill){
 let rail=$('daShellNavRail');
 if(!rail){rail=el('div','','da-shell-nav-rail');rail.id='daShellNavRail';pill.insertBefore(rail,dockAccount);}
 rail.hidden=false;
 const scope=v116Scope()?v116Workspace:null;
 const groups=scope?.groups||[], actions=scope?.actions;
 const menuButton=name=>[...$('menu').querySelectorAll('button[data-menu]')].find(b=>b.dataset.menu===name&&!b.disabled);
 const leads=groups.find(g=>['Leads Management','My Leads'].includes(g.name));
 const team=groups.find(g=>g.name==='Team Management');
 const report=actions?.get('Campaign Performance Reports');
 const entries=[['Home','home',null]];
 if(leads&&menuButton(leads.name))entries.push(['Leads','list',menuButton(leads.name)]);
 if(report&&!report.disabled)entries.push(['Reports','chart',report]);
 if(team&&menuButton(team.name))entries.push(['Team','users-round',menuButton(team.name)]);
 const signature=entries.map(x=>x[0]).join('|');
 if(rail.dataset.signature===signature&&rail.daScope===scope){rail.dataset.selected='0';return;}
 rail.dataset.signature=signature;rail.daScope=scope;rail.dataset.selected='0';rail.style.setProperty('--da-nav-count',entries.length);
 rail.replaceChildren();
 for(const [i,[label,icon,source]] of entries.entries()){
   const b=el('button','','da-shell-nav-item');b.type='button';
   b.append(daShellNavBadge(icon),el('span',label));
   b.addEventListener('click',()=>{if(!source)return;void daShellMetricInvoke(rail,i,()=>source.click(),()=>document.body.classList.contains('da-shell-home')&&navCurrent?.key==='dashboard'&&v116Scope()&&v116Workspace===scope&&!source.disabled&&!pending&&!document.querySelector('dialog[open]'));});
   rail.append(b);
 }
}
// One search field; focus expands its pill. Detect both Android resize-content and
// resize-visual keyboard modes, and restore after native keyboard dismissal.
let daShellIdleHeight=0,daShellKeyboardSeen=false;
function daShellViewportHeight(){return window.visualViewport?.height||window.innerHeight;}
function daShellSearchState(open){
 const body=document.body,query=$('globalQuery'),pill=$('daShellPill');
 const floating=!!pill?.contains(query)&&!body.classList.contains('da-shell-home');
 if(open&&floating){
   if(!body.classList.contains('da-shell-search-expanded')){
     daShellIdleHeight=Math.max(daShellIdleHeight,daShellViewportHeight());
     daShellKeyboardSeen=false;
   }
   body.classList.add('da-shell-search-expanded');query.placeholder='Search customer, developer, RM…';
 }else{
   body.classList.remove('da-shell-search-expanded');daShellKeyboardSeen=false;
   if(floating){query.placeholder='Search';if(document.activeElement===query)query.blur();}
 }
}
function daShellKeyboardInset(){
 const vv=window.visualViewport,body=document.body;
 if(document.hidden||(vv&&vv.height<120))return;
 const gap=vv?Math.max(0,document.documentElement.clientHeight-vv.height-vv.offsetTop):0;
 if(body.style.getPropertyValue?.('--da-shell-keyboard')!==gap+'px')body.style.setProperty('--da-shell-keyboard',gap+'px');
 if(vv&&Math.abs(vv.scale-1)>.05)return;
 const height=daShellViewportHeight();
 if(!body.classList.contains('da-shell-search-expanded')){daShellIdleHeight=height;return;}
 const loss=daShellIdleHeight-height;
 if(loss>100||gap>100)daShellKeyboardSeen=true;
 if(daShellKeyboardSeen&&loss<55&&gap<55){
   daShellIdleHeight=height;dockSearch(false);
 }
}

function daShellTitle(){
 if(!document.body.classList.contains('da-shell-active'))return;
 const target=$('daShellTitle');if(!target||target.hidden){
   document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>n.removeAttribute('data-da-shell-title-copy'));return;
 }
 const key=navCurrent?.key||'';
 const page=$('workspaceContent')?.querySelector(':scope > section:not([hidden])');
 const heading=page?.querySelector('h1,h2');
 if(target.daTitleRoute!==key){
   target.daTitleRoute=key;target.daOldHeading=target.daRenderedHeading;target.daOldText=target.daRenderedText;
   target.textContent='';
 }
 const stale=key!=='workspace-home'&&(page?.id==='dashboard'||(pending&&heading&&heading===target.daOldHeading&&heading.textContent.trim()===target.daOldText));
 const label=key==='workspace-home'?'Workspace':stale?'':heading?.textContent?.trim()||'';
 if(target.textContent!==label)target.textContent=label;
 if(!stale&&heading){target.daRenderedHeading=heading;target.daRenderedText=heading.textContent.trim();target.daOldHeading=null;}
 // Keep the semantic page heading accessible; visually suppress only the
 // exact same plain H1 that is already presented in the compact header.
 const mirror=!!label&&!stale&&heading?.tagName==='H1'&&label.length<=48&&heading.textContent.trim()===label&&!heading.querySelector('button,a,input,select')?heading:null;
 document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>{if(n!==mirror)n.removeAttribute('data-da-shell-title-copy');});
 if(mirror&&!mirror.hasAttribute('data-da-shell-title-copy'))mirror.setAttribute('data-da-shell-title-copy','');

}
// Native WebView/app lifecycle: never replay a write, clear login state or reload
// a healthy page. Only remeasure/repaint and recover an objectively empty route.
let daShellWasBackgrounded=false,daShellResumeAt=0,daShellResumeTimer=0,daShellResumePaintTimer=0;
let daWakeId=0,daWakeLate=0,daWakeRestored=false,daResizeFrame=0;
function daShellLiveViewport(){
 const root=document.documentElement,body=document.body;
 if(document.hidden||root.dataset.da1583Native!=='true')return;
 const height=window.innerHeight||root.clientHeight;
 if(Number.isFinite(height)&&height>=120&&body.style.getPropertyValue?.('--da-shell-live-height')!==Math.round(height)+'px')body.style.setProperty('--da-shell-live-height',Math.round(height)+'px');
}
function daShellForegroundRepair(){
 if(document.hidden)return;
 daShellCancelDeparture();
 daShellLiveViewport();
 if(!me||me.mustChangePassword||!daShellMobile())return;
 const body=document.body,workspace=$('workspace');
 // Leave any active login/biometric screen, dialogs and in-flight writes alone.
 if(!workspace||!$('login')?.hidden||document.querySelector('dialog[open]'))return;
 body.classList.add('da-shell-resuming');
 cancelRouteEntry();
 document.querySelectorAll('.da-fx-page-enter').forEach(node=>node.classList.remove('da-fx-page-enter'));
 const art=$('daShellGrowth');art?.classList.remove('da-growth-enter');
 syncDock();
 daShellKeyboardInset();
 if(!pending&&!document.querySelector('dialog[open]')&&workspace.hidden)workspace.hidden=false;
 // The existing read-only route restore is a last resort for an absent panel.
 // It is never used when a visible form/panel or ongoing request exists.
 if(!daWakeRestored&&!pending&&!workspace.hidden&&!document.querySelector('dialog[open]')&&navCurrent&&
    sections.every(id=>$(id)?.hidden===true)&&typeof navCurrent.restore==='function'){
   daWakeRestored=true;
   const frame=navCurrent;
   void runRead(()=>frame===navCurrent?frame.restore():undefined);
 }

 clearTimeout(daShellResumePaintTimer);
 daShellResumePaintTimer=setTimeout(()=>body.classList.remove('da-shell-resuming'),120);
}
function daWakeCheck(id,actor,route,context){
 if(id!==daWakeId||document.hidden||!actor||actor!==me||actor.mustChangePassword||route!==navCurrent||context!==(typeof accountView==='undefined'?null:accountView)||!daShellMobile())return;
 daShellLiveViewport();
 const ws=$('workspace'),panel=$('workspaceContent');
 if(!ws||!$('login')?.hidden||document.querySelector('dialog[open]'))return;
 daShellKeyboardInset();
 if((window.innerHeight||document.documentElement.clientHeight)<120)return;
 if(!pending&&(ws.hidden||sections.every(k=>$(k)?.hidden===true)||panel?.clientHeight===0))daShellForegroundRepair();
 if(!ws.hidden&&panel&&typeof window.requestAnimationFrame==='function'){
  // Repaint the existing surface without replacing forms, focus, scroll or the current route.
  panel.classList.add('da-wake-paint');
  window.requestAnimationFrame(()=>window.requestAnimationFrame(()=>{
   panel.classList.remove('da-wake-paint');
  }));
 }

}
function daQueueViewport(){
 if(document.hidden||daResizeFrame)return;
 daResizeFrame=window.requestAnimationFrame(()=>{daResizeFrame=0;if(!document.hidden){daShellLiveViewport();daShellKeyboardInset();}});
}
function daShellBackground(){
 $('daShellGrowth')?.classList.remove('da-growth-enter');
 daWakeId++;
 clearTimeout(daWakeLate);clearTimeout(daShellResumePaintTimer);
 document.body.classList.remove('da-shell-resuming');
 $('workspaceContent')?.classList.remove('da-wake-paint');
 if(daResizeFrame)window.cancelAnimationFrame(daResizeFrame);
 daResizeFrame=0;
 daShellWasBackgrounded=true;
 clearTimeout(daShellGreetingTimer);
 clearTimeout(daShellResumeTimer);
 daShellCancelDeparture();
}
function daShellForeground(force=false){
 if(document.hidden){daShellWasBackgrounded=true;return;}
 if(!force&&!daShellWasBackgrounded)return;
 const slept=daShellWasBackgrounded;
 daShellWasBackgrounded=false;
 const now=Date.now();
 if(!slept&&now-daShellResumeAt<240)return;
 const id=++daWakeId,actor=me,route=navCurrent,context=typeof accountView==='undefined'?null:accountView;
 daWakeRestored=false;
 clearTimeout(daWakeLate);
 daShellResumeAt=now;
 daShellForegroundRepair();
 clearTimeout(daShellResumeTimer);
 // Some Android devices publish their final viewport only after the first paint.
 daShellResumeTimer=setTimeout(()=>daWakeCheck(id,actor,route,context),350);
 daWakeLate=setTimeout(()=>daWakeCheck(id,actor,route,context),1250);
}
function daShellInstallResume(){
 daShellLiveViewport();
 document.addEventListener('visibilitychange',()=>document.hidden?daShellBackground():daShellForeground(true));
 window.addEventListener('pagehide',daShellBackground);
 window.addEventListener('pageshow',event=>daShellForeground(!!event.persisted));
 window.addEventListener('blur',()=>{if(!document.hidden)daShellWasBackgrounded=true;});
 window.addEventListener('focus',()=>daShellForeground());
 document.addEventListener('freeze',daShellBackground);
 window.addEventListener('resume',()=>daShellForeground(true));
 document.addEventListener('pause',daShellBackground);
 document.addEventListener('resume',()=>daShellForeground(true));
 window.addEventListener('resize',typeof window.requestAnimationFrame==='function'?daQueueViewport:daShellLiveViewport);
 // Capacitor App is optional. If not present, standard browser events still work.
 try{
   const app=window.Capacitor?.Plugins?.App;
   if(app&&typeof app.addListener==='function'){
     const listener=app.addListener('appStateChange',state=>state?.isActive?daShellForeground(true):daShellBackground());
     Promise.resolve(listener).catch(()=>{});
   }
 }catch(_){}
}
function daShellInstall(){
 daShellInstallResume();
 const query=$('globalQuery');
 query.addEventListener('focus',()=>{if($('daShellPill')?.contains(query)&&!document.body.classList.contains('da-shell-home')&&dockHeader.dataset.searchOpen!=='true')dockSearch(true);});
 query.addEventListener('keydown',event=>{if(event.key==='Escape'&&document.body.classList.contains('da-shell-search-expanded'))dockSearch(false);});
 const search=$('globalSearch'),close=el('button','×','da-shell-search-close');
 close.id='daShellSearchClose';close.type='button';close.setAttribute('aria-label','Close search');
 close.addEventListener('click',()=>dockSearch(false));search.append(close);
 // Mobile keyboard dismissal is handled by viewport/native events; avoid clearing
 // a touched result on the blur that can precede its click.
 search.addEventListener('focusout',()=>setTimeout(()=>{
   if(r539DesktopActive&&document.body.classList.contains('da-shell-search-expanded')&&!search.contains(document.activeElement))dockSearch(false);
 },0));
 window.addEventListener('keyboardDidHide',()=>{if(document.body.classList.contains('da-shell-search-expanded'))dockSearch(false);});
 daShellKeyboardInset();
 window.visualViewport?.addEventListener('resize',daQueueViewport);
 window.visualViewport?.addEventListener('scroll',daQueueViewport);

 let titleFrame=0;
 const observer=new MutationObserver(()=>{if(titleFrame)return;titleFrame=requestAnimationFrame(()=>{titleFrame=0;daShellTitle();});});
 for(const id of ['coreBody','users','change','reset']){const node=$(id);if(node)observer.observe(node,{childList:true,subtree:true,characterData:true});}
 for(const id of ['core','dashboard','users','change','reset']){const node=$(id);if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden']});}
 matchMedia('(max-width:899px), (pointer:coarse)').addEventListener('change',()=>syncDock());
}
// Local, explicit icon paths: do not pass Lucide names to the old uiIcon registry.
const daShellIconPaths={
 'home':'M3 10 12 3l9 7v11H3zM9 21v-8h6v8',
 'list':'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18',
 'chart':'M3 3v18h18M8 16v-5m5 5V7m5 9v-8',
 'users-round':'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.2a4 4 0 0 1 0 7.6',
 'user-plus':'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6m-3-3h6',
 'user-check':'M15 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M8.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 11l2 2 4-4',
 'target':'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
 'layers':'M12 2 2 7l10 5 10-5-10-5zM2 12l10 5 10-5M2 17l10 5 10-5',
 'clock':'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 6v6l4 2',
 'activity':'M3 12h4l3-8 4 16 3-8h4',
 'shield-check':'M12 3 4 6v6c0 5 4 8 8 10 4-2 8-5 8-10V6l-8-3zM8 12l3 3 5-6',
 'wallet':'M3 6h16v14H3zM3 6l14-3v3M14 11h7v5h-7z'
};
function daShellIcon(key,cls){
 const box=el('span','',cls);box.setAttribute('aria-hidden','true');
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round'}))svg.setAttribute(k,v);
 path.setAttribute('d',daShellIconPaths[key]||daShellIconPaths.layers);svg.append(path);box.append(svg);return box;
}
// Keep the neutral rail/route behavior; use the same reference icon palette as Workspace.
function daShellNavBadge(icon){
 const key=({home:'house',list:'table-2',chart:'chart-column','users-round':'users-round'})[icon]||icon;
 const glyph=window.daReferenceIcons?.create(key)||daShellIcon(icon,'').firstElementChild;
 const badge=el('span','','da-shell-nav-icon');badge.dataset.navTone=({home:'blue',list:'cyan',chart:'green','users-round':'purple'})[icon]||'blue';
 badge.setAttribute('aria-hidden','true');if(glyph)badge.append(glyph);
 return badge;
}
// Reuse the shared Workspace option badge factory and reference icon library.
function daShellHomeBadge(label,icon,tone){
 const key=({'user-plus':'user-round-plus','user-check':'user-round-check','clock':'clock'})[icon]||icon;
 const glyph=window.daReferenceIcons?.create(key)||daShellIcon(icon,'').firstElementChild;
 const badge=window.daR4Panel?.optionBadge?.(label,key,glyph)||el('span','','crm-option-badge');
 if(!badge.firstElementChild&&glyph)badge.append(glyph);
 badge.classList.add('da-home-icon');
 badge.dataset.homeOption=label==='Assign project'?'purple':label==='Daily lead entry'?'cyan':tone;
 badge.setAttribute('aria-hidden','true');
 return badge;
}
function daShellAction(label,icon,tone,fn,detail='',metric=''){
 const b=readButton('',fn);b.className='da-home-action';b.dataset.tone=tone;
 const copy=el('span','','da-home-copy');copy.append(el('strong',label));if(detail)copy.append(el('small',detail));
 b.append(daShellHomeBadge(label,icon,tone),copy);
 if(metric)b.append(el('span',metric,'da-home-meta'));
 return b;
}
async function daShellAddCustomer(){
 if(!privileged()||!editable()||accountView)throw Error('Customer creation is restricted.');
 viewState={view:'payment',label:'Payment History',kind:null,wallet:true,offset:0,search:''};
 registry=await core('options');show('core');drawIntake();
}
async function daShellAssign(){
 if(!privileged()||!editable()||accountView)throw Error('Project assignment is restricted.');
 const root=r9Page('home-assignment','Assign project',daShellAssign);
 const result=await readProjectPages('payment','',null,readNavigation?.signal);
 if(!root.isConnected)return;
 if(!result.complete)root.append(el('p','Showing first 500 projects. For other projects, open Projects in Workspace.','muted'));
 const rows=result.rows.filter(p=>p.state==='OPERATIONAL');
 const list=el('div','','da-ws-group');
 for(const p of rows)list.append(wsMenuRow(p.customer.display_name,()=>r11ProjectChooser(p,'payment','team'),'users-round',p.customer.business_name||''));
 root.append(rows.length?list:el('p','No operational projects.','muted'));
}
// A short, cancellable selection animation precedes the existing authorized route.
async function daShellMetricInvoke(stats,index,fn,valid){
 if(!valid())return;
 const token=stats.daTap=(stats.daTap||0)+1;
 const changed=stats.dataset.selected!==String(index);
 stats.dataset.selected=String(index);
 if(changed&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  await new Promise(resolve=>setTimeout(resolve,85));
 }
 if(stats.daTap===token&&valid())return fn();
}
async function daShellHomeDashboard(){
 stopDashboardPreview();stopDashboardTabs();
 const preview=new AbortController();dashboardPreview=preview;
 if(renderedDashboardFrame)renderedDashboardFrame.dashboardSnapshot=null;
 const frame=navCurrent,actor=me,ctx=accountView,mode=auditMode;
 renderedDashboardFrame=frame;
 const root=$('dashboardBody'),home=el('div','','da-home-v1');
 replaceTableContent(root,home);
 const overview=el('section','','da-home-overview'), lower=el('div','','da-home-lower');
 home.append(overview,lower);
 const stats=el('div','','da-home-stats');stats.dataset.selected='0';
 stats.setAttribute('role','group');stats.setAttribute('aria-label','Overview shortcuts');
 let statIndex=0;
 function stat(label,fn){
  const index=statIndex++;
  const x=readButton('',()=>daShellMetricInvoke(stats,index,fn,()=>me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame&&home.isConnected&&!readNavigation?.signal.aborted));
  x.className='da-home-stat';
  x.append(el('span',label,'da-home-stat-label'));stats.append(x);
 }
 stat('Customers',()=>!accountView?r9CustomerList(false,'','All Customers'):openCustomerIndex());
 stat('Campaigns',openLiveCampaignOverview);
 stat('Projects',()=>!accountView?r9ProjectsMenu():openProjectSubset('primary'));
 if(privileged()&&!ctx){stat('Approvals',()=>r8List(null,'CUSTOMER_PENDING'));stats.dataset.count='4';}
 overview.append(stats);
 const snapshot={content:home,revision:dashboardRevision,actor,ctx,mode,day:istDate(),summaryReady:false,deadlineReady:!canDailyEntry(),resume:()=>{},_da77Theme:document.documentElement.dataset.da77Theme||''};
 frame.dashboardSnapshot=snapshot;
 const valid=(signal=preview.signal)=>me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame&&home.isConnected&&!signal.aborted;
 const actions=el('div','','da-home-quick');actions.setAttribute('role','group');actions.setAttribute('aria-label','Quick actions');
 const primary=el('div','','da-home-tiles'),secondary=el('div','','da-home-compact-actions');
 if(privileged()&&editable()&&!ctx){
  primary.append(daShellAction('Add customer','user-plus','blue',daShellAddCustomer,'New record'),daShellAction('Assign project','user-check','orange',daShellAssign,'Choose team'));
  secondary.append(daShellAction('Review work','shield-check','purple',r8ReviewMenu),daShellAction('Add payment','wallet','green',()=>openPaymentOverview('record')));
 }else{
  primary.append(daShellAction('Customers','users-round','blue',openCustomerIndex),daShellAction('Projects','layers','purple',()=>!ctx?r9ProjectsMenu():openProjectSubset('primary')));
  secondary.append(daShellAction('Payments','wallet','green',()=>openPaymentOverview()));
 }
 actions.append(primary,secondary);
 overview.append(actions);
 const attention=el('section','','da-home-section'),list=el('div','','da-home-attention');attention.classList.add('da-home-attention-card');
 attention.setAttribute('aria-label','Daily priorities and attention');attention.append(list);lower.append(attention);
 let due=null;
 if(canDailyEntry()){due=daShellAction('Daily lead entry','clock','purple',openDailyEntry,'Deadline today','…');list.append(due);}
 list.append(daShellAction('Project deadlines','activity','orange',()=>r7Monitor(),'Due and delayed work'));
 const overdue=daShellAction('Overdue payments','wallet','red',()=>openPaymentOverview('overdue'),'Review outstanding balances','…');list.append(overdue);
 // Pending approvals now occupy the authorized top magnetic shortcut.
 async function deadline(signal){
  if(!due)return;
  try{
   const {result:d}=await rawApi('daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0},...(ctx?{targetId:ctx.user.id}:{})},signal);
   if(!valid(signal))return;
   const value=d?.today_due_at||(d?.date===d?.today?d?.due_at:null),date=value?new Date(value):null;
   due.querySelector('.da-home-meta').textContent=date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).format(date).toUpperCase():'Not active';
  }catch(_){if(valid(signal))due.querySelector('.da-home-meta').textContent='Unavailable';}
  finally{if(valid(signal))snapshot.deadlineReady=true;}
 }
 snapshot.resumeDeadline=deadline;
 if(due)void deadline(preview.signal);
 let refreshedAt=0;
 async function refreshProjects(signal){try{
  const view=overviewView(),ticket={actor,ctx,mode,epoch:navEpoch,generation:da90Generation,day:istDate(),view};
  const data=await readOverviewProjects(signal);if(!valid(signal))return;
  if(da89Scope(ticket))r3eOverviewRead={...ticket,result:data,expires:Date.now()+45000};
  if(!data.complete){overdue.querySelector('.da-home-meta').textContent='—';return;}
  const t=periodTotals(data.rows);
  const node=overdue.querySelector('.da-home-meta'),value=money(t.overdue/100);if(node.textContent!==value)node.textContent=value;
  refreshedAt=Date.now();
 }catch(_){if(valid(signal)&&!refreshedAt)overdue.querySelector('.da-home-meta').textContent='—';}}
 snapshot.resume=signal=>{if(Date.now()-refreshedAt>=60000){void refreshProjects(signal);if(due)void deadline(signal);}};
 await refreshProjects(preview.signal);if(valid()){snapshot.summaryReady=true;r3fWarmMenuViews(20);}
}
daShellInstall();
if(me)syncDock();

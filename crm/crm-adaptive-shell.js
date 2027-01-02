/* Mobile app shell: existing navigation and authorized APIs remain the authority. */
function daShellMobile(){return !r539DesktopActive&&matchMedia('(max-width:899px), (pointer:coarse)').matches;}
function daShellDesktop(){return typeof r539Eligible==='function'&&r539Eligible();}
function daShellUnified(){return daShellMobile()||daShellDesktop();}
function daShellSync(){
 const desktop=!!me&&!me.mustChangePassword&&daShellDesktop(), active=!!me&&!me.mustChangePassword&&(daShellMobile()||desktop), home=active&&navCurrent?.key==='dashboard', workspace=active&&navCurrent?.key==='workspace-home';
 const desktopWorkspace=!desktop&&!!me&&!me.mustChangePassword&&r539DesktopActive&&navCurrent?.key!=='dashboard', floating=active||desktopWorkspace;
 const header=dockHeader, body=document.body;
 const searchLabel=dockSearchButton.querySelector('.r-label');
 const accountLabel=dockAccount.querySelector?.('.r-label');if(accountLabel)accountLabel.hidden=!home;
 const wasActive=body.classList.contains('da-shell-active'),wasHome=body.classList.contains('da-shell-home');
 // R30: both Home entry and departure swap static chrome. Only startup reveals the header.
 if(!active||wasHome!==home)daShellCancelDeparture();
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
 body.classList.toggle('da-shell-wide',desktop);
 if(wasActive!==active||wasHome!==home){
   const theme=document.documentElement?.dataset?.da77Theme;
   const color=home?'#141b40':theme==='dark'?'#030303':active?(theme==='co'?'#171b23':'#f5f5f3'):theme==='co'?'#0f1d42':'#fafafa';
   document.querySelectorAll?.('meta[name="theme-color"]').forEach(m=>m.setAttribute('content',color));
 }
 body.classList.toggle('da-shell-home',home);
 body.classList.toggle('da-shell-workspace',workspace);
 body.classList.toggle('da-shell-inner',active&&!home);
 body.classList.toggle('da-shell-desktop-workspace',desktopWorkspace);
 if(floating){dockAccount.hidden=false;daShellDockMode(pill,home);}
 if(!active){
   daShellGrowth(false);
   if(searchLabel){searchLabel.hidden=true;searchLabel.textContent='Open global search';}
   document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>n.removeAttribute('data-da-shell-title-copy'));
   if(typeof daR33Sync==='function')daR33Sync();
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
 if(typeof daR33Sync==='function')daR33Sync();
}
// Rebuild a missing wordmark even if the WebView initially loads an older HTML shell.
function daShellEnsureWordmark(){
 const brand=dockHeader.querySelector('.r-brand');if(!brand)return;
 let word=brand.querySelector('#daShellWordmark')||brand.querySelector('.da-shell-wordmark');
 if(!word){word=el('span','','da-shell-wordmark');word.append(document.createTextNode('Digital'),el('span','Ad'),document.createTextNode('Bird'));brand.append(word);}
 word.id='daShellWordmark';word.setAttribute('aria-hidden','true');
}
// Route changes must never snapshot text or duplicate interactive cards.
function daShellDepart(){
 document.querySelectorAll('.da-home-depart,.da-shell-header-depart').forEach(node=>node.remove());
}
function daShellCancelDeparture(){
 // Clear legacy motion state on route changes, resume and reduced-motion events.
 document.body.classList.remove('da-shell-returning');
 document.body.classList.remove('da-shell-collapsing');
 dockHeader.style?.removeProperty?.('--da-route-plane-height');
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
// The approved Home header is clean: remove any legacy decorative watermark.
function daShellGrowth(){ $('daShellGrowth')?.remove(); }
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
 if(rail.hidden)rail.dataset.selected='0';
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
 if(scope&&entries.length<4&&typeof me!=='undefined'&&me&&!(privileged()&&!accountView&&editable())){
  const candidates=daR40RolePlan(me.roles,actions).top;
  for(const item of candidates){if(entries.length>=4)break;const source=actions.get(item.name);if(!source||source.disabled||entries.some(e=>e[2]===source||e[0]===item.label)||(['Customer Leads','My Leads'].includes(item.name)&&leads)||item.name==='Campaign Performance Reports'&&report)continue;entries.push([item.label,item.icon,source]);}
 }

 const signature=entries.map(x=>x[0]).join('|');
 if(rail.dataset.signature===signature&&rail.daScope===scope)return;
 rail.dataset.signature=signature;rail.daScope=scope;rail.dataset.selected='0';rail.style.setProperty('--da-nav-count',entries.length);pill.style.setProperty('--da-nav-count',entries.length);
 rail.replaceChildren();
 for(const [i,[label,icon,source]] of entries.entries()){
   const b=el('button','','da-shell-nav-item');b.type='button';
   b.append(daShellNavBadge(icon),el('span',label));
   b.addEventListener('click',()=>{
     if(!source||source.disabled||pending||document.querySelector('dialog[open]'))return;
     if(!document.body.classList.contains('da-shell-home')||navCurrent?.key!=='dashboard'||!v116Scope()||v116Workspace!==scope)return;
     rail.dataset.selected=String(i);
     source.click();
   });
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
   body.classList.remove('da-r33-dock-lowered');
   body.classList.add('da-shell-search-expanded');query.placeholder=typeof r37ReportListKind==='function'&&r37ReportListKind()?'Search campaign, customer, business…':'Search customer, developer, RM…';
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
   if(target){target.daR35Mirror?.removeAttribute('data-da-shell-title-copy');target.daR35Mirror=null;return;}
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
 // Avoid a full-document scan on each content mutation, including table updates.
 if(target.daR35Mirror!==mirror){
   target.daR35Mirror?.removeAttribute('data-da-shell-title-copy');
   target.daR35Mirror=mirror;
 }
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
   if((r539DesktopActive||daShellDesktop())&&document.body.classList.contains('da-shell-search-expanded')&&!search.contains(document.activeElement))dockSearch(false);
 },0));
 window.addEventListener('keyboardDidHide',()=>{if(document.body.classList.contains('da-shell-search-expanded'))dockSearch(false);});
 daShellKeyboardInset();
 window.visualViewport?.addEventListener('resize',daQueueViewport);
 window.visualViewport?.addEventListener('scroll',daQueueViewport);

 let titleFrame=0;
 const observer=new MutationObserver(()=>{if(titleFrame)return;titleFrame=requestAnimationFrame(()=>{titleFrame=0;daShellTitle();if(typeof daR33Sync==='function')daR33Sync();});});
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
 const badge=el('span','','da-shell-nav-icon');badge.dataset.navTone=({home:'blue',list:'cyan',chart:'green','users-round':'amber'})[icon]||'blue';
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
 badge.dataset.homeOption=label==='Assign project'?'amber':label==='Daily lead entry'?'cyan':tone;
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
async function daShellAssign(state={search:'',offset:0,filter:'All'}){
 if(!privileged()||!editable()||accountView)throw Error('Project assignment is restricted.');
 const snap={...state},root=r9Page('home-assignment','Assign project',()=>daShellAssign(snap));
 const actor=me,frame=navCurrent,signal=readNavigation?.signal,valid=()=>root.isConnected&&actor===me&&frame===navCurrent&&!signal?.aborted&&!accountView&&editable();
 navCurrent.r53Search={query:state.search,apply:q=>daShellAssign({...state,search:q,offset:0,filter:'All'})};
 const result=await readProjectPages('payment',state.search,null,signal);
 if(!valid())return;
 if(!result.complete)root.append(el('p','Showing up to 500 accessible projects. Narrow the search for other projects.','muted'));
 const rows=result.rows.filter(p=>p.state==='OPERATIONAL'),page=rows.slice(state.offset,state.offset+12),data=new Map();
 const loading=el('p','Reading service-wise assignment status…','muted');root.append(loading);
 // Bounded concurrency, no full-dataset service fan-out.
 for(let i=0;i<page.length;i+=3){
  await Promise.all(page.slice(i,i+3).map(async p=>{try{const v=await window.daR4Panel.readAssignmentSummary(p.customer.id,p.id,signal);if(valid())data.set(p.id,v);}catch{if(valid())data.set(p.id,null);}}));
  if(!valid())return;
 }
 loading.remove();
 const statusOf=p=>data.get(p.id)?.status||'Unavailable',controls=el('div','','r65-assign-filter'),list=el('div','','r65-assignment-list');
 const filters=['All','Assigned','Partial','Unassigned','Blocked','Unavailable'];
 let selected=filters.includes(state.filter)?state.filter:'All';
 const select=el('select');select.setAttribute('aria-label','Assignment status (current page)');
 for(const label of filters){const n=label==='All'?page.length:page.filter(p=>statusOf(p)===label).length;const opt=el('option',label+' '+n);opt.value=label;select.append(opt);}
 select.value=selected;controls.append(el('strong','Customers'),select);
 select.addEventListener('change',()=>{if(!valid()||!filters.includes(select.value))return;const label=select.value;selected=label;snap.filter=label;render()});
 const render=()=>{
  list.replaceChildren();
  for(const p of page.filter(p=>selected==='All'||statusOf(p)===selected)){
   const summary=data.get(p.id),b=r9IdentityCustomerRow({customer:p.customer.display_name,business:p.customer.business_name},()=>{if(valid())return r11ProjectChooser(p,'payment','team')});
   b.classList.add('r62-assignment-row','r65-assignment-row');const status=statusOf(p);
   const tag=el('span',status,'r65-assignment-status');tag.dataset.status=status;b.insertBefore(tag,b.lastElementChild);
   const metrics=el('span','','r65-assignment-metrics');
   const metric=(label,value)=>{const m=el('span','','r65-assignment-metric');m.append(el('small',label),el('strong',value));metrics.append(m);};
   metric('RM',summary?.roles?.find(r=>r[0]==='RM')?.[1]?.[0]||'—');
   for(const [key,label] of [['PRIMARY','Primary'],['MAJOR','Major']]){
    const n=summary?.counts?.[key];if(n?.total>0)metric(label,status==='Unavailable'?'—':n.assigned+'/'+n.total+' assigned');
   }
   b.append(metrics);list.append(b);
  }
  if(!list.childElementCount)list.append(el('p','No matching projects on this page.','muted'));
 };
 root.append(controls,el('small',page.length+' customers · Current page','muted'),list);render();
 const pager=el('div','','actions');if(state.offset)pager.append(readButton('Previous',()=>daShellAssign({...state,offset:Math.max(0,state.offset-12),filter:'All'})));if(state.offset+12<rows.length)pager.append(readButton('Next',()=>daShellAssign({...state,offset:state.offset+12,filter:'All'})));if(pager.childElementCount)root.append(pager);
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
 // Keep the original owner/admin dashboard verbatim; other contexts use authorized routes in the same geometry.
 if(typeof v116Scope==='function'&&v116Scope()&&(!privileged()||accountView||!editable()))return daR40RoleHomeDashboard();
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
  secondary.append(daShellAction('Add payment','wallet','green',()=>openPaymentOverview('record')),daShellAction('Review work','shield-check','purple',r8ReviewMenu));
 }else{
  primary.append(daShellAction('Customers','users-round','blue',openCustomerIndex),daShellAction('Projects','layers','purple',()=>!ctx?r9ProjectsMenu():openProjectSubset('primary')));
  secondary.append(daShellAction('Payments','wallet','green',()=>openPaymentOverview()));
 }
 actions.append(primary,secondary);
 overview.append(actions);
 const attention=el('section','','da-home-section'),list=el('div','','da-home-attention');attention.classList.add('da-home-attention-card');
 attention.setAttribute('aria-label','Daily priorities and attention');attention.append(list);lower.append(attention);
 let due=null;
 const homeMetaPeek=k=>(typeof window!=='undefined'&&window.daHomeMetaPeek?.(k))||'';
 const homeMetaSave=(k,v)=>{if(typeof window!=='undefined')window.daHomeMetaSave?.(k,v);};
 if(canDailyEntry()){due=daShellAction('Daily lead entry','clock','purple',openDailyEntry,'Deadline today',homeMetaPeek('due')||'—');list.append(due);}
 list.append(daShellAction('Project deadlines','activity','orange',()=>r7Monitor(),'Due and delayed work'));
 const overdue=daShellAction('Overdue payments','wallet','red',()=>openPaymentOverview('overdue'),'Review outstanding balances',homeMetaPeek('overdue')||'—');list.append(overdue);
 // Pending approvals now occupy the authorized top magnetic shortcut.
 async function deadline(signal){
  if(!due)return;
  try{
   const {result:d}=await rawApi('daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0},...(ctx?{targetId:ctx.user.id}:{})},signal);
   if(!valid(signal))return;
   const value=d?.today_due_at||(d?.date===d?.today?d?.due_at:null),date=value?new Date(value):null;
   const formatted=date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).format(date).toUpperCase():'Not active';
   due.querySelector('.da-home-meta').textContent=formatted;
   homeMetaSave('due',formatted);
  }catch(_){if(valid(signal))due.querySelector('.da-home-meta').textContent='Unavailable';}
  finally{if(valid(signal))snapshot.deadlineReady=true;}
 }
 snapshot.resumeDeadline=deadline;
 if(due)void deadline(preview.signal);
 let refreshedAt=0;
 async function refreshProjects(signal){try{
  const view=overviewView(),ticket={actor,ctx,mode,epoch:navEpoch,generation:da90Generation,day:istDate(),view};
  const data=await readOverviewProjects(signal);if(!valid(signal))return;
  if(da89Scope(ticket))r3eOverviewRead={...ticket,result:data,expires:Date.now()+180000};
  if(!data.complete){overdue.querySelector('.da-home-meta').textContent='—';homeMetaSave('overdue','');return;}
  const t=periodTotals(data.rows);
  const node=overdue.querySelector('.da-home-meta'),value=money(t.overdue/100);if(node.textContent!==value)node.textContent=value;
  homeMetaSave('overdue',value);
  refreshedAt=Date.now();
 }catch(_){if(valid(signal)&&!refreshedAt)overdue.querySelector('.da-home-meta').textContent='—';}}
 snapshot.resume=signal=>{if(Date.now()-refreshedAt>=180000){void refreshProjects(signal);if(due)void deadline(signal);}};
 await refreshProjects(preview.signal);if(valid()){snapshot.summaryReady=true;r3fWarmMenuViews(20);}
}

// R40: only real, enabled Workspace read actions are eligible. No new permissions.
function daR40RolePlan(roles,actions){
 const catalog={
  'Active Customers':['Customers','users-round','blue','View assigned customers'],
  'Customers':['Customers','users-round','blue','View customers'],
  'Campaign Management':['Campaigns','target','blue','Manage campaigns'],
  'Primary projects':['Projects','layers','orange','View assigned projects'],
  'Monthly Primary Projects':['Primary projects','layers','orange','View monthly projects'],
  'Primary Project':['Primary projects','layers','orange','View assigned work'],
  'Major Project':['Major projects','layers','purple','View assigned work'],
  'Major Projects':['Major projects','layers','purple','View major projects'],
  'Campaign Performance Reports':['Reports','chart-column','green','Weekly and monthly'],
  'Metrics Overview':['Metrics','chart-column','green','Campaign performance'],
  'Customer Leads':['Leads','table-2','blue','View customer leads'],
  'My Leads':['My leads','table-2','blue','View your leads'],
  'Customer Scoreboard':['Scoreboard','chart-column','green','Lead performance'],
  'My Performance Scoreboard':['Scoreboard','chart-column','green','Lead performance'],
  'Follow-up Monitoring':['Follow-ups','phone','orange','Review follow-ups'],
  'My Follow-ups':['Follow-ups','phone','orange','Review follow-ups'],
  'Daily Lead Entry':['Daily lead entry','clock','blue','Enter daily leads'],
  'Developer Lead Entry Monitoring':['Daily lead entry','clock','blue','Monitor lead entry'],
  'My Services':['My services','layers','blue','View your services'],
  'Payment History':['Payments','wallet','green','View payment history'],
  'Payment Analytics':['Payment analytics','wallet','green','Review balances'],
  'Upcoming Payments':['Upcoming payments','wallet','red','Review due payments'],
  'Project Monitoring':['Project deadlines','activity','orange','Due and delayed work'],
  'My Performance':['Performance','chart-column','green','View your performance'],
  'RM Performance':['RM performance','chart-column','green','Team performance'],
  'Developer Performance':['Dev performance','chart-column','green','Team performance'],
  'Customer Support':['Support','message-circle','purple','View support tickets'],
  'Notifications':['Notifications','bell','blue','View notifications']
 };
 const role=roles.includes('SUPER_ADMIN')||roles.includes('ADMIN')?'admin':roles.includes('RM')?'rm':roles.includes('PRIMARY_DEV')&&roles.includes('MAJOR_DEV')?'both':roles.includes('PRIMARY_DEV')?'primary':roles.includes('MAJOR_DEV')?'major':'customer';
 const preferences={
  admin:['Active Customers','Campaign Management','Primary projects','Campaign Performance Reports','Payment History','Project Monitoring','Developer Lead Entry Monitoring','Upcoming Payments'],
  rm:['Active Customers','Campaign Management','Monthly Primary Projects','Campaign Performance Reports','Customer Leads','Follow-up Monitoring','Payment History','Project Monitoring','Developer Lead Entry Monitoring','Upcoming Payments'],
  both:['Primary Project','Major Project','Campaign Management','Campaign Performance Reports','Customer Leads','Daily Lead Entry','My Performance','Project Monitoring','Payment History'],
  primary:['Primary Project','Campaign Management','Customer Leads','Campaign Performance Reports','Daily Lead Entry','Metrics Overview','My Performance','Follow-up Monitoring','Project Monitoring','Payment History'],
  major:['Major Project','Project Monitoring','My Performance','Payment History','Customer Support','Notifications'],
  customer:['My Services','My Leads','My Performance Scoreboard','Payment History','My Follow-ups','Customer Support','Project Monitoring','Notifications']
 }[role];
 const allowed=name=>{const a=actions?.get(name);return !!a&&!a.disabled&&typeof a.v117Invoke==='function'&&!!catalog[name];};
 const choose=(names,n)=>[...new Set(names)].filter(allowed).slice(0,n).map(name=>({name,label:catalog[name][0],icon:catalog[name][1],tone:catalog[name][2],detail:catalog[name][3]}));
 const top=choose([...preferences,...Object.keys(catalog)],4);
 const quick=choose([...preferences.slice(4),...preferences,...Object.keys(catalog)],4);
 const attention=choose(['Daily Lead Entry','Developer Lead Entry Monitoring','Project Monitoring','Upcoming Payments','My Follow-ups','Follow-up Monitoring','Customer Support','Notifications'],3);
 return {top,primary:quick.slice(0,2),secondary:quick.slice(2,4),attention};
}
async function daR40RoleHomeDashboard(){
 if(!v116Scope())return;
 stopDashboardPreview();stopDashboardTabs();
 const preview=new AbortController();dashboardPreview=preview;
 if(renderedDashboardFrame)renderedDashboardFrame.dashboardSnapshot=null;
 const frame=navCurrent,actor=me,ctx=accountView,mode=auditMode,scope=v116Workspace;
 renderedDashboardFrame=frame;
 const root=$('dashboardBody'),home=el('div','','da-home-v1');replaceTableContent(root,home);
 const overview=el('section','','da-home-overview'),lower=el('div','','da-home-lower'),stats=el('div','','da-home-stats'),actions=el('div','','da-home-quick');
 const primary=el('div','','da-home-tiles'),secondary=el('div','','da-home-compact-actions'),attention=el('section','','da-home-section da-home-attention-card'),list=el('div','','da-home-attention');
 const plan=daR40RolePlan(actor.roles,scope.actions);
 const valid=(signal=preview.signal)=>!signal.aborted&&me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame&&home.isConnected&&v116Scope()&&v116Workspace===scope;
 const invoke=item=>{if(!valid(dashboardPreview?.signal||preview.signal))return;const a=scope.actions.get(item.name);if(a&&!a.disabled&&typeof a.v117Invoke==='function')return a.v117Invoke();};
 stats.dataset.selected='0';stats.dataset.count=String(plan.top.length);stats.setAttribute('role','group');stats.setAttribute('aria-label','Overview shortcuts');
 for(const [index,item] of plan.top.entries()){
  const b=readButton('',()=>daShellMetricInvoke(stats,index,()=>invoke(item),()=>valid(dashboardPreview?.signal||preview.signal)&&!readNavigation?.signal.aborted));b.className='da-home-stat';b.append(el('span',item.label,'da-home-stat-label'));stats.append(b);
 }
 if(plan.top.length)overview.append(stats);
 actions.setAttribute('role','group');actions.setAttribute('aria-label','Quick actions');
 const tile=(item)=>daShellAction(item.label,item.icon,item.tone,()=>invoke(item),item.detail);
 for(const item of plan.primary)primary.append(tile(item));for(const item of plan.secondary)secondary.append(tile(item));
 if(plan.primary.length)actions.append(primary);if(plan.secondary.length)actions.append(secondary);if(plan.primary.length||plan.secondary.length)overview.append(actions);
 home.append(overview,lower);attention.setAttribute('aria-label','Daily priorities and attention');attention.append(list);
 let due=null,overdue=null;
 const roleHomeMetaPeek=k=>(typeof window!=='undefined'&&window.daHomeMetaPeek?.(k))||'';
 const roleHomeMetaSave=(k,v)=>{if(typeof window!=='undefined')window.daHomeMetaSave?.(k,v);};
 for(const item of plan.attention){
  const daily=['Daily Lead Entry','Developer Lead Entry Monitoring'].includes(item.name);
  const payment=item.name==='Upcoming Payments'&&canOverview()&&scope.actions.has('Payment Analytics')&&!scope.actions.get('Payment Analytics').disabled;
  const b=daShellAction(payment?'Overdue payments':item.label,item.icon,item.tone,payment?()=>{const a=scope.actions.get('Payment Analytics');if(valid(dashboardPreview?.signal||preview.signal)&&a&&!a.disabled&&typeof a.v117Invoke==='function')return openPaymentOverview('overdue');}:()=>invoke(item),daily?'Deadline today':item.detail,daily?(roleHomeMetaPeek('due')||'—'):payment?(roleHomeMetaPeek('overdue')||'—'):'');
  if(daily)due=b;if(payment)overdue=b;list.append(b);
 }
 if(plan.attention.length)lower.append(attention);else lower.hidden=true;
 const snapshot={content:home,revision:dashboardRevision,actor,ctx,mode,day:istDate(),summaryReady:true,deadlineReady:!due,resume:()=>{},_da77Theme:document.documentElement.dataset.da77Theme||''};frame.dashboardSnapshot=snapshot;
 async function deadline(signal){if(!due)return;try{const {result:d}=await rawApi('daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0},...(ctx?{targetId:ctx.user.id}:{})},signal);if(!valid(signal))return;const value=d?.today_due_at||(d?.date===d?.today?d?.due_at:null),date=value?new Date(value):null;const formatted=date&&Number.isFinite(date.getTime())?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).format(date).toUpperCase():'Not active';due.querySelector('.da-home-meta').textContent=formatted;roleHomeMetaSave('due',formatted);}catch(_){if(valid(signal))due.querySelector('.da-home-meta').textContent='Unavailable';}finally{if(valid(signal))snapshot.deadlineReady=true;}}
 let refreshedAt=0;
 async function refresh(signal){if(!overdue)return;try{const view=overviewView(),ticket={actor,ctx,mode,epoch:navEpoch,generation:da90Generation,day:istDate(),view},data=await readOverviewProjects(signal);if(!valid(signal))return;if(da89Scope(ticket))r3eOverviewRead={...ticket,result:data,expires:Date.now()+180000};const formatted=data.complete?money(periodTotals(data.rows).overdue/100):'—';overdue.querySelector('.da-home-meta').textContent=formatted;roleHomeMetaSave('overdue',data.complete?formatted:'');refreshedAt=Date.now();}catch(_){if(valid(signal)&&!refreshedAt)overdue.querySelector('.da-home-meta').textContent='—';}}
 snapshot.resumeDeadline=deadline;snapshot.resume=signal=>{if(Date.now()-refreshedAt>=180000){void refresh(signal);if(due)void deadline(signal);}};
 if(due)void deadline(preview.signal);if(overdue)await refresh(preview.signal);if(valid())r3fWarmMenuViews(20);
}

daShellInstall();
if(me)syncDock();

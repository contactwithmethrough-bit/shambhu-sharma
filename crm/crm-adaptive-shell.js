/* Mobile app shell: existing navigation and authorized APIs remain the authority. */
function daShellMobile(){return !r539DesktopActive&&matchMedia('(max-width:899px), (pointer:coarse)').matches;}
function daShellSync(){
 const active=!!me&&!me.mustChangePassword&&daShellMobile(), home=active&&navCurrent?.key==='dashboard';
 const header=dockHeader, body=document.body;
 const searchLabel=dockSearchButton.querySelector('.r-label');
 if(active&&!home&&body.classList.contains('da-shell-home'))daShellDepart();
 let pill=$('daShellPill');
 if(active&&!pill){
   pill=el('div','','da-shell-pill');pill.id='daShellPill';header.append(pill);
   pill.append(dockSearchButton,dockAccount);
 }
 if(!active&&pill){
   $('royalDock').insertBefore(dockSearchButton,$('dockNotifications'));
   $('royalDock').append(dockAccount);pill.remove();
 }
 body.classList.toggle('da-shell-active',active);
 body.classList.toggle('da-shell-home',home);
 if(!active){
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
 dockSearchButton.hidden=$('globalSearch').hidden;
 dockAccount.hidden=false;
 let title=$('daShellTitle');
 if(!title){title=el('span','','da-shell-title');title.id='daShellTitle';header.querySelector('.r-bar').append(title);}
 title.hidden=home;
 let intro=$('daShellIntro');
 if(!intro){intro=el('div','','da-shell-intro');intro.id='daShellIntro';header.append(intro);}
 intro.hidden=!home;
 if(home){intro.replaceChildren(el('span','Welcome, '+(me.name||'Digital Adbird')),el('strong',canOverview()?(rmOverview()?'Assigned projects overview':'Business overview'):'Your workspace'));}
 daShellEnsureWordmark();
 daShellTitle();
}
// Rebuild a missing wordmark even if the WebView initially loads an older HTML shell.
function daShellEnsureWordmark(){
 const brand=dockHeader.querySelector('.r-brand');if(!brand)return;
 let word=brand.querySelector('#daShellWordmark')||brand.querySelector('.da-shell-wordmark');
 if(!word){word=el('span','','da-shell-wordmark');word.append(document.createTextNode('Digital'),el('span','Ad'),document.createTextNode('Bird'));brand.append(word);}
 word.id='daShellWordmark';word.setAttribute('aria-hidden','true');
}
function daShellDepart(){
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const source=$('dashboardBody')?.querySelector('.da-home-overview');
 if(!source||!source.getClientRects().length)return;
 const rect=source.getBoundingClientRect(),ghost=source.cloneNode(true);
 ghost.inert=true;ghost.setAttribute('aria-hidden','true');ghost.classList.add('da-home-depart');
 Object.assign(ghost.style,{top:rect.top+'px',left:rect.left+'px',width:rect.width+'px'});
 document.body.append(ghost);
 ghost.addEventListener('animationend',()=>ghost.remove(),{once:true});
 setTimeout(()=>ghost.remove(),400);
}
function daShellTitle(){
 if(!document.body.classList.contains('da-shell-active'))return;
 const target=$('daShellTitle');if(!target||target.hidden){
   document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>n.removeAttribute('data-da-shell-title-copy'));return;
 }
 const key=navCurrent?.key||'';
 const page=$('workspaceContent')?.querySelector(':scope > section:not([hidden])');
 const heading=page?.querySelector('h1,h2');
 const label=key==='workspace-home'?'Workspace':heading?.textContent?.trim()||'';
 if(target.textContent!==label)target.textContent=label;
 // Keep the semantic page heading accessible; visually suppress only the
 // exact same plain H1 that is already presented in the compact header.
 const mirror=heading?.tagName==='H1'&&label.length<=24&&heading.textContent.trim()===label&&!heading.querySelector('button,a,input,select')?heading:null;
 document.querySelectorAll('[data-da-shell-title-copy]').forEach(n=>{if(n!==mirror)n.removeAttribute('data-da-shell-title-copy');});
 if(mirror&&!mirror.hasAttribute('data-da-shell-title-copy'))mirror.setAttribute('data-da-shell-title-copy','');

}
function daShellInstall(){
 const observer=new MutationObserver(()=>daShellTitle());
 for(const id of ['coreBody','users','change','reset']){const node=$(id);if(node)observer.observe(node,{childList:true,subtree:true,characterData:true});}
 for(const id of ['core','dashboard','users','change','reset']){const node=$(id);if(node)observer.observe(node,{attributes:true,attributeFilter:['hidden']});}
 matchMedia('(max-width:899px), (pointer:coarse)').addEventListener('change',()=>syncDock());
}
// Local, explicit icon paths: do not pass Lucide names to the old uiIcon registry.
const daShellIconPaths={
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
function daShellAction(label,icon,tone,fn,detail='',metric=''){
 const b=readButton('',fn);b.className='da-home-action';b.dataset.tone=tone;
 const copy=el('span','','da-home-copy');copy.append(el('strong',label));if(detail)copy.append(el('small',detail));
 b.append(daShellIcon(icon,'da-home-icon'),copy);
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
 const changed=stats.dataset.selected!==String(index);
 stats.dataset.selected=String(index);
 if(changed&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  await new Promise(resolve=>setTimeout(resolve,190));
 }
 if(valid())return fn();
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
 attention.append(el('h2','Needs attention'),list);lower.append(attention);
 let due=null;
 if(canDailyEntry()){due=daShellAction('Daily lead entry','clock','purple',openDailyEntry,'Deadline today','…');list.append(due);}
 list.append(daShellAction('Project deadlines','activity','orange',()=>r7Monitor(),'Due and delayed work'));
 const overdue=daShellAction('Overdue payments','wallet','red',()=>openPaymentOverview('overdue'),'Review outstanding balances','…');list.append(overdue);
 if(privileged()&&!ctx)list.append(daShellAction('Pending approvals','shield-check','blue',()=>r8List(null,'CUSTOMER_PENDING'),'Customer approvals'));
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
 const projectsJob=(async()=>{try{
  const view=overviewView(),ticket={actor,ctx,mode,epoch:navEpoch,generation:da90Generation,day:istDate(),view};
  const data=await readOverviewProjects(preview.signal);if(!valid())return;
  if(da89Scope(ticket))r3eOverviewRead={...ticket,result:data};
  if(!data.complete){overdue.querySelector('.da-home-meta').textContent='—';return;}
  const t=periodTotals(data.rows);
  overdue.querySelector('.da-home-meta').textContent=money(t.overdue/100);
 }catch(_){if(valid())overdue.querySelector('.da-home-meta').textContent='—';}})();
 await projectsJob;if(valid()){snapshot.summaryReady=true;r3fWarmMenuViews(20);}
}
daShellInstall();
if(me)syncDock();

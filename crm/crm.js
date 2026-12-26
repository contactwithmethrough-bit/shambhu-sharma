'use strict';
const $=id=>document.getElementById(id);
let me=null, target=null, pending=false, accountView=null, auditMode=false;
let r3dUserTab='customers';
let monthlyListState={month:'',status:'',search:'',offset:0};
const sections=['dashboard','change','users','reset','core'];
const msg=text=>{$('message').textContent=text||''};
// UI.14.9.2 — browser Back/Forward bridge. The history state contains opaque local IDs only.
// Screen restoration uses the existing read-only navigation callbacks, never saved writes.
let navCurrent=null, navStack=[], navRestoring=false, navReturning=false, navRestoreFrame=null;
const navCopy=v=>JSON.parse(JSON.stringify(v));
const navDocument=globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random()}`;
let navEpoch=0,navSequence=0,navView=null,navPushRoot=false,navQueued=null,navExpected=null,navBackTimer=null;
const navFrames=new Map();
let routeVisit=0,routeEntry=null,routeLastFrame=null,swStopPaymentReads=null;
const reducedRouteMotion=matchMedia('(prefers-reduced-motion: reduce)');
function cancelRouteEntry(){
 da1572Layout.cancelReveal();
 routeVisit++;
 routeEntry?.cancel();
 routeEntry=null;
}
reducedRouteMotion.addEventListener('change',event=>{if(event.matches)cancelRouteEntry();});
function scheduleRouteEntry(frame,back=false){
 routeLastFrame=frame;
 const visit=routeVisit;
 queueMicrotask(()=>{
  if(visit!==routeVisit||navCurrent!==frame||!me||readNavigation?.signal.aborted||reducedRouteMotion.matches||(back&&frame.key==='dashboard'))return;
  const panel=$('workspaceContent').querySelector(':scope > .panel:not([hidden])');
  const heading=panel?.querySelector(':scope > div')||panel;
  if(typeof heading?.animate!=='function')return;
  for(const a of heading.getAnimations?.()||[])a.cancel();
  // R536: use compositor translation only; no card or dashboard scaling on navigation.
  const start=back?'translate3d(0,-6px,0)':'translate3d(0,8px,0)';
  heading.style.willChange='transform';
  const animation=heading.animate([{transform:start},{transform:'translate3d(0,0,0)'}],{duration:210,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'});
  routeEntry=animation;
  const done=()=>{heading.style.willChange='';if(routeEntry===animation)routeEntry=null;};
  animation.onfinish=done;
  animation.oncancel=done;
 });
}

// Table controls belong to the rendered wrapper, including cached dashboards.
const mountedTablePans=new Map(),pendingTablePans=new Set();
let tablePanFrame=0;
function queueTablePan(wrap){
 pendingTablePans.add(wrap);
 if(tablePanFrame)return;
 tablePanFrame=requestAnimationFrame(()=>{
  tablePanFrame=0;
  for(const wrapper of pendingTablePans){
   if(!wrapper.isConnected||wrapper.closest('[hidden],details:not([open])')||mountedTablePans.has(wrapper))continue;
   const editableGrid=wrapper.closest('.lead-grid,.followup-lead-grid')||wrapper.querySelector('input,select,textarea,[contenteditable]');
   const label=wrapper.closest('.hv-campaign-table')?'Scroll campaign preview horizontally':'Scroll table horizontally';
   const pan=window.daTablePan?.mount(wrapper,{label,drag:!editableGrid});
   if(pan)mountedTablePans.set(wrapper,pan);
  }
  pendingTablePans.clear();
 });
}
function destroyTablePans(root){
 for(const wrapper of pendingTablePans)if(!root||root.contains(wrapper))pendingTablePans.delete(wrapper);
 for(const [wrapper,pan] of mountedTablePans){
  if(root&&!root.contains(wrapper)&&wrapper.isConnected)continue;
  pan.destroy();mountedTablePans.delete(wrapper);
 }
 if(!pendingTablePans.size){cancelAnimationFrame(tablePanFrame);tablePanFrame=0;}
}
function replaceTableContent(root,...nodes){
 if(root.id==='coreBody'){swStopPaymentReads?.();root.cpSelectTab=null;delete root.dataset.ap2;}
 destroyTablePans(root);
 root.replaceChildren(...nodes);
}
function queueTablesIn(container){
 container.querySelectorAll('.table-scroll[data-table-pan]').forEach(queueTablePan);
}
$('workspaceContent').addEventListener('toggle',event=>{
 const record=event.target;
 if(!(record instanceof HTMLDetailsElement))return;
 if(record.open)queueTablesIn(record);
 else destroyTablePans(record);
},true);
let readNavigation=null, interruptedFrame=null;
let dashboardPreview=null, dashboardRevision=0, renderedDashboardFrame=null;
let stopDashboardTabs=()=>{};
const dashboardReads={
 core:['options','list','detail','summary','directory','payment_log'],
 campaigns:['list','summary','detail','history'],reports:['list','detail'],
 leads:['list','detail','history','portal_links'],smart_import:['mapping'],
 weekly_reports:['list','detail','history','mapping'],
 monthly_reports:['list','detail','history','mapping'],
 scoreboard:['read'],followup_monitor:['read'],daily_entry:['read'],
 payment_planner:['read'],payment_correction:['history'],r3d_customer:['source_read','deleted_list'],customer_workspace:['list','read','read_project','my'],r4_foundation:['audit_summary','check_service_access'],r4_payments:['accounts_list','service_detail','package_detail','receipt_detail','customer_ledger','list_overdue','audit_log','correction_history'],r4_payment_views:['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list'],r5:['customer_workspace','notifications_list','developer_dashboard','rm_dashboard','accounts_public','proof_signed_url']
};
function keepDashboardSnapshot(action,body) {
 if(action==='me'||action==='listUsers')return true;
 if(action==='accountView')action=body.module;
 return Object.hasOwn(dashboardReads,action)&&dashboardReads[action].includes(body.op);
}
// UI.15.8.8 — bounded in-memory read response cache, never persistent storage.
const da88Ram=new Map();
let da88Bytes=0,da88Generation=0;
const r3fWarmReads=new Map(),r3fBackgroundSignals=new WeakSet();
let r3fWarmQueue=[],r3fWarmTimer=0,r3fQuiet=0,r3fViewportObs=null;
let r3fMenuQueue=[],r3fMenuTimer=0;
const r3fMenuInFlight=new Map(),r3fMenuMaxConcurrent=1;
function r3fMenuHasId(id){for(const job of r3fMenuInFlight.values())if(job.id===id)return true;return false;}
function r3fClearWarm(){clearTimeout(r3fWarmTimer);r3fWarmTimer=0;r3fWarmQueue=[];clearTimeout(r3fMenuTimer);r3fMenuTimer=0;r3fMenuQueue=[];for(const job of r3fMenuInFlight.values())job.controller.abort();r3fMenuInFlight.clear();r3fViewportObs?.disconnect();r3fViewportObs=null;for(const job of r3fWarmReads.values())job.controller.abort();r3fWarmReads.clear();}
function r3fScope(){return {actor:me,ctx:accountView,mode:auditMode,epoch:navEpoch,generation:da88Generation};}
function r3fValid(q){return !!me&&q.actor===me&&q.ctx===accountView&&q.mode===auditMode&&q.epoch===navEpoch&&q.generation===da88Generation;}
function r3fProjectKey(view,id){return JSON.stringify([view,id]);}
function r3fWarmOne(view,id){
 const key=r3fProjectKey(view,id);
 if(r3fWarmReads.has(key)||r3fWarmReads.size>=2||!me||document.hidden)return;
 const scope=r3fScope(),controller=new AbortController();
 r3fBackgroundSignals.add(controller.signal);
 const job={controller,scope,promise:null};
 job.promise=core('detail',{view,id},controller.signal).then(d=>{if(!r3fValid(scope)||d?.id!==id)throw Error('Project scope changed');return d;});
 r3fWarmReads.set(key,job);
 job.promise.catch(()=>{}).finally(()=>{if(r3fWarmReads.get(key)===job)r3fWarmReads.delete(key);r3fPumpWarm();});
}
function r3fPumpWarm(){
 if(r3fWarmTimer||!r3fWarmQueue.length)return;
 r3fWarmTimer=setTimeout(()=>{r3fWarmTimer=0;
  while(r3fWarmQueue.length&&(!r3fValid(r3fWarmQueue[0].scope)||navCurrent!==r3fWarmQueue[0].frame))r3fWarmQueue.shift();
  if(!r3fWarmQueue.length||document.hidden)return;
  if(!pending&&r3fWarmReads.size<2){const q=r3fWarmQueue.shift();r3fWarmOne(q.view,q.id);}
  if(r3fWarmQueue.length&&r3fWarmReads.size<2)r3fPumpWarm();
 },120);
}
function r3fEnqueueWarm(view,id,priority=false){
 if(!me||document.hidden||!navCurrent)return;
 const key=r3fProjectKey(view,id);
 if(r3fWarmReads.has(key))return;
 const scope=r3fScope(),frame=navCurrent;
 r3fWarmQueue=r3fWarmQueue.filter(q=>!(q.view===view&&q.id===id));
 const item={view,id,scope,frame};
 if(priority)r3fWarmQueue.unshift(item);else r3fWarmQueue.push(item);
 if(r3fWarmQueue.length>18)r3fWarmQueue.length=18;
 r3fPumpWarm();
}
function r3fWarmProjects(view,rows){
 if(!me||document.hidden||!navCurrent)return;
 const scope=r3fScope(),frame=navCurrent;
 r3fWarmQueue=rows.slice(0,6).map(p=>({view,id:p.id,scope,frame}));r3fPumpWarm();
}
function r3fObserveButton(b,view,id){
 if(typeof IntersectionObserver!=='function')return;
 if(!r3fViewportObs){
  const root=$('workspaceContent');
  if(!root)return;
  r3fViewportObs=new IntersectionObserver(entries=>{
   if(!me||document.hidden||pending)return;
   for(const e of entries){
    if(!e.isIntersecting)continue;
    const el=e.target,meta=el._r3fWarm;
    if(meta&&el.isConnected&&r3fValid(meta.scope))r3fEnqueueWarm(meta.view,meta.id,true);
   }
  },{root,rootMargin:'220px 0px',threshold:0.01});
 }
 b._r3fWarm={view,id,scope:r3fScope()};
 r3fViewportObs.observe(b);
}
function r3fProjectButton(b,view,id){
 const scope=r3fScope();
 const warm=()=>{if(b.isConnected&&r3fValid(scope)&&!pending)r3fWarmOne(view,id);};
 b.addEventListener('pointerenter',warm,{passive:true});
 b.addEventListener('pointerdown',warm,{passive:true});
 b.addEventListener('focus',warm);
 r3fObserveButton(b,view,id);
 return b;
}
async function r3fRaceAbort(promise,signal){
 if(!signal)return promise;
 let abort;
 const cancelled=new Promise((_,reject)=>{abort=()=>reject(signal.reason||new DOMException('Aborted','AbortError'));if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});});
 try{return await Promise.race([promise,cancelled]);}
 finally{signal.removeEventListener('abort',abort);}
}
async function r3fReadProject(view,id,signal){
 const job=r3fWarmReads.get(r3fProjectKey(view,id));
 if(job&&r3fValid(job.scope)){
  try{
   const d=await r3fRaceAbort(job.promise,signal);
   signal?.throwIfAborted();if(r3fValid(job.scope))return navCopy(d);
  }catch(e){signal?.throwIfAborted();if(!r3fValid(job.scope))throw e;}
 }
 return core('detail',{view,id},signal);
}
async function r3fPrepare(read){
 const scope=r3fScope(),signal=readNavigation?.signal;
 r3fQuiet++;
 try{const result=await read(signal);signal?.throwIfAborted();if(!r3fValid(scope))throw Error('Workspace changed. Retry.');return result;}
 finally{r3fQuiet--;}
}
function r3fReadyRead(){if(navCurrent)navCurrent.da90ReadGeneration=da90Generation;}
function r3fMenuTicketKey(item){
 if(!me||document.hidden)return null;
 const ticket=item.raw?da88Ticket(item.action,item.body):da88Ticket(accountView?'accountView':item.action,accountView?{targetId:accountView.user.id,module:item.action,op:item.body.op,data:item.body.data||{}}:item.body);
 return ticket?.key||null;
}
function r3fMenuCached(item){
 const key=r3fMenuTicketKey(item);
 if(!key)return false;
 da88Prune(Date.now());
 return da88Ram.has(key);
}
function r3fBuildMenuQueue(){
 if(!me||me.mustChangePassword)return [];
 const out=[],roles=me.roles||[],staff=privileged()||roles.some(r=>r==='RM'||r==='PRIMARY_DEV'||r==='MAJOR_DEV');
 const add=(id,menus,action,body,opts={})=>out.push({id,menus,action,body,raw:!!opts.raw,onData:opts.onData||null,scope:r3fScope()});
 if(staff){
  add('core:options',[],'core',{op:'options',data:{}},{onData:res=>{if(res?.result){registry=res.result;r3eRegistryScope=r3eScopeKey();}}});
 }
 const listViews=[];
 if(privileged()){
  listViews.push(['Payment History','payment',null],['Monthly Primary Projects','monthly',null],['Major Projects','major',null],['Meta Ads Live Projects','live',null],['Google Ads Live Projects','google_live',null]);
 }else{
  if(roles.includes('RM'))listViews.push(['Monthly Primary Projects','rm',null],['Major Projects','rm','major'],['Meta Ads Live Projects','live',null],['Google Ads Live Projects','google_live',null]);
  if(roles.includes('PRIMARY_DEV'))listViews.push(['Primary Project','primary',null]);
  if(roles.includes('MAJOR_DEV'))listViews.push(['Major Project','major',null]);
 }
 for(const [label,view,kind] of listViews){
  add('core:list:'+view+':'+(kind||''),[label],'core',{op:'list',data:{view,search:'',kind:kind||null,offset:0}});
 }
 if(roles.includes('CUSTOMER')&&!accountView&&!auditMode){
  add('customer_workspace:my',['My Services'],'customer_workspace',{op:'my',data:{}});
 }
 if(privileged()||roles.includes('PRIMARY_DEV')||roles.includes('RM')){
  add('campaigns:list:all',['Campaign Management'],'campaigns',{op:'list',data:{view:'all',offset:0,search:''}});
  if(!accountView&&!auditMode)add('weekly_reports:list',['Campaign Performance Reports'],'weekly_reports',{op:'list',data:{search:'',offset:0}},{raw:true});
  add('reports:list',['Weekly & Monthly Reports (legacy)'],'reports',{op:'list',data:{offset:0,search:''}});
 }
 if(privileged()&&!accountView){
  add('core:directory',['Team','Developer & RM Directories'],'core',{op:'directory',data:{}});
  add('r4_payment_views:overview_summary',['Payment Analytics'],'r4_payment_views',{op:'overview_summary',data:{}});
  add('r4_payment_views:customers_billing_list',['Payment Analytics','Payment History'],'r4_payment_views',{op:'customers_billing_list',data:{search:'',offset:0}});
 }
 if(privileged()||roles.includes('PRIMARY_DEV')||roles.includes('RM')||roles.includes('CUSTOMER')){
  add('leads:list',['Customer Leads','My Leads'],'leads',{op:'list',data:{search:'',offset:0}});
 }
 if(canScoreboard()&&!accountView&&!auditMode){
  add('scoreboard:read',['Customer Scoreboard','My Performance Scoreboard'],'scoreboard',{op:'read',data:{month:istDate().slice(0,7),search:'',status:'all',offset:0}},{raw:true});
  add('followup_monitor:customers',['Follow-up Monitoring','My Follow-ups'],'followup_monitor',{op:'read',data:{search:'',offset:0,layout:'customers'}},{raw:true});
 }
 if(canDailyEntry()&&!accountView&&!auditMode){
  add('daily_entry:read',['Daily Lead Entry','Developer Lead Entry Monitoring'],'daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0}},{raw:true});
 }
 return out;
}
function r3fPumpMenu(delay=30){
 if(r3fMenuTimer||r3fMenuInFlight.size>=r3fMenuMaxConcurrent||!r3fMenuQueue.length)return;
 r3fMenuTimer=setTimeout(()=>{
  r3fMenuTimer=0;
  if(!me||document.hidden||!r3fMenuQueue.length)return;
  if(pending){r3fPumpMenu(120);return;}
  while(r3fMenuQueue.length&&r3fMenuInFlight.size<r3fMenuMaxConcurrent){
   while(r3fMenuQueue.length&&(!r3fValid(r3fMenuQueue[0].scope)||r3fMenuCached(r3fMenuQueue[0])||r3fMenuHasId(r3fMenuQueue[0].id)))r3fMenuQueue.shift();
   if(!r3fMenuQueue.length)break;
   const item=r3fMenuQueue.shift(),scope=item.scope,ticketKey=r3fMenuTicketKey(item),controller=new AbortController();
   if(!ticketKey)continue;
   r3fBackgroundSignals.add(controller.signal);
   const req=item.raw?rawApi(item.action,item.body,controller.signal):api(item.action,item.body,controller.signal);
   const job={id:item.id,ticketKey,controller,scope,promise:req};
   r3fMenuInFlight.set(ticketKey,job);
   req.then(res=>{if(r3fValid(scope)&&item.onData)item.onData(res);}).catch(()=>{}).finally(()=>{
    if(r3fMenuInFlight.get(ticketKey)===job)r3fMenuInFlight.delete(ticketKey);
    if(r3fValid(scope)&&r3fMenuQueue.length&&r3fMenuInFlight.size<r3fMenuMaxConcurrent)r3fPumpMenu(180);
   });
  }
 },delay);
}
function r3fWarmMenuViews(delay=60){
 if(!me||me.mustChangePassword||document.hidden)return;
 const queuedIds=new Set(r3fMenuQueue.map(x=>x.id));
 for(const item of r3fBuildMenuQueue()){
  if(queuedIds.has(item.id)||r3fMenuHasId(item.id)||r3fMenuCached(item))continue;
  r3fMenuQueue.push(item);
  queuedIds.add(item.id);
 }
 r3fPumpMenu(delay);
}
function r3fPrioritizeMenu(name){
 if(!name||!me||me.mustChangePassword||document.hidden)return;
 const matches=r3fBuildMenuQueue().filter(item=>item.menus.includes(name)||(item.id==='core:options'&&r3eNeedOptions()));
 if(!matches.length)return;
 let moved=false;
 for(let i=matches.length-1;i>=0;i--){
  const item=matches[i];
  if(r3fMenuHasId(item.id)||r3fMenuCached(item))continue;
  r3fMenuQueue=r3fMenuQueue.filter(q=>q.id!==item.id);
  r3fMenuQueue.unshift(item);
  moved=true;
 }
 if(moved&&!pending&&r3fMenuInFlight.size<r3fMenuMaxConcurrent){clearTimeout(r3fMenuTimer);r3fMenuTimer=0;r3fPumpMenu(0);}
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&me&&!me.mustChangePassword&&!pending)r3fWarmMenuViews(60);
});

const da88MaxEntries=200,da88MaxBytes=12*1024*1024;
let da88LastPrune=0;
const da88ReadOps={
 core:['options','list','detail','summary','directory'],
 campaigns:['list','summary','detail','history'],
 reports:['list','detail'],
 leads:['list','detail','history'],
 weekly_reports:['list','detail','history'],
 monthly_reports:['list','detail','history'],
 scoreboard:['read'],followup_monitor:['read'],daily_entry:['read'],payment_planner:['read'],payment_correction:['history'],r3d_customer:['source_read','deleted_list'],customer_workspace:['list','read','read_project','my'],
 r4_foundation:['audit_summary','check_service_access'],
 r4_payments:['accounts_list','service_detail','package_detail','receipt_detail','customer_ledger','list_overdue','audit_log','correction_history'],
 r4_payment_views:['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list'],
 r5:['customer_workspace','notifications_list','developer_dashboard','rm_dashboard','accounts_public']
};
function da88Delete(key){const old=da88Ram.get(key);if(old){da88Bytes-=old.bytes;da88Ram.delete(key)}}
function da88Clear(){da88Generation++;r3fClearWarm();da88Ram.clear();da88Bytes=0}
function da88Prune(now){for(const [key,entry] of da88Ram)if(entry.expires<=now)da88Delete(key)}
function da88Ticket(action,body){
 if(!me||document.hidden)return null;
 const module=action==='accountView'?body.module:action;
 if(!Object.hasOwn(da88ReadOps,module)||!da88ReadOps[module].includes(body.op))return null;
 // The server still authorizes each fresh read; scoped results cannot cross a role/session/account boundary.
 const ttl=['daily_entry','scoreboard','followup_monitor','leads'].includes(module)?60000:(module==='core'&&['detail','options'].includes(body.op))||module.startsWith('r4_')?180000:90000;
 const key=JSON.stringify([navEpoch,me.id,accountView?.user?.id??null,auditMode,action,body]);
 return {key,ttl,generation:da88Generation,actor:me,ctx:accountView,mode:auditMode};
}
function da88Valid(ticket){return ticket&&ticket.generation===da88Generation&&ticket.actor===me&&ticket.ctx===accountView&&ticket.mode===auditMode&&!document.hidden}
function da88Get(ticket){
 if(!da88Valid(ticket))return null;
 const now=Date.now();
 if(now-da88LastPrune>30000){da88Prune(now);da88LastPrune=now;}
 const entry=da88Ram.get(ticket.key);
 if(!entry)return null;
 if(entry.expires<=now){da88Delete(ticket.key);return null;}
 da88Ram.delete(ticket.key);da88Ram.set(ticket.key,entry);
 return JSON.parse(entry.json);
}
function da88Put(ticket,data){
 if(!da88Valid(ticket))return;
 const json=JSON.stringify(data);
 if(!json)return;
 const bytes=(json.length+ticket.key.length)*2;
 if(bytes>da88MaxBytes)return;
 const now=Date.now();
 da88Prune(now);da88Delete(ticket.key);
 while(da88Ram.size>=da88MaxEntries||da88Bytes+bytes>da88MaxBytes){
   const oldest=da88Ram.keys().next();if(oldest.done)break;da88Delete(oldest.value);
 }
 da88Ram.set(ticket.key,{json,bytes,expires:now+ticket.ttl});da88Bytes+=bytes;
}
// UI.15.9.1: temporary visibility changes (Android Recents/app switching) do not invalidate same-document RAM views.
window.addEventListener('pagehide',event=>{if(!event.persisted){da89Clear();da88Clear();dashboardRevision++;}});

// UI.15.9.0 — retained authorized view trees; no navigation-time comparison requests.
const da89Views=new Map(),da89Menus=new Map();
let da90Generation=0,r3eOverviewRead=null;
let da89Actions=new WeakMap();
const da89MaxViews=18;
function da89Clear(){da90Generation++;r3eOverviewRead=null;da89Views.clear();da89Menus.clear();da89Actions=new WeakMap();}
function da89CoreKey(key){
 return /^(list:|project:|payment-sub:|lead-source:|r3d-deleted$|campaigns:|campaign:|reports$|report:|lead-list$|lead-sheet:|lead:|followup-call:|weekly-reports$|monthly-reports$|weekly-report:|directory$|customer-index$|customer-v2:|customer-leads-v2:|customer-reports-v2:|team-index:|team-v2:|customers-index$|customers-account:|continuity:|subset:|live-v2$|payment-overview$|pay:(?!record$)|scoreboard$|followup-monitor|followup-directory|followup-customers$|followup-campaigns:|daily-entry$)/.test(key||'');
}
function da89ReadTicket(action,body,signal){
 const frame=navCurrent;
 if(!me||!frame||(signal&&(signal===searchRequest?.signal||r3fBackgroundSignals.has(signal))))return null;
 if(frame.key==='dashboard'&&signal!==dashboardPreview?.signal)return null;
 const module=action==='accountView'?body.module:action;
 const approved=action==='listUsers'||(Object.hasOwn(da88ReadOps,module)&&da88ReadOps[module].includes(body.op));
 return approved?{frame,actor:me,ctx:accountView,mode:auditMode,epoch:navEpoch,generation:da90Generation}:null;
}
function da89Record(ticket){
 if(!ticket||ticket.actor!==me||ticket.ctx!==accountView||ticket.mode!==auditMode||ticket.epoch!==navEpoch||ticket.generation!==da90Generation)return;
 ticket.frame.da90ReadGeneration=da90Generation;
}
function da89Scope(entry){return entry&&me&&entry.actor===me&&entry.ctx===accountView&&entry.mode===auditMode&&entry.epoch===navEpoch&&entry.generation===da90Generation&&entry.day===istDate();}
function da89States(){return {viewState,registry,reportState,campaignState,leadListState,leadState,portalState,weeklyListState,monthlyListState};}
function da89RestoreStates(s){({viewState,registry,reportState,campaignState,leadListState,leadState,portalState,weeklyListState,monthlyListState}=s);}
function da89Save(){
 const f=navCurrent;
 if(f)da89Views.delete(f);
 if(!f||!me||!f.da89Ready||f.da89Bad||!da89CoreKey(f.key)||$('core').hidden)return;
 const root=$('coreBody');
 if(root.dataset.r5Busy==='true'||root.dataset.walletV9Loading==='true')return;
 // Never reuse unfinished screens, sensitive forms or unsubmitted edits.
 if(root.querySelector('.crm-placeholder,.r3f-streaming,input[type=password],input[type=file]')||root.getElementsByTagName('*').length>3500)return;
 for(const control of root.querySelectorAll('input,textarea,select')){
  const value=control.matches('input[type=checkbox],input[type=radio]')?control.checked:control.value;
  const baseline=f.da89Controls?.get(control);
  if(control.form&&!/^(Search|Apply filters|Open month)$/i.test(control.form.querySelector('button[type=submit]')?.textContent||'')&&(baseline===undefined||value!==baseline))return;
 }
 if(f.da90ReadGeneration!==da90Generation&&!/^(live-v2|continuity:choose)$/.test(f.key))return;
 da89Views.delete(f);
 const projectLike=/^(project:|payment-sub:)/.test(f.key);
 const paymentArea=projectLike?root.querySelector('.pv2-body'):null;
 const tab=projectLike?root.querySelector('.cp-pane:not([hidden])')?.dataset.cpPane:null;
 // The approved CSS is scoped to the root's data-ap2 marker, not the retained children.
 // Capture its presence as well as its value: unstyled routes must not inherit another screen's marker.
 da89Views.set(f,{frame:f,nodes:[...root.childNodes],ap2:root.dataset.ap2??null,states:da89States(),actor:me,ctx:accountView,mode:auditMode,epoch:navEpoch,generation:da90Generation,day:istDate(),theme:document.documentElement.dataset.da77Theme||'',
  selectTab:projectLike?root.cpSelectTab:null,tab,paymentArea,paymentNodes:paymentArea?[...paymentArea.childNodes]:null});
 while(da89Views.size>da89MaxViews)da89Views.delete(da89Views.keys().next().value);
}
function da89RestoreCore(frame,entry,enter=false){
 if(!da89Scope(entry)||readNavigation?.signal.aborted)return false;
 // Restore the actual nodes immediately, without network requests.
 if(enter)navEnter(frame.key,frame.restore);
 da89RestoreStates(entry.states);
 const root=$('coreBody');
 const sameTheme=entry.theme===(document.documentElement.dataset.da77Theme||'');
 const applyRestore=()=>{
  if(!entry.nodes.every((node,i)=>root.childNodes[i]===node)||root.childNodes.length!==entry.nodes.length)replaceTableContent(root,...entry.nodes);
  // replaceTableContent deliberately clears the old view's marker. Restore the cached
  // view's marker synchronously, even when all of its nodes are already mounted.
  if(entry.ap2==null)delete root.dataset.ap2;
  else root.dataset.ap2=entry.ap2;
  root.cpSelectTab=entry.selectTab||null;
  if(entry.tab&&typeof entry.selectTab==='function')entry.selectTab(entry.tab,false);
  if(entry.paymentArea&&entry.paymentNodes)entry.paymentArea.replaceChildren(...entry.paymentNodes);
  if(sameTheme)show('core');
 };
 if(sameTheme&&window.da77Contrast?.withSuspended)window.da77Contrast.withSuspended(applyRestore);
 else {applyRestore();show('core');}
 queueTablesIn(root);
 frame.da89Ready=true;
 return true;
}
function da89RememberControls(frame){
 const panel=da90VisiblePanel();if(!panel)return;
 frame.da89Controls=new WeakMap();
 for(const c of panel.querySelectorAll('input,select,textarea'))frame.da89Controls.set(c,c.matches('input[type=checkbox],input[type=radio]')?c.checked:c.value);
}
function da89AliasSafe(key){return /^(project:|list:|campaigns:|reports$|lead-list$|weekly-reports$|monthly-reports$|directory$|customer-index$|team-index:|customers-index$|continuity:|subset:|live-v2$|payment-overview$|pay:(?!record$)|scoreboard$|followup-monitor$|followup-directory$|followup-customers$|followup-campaigns:|daily-entry$)/.test(key);}
async function da89MenuNavigation(source,fn){
 const label=source?.dataset.menu;
 if(!source||(!label&&!readNavigation))return false;
 const saved=label==='Dashboard'?renderedDashboardFrame:label?da89Menus.get(label):da89Actions.get(source);
 if(!saved||!me)return false;
 if(saved.key==='dashboard'){
  if(!saved.dashboardSnapshot)return false;
  if(saved===navCurrent){if(!me||readNavigation?.signal.aborted)return true;await fn();return true;}
  const index=navStack.indexOf(saved);
  if(index>=0){await restoreNavFrame(saved,navStack.slice(0,index));return true;}
  return false;
 }
 const entry=da89Views.get(saved);
 if(!da89Scope(entry))return false;
 if(saved===navCurrent){
  if(da89RestoreCore(saved,entry))return true;
  if(!me||readNavigation?.signal.aborted)return true;
  return false;
 }
 const index=navStack.indexOf(saved);
 if(index>=0){await restoreNavFrame(saved,navStack.slice(0,index));return true;}
 // Menu revisits create a normal history entry using the existing nodes.
 if(!da89AliasSafe(saved.key)|| (saved.key.startsWith('project:')&&navCurrent?.key==='pay:record'))return false;
 if(!da89Scope(entry)||readNavigation?.signal.aborted)return !me||!!readNavigation?.signal.aborted;
 navEnter(saved.key,saved.restore);
 const current=navCurrent;
 if(!da89RestoreCore(current,entry))return false;
 if(saved.key.startsWith('project:'))scheduleRouteEntry(current);
 current.da90ReadGeneration=saved.da90ReadGeneration;current.da89Ready=true;current.da89Controls=saved.da89Controls;
 da89Views.delete(saved);
 $('workspaceContent').scrollTop=0;
 return true;
}
let navDeparture=null, stopScrollRestore=null, leadSummaryRequest=null;
let resetScrollFeedback=()=>{};
function workspacePosition(source) {
 const viewport=$('workspaceContent');
 const anchor=source?.closest('[data-nav-anchor]');
 const card=anchor?.closest('tr,article')||anchor;
 return {
  scroll:viewport.scrollTop,
  anchor:anchor?{key:anchor.dataset.navAnchor,offset:card.getBoundingClientRect().top-viewport.getBoundingClientRect().top}:null
 };
}
function saveWorkspacePosition(frame) {
 Object.assign(frame,navDeparture?.frame===frame?navDeparture.position:workspacePosition());
}
function restoreWorkspacePosition(frame) {
 resetScrollFeedback();
 stopScrollRestore?.();
 const {scroll=0,anchor}=frame;
 if(!scroll&&!anchor){$('workspaceContent').scrollTop=0;return;}
 const viewport=$('workspaceContent');
 const panel=viewport.querySelector(':scope > .panel:not([hidden])');
 if(!panel)return;
 function applyPosition(){
  if(navCurrent!==frame||panel.hidden)return true;
  const match=anchor&&panel.querySelector('[data-nav-anchor="'+CSS.escape(anchor.key)+'"]');
  if(match){
   const card=match.closest('tr,article')||match;
   viewport.scrollTop+=card.getBoundingClientRect().top-viewport.getBoundingClientRect().top-anchor.offset;
   return true;
  }
  viewport.scrollTop=scroll;
  return !anchor&&Math.abs(viewport.scrollTop-scroll)<1;
 }
 if(applyPosition())return;
 // The dashboard renders its campaign results after its main summary has opened.
 // Wait for the original card, unless the user starts interacting or leaves.
 const controls=new AbortController();
 let animationFrame=0;
 const observer=new MutationObserver(()=>{
  if(!animationFrame)animationFrame=requestAnimationFrame(()=>{
   animationFrame=0;
   if(applyPosition())stop();
  });
 });
 function stop(){
  observer.disconnect();
  controls.abort();
  cancelAnimationFrame(animationFrame);
  clearTimeout(timeout);
  if(stopScrollRestore===stop)stopScrollRestore=null;
 }
 const timeout=setTimeout(stop,5000);
 stopScrollRestore=stop;
 observer.observe(panel,{childList:true,subtree:true});
 for(const event of ['wheel','touchstart','pointerdown','keydown']) {
  viewport.addEventListener(event,stop,{passive:true,signal:controls.signal});
 }
}
function navAnchor(node,key){node.dataset.navAnchor=key;return node;}
function stopDashboardPreview(){dashboardPreview?.abort();dashboardPreview=null;}
function browserFrame(state=history.state){const s=state?.daCrmNavigation;return s?.document===navDocument&&Number.isSafeInteger(s.position)?s:null;}
function writeBrowserFrame(frame,position,push=false){
 const value={daCrmNavigation:{document:navDocument,epoch:navEpoch,id:frame?.id??0,position}};
 if(push)history.pushState(value,'');else history.replaceState(value,'');
 if(frame)frame.position=position;
}
function rememberFrame(frame,stack){navFrames.set(frame.id,{frame,stack:[...stack]});while(navFrames.size>120)navFrames.delete(navFrames.keys().next().value);}
function syncNav(){syncMenu();syncAuditMode();const b=$('workspaceBack');b.hidden=!me||(!navStack.length&&!accountView);b.disabled=(pending&&!readNavigation)||b.hidden;$('royalContext').hidden=b.hidden;syncDock();}
function resetNav(){
 clearTimeout(navBackTimer);navBackTimer=null;
 monthlyListState={month:'',status:'',search:'',offset:0};
 da89Clear();
 da88Clear();
 cancelRouteEntry();
 destroyTablePans();
 resetScrollFeedback();
 stopScrollRestore?.();
 navDeparture=null;
 stopDashboardPreview();
 stopDashboardTabs();
 if(renderedDashboardFrame)renderedDashboardFrame.dashboardSnapshot=null;
 renderedDashboardFrame=null;interruptedFrame=null;
 leadSummaryRequest?.abort();
 navPushRoot=!!accountView&&navView!==accountView;navView=accountView;
 navEpoch++;navFrames.clear();navCurrent=null;navStack=[];navRestoring=false;navReturning=false;navRestoreFrame=null;
 $('workspaceContent').scrollTop=0;$('menu').scrollTop=0;
 if(!me){navQueued=null;try{writeBrowserFrame(null,browserFrame()?.position??0);}catch{}}
 syncNav();
}
function navEnter(key,restore){
 if(key!=='dashboard')stopDashboardPreview();
 if(!key.startsWith('lead-sheet:'))leadSummaryRequest?.abort();
 if(navCurrent?.key!==key){swStopPaymentReads?.();clearGlobal();}
 const content=$('workspaceContent');
 if(navCurrent?.key==='reset'&&key!=='reset'){target=null;$('resetForm').reset();}
 if(navCurrent?.key===key){navCurrent.restore=restore;syncNav();return;}
 cancelRouteEntry();
 destroyTablePans();
 resetScrollFeedback();
 stopScrollRestore?.();
 let reused=null;
 if(!navRestoring&&navCurrent){
  saveWorkspacePosition(navCurrent);
  const parent=(navReturning||navCurrent.key==='reset')?navStack.findLastIndex(x=>x.key===key):-1;
  if(parent>=0){reused=navStack[parent];navStack=navStack.slice(0,parent);}
  else if(navCurrent.key!=='reset')navStack.push(navCurrent);
  else reused=navCurrent; // reset forms are not replayed as separate navigation destinations
  if(navStack.length>60)navStack.shift();
 }
 if(navRestoring&&navRestoreFrame){reused=navRestoreFrame;navRestoreFrame=null;}
 navCurrent=reused||{id:++navSequence,position:null,scroll:0};
 Object.assign(navCurrent,{key,restore});
 if(!navRestoring||key!=='dashboard')content.scrollTop=0;
 // Register a new screen immediately, before its data request finishes. This also
 // lets Back work during a slow first load, not only after rendering completes.
 if(!navRestoring&&!navQueued&&navCurrent.position===null){
  try{
   const here=browserFrame(),parent=navStack.at(-1),position=here?.position??0;
   if(!parent){const push=navPushRoot&&!!here;writeBrowserFrame(navCurrent,position+(push?1:0),push);navPushRoot=false;rememberFrame(navCurrent,[]);}
   else if(here?.epoch===navEpoch&&here.id===parent.id){writeBrowserFrame(navCurrent,position+1,true);rememberFrame(navCurrent,navStack);}
  }catch(e){console.warn('CRM browser navigation unavailable',e?.message||'history error');}
 }
 syncNav();

}
async function restoreNavFrame(prev,parents){
 if(!me||!prev)return;
 cancelRouteEntry();
 if(navCurrent)saveWorkspacePosition(navCurrent);
 stopScrollRestore?.();
 closeMobileMenu();clearGlobal();
 navRestoring=true;navRestoreFrame=prev;navStack=[...parents];
 try{
  if(navCurrent?.key==='reset'){target=null;$('resetForm').reset();}
  if(!me||readNavigation?.signal.aborted)return;
  navCurrent=null;
  const retained=da89Views.get(prev);
  if(!da89RestoreCore(prev,retained,true)){
   if(!me||readNavigation?.signal.aborted)return;
   if(prev.key!=='dashboard'||!prev.dashboardSnapshot){prev.da90ReadGeneration=-1;prev.da89Bad=false;}
   await prev.restore();
  }
  readNavigation?.signal.throwIfAborted();
  if(me&&navCurrent===prev){
   restoreWorkspacePosition(prev);scheduleRouteEntry(prev,true);
  }
 }finally{navRestoring=false;navRestoreFrame=null;syncNav();}
}
async function navBack(){
 if(!me)return;
 const walletDialog=document.querySelector('dialog.wallet-v5-tools-dialog[open]');if(walletDialog){walletDismissTools(walletDialog);return;}
 if(window.daR4Panel?.handleBack?.())return;
 if(window.daR4Panel?.confirmLeaveDirty?.()===false)return;
 if(!navStack.length){if(accountView)await exitAccountView();return;}
 await restoreNavFrame(navStack.at(-1),navStack.slice(0,-1));
}
async function navParent(fn){
 const parents=[...navStack];
 navReturning=true;
 try{
  const result=await fn();
  if(navCurrent&&parents.includes(navCurrent))restoreWorkspacePosition(navCurrent);
  return result;
 }finally{navReturning=false;}
}
// Commit after each existing run() completes. Repeated filters/refreshes do not push history.
async function commitBrowserNavigation(){
 if(!me||!navCurrent||navQueued)return;
 try{
  let here=browserFrame(),position=here?.position??0;
  const chain=[...navStack,navCurrent];
  // First home (or a new permission/account scope) starts a fresh in-memory history.
  // Entering Full Account View gets its own entry so native Back can exit to the owner.
  if(chain[0].position===null){const push=navPushRoot&&!!here;writeBrowserFrame(chain[0],position+(push?1:0),push);navPushRoot=false;here=browserFrame();position=here.position;}
  // In-app Back and explicit parent links traverse, rather than adding duplicate entries.
  const anchor=chain.findLast(f=>f.position!==null);
  if(anchor&&here?.epoch===navEpoch&&here.id!==anchor.id&&anchor.position<position){
   const delta=anchor.position-position;
   await new Promise(resolve=>{
    const finish=()=>{clearTimeout(timer);navExpected=null;resolve();};
    const timer=setTimeout(finish,1000);
    navExpected={id:anchor.id,epoch:navEpoch,finish};
    try{history.go(delta);}catch{finish();}
   });
   if(navQueued)return;
   here=browserFrame();position=here?.position??position;
  }
  if(anchor&&here?.id!==anchor.id){writeBrowserFrame(anchor,position);here=browserFrame();}
  for(let i=0;i<chain.length;i++){
   const frame=chain[i];
   if(frame.position===null){writeBrowserFrame(frame,(browserFrame()?.position??0)+1,true);}
   rememberFrame(frame,chain.slice(0,i));
  }
 }catch(e){console.warn('CRM browser navigation unavailable',e?.message||'history error');}
}
function drainBrowserNavigation(){
 if(pending||!navQueued||!me)return;
 const requested=navQueued;navQueued=null;
 if(requested.read){if(!requested.source||requested.source.isConnected)void runRead(requested.read,requested.source,requested.browserRestore);return;}
 const state=requested.state;
 if(state?.epoch===navEpoch){
  if(state.id===navCurrent?.id&&navCurrent!==interruptedFrame){navCurrent.position=state.position;return;}
  const saved=navFrames.get(state.id);
  if(saved){
   interruptedFrame=null;
   // The browser has already moved. Restore that entry, never traverse history again.
   void runRead(()=>restoreNavFrame(saved.frame,saved.stack),undefined,true);
   return;
  }
 }
 // Never restore an old role, Audit Mode state, or a logged-out session from browser history.
 if(accountView){void run(async()=>{closeMobileMenu();await exitAccountView();});return;}
 void run(async()=>{
  closeMobileMenu();
  if(navStack.length){const home=navStack[0];await restoreNavFrame(home,[]);}
  if(me&&navCurrent&&!navQueued){try{writeBrowserFrame(navCurrent,state?.position??0);}catch{}}
 },undefined,null,true);
}
function requestWorkspaceBack(){
 if(!me||navBackTimer!==null||navQueued||navExpected)return;
 if(window.daR4Panel?.handleBack?.())return;
 if(!navStack.length){if(accountView&&!pending)return run(navBack);return;}
 if(pending){
  // A browser traversal already in flight must win over a simultaneous native back event.
  if(navRestoring||browserFrame()?.id!==navCurrent?.id)return;
  if(readNavigation)return runRead(navBack);
  return;
 }
 if(window.daR4Panel?.confirmLeaveDirty?.()===false)return;
 const here=browserFrame(),parent=navStack.at(-1);
 if(here?.epoch===navEpoch&&here.id===navCurrent?.id&&
    Number.isSafeInteger(parent.position)&&parent.position<here.position&&navFrames.has(parent.id)){
  // Render only on popstate. Do not render first and then traverse a second time.
  navBackTimer=setTimeout(()=>{navBackTimer=null;},1200);
  try{history.go(parent.position-here.position);return;}
  catch{clearTimeout(navBackTimer);navBackTimer=null;}
 }
 return runRead(navBack);
}
window.addEventListener('popstate',event=>{
 clearTimeout(navBackTimer);navBackTimer=null;
 if(window.daR4Panel?.handlePopstate?.(event))return;
 const state=browserFrame(event.state);
 if(navExpected&&state?.id===navExpected.id&&state.epoch===navExpected.epoch){navExpected.finish();return;}
 if(!me)return;
 navQueued={state};
 readNavigation?.abort();
 if(navExpected)navExpected.finish();
 drainBrowserNavigation();
});
if(window.Capacitor?.Plugins?.App?.addListener){
 try{
  window.Capacitor.Plugins.App.addListener('backButton',requestWorkspaceBack);
 }catch{}
}
$('workspaceBack').addEventListener('click',requestWorkspaceBack);

function show(id){if(auditMode&&['change','reset'].includes(id))throw Error('Audit Mode is read-only.');for(const s of sections)$(s).hidden=s!==id;if(id==='users')navEnter('users',async()=>{show('users');await loadUsers();});if(id==='change')navEnter('change',()=>show('change'));if(id==='reset')navEnter('reset',async()=>{target=null;$('resetForm').reset();show('users');await loadUsers();});}
function appendLoadedContent(root,content){root.append(content);queueTablesIn(content);}
function el(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn,readOnly=false){
 const b=el('button',text);b.type='button';
 if(/^(refresh|reload)\b/i.test(String(text??'').trim()))b.dataset.refresh='true';
 b.addEventListener('click',()=>{
  const parent=fn!==navBack&&/^Back(?:\s|$)/.test(text);
  const read=readOnly||parent||(fn===navBack&&navStack.length>0);
  return (read?runRead:run)(parent?()=>navParent(fn):fn,b);
 });
 return b;
}
const readButton=(text,fn)=>button(text,fn,true);
async function rawApi(action,body={},signal){
 const read=keepDashboardSnapshot(action,body);
 if(!read){
  da88Clear();
  if(readNavigation)throw Error('This action requires a separate edit.');
  da89Clear();dashboardRevision++;
  stopDashboardPreview();
  leadSummaryRequest?.abort();
 }else if(!signal)signal=readNavigation?.signal;
 signal?.throwIfAborted();
 const da89Read=read?da89ReadTicket(action,body,signal):null;
 const da88Read=read?da88Ticket(action,body):null;
 const da88Cached=da88Get(da88Read);
 if(da88Cached!==null){da89Record(da89Read,da88Cached);return da88Cached;}
 const inFlightJob=da88Read?r3fMenuInFlight.get(da88Read.key):null;
 if(inFlightJob&&r3fValid(inFlightJob.scope)&&!(signal&&r3fBackgroundSignals.has(signal))){
  try{
   const shared=await r3fRaceAbort(inFlightJob.promise,signal);
   signal?.throwIfAborted();
   if(da88Valid(da88Read)){da89Record(da89Read,shared);return navCopy(shared);}
  }catch(e){signal?.throwIfAborted();}
 }
 const r=await fetch('/api/crm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body}),credentials:'same-origin',cache:'no-store',...(signal?{signal}:{})});
 const data=await r.json();
 signal?.throwIfAborted();
 if(!r.ok){if(da89Read)da89Read.frame.da89Bad=true;if(r.status===401||r.status===403){da89Clear();da88Clear();dashboardRevision++;}if(r.status===401&&action!=='login'&&action!=='changePassword')signedOut();throw Object.assign(Error(data.error||'Request failed'),{status:r.status});}
 da88Put(da88Read,data);
 da89Record(da89Read,data);
 return data;
}
// Account-view is a UI identity only. The real session remains the administrator's.
// Permanent parity contract: actual login and Full Account View both use signedIn();
// role-specific navigation and dashboard features must be added there only once.
const fullAccountRoles=['RM','PRIMARY_DEV','MAJOR_DEV','CUSTOMER'];
const accountReads={core:['options','list','detail','summary'],campaigns:['list','summary','detail','history'],reports:['list','detail'],leads:['list','detail','history'],smart_import:['mapping']};
async function api(action,body={},signal){
 const ctx=accountView;
 if(auditMode&&action!=='logout'&&action!=='me'&&action!=='listUsers'){
  const permitted={...accountReads,payment_planner:['read'],core:[...accountReads.core,'directory','payment_log'],leads:[...accountReads.leads,'portal_links'],customer_workspace:['list','read','read_project'],smart_import:[],r4_foundation:['audit_summary','check_service_access'],r4_payments:['accounts_list','service_detail','package_detail','receipt_detail','customer_ledger','list_overdue','audit_log','correction_history'],r4_payment_views:['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list'],r5:['customer_workspace','notifications_list','developer_dashboard','rm_dashboard','accounts_public','proof_signed_url']};
  if(!Object.hasOwn(permitted,action)||!permitted[action].includes(body.op))throw Error('Audit Mode is read-only.');
 }
 if(!ctx||action==='logout')return rawApi(action,body,signal);
 if(!Object.hasOwn(accountReads,action))throw Error('Use your owner workspace for account settings.');
 if(!accountReads[action].includes(body.op)&&!confirm('Save this change as '+ctx.owner.name+' (administrator), not as '+ctx.user.name+'? Customer-response attribution will not be changed to the customer.'))throw Error('Edit cancelled.');
 const res=await rawApi('accountView',{targetId:ctx.user.id,module:action,op:body.op,data:body.data||{}},signal);
 if(accountView!==ctx)throw Error('Account view changed. Refresh to retry.');
 return res;
}
const ownerIsSuper=()=>!!(accountView?.owner||me)?.roles?.includes('SUPER_ADMIN');
const editable=()=>!auditMode;
function syncAuditMode(){
 const b=$('auditModeToggle'),bar=$('auditModeBar');
 b.hidden=!ownerIsSuper()||!!(accountView?.owner||me)?.mustChangePassword;
 b.disabled=pending;b.querySelector('.r-label').textContent=auditMode?'Super Admin Mode':'Audit Mode';b.setAttribute('aria-pressed',String(auditMode));
 b.setAttribute('aria-label',auditMode?'Switch to Super Admin Mode':'Switch to Audit Mode');
 b.classList.toggle('primary',auditMode);bar.hidden=!auditMode||!me;
 document.body.classList.toggle('audit-mode',auditMode&&!!me);
 $('createForm').hidden=auditMode||r3dUserTab!=='staff';
 $('accountViewManage').textContent=auditMode?'Account details':'Manage account';
}
async function toggleAuditMode(){
 if(!ownerIsSuper())throw Error('Audit Mode is restricted.');
 const owner=accountView?.owner||me;
 const {user}=await rawApi('setAuditMode',{enabled:!auditMode});
 if(user?.id!==owner.id||typeof user.auditMode!=='boolean')throw Error('Unable to confirm mode. Refresh to retry.');
 auditMode=user.auditMode;
 if(accountView)accountView.owner=user;
 target=null;clearGlobal();$('resetForm').reset();$('changeForm').reset();$('createForm').reset();$('userList').replaceChildren();replaceTableContent($('coreBody'));replaceTableContent($('dashboardBody'));
 // Rebuild from the selected account's home, never keep stale editable forms or replay mutations.
 await signedIn(accountView?{...accountView.user,mustChangePassword:false}:user);
 syncAccountBanner();syncAuditMode();
}
$('auditModeToggle').addEventListener('click',()=>run(toggleAuditMode));
function syncAccountBanner(){const bar=$('accountViewBar');bar.hidden=!accountView;const ctx=accountView;if(!ctx)return;$('accountViewLabel').textContent='Viewing '+ctx.user.name+' · '+ctx.user.roles.join(' / ')+' · Signed in as '+ctx.owner.name+(ctx.user.mustChangePassword?' · First password change pending':'');$('accountViewExit').textContent=ctx.owner.roles.includes('SUPER_ADMIN')?'Back to Super Admin':'Back to Admin';}
async function enterAccountView(id,kind,role){
 if(!me||!privileged()||accountView)throw Error('Account view is restricted.');
 const owner=me;const {result:user}=await rawApi('accountView',{targetId:id,module:'profile',op:'open',data:{}});
 if(me!==owner||!user||user.id!==id||user.state!=='ACTIVE'||!Array.isArray(user.roles)||!user.roles.length||user.roles.some(r=>!fullAccountRoles.includes(r))||!user.roles.includes(role))throw Error('Account view unavailable.');
 accountView={owner,user,kind,role};
 target=null;$('resetForm').reset();$('changeForm').reset();$('createForm').reset();$('userList').replaceChildren();replaceTableContent($('coreBody'));replaceTableContent($('dashboardBody'));
 // An owner may inspect an active account before its first password change. No target login is performed.
 syncAccountBanner();await signedIn({...user,mustChangePassword:false});
}
async function exitAccountView(next){
 const ctx=accountView;if(!ctx)return;
 const {user:owner}=await rawApi('me');
 if(!owner||owner.id!==ctx.owner.id||!owner.roles?.some(r=>r==='SUPER_ADMIN'||r==='ADMIN')){signedOut();throw Error('Owner session no longer available. Sign in again.');}
 accountView=null;syncAccountBanner();target=null;replaceTableContent($('coreBody'));replaceTableContent($('dashboardBody'));await signedIn(owner,{deferHome:!!next||ctx.kind==='customer'||ctx.kind==='team'});
 if(next)await next(ctx);else if(ctx.kind==='customer'&&superAdmin())await openCustomersDirectory();else if(ctx.kind==='team')await openTeamIndex(ctx.role);
}
async function openViewedAccountManagement(){return exitAccountView(ctx=>ctx.kind==='customer'?openCustomerManagement(ctx.user.id):openTeamManagement(ctx.user.id,ctx.role));}
$('accountViewExit').addEventListener('click',()=>run(()=>exitAccountView()));
$('accountViewManage').addEventListener('click',()=>run(openViewedAccountManagement));
function runRead(fn,source,browserRestore=false){
 if(pending){
  if(readNavigation&&(!navQueued||navQueued.read)){navQueued={read:fn,source,browserRestore};readNavigation.abort();}
  return;
 }
 return run(fn,source,new AbortController(),browserRestore);
}
async function run(fn,source,controller=null,browserRestore=false){
 if(pending)return;
 da89Save();
 const refresh=source?.dataset.refresh==='true'||/^(refresh|reload)\b/i.test(source?.textContent?.trim()||'');
 if(refresh){da88Clear();da89Clear();dashboardRevision++;if(navCurrent){navCurrent.da90ReadGeneration=-1;navCurrent.da89Bad=false;}}
 const departure=navCurrent;let completed=false;
 routeLastFrame=null;
 pending=true;readNavigation=controller;
 navDeparture={frame:navCurrent,position:workspacePosition(source)};
 msg('');syncNav();
 const indicator=$('crmLoading');
 indicator.hidden=true;
 if(source&&(controller||source.dataset.r3eRefresh==='true'))source.setAttribute('aria-busy','true');
 const busyTimer=setTimeout(()=>{if(pending&&!controller&&!r3fQuiet)indicator.hidden=false;},350);
 try{
  if(refresh||!await da89MenuNavigation(source,fn))await fn();
  completed=true;
 }
 catch(e){if(!controller?.signal.aborted)msg(e.message||'Request failed');}
 finally{
  if(me&&navCurrent){
   navCurrent.da89Ready=completed&&!controller?.signal.aborted;
   if(completed&&!controller?.signal.aborted){
    if(departure!==navCurrent&&!navCurrent.key.startsWith('project:')&&routeLastFrame!==navCurrent)scheduleRouteEntry(navCurrent);
    da89RememberControls(navCurrent);
    if(source?.dataset.menu&&da89CoreKey(navCurrent.key))da89Menus.set(source.dataset.menu,navCurrent);
    if(source&&controller&&departure!==navCurrent&&da89CoreKey(navCurrent.key))da89Actions.set(source,navCurrent);
   }
  }
  if(controller?.signal.aborted)interruptedFrame=navCurrent;
  else interruptedFrame=null;
  readNavigation=null;
  clearTimeout(busyTimer);indicator.hidden=true;source?.removeAttribute('aria-busy');
  if(browserRestore){
   // Native back/forward already selected the authoritative entry.
   const here=browserFrame();
   if(me&&!navQueued&&here?.epoch===navEpoch&&here.id===navCurrent?.id){
    navCurrent.position=here.position;rememberFrame(navCurrent,navStack);
   }
  }else await commitBrowserNavigation();
  navDeparture=null;pending=false;
  syncNav();drainBrowserNavigation();
 }
}
function signedOut(){readNavigation?.abort();accountView=null;auditMode=false;syncAccountBanner();clearGlobal();$('globalSearch').hidden=true;$('menuToggle').hidden=true;$('menuToggle').setAttribute('aria-expanded','true');document.body.classList.remove('menu-collapsed','mobile-menu-open');syncMenuToggle();me=null;target=null;document.body.classList.remove('workspace-active');resetNav();$('login').hidden=false;$('workspace').hidden=true;$('logout').hidden=true;$('userList').replaceChildren();replaceTableContent($('coreBody'));replaceTableContent($('dashboardBody'));$('menu').replaceChildren();$('welcome').textContent='';$('roleText').textContent='';$('changeForm').reset();$('resetForm').reset();$('createForm').reset();$('loginForm').reset();}
const privileged=()=>me.roles.includes('SUPER_ADMIN')||me.roles.includes('ADMIN');
// UI.4: existing standalone RM role. Never switch an RM to the admin payment view.
const rmOverview=()=>!!me&&!privileged()&&me.roles.length===1&&me.roles[0]==='RM';
const canOverview=()=>privileged()||rmOverview();
const overviewView=()=>privileged()?'payment':'rm';
const overviewLabel=()=>privileged()?'Payment History':'Monthly Primary Projects';
function signedIn(u,{deferHome=false}={}){closeMobileMenu();if(!accountView)auditMode=u.auditMode===true;me=u;document.body.classList.add('workspace-active');resetNav();$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('welcome').textContent='Welcome, '+u.name;$('roleText').textContent=u.roles.join(' · ');$('menu').replaceChildren();const menu=$('menu');
 if(u.mustChangePassword){menu.append(el('p','Temporary password: change required.','muted'));show('change');return;}
 const home=()=>{
  navEnter('dashboard',home);
  const frame=navCurrent,actor=me,ctx=accountView,mode=auditMode;
  const snapshot=frame.dashboardSnapshot;
  const reusable=snapshot?.content.isConnected&&snapshot.summaryReady&&snapshot.resume&&snapshot.revision===dashboardRevision
   &&snapshot.actor===actor&&snapshot.ctx===ctx&&snapshot.mode===mode
   &&(!canDailyEntry()||snapshot.deadlineReady||snapshot.resumeDeadline);
  const curTheme=document.documentElement.dataset.da77Theme||'';
  if(reusable&&snapshot._da77Theme===curTheme&&window.da77Contrast?.withSuspended)window.da77Contrast.withSuspended(()=>show('dashboard'));
  else {show('dashboard');if(reusable&&snapshot)snapshot._da77Theme=curTheme;}
  if(reusable){
   stopDashboardPreview();
   dashboardPreview=new AbortController();
   snapshot.resume(dashboardPreview.signal);
   if(!snapshot.deadlineReady)snapshot.resumeDeadline?.(dashboardPreview.signal);
   queueTablesIn(snapshot.content.closest('#dashboard'));
   return;
  }
  const task=renderV2Dashboard();
  frame.da90DashboardTask=task;
  const controller=dashboardPreview;
  void task.catch(error=>{
   if(me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame&&dashboardPreview===controller&&!controller?.signal.aborted){
    $('dashboardBody').append(el('p','Dashboard unavailable: '+(error?.message||'Open Dashboard to retry.'),'muted'));
   }
  });
 };
 $('globalSearch').hidden=false;$('menuToggle').hidden=false;syncDock();menu.append(readButton('Dashboard',home));
 if(privileged()){menu.append(readButton('Team',()=>openTeamIndex()));if(u.roles.includes('SUPER_ADMIN'))menu.append(readButton('Customers',()=>openCustomersDirectory()));menu.append(readButton('Payment Analytics',()=>openPaymentOverview()));for(const [v,label] of [['payment','Payment History'],['monthly','Monthly Primary Projects'],['major','Major Projects'],['live','Meta Ads Live Projects'],['google_live','Google Ads Live Projects']])menu.append(readButton(label,()=>openCore(v,label)));menu.append(readButton('Developer & RM Directories',drawDirectory));menu.append(readButton('User Management',async()=>{show('users');await loadUsers()}));const t=$('types');t.replaceChildren();for(const [value,label] of [['primary','Primary Developer'],['major','Major Developer'],['both','Both Developer'],['rm','Relationship Manager'],...(u.roles.includes('SUPER_ADMIN')?[['admin','Admin']]:[])]){const o=el('option',label);o.value=value;t.append(o);}}
 if(rmOverview())menu.append(readButton('Payment Analytics',()=>openPaymentOverview()));
 if(canOverview())menu.append(readButton('Project Continuity',()=>openContinuity()));
 for(const [role,label,v,kind] of [['PRIMARY_DEV','Primary Project','primary'],['MAJOR_DEV','Major Project','major'],['RM','Monthly Primary Projects','rm'],['RM','Major Projects','rm','major'],['RM','Meta Ads Live Projects','live'],['RM','Google Ads Live Projects','google_live']])if(u.roles.includes(role))menu.append(readButton(label,()=>openCore(v,label,kind)));if(u.roles.includes('CUSTOMER')){menu.append(readButton('My Services',openMyServices));}
 if(privileged()||u.roles.includes('PRIMARY_DEV')||u.roles.includes('RM')){menu.append(readButton('Campaign Management',()=>openCampaigns()));menu.append(readButton('Campaign Performance Reports',()=>openWeeklyReports()));menu.append(readButton('Weekly & Monthly Reports (legacy)',()=>openReports()));}
 if(privileged()||u.roles.includes('PRIMARY_DEV')||u.roles.includes('RM'))menu.append(readButton('Customer Leads',()=>openLeads()));
 if(u.roles.includes('CUSTOMER'))menu.append(readButton('My Leads',()=>openLeads()));
 if(canScoreboard())menu.append(readButton(u.roles.includes('CUSTOMER')?'My Performance Scoreboard':'Customer Scoreboard',()=>openScoreboard()));
 if(canScoreboard())menu.append(readButton(u.roles.includes('CUSTOMER')?'My Follow-ups':'Follow-up Monitoring',()=>openFollowupMonitor()));
 if(canDailyEntry())menu.append(readButton(dailyEntryMenu(),()=>openDailyEntry()));
 if(privileged())menu.append(readButton('Customer Login Linking',()=>openPortalLinks()));
 if(editable())menu.append(button('Change Password',()=>{if(!accountView)return show('change');navEnter('view-password',()=>showViewedPassword());return showViewedPassword();}));decorateMenu();if(deferHome){navEnter('dashboard',home);show('dashboard');replaceTableContent($('dashboardBody'));return;}return home();}
function showViewedPassword(){show('core');replaceTableContent($('coreBody'),el('h1','Change password'),el('p','Account view does not use or change this member’s password. Manage account from the owner workspace.','muted'),button('Manage account',openViewedAccountManagement));}
function canManage(u){return editable()&&u.id!==me.id&&!u.roles.includes('SUPER_ADMIN')&&(!u.roles.includes('ADMIN')||me.roles.includes('SUPER_ADMIN'));}
// R3C: existing customer identity is canonical; no automatic duplicate user creation.
const swCustomerApi=(op,data={})=>api('customer_workspace',{op,data}).then(x=>x.result);
const swLeadModes=[['ADBIRD_CRM','Digital Adbird CRM'],['GOOGLE_SHEET','Google Sheet'],['EXTERNAL_CRM','Customer personal CRM']];
const swModeLabel=mode=>swLeadModes.find(x=>x[0]===mode)?.[1]||'Not selected';
async function swCustomerDirectory(parent,users=[]){
 const sec=section(parent,'Customer accounts');parent.prepend(sec);sec.classList.add('r3d-customer-directory');
 const box=el('div','','r3d-user-grid'),controls=el('div','','actions');sec.append(controls,readButton('Deleted',()=>r3dDeleted(navBack)),box);
 let offset=0,search='',filter='all';
 const load=async()=>{
  const rows=await swCustomerApi('list',{offset,search});
  if(!box.isConnected)return;
  box.replaceChildren();
  for(const row of rows){
   const state=!row.portal_user_id?'pending':row.account_state==='ACTIVE'?'active':'disabled';if(filter!=='all'&&filter!==state)continue;
   const c=el('article','','r3d-user-card');c.dataset.state=state;
   const h=el('div','','cp-card-head');
   h.append(el('h3',row.display_name),ui15Badge(state==='active'?'Active':state==='pending'?'Account pending':'Disabled',state==='active'?'green':state==='pending'?'orange':'grey'));
   c.append(h,el('p',textOrDash(row.business_name)+' · '+textOrDash(row.email)),el('small',swModeLabel(row.leads_mode)+(row.login_id?' · '+row.login_id:''),'muted'),readButton(row.portal_user_id?'Manage customer settings':'Set up customer login',()=>swOpenCustomerSettings({customer_id:row.id},async()=>{show('users');await loadUsers();})));if(editable()){const u=users.find(x=>x.id===row.portal_user_id);if(u&&canManage(u)&&u.state!=='RESETTING'){const a=el('div','','r3d-action-row');a.append(button(u.state==='ACTIVE'?'Disable login':'Enable login',async()=>{if(!confirm('Change login access for '+row.display_name+'?'))return;await api('setState',{targetId:u.id,version:u.version,active:u.state!=='ACTIVE'});await loadUsers();}));if(u.state==='ACTIVE')a.append(button('Reset password',()=>{target=u;$('resetName').textContent=u.name;show('reset');}));c.append(a);}c.append(button('Delete customer',()=>r3dDelete(row,loadUsers)));}box.append(c);
  }
  const pager=el('div','','actions');if(offset)pager.append(readButton('Previous',async()=>{offset-=50;await load();}));if(rows.length===50)pager.append(readButton('Next',async()=>{offset+=50;await load();}));box.append(pager);
  if(!rows.length)box.append(el('p','No matching customer records.','muted'));
 };
 form(controls,[['search','Search customer / email / mobile','',{max:200}]],'Search',async d=>{search=d.search;offset=0;await load();},true);
 const filters=el('div','','sw-r3-filters');for(const [k,label] of [['all','All'],['pending','Pending'],['active','Active'],['disabled','Disabled']])filters.append(readButton(label,async()=>{filter=k;await load();}));sec.insertBefore(filters,box);
 await load();
}
async function r3dSource(p){
 const key='lead-source:'+p.id;navEnter(key,()=>r3dSource(p));show('core');
 const root=$('coreBody');replaceTableContent(root,el('h1','Lead management source'),readButton('‹ Back',navBack));
 const {result:d}=await api('r3d_customer',{op:'source_read',data:{project_id:p.id}});
 if(navCurrent?.key!==key)return;
 const card=section(root,p.customer.display_name);card.append(el('p',swModeLabel(d.mode)));
 if(d.updated_by)card.append(el('small','Updated by '+d.updated_by+' · '+stamp(d.updated_at),'muted'));
 if(editable()&&!accountView)form(card,[['mode','Manage leads in',d.mode,{options:[['','Select mode'],...swLeadModes],required:true}],['external_url','Google Sheet / external CRM link',d.external_url||'',{type:'url',max:2000}],['report_mode','Report management',d.report_mode||'NOT_SET',{options:[['NOT_SET','Not selected'],['ADBIRD_CRM','Digital Adbird CRM'],['EXTERNAL_SHEET','External report sheet']]}],['report_url','External report sheet URL',d.report_url||'',{type:'url',max:2000}],['reason','Reason','',{required:true,max:1000}]],'Save source',async v=>{await api('r3d_customer',{op:'source_set',data:{...v,project_id:p.id,version:d.version}});await r3dSource(p);msg('Lead source saved.');});
 const history=section(root,'Source history');for(const h of d.history||[])history.append(el('p',swModeLabel(h.mode)+' · '+h.actor+' · '+(h.roles||[]).join(' / ')+' · '+stamp(h.created_at)),el('small',h.reason,'muted'));
}
async function r3dDeleted(back){
 navEnter('r3d-deleted',()=>r3dDeleted(back));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Deleted customers'),readButton('‹ Back',back));
 const {result:rows}=await api('r3d_customer',{op:'deleted_list',data:{}});
 if(!rows.length)root.append(el('p','No deleted customers.','muted'));
 for(const row of rows){const card=section(root,row.name);card.append(el('p',row.business||''),el('small',stamp(row.deleted_at)+' · '+row.reason,'muted'));form(card,[['reason','Restore reason','',{required:true,max:1000}]],'Restore customer',async v=>{if(!confirm('Restore record? Login, team, ads and reminders will not restart automatically.'))return;await api('r3d_customer',{op:'restore',data:{customer_id:row.id,version:row.version,reason:v.reason,confirmed:true}});await r3dDeleted(back);});}
}
async function r3dDelete(row,back){
 const why=prompt('Reason for deleting this customer. Payments and history will be retained.');
 if(!why?.trim()||!confirm('Delete all active project records and block customer login? Actual live ads must already be paused.'))return;
 await api('r3d_customer',{op:'delete',data:{customer_id:row.id,version:row.version,reason:why,confirmed:true}});
 await back();msg('Customer moved to Deleted.');
}
async function swOpenCustomerSettings(identity,back){
 const key='customer-workspace:'+String(identity.customer_id||identity.project_id);
 navEnter(key,()=>swOpenCustomerSettings(identity,back));show('core');
 const root=$('coreBody');replaceTableContent(root,el('h1','Customer account & leads'),readButton('‹ Back',back));
 const data=await swCustomerApi(identity.project_id?'read_project':'read',identity);
 if(navCurrent?.key!==key||!me)return;
 const head=section(root,data.name);head.append(el('p',textOrDash(data.business)),ui15Badge(data.account_linked?'Login linked':'Account pending',data.account_linked?'green':'orange'));
 const lead=section(root,'Lead management');lead.append(el('p',swModeLabel(data.mode)));
 if(data.external_url)lead.append(el('p',data.external_url,'muted'));
 if(editable()&&(privileged()||me.roles.includes('RM'))){
  form(lead,[['mode','Manage leads in',data.mode==='NOT_SET'?'':data.mode,{options:[['','Select mode'],...swLeadModes],required:true}],['external_url','Google Sheet / external CRM HTTPS link (optional)',data.external_url||'',{type:'url',max:2000}],['reason','Reason','',{required:true,max:1000}]],'Save lead management',async v=>{
   await swCustomerApi('set_mode',{customer_id:data.customer_id,version:Number(data.mode_version),mode:v.mode,external_url:v.mode==='ADBIRD_CRM'?'':v.external_url,reason:v.reason});
   await swOpenCustomerSettings(identity,back);msg('Lead management updated. Existing history retained.');
  });
 }
 if(privileged()&&editable()&&!data.account_linked){
  const setup=section(root,'Create customer login');setup.append(el('p','Create an app and web login for this customer. First sign-in requires a password change.','muted'));
  const f=form(setup,[['login_id','User ID','',{required:true,max:64}],['email','Customer email',data.email||'',{required:true,type:'email',max:254}],['password','Temporary password','',{required:true,type:'password',max:72}]],'Create & link account',async v=>{
   if(v.password.length<12)throw Error('Use at least 12 characters.');
   await swCustomerApi('create_account',{...v,customer_id:data.customer_id,version:Number(data.customer_version)});f.reset();await swOpenCustomerSettings(identity,back);msg('Customer login created and linked.');
  });
  f.querySelector('input[name=password]').autocomplete='new-password';
  const link=section(root,'Link existing customer login');
  link.append(readButton('Choose existing login',async()=>{
   const {users}=await api('listUsers');const options=users.filter(u=>u.state==='ACTIVE'&&u.roles.length===1&&u.roles[0]==='CUSTOMER').map(u=>[u.id,u.loginId+' · '+u.name+' · '+u.email]);
   link.replaceChildren(el('h2','Link existing customer login'));
   if(!options.length){link.append(el('p','No active customer login available.','muted'));return;}
   form(link,[['portal_user_id','Choose customer login','',{options:[['','Select existing login'],...options],required:true}],['reason','Reason','',{required:true,max:1000}]],'Link selected login',async v=>{
    if(!confirm('Link this login to '+data.name+'? Check identity carefully.'))return;
    await swCustomerApi('link',{...v,customer_id:data.customer_id,version:Number(data.customer_version)});await swOpenCustomerSettings(identity,back);msg('Customer login linked.');
   });
  }));
 }
}
async function openMyServices(){
 navEnter('my-services',openMyServices);show('dashboard');stopDashboardTabs();
 const root=$('dashboardBody');replaceTableContent(root,el('h1','My Services'));
 if(accountView){root.append(el('p','Customer service details are available from the actual customer login.','muted'));return;}
 const data=await swCustomerApi('my');
 if(navCurrent?.key!=='my-services'||!me)return;
 replaceTableContent(root,daPearlFrost.heading('customer',data.name,data.business));
 const mode=section(root,'Lead management');mode.append(el('strong',swModeLabel(data.mode)));if(data.external_url)mode.append(el('p',data.external_url));
 const roles={RM:'Relationship Manager',PRIMARY_DEV:'Primary Developer',MAJOR_DEV:'Major Developer'};
 for(const p of data.projects||[]){
  const card=section(root,'Project '+(p.short_code||p.project_code));card.append(ui15ProjectBadge(p.state));
  for(const svc of p.services||[]){
   const c=el('article','','cp-card');c.dataset.cpTone=svc.category==='PRIMARY'?'mint':'rose';
   c.append(el('h3',svc.label),el('p',money(svc.amount)+' · '+svc.billing),el('p','Work progress: '+textOrDash(svc.progress)));card.append(c);
  }
  if(!p.services?.length)card.append(el('p','Services not selected yet.','muted'));
  if(p.team?.length){const team=section(card,'Assigned team');for(const a of p.team)info(team,roles[a.role]||a.role,a.name);}
  if(p.payments?.length){const payment=section(card,'Payment history');table(payment,['Service group','Period','Fee','Verified','Balance'],p.payments.map(x=>[x.scope,x.month===0?'One-time':'Month '+x.month,money(x.fee),money(x.received),money(Math.max(0,Number(x.fee)-Number(x.received)))]));}
  if(p.on_hold)card.append(el('p','Campaign on hold.','muted'));else if(p.next_payment)card.append(el('p','Next payment: '+dpLabel(p.next_payment)));
  if(p.first_promise)card.append(el('p','First balance promise: '+dpLabel(p.first_promise)));
  if(p.renewal_promise)card.append(el('p','Renewal payment promise: '+dpLabel(p.renewal_promise)));
 }
 if(!data.projects?.length)root.append(el('p','No active projects linked yet.','muted'));
}

async function loadUsers(){const {users}=await api('listUsers');const list=$('userList');list.replaceChildren();const tabs=el('div','','r3d-action-row');for(const [k,label] of [['staff','Staff'],['customers','Customers']])tabs.append(readButton(label,async()=>{r3dUserTab=k;await loadUsers();}));list.append(tabs);$('createForm').hidden=auditMode||r3dUserTab!=='staff';if(r3dUserTab==='customers'){if(privileged()&&!accountView)await swCustomerDirectory(list,users);list.prepend(tabs);return;}for(const u of users.filter(u=>!u.roles.includes('CUSTOMER'))){const item=el('article','','record r3d-user-card');item.append(el('strong',u.name),el('p',u.loginId+' · '+u.roles.join(' / '),'muted'),ui15AccountBadge(u.state),el('p',u.email+' · Assigned projects: '+u.assignedProjects));if(u.state==='ACTIVE'&&u.roles.length&&u.roles.every(r=>fullAccountRoles.includes(r))&&(superAdmin()||!u.roles.includes('CUSTOMER'))){const role=u.roles[0];item.append(button('Open full account dashboard',()=>enterAccountView(u.id,role==='CUSTOMER'?'customer':'team',role)));}if(canManage(u)&&u.state!=='RESETTING'){const actions=el('div','','actions');actions.append(button(u.state==='ACTIVE'?'Deactivate':'Activate',async()=>{if(!confirm((u.state==='ACTIVE'?'Deactivate ':'Activate ')+u.name+'? Existing project history is retained.'))return;await api('setState',{targetId:u.id,version:u.version,active:u.state!=='ACTIVE'});await loadUsers();msg('Account state updated. Reassign affected projects when Phase 1B is available.');}));if(u.state==='ACTIVE')actions.append(button('Reset Password',()=>{target=u;$('resetName').textContent=u.name;show('reset');}));item.append(actions);}list.append(item);}}
function submit(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget;const values=Object.fromEntries(new FormData(f));f.querySelectorAll('input[type=password]').forEach(x=>x.value='');run(()=>fn(values,f));});}
submit('loginForm',async values=>signedIn((await api('login',values)).user));
submit('changeForm',async values=>{if(accountView)throw Error('Exit account view before changing your password.');await api('changePassword',values);signedOut();msg('Password changed. Sign in with your new password.');});
submit('createForm',async (values,f)=>{await api('createUser',values);f.reset();await loadUsers();msg('Account created; first sign-in requires password change.');});
submit('resetForm',async values=>{if(!target)return;await api('resetPassword',{targetId:target.id,version:target.version,password:values.password});target=null;show('users');await loadUsers();msg('Temporary password reset. Old sessions revoked.');});
$('cancelReset').addEventListener('click',()=>run(()=>navParent(async()=>{target=null;$('resetForm').reset();show('users');await loadUsers();})));
const dockMobile=matchMedia('(max-width:700px)');
const dockSearchButton=$('dockSearch'),dockAccount=$('dockAccount'),dockPanel=$('dockAccountActions');
const dockHeader=dockAccount.closest('header');
// R539: desktop-only workspace. Move the actual role-authorized nodes, never clone their actions.
const r539DesktopMedia=matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)');
function r539DesktopDevice(media,ua,mobile,platform,touch,nativePlatform){
 // A wide phone or a native mobile WebView is never a desktop.
 if(!media||mobile===true||/Android|iPhone|iPad|iPod|Windows Phone|Mobile|Opera Mini/i.test(ua)||/^(android|ios)$/i.test(nativePlatform))return false;
 // iPadOS and desktop-site mobile user agents must fail closed when touch is present.
 if(touch>1&&!/^Win/i.test(platform))return false;
 return /Windows|Macintosh|X11|Linux|CrOS/i.test(ua);
}
function r539Eligible(){
 let nativePlatform='';
 try{nativePlatform=window.Capacitor?.getPlatform?.()||'';}catch{}
 return r539DesktopDevice(r539DesktopMedia.matches,navigator.userAgent||'',navigator.userAgentData?.mobile,navigator.platform||'',navigator.maxTouchPoints||0,nativePlatform);
}
let r539Rail=null,r539DesktopActive=false,r539Open=true;
let r540BindRailScroll=()=>{};
// R544: leave the authorized utilities in More and keep one persistent menu.
let r544Dispose=()=>{},r544Update=()=>{};
function r544MenuTitles(){
 for(const b of $('menu').querySelectorAll('button[data-menu]')){
  if(r539DesktopActive&&r539Open)b.removeAttribute('title');
  else b.title=b.dataset.menu;
 }
}
function r544Mount(rail,menu){
 const viewport=$('workspaceContent'),pill=el('span','','r544-pill');
 pill.setAttribute('aria-hidden','true');
 const ctl=new AbortController(),opts={signal:ctl.signal};
 let hovered=null,focused=null,painted=null,frame=0;
 const buttons=()=>[...menu.querySelectorAll('button[data-menu]')];
 const selected=()=>buttons().find(b=>b.getAttribute('aria-current')==='page');
 const valid=b=>b&&menu.contains(b)&&!b.disabled&&!b.hidden;
 function paint(){
  frame=0;
  const target=[hovered,focused,selected()].find(valid);
  if(!menu.contains(pill))menu.prepend(pill);
  if(painted!==target){painted?.classList.remove('r544-pill-target');target?.classList.add('r544-pill-target');painted=target;}
  if(!target||!menu.clientWidth){menu.classList.remove('r544-pill-ready');return;}
  const outer=menu.getBoundingClientRect(),inner=target.getBoundingClientRect();
  pill.style.width=inner.width+'px';pill.style.height=inner.height+'px';
  pill.style.transform='translate3d('+Math.round(inner.left-outer.left-menu.clientLeft+menu.scrollLeft)+'px,'+Math.round(inner.top-outer.top-menu.clientTop+menu.scrollTop)+'px,0)';
  menu.classList.add('r544-pill-ready');
 }
 const queue=()=>{if(!frame)frame=requestAnimationFrame(paint);};
 menu.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'||e.buttons)return;
  const b=e.target.closest('button[data-menu]');
  if(valid(b)&&hovered!==b){hovered=b;focused=null;queue();}
 },{...opts,passive:true});
 menu.addEventListener('pointerleave',()=>{hovered=null;focused=null;queue();},opts);
 menu.addEventListener('focusin',e=>{if(e.target.matches('button[data-menu]:focus-visible')){focused=e.target;hovered=null;queue();}},opts);
 menu.addEventListener('focusout',()=>{focused=null;queue();},opts);
 const observer=new MutationObserver(()=>{if(!valid(hovered))hovered=null;if(!valid(focused))focused=null;queue();});
 observer.observe(menu,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-current','hidden','disabled']});
 let height=0;
 function headerPosition(){
  const h=Math.ceil(dockHeader.getBoundingClientRect().height);
  if(h>=20&&h<=220&&h!==height){height=h;document.body.style.setProperty('--r544-header-space',h+'px');}
  // R546: expanded desktop navigation permanently retains the brand.
  // Only a collapsed rail can let right content enter the logo's horizontal
  // lane; then hide at its vertical arrival. Never move the rail itself.
  let away=false;
  if(!r539Open&&viewport.scrollTop>0){
   const brand=dockHeader.querySelector('.r-brand');
   const active=viewport.querySelector(':scope > .panel:not([hidden])');
   if(brand&&active){
    const logo=brand.getBoundingClientRect(),content=active.getBoundingClientRect();
    away=content.left<logo.right&&content.right>logo.left&&content.top<=logo.bottom;
   }
  }
  if(dockHeader.classList.contains('r544-away-top')!==away)dockHeader.classList.toggle('r544-away-top',away);
 }
 const resize=new ResizeObserver(()=>{headerPosition();queue();});
 resize.observe(menu);resize.observe(dockHeader);resize.observe(viewport);
 const routeObserver=new MutationObserver(headerPosition);
 for(const panel of viewport.querySelectorAll(':scope > .panel'))routeObserver.observe(panel,{attributes:true,attributeFilter:['hidden']});
 viewport.addEventListener('scroll',headerPosition,{...opts,passive:true});
 window.addEventListener('resize',headerPosition,{...opts,passive:true});
 r544Update=()=>{headerPosition();queue();};
 r544Dispose=()=>{
  ctl.abort();observer.disconnect();routeObserver.disconnect();resize.disconnect();cancelAnimationFrame(frame);
  painted?.classList.remove('r544-pill-target');pill.remove();menu.classList.remove('r544-pill-ready');
  dockHeader.classList.remove('r544-away-top');document.body.style.removeProperty('--r544-header-space');
  r544Update=()=>{};r544Dispose=()=>{};
 };
 r544Update();
}
function r539SetOpen(open,focus=false){
 if(!r539DesktopActive)return;
 r539Open=!!open;
 const menu=$('menu'),layout=$('workspaceContent').parentElement;
 document.body.classList.toggle('r539-sidebar-open',r539Open);
 if(!r539Rail){
  r539Rail=el('aside','','r539-sidebar da1571-royal');r539Rail.id='r539-sidebar';r539Rail.setAttribute('aria-label','Workspace navigation');r539Rail.tabIndex=0;
  const heading=el('div','','r539-sidebar-title');
  const toggle=el('button','','r539-close-rail');toggle.type='button';toggle.setAttribute('aria-controls','menu');toggle.append(da1571Royal.icon('back'));
  toggle.addEventListener('click',()=>r539SetOpen(!r539Open,true));heading.append(toggle);
  layout.insertBefore(r539Rail,$('workspaceContent'));r539Rail.append(heading,menu);r540BindRailScroll(r539Rail);r544Mount(r539Rail,menu);
 }
 const toggle=r539Rail.querySelector('.r539-close-rail');
 toggle.setAttribute('aria-label',r539Open?'Collapse workspace':'Expand workspace');
 toggle.setAttribute('aria-expanded',String(r539Open));
 r544MenuTitles();r544Update();
 if(focus)toggle.focus({preventScroll:true});
}
function r539SyncDesktop(){
 const enable=!!me&&!me.mustChangePassword&&r539Eligible();
 if(enable!==r539DesktopActive){
  if(enable){
   closeMobileMenu();dockPanel.hidden=true;dockAccount.setAttribute('aria-expanded','false');
   r539DesktopActive=true;document.body.classList.add('r539-desktop');
   r539SetOpen(true);
  }else{
   r544Dispose();r539DesktopActive=false;
   const menu=$('menu'),layout=$('workspaceContent').parentElement;
   if(r539Rail){layout.insertBefore(menu,$('workspaceContent'));r539Rail.remove();r539Rail=null;resetScrollFeedback();}
   document.body.classList.remove('r539-desktop','r539-sidebar-open');
   dockPanel.hidden=true;dockAccount.setAttribute('aria-expanded','false');
   r539Open=true;r544MenuTitles();
  }
 }
}

for(const [id,icon,label] of [
 ['dockSearch','search','Open global search'],['auditModeToggle','audit','Audit Mode'],['dockAccount','more','More options'],
 ['menuToggle','menu','Workspace'],['logout','logout','Sign out'],['workspaceBack','back','Back']
])da1571Royal.decorate($(id),icon,label);
dockSearchButton.querySelector('.r-label').hidden=true;
dockAccount.querySelector('.r-label').hidden=true;
$('royalSearchIcon').append(da1571Royal.icon('search'));
function dockSearch(open,restoreFocus=false){
 if(!open&&dockHeader.dataset.searchOpen==='true')clearGlobal();
 dockHeader.dataset.searchOpen=String(open);
 dockSearchButton.setAttribute('aria-expanded',String(open));
 dockSearchButton.setAttribute('aria-label',open?'Close global search':'Open global search');
 if(open)$('globalQuery').focus();
 else if(restoreFocus&&!dockSearchButton.hidden)dockSearchButton.focus();
}
const walletSoundSetting=el('button','');walletSoundSetting.type='button';
function walletSoundSettingText(){walletSoundSetting.textContent='UI Sounds: '+(walletSoundsEnabled()?'On':'Off');walletSoundSetting.setAttribute('aria-pressed',String(walletSoundsEnabled()));}
walletSoundSetting.onclick=e=>{try{localStorage.setItem('da-wallet-sounds',walletSoundsEnabled()?'off':'on');}catch{return;}walletSoundSettingText();};
walletSoundSettingText();dockPanel.insertBefore(walletSoundSetting,$('logout'));
function dockMore(open,restoreFocus=false){
 walletSoundSettingText();dockPanel.hidden=!open;
 dockAccount.setAttribute('aria-expanded',String(open));
 if(open)dockPanel.querySelector(r539DesktopActive?'button:not(#menuToggle):not([hidden]):not(:disabled)':'button:not([hidden]):not(:disabled)')?.focus();
 else if(restoreFocus&&!dockAccount.hidden)dockAccount.focus();
}
function syncDock(){
 r539SyncDesktop();
 dockSearchButton.hidden=!me||$('globalSearch').hidden||!(dockMobile.matches||r539DesktopActive);
 dockAccount.hidden=!me;
 $('royalDock').hidden=!me;
 if(dockSearchButton.hidden)dockSearch(false);
 if(!me)dockMore(false);
}
dockSearchButton.addEventListener('click',()=>{if(r539DesktopActive)dockMore(false);dockSearch(dockSearchButton.getAttribute('aria-expanded')!=='true',true);});
dockAccount.addEventListener('pointerdown',()=>{if(me&&!me.mustChangePassword)r3fWarmMenuViews(0);},{passive:true});
dockAccount.addEventListener('click',()=>{if(document.body.classList.contains('mobile-menu-open')){closeMobileMenu();return;}if(me&&!me.mustChangePassword)r3fWarmMenuViews(0);if(r539DesktopActive)dockSearch(false);dockMore(dockPanel.hidden);});
dockMobile.addEventListener('change',syncDock);
r539DesktopMedia.addEventListener('change',syncDock);
$('menuToggle').addEventListener('click',()=>{if(!r539DesktopActive)dockMore(false,true);});
document.addEventListener('click',event=>{
 if(!dockPanel.hidden&&!dockPanel.contains(event.target)&&!dockAccount.contains(event.target))dockMore(false);
 if(document.body.classList.contains('mobile-menu-open')&&!$('menu').contains(event.target)&&!dockAccount.contains(event.target)&&!$('menuToggle').contains(event.target))closeMobileMenu();
 if(dockHeader.dataset.searchOpen==='true'&&!dockHeader.contains(event.target))dockSearch(false);
});
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 if(r539DesktopActive&&document.querySelector('dialog[open]'))return;
 if(r539DesktopActive&&dockHeader.dataset.searchOpen==='true')dockSearch(false,true);
 else if(!dockPanel.hidden)dockMore(false,true);
 else if(dockHeader.dataset.searchOpen==='true')dockSearch(false,true);
 else return;
 event.preventDefault();event.stopPropagation();
},true);
$('refresh').addEventListener('click',()=>run(loadUsers));
$('logout').addEventListener('click',()=>{dockMore(false,true);return run(async()=>{await api('logout');signedOut();});});
// Initialization moved after core module functions.

// Phase 1B.2: UI has no direct database keys. Server enforces every action.
let viewState={view:'payment',label:'Payment History',offset:0,search:'',kind:null}, registry=null, r3eRegistryScope='';
const r3eScopeKey=()=>[me?.id||'',accountView?.user?.id||'',auditMode?'audit':'normal',navEpoch,da88Generation].join('|');
const r3eNeedOptions=()=>!registry||!Array.isArray(registry.catalog)||!Array.isArray(registry.assignees)||!Array.isArray(registry.dropdowns)||r3eRegistryScope!==r3eScopeKey();
const core=async(op,data={},signal)=>(await api('core',{op,data:op==='detail'&&data.view==='payment'&&!accountView&&!auditMode&&me?.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')?{...data,include_intake:true}:data},signal)).result;
const money=n=>n==null?'—':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(n));
const stamp=v=>v?new Date(v).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'}):'—';
const section=(parent,title)=>{const x=el('section','','core-section');x.append(el('h2',title));parent.append(x);return x;};
function control(name,label,value='',opts={}){const wrap=el('label',label),i=el(opts.options?'select':opts.multiline?'textarea':'input','');i.name=name;if(opts.options){for(const [v,t] of opts.options){const o=el('option',t);o.value=v;i.append(o);}}else if(!opts.multiline)i.type=opts.type||'text';i.value=value??'';if(opts.required)i.required=true;if(opts.max)i.maxLength=opts.max;if(opts.type==='number'){i.min=opts.min??'0';i.step=opts.step??'1';}wrap.append(i);return wrap;}
function form(parent,fields,label,fn,readOnly=false){const f=el('form','','form-grid');for(const x of fields)f.append(control(...x));const b=el('button',label,'primary');b.type='submit';f.append(b);f.addEventListener('submit',e=>{e.preventDefault();const d=Object.fromEntries(new FormData(f));(readOnly?runRead:run)(()=>fn(d),b);});if(editable()||['Search','Open month','Apply filters'].includes(label))parent.append(f);return f;}
// Pearl Frost identity uses the same local SVG renderer as navigation and status cards.
const daPearlFrost=(()=>{
 const identities={
  customer:['Customer Name','♙'],
  business:['Business Name','hv-business'],
  campaign:['Campaign Name','ui15-target'],
  primary:['Primary project','▤'],
  major:['Major project','▣']
 };
 function identity(kind,name,detail){
  const [label,icon]=identities[kind];
  const box=el('span','','pf-identity pf-'+kind);
  const copy=el('span','','pf-identity-copy');
  copy.append(el('span',label,'pf-identity-label'),el('strong',textOrDash(name),'pf-identity-name'));
  if(detail)copy.append(el('span',detail,'pf-identity-detail'));
  box.append(uiIcon(icon,'pf-identity-icon'),copy);
  return box;
 }
 function heading(kind,name,detail,tag='h1'){
  const title=el(tag,'','pf-title');
  title.append(identity(kind,name,detail));
  return title;
 }
 function campaignHeading(customer,business,campaign){
  const group=el('div','','pf-identities hv-identity-grid');
  group.append(identity('customer',customer),identity('business',business),heading('campaign',campaign));
  return group;
 }
 function identityButton(kind,name,detail,action){
  const control=button('',action);
  control.classList.add('pf-identity-button');
  control.append(identity(kind,name,detail));
  return control;
 }
 function centerKpi(card){card.classList.add('pf-kpi');return card;}
 function kpi(card,kind){card.classList.add('pf-'+kind);return centerKpi(card);}
 function field(label,value){
  const cell=el('div','','pf-field');
  cell.append(el('span',label,'pf-field-label'),el('strong',textOrDash(value),'pf-field-value'));
  return cell;
 }
 return {identity,identityButton,heading,campaignHeading,centerKpi,kpi,field};
})();
function campaignDailyBudget(value){
 const amount=el('span',money(value),'hv-money');
 const display=el('span','','hv-value hv-daily-budget');
 display.dataset.hvValue='money';
 display.append(amount,el('wbr',''),el('span','/day'));
 return display;
}
function campaignBudgetPlaceholder(){
 const budget=el('span','—');
 budget.title='Total budget source/period not finalized';
 return budget;
}
const info=(parent,label,value)=>{const x=el('div','','info');x.append(el('small',label,'muted'),el('div',value??'—'));parent.append(x);};
const statusClass=color=>/^#[0-9a-f]{6}$/i.test(color||'')?'status-chip c-'+color.slice(1).toLowerCase():'';
function statusNode(field,value){const c=registry?.dropdowns.find(o=>o.field_group===field&&o.label===value);const chip=el('span',textOrDash(value),statusClass(c?.color));if(['google_status','meta_status'].includes(field)&&value)chip.classList.add('platform-status-chip');return chip;}
const textOrDash=v=>v===null||v===undefined||v===''?'—':String(v);

// Approved workspace presentation: no changes to API, grants, validation or saved data.
function approvedIcon(key){const svg=window.daReferenceIcons?.create(key);if(!svg)return uiIcon(key,'approved-icon');const box=el('span','','approved-icon');box.setAttribute('aria-hidden','true');box.append(svg);return box;}
function approvedAddIcon(node,key){node.prepend(approvedIcon(key));return node;}
function ap2Search(host){
 const f=host.querySelector('form');if(!f)return;
 const search=f.elements.namedItem('search');if(!search)return;
 const l=search.closest('label');if(!l)return;
 const submit=f.querySelector('button[type=submit]');
 if(f.elements.length!==2||!submit)return;
 search.placeholder=search.placeholder||l.textContent.trim()||'Search';
 search.setAttribute('aria-label',l.textContent.trim()||'Search');
 const screen=$('coreBody').dataset.ap2;
 if(screen==='5'){
  search.type='search';search.placeholder='Customer, business, mobile or ID';search.setAttribute('aria-label','Search customer, business, mobile or ID');
  const box=ap2('div','searchbox');box.append(ap2Icon('search'),search);
  submit.classList.add('ap2-searchbutton');submit.replaceChildren(ap2Icon('search'));submit.setAttribute('aria-label','Search');
  f.replaceChildren(box,submit);f.classList.remove('form-grid');f.classList.add('ap2-search');return;
 }
 const box=ap2('div','search');box.append(ap2Icon('search'),search,submit);submit.replaceChildren(ap2Icon(['6','8'].includes(screen)?'arrow-right':'search'));submit.setAttribute('aria-label','Search');f.replaceChildren(box);f.classList.add('ap2-search-form');
}
const approvedViews={};
// Exact reference-derived components. All text is populated from authorized live records.
function ap2(tag,classes='',text=''){return el(tag,text,classes.split(/\s+/).filter(Boolean).map(x=>'ap2-'+x).join(' '));}
function ap2Screen(root,n){root.dataset.ap2=String(n);}
// Reparent the real heading and action, so route callbacks and accessible names stay intact.
function ap2ReferenceHeader(root,icon,{context=null,refresh=null,payment=false,titleFirst=false}={}){
 const title=root.querySelector(':scope > h1');if(!title)return null;
 const head=ap2('div',payment?'top':'head'),heading=ap2('div','heading');
 root.insertBefore(head,title);
 if(context){context.classList.remove('eyebrow','muted');if(payment)context.classList.add('ap2-context');}
 if(titleFirst){heading.append(title);if(context)heading.append(context);}
 else{if(context)heading.append(context);heading.append(title);}
 head.append(ap2Icon(icon,payment?'topicon':'headicon'),heading);
 if(refresh){refresh.classList.add(payment?'ap2-icon-btn':'ap2-refresh');refresh.replaceChildren(ap2Icon('refresh-cw'));refresh.setAttribute('aria-label','Refresh');head.append(refresh);}
 return head;
}
// R533: Payment Analytics is a separate authorized navigation destination.
function r533PaymentHeader(root,refresh,analytics=false,leaderboard=false){
 const context=ap2('div','',leaderboard?'Relationship Managers':analytics?'Payment History':'Core Workspace · Staging');
 const head=r535PaymentHeader(root,refresh,context);
 if(!head)return;
 head.classList.add('r533-analytics-header');
 if(leaderboard)head.classList.add('r534-leader-header');
 // Keep the global workspace back control, and the desktop header back action.
 const back=el('button','','r535-refresh r536-header-back');back.type='button';back.setAttribute('aria-label','Back');
 back.append(approvedIcon('arrow-left'));back.addEventListener('click',()=>{if(navStack.length)requestWorkspaceBack();else void runRead(()=>openCore(overviewView(),overviewLabel()),back);});
 head.prepend(back);
}
function r533AnalyticsEntry(){
 const link=navAnchor(readButton('',()=>openPaymentOverview()),'payment-analytics');
 link.className='r533-analytics-entry';link.setAttribute('aria-label','Payment Analytics — Monthly & lifetime performance');
 const copy=el('span','','r533-entry-copy');copy.append(el('strong','Payment Analytics'),el('small','Monthly & lifetime performance'));
 link.append(approvedIcon('chart-column'),copy,approvedIcon('ap2-chevron'));return link;
}
// R535: compact Payment History chrome only; reuse the original authorized actions.
function r535PaymentHeader(root,refresh,context){
 const title=root.querySelector(':scope > h1');if(!title)return;
 const head=el('div','','r535-payment-head'),copy=el('div','','r535-heading');
 title.classList.add('r535-title');context.classList.add('r535-context');
 root.insertBefore(head,title);copy.append(context,title);
 refresh.classList.add('r535-refresh');refresh.replaceChildren(approvedIcon('refresh-cw'));
 refresh.dataset.refresh='true';refresh.setAttribute('aria-label','Refresh');
 head.append(copy,refresh);return head;
}
function r535PaymentToolbar(toolbar){
 const buttons=[...toolbar.querySelectorAll(':scope > button')],tools=el('div','','r535-actions');
 const create=buttons.find(b=>b.textContent==='New customer / project');
 const deleted=buttons.find(b=>b.textContent==='Deleted');
 if(create){create.classList.add('r535-action','r535-new');create.replaceChildren(approvedIcon('user-round-plus'),el('span','New Customer / Project'));tools.append(create);}
 if(canOverview()){
  const link=r533AnalyticsEntry();link.className='r535-action r535-analytics';
  link.replaceChildren(approvedIcon('chart-column'),el('span','Payment Analytics'));tools.append(link);
 }
 if(deleted){deleted.classList.add('r535-deleted');deleted.replaceChildren(approvedIcon('trash-2'),el('span','Deleted'));deleted.remove();}
 if(tools.children.length)toolbar.prepend(tools);
 return deleted;
}
function r535PaymentListHeading(status,deleted){
 const head=el('div','','r535-list-heading'),copy=el('div','','r535-list-copy');
 copy.append(el('span','Customers','r535-list-label'),status);head.append(copy);if(deleted)head.append(deleted);return head;
}
function ap2Icon(key,cls=''){const x=approvedIcon(key);if(cls)x.classList.add('ap2-'+cls);return x;}
function ap2Add(node,cls){node.classList.add(...cls.split(' ').map(x=>'ap2-'+x));return node;}
function ap2Platform(platform,cls='brand'){const box=ap2('span',cls);const google=String(platform).toUpperCase().includes('GOOGLE');box.classList.add(google?'ap2-google':'ap2-meta');if(window.daReferenceIcons?.appendBrand)return window.daReferenceIcons.appendBrand(box,google?'google':'meta',google?'chart-no-axes-combined':'infinity');box.append(ap2Icon(google?'ap2-google':'ap2-meta'));return box;}
function ap2TextPair(label,val){const n=ap2('div');n.append(ap2('small','',label),ap2('strong','',textOrDash(val)));return n;}
function ap2Initials(name){return String(name||'?').trim().split(/\s+/).slice(0,2).map(s=>s[0]||'').join('').toUpperCase();}
function ap2CampaignRecord(p,warning){
 const card=ap2('article','record'),head=ap2('header','identity'),who=ap2('div','who');
 who.append(ap2('strong','',p.business_name||'Business not configured'),ap2('small','',p.display_name));head.append(ap2Icon('hv-business','companyicon'),who);
 const signal=ap2('div','signal'+(Number(p.live_count)>0?'':' wait')),label=ap2('span','signal-label','Live Campaigns');label.prepend(ap2Icon('✓'));signal.append(label,ap2('span','signal-count',textOrDash(p.live_count)));
 const team=ap2('div','team');for(const [label,value,icon] of [['Relationship Manager',p.rm,'♙'],['Developer',p.developer,'▤']]){const member=ap2('div'),pair=ap2TextPair(label,value);member.append(ap2Icon(icon),pair);team.append(member);}
 const total=ap2('div','countline','Total Campaigns');total.prepend(ap2Icon('◎'));total.append(ap2('strong','',textOrDash(p.campaign_count)));
 const project=ap2('details','project');project.append(ap2('summary','','Project ID'),ap2('p','',textOrDash(p.short_code||p.project_code||p.id)));
 const open=ap2Add(readButton('Open Campaigns',()=>drawCampaignCustomer(p)),'open');open.append(ap2Icon('ap2-arrow'));
 card.append(head,signal,team,total,project,open);if(warning)card.append(warning);return card;
}
function ap2MajorRecord(p){
 const card=ap2('article','project'),head=ap2('header','identity'),who=ap2('div');
 who.append(ap2('strong','',p.customer.business_name||p.customer.display_name),ap2('span','',p.customer.display_name));head.append(ap2Icon('hv-business','bizicon'),who);
 const status=ap2('div','status');status.append(ui15ProjectBadge(p.state),ap2('small','','Project state'));card.append(head,status,ap2('div','label','Assigned Services'));
 const services=ap2('div','services');for(const s of p.services){const n=ap2('div','service'+(/website/i.test(s.label)?' website':''),s.label);n.prepend(/meta ads|google ads/i.test(s.label)?ap2Platform(s.label):ap2Icon(/website/i.test(s.label)?'ap2-globe':'▤','brand'));services.append(n);}card.append(services,ap2('div','label','Project Team'));
 const team=ap2('div','team');for(const m of prismTeam(p)){const member=ap2('div','member');member.append(ap2Icon(m.icon==='primary'?'▤':m.icon==='major'?'▣':'♙','roleicon'),ap2TextPair(m.label,m.value));if(m.icon!=='customer')member.firstChild.classList.add('ap2-'+m.icon);team.append(member);}card.append(team);
 const ads=['meta','google'].filter(k=>swActiveService(p,k+' ads'));if(ads.length){card.append(ap2('div','label','Advertising Status & Duration'));for(const platform of ads){const panel=ap2('section','adpanel'),head=ap2('header','adhead',platform==='meta'?'Meta Ads':'Google Ads');head.prepend(ap2Platform(platform));head.append(projectPlatformStatus(platform+'_status',p.primary?.[platform+'_status']));const duration=ap2('div','duration');duration.append(ap2TextPair('Weeks',p.primary?.weeks_completed),ap2TextPair('Months',p.primary?.months_completed));panel.append(head,duration);card.append(panel);}}
 const open=ap2Add(r3fProjectButton(readButton('Open Project',()=>openDetail(p.id)),viewState.view,p.id),'open');open.append(ap2Icon('ap2-arrow'));card.append(open);return card;
}
function ap2Roles(c){const grid=ap2('div','rolegrid');for(const [label,val,tone,icon] of [['Customer',c.customer,'gold','♙'],['Business',c.business,'blue','hv-business']]){const role=ap2('div','role tint tone '+tone);role.append(ap2Icon(icon),ap2TextPair(label,val));grid.append(role);}return grid;}
function ap2ReportHero(c){const hero=ap2('div','hero'),row=ap2('div','row'),grow=ap2('div','grow');grow.append(ap2('small','','Campaign'),ap2('h2','',c.campaign),ap2('small','',(c.platform==='META'?'Meta Ads':'Google Ads')+' · '+textOrDash(c.objective)));row.append(ap2Platform(c.platform,'heroicon'),grow);hero.append(row);const box=ap2('div');box.append(hero,ap2Roles(c));return box;}
function ap2LeadHero(c){const h=ap2('div','hero'),head=ap2('div','herohead'),copy=ap2('div');copy.append(ap2('h1','',c.campaign),ap2('span','meta',(c.platform==='META'?'Meta Ads':'Google Ads')+' · '+textOrDash(c.objective)));head.append(ap2Icon('hv-business','heroicon'),copy);const id=ap2('div','ident');id.append(ap2TextPair('Customer',c.customer),ap2TextPair('Business',c.business));h.append(head,id);return h;}
function ap2ToneFrom(tr){const tone=tr.dataset.ui15Tone;return tone==='red'?'red':tone==='orange'?'amber':tone==='green'?'green':'blue';}
function ap2TableView(parent,wrap,heads){
 const lead=parent.classList.contains('lead-results'),weekly=parent.classList.contains('weekly-report-grid'),metrics=heads.length===2&&heads[0]==='Metric'&&heads[1]==='Value',reports=heads[0]==='Customer Name'&&heads.includes('Reports')&&heads.includes('Campaign Name');
 if(!lead&&!weekly&&!metrics&&!reports)return false;
 if(!['10','11'].includes($('coreBody').dataset.ap2))return false;
 const type=lead?'lead':weekly?'weekly':metrics?'metric':'report',tableNode=wrap.querySelector('table'),rows=[...tableNode.tBodies[0].rows];
 // Keep the actual table and move (never duplicate) interactive controls into card mode.
 const host=ap2('div',metrics?'metricgrid':weekly||reports?'weeklist':'leads');
 const bar=ap2('div',lead?'modes':'tabs');bar.setAttribute('role','group');bar.setAttribute('aria-label','Display mode');
 const moved=[];const take=(td,into)=>{if(!td)return;const nodes=[...td.childNodes];moved.push([td,nodes]);into.append(...nodes);};
 const val=(tr,key)=>tr.cells[heads.indexOf(key)]?.textContent||'—';
 const cell=(tr,key)=>tr.cells[heads.indexOf(key)];
 const badge=(tr,key)=>{const n=ap2('div');take(cell(tr,key),n);return n;};
 const sync=()=>{[...host.children].filter(n=>!n.classList.contains('ap2-compact-header')).forEach((n,i)=>n.hidden=rows[i]?.hidden||false);};
 const observer=new MutationObserver(sync);for(const r of rows)observer.observe(r,{attributes:true,attributeFilter:['hidden']});
 function render(mode){
  for(const [td,nodes] of moved.splice(0))td.append(...nodes);
  host.replaceChildren();wrap.hidden=mode!=='sheet';host.hidden=mode==='sheet';
  if(mode==='sheet'){queueTablePan(wrap);return;}
 destroyTablePans(wrap);
  if(metrics){host.className=mode==='cards'?'ap2-metricgrid':'ap2-tablebox';if(mode==='compact'){host.append(ap2('div','compact-header'));host.firstChild.append(ap2('strong','','Metric'),ap2('strong','','Value'));}}
  for(const tr of rows){
   let card;
   if(lead){const tone=ap2ToneFrom(tr),name=val(tr,'Name'),phone=val(tr,'Mobile');card=ap2('article','lead tone '+tone);
    const main=ap2('div','leadmain'),copy=ap2('div','leadname');copy.append(ap2('strong','',name),ap2('span','',phone));main.append(ap2('span','avatar',ap2Initials(name)),copy);const act=cell(tr,'Open');take(act,main);
    const foot=ap2('div','leadfoot');foot.append(badge(tr,'Customer response'),ap2('small','',val(tr,'Lead date')));card.append(main,foot);
    if(mode==='cards'){const ex=ap2('div','extra');ex.append(ap2TextPair('Email',val(tr,'Email')),ap2TextPair('City',val(tr,'City')));card.append(ex);}
   }else if(weekly){
    const tone=ap2ToneFrom(tr)==='amber'?'gold':ap2ToneFrom(tr),title=ap2('div');title.append(ap2('strong','',val(tr,'Weeks')),ap2('small','',val(tr,'Date Range')));
    card=ap2('article',(mode==='cards'?'week':'compactrow')+' tint tone '+tone);const head=ap2('div','weekhead');head.append(title,badge(tr,'Status'));card.append(head);
    if(mode==='cards'&&val(tr,'Total Leads')!=='—'){const mini=ap2('div','metricmini');for(const k of ['Total Leads','Amount Spent','Total Conversions'])if(heads.includes(k))mini.append(ap2TextPair(k,val(tr,k)));card.append(mini);}
    const actions=ap2('div','row');take(cell(tr,'Action'),actions);
    if(val(tr,'Total Leads')!=='—'||val(tr,'Amount Spent')!=='—'){
      const details=ap2('details','panel'),summary=ap2('summary','','Metrics'),grid=ap2('div','metricgrid');for(const k of heads.filter(k=>!['Weeks','Date Range','Status','Action'].includes(k))){const tile=ap2('div','metric tint tone blue');tile.append(ap2('small','metriclabel',k),ap2('b','',val(tr,k)));grid.append(tile);}details.append(summary,grid);card.append(details);
    }card.append(actions);
   }else if(reports){
    card=ap2('article','panel');const top=ap2('div','row'),copy=ap2('div','grow');
    copy.append(ap2('div','campaign-title',val(tr,'Campaign Name').replace(/^Campaign Name\s*/,'')),ap2('small','',val(tr,'Platform')+' · '+val(tr,'Objective')));top.append(ap2Platform(val(tr,'Platform'),'platformmark'),copy,badge(tr,'Status'));card.append(top,ap2Roles({customer:val(tr,'Customer Name').replace(/^Customer Name\s*/,''),business:val(tr,'Business Name').replace(/^Business Name\s*/,'')}));const act=ap2('div');take(cell(tr,'Reports'),act);act.querySelector('button')?.classList.add('ap2-primary');card.append(act);
   }else{
    card=ap2('div',mode==='cards'?'metric tint tone blue':'compact-metric');
    card.append(ap2('small','metriclabel',tr.cells[0].textContent),ap2('b','',tr.cells[1].textContent));
   }
   card.hidden=tr.hidden;host.append(card);
  }
 }
 const options=metrics?[['cards','Cards'],['compact','Compact list']]:[['cards','Cards'],['compact','Compact list'],['sheet','Sheet']];
 function choose(mode){approvedViews[type]=mode;for(const b of bar.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));render(mode);}
 for(const [mode,label] of options){const b=ap2('button','',label);b.type='button';b.dataset.mode=mode;approvedAddIcon(b,mode==='cards'?'layout-grid':mode==='compact'?'list':'table-2');b.onclick=()=>choose(mode);bar.append(b);}
 if(!reports)parent.insertBefore(bar,wrap);parent.insertBefore(host,wrap);choose(reports?'cards':approvedViews[type]||(metrics?'cards':matchMedia('(max-width:800px)').matches?(lead?'compact':'cards'):'sheet'));
 return true;
}

function approvedTableView(parent,wrap,heads){
 if(ap2TableView(parent,wrap,heads))return;
 const lead=parent.classList.contains('lead-results'),weekly=parent.classList.contains('weekly-report-grid'),
   metrics=heads.length===2&&heads[0]==='Metric'&&heads[1]==='Value',
   reports=heads[0]==='Customer Name'&&heads.includes('Reports')&&heads.includes('Campaign Name');
 if(!lead&&!weekly&&!metrics&&!reports)return;
 const type=lead?'lead':weekly?'weekly':metrics?'metric':'report';
 wrap.classList.add('approved-adaptive','approved-'+type);
 const tableNode=wrap.querySelector('table');
 for(const tr of tableNode.querySelectorAll('tbody tr')) [...tr.cells].forEach((td,i)=>{
   td.dataset.approvedLabel=heads[i];
   td.dataset.approvedPrimary=String(
    lead?['Lead date','Name','Mobile','City','Customer response','Open'].includes(heads[i]):
    weekly?['Weeks','Date Range','Total Leads','Total Conversions','CPL','Amount Spent','Status','Action'].includes(heads[i]):true);
 });
 if(reports){wrap.dataset.approvedView='cards';return;}
 const bar=el('div','','approved-view-switch');bar.setAttribute('role','group');bar.setAttribute('aria-label','Display mode');
 const options=metrics?[['cards','Cards','ui15-grid'],['compact','Compact list','r3e-list']]:[['cards','Cards','ui15-grid'],['compact','Compact list','r3e-list'],['sheet','Sheet','☷']];
 const initial=approvedViews[type]||(metrics?'cards':matchMedia('(max-width:800px)').matches?'compact':'sheet');
 function choose(mode){approvedViews[type]=mode;wrap.dataset.approvedView=mode;for(const b of bar.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));}
 for(const [mode,label,icon] of options){const b=el('button',label);b.type='button';b.dataset.mode=mode;approvedAddIcon(b,icon);b.onclick=()=>choose(mode);bar.append(b);}
 parent.insertBefore(bar,wrap);choose(initial);
}
function approvedFold(sectionNode,title){
 const details=el('details','','approved-fold');details.append(el('summary',title));const oldHeading=sectionNode.firstElementChild;
 if(oldHeading?.matches('h2,h3'))oldHeading.remove();
 while(sectionNode.firstChild)details.append(sectionNode.firstChild);
 sectionNode.append(details);
}
function approvedWeeklyForm(f,sec,derived){
 const groups=[['Results & spend',['leads','spend','confirmed_conversions','customer_update_source','daily_budget','budget']],['Delivery metrics',['impressions','reach','clicks','refeed']],['Review & save',['notes']]];
 const original=[...f.children],panels=[],bar=el('div','','approved-view-switch approved-report-tabs');bar.setAttribute('role','group');bar.setAttribute('aria-label','Report entry section');bar.classList.add('ap2-tabs');
 const nodes=new Map(original.filter(n=>n.querySelector('input[name], select[name], textarea[name]')).map(n=>[n.querySelector('input[name], select[name], textarea[name]').name,n]));
 let active=0;
 const select=i=>{active=i;panels.forEach((n,j)=>n.hidden=j!==i);[...bar.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));prev.disabled=i===0;next.disabled=i===2;};
 groups.forEach(([title,keys],i)=>{const panel=el('div','','approved-form-pane ap2-panel');panel.append(el('h3',title));for(const k of keys){const n=nodes.get(k);if(n){n.classList.add('ap2-field');if(k==='confirmed_conversions')n.classList.add('ap2-conversionbox');panel.append(n);}if(k==='confirmed_conversions'){const hint=original.find(x=>x.tagName==='P'&&x.textContent.startsWith('Required for every'));if(hint)panel.append(hint);}if(k==='customer_update_source'){const hint=original.find(x=>x.tagName==='P'&&x.textContent.startsWith('If the customer'));if(hint)panel.append(hint);}}
  panels.push(panel);const b=el('button',title);b.type='button';b.onclick=()=>select(i);bar.append(b);
 });
 const submit=original.find(n=>n.matches('button[type=submit]'));
 for(const n of original)if(n.parentNode===f&&n!==submit)panels[2].append(n);
 const controls=el('div','','approved-step-actions');
 const prev=el('button','Previous'),next=el('button','Next');prev.type=next.type='button';
 prev.onclick=()=>select(Math.max(0,active-1));next.onclick=()=>select(Math.min(2,active+1));controls.append(prev,next);
 f.replaceChildren(bar,...panels,controls);if(submit){submit.classList.add('ap2-primary');panels[2].append(derived,submit);}
 f.classList.add('approved-weekly-editor');
 let invalidSeen=false;f.addEventListener('invalid',e=>{if(invalidSeen)return;invalidSeen=true;queueMicrotask(()=>invalidSeen=false);const i=panels.findIndex(n=>n.contains(e.target));if(i>=0&&i!==active)select(i);},true);
 // Keep form controls enabled in all steps (validation and FormData semantics unchanged).
 select(0);const importer=[...sec.children].find(n=>n.matches('section')&&n.firstElementChild?.textContent==='Smart Meta Metrics CSV Import');if(importer)approvedFold(importer,'Import Meta CSV / mapping');
}

function table(parent,heads,rows){const wrap=el('div','','table-scroll'),t=el('table',''),h=el('thead',''),tr=el('tr','');const preview=parent.classList.contains('hv-campaign-table');
 if(preview){
  const columns=el('colgroup','');
  for(const label of heads){const column=el('col','');column.dataset.label=label;columns.append(column);}
  t.append(columns);
  wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Campaign preview table');
 }
 heads.forEach(x=>{const th=el('th',x);if(preview)th.dataset.label=x;tr.append(th);});h.append(tr);t.append(h);const body=el('tbody','');rows.forEach(row=>{const tr=el('tr','');if(preview)tr.classList.add('pf-campaign-row');const tones=row.filter(value=>value instanceof Element&&value.matches('.ui15-badge,.ui15-badge-group')&&value.dataset.ui15Tone);if(tones.length===1)tr.dataset.ui15Tone=tones[0].dataset.ui15Tone;row.forEach((val,index)=>{const td=el('td','');if(preview){td.dataset.label=heads[index]||'';if(heads[index]==='Total Budget')td.setAttribute('aria-label',val.title);}if(parent.classList.contains('d-service-table'))td.dataset.label=heads[index];if(preview&&index>=3&&index<=12)td.append(da157.node('div','d-value',val));else if(val instanceof Node)td.append(val);else {td.textContent=textOrDash(val);if(parent.classList.contains('lead-grid')||parent.classList.contains('followup-lead-grid'))td.title=td.textContent;}tr.append(td);});body.append(tr);});t.append(body);wrap.append(t);parent.append(wrap);
 if(parent.classList.contains('d-project-table'))da157.tableWrap(wrap,1180);
 if(parent.classList.contains('d-service-table'))t.classList.add('d-service-data');
 wrap.dataset.tablePan='';
 queueTablePan(wrap);
 approvedTableView(parent,wrap,heads);
}
async function dashboardCore(){const root=$('dashboardBody');try{const s=await core('summary',{view:'monthly'});const grid=el('div','','stat-grid');info(grid,'Operational projects',s.total);info(grid,'Legacy Meta LIVE projects',s.live);info(grid,'Legacy Google LIVE projects',s.google_live);root.append(grid);for(const [title,values] of [['Weeks Completed',s.weeks],['Months Completed',s.months]]){const box=section(root,title);const entries=Object.entries(values).sort((a,b)=>+a[0]-+b[0]);if(entries.length)table(box,['Completed','Projects'],entries);else box.append(el('p','No counts recorded.','muted'));}}catch(e){root.append(el('p',e.message,'muted'));}}
async function openCore(view,label,kind=null){viewState={view,label,kind,offset:0,search:''};await drawList(true);}
const projectRoles=[
 ['RM','Relationship Manager','gold','customer'],
 ['PRIMARY_DEV','Primary Developer','mint','primary'],
 ['MAJOR_DEV','Major Developer','rose','major']
];
function r3dRoleRelevant(p,role){return role==='RM'||(Array.isArray(p.services)&&p.services.some(s=>s.state==='ACTIVE'&&s.category===(role==='PRIMARY_DEV'?'PRIMARY':'MAJOR')));}
function prismTeam(p,roles=projectRoles){
 return roles.filter(([role])=>r3dRoleRelevant(p,role)).map(([role,label,tone,icon])=>{
  const assignment=p.assignments.find(a=>a.role===role);
  return {label,tone,icon,value:assignment?.name||'Not assigned',assignment};
 });
}
function projectPlatformStatus(field,value){
 if(value==='GOOGLE ADS IS LIVE'||value==='META ADS IS LIVE'||value==='META ADS LIVE')return ui15Badge(value,'green');
 return statusNode(field,value);
}
// Active, purchased services alone determine the project workspaces.
const swServiceFieldMap={google:'google ads',meta:'meta ads',website:'website',whatsapp:'whatsapp api',crm:'crm',app:'app development',seo:'seo'};
function swActiveService(p,label){return Array.isArray(p.services)&&p.services.some(s=>s.state==='ACTIVE'&&String(s.label||'').trim().toLowerCase()===label);}
function swProgressFieldAllowed(p,field){const label=swServiceFieldMap[field.split('_')[0]];return !label||swActiveService(p,label);}
function swProgressRows(p,type){return (type==='major'?majorFields:primaryFields).filter(([field])=>swProgressFieldAllowed(p,field));}
function swProgressSummary(p,includePrimary=true,includeMajor=true){
 return [...(includePrimary?primaryFields:[]),...(includeMajor?majorFields:[])].filter(([field])=>field.endsWith('_status')&&swProgressFieldAllowed(p,field)).map(([field,label])=>[label.replace(/ Work Progress$| Progress$/,''),(field.startsWith('google_')||field.startsWith('meta_')?p.primary:p.major)?.[field]]);
}
function swLiveSuffix(p){return (swActiveService(p,'meta ads')&&(p.live||p.primary?.meta_status==='META ADS IS LIVE')?' · META ADS LIVE':'')+(swActiveService(p,'google ads')&&p.primary?.google_status==='GOOGLE ADS IS LIVE'?' · GOOGLE ADS LIVE':'');}
function prismProjectMetrics(p){
 return [
  ...(swActiveService(p,'google ads')?[da157.metric('Google Ads',projectPlatformStatus('google_status',p.primary?.google_status))]:[]),
  ...(swActiveService(p,'meta ads')?[da157.metric('Meta Ads',projectPlatformStatus('meta_status',p.primary?.meta_status))]:[]),
  da157.metric('Weeks',p.primary?.weeks_completed),da157.metric('Months',p.primary?.months_completed)
 ];
}
function prismDirectory(p){
 const identityAction=r3fProjectButton(readButton(p.customer.display_name,()=>openDetail(p.id)),viewState.view,p.id);
 return da157.directoryRecord({
  customer:identityAction,business:p.customer.business_name,services:p.services.map(service=>service.label).join(', ')||'—',
  members:prismTeam(p),metrics:prismProjectMetrics(p),
  extra:da157.metric('Project State',ui15ProjectBadge(p.state)),
  open:r3fProjectButton(readButton('Open Project',()=>openDetail(p.id)),viewState.view,p.id)
 });
}
// Use the same existing authorized detail read as opening a customer. No new RPC or broader grants.
function swListPaymentData(p,today=istDate()){
 if(!Array.isArray(p?.periods))return null;
 const groups=pv2Keys(p).map(key=>pv2GroupModel(p,key)).filter(m=>m.current&&m.current.expected!=null&&m.current.verified_total!=null&&Number.isFinite(m.fee)&&Number.isFinite(m.received)&&m.fee>0&&m.received>=0);
 const valid=p.periods.every(x=>x.expected!=null&&x.verified_total!=null&&Number.isFinite(Number(x.expected))&&Number(x.expected)>=0&&Number.isFinite(Number(x.verified_total))&&Number(x.verified_total)>=0);
 const total=valid?p.periods.reduce((n,x)=>n+dpCents(x.expected),0):null;
 const remaining=valid?p.periods.reduce((n,x)=>n+dpBalance(x),0):null;
 const received=valid?p.periods.reduce((n,x)=>n+dpCents(x.verified_total),0):null;
 const paid=total>0&&remaining===0,partial=remaining>0&&received>0;
 const held=p.payment_v2?.held===true;
 const promise=dpDate(p.payment_v2?.first_promise_date)||dpDate(p.payment_v2?.promise_date);
 const overdue=valid&&p.periods.some(x=>dpBalance(x)>0&&dpDate(x.due)&&x.due<today);
 const noServices=Array.isArray(p.services)&&!p.services.some(s=>s.state==='ACTIVE');
 const tone=held?'hold':overdue?'overdue':paid?'paid':partial?'part':remaining>0?'unpaid':'unavailable';
 return {groups,tone,remaining,received,paid,partial,held,promise:!!promise&&promise>=today,overdue,noServices};
}
// Keep the actual accessible arrow button as the single navigation action.
function r531BindPaymentCard(card,open){
 card.addEventListener('click',event=>{
  if(event.defaultPrevented||pending||!open.isConnected||open.disabled)return;
  if(event.target.closest?.('button,a,input,select,textarea,summary,[role="button"],[contenteditable="true"]'))return;
  if(window.getSelection?.()?.toString())return;
  open.click();
 });
}
function swPaintListPayment(job,detail){
 const model=swListPaymentData(detail),{card,summary}=job;summary.replaceChildren();card.classList.remove('ap2-paid','ap2-partial','ap2-overdue','ap2-hold','ap2-promise','ap2-corrections','ap2-noservices');
 if(detail?.intake_v3?.enabled&&detail.state==='DRAFT'){const verified=Number(detail.intake_v3.verified_total||0);card.dataset.swPayTone=verified>0?'part':'unpaid';summary.append(ui15Badge(verified>0?'Advance verified':'Awaiting advance',verified>0?'green':'orange'),el('small','Verified advance: '+money(verified),'sw-list-total'));return;}
 if(!model||!model.groups.length){card.dataset.swPayTone='unavailable';card.classList.add('ap2-noservices');summary.append(el('p',model?.noServices?'No services assigned.':'Payment summary not available. View Details to open the project.','sw-list-loading'));return;}
 card.dataset.swPayTone=model.tone;
 const tone=model.noServices?'noservices':model.held?'hold':model.overdue?'overdue':model.paid?'paid':model.promise?'promise':model.partial?'partial':'noservices';
 card.classList.remove('ap2-paid','ap2-partial','ap2-overdue','ap2-hold','ap2-promise','ap2-corrections','ap2-noservices');card.classList.add('ap2-'+tone);
 const statusLabel=({paid:'Paid',partial:'Partial Payment',overdue:'Overdue',hold:'On Hold',promise:'Payment Promise',noservices:model.noServices?'No Services':'Unpaid'})[tone];
 const signal=ap2('div','signal',statusLabel);signal.prepend(ap2Icon(({paid:'circle-check',partial:'wallet',overdue:'triangle-alert',hold:'circle-pause',promise:'calendar-check',noservices:'layers'})[tone]));if(tone==='paid')signal.append(ap2('span','short','Complete'));else if(tone==='overdue')signal.append(ap2('span','short','Payment due'));summary.append(signal);
 for(const m of model.groups){
  const fields=ap2('div','metrics'),field=(label,val,cls='')=>{const x=ap2('div','metric '+cls);x.append(ap2('label','',label),ap2('strong','',val));fields.append(x);};
  field(m.recurring?(model.groups.length>1?m.scope+' · ':'')+'Month '+m.number:m.scope==='MAJOR'?'Major · Project value':m.scope+' · One-time',money(m.fee));field('Balance due',money(m.balance),'balance');summary.append(fields);
  const foot=ap2('div','compact-footer');foot.append(ap2TextPair(m.recurring?'Next payment':'Next due',m.recurring&&m.held?'On hold':dpLabel(m.nextDue)==='—'?'Not set':dpLabel(m.nextDue)),ap2TextPair('Recorded outstanding',model.remaining===null?'—':money(model.remaining/100)));summary.append(foot);
  if(m.scope==='PRIMARY'&&detail.payment_v2?.first_promise_date)summary.append(ap2('small','','First balance promise: '+dpLabel(detail.payment_v2.first_promise_date)));if(m.scope==='PRIMARY'&&m.promise&&!m.held)summary.append(ap2('small','','Renewal promise: '+dpLabel(m.promise)));
 }
}
async function swHydratePaymentList(jobs,state,complete){
 const actor=me,scope=accountView,mode=auditMode,frame=navCurrent,controller=new AbortController();
 swStopPaymentReads?.();const parentSignal=readNavigation?.signal;const abort=()=>controller.abort();if(parentSignal?.aborted)abort();else parentSignal?.addEventListener('abort',abort,{once:true});swStopPaymentReads=()=>{controller.abort();parentSignal?.removeEventListener('abort',abort);swStopPaymentReads=null;};
 const valid=()=>!controller.signal.aborted&&me===actor&&accountView===scope&&auditMode===mode&&navCurrent===frame;
 let cursor=0;
 const worker=async()=>{while(valid()&&cursor<jobs.length){
  const job=jobs[cursor++];
  try{const d=await r3fReadProject(state.view,job.id,controller.signal);if(valid()&&d?.id===job.id){job.model=swListPaymentData(d);swPaintListPayment(job,d);}}
  catch{if(valid())swPaintListPayment(job,null);}
 }};
 await Promise.all(Array.from({length:Math.min(3,jobs.length)},worker));
 parentSignal?.removeEventListener('abort',abort);if(valid())complete();
}
// Status decks use the same authorized billing model as the current list.
function walletCategory(m){
 if(!m||m.remaining===null||!m.groups.length||m.noServices||m.held)return null;
 if(m.overdue)return 'overdue';
 if(m.paid)return 'paid';
 if(m.partial||m.promise)return 'partialPromise';
 return null;
}
const walletFilterNames={overdue:'Late Payment',partialPromise:'Payment Pending & Promise',received:'Total Payment Received',all:'All Customers',paid:'All Paid',held:'On Hold',temporaryClosed:'Temporarily Closed',permanentClosed:'Permanently Closed Projects',corrections:'Corrections',noServices:'No Services'};
function walletDate(value){
 if(typeof value!=='string')return '';
 const date=value.slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return '';
 const parsed=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(parsed.getTime())||parsed.toISOString().slice(0,10)!==date)return '';
 if(value.length===10)return date;
 if(!/^\d{4}-\d{2}-\d{2}T/.test(value)||!Number.isFinite(Date.parse(value)))return '';
 return new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',timeZone:'Asia/Kolkata'}).formatToParts(new Date(value)).reduce((r,x)=>(x.type==='year'?r[0]=x.value:x.type==='month'?r[1]=x.value:x.type==='day'?r[2]=x.value:0,r),[]).join('-');
}
function walletCloseStatus(value){
 const v=String(value||'').trim().toUpperCase().replace(/[_-]+/g,' ').replace(/\s+/g,' ').replace(/^(META|GOOGLE) ADS (?:IS |ARE )?/,'');
 return v==='TEMPORARILY CLOSED'||v==='TEMPORARY CLOSED'?'temporaryClosed':v==='PERMANENTLY CLOSED'||v==='PERMANENT CLOSED'||v==='CLOSED'?'permanentClosed':null;
}
function walletClosure(p,ws){
 const temp=[],perm=[];
 const add=(key,name,date,months,projectMonths=false)=>{
  if(!key)return;const list=key==='temporaryClosed'?temp:perm;
  const n=months!=null&&months!==''&&Number.isFinite(Number(months))&&Number(months)>=0?Number(months):null;
  if(!list.some(x=>x.name===name&&x.date===walletDate(date)))list.push({name,date:walletDate(date),months:n,projectMonths});
 };
 // Customer-level workspace is only mapped to a project when its code is the same.
 const code=String(p.short_code||p.project_code||'');
 const same=!!ws&&!!code&&[p.short_code,p.project_code].filter(Boolean).includes(ws.project_code);
 const services=same&&Array.isArray(ws.services)?ws.services:[];
 const legacy=Array.isArray(p.services)?p.services:[];
 for(const [field,name] of [['meta','Meta Ads'],['google','Google Ads']]){
  const status=p.primary?.[field+'_status'];
  if(legacy.some(x=>String(x.label||'').trim().toLowerCase()===name.toLowerCase())||services.some(x=>String(x.instance_label||'').toLowerCase().includes(field))){
   add(walletCloseStatus(status),name,p.primary?.[field+'_status_at'],p.primary?.months_completed,true);
  }
 }
 for(const x of [...legacy,...services]){
  const name=x.instance_label||x.label||'Service';
  add(walletCloseStatus(x.state),name,x.closed_at||x.closure_date,x.months_completed);
  add(walletCloseStatus(x.primary_work_stage),name,x.status_at,x.months_completed);
  for(const c of x.campaign_metrics||[])add(walletCloseStatus(c.status),c.name?name+' · '+c.name:name,c.closed_at||c.status_at,c.duration?.months);
 }
 const legacyPermanent=x=>{const label=String(x.label||'').trim().toLowerCase();return walletCloseStatus(x.state)==='permanentClosed'||(label==='meta ads'&&walletCloseStatus(p.primary?.meta_status)==='permanentClosed')||(label==='google ads'&&walletCloseStatus(p.primary?.google_status)==='permanentClosed');};
 const whole=walletCloseStatus(p.state)==='permanentClosed'||ws?.lifecycle?.lifecycle_state==='CLOSED'||
  (services.length>0&&services.every(x=>walletCloseStatus(x.state)==='permanentClosed'))||
  (legacy.length>0&&legacy.every(legacyPermanent));
 if(whole&&!perm.length)add('permanentClosed','Project',ws?.lifecycle?.closed_at||p.closed_at,p.tracking?.months??p.primary?.months_completed);
 if(walletCloseStatus(p.state)==='temporaryClosed'&&!temp.length)add('temporaryClosed','Project',p.closed_at,p.tracking?.months??p.primary?.months_completed);
 return {temp,perm,whole};
}
function walletReceiptSummary(p,ws){
 // Prefer the same canonical, customer-level receipts used by Total Verified Payment.
 if(Array.isArray(ws?.receipts)){
  let total=0,date='',seen=new Set();
  for(const r of ws.receipts){
   const c=r.canonical||r;if((c.verification_state||r.verification_state)!=='VERIFIED')continue;
   const raw=c.canonical_amount??r.canonical_amount,id=c.id;
   if(raw==null||raw===''||!Number.isSafeInteger(Math.round(Number(raw)*100))||Number(raw)<0||id&&seen.has(id))return null;
   if(id)seen.add(id);total+=Math.round(Number(raw)*100);
   if(!Number.isSafeInteger(total))return null;
   const d=walletDate(c.received_date||r.received_date);if(Number(raw)>0&&d>date)date=d;
  }
  return {total,date,canonical:true};
 }
 // Existing role-scoped period totals only. Never add these to canonical receipts.
 const m=swListPaymentData(p);
 if(!m||!Number.isSafeInteger(m.received)||m.received<0)return null;
 const dates=(p.periods||[]).flatMap(x=>Array.isArray(x.receipts)?x.receipts:[]).filter(r=>r.verification_state==='VERIFIED'&&Number(r.amount)>0).map(r=>walletDate(r.received_date)).filter(Boolean).sort();
 return {total:m.received,date:dates.at(-1)||'',canonical:false};
}
function walletMatches(job,key){
 const m=job.model,c=job.closure||{temp:[],perm:[],whole:false};
 if(key==='all')return true;
 if(key==='temporaryClosed')return !c.whole&&c.temp.length>0;
 if(key==='permanentClosed')return c.whole||c.perm.length>0;
 if(key==='corrections')return typeof job.corrections==='boolean'?job.corrections:null;
 if(c.whole)return false;
 if(key==='received')return job.receipt==null?null:job.receipt.total>0&&!job.receiptDuplicate;
 if(key==='noServices')return Array.isArray(job.project?.services)?job.project.services.length===0:typeof m?.noServices==='boolean'?m.noServices:null;
 if(key==='held')return typeof m?.held==='boolean'?m.held:typeof job.project?.payment_v2?.held==='boolean'?job.project.payment_v2.held:null;
 if(['overdue','paid','partialPromise'].includes(key))return !m||m.remaining===null?null:walletCategory(m)===key;
 return null;
}
function walletDisplayTone(m){
 return walletCategory(m)||(m?.held?'hold':m?.noServices?'neutral':m?.remaining>0?'unpaid':'neutral');
}
const walletLabels={overdue:'Late Payment',partialPromise:'Partial / Promise',paid:'All Paid',hold:'On Hold',unpaid:'Unpaid',neutral:'Payment details'};
function walletDeckTotals(jobs,key){
 const matched=jobs.filter(j=>walletMatches(j,key)===true);
 const unknown=jobs.filter(j=>walletMatches(j,key)==null).length;
 const amounts=matched.map(j=>key==='received'?j.receipt.total:j.model.remaining);
 const total=amounts.reduce((n,a)=>n+a,0),valid=amounts.every(a=>Number.isSafeInteger(a)&&a>=0)&&Number.isSafeInteger(total);
 return {count:new Set(matched.map(j=>j.project?.customer?.id||j.id||j)).size,unknown,total:valid?total:null};
}
function walletRefreshDeck(jobs,filters){
 for(const b of filters.querySelectorAll('.wallet-pass')){
  const {count,total,unknown}=walletDeckTotals(jobs,b.dataset.filter);
  b.querySelector('.wallet-count').textContent=count+' Customer'+(count===1?'':'s');
  const amount=b.querySelector('.wallet-amount');
  amount.textContent=total===null?'—':money(total/100);
  b.title=unknown?'Confirmed subtotal; '+unknown+' unavailable record(s)':'Confirmed total of loaded matching records';
  b.setAttribute('aria-label',b.querySelector('.wallet-pass-top').textContent+' · '+amount.textContent+(unknown?' · confirmed subtotal':''));
 }
 const history=filters.closest('.wallet-v3-history');
 const note=history?.querySelector('.wallet-v3-scope');
 if(note){
  const unknown=jobs.filter(j=>!j.model||j.model.remaining===null||!j.receipt||j.readIncomplete).length;
  const limited=history.dataset.walletComplete==='false',searched=history.dataset.walletSearch==='true',legacy=jobs.some(j=>j.receipt&&!j.receipt.canonical);
  const message=[limited?'First 500 matching projects only':searched?'Search results only':'Matching loaded customers',unknown?unknown+' record(s) incomplete':'',legacy?'Some totals use recorded billing receipts':''].filter(Boolean).join(' · ');
  note.textContent=message;const warning=history.querySelector('.wallet-v4-scope-warning');
  if(warning){warning.hidden=!unknown&&!limited&&!legacy&&!searched;warning.textContent=warning.hidden?'':'ⓘ '+message+' · confirmed totals only';}
 }
}
function walletRowDate(j,key){
 const p=j.project,m=j.model;
 if(key==='received'||key==='paid')return j.receipt?.date||'';
 if(key==='temporaryClosed'||key==='permanentClosed')return (key==='temporaryClosed'?j.closure.temp:j.closure.perm).map(x=>x.date).filter(Boolean).sort().at(-1)||'';
 if(key==='overdue')return (p?.periods||[]).filter(x=>x.expected!=null&&x.verified_total!=null&&Number(x.expected)>Number(x.verified_total)&&walletDate(x.due)<istDate()).map(x=>walletDate(x.due)).filter(Boolean).sort()[0]||'';
 const promiseDates=[walletDate(p?.payment_v2?.first_promise_date),walletDate(p?.payment_v2?.promise_date)].filter(d=>d&&d>=istDate()).sort();
 return promiseDates[0]||m?.groups.map(g=>walletDate(g.nextDue)).filter(Boolean).sort()[0]||'';
}
function walletSortedJobs(jobs,key){
 const recent=['received','paid','temporaryClosed','permanentClosed'].includes(key);
 return [...jobs].sort((a,b)=>{
  const x=walletRowDate(a,key),y=walletRowDate(b,key);
  return (!x&&y?1:!y&&x?-1:recent?y.localeCompare(x):x.localeCompare(y))||String(a.id).localeCompare(String(b.id));
 });
}
function walletPaintRow(j,key){
 if(!j.amount)return;
 const p=j.project,m=j.model,c=j.closure,tone=key==='received'||key==='paid'?'paid':walletDisplayTone(m);
 const closureList=key==='temporaryClosed'?c.temp:key==='permanentClosed'?c.perm:null;
 const group=m?.groups.find(g=>g.scope==='PRIMARY'&&g.recurring)||m?.groups[0];
 let sub=[p.customer.display_name,textOrDash(p.short_code||p.project_code),group?(group.recurring?'Month '+group.number:'One-time')+': '+money(group.fee):''].filter(Boolean).join(' · ');
 if(closureList){
  const labels=closureList.map(x=>x.name+(x.months===null?' · Months not recorded':' · '+(x.projectMonths?'Project: ':'')+x.months+' month'+(x.months===1?'':'s'))).join(' / ');
  sub=[p.customer.display_name,textOrDash(p.short_code||p.project_code),labels].filter(Boolean).join(' · ');
 }
 j.card.dataset.walletClosedRow=String(!!closureList);j.detail.textContent=sub;j.detail.title=sub;
 j.card.dataset.walletTone=tone;
 const receivedView=key==='received'||key==='paid'||!!closureList;
 j.amount.textContent=closureList?(m?.received==null?'—':money(m.received/100)):receivedView?(j.receipt?money(j.receipt.total/100):'—'):m?.remaining==null?'—':money((!closureList&&m.paid?m.received:m.remaining)/100);
 const date=walletRowDate(j,key);
 j.amount.title=closureList?'Recorded project receipts':receivedView?'Verified receipts':'Recorded payment balance';
 j.date.textContent=date?walletShortDate(date):'Not recorded';
 j.date.title=date?date:'Date not recorded';
 j.card.setAttribute('aria-label','Open '+j.name+' · '+sub+' · '+j.amount.textContent+' · '+j.date.textContent);
}
function walletCompactRow(p,state){
 const model=swListPaymentData(p),tone=walletDisplayTone(model);
 const card=navAnchor(r3fProjectButton(readButton('',()=>openWalletDetail(p.id)),state.view,p.id),'payment-customer:'+p.id);
 card.className='wallet-v3-row';card.dataset.walletTone=tone;card.dataset.walletCustomer=p.id;
 const copy=el('span','','wallet-v3-row-copy'),name=el('strong',p.customer.business_name||p.customer.display_name),detail=el('small','');
 copy.append(name,detail);
 const right=el('span','','wallet-v9-row-value'),amount=el('strong','—','wallet-v3-row-amount'),date=el('small','','wallet-v9-row-date');right.append(amount,date);
 card.append(copy,right,el('span','›','wallet-v3-chevron'));
 const j={id:p.id,card,model,project:p,closure:walletClosure(p,null),receipt:walletReceiptSummary(p,null),name:name.textContent,detail,amount,date};
 walletPaintRow(j,'all');return j;
}
function walletDedupeReceipts(jobs){
 const selected=new Map();
 for(const j of jobs){
  j.receiptDuplicate=false;
  const customer=j.project?.customer?.id;
  if(!customer||!j.receipt?.canonical||j.closure.whole)continue;
  if(selected.has(customer))j.receiptDuplicate=true;else selected.set(customer,j.id);
 }
}
// Only existing authorized customer workspace reads. Bounded workers, no writes.
async function walletHydrateRecords(jobs,signal,valid,read,progress,readProject){
 const cache=new Map();let i=0,done=0;
 async function worker(){while(valid()&&i<jobs.length){
  const j=jobs[i++];
  if(readProject&&(!Array.isArray(j.project.periods)||!j.project.primary&&j.project.services?.some(x=>/^(meta|google) ads$/i.test(String(x.label||''))))){
   try{const p=await readProject(j.id,signal);if(!valid())return;if(p?.id===j.id){j.project=p;j.model=swListPaymentData(p);j.closure=walletClosure(p,null);j.receipt=walletReceiptSummary(p,null);}else j.readIncomplete=true;}catch{if(!valid())return;j.readIncomplete=true;}
  }
  const id=j.project.customer?.id;
  if(id&&read){
   if(!cache.has(id))cache.set(id,Promise.resolve().then(()=>read(id,signal)).catch(()=>null));
   const ws=await cache.get(id);if(!valid())return;
   j.closure=walletClosure(j.project,ws);
   j.receipt=walletReceiptSummary(j.project,ws);
   j.readIncomplete=!!j.readIncomplete||!ws||!Array.isArray(ws.receipts);
  }
  done++;progress(done);
 }}
 await Promise.all(Array.from({length:Math.min(3,jobs.length)},worker));
 if(valid())walletDedupeReceipts(jobs);
}
function walletReceiptMoney(value){
 if(value==null||value===''||!Number.isFinite(Number(value)))return '—';
 const n=Number(value);return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:Number.isInteger(n)?0:2,maximumFractionDigits:2}).format(n);
}
function walletShortDate(value,monthOnly=false){
 const date=dpDate(value);if(!date)return '—';
 const [y,m,d]=date.split('-').map(Number);
 const parsed=new Date(Date.UTC(y,m-1,d));
 if(parsed.getUTCFullYear()!==y||parsed.getUTCMonth()!==m-1||parsed.getUTCDate()!==d)return '—';
 const opts=monthOnly?{month:'short',year:'numeric',timeZone:'UTC'}:{day:'numeric',month:'short',...(date.slice(0,4)!==istDate().slice(0,4)?{year:'numeric'}:{}),timeZone:'UTC'};
 return new Intl.DateTimeFormat('en-GB',opts).format(parsed);
}
// Original, quiet movement texture for the Wallet deck only (no generic button click).
let walletAudioContext=null,walletAudioSample=null,walletAudioVoice=null,walletAudioSerial=0;
function walletSoundsEnabled(){try{return localStorage.getItem('da-wallet-sounds')!=='off';}catch{return true;}}
function walletCardMotion(previous,next){
 const passes=['overdue','partialPromise','received'];
 if(previous===null||previous===next)return null;
 const from=passes.indexOf(previous),to=passes.indexOf(next);
 if(from<0&&to<0)return null;
 if(from<0)return 'expand';
 if(to<0)return 'collapse';
 return to>from?'forward':'backward';
}
function walletSound(event,kind){
 if(!event?.isTrusted||!kind||!walletSoundsEnabled())return;
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
  const ctx=walletAudioContext||(walletAudioContext=new Audio()),serial=++walletAudioSerial;
  const ready=ctx.state==='suspended'?ctx.resume():Promise.resolve();
  if(!walletAudioSample){
   const bytes=Uint8Array.from(atob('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mP+m/7b/xv/Y/+r/+v8EABAAGAAiAC4APgBIAFAAWgBqAHwAjgCcAKQAqgCqAKgAogCeAJ4AngCcAJYAkgCWAJwAmgCWAJAAigCEAH4AegB6AH4AhACIAI4AmgCqALgAwADCAMIAxgDKAM4A0ADTANcA3QDjAO0A8wD3APkA/wADAf8A8wDnAN8A3wDhAOEA3QDXAMwAvgCuAKIAmgCWAJIAjgCEAHYAZgBYAE4ASABCAEIASABQAFgAXgBkAGgAagBqAGgAZABoAHIAggCSAJ4AoACgAKAAogCkAKQApACkAKYArACwALIAsACqAKgApgCgAJAAegBmAFYATABAADIAIgAQAAAA8v/m/+D/3P/e/+T/6P/o/+L/1P/C/7D/qP+m/6b/ov+a/5D/hP96/3T/av9i/1j/TP8+/y3/H/8b/xn/Gf8X/xf/F/8X/xf/Gf8b/xv/F/8R/wf/Af///gH/A/8J/w3/Ff8h/y3/OP9A/0b/Sv9S/1z/Yv9o/2z/bv9u/2z/bv9y/3r/hP+S/6D/sP++/87/3v/u//7/DAAaACYALgAwADAAMAA4AEIATABSAFgAXABgAGYAbABwAHAAbgBsAHIAfgCOAJgAoACmALAAugDAAMAAugCwAKgAqACyAMAAyADIALwAqgCYAI4AigCMAJAAlgCgAKwAtgC8ALwAugC2ALIArgCoAKAAmACSAIwAggB2AGQAVABKAEgATABQAFAASAA8ADQALAAkACAAHAAaABoAGAAWABIACgAAAPD/2v/C/7D/qv+s/7T/uv++/8L/yP/O/87/xP+2/67/rP+0/8D/yv/Q/8z/xv/G/9D/3v/q//D/7v/m/+L/4P/k/+b/6P/s//T//v8GAA4AFgAeACgANgBCAEgARgA6ACwAIAAWAAoA9P/W/7r/ov+O/3z/cP9q/2T/XP9M/zz/NP84/0T/Sv9M/0r/TP9U/2D/dP+G/5T/mv+c/5r/mP+c/6j/uv/M/9z/5v/q/+j/3P/O/8D/uP+0/7L/rv+m/5b/hP90/2z/bv94/4D/hv+I/4T/fP90/2j/Xv9e/2b/cP92/3b/cv90/37/iP+K/4T/ev9u/2b/XP9O/0b/Qv9C/0j/Uv9Y/1b/UP9O/0r/RP86/zD/Kf8n/yn/Lf8y/z7/VP9s/4D/jv+U/5b/lv+e/7D/xv/g//r/EAAmADgAQABCAEQASABOAFQAVgBUAFIAVABcAGYAagBoAGIAXABWAFgAYABqAHAAcgByAHoAhgCWAKIAoACWAIgAfgB+AIQAjACUAJYAlACQAJIAmACkALgA0wDxAAUBCQEFAQUBCQETARsBIwEhARkBFQEXARsBGQELAe8A0wC+AK4AngCOAH4AcgBqAGIAXABaAFYAUABIAEAANAAoABoAEgAMAAoADgAWACIAMAA4ADYALgAkABgACADy/9z/yP+0/6T/lP+I/3j/aP9c/1T/TP9G/z7/Nv8y/y7/Lf8p/yX/I/8l/yf/K/8w/zT/Mv8w/zT/QP9K/07/Uv9a/2r/fv+U/6z/yv/m//T/9v/y/+z/7v/2/wAABAAIAAoACgAOABYAKgA+AEoATgBOAFIAXgByAIgAoAC2AMoA2wDpAPMA+QD/AAUBCwERARMBEQEJAQUBBQEDAfcA4wDMALQAngCGAG4AWABEADoAOABAAEwAWgBkAGoAdAB+AIAAdABgAEoANgAsACgALAAyADYAPABKAGAAdgCOAKIAqACmAKIAogCqALYAwADEAMIAuACoAJYAiACAAHoAbgBgAFAAPgAsABgAAADo/9L/wP+8/7z/vP+4/67/ov+W/5L/mP+k/7b/xP/O/9b/2P/S/8j/wP+4/7T/uP/G/9b/3v/i/+T/6P/o/+D/0v/G/7r/sP+e/47/gv+C/4T/gP9y/17/Sv86/zL/Lv8u/y7/Lv8y/zj/QP9I/1D/Wv9o/3j/gv+K/4z/iv+G/37/bP9W/0b/Pv8+/0T/UP9c/2D/Wv9Q/0b/QP9E/0z/Vv9a/17/Zv9y/4L/kv+e/67/wv/S/9z/4v/k/+b/5v/g/9b/zP++/67/oP+U/4z/iP+I/4j/hP9+/3r/eP94/3b/cP9q/2L/Wv9W/1j/XP9e/1r/VP9Q/0z/UP9W/2L/bP92/37/hv+O/5b/mv+c/6D/qP+y/7r/vv++/7z/uv+2/7D/sP++/9b/6v/2//L/5P/S/9D/4P/2/wAA9v/m/97/5P/y/wIAGgA4AFQAcACOAKoAwADOANIA1wDlAP0AFwEnAS0BLQEpASUBHwEZAREBCwEFAf8A/QABAQcBCQEFAfkA6QDZAMYAsgCkAJoAmACcAKAApgCmAKQApACmAKIAngCeAKQArACuAKgAnACMAHYAXgBGADgAMgAyADYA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9f/2//f/9v/1//X/8//x/+//7f/u//P/+f///wQACAAKAAsACgAIAAUABAACAAEAAgAEAAcADAAOABEAEgAUABUAFwAXABcAFgAVABUAFgAYABoAGgAXABUAFAAUABYAGQAZABkAGAAYABgAGQAaABsAHAAbABkAFwAXABgAGgAdACEAJAAmACgAKAAmACIAHAAYABYAFgAXABkAGgAaABsAGAAXABgAGwAeACAAIAAgAB4AHAAbABsAGwAcAB0AHgAeAB4AHAAbABsAGwAdACEAJAAlACUAJwAoACsAMAAyADIALgAoACIAIAAhACYALAAvAC8ALwAuAC0ALQArACkAJgAjACEAHgAeAB8AJAAqAC8AMgAyADEALwAtACoAKgApACgAJgAlACMAJQAnACwAMAAyADQANAAzADMAMQAvAC0AKwAqACoALAAvADMANQA4ADoAOwA6ADkANwAzADEALwAuAC0ALAAsAC0AMAAxADIAMQAwAC8ALAArACsAKgAqACoAKgAqACoAKgAqACoAKgAsAC4AMQAyADIAMAAsACcAJAAiACEAIgAlACcAKAAqACsAKgApACUAIQAdABgAFgAUABQAFwAaAB0AIAAhACAAHgAaABcAFQATABIAEwATABUAFgAVABQAEgAOAAwACgAJAAkACgANABAAEQAUABUAFQAVABQAEwAQAA8ADQANAA0ADQANAAwACQAIAAgACAAIAAgABwAFAAQAAwAAAP///P/5//n//P8AAAEAAwADAAAA/f/5//X/9f/2//n//f8AAAAA///9//z/+v/4//b/9f/0//H/7//u/+3/7v/x//X/+P/5//j/9f/y/+7/6//q/+j/5//o/+j/5//l/+L/4f/h/+H/5P/o/+v/7//z//b/+v/8//z/+f/1/+//6f/m/+X/5v/o/+r/7f/w//P/9v/3//n/+v/6//n/9P/v/+f/5P/k/+f/6v/t//D/8P/w/+7/7P/p/+b/4//h/+H/4//j/+T/5P/l/+f/6P/o/+f/5P/i/+T/5//q/+7/8f/w/+7/6//o/+X/5P/k/+T/5//q/+7/7//x//H/7//u/+z/6//r/+v/6//s/+7/7v/s/+v/6P/l/+P/4//i/+D/3v/b/9j/1f/U/9T/1//b/+H/5//s/+//7//t/+n/5P/g/97/3v/f/+H/5P/m/+n/7P/s/+z/6v/n/+T/4f/f/+H/4v/l/+j/6v/t//D/9f/4//r/+P/3//X/8//1//f/9//2//b/+P/4//v//f8AAAIAAgAAAP7/+v/2//b/+P/4//j/9v/1//P/8//1//b/+P/6//j/+P/2//X/9f/4//v//v8AAAIAAwADAAUABwAIAAgACgAKAAgABwAFAAMAAAAAAAIAAwAIAAoADAAMAAoACAAIAAgACgAKAAwACgAKAAgACAAHAAcACAAMAA0ADwARABIAFAAUABYAFgAUABIAEQARABEAEgAUABQAFgAYABgAGQAYABYAEwAPAAwACgAIAAgACgAMAA8AEQARABMAEQAPAA4ADgAOAA4AEQATABQAFAAWABYAFgAVABMAEwARABEADwAOAAwADAAKAAkACQAHAAcACQAKAAoACgAKAAkABwAFAAUABQAFAAcACgAMABAAEQARABAAEAAOAAwACgAJAAcABwAHAAkACwALAAwACwALAAsACwAJAAkABwAFAAUABAAEAAUABQAHAAcACQAJAAkACwAMAA4AEAASABIAEAAOAAwACwALAAkACQAJAAkABwAHAAUABAAEAAUABwAJAAkACQAHAAQAAgAAAP7//P/7//n/+//8/wAABAAFAAcABwAFAAUAAgAAAP7//P/7//n/+f/7//7/AgAFAAcABwAEAAAAAAD+//7//P/+//7/AAAAAAAAAgACAAQABQAFAAQAAAD+//r/+v/6//z/AAAAAAQABwALAA8AEQARAA8ACQAEAAAAAAACAAcACwARABMAEwARAA0ACQAGAAQAAgACAAIAAgACAAIAAgAEAAQABgAGAAYABAACAAAAAAAAAP7//v8AAAAAAAAAAP7//v8AAAAAAgACAAIAAgAAAAAA/v/+//7//v/+/wAAAAAAAAAAAgACAAIAAgACAAIAAgAEAAYACAAJAAkACQAJAAkACQAJAAkACAAGAAQABAAGAAgACgAKAAsACwALAAsACwAKAAoACgAKAAsACwANAA0ADQAPAA8AEQARAA8ADwANAAsACgAKAAoACgAMAAwADQANAA0ADQANAA8ADwAPAA0ADAAIAAYAAgACAAIABAAGAAgACgAIAAgABgAGAAQAAgAAAAAAAAAAAAAAAgAGAAoADgARABMAFQARAA4ACgAGAAQABgAIAA4AEQAVABUAEwAOAAoABgAEAAIAAgAEAAYACAAKAAwADAAOAAwACgAIAAQAAgACAAIAAgAEAAYACgAOABAAFAAWABYAFgASABAACgAGAAIAAAAAAAIABgAIAAwADAAOAA4ADAAKAAYAAgAAAAAA/v/+/wAAAAACAAIABAAEAAQAAgACAAAAAAD+//7//v8AAAAAAAAAAP7//P/6//r/+v/6//j/+P/4//b/9v/4//r/+v/8//z//P/6//r/+P/2//b/9v/2//b/9v/4//r/+v/8//r/+P/4//b/9v/2//j/+P/6//r//P/+//7//P/6//j/9P/y//L/8v/y//T/9v/4//j/+v/6//j/+P/4//b/9P/0//T/9v/4//r//P/8//z/+v/6//j/+P/6//j/+P/2//b/9P/0//T/9P/0//T/9P/2//j/+P/4//b/9v/2//b/9v/4//r//P/+//7//v/8//r/+P/0//L/8P/w//D/8v/0//b/+P/8//7//v/8//r/+P/2//T/8v/w//D/8P/w//L/9v/4//r/+v/6//j/9v/0//T/9P/2//b/+P/4//r/+v/8//z//P/4//b/9P/y//D/8P/y//L/9P/2//j/+v/4//b/8v/w/+7/7P/s/+7/8P/0//j/+v/8//z//P/8//j/9v/0//L/8v/0//b/+P/6//z//P/8//z//P/8//r/+v/4//b/9v/2//j/+v/8//z//v/+//z/+v/4//b/9v/0//T/9v/2//j/+v/8//z//P/8//z//v/+//7//v/8//z/+v/6//r//P/8//z//v/+/wAAAAAAAP7//P/4//b/9v/2//j/+P/4//j/+v/6//r/+v/6//r/+v/6//r/+P/4//j/+v/8//7//v/8//z/+v/4//j/9v/0//T/9P/0//T/9v/4//j/+v/6//r/+v/4//j/9v/0//T/9P/0//T/9v/2//j/+P/6//r/+v/4//j/+P/2//b/9P/0//L/8v/y//T/9P/2//b/9v/2//b/9v/2//b/+P/6//r//P/8//z/+v/6//j/+P/4//j/+P/4//r/+v/8//z//P/+//7//v/8//z/+v/6//r/+v/6//r//P/8//z//v/+//7//v/8//z/+v/6//r/+v/6//z//P/+//7/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA/v/+//z//P/8//z//P/8//z//P/8//7//v8AAAAAAAAAAAAAAAAAAP7//v/+//7//v/+//7//v/+//7//v/8//z/+v/6//r//P/8//z//P/8//z//P/6//r/+P/4//j/+P/6//r/+v/8//z//P/+//7//v/+//7//v/+//7//v/+//z//P/8//z//P/+//7//v8AAAAAAAAAAAAAAAD+//z//P/+/wAAAAACAAQAAgACAAAAAAD+//7//v8AAAAA/v/+//7//v/+//7//P/8//r/+v/4//j/+P/6//z//P/+//7//v/8//z/+v/6//j/+P/4//b/9v/2//j/+P/4//j/+v/6//r/+v/4//j/+P/4//j/+P/6//r/+v/6//z//P/8//z//P/8//z//P/8//z//P/+//7//v/8//z//P/6//r//P/8//7/AAAAAAAAAAAAAAAAAAAAAP7//v/8//z//P/8//z//P/8//z//P/+//7/AAAAAAAAAAAAAAAAAAD+//7//v/+//7/AAAAAAAAAAAAAAAAAAACAAIAAgACAAIAAgAEAAQABgAGAAYABgAGAAYABgAEAAQABAACAAIABAAEAAQABAAEAAQABAACAAIAAgACAAIAAgAEAAQABAAEAAQABAAGAAYABgAGAAYABgAGAAYABAAEAAQABAAEAAYABgAIAAgACAAIAAgABgAGAAQABAAEAAIAAgAEAAQABAAEAAQABAAEAAQAAgACAAIAAgACAAIABAAGAAgACgAKAAoACgAIAAYABAACAAAAAAACAAQABAAEAAQABAAEAAQAAgACAAAAAAAAAP7//P/8//7/AAAAAAAAAAAAAAAA/v/8//z//P/8//z//v/+/wAAAAAAAAAA/v/+//z//P/6//r/+v/8//z//v/+/wAAAAAAAAAAAAAAAAAAAAD+//7//v/+//7/AAAAAAIAAgAEAAQABAAEAAQABAACAAIAAgACAAIABAAEAAYACAAKAAoACgAKAAoACgAKAAoADAAMAAwADAAMAAwACgAKAAoACgAKAAoACgAKAAoACgAKAAoACAAIAAgACAAKAAoADAAMAAoACgAKAAoADAAMAA4ADgAOAAwADAAKAAoACgAKAAgACAAIAAgACAAKAAoADAAMAAwADgAOAA4ADgAOAAwADAAKAAoACgAKAAwADAAMAA4ADgAOAA4ADAAMAAwADAAMAAwADAAOAA4AEAAQABIAEAAQABAADgAOAAwADAAOAA4AEAASABIAFAAUABQAEgAQAA4ADgAMAAwADAAMAA4ADgAQABAAEAAQAA4ADAAMAAoACgAMAAwADAAOAA4ADgAOAA4ADgAOAA4ADgAMAAwACgAKAAoACgAKAAoADAAMAAwADAAMAAwACgAIAAgACAAIAAgABgAGAAYABgAGAAYABgAGAAYABgAEAAQABAAEAAIAAgACAAIAAgAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIABAAEAAQABAAGAAYABgAGAAYABgAGAAQABAAEAAIAAgACAAIAAgACAAQABAAGAAYABgAGAAYACAAIAAgACAAIAAgACAAIAAgACgAKAAgACAAIAAgABgAGAAYABgAIAAgACAAKAAoACAAIAAgABgAGAAYABgAIAAgACAAIAAgACAAGAAYABgAGAAYABgAGAAYABgAGAAYACAAIAAgACAAIAAgACAAIAAgACAAIAAYABgAEAAQABAAEAAYABgAGAAYABgAGAAYABAACAAIAAAAAAAIAAgACAAIABAAEAAQAAgACAAIAAgACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+/wAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgAEAAQABAAEAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAAAAAAIAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAACAAIAAgACAAIAAAAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAP7//v/+//7//v/+//7//v/+/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP7//v/+//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//z/+v/6//r/+v/6//r/+v/6//r/+v/6//r//P/8//7//v/+//7//v/+//z//P/8//z//P/8//z//P/8//z/+v/6//r/+f/5//n/+v/6//r//P/8//z//P/8//z/+v/6//r/+f/5//n/+v/6//r/+v/6//n/+f/5//n/+f/5//n/9//3//f/9//3//f/9//3//f/9f/1//X/8//z//P/8//x//H/8f/x//H/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8P/w//D/8v/y//L/8v/y//L/8v/y//L/8P/w//D/8P/w//L/8v/y//L/8v/y//L/8v/z//P/8//y//L/8v/y//L/8v/y//P/9f/1//f/9//3//f/9//3//f/9f/1//X/9f/1//X/9f/3//f/+f/5//n/+f/5//n/+f/5//n/9//3//f/9//3//n/+f/5//f/9//3//n/+f/5//v/+//7//z//P/8//z//P/8//z//P/8//z//P/8//z//P/8//7//v/+//7//v/+//7/AAAAAAAA/v/+//7//v/+//7//v/+//7//v/+//7/AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD+//7//v/+//7//v/+/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP7//v/9//3//f/9//3//f/9//3//f/+//7//v/9//3//f/9//3//f/9//3//v/9//3//f/9//3/+//7//v/+//7//v/+//7//v//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/+//7//v/+//7//v8AAAAAAAAAAAAAAAAAAAAAAAAAAAAA/v/+//7//v/+/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAAAAAAAAAIAAgACAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwACAAIAAgACAAIAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMABQADAAMAAwADAAIAAgACAAAAAAAAAAAAAAACAAIAAgACAAIAAgACAAIAAgACAAIAAAAAAAIAAgACAAIAAgADAAMAAwADAAMAAgACAAIAAwADAAMAAwADAAIAAgACAAIAAgACAAAAAgACAAIAAgACAAIAAwADAAMAAwADAAMAAwADAAMAAwACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAAAAgACAAIAAgACAAIAAgADAAMAAgACAAIAAgACAAAAAAAAAAAAAAAAAAAAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAgACAAIAAgACAAAAAAAAAAAAAgACAAIAAgADAAMAAwADAAIAAgABAAEAAQABAAMAAwADAAMAAwADAAMAAwAEAAQABAAEAAYABgAGAAYABgAGAAcABwAGAAYABgAGAAYABgAGAAQABAAEAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABgAGAAYABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAMAAwADAAMAAwADAAMAAwADAAQABAAEAAQABAADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAMAAwADAAMAAwADAAMAAwABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwAEAAQAAwADAAMAAwADAAMAAwABAAEAAQADAAMAAwADAAMAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP///////////////////////////v///////////////////////////////////////////////////////v/+//7//v/+//7//v/+//7//v/+//z//P/8//z//P/8//z//P/8//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/////////////////////////////////////////////////+//7//v/+//7//v///////////////////////////////////////////////////////v/+//7//////////////////////////////////v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//3//f/9//3//v/+//7//v/+//7//v/+//7//v/+//7//f/9//3//f/9//3//f/9//3//v/+//7//v/+//7//v/+//7//v/+//7//v/+/////////////////////v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//3//f/9//7//v/+//3//f/9//3//f/9//3//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//////////7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//////////////////////////////////////////////////////////////////////////////////////////7//v/+//7//v/+//////////////////////////////////////////////////////////////////////////////////////////////////7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v//////////////////////////////////////////////////////////////////////AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAIAAgACAAIAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'),c=>c.charCodeAt(0));
   walletAudioSample=ctx.decodeAudioData(bytes.buffer).catch(err=>{walletAudioSample=null;throw err;});
  }
  Promise.all([ready,walletAudioSample]).then(([,sample])=>{
   if(serial!==walletAudioSerial||ctx.state!=='running'||document.hidden||!walletSoundsEnabled())return;
   const t=ctx.currentTime;
   if(walletAudioVoice){const prior=walletAudioVoice;prior.gain.gain.cancelScheduledValues(t);prior.gain.gain.setTargetAtTime(0,t,.005);try{prior.source.stop(t+.02);}catch{}}
   const source=ctx.createBufferSource(),gain=ctx.createGain();
   source.buffer=sample;gain.gain.value=.35;source.connect(gain);gain.connect(ctx.destination);
   const voice={source,gain};walletAudioVoice=voice;
   source.onended=()=>{source.disconnect();gain.disconnect();if(walletAudioVoice===voice)walletAudioVoice=null;};source.start();
  }).catch(()=>{});
 }catch{/* Sound never blocks the action. */}
}
function walletFilterIcon(key){
 const icons={all:'users-round',paid:'circle-check',held:'circle-pause',temporaryClosed:'clock',corrections:'file-pen-line',noServices:'layers'};
 if(key!=='permanentClosed')return approvedIcon(icons[key]||'layers');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.7');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');
 const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d','M3 4h18v5H3z M5 9v11h14V9 M10 13h4');svg.append(p);
 const box=el('span','','approved-icon');box.append(svg);return box;
}
// Keep modal styling and native top layer intact until the dismiss animation finishes.
function walletDismissTools(dialog,immediate=false){
 if(!dialog?.open)return;
 if(immediate||r3fReducedMotionMQ.matches){
  clearTimeout(dialog.walletCloseTimer);dialog.walletCloseTimer=null;dialog.close();dialog.classList.remove('wallet-v6-closing');return;
 }
 if(dialog.classList.contains('wallet-v6-closing'))return;
 dialog.classList.add('wallet-v6-closing');
 dialog.walletCloseTimer=setTimeout(()=>{dialog.walletCloseTimer=null;if(dialog.open)dialog.close();dialog.classList.remove('wallet-v6-closing');},180);
}
function walletCloseTools(from,immediate=false){
 const dialog=from?.closest?.('dialog.wallet-v5-tools-dialog');
 if(dialog?.open)walletDismissTools(dialog,immediate);
 const details=from?.closest?.('details.wallet-v3-tools');if(details)details.open=false;
}
function walletToolsDialog(trigger){
 const dialog=el('dialog','','wallet-v5-tools-dialog'),title=el('h2','More & Filters','wallet-v5-tools-title'),close=el('button','×','wallet-v5-tools-close'),head=el('div','','wallet-v5-tools-head'),items=el('div','','wallet-v3-tool-items wallet-v5-tool-grid');
 title.id='walletToolsModalTitle';dialog.setAttribute('aria-labelledby',title.id);close.type='button';close.setAttribute('aria-label','Close More & Filters');
 close.onclick=()=>{walletDismissTools(dialog);};head.append(title,close);dialog.append(head,items);
 trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-expanded','false');
 trigger.onclick=e=>{if(!dialog.open){dialog.classList.remove('wallet-v6-closing');dialog.showModal();trigger.setAttribute('aria-expanded','true');}};
 dialog.addEventListener('close',()=>{if(!dialog.open){clearTimeout(dialog.walletCloseTimer);dialog.walletCloseTimer=null;dialog.classList.remove('wallet-v6-closing');trigger.setAttribute('aria-expanded','false');}});
 dialog.addEventListener('cancel',e=>{e.preventDefault();walletDismissTools(dialog);});
 dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){walletDismissTools(dialog);}});
 // Filters execute their own handler before animated close; navigation actions must close first.
 items.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.disabled&&b.type!=='submit'&&!b.matches('[data-filter]'))walletDismissTools(dialog,true);},true);
 items.addEventListener('submit',()=>walletDismissTools(dialog,true),true);
 return {dialog,items};
}
async function openWalletDetail(id){
 const state=navCopy(viewState),key='payment-sub:wallet:'+id;
 const [p,ws]=await r3fPrepare(async sig=>{
  const p=await r3fReadProject(state.view,id,sig);
  if(p?.id!==id)throw Error('Project unavailable.');
  let ws=null;
  if(!accountView&&privileged()&&p.customer?.id)try{ws=(await api('r5',{op:'customer_workspace',data:{customer_id:p.customer.id}},sig)).result;}catch(e){sig?.throwIfAborted();}
  return [p,ws];
 });
 navEnter(key,()=>{viewState=navCopy(state);return openWalletDetail(id);});show('core');r3fReadyRead();
 const root=$('coreBody'),m=swListPaymentData(p),tone=walletDisplayTone(m),group=m?.groups.find(g=>g.scope==='PRIMARY'&&g.recurring)||m?.groups[0];
 const screen=el('section','','wallet-detail'),head=el('div','','wallet-detail-head');
 const back=readButton('‹ Back',navBack);head.append(back,el('strong','Customer Detail'));
 if(!accountView&&privileged()&&!auditMode&&window.daR4Panel?.openUnifiedCorrections&&p.customer?.id){
  const corrections=el('button','Corrections');corrections.type='button';corrections.onclick=()=>void window.daR4Panel.openUnifiedCorrections(p.customer.id,()=>openWalletDetail(id));head.append(corrections);
 }
 const hero=readButton('',()=>openDetail(id,false,'overview'));hero.className='wallet-detail-hero';hero.dataset.walletTone=tone;hero.setAttribute('aria-label','Open full customer workspace: '+p.customer.display_name);
 const stateLabel=walletLabels[tone];
 hero.append(el('small',p.customer.display_name+' · '+textOrDash(p.short_code||p.project_code)+' · '+stateLabel),el('h2',p.customer.business_name||p.customer.display_name),el('strong',m?.remaining==null?'Balance unavailable':money(m.remaining/100)+' Total Pending Payment'),el('span','›','wallet-open-caption'));
 const metrics=el('div','','wallet-detail-metrics');
 for(const [label,value] of [[group?(group.recurring?'Month '+group.number+' Fee':'One-time Fee'):'Current billing',group?money(group.fee):'—'],[group?.recurring?'Current Month Due':'Current Balance Due',group?money(group.balance):'—'],['Next Payment Date',m?.held?'On hold':group?walletShortDate(group.nextDue):'—'],['Total Pending Payment',m?.remaining==null?'—':money(m.remaining/100)]]){
  const cell=el('div','','wallet-detail-cell');if(label==='Current Month Due'||label==='Current Balance Due')cell.dataset.walletTone=tone;cell.append(el('small',label),el('strong',value));metrics.append(cell);
 }
 screen.append(head,hero,metrics,el('h3','RECENT RECEIPTS','wallet-recent-heading'));
 const receipts=Array.isArray(ws?.receipts)?ws.receipts:null;
 const recent=receipts?.filter(r=>(r.canonical?.verification_state||r.verification_state)==='VERIFIED').sort((a,b)=>String(b.canonical?.received_date||b.received_date||'').localeCompare(String(a.canonical?.received_date||a.received_date||''))).slice(0,3);
 if(recent?.length)for(const r of recent){
  const c=r.canonical||r,d=r.details||{},row=el('div','','wallet-receipt'),copy=el('div');
  const receiptTitle=el('strong',(d.payment_method||'Payment')+' · '+walletShortDate(c.received_date,true));receiptTitle.title=dpLabel(c.received_date);copy.append(receiptTitle,el('small',[d.transaction_ref||c.reference,'Verified'].filter(Boolean).join(' · ')));
  row.append(copy,el('span',walletReceiptMoney(c.canonical_amount),'wallet-receipt-amount'));screen.append(row);
 }else screen.append(el('p',receipts?'No verified receipts.':'Receipt history unavailable. Open Payments to review.','muted'));
 if(!accountView&&privileged()&&editable()){
  const add=el('button','+ Add Payment','wallet-add');add.type='button';add.onclick=()=>{if(window.daR4Panel?.openUnifiedPaymentEntry&&p.customer?.id)void window.daR4Panel.openUnifiedPaymentEntry(p,()=>openWalletDetail(id));else void runRead(()=>openDetail(id,false,'payments'),add);};screen.append(add);
 }
 replaceTableContent(root,screen);
}
function r532PaymentFilters({jobs,filters,list,status,valid,scopeValid,getGeneration,readCorrection,correctionAllowed,remember}){
 let version=0,correctionRead=null,selectedKey=null;
 function paint(key,transition=false){
  let matches=0,unknown=0;
  for(const j of walletSortedJobs(jobs,key)){
   const value=walletMatches(j,key);
   walletPaintRow(j,key);if(typeof list.append==='function')list.append(j.card);
   j.card.hidden=value!==true;
   j.card.classList.toggle('ap2-corrections',key==='corrections'&&value===true);
   if(value===true)matches++;if(value==null)unknown++;
  }
  list.hidden=false;
  walletRefreshDeck(jobs,filters);
  const label=status.parentElement?.querySelector('.wallet-v3-label');if(label)label.textContent=(walletFilterNames[key]||'Customers');
  status.textContent=!matches?(unknown?'No confirmed matching customers':'No matching customers'):'';status.hidden=matches>0;
  // The same compositor transition as the Customer Details tabs; never replay on initial hydration.
  if(transition&&matches&&typeof list.animate==='function'&&!r3fReducedMotionMQ.matches)list.animate([{opacity:.72,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:180,easing:'ease-out'});
 }
 return async function applyFilter(key,event){
  if(!valid()||![...filters.querySelectorAll('button[data-filter]')].some(f=>f.dataset.filter===key)||(key==='corrections'&&!correctionAllowed()))return;
  const transition=selectedKey!==null&&selectedKey!==key;const motion=walletCardMotion(selectedKey,key);selectedKey=key;
  const v=++version;correctionRead?.abort();correctionRead=null;
  remember(key);
  const label=status.parentElement?.querySelector('.wallet-v3-label');if(label)label.textContent=(walletFilterNames[key]||'Customers');
  for(const f of filters.querySelectorAll('button[data-filter]'))f.setAttribute('aria-pressed',String(f.dataset.filter===key));
  walletSound(event,motion);
  if(key!=='corrections'){paint(key,transition);return;}
  const controller=new AbortController(),generation=getGeneration();correctionRead=controller;
  // Hide the old records while the authorized correction read is in progress.
  list.hidden=true;status.hidden=false;status.textContent='Checking authorized correction history…';
  for(const j of jobs){j.card.hidden=true;j.corrections=null;}
  let i=0;
  const alive=()=>scopeValid()&&generation===getGeneration()&&v===version&&!controller.signal.aborted;
  const read=async()=>{while(alive()&&i<jobs.length){
   const j=jobs[i++];try{
    const result=await readCorrection(j.id,controller.signal);
    if(alive())j.corrections=Array.isArray(result)?result.some(c=>c.state==='PENDING'):null;
   }catch{if(alive())j.corrections=null;}
  }};
  await Promise.all(Array.from({length:Math.min(3,jobs.length)},read));
  if(alive()){correctionRead=null;paint(key,transition);}
  else if(scopeValid()&&v===version&&!controller.signal.aborted){
   // An authorization/cache invalidation must not leave a permanent loading state or show stale corrections.
   correctionRead=null;for(const j of jobs)j.corrections=null;
   paint(key);
  }
 };
}
async function drawList(loadOptions=false){
 const state=navCopy(viewState);
 const [result,options]=await r3fPrepare(sig=>Promise.all([state.view==='payment'?readProjectPages(state.view,state.search,state.kind||null,sig):core('list',{view:state.view,search:state.search,kind:state.kind||null,offset:state.offset},sig),loadOptions?core('options',{},sig):Promise.resolve(registry)]));
 const rows=state.view==='payment'?result.rows:result;
 navEnter('list:'+state.view+':'+(state.kind||''),async()=>{viewState=navCopy(state);await drawList(true);});show('core');r3fReadyRead();
 const root=$('coreBody');
 const liveTone=({live:'sapphire',google_live:'gold'})[state.view];
 const title=el('h1',state.label);
 replaceTableContent(root,el('p','CORE WORKSPACE · STAGING','eyebrow'),liveTone?da157.grid('da157 da1571-exact',da157.grid('d-platform-banner d-'+liveTone,title)):title);
 if(state.view==='payment')ap2Screen(root,5);else if(state.view==='major'||state.kind==='major')ap2Screen(root,8);
 const toolbar=el('div','','da157 d-toolbar');let deletedAction=null;
 toolbar.append(button('Refresh',drawList));
 form(toolbar,[['search','Search customer / business / mobile / project',state.search]],'Search',async d=>{viewState.search=d.search;viewState.offset=0;await drawList();},true);
 if(editable()&&privileged()&&state.view==='payment')toolbar.append(readButton('Deleted',()=>r3dDeleted(navBack)),button('New customer / project',()=>drawIntake()));
 toolbar.classList.add('approved-search-toolbar');ap2Add(toolbar,'controls');
 if(state.view==='payment'||state.view==='major'||state.kind==='major'){
  const refresh=toolbar.querySelector(':scope > button'),eyebrow=root.querySelector(':scope > .eyebrow');
  const context=ap2(state.view==='payment'?'div':'small','',eyebrow?.textContent?'Core Workspace · Staging':'');eyebrow?.remove();
  if(state.view==='payment'){toolbar.className='wallet-v3-detached-tools';}
  else ap2ReferenceHeader(root,'monitor',{context,refresh});
 }
 ap2Search(toolbar);
 let walletHistory=null,walletTools=null;
 if(state.view==='payment'){
  const search=toolbar.querySelector('input[type=search]');if(search)search.placeholder='Search customer or ID';
  deletedAction=r535PaymentToolbar(toolbar);
  const actions=toolbar.querySelector('.r535-actions'),create=actions?.querySelector('.r535-new'),refresh=toolbar.querySelector(':scope > button');
  walletHistory=el('section','','wallet-v3-history');walletHistory.dataset.walletComplete=String(result.complete===true);walletHistory.dataset.walletSearch=String(!!state.search);
  const head=el('div','','wallet-v3-header'),tools=el('button','More','wallet-v5-tools-trigger');tools.type='button';
  const modal=walletToolsDialog(tools);walletTools=modal.items;head.append(title,tools);walletHistory.append(modal.dialog);
  if(create){create.className='wallet-v3-new';create.replaceChildren(el('span','+ New'));create.setAttribute('aria-label','New Customer / Project');head.append(create);}
  if(refresh){refresh.className='wallet-v7-refresh-hook';refresh.hidden=true;walletHistory.append(refresh);} // retain original refresh hook outside More; global navigation uses the original dock
  if(actions)for(const b of [...actions.children]){b.className='wallet-v3-tool';walletTools.append(b);}
  if(deletedAction){deletedAction.className='wallet-v3-tool r535-deleted';walletTools.append(deletedAction);deletedAction=null;}
  const searchForm=toolbar.querySelector('form');if(searchForm){const box=searchForm.querySelector('.ap2-searchbox');if(box)for(const icon of box.querySelectorAll(':scope > :not(input)'))icon.remove();walletTools.prepend(searchForm);}
  walletHistory.prepend(head);root.append(walletHistory);
 }else root.append(toolbar);
 if(state.view==='rm'&&rmOverview())root.append(r533AnalyticsEntry());
 // R5.1 Role-Scoped Service & RM Dashboards inside Primary/Major Developer & RM lists
 if(!accountView&&window.daR4Panel&&(state.view==='primary'||state.view==='major')&&me?.roles?.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV')){
  const devElig=el('div','','r4c3-dev-elig');
  root.append(devElig);
  void window.daR4Panel.mountRoleServiceDashboard?.(devElig,state,rows);
 }
 if(!accountView&&window.daR4Panel&&state.view==='rm'&&me?.roles?.includes('RM')){
  const rmDash=el('div','','r5-rm-dash');
  root.append(rmDash);
  void window.daR4Panel.mountRmDashboard?.(rmDash,state,rows);
 }
 registry=options;r3eRegistryScope=r3eScopeKey();
 if(!rows.length&&state.view!=='payment')root.append(el('p','No projects match this view.','muted'));
 else if(state.view==='payment'){
  const list=el('div','','wallet-v3-list'),jobs=[],filters=el('div','','wallet-v3-deck'),status=el('p','','wallet-v3-empty');
  const filterOptions=Object.entries(walletFilterNames);
  const correctionAllowed=()=>privileged()&&!accountView&&!auditMode&&registry?.paymentCorrectionAvailable===true;
  const activeFilter=filterOptions.some(([key])=>key===state.paymentFilter)&&(state.paymentFilter!=='corrections'||correctionAllowed())?state.paymentFilter:'overdue';
  for(const [key,label] of filterOptions){const f=el('button',label);f.type='button';f.dataset.filter=key;f.dataset.status=({held:'hold',noServices:'noservices'})[key]||key;f.classList.add('wallet-v3-filter');f.setAttribute('aria-pressed',String(key==='all'));f.disabled=true;
   if(key==='corrections'&&(!privileged()||accountView||auditMode||registry?.paymentCorrectionAvailable!==true))f.title='Requires authorized Admin payment correction access';
   if(['overdue','partialPromise','received'].includes(key)){
    f.classList.add('wallet-pass');const top=el('span','','wallet-pass-top');top.append(el('span',label),el('span','—','wallet-count'));const lower=el('span','','wallet-v9-pass-bottom');lower.append(el('strong','—','wallet-amount'),el('small',({overdue:'Due date passed',partialPromise:'Part-paid or promised',received:'All verified payments'})[key],'wallet-v9-pass-desc'));f.replaceChildren(top,lower);
   }else{f.classList.add('wallet-extra-filter');f.replaceChildren(walletFilterIcon(key),el('span',label));}
   f.onclick=e=>{e.preventDefault();e.stopPropagation();if(f.disabled)return;void applyFilter(key,e);if(f.classList.contains('wallet-extra-filter'))walletCloseTools(walletTools);};if(f.classList.contains('wallet-pass'))filters.append(f);else walletTools.append(f);
  }
  const actor=me,account=accountView,mode=auditMode,epoch=navEpoch,day=istDate();
  const scopeValid=()=>me===actor&&accountView===account&&auditMode===mode&&navEpoch===epoch&&istDate()===day;
  // Cached DOM may be mounted under an alias frame. Validate the live route + nodes, not its old object identity.
  const valid=()=>scopeValid()&&navCurrent?.key==='list:payment:'+(state.kind||'')&&root.contains(filters)&&filters.isConnected;
  const applyFilter=r532PaymentFilters({jobs,filters:walletHistory,list,status,valid,scopeValid,getGeneration:()=>da90Generation,correctionAllowed,
   remember:key=>{state.paymentFilter=key;viewState.paymentFilter=key;},
   readCorrection:async(id,signal)=>(await api('payment_correction',{op:'history',data:{id,view:state.view}},signal)).result
  });
  for(const p of rows){const job=walletCompactRow(p,state);jobs.push(job);list.append(job.card);}
  const sheet=el('section','','wallet-v3-sheet'),heading=el('div','','wallet-v3-list-head');
  heading.append(el('strong','Customers','wallet-v3-label'),status);sheet.append(heading,list);
  const deletedTool=[...walletTools.children].find(x=>x.classList.contains('r535-deleted'));if(deletedTool)walletTools.append(deletedTool);
  const scopeNote=el('small','Checking payment and closure records…','wallet-v3-scope');walletTools.append(scopeNote);
  const warning=el('small','','wallet-v4-scope-warning');warning.hidden=true;sheet.append(warning);walletHistory.append(filters,sheet);
  for(const j of jobs)j.card.hidden=true;
  status.textContent='Checking payment and closure records…';root.dataset.walletV9Loading='true';
  const controller=new AbortController(),signal=readNavigation?.signal,abort=()=>controller.abort();
  if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
  const read=privileged()&&!accountView?async(id,sig)=>(await api('r5',{op:'customer_workspace',data:{customer_id:id}},sig)).result:null;
  const stop=()=>{controller.abort();signal?.removeEventListener('abort',abort);if(root.contains(walletHistory))delete root.dataset.walletV9Loading;if(swStopPaymentReads===stop)swStopPaymentReads=null;};
  swStopPaymentReads=stop;
  const alive=()=>valid()&&!controller.signal.aborted;
  const finish=()=>{if(!alive())return;delete root.dataset.walletV9Loading;for(const f of walletHistory.querySelectorAll('button[data-filter]'))f.disabled=f.dataset.filter==='corrections'&&!correctionAllowed();void applyFilter(activeFilter);};
  void walletHydrateRecords(jobs,controller.signal,alive,read,n=>{if(alive())status.textContent='Checking records '+n+' / '+jobs.length+'…';},(id,sig)=>r3fReadProject(state.view,id,sig))
   .then(finish,()=>{if(alive()){for(const j of jobs)j.readIncomplete=true;walletDedupeReceipts(jobs);finish();}})
   .finally(()=>{signal?.removeEventListener('abort',abort);if(root.contains(walletHistory))delete root.dataset.walletV9Loading;if(swStopPaymentReads===stop)swStopPaymentReads=null;});

 }
 else if(state.view==='major'||state.kind==='major'){const list=ap2('div','results');list.append(...rows.map(ap2MajorRecord));root.append(list);}
 else if(liveTone)root.append(da157.grid('da157 da1571-exact d-records',rows.map(prismDirectory)));
 else{
  const list=el('div','','da157 da1571-exact d-project-table');root.append(list);
  table(list,['Customer Name','Business Name','Services','RM','Primary Developer','Major Developer','Service progress','Weeks','Months','Status','Open'],rows.map(p=>[
   r3fProjectButton(readButton(p.customer.display_name,()=>openDetail(p.id)),state.view,p.id),p.customer.business_name,p.services.map(s=>s.label).join(', '),
   ...projectRoles.map(([role])=>p.assignments.find(a=>a.role===role)?.name),
   swProgressSummary(p,true,false).map(([label,value])=>label+': '+textOrDash(value)).join(' · ')||'—',
   p.tracking?.weeks??p.primary?.weeks_completed,p.tracking?.months??p.primary?.months_completed,ui15ProjectBadge(p.state),r3fProjectButton(readButton('Open',()=>openDetail(p.id)),state.view,p.id)
  ]));
 }
 const page=el('div','','actions');
 if(state.view!=='payment'&&state.offset>0)page.append(readButton('Previous',async()=>{viewState.offset=Math.max(0,viewState.offset-50);await drawList();}));
 if(state.view!=='payment'&&rows.length===50)page.append(readButton('Next',async()=>{viewState.offset+=50;await drawList();}));
 if(state.view!=='payment'){page.append(el('span','Page '+(state.offset/50+1),'muted'));root.append(page);}r3fWarmProjects(state.view,state.view==='payment'?rows.slice(0,50):rows);
}
const identityFields=p=>[['name','Customer name',p?.customer.display_name,{required:true,max:120}],['business','Business',p?.customer.business_name,{max:240}],['mobile','Mobile',p?.customer.mobile,{max:40}],['email','Email',p?.customer.email,{type:'email',max:254}],['address','Address',p?.customer.address,{max:1000}],['partner','Partner name & ID',p?.legacy_partner_label,{max:240}],['billing','Monthly & One Time (display)',p?.billing_type_display,{max:120}]];
function drawIntake(){const state=navCopy(viewState);navEnter('intake',async()=>{viewState=navCopy(state);registry=await core('options');show('core');drawIntake();});const root=$('coreBody');replaceTableContent(root,el('h1','New customer'),button('Back',drawList));form(root,identityFields(null),'Create customer',async d=>{const useIntake=registry?.advanceFirstAvailable===true&&!accountView&&privileged();const p=useIntake?(await api('intake_v3',{op:'create',data:d})).result:await core('create',{...d,...(registry?.paymentV2Available?{lifecycle:true}:{})});drawDetail(p,useIntake?'payments':'overview');msg(useIntake?'Customer created. Add the first advance.':'Customer created. Add services, activate, then record advance.');});}
async function openDetail(id,loadOptions=false,tab=null){
 const state=navCopy(viewState),base='project:'+state.view+':'+(state.kind||'')+':'+id;
 tab=tab||(cpRemember.tab&&navCurrent?.key===base?cpRemember.tab:'overview');
 const key=base;
 const refreshPosition=navCurrent?.key===key&&!navRestoring?workspacePosition():null;
 const signal=readNavigation?.signal;
 // No empty shell, scroll reset or history push while the destination read is pending.
 const [detail,options]=await r3fPrepare(sig=>Promise.all([r3fReadProject(state.view,id,sig),loadOptions?core('options',{},sig):null]));
 signal?.throwIfAborted();
 if(detail?.id!==id)throw Error('Project unavailable. Refresh to retry.');
 navEnter(key,()=>{viewState=navCopy(state);return openDetail(id,true,cpRemember.tab||tab);});
 const frame=navCurrent;show('core');if(options){registry=options;r3eRegistryScope=r3eScopeKey();}
 drawDetail(detail,tab);
 if(!refreshPosition&&!navRestoring)scheduleRouteEntry(frame);
 if(refreshPosition)$('workspaceContent').scrollTop=refreshPosition.scroll;
 return true;
}
async function change(p,op,d={}){let result=await core(op,{...d,id:p.id,version:p.version,view:viewState.view});if(p.intake_v3?.enabled)result=await core('detail',{id:p.id,view:viewState.view});drawDetail(result);msg('Saved.');}
// Explicit single-assignment opt-in. Save Only is always the default.
async function saveAssignmentIntent(p,role,current,d){
 const assignee=d.assignee;
 if(d.notification_intent===undefined||d.notification_intent==='no')return change(p,'assign',{role,assignee});
 if(d.notification_intent!=='send')throw Error('Invalid assignment notification option. Refresh the project.');
 if(accountView||!editable()||!privileged()||p.state!=='OPERATIONAL'||!['PRIMARY_DEV','MAJOR_DEV'].includes(role)||!assignee||assignee===current)throw Error('Choose a different developer in your Admin workspace.');
 if(me?.assignmentEmailConfigured!==true)throw Error('Email sending is disabled. Choose Save only.');
 if(!window.confirm('Save this assignment and request emails to the eligible customer, assigned developers, RM and registered managers?'))return;
 const {result,notification}=await api('assignAndSendEmail',{confirmation:'SEND_ASSIGNMENT_EMAIL',data:{id:p.id,version:p.version,view:viewState.view,role,assignee}});
 drawDetail(result);
 if(notification?.status==='DISABLED')return msg('Assignment saved. Email sending is disabled; no email was sent.');
 if(notification?.status==='NO_CHANGE')return msg('Assignment saved. No new assignment email requested.');
 const n=notification;
 if(!n||!['PROCESSED','PARTIAL','REVIEW_REQUIRED'].includes(n.status)||!['accepted','rejected','unknown','held','unprocessed'].every(k=>Number.isSafeInteger(n[k])&&n[k]>=0))return msg('Assignment saved. Email status needs review; do not repeat the assignment to resend.');
 if(n.status==='PROCESSED'&&!n.accepted&&!n.rejected&&!n.unknown&&!n.held&&!n.unprocessed)return msg('Assignment saved. No eligible email recipients found.');
 const counts='Provider accepted: '+n.accepted+'; rejected: '+n.rejected+'; unknown: '+n.unknown+'; held: '+n.held+'; unprocessed: '+n.unprocessed+'.';
 const review=n.status!=='PROCESSED'||n.rejected||n.unknown||n.held||n.unprocessed;
 msg('Assignment saved. '+counts+' '+(review?'Review email status; do not repeat the assignment to resend.':'Accepted is not delivery confirmation.'));
}
// Compact project menu and one reusable section dialog. Existing forms and listeners are moved, not recreated.
let cpRemember={key:'',tab:'overview'};
const r3fReducedMotionMQ=window.matchMedia('(prefers-reduced-motion: reduce)');
function r3fAnimatePane(pane,reverse=false){
 if(!pane||typeof pane.animate!=='function'||r3fReducedMotionMQ.matches)return;
 cancelRouteEntry();
 for(const a of pane.getAnimations?.()||[])a.cancel();
 if(!pane.isConnected||pane.hidden)return;
 const start=reverse?'translate3d(0,-10px,0) scale(.99)':'translate3d(0,14px,0) scale(.985)';
 // Single direct GPU transform animation at opacity:1 — zero handoff flash & zero Co translucent shimmer.
 pane.style.willChange='transform';
 const anim=pane.animate([{transform:start},{transform:'translate3d(0,0,0) scale(1)'}],{duration:270,easing:'cubic-bezier(.22,1,.36,1)',fill:'none'});
 const done=()=>{pane.style.willChange='';};
 anim.onfinish=done;
 anim.oncancel=done;
}
function compactProjectWorkspace(root,studio,profileWorkspace,profile,team,p){
 const key=[me?.id||'',accountView?.user?.id||'',auditMode?'audit':'normal',viewState.view,viewState.kind||'',p.id].join('|');
 const all=[...studio.children],serviceNodes=[...profileWorkspace.children].filter(n=>n!==profile),workNodes=all.filter(n=>n!==profileWorkspace&&n!==team),payment=root.querySelector('#paymentLedger');
 // Capture existing DOM before any move; all auth conditions remain in drawDetail.

 const workspacePaymentModel=swListPaymentData(p);
 const workspaceWalletTone=viewState.view==='payment'||workspacePaymentModel?.remaining!=null?walletDisplayTone(workspacePaymentModel):null;
 const overview=el('section','','cp-overview'),panels=new Map(),titles=new Map(),paymentHost=el('div','','sw-payment-host'),sidebar=el('nav','','sw-sidebar'),content=el('div','','sw-inline-content');sidebar.setAttribute('aria-label','Project navigation');
 let active='overview';
 const baseKey='project:'+viewState.view+':'+(viewState.kind||'')+':'+p.id;
 function add(name,title,nodes){
  if(!nodes.length)return;
  const pane=el('section','','cp-pane');pane.dataset.cpPane=name;pane.id='cp-pane-'+name;pane.append(...nodes);panels.set(name,pane);titles.set(name,title);content.append(pane);
 }
 function select(name,user=false){
  if(!panels.has(name))name='overview';
  const previous=active;
  // R5 Level-Based Navigation: switching across the 7 tabs remains at Level 2 (no history push).
  active=name;cpRemember={key,tab:name};
  const curTheme=document.documentElement.dataset.da77Theme||'',nextPane=panels.get(name);
  const tabSameTheme=nextPane?._da77Theme===curTheme;
  const applyTabDOM=()=>{
   const unifiedR5=!accountView&&window.daR4Panel?.mountR5CustomerWorkspace&&p.customer?.id;
   if(payment&&(name==='payments'||previous==='payments')){if(name==='payments')panels.get('payments').append(payment);else if(!unifiedR5){paymentHost.append(payment);payment.cpHome?.();}}
   for(const b of sidebar.querySelectorAll('button[data-sw-tab]')){b.setAttribute('aria-current',b.dataset.swTab===name?'page':'false');b.classList.toggle('ap2-selected',b.dataset.swTab===name);}
   for(const [k,pane] of panels)pane.hidden=k!==name;
  };
  if(tabSameTheme&&window.da77Contrast?.withSuspended)window.da77Contrast.withSuspended(applyTabDOM);
  else {applyTabDOM();if(nextPane)nextPane._da77Theme=curTheme;}
  if(user&&previous!==name){
   if(sidebar.classList.contains('wallet-v5-project-tabs')){
    const selected=sidebar.querySelector('[aria-current="page"]');
    if(selected){const row=sidebar.getBoundingClientRect(),tab=selected.getBoundingClientRect(),pad=5;if(tab.left<row.left+pad)sidebar.scrollLeft-=row.left+pad-tab.left;else if(tab.right>row.right-pad)sidebar.scrollLeft+=tab.right-row.right+pad;}
   }
   if(navCurrent)da89RememberControls(navCurrent);r3fAnimatePane(panels.get(name),false);
  }
  else if(!user&&navRestoring&&previous!==name){r3fAnimatePane(panels.get(name),true);}
 }
 // R5 Exact 3-Row Workflow Tab Order:
 // Row 1: Overview, Customer, Payments
 // Row 2: Services, Assignments, Work progress
 // Row 3: Tracking & notes
 add('overview','Overview',[overview]);
 const contact=el('div','','d-profile cw29-customer');contact.append(...[...profile.children]);
 window.daR4Panel?.mountWorkspaceDeck?.(contact,[...contact.children].filter(n=>n.matches('.r525-cust-card')).map((n,i)=>({id:'customer-'+i,title:n.querySelector('.d-title')?.textContent||'Customer',tone:'customer',icon:n.querySelector('.d-title svg')?.cloneNode(true),nodes:[n]})));
 add('customer','Customer',[contact]);
 if(payment)add('payments','Payments',[payment]);
 else{const payFallback=el('section','','dp-planner pv2');payFallback.id='paymentLedger';payFallback.append(el('div','','pv2-body'));add('payments','Payments',[payFallback]);}
 const svcHost=el('div','','d-profile cp-services');
 if(serviceNodes.length){
  for(const node of serviceNodes){if(p.state==='OPERATIONAL'&&node.querySelector('form')){const fold=el('details','','cp-edit-service');fold.append(el('summary','Add or update service'),node);svcHost.append(fold);}else svcHost.append(node);}
 }
 add('services','Services',[svcHost]);
 add('team','Assignments',[team]);
 const tracking=[];
 for(const node of workNodes){
  for(const group of [...node.children])if(group.dataset?.cpGroup==='tracking'||group.dataset?.cpGroup==='notes')tracking.push(group);
 }
 const workHost=el('div','','r5-work-host');if(workNodes.length)workHost.append(...workNodes);add('work','Work progress',[workHost]);
 const trackHost=el('div','','r5-tracking-host');if(tracking.length)trackHost.append(...tracking);add('tracking','Tracking & notes',[trackHost]);
 // All overview values are drawn from fields already shown in the authorized detail renderer.
 const metrics=el('div','','cp-kpis');
 const metric=(label,val,sub,tone='')=>{const c=el('div','','cp-kpi '+tone);c.append(el('span',label),el('strong',textOrDash(val)),el('small',sub||''));metrics.append(c);};
 if(Array.isArray(p.periods)&&p.periods.every(x=>Number.isFinite(Number(x.expected))&&Number.isFinite(Number(x.verified_total)))){
  const m=dpModel(p.periods);
  metric('Verified receipts',money(m.total/100),'Across recorded billing periods','cp-green');
  if(pv2Enabled(p)){const v=p.payment_v2;metric('Next payment',v.held?'On hold':dpLabel(v.next_due),v.promise_date&&!v.held?'Promise '+dpLabel(v.promise_date):'','cp-amber');}else metric('Next unpaid due',m.due?money(dpBalance(m.due)/100):'—',m.due?dpLabel(m.due.due):m.undated?'Missing due date':'No dated unpaid period','cp-amber');
 }
 if(p.state==='OPERATIONAL')metric('Campaign start',dpLabel(p.primary?.campaign_start_date),'Recorded start date','cp-blue');
 metric('Active services',p.services.filter(x=>x.state==='ACTIVE').length,p.billing_type_display||'Billing','cp-rose');

 const grid=el('div','','cp-cards sw-summary-stack');
 const quick=(title,tab,rows,action)=>{
  if(!panels.has(tab))return;
  const c=el('article','','cp-card'),h=el('div','','cp-card-head'),b=el('button',action||'Open');c.dataset.cpTone=({customer:'gold',team:'rose',services:'mint',work:'blue'})[tab]||'blue';b.type='button';b.onclick=()=>run(()=>select(tab,true),b);h.append(el('h3',title),b);c.append(h);
  for(const [label,value,sub] of rows){const row=el('div','','cp-row'),v=el('div','','cp-row-value');v.append(el('strong',textOrDash(value)));if(sub)v.append(el('small',sub));row.append(el('span',label),v);c.append(row);}grid.append(c);
 };
 quick('Customer details','customer',[['Customer',p.customer.display_name],['Business',p.customer.business_name],['Partner',p.legacy_partner_label],['Mobile',p.customer.mobile],['Email',p.customer.email],['Address',p.customer.address]],editable()&&privileged()?'Edit details':'View details');
 quick('Project assignments','team',prismTeam(p).map(m=>[m.label,m.value,m.assignment?.assigned_at?stamp(m.assignment.assigned_at)+' · '+textOrDash(m.assignment.days)+' days':'']),editable()&&privileged()?'Manage':'View team');
 quick('Assigned services','services',p.services.map(s=>[s.label,money(s.agreed_amount),s.category+' · '+s.billing_type+' · '+s.state]),editable()&&privileged()?'Manage':'View');
 if(p.state==='OPERATIONAL')quick('Work progress','work',swProgressSummary(p,workNodes.some(n=>n.dataset.swProgressType==='primary'),workNodes.some(n=>n.dataset.swProgressType==='major')),'Open work');
 const main=el('div','','sw-dashboard-grid'),left=el('div','','sw-main-stack');
 if(payment){paymentHost.append(payment);left.append(paymentHost);}else left.append(metrics);
 main.append(left,grid);
 if(workspaceWalletTone){
  const m=workspacePaymentModel,g=m?.groups.find(x=>x.scope==='PRIMARY'&&x.recurring);
  if(g){const pair=el('div','','wallet-v3-overview-pair');for(const [label,value,tone] of [['Month '+g.number+' Fee',money(g.fee),null],['Current Month Due',money(g.balance),walletDisplayTone(m)]]){const cell=el('div','','wallet-detail-cell');if(tone)cell.dataset.walletTone=tone;cell.append(el('small',label),el('strong',value));pair.append(cell);}overview.append(pair);}
 }
 overview.append(main);
 if(p.state==='DRAFT')overview.append(el('p',intakeEnabled(p)?(intakeVerified(p)?'Next: save services, then activate and allocate advance.':'Next: add and verify the first advance.'):'Draft project: open Payments to set up advance-first if eligible.','muted'));
 for(const [name,title] of titles){const b=el('button',title,'sw-nav-button');approvedAddIcon(b,({overview:'layout-dashboard',customer:'user-round',payments:'wallet',services:'layers',team:'users-round',work:'activity',tracking:'notebook-pen'})[name]||'file-pen-line');b.type='button';b.dataset.swTab=name;b.setAttribute('aria-current',name==='overview'?'page':'false');b.onclick=()=>run(()=>select(name,true),b);b.classList.add('ap2-nav-item');if(name==='tracking')b.classList.add('ap2-long');sidebar.append(b);}
 sidebar.classList.add('ap2-navigation','wallet-v5-project-tabs');profileWorkspace.remove();const shell=el('div','','sw-shell');shell.append(sidebar,content);studio.replaceChildren(shell);studio.classList.add('cp-workspace','sw-workspace');
 // Compact original header, preserving its buttons and status.
 const header=el('div','','cp-project-header');for(const node of [...root.children]){if(node===studio)break;header.append(node);}root.insertBefore(header,studio);
 {
  ap2Screen(root,1);const hero=el('div','','sw-hero ap2-hero'),identity=el('div','','sw-hero-identity ap2-person'),controls=el('div','','sw-hero-actions ap2-hero-actions');
  identity.append(el('h2',p.customer.display_name,'ap2-person-name'),el('span',textOrDash(p.short_code||p.project_code)+' · '+textOrDash(p.customer.business_name),'ap2-person-sub'));const ident=ap2('div','identity');ident.append(ap2('span','avatar',ap2Initials(p.customer.display_name)),identity);hero.append(ident);const statuses=ap2('div','statuses');statuses.append(ap2('span','status',p.state));if(swLiveSuffix(p)){const live=ap2('span','status live',swLiveSuffix(p).slice(3));live.prepend(ap2Icon('radio'));statuses.append(live);}const walletTone=workspaceWalletTone;
  if(walletTone){hero.dataset.walletTone=walletTone;statuses.firstChild.textContent=p.state+' · '+walletLabels[walletTone].toUpperCase();}
  hero.append(statuses);
  if(!accountView&&privileged()&&editable()){
   const b=el('button',String(payment?.cpAddLabel||'Add Payment').replace(/^\s*\+\s*/,''),'sw-hero-add');b.type='button';
   b.onclick=()=>{
    if(window.daR4Panel?.openUnifiedPaymentEntry&&p.customer?.id)void window.daR4Panel.openUnifiedPaymentEntry(p,()=>openDetail(p.id,false,active));
    else if(payment?.cpAddPrimary)payment.cpAddPrimary();
    else select('payments',true);
   };
   b.classList.add('ap2-action','ap2-primary');b.prepend(ap2Icon('plus'));controls.append(b);
  }
  const pay=el('button','Payments','sw-hero-pay');pay.type='button';pay.onclick=()=>run(()=>select('payments',true),pay);pay.classList.add('ap2-action');pay.prepend(ap2Icon('wallet'));controls.append(pay);
  if(!accountView&&window.daR4Panel?.renderNotificationBell){const bellSlot=el('span','','r5-bell-slot ap2-glass-icon');ident.append(bellSlot);window.daR4Panel.renderNotificationBell(bellSlot);}
  hero.append(controls);
  header.querySelector('.pf-title')?.remove();header.querySelector(':scope > .muted')?.remove();header.append(hero);
 }
 if(!accountView&&window.daR4Panel&&p.customer?.id){
  window.daR4Panel.mountR5CustomerWorkspace?.({root,p,registry,servicesHost:panels.get('services'),teamHost:panels.get('team'),workHost:panels.get('work'),trackingHost:panels.get('tracking'),paymentHost:panels.get('payments'),overviewHost:overview,refreshProject:()=>openDetail(p.id,false,active)});
 }

 root.cpSelectTab=select;
 const initial=cpRemember.key===key?cpRemember.tab:'overview';select(initial);
}
// Advance-first workflow is enabled only for an explicitly enrolled owner project.
const intakeEnabled=p=>p?.intake_v3?.enabled===true;
const intakeVerified=p=>Number(p.intake_v3?.verified_total||0)>0;
const intakeEligible=p=>registry?.advanceFirstAvailable===true&&pv2Enabled(p)&&p.state==='DRAFT'&&!intakeEnabled(p)&&!p.periods?.length&&!p.assignments?.length;
async function intakeSave(p,op,data={},tab='payments'){
 const {result}=await api('intake_v3',{op,data:{...data,id:p.id,version:p.version}});
 drawDetail(result,tab);msg('Saved.');return result;
}
function renderIntakeServices(editor,p){
 const available=registry.catalog.filter(x=>!x.category||['PRIMARY','MAJOR'].includes(x.category));
 editor.append(el('p','Tick services to add or update, then enter each fee. Existing services not selected stay unchanged.','muted'));
 const f=el('form','','form-grid d-form sw-intake-form'),rows=el('div','','sw-service-choices');
 const active=(p.services||[]).filter(x=>x.state==='ACTIVE');
 const choices=[];
 for(const c of available){
  const existing=p.services.find(x=>x.service_id===c.id||x.label===c.label),category=c.category||existing?.category;
  const row=el('div','','sw-service-choice'),label=el('label','','sw-service-check'),check=el('input');check.type='checkbox';label.append(check,el('span',c.label));
  const type=control('billing_type','Billing',existing?.billing_type||(category==='MAJOR'?'ONE_TIME':'MONTHLY'),{options:category==='MAJOR'?[['ONE_TIME','One-time']]:category==='PRIMARY'?[['MONTHLY','Monthly'],['ONE_TIME','One-time setup / handover']]:[['MONTHLY','Monthly'],['ONE_TIME','One-time']]});
  const amount=control('amount','Agreed amount (₹)',existing?.agreed_amount??'',{type:'number',min:'0.01',step:'0.01'});
  const state=control('state','Service status',existing?.state||'ACTIVE',{options:[['ACTIVE','Active'],['PAUSED','Paused'],['DISCONTINUED','Discontinued']]});
  const select=type.querySelector('select'),input=amount.querySelector('input'),stateInput=state.querySelector('select');
  const update=()=>{select.disabled=input.disabled=stateInput.disabled=!check.checked;input.required=check.checked;};check.onchange=update;update();
  row.append(label,type,amount,state);rows.append(row);choices.push({c,check,select,input,stateInput});
 }
 const save=el('button','Save selected services','primary');save.type='submit';const reason=control('reason','Reason for change','',{required:true,max:1000});f.append(rows,reason,save);editor.append(f);
 f.onsubmit=e=>{e.preventDefault();run(async()=>{
  const chosen=choices.filter(x=>x.check.checked);if(!chosen.length)throw Error('Select at least one service.');
  const payload=chosen.map(x=>({service_id:x.c.id,billing_type:x.select.value,amount:Number(x.input.value),state:x.stateInput.value}));
  if(payload.some(x=>!(Number(x.amount)>0)||Math.round(Number(x.amount)*100)/100!==Number(x.amount)))throw Error('Enter positive fees (up to two decimal places).');
  const why=f.querySelector('[name=reason]').value.trim();if(!why)throw Error('Enter reason.');
  await api('r3d_services',{op:'revise',data:{id:p.id,version:p.version,services:payload,reason:why}});
  await openDetail(p.id,false,'services');msg('Services saved. Existing posted amounts and receipts retained.');
 },save);};
 if(p.state==='DRAFT'&&active.length)editor.append(button('Activate project & allocate advance',async()=>{if(!confirm('Activate the saved services and create their billing periods?'))return;await core('sync',{id:p.id,view:viewState.view,version:p.version});await openDetail(p.id,false,'payments');msg('Services activated. Allocate the verified advance.');}));
}
function drawDetail(p,tab=null){const state=navCopy(viewState),base='project:'+state.view+':'+(state.kind||'')+':'+p.id;tab=tab||'overview';navEnter(base,()=>{viewState=navCopy(state);return openDetail(p.id,true,cpRemember.tab||tab);});const root=$('coreBody');const header=el('div','','r3e-project-tools');
 const list=readButton('',async()=>{const i=navStack.findLastIndex(f=>/^(list:|pay:|payment-sub:wallet:|payment-overview$)/.test(f.key));if(i>=0)return restoreNavFrame(navStack[i],navStack.slice(0,i));return drawList();});
 const refresh=readButton('',()=>{da88Clear();da89Clear();window.daR4Panel?.clearCustomerCache?.(p.customer?.id);return openDetail(p.id,false);});refresh.dataset.refresh='true';refresh.dataset.r3eRefresh='true';
 for(const [b,label,icon] of [[list,'Back to list','r3e-list'],[refresh,'Refresh project','r3e-refresh']]){b.className='r3e-icon-button';b.setAttribute('aria-label',label);b.title=label;b.append(uiIcon(icon,'r3e-tool-icon'));}
 if(state.view==='payment'){
  header.classList.add('wallet-v4-project-tools');header.hidden=true;
  header.append(refresh); // original refresh hook, not a visible duplicate header
 }else header.append(list,el('p',p.short_code||p.project_code,'eyebrow'),refresh);
 replaceTableContent(root,header,daPearlFrost.heading('customer',p.customer.display_name,p.customer.business_name),el('p',p.state+swLiveSuffix(p),'muted'));
 if(accountView)root.append(button(auditMode?'Open full project':'Edit full project as owner',()=>exitAccountView(()=>openProjectFrom('payment','Payment History',p.id))));
 const studio=el('div','','da157 da1571-exact d-studio da1572-stack');root.append(studio);
 const profileWorkspace=el('div','','d-profile');
 studio.append(profileWorkspace);
 const profile=el('div','','r525-customer-cards');
 const mkCustCard=(tone,titleText,iconKey,headExtra=null)=>{
  const card=el('section','','r525-cust-card');card.dataset.r525Tone=tone;
  const hd=el('div','','cw29-header'),tt=el('h3','','d-title');
  tt.append(ap2Icon(iconKey),el('span',titleText));hd.append(tt);
  if(headExtra)hd.append(headExtra);
  card.append(hd);return card;
 };
 const mkCustRows=(items)=>{
  const box=el('div','','cw29-contact-rows');
  for(const [label,value,icon,extra] of items){
   const row=el('div','','cw29-contact-row'),ico=el('span','','cw29-symbol'),info=el('div','','cw29-contact-copy');
   ico.append(ap2Icon(icon));info.append(el('small',label),el('strong',textOrDash(value)));row.append(ico,info);
   if(extra)row.append(extra);
   box.append(row);
  }
  return box;
 };
 let disclosure=null,editBtn=null;
 if(editable()&&privileged()){
  const editor=el('div','');form(editor,identityFields(p),'Save details',d=>change(p,'edit',d));
  disclosure=da157.disclosure('Edit customer & billing display',editor);disclosure.classList.add('cw29-edit');
  disclosure.querySelector('summary').prepend(ap2Icon('pencil'));
  editBtn=button('Edit',()=>{disclosure.open=true;disclosure.scrollIntoView({block:'nearest'});},true);editBtn.classList.add('cw29-edit-button');editBtn.prepend(ap2Icon('pencil'));
 }
 // 1. Golden Customer Profile
 const cardProfile=mkCustCard('gold','Customer Profile','contact',editBtn);
 cardProfile.append(mkCustRows([['Customer Name',p.customer.display_name,'users-round'],['Business Name',p.customer.business_name,'building-2']]));
 cardProfile.append(mkCustRows([['Project ID',p.short_code||p.project_code,'layers'],['Project State',p.state,'settings-2']]));
 if(disclosure)cardProfile.append(disclosure);
 if(editable()&&privileged()&&viewState.view==='payment'&&!accountView){
  const del=button('Delete customer',()=>r3dDelete(p.customer,drawList));del.classList.add('cw29-delete');del.prepend(ap2Icon('trash-2'));cardProfile.append(del);
 }
 profile.append(cardProfile);
 // 2. Blue Contact Details
 const phoneValid=/^\+?[0-9][0-9 ()-]{5,20}$/.test(String(p.customer.mobile||''));
 const phoneLink=phoneValid?(()=>{const a=el('a','','cw29-call');a.href='tel:'+String(p.customer.mobile).replace(/[^0-9+]/g,'');a.setAttribute('aria-label','Call customer');a.append(ap2Icon('phone'));return a;})():null;
 const cardContact=mkCustCard('blue','Contact Details','phone');
 cardContact.append(mkCustRows([['Mobile',p.customer.mobile,'phone',phoneLink],['Email',p.customer.email,'mail'],['Address',p.customer.address,'map-pin']]));
 profile.append(cardContact);
 // 3. Green Business Information
 const cardBusiness=mkCustCard('green','Business Information','calendar-days');
 cardBusiness.append(mkCustRows([['Partner name & ID',p.legacy_partner_label,'users-round'],['Billing type',p.billing_type_display,'calendar-days']]));
 profile.append(cardBusiness);
 // 4. Blue Lead Management Source
 if(!accountView&&p.state==='OPERATIONAL'){
  const cardSource=mkCustCard('blue','Lead Management Source','layers');
  cardSource.append(mkCustRows([['Current source',swModeLabel(p.lead_mode),'layers']]));
  const srcBtn=readButton('Lead management source',()=>r3dSource(p));
  srcBtn.classList.add('cw29-setting');srcBtn.dataset.cwTone='blue';srcBtn.prepend(ap2Icon('layers'));srcBtn.append(ap2Icon('chevron-right'));
  cardSource.append(srcBtn);profile.append(cardSource);
 }
 // 5. Purple Leads Mode & 6. Golden Customer Login
 if(!accountView&&(privileged()||me.roles.includes('RM'))){
  const cardLeadsMode=mkCustCard('purple','Leads Mode','settings-2');
  cardLeadsMode.append(mkCustRows([['Active leads mode',swModeLabel(p.lead_mode),'settings-2']]));
  const lmBtn=readButton('Change leads mode',()=>swOpenCustomerSettings({project_id:p.id},()=>openDetail(p.id,true,'customer')));
  lmBtn.classList.add('cw29-setting');lmBtn.dataset.cwTone='purple';lmBtn.prepend(ap2Icon('settings-2'));lmBtn.append(ap2Icon('chevron-right'));
  cardLeadsMode.append(lmBtn);profile.append(cardLeadsMode);

  const cardLogin=mkCustCard('gold','Customer Login','user-round');
  cardLogin.append(mkCustRows([['Portal access',p.customer.email||'Configured via portal settings','user-round']]));
  const loginBtn=readButton('Customer login & leads mode',()=>swOpenCustomerSettings({project_id:p.id},()=>openDetail(p.id,true,'customer')));
  loginBtn.classList.add('cw29-setting');loginBtn.dataset.cwTone='gold';loginBtn.prepend(ap2Icon('user-round'));loginBtn.append(ap2Icon('chevron-right'));
  cardLogin.append(loginBtn);profile.append(cardLogin);
 }
 const serviceTable=el('div','','d-service-table');
 profileWorkspace.append(profile,da157.panel('Assigned Services','mint',serviceTable));
 table(serviceTable,['Service','Category','Billing','Agreed amount','State'],p.services.map(s=>[
  s.label,s.category==='PRIMARY'?el('span',s.category,'d-primary-service'):s.category,s.billing_type,money(s.agreed_amount),
  s.state==='ACTIVE'?ui15Badge(s.state,'green'):s.state
 ]));
 if(editable()&&privileged()&&!(pv2Enabled(p)&&accountView)){
  const editor=da157.panel('Add or Update Service','violet',[]);
  editor.classList.add('sw-service-editor');
  if(pv2Enabled(p)&&p.state==='OPERATIONAL'){editor.append(el('p','Monthly fee changes apply to the next unposted month. One-time balances require an explicit adjustment.','muted'));renderIntakeServices(editor,p);}
  else if(viewState.view==='payment'&&(intakeEnabled(p)||intakeEligible(p))){
   if(!intakeEnabled(p))editor.append(el('p','Start advance-first payment setup before adding more services.','muted'),button('Set up first advance',()=>intakeSave(p,'enroll')));
   else if(!intakeVerified(p))editor.append(el('p','Verify the advance first.','muted'),button('Open Payments',()=>root.cpSelectTab?.('payments',true)));
   else renderIntakeServices(editor,p);
  }else{
  form(editor,[['service_id','Add or update existing service','',{required:true,options:[['','Select service'],...registry.catalog.map(x=>[x.id,x.label])]}],['billing_type','Billing type','MONTHLY',{options:['MONTHLY','ONE_TIME','YEARLY','OTHER'].map(x=>[x,x])}],['amount','Agreed amount (₹)','',{type:'number',step:'0.01'}]],'Save service',d=>change(p,'service',d)).classList.add('d-form','d-service-form');
  if(p.state==='DRAFT')editor.append(button('Sync to Monthly Primary Projects',()=>change(p,'sync')));
  else editor.append(el('p','Synced — same project, no duplicate.','muted'));
  }
  profileWorkspace.append(editor);
 }
 const useR5Panel=!accountView&&window.daR4Panel&&p.customer?.id;
 const team=useR5Panel
  ?da157.panel('Assignments','neutral',[el('div','Loading service-wise assignments…','r5-assignments-host muted')])
  :da157.panel('Project Assignments','neutral',da157.grid('d-team',prismTeam(p).map(member=>{
   const a=member.assignment;
   return da157.teamCard({...member,details:[
    da157.metric('Assigned at (IST)',stamp(a?.assigned_at)),da157.metric('Total days',a?.days),
    da157.metric('Account status',ui15AccountBadge(a?.state))
   ]});
  })));
 if(!useR5Panel&&editable()&&privileged()&&(!pv2Enabled(p)||!accountView)){
  const manage=el('div','','d-assignment-forms');
  if(pv2Enabled(p)&&!['PRIMARY','MAJOR'].some(scope=>pv2HasAdvance(p,scope)))manage.append(el('p','Verify a positive advance before assigning your team.','muted'));
  for(const [role] of projectRoles){
   if(!r3dRoleRelevant(p,role))continue;
   if(p.state!=='OPERATIONAL'&&role!=='RM')continue;
   if(pv2Enabled(p)&&!(role==='RM'?['PRIMARY','MAJOR'].some(scope=>pv2HasAdvance(p,scope)):pv2HasAdvance(p,role==='PRIMARY_DEV'?'PRIMARY':'MAJOR')))continue;
   const a=p.assignments.find(x=>x.role===role),options=[['','Unassigned'],...registry.assignees.filter(x=>x.role===role&&!x.suspended).map(x=>[x.id,x.name])];
   if(a&&!options.some(x=>x[0]===a.id))options.push([a.id,a.name+' (current, unavailable)']);
   const fields=[['assignee',role,a?.id??'',{options}]];
   if(!accountView&&!pv2Enabled(p)&&p.state==='OPERATIONAL'&&['PRIMARY_DEV','MAJOR_DEV'].includes(role))fields.push(['notification_intent','Assignment notification','no',{options:[['no','Save only'],['send',me?.assignmentEmailConfigured===true?'Save & Send Email':'Save & Send Email (disabled)']]}]);
   const assignmentForm=form(manage,fields,'Save '+role+' assignment',d=>saveAssignmentIntent(p,role,a?.id??'',d));
   assignmentForm.classList.add('d-form');
   const sendOption=assignmentForm.querySelector('select[name=notification_intent] option[value=send]');
   if(sendOption&&me?.assignmentEmailConfigured!==true)sendOption.disabled=true;
  }
  team.append(da157.disclosure('Manage Project Assignments',manage));
 }
 studio.append(team);
 if(p.state==='OPERATIONAL'){
  if(p.services.some(s=>s.state==='ACTIVE'&&s.category==='PRIMARY')&&(privileged()||viewState.view==='primary'||viewState.view==='rm'||['live','google_live','monthly','payment'].includes(viewState.view))){
   const prog=section(studio,'Primary Projects — Work Progress');prog.dataset.swProgressType='primary';prog.append(da157.grid('d-work-identity',da157.identity('Primary Project',p.short_code||p.project_code,'mint','primary')));
   renderFields(prog,p,p.primary||{},swProgressRows(p,'primary'),'primary');
  }
  if(swProgressRows(p,'major').length&&(privileged()||viewState.view==='major'||viewState.view==='rm'||['live','google_live'].includes(viewState.view))){
   const major=section(studio,'Major Projects — Work Progress');major.dataset.swProgressType='major';major.append(da157.grid('d-work-identity',da157.identity('Major Project',p.short_code||p.project_code,'rose','major')));
   renderFields(major,p,p.major||{},swProgressRows(p,'major'),'major');
  }
 }
 if(Array.isArray(p.periods))renderV2Payments(root,p);
 cpRemember={key:[me?.id||'',accountView?.user?.id||'',auditMode?'audit':'normal',viewState.view,viewState.kind||'',p.id].join('|'),tab};compactProjectWorkspace(root,studio,profileWorkspace,profile,team,p);if(navCurrent){navCurrent.da90ReadGeneration=da90Generation;navCurrent.da89Ready=true;da89RememberControls(navCurrent);}}
const primaryFields=[['google_status','Google Ads Work Progress','google_status_at'],['google_video_url','Google Ads Video Drive Link'],['google_approval','Google Creative Approval','google_approval_at'],['meta_status','Meta Ads Work Progress','meta_status_at'],['meta_video_url','Meta Ads Video Drive Link'],['meta_approval','Meta Creative Approval','meta_approval_at'],['developer_note','Extra Notes — Developer Section','developer_note_at'],['rm_note','Extra Notes — RM Section','rm_note_at'],['campaign_start_date','Campaign Starting Date'],['leads_sheet_url','Customer Leads Sheet'],['report_sheet_url','Customer Report Sheet'],['weeks_completed','Weeks Completed','weeks_updated_at'],['months_completed','Months Completed','months_updated_at']];
const majorFields=[['website_status','Website Progress','website_status_at'],['whatsapp_status','WhatsApp API Progress','whatsapp_status_at'],['crm_status','CRM Progress','crm_status_at'],['app_status','App Development Progress','app_status_at'],['seo_status','SEO Progress','seo_status_at'],['website_url','Website URL']];
function renderFields(parent,p,values,defs,type){
 const groups=new Map();
 for(const [k,label,time] of defs){
  if(k==='leads_sheet_url'&&p.lead_mode!=='GOOGLE_SHEET')continue;
  if(k==='report_sheet_url'&&p.report_mode!=='EXTERNAL_SHEET')continue;
  const val=k==='weeks_completed'?p.tracking?.weeks:k==='months_completed'?p.tracking?.months:k==='report_sheet_url'?p.report_url:k==='leads_sheet_url'?p.lead_url:values[k],isStatus=k.endsWith('_status')||k.endsWith('_approval');
  const workspace=type==='major'?[({website:'Website',whatsapp:'WhatsApp API',crm:'CRM',app:'App Development',seo:'SEO'})[k.split('_')[0]]+' Workspace','rose']:
   k.startsWith('google_')?['Google Ads Workspace','gold']:
   k.startsWith('meta_')?['Meta Ads Workspace','sapphire']:
   ['developer_note','rm_note'].includes(k)?['Project Notes & Coordination','violet']:['Project Tracking','mint'];
  let update,notice;
  let edit=privileged()||(viewState.view==='primary'&&type==='primary'&&!['rm_note','leads_sheet_url','report_sheet_url'].includes(k))||(viewState.view==='major'&&type==='major')||(viewState.view==='rm'&&viewState.kind!=='major'&&k==='rm_note');if(pv2Enabled(p)&&(accountView||k==='campaign_start_date')){edit=false;notice=k==='campaign_start_date'?'Recorded automatically when campaign goes Live.':'Use the actual login for V2 progress.';}if(['leads_sheet_url','report_sheet_url'].includes(k)){edit=false;notice='Manage links under Customer → Lead management source.';}if(['weeks_completed','months_completed'].includes(k)){edit=false;notice='Calculated from recorded Live, hold, restart and billing dates. Missing history is not estimated.';}const choices=registry.dropdowns.filter(x=>x.field_group===k);if(isStatus&&!choices.length){edit=false;notice='Dropdown validation pending.';}if(editable()&&edit){let opts={max:3000};if(isStatus){let allowed=choices;if(!privileged()&&k.endsWith('_approval'))allowed=choices.filter(x=>x.label==='WANT REVIEW');if(pv2Enabled(p)&&(p.payment_v2.first_live_allowed===false||p.services.some(s=>s.state==='ACTIVE'&&s.billing_type==='ONE_TIME'&&s.label===(k==='meta_status'?'Meta Ads':'Google Ads')))&&['meta_status','google_status'].includes(k)){allowed=allowed.filter(x=>!['META ADS IS LIVE','GOOGLE ADS IS LIVE'].includes(x.label));notice='Live requires full first payment or Admin approval.';}opts={options:[['','Select / clear'],...allowed.map(x=>[x.label,x.label])],required:!privileged()&&k.endsWith('_approval')};if(opts.required)opts.options[0]=['','Select WANT REVIEW'];}else if(k.endsWith('_completed'))opts={type:'number'};else if(k==='campaign_start_date')opts={type:'date'};else if(k.endsWith('_url'))opts={type:'url',max:3000};else opts={multiline:true,max:3000};const init=['developer_note','rm_note'].includes(k)?'':isStatus&&!opts.options.some(x=>x[0]===val)?'':val;update=form(el('div',''),[['value','Update',init,opts]],'Save',d=>change(p,'progress',{field:k,value:d.value}));}
  const current=isStatus?statusNode(k,val):textOrDash(val);
  if(!groups.has(workspace[0]))groups.set(workspace[0],{tone:workspace[1],rows:[]});
  const row=el('div','','sw-progress-row'),copy=el('div','','sw-progress-copy');
  copy.append(el('small',label),typeof current==='string'?el('strong',current):current);if(time&&values[time])copy.append(el('small',stamp(values[time]),'sw-progress-time'));if(notice)copy.append(el('small',notice,'sw-progress-time'));row.append(copy);
  if(update){const fold=el('details','','sw-progress-edit');const summary=el('summary',['developer_note','rm_note'].includes(k)?'Add note':'Edit');summary.prepend(ap2Icon('pencil'));const cancel=el('button','Cancel');cancel.type='button';cancel.onclick=()=>{update.reset();fold.open=false;};cancel.classList.add('r530-cancel-edit');update.append(cancel);fold.append(summary,update);fold.addEventListener('toggle',()=>{if(fold.open){for(const other of parent.querySelectorAll('.sw-progress-edit[open]'))if(other!==fold)other.open=false;}});row.append(fold);}
  if(['developer_note','rm_note'].includes(k)){const history=(p.note_history||[]).filter(x=>x.field===k);if(history.length){const h=el('details','','r3d-note-history');h.append(el('summary','Note history'));for(const n of history){h.append(el('small',(n.actor||'Unknown staff')+' · '+(n.roles||[]).join(' / ')+' · '+stamp(n.created_at),'sw-progress-time'),el('p',n.note||'—'));}copy.append(h);}}
  groups.get(workspace[0]).rows.push(row);
 }
 for(const [title,{tone,rows}] of groups){const g=da157.group(title,tone,rows);if(title==='Project Tracking')g.dataset.cpGroup='tracking';if(title==='Project Notes & Coordination')g.dataset.cpGroup='notes';parent.append(g);}
}
// Compact payment view; legacy ledger below retains existing audited mutations.
const dpDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
const dpShift=(d,n)=>{if(!dpDate(d))return '';const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
const dpLabel=d=>dpDate(d)?d.slice(8)+'-'+d.slice(5,7)+'-'+d.slice(0,4):'—';
const dpCents=v=>Math.round(Number(v)*100);
const dpBalance=p=>Math.max(0,dpCents(p.expected)-dpCents(p.verified_total));
function dpModel(periods){
 const sorted=periods.slice().sort((a,b)=>(dpDate(a.due)||'9999').localeCompare(dpDate(b.due)||'9999')||Number(a.month)-Number(b.month));
 const receipts=sorted.flatMap(x=>(x.receipts||[]).filter(t=>t.verification_state==='VERIFIED'&&dpDate(t.received_date)).map(t=>({...t,period:x}))).sort((a,b)=>a.received_date.localeCompare(b.received_date));
 const paid=sorted.filter(x=>dpCents(x.expected)>0&&dpBalance(x)===0);
 return {sorted,first:receipts[0],total:sorted.reduce((s,p)=>s+dpCents(p.verified_total),0),paid:paid.length,due:sorted.find(x=>dpBalance(x)>0&&dpDate(x.due)),undated:sorted.filter(x=>dpBalance(x)>0&&!dpDate(x.due)).length};
}
function dpSchedule(d,c){if(!dpDate(d)||c.paused)return [];return [[c.before_days===null?'':dpShift(d,-c.before_days),'Before due date'],[c.on_due?d:'','Due date'],[c.after_days===null?'':dpShift(d,c.after_days),'Overdue follow-up']].filter(x=>x[0]);}
// V2: one compact panel per billing scope, with in-panel actions (no stacked dialogs).
const pv2Enabled=p=>p?.payment_v2?.enabled===true;
const pv2Period=(p,s,n)=>p.periods?.find(x=>x.scope===s&&Number(x.month)===n&&x.kind===(s==='PRIMARY'?'RECURRING':'ONE_TIME'));
const pv2HasAdvance=(p,s)=>p.periods?.some(x=>x.scope===s&&Number(x.month)===(x.kind==='RECURRING'?1:0)&&Number(x.verified_total)>0);
const pv2Admin=()=>editable()&&privileged()&&!accountView;
function pv2GroupModel(p,key){
 const [scope,kind=scope==='PRIMARY'?'RECURRING':'ONE_TIME']=key.split('|'),recurring=kind==='RECURRING',state=p.payment_v2||{};
 const periods=(p.periods||[]).filter(x=>x.scope===scope&&x.kind===kind).sort((a,b)=>Number(b.month)-Number(a.month));
 const number=recurring?(pv2Enabled(p)&&scope==='PRIMARY'?Number(state.current_month)||1:Number(periods[0]?.month)||1):0;
 const current=periods.find(x=>Number(x.month)===number);
 return {scope,kind,recurring,number,periods,current,fee:current?Number(current.expected):null,received:current?Number(current.verified_total):0,balance:current?dpBalance(current)/100:null,nextDue:pv2Enabled(p)&&scope==='PRIMARY'&&recurring?state.next_due||null:dpModel(periods).due?.due||null,promise:state.promise_date||null,held:state.held===true};
}
function pv2Keys(p){
 const keys=new Set((p.periods||[]).map(x=>x.scope+'|'+x.kind));
 if(pv2Enabled(p))for(const s of p.services||[])if(s.state==='ACTIVE'&&['PRIMARY','MAJOR'].includes(s.category))keys.add(s.category+'|'+(s.billing_type==='MONTHLY'?'RECURRING':'ONE_TIME'));
 return [...keys];
}
function pv2Reference(s){
 const raw=String(s||''),m=/^(UPI|BANK|CASH|OTHER)(?: · (.*))?$/.exec(raw);
 return m?{mode:m[1],reference:m[2]||''}:{mode:'OTHER',reference:raw};
}
function renderV2Payments(root,p){
 const sec=section(root,'Payments');sec.id='paymentLedger';sec.classList.add('dp-planner','pv2');
 const modern=pv2Enabled(p),state=p.payment_v2||{},area=el('div','','pv2-body');sec.append(area);
 const admin=pv2Admin(),rm=editable()&&!accountView&&viewState.view==='rm'&&me.roles.includes('RM')&&p.assignments?.some(a=>a.role==='RM'&&a.id===me.id);
 const scopes=pv2Keys(p),correctionAvailable=registry?.paymentCorrectionAvailable===true;
 let subpageSequence=0;
 const go=(title,render)=>{
  root.cpSelectTab?.('payments',true);
  const parent=navCurrent,route='payment-sub:'+p.id+':'+(++subpageSequence)+':'+title;
  da89Save();
  navEnter(route,async()=>{await openDetail(p.id,true,'payments');});
  if(parent?.da90ReadGeneration===da90Generation)navCurrent.da90ReadGeneration=da90Generation;
  area.replaceChildren();const h=el('div','','pv2-head');const b=el('button','‹ Payments','pv2-back');b.type='button';b.onclick=()=>run(navBack,b);h.append(el('h3',title),b);area.append(h);render(area);navCurrent.da89Ready=true;da89RememberControls(navCurrent);
  if(!reducedRouteMotion.matches)area.animate([{opacity:.35,transform:'translateY(18px) scale(.965)'},{opacity:1,transform:'none'}],{duration:270,easing:'cubic-bezier(.22,1,.36,1)'});
 };
 const act=(label,fn)=>{const b=el('button',label,'pv2-action');b.type='button';b.onclick=fn;return b;};
 const save=async(op,values)=>{await core(op,{...values,id:p.id,version:p.version,view:viewState.view});await navParent(()=>openDetail(p.id,false,'payments'));msg('Saved.');};
 async function correction(op,values,reviewNow=false){
  let result;
  try{({result}=await api('payment_correction',{op,data:{...values,id:p.id,view:viewState.view,version:p.version}}));}
  catch(e){
   if(op==='request'&&String(e.message).includes('Review the existing correction first')){await correctionHistory(values.receipt_id);return;}
   if(area.isConnected){area.querySelector('.sw-error')?.remove();const error=el('p',e.message||'Payment correction failed. Refresh before retrying.','sw-error');error.setAttribute('role','alert');area.prepend(error);}throw e;
  }
  if(intakeEnabled(p))result=await core('detail',{id:p.id,view:viewState.view});
  drawDetail(result,'payments');
  if(op==='request'&&reviewNow){
   msg('Correction requested. Review the old and new entry, then confirm.');
   const ledger=root.querySelector('#paymentLedger');
   if(ledger?.cpOpenCorrections)await ledger.cpOpenCorrections(values.receipt_id);
  }else msg(op==='request'?'Payment correction saved.':'Correction review saved.');
 }
 function editReceipt(key,period,t,operation){
  const m=pv2GroupModel(p,key),r=pv2Reference(t.reference);
  go(operation==='EDIT'?'Edit payment':'Cancel payment',panel=>{
   panel.append(el('p',money(t.amount)+' · '+dpLabel(t.received_date)+' · '+t.verification_state,'pv2-sub'));
   if(t.verification_state==='VERIFIED')panel.append(el('p','Original payment remains counted until the correction is reviewed.','muted'));
   const fields=operation==='EDIT'?[['month','Payment month',period.month,{options:m.periods.map(x=>[String(x.month),m.recurring?'Month '+x.month:'One-time'])}],['amount','Amount received (₹)',t.amount,{type:'number',min:'0.01',step:'0.01',required:true}],['date','Payment date',t.received_date,{type:'date',required:true}],['mode','Payment mode',r.mode,{options:[['UPI','UPI'],['BANK','Bank transfer'],['CASH','Cash'],['OTHER','Other']]}],['reference','Transaction ID / UTR (optional)',r.reference,{max:200}]]:[];
   form(panel,[...fields,['reason','Reason for correction','',{multiline:true,max:1000,required:true}]],t.verification_state==='VERIFIED'?'Review & save':operation==='EDIT'?'Save correction':'Cancel payment',d=>{
    if(operation==='CANCEL'&&!confirm('Cancel this payment entry? Its history will remain.'))return;
    return correction('request',{...d,...(operation==='EDIT'?{month:Number(d.month),amount:Number(d.amount)}:{}),receipt_id:t.id,operation},t.verification_state==='VERIFIED');
   });
  });
 }
 function correctionHistory(focusReceipt=null){
  focusReceipt=typeof focusReceipt==='string'?focusReceipt:null;
  let loader;
  go(focusReceipt?'Confirm correction':'Payment corrections',panel=>{
   const box=el('div');panel.append(box);
   const load=async()=>{const {result}=await api('payment_correction',{op:'history',data:{id:p.id,view:viewState.view}});if(!box.isConnected)return;box.replaceChildren();const visible=focusReceipt?(result||[]).filter(c=>c.receipt_id===focusReceipt&&c.state==='PENDING'):result||[];if(!visible.length){box.append(el('p',focusReceipt?'No pending correction found for this receipt. Refresh or review its recorded history.':'No pending correction requests. Select Edit on a verified payment below.','muted'));
     for(const key of scopes){const m=pv2GroupModel(p,key);for(const period of m.periods)for(const receipt of period.receipts||[])if(receipt.verification_state==='VERIFIED'&&(!focusReceipt||receipt.id===focusReceipt)){box.append(el('small',m.scope+' · '+(m.recurring?'Month '+period.month:'Installment'),'dp-label'));receiptRow(box,key,period,receipt,admin);}}
     if(!box.querySelector('.pv2-receipt'))box.append(el('p','No verified payments available to edit.','muted'));return;}
    for(const c of visible){const item=el('section','','dp-group pv2-history'),h=el('div','','pv2-head'),before=c.before_receipt||{};
     h.append(el('h3',c.operation==='CANCEL'?'Cancel payment':'Edit payment'),ui15Badge(c.state,c.state==='APPLIED'?'green':c.state==='REJECTED'?'grey':'orange'));item.append(h);
     item.append(el('p','Original: '+money(before.amount)+' · Month '+c.before_month+' · '+dpLabel(before.received_date),'pv2-sub'),el('p',c.operation==='CANCEL'?'Requested: cancel payment':'Requested: '+money(c.new_amount)+' · Month '+c.target_month+' · '+dpLabel(c.new_date),'pv2-sub'),el('p','Original reference: '+textOrDash(before.reference),'pv2-sub'),el('p','Requested reference: '+textOrDash(c.new_reference),'pv2-sub'),el('p',c.reason),el('small',c.requested_name+' · '+c.requested_role+' · '+stamp(c.requested_at),'dp-label'));
     if(c.reviewed_name)item.append(el('small','Reviewed by '+c.reviewed_name+' · '+c.reviewed_role+' · '+stamp(c.reviewed_at),'dp-label'));
     if(c.review_reason)item.append(el('p',c.review_reason,'pv2-sub'));
     if(c.state==='PENDING'&&admin){const ctr=el('div','','pv2-controls'),check=el('input');check.type='checkbox';const label=el('label','','sw-bank-check');label.append(check,el('span','I checked the bank payment and confirm these changes.'));const confirmButton=act('Confirm & save',()=>run(()=>correction('confirm',{correction_id:c.id,confirmed:true})));confirmButton.classList.add('sw-primary');confirmButton.disabled=true;check.onchange=()=>{confirmButton.disabled=!check.checked;};item.append(label);ctr.append(confirmButton,act('Reject request',()=>go('Reject correction',w=>form(w,[['reason','Reason','',{required:true,multiline:true,max:1000}]],'Reject correction',d=>correction('reject',{correction_id:c.id,reason:d.reason})))));item.append(ctr);}
     box.append(item);
    }
   };
   loader=async()=>{box.replaceChildren(el('p','Loading corrections…','muted crm-placeholder'));try{await load();}catch(e){if(box.isConnected)box.replaceChildren(el('p',focusReceipt?'Correction request saved. Refresh corrections before confirming.':'Could not load payment corrections.','muted'),readButton('Retry',loader));}};
  });
  return loader?.();
 }
 sec.cpOpenCorrections=correctionHistory;sec.cpHome=home;
 if(scopes.length)sec.cpHistory=()=>history(scopes[0]);
 const primaryScope=scopes.find(k=>k==='PRIMARY|RECURRING');
 if(admin&&p.state!=='DRAFT'&&primaryScope&&pv2GroupModel(p,primaryScope).current)sec.cpAddPrimary=()=>add(primaryScope);
 else if(admin&&p.state!=='DRAFT'){const majorScope=scopes.find(k=>k.endsWith('|ONE_TIME')&&pv2GroupModel(p,k).current);if(majorScope){sec.cpAddLabel='+ Add installment';sec.cpAddPrimary=()=>add(majorScope);}}
 function receiptRow(parent,key,period,t,canWrite){
  const row=el('div','','pv2-receipt'),left=el('div');left.append(el('strong',money(t.amount)),el('small',dpLabel(t.received_date)+(t.reference?' · '+t.reference:''),'dp-label'));
  row.append(left,ui15Badge(t.verification_state,t.verification_state==='VERIFIED'?'green':t.verification_state==='PENDING'?'blue':'grey'));
  if(canWrite&&t.verification_state!=='VOID'){
   const controls=el('div','','pv2-controls');
   if(t.verification_state==='PENDING')controls.append(act('Verify',()=>{if(confirm('Verify only after checking the bank.'))return run(()=>save('verify',{receipt_id:t.id}));}));
   if(correctionAvailable)controls.append(act('Edit',()=>editReceipt(key,period,t,'EDIT')),act('Cancel',()=>editReceipt(key,period,t,'CANCEL')));
   if(intakeEnabled(p)&&Number(period.month)===(period.scope==='PRIMARY'?1:0)&&t.verification_state==='VERIFIED')row.append(el('small','If allocated from an advance, correction requires linked-payment support.','dp-label'));
   row.append(controls);
  }
  parent.append(row);
 }
 function history(scope){
  const m=pv2GroupModel(p,scope);
  go(m.recurring?'Monthly payment history':'Installment history',panel=>{
   for(const period of m.periods){
    const box=el('details','','dp-group pv2-history sw-history-month');box.open=Number(period.month)===m.number||(period.receipts||[]).some(t=>t.verification_state==='PENDING');const hd=el('summary','','pv2-head');
    hd.append(el('h3',m.recurring?'Month '+period.month+(Number(period.month)===1?' · First payment':''):'Project installments'),ui15Badge(dpBalance(period)===0?'Paid':Number(period.verified_total)>0?'Part paid':'Unpaid',dpBalance(period)===0?'green':'orange'));box.append(hd);
    box.append(el('p','Received '+money(period.verified_total)+' · Remaining '+money(dpBalance(period)/100)+(period.due?' · Due '+dpLabel(period.due):''),'pv2-sub'));if(period.status)box.append(el('small','Historical sheet marker: '+period.status,'dp-label'));
    for(const t of period.receipts||[])receiptRow(box,scope,period,t,admin);
    panel.append(box);
   }
   if(!m.periods.length)panel.append(el('p','No payments recorded.','muted'));
   if(modern&&(admin||rm)&&m.scope==='PRIMARY'){
    const logs=el('section','','dp-group');logs.append(el('h3','Payment action history'));panel.append(logs);
    logs.append(readButton('Load action history',async()=>{const result=await core('payment_log',{id:p.id,view:viewState.view});if(!logs.isConnected)return;logs.replaceChildren(el('h3','Payment action history'));for(const l of result||[]){const line=el('div','','pv2-receipt');const before=l.before_state||{},after=l.after_state||{};const changes=[['Next payment','next_due'],['Renewal promise','promise_date'],['First promise','first_promise_date'],['Early Live approval','first_live_approved_by'],['On hold','held'],['Resume authorized','resume_authorized'],['Month','current_month']].filter(([,k])=>before[k]!==after[k]).map(([label,k])=>label+': '+textOrDash(before[k])+' → '+textOrDash(after[k]));line.append(el('strong',l.action.replaceAll('_',' ')),el('small',l.actor_name+' · '+l.actor_role+' · '+stamp(l.occurred_at),'dp-label'),el('p',l.reason),el('small',changes.join(' · '),'dp-label'));logs.append(line);}if(!result?.length)logs.append(el('p','No billing actions recorded.','muted'));}));
   }
  });
 }
 function add(scope){
  const m=pv2GroupModel(p,scope);
  go(m.recurring?'Add payment':'Add installment',panel=>{
   const fields=[...(m.recurring?[['month','Month number',m.number,modern?{type:'number',min:'1',required:true}:{options:m.periods.map(x=>[String(x.month),'Month '+x.month])}]]:[]),['amount','Amount received (₹)','',{type:'number',min:'0.01',step:'0.01',required:true}],['date','Payment date',istDate(),{type:'date',required:true}],['mode','Payment mode','UPI',{options:[['UPI','UPI'],['BANK','Bank transfer'],['CASH','Cash'],['OTHER','Other']]}],['reference','Transaction ID / UTR (optional)','',{max:200}]];
   form(panel,fields,'Save payment for verification',d=>{const n=m.recurring?Number(d.month):0;if(!Number.isInteger(n)||n<0||(modern&&m.recurring&&(n<1||n>m.number+(state.original_live?1:0))))throw Error('Enter the current, earlier, or next eligible month.');
    if(modern)return save('payment_add',{...d,month:n,scope:m.scope,kind:m.kind});
    const period=m.periods.find(x=>Number(x.month)===n);if(!period)throw Error('Set up this payment month first.');return save('receipt',{period_id:period.id,amount:d.amount,date:d.date,reference:[d.mode,d.reference].filter(Boolean).join(' · ')});
   });
  });
 }
 function setup(){
  go('Payment setup',panel=>{
   panel.append(el('p','Set up or update a recorded payment month. Existing receipts remain unchanged.','muted'));
   form(panel,[['scope','Service group','PRIMARY',{options:[['PRIMARY','Primary'],['MAJOR','Major'],['SHARED','Shared']]}],['kind','Billing type','RECURRING',{options:[['RECURRING','Monthly'],['ONE_TIME','One-time']]}],['month','Month number (0 for one-time)',1,{type:'number',required:true}],['expected','Agreed amount (₹)','',{type:'number',step:'0.01',required:true}],['due','Payment due date','',{type:'date'}],['status','Historical sheet marker','',{options:[['','Not marked'],['YES','YES'],['NO','NO']]}]],'Save payment setup',d=>{if(!confirm('Save this payment month and fee? Existing receipts will be retained.'))return;return save('period',d);});
  });
 }
 function actionForm(op){
  const configurations={first_promise:['First payment promise',[['date','Remaining balance promised date',state.first_promise_date||istDate(),{type:'date',required:true}]]],first_live_approve:['Allow Campaign Live',[]],first_live_revoke:['Revoke Live approval',[]],promise:['Payment promise',[['date','Promised payment date',state.promise_date||state.next_due,{type:'date',required:true}]]],extend:['Extend service',[['days','Free additional days',2,{type:'number',min:'1',required:true}]]],hold:['Temporary hold',[]],resume:['Authorize campaign restart',[]]};
  const [title,fields]=configurations[op];
  go(title,panel=>{
   if(op==='first_live_approve')panel.append(el('p','Admin exception only. This does not start the campaign or mark the remaining balance paid. The assigned developer must record actual Live.','muted'));
   if(op==='first_promise')panel.append(el('p','Remaining first-month balance only. Campaign start and renewal date will not change.','muted'));
   if(op==='first_live_approve')panel.append(el('p','Exception: the assigned developer may mark actual Live before full first-month payment. The remaining balance is still due.','muted'));
   if(op==='promise')panel.append(el('p','Reminders wait until the promised date. Monthly billing date does not change.','muted'));
   if(op==='extend')panel.append(el('p','Moves future payment dates; original campaign start remains unchanged.','muted'));
   if(op==='hold')panel.append(el('p','Pause the actual ads first. This records hold in the CRM only.','muted'));
   if(op==='resume')panel.append(el('p','Verify an advance for the next month first. The assigned developer then records actual Live to start the new cycle.','muted'));
   form(panel,[...fields,['reason','Reason','',{multiline:true,max:1000,required:true}]],title,d=>{
    if(!d.reason.trim())throw Error('Reason is required.');
    if(op==='hold'&&!confirm('Confirm the actual campaign has been paused outside the CRM.'))return;
    if(op==='extend'&&(!Number.isInteger(Number(d.days))||Number(d.days)<1||Number(d.days)>180))throw Error('Enter 1–180 days.');
    return save(op,{...d,...(op==='hold'?{confirmed_pause:true}:{})});
   });
  });
 }
 function reminders(key){
  const m=pv2GroupModel(p,key);
  go('Reminder settings',panel=>{
   const req={id:p.id,scope:m.scope,kind:m.kind};
   const inner=el('div');panel.append(el('p','Sending OFF · schedule preview only.','muted'),inner);
   const paint=c=>{inner.replaceChildren();const effective=[m.nextDue,m.promise].filter(dpDate).sort().at(-1);const schedule=dpSchedule(state.held?null:effective,c).filter(([date])=>!state.promise_date||date>=state.promise_date);if(!state.held&&!c.paused&&dpDate(state.first_promise_date))schedule.unshift([state.first_promise_date,'First balance promised payment']);
    if(state.held)inner.append(el('p','Paused while campaign is on hold.'));else if(c.paused)inner.append(el('p','Reminders paused for this customer.'));else if(!schedule.length)inner.append(el('p','No reminder currently planned.'));else for(const [date,why] of schedule){const line=el('div','','dp-reminder-line');line.append(el('strong',dpLabel(date)),el('span',why+' · '+c.channel));inner.append(line);}
    if(admin){const yesNo=[['yes','Yes'],['no','No']];form(inner,[['paused','Pause reminders',c.paused?'yes':'no',{options:yesNo}],['before_days','Days before due (0 = off)',c.before_days??0,{type:'number',required:true}],['on_due','On due date',c.on_due?'yes':'no',{options:yesNo}],['after_days','Days overdue (0 = off)',c.after_days??0,{type:'number',required:true}],['channel','Channel',c.channel||'EMAIL',{options:[['EMAIL','Email'],['WHATSAPP','WhatsApp'],['BOTH','Both']]}]],'Save preferences',async d=>{const days=x=>{const n=Number(x);if(!Number.isInteger(n)||n<0||n>30)throw Error('Use 0–30 days.');return n||null;};const {result}=await api('payment_planner',{op:'save',data:{...req,revision:c.revision,paused:d.paused==='yes',before_days:days(d.before_days),on_due:d.on_due==='yes',after_days:days(d.after_days),channel:d.channel}});if(inner.isConnected)paint(result);msg('Saved. No messages sent.');});}
   };
   const load=async()=>{inner.replaceChildren(el('p','Loading reminder settings…','muted'));try{const {result}=await api('payment_planner',{op:'read',data:req});if(inner.isConnected)paint(result);}catch(e){if(inner.isConnected)inner.replaceChildren(el('p','Could not load reminder settings.','muted'),readButton('Retry',load));}};void load();
  });
 }
 function menu(scope){
  go('Payment menu',panel=>{
   const grid=el('div','','pv2-menu');
   const m=pv2GroupModel(p,scope);
   const eligibility=(label,allowed,op,why)=>{const b=act(label,()=>actionForm(op));b.disabled=!allowed;if(!allowed){b.title=why;b.setAttribute('aria-label',label+' — '+why);}grid.append(b);};
   const live=modern&&m.scope==='PRIMARY'&&!!state.original_live;
   const why=!modern?'Existing customer needs lifecycle migration.':!state.original_live?'Available after campaign Live in the current backend.':'Not available for this service or role/state.';
   const first=m.periods.find(x=>Number(x.month)===1),firstOutstanding=modern&&m.scope==='PRIMARY'&&first&&dpBalance(first)>0;
   if(firstOutstanding&&(admin||rm))eligibility('First payment promise',true,'first_promise','');
   if(modern&&m.scope==='PRIMARY'&&!state.original_live&&admin&&firstOutstanding&&Number(first.verified_total)>0){
    eligibility(state.first_live_approved?'Revoke Live approval':'Allow Campaign Live',true,state.first_live_approved?'first_live_revoke':'first_live_approve','');
   }
   if(live)eligibility('Payment promise',!state.held&&(admin||rm),'promise',why);
   eligibility('Extend service',live&&admin&&!state.held,'extend',why);
   eligibility('Temporary hold',live&&admin&&!state.held,'hold',why);
   eligibility('Resume campaign',live&&admin&&state.held&&!state.resume_authorized,'resume',why);
   if(!live&&modern&&m.scope==='PRIMARY')panel.append(el('p','Monthly renewal actions start after actual Live. First balance promise is available before Live.','muted'));
   grid.append(act(m.recurring?'Payment history':'Installment history',()=>history(scope)));
   if(privileged()&&!accountView&&correctionAvailable)grid.append(act('Payment corrections',correctionHistory));
   if(admin&&(!modern||m.scope==='PRIMARY'))grid.append(act('Reminder settings',()=>reminders(scope)));
   if(admin&&!modern)grid.append(act('Payment setup',setup));
   panel.append(grid);
  });
 }
 function intakePanel(){
  const i=p.intake_v3, draft=p.state==='DRAFT',wrap=el('section','','dp-group sw-intake-card');
  const head=el('div','','pv2-head');head.append(el('h3',draft?'First advance':'Advance allocation'),ui15Badge(intakeVerified(p)?'Verified advance':'Awaiting verification',intakeVerified(p)?'green':'orange'));wrap.append(head);
  const amounts=el('div','','sw-intake-metrics');
  for(const [label,value] of [['Verified advance',i.verified_total],['Not yet allocated',i.unallocated_verified]]){const x=el('div','','dp-kpi');x.append(el('span',label,'dp-label'),el('strong',money(value)));amounts.append(x);}wrap.append(amounts);
  if(admin&&draft){const add=act('+ Add advance',()=>go('Add first advance',panel=>{
   const request_id=crypto.randomUUID();
   const fields=[['amount','Amount received (₹)','',{type:'number',min:'0.01',step:'0.01',required:true}],['date','Payment date',istDate(),{type:'date',required:true}],['gst_record','GST on payment','UNCONFIRMED',{options:[['UNCONFIRMED','Not confirmed'],['WITH_GST','With GST'],['WITHOUT_GST','Without GST']]}],['destination','Received in','Not confirmed',{options:[['Not confirmed','Not confirmed']]}],['mode','Payment mode','UPI',{options:[['UPI','UPI'],['BANK','Bank transfer'],['CASH','Cash'],['OTHER','Other']]}],['reference','Transaction ID / UTR (optional)','',{max:200}]];
   const f=form(panel,fields,'Save for verification',d=>intakeSave(p,'advance_add',{...d,amount:Number(d.amount),request_id}));
   const gst=f.querySelector('[name=gst_record]'),dest=f.querySelector('[name=destination]');
   gst.onchange=()=>{const list=({WITH_GST:['UPI','Razorpay','Digital Adbird account'],WITHOUT_GST:['Mr. Rajesh Sir','Mr. Dev Sir'],UNCONFIRMED:['Not confirmed']})[gst.value];dest.replaceChildren(...list.map(v=>{const o=el('option',v);o.value=v;return o;}));};
  }));add.classList.add('sw-primary');wrap.append(add);sec.cpAddPrimary=()=>add.click();sec.cpAddLabel='+ Add advance';}
  for(const r of i.receipts||[]){
   const line=el('div','','pv2-receipt'),copy=el('div');copy.append(el('strong',money(r.amount)),el('small',dpLabel(r.received_date)+' · '+r.mode+' · '+r.destination,'dp-label'),el('small',r.gst_record.replaceAll('_',' ')+' · '+(r.reference||'No reference'),'dp-label'));line.append(copy,ui15Badge(r.verification_state,r.verification_state==='VERIFIED'?'green':'orange'));
   if(admin&&r.verification_state==='PENDING')line.append(act('Verify',()=>{if(confirm('Confirm only after checking the actual received payment.'))return run(()=>intakeSave(p,'advance_verify',{receipt_id:r.id,confirmed:true}));}));
   const available=Math.max(0,Math.round((Number(r.amount)-Number(r.allocated))*100)/100);
   if(!draft&&r.verification_state==='VERIFIED')line.append(el('small','Allocated '+money(r.allocated)+' · Available '+money(available),'dp-label'));
   if(admin&&!draft&&r.verification_state==='VERIFIED'&&available>0){
    const targets=scopes.filter(k=>['PRIMARY|RECURRING','PRIMARY|ONE_TIME','MAJOR|ONE_TIME'].includes(k)&&pv2GroupModel(p,k).periods.some(x=>Number(x.month)===(k.endsWith('|RECURRING')?1:0)&&dpBalance(x)>0));
    if(targets.length)line.append(act('Allocate',()=>go('Allocate verified advance',panel=>{const request_id=crypto.randomUUID();form(panel,[['scope','Apply to',targets[0],{options:targets.map(k=>[k,k==='PRIMARY|RECURRING'?'Primary · Month 1':k==='PRIMARY|ONE_TIME'?'Primary · Setup':'Major · Installment'])}],['amount','Amount (₹)',available,{type:'number',min:'0.01',step:'0.01',required:true}]],'Allocate advance',d=>intakeSave(p,'allocate',{receipt_id:r.id,request_id,scope:d.scope.split('|')[0],kind:d.scope.split('|')[1],amount:Number(d.amount)}));})));
   }
   wrap.append(line);
  }
  if(draft&&intakeVerified(p))wrap.append(act('Select services',()=>root.cpSelectTab?.('services',true)));
  if(!draft)wrap.append(el('small','Allocated amounts are already counted in service payments below.','dp-label'));
  area.append(wrap);
 }
 function home(){
  area.replaceChildren();
  if(!accountView&&(admin||rm)&&window.daR4Panel&&p.customer?.id){
   area.append(el('div','Loading customer payments…','muted'));
   return;
  }
  if(intakeEnabled(p)){intakePanel();if(p.state==='DRAFT')return;}
  else if(admin&&intakeEligible(p)){area.append(el('p','Set up first advance before selecting or activating services.','muted'),act('Start advance-first',()=>run(()=>intakeSave(p,'enroll'))));return;}
  if(modern&&p.state==='DRAFT'){area.append(el('p','Add services and activate the project before recording the advance.','muted'));return;}
  for(const scope of scopes){
   const m=pv2GroupModel(p,scope),g=el('section','','dp-group'),head=el('div','','pv2-head'),actions=el('div','','pv2-controls');
   head.append(el('h3',({PRIMARY:'Primary',MAJOR:'Major',SHARED:'Shared'})[m.scope]+' · '+(m.recurring?'Month '+m.number:'One-time')));
   if(admin&&m.current){const addButton=act(m.recurring?'+ Add payment':'+ Add installment',()=>add(scope));addButton.classList.add('sw-primary');actions.append(addButton);}
   const more=act('⋮',()=>menu(scope));more.setAttribute('aria-label','Payment menu for '+scope);head.append(more);g.append(head);g.dataset.swScope=m.scope;g.classList.add('sw-current-payment');
   if(!m.current){g.append(el('p','Payment setup unavailable. Contact Admin.','muted'));area.append(g);continue;}
   const status=m.held&&m.recurring?(state.resume_authorized?'Awaiting developer Live':'On hold'):!m.balance?'Paid':m.received>0?'Part paid':'Awaiting payment';
   head.replaceChildren(head.firstChild,ui15Badge(status,status==='Paid'?'green':status==='On hold'||status==='Part paid'?'orange':'blue'));
   const grid=el('div','','dp-grid pv2-grid');
   const metric=(label,value,tone='')=>{const c=el('div','','dp-kpi '+tone);c.append(el('span',label,'dp-label'),el('strong',value));grid.append(c);};
   metric(m.recurring?'Monthly fee':'Project value',money(m.fee));metric('Verified received',money(m.received),'dp-paid');metric('Remaining balance',money(m.balance),m.balance?'dp-due':'');
   g.append(grid);
   if(m.recurring){const dates=el('div','','sw-pay-dates');const tile=(label,value)=>{const x=el('div');x.append(el('small',label),el('strong',value));dates.append(x);};tile('Campaign start',dpLabel(state.original_live||p.primary?.campaign_start_date));tile('Next payment',m.held?'On hold':dpLabel(m.nextDue));if(m.promise&&!m.held)tile('Renewal promise',dpLabel(m.promise));if(state.first_promise_date)tile('First balance promise',dpLabel(state.first_promise_date));g.append(dates);}
   const earlier=m.periods.filter(x=>Number(x.month)<m.number).reduce((sum,x)=>sum+dpBalance(x),0);if(earlier)g.append(el('p','Earlier months remaining: '+money(earlier/100),'pv2-sub'));
   if(modern&&m.recurring&&!state.original_live){
    g.append(el('p',state.first_live_approved?'Early Live approved by Admin. Remaining balance is still due.':m.balance>0?'Full verified first payment required before Live. Work may begin on verified advance.':'Ready for assigned developer to record actual Live.','muted'));
    const firstActions=el('div','','r3d-action-row');
    if(m.balance>0&&(admin||rm))firstActions.append(act(state.first_promise_date?'Edit Promise Date':'Payment Promise Date',()=>actionForm('first_promise')));
    if(m.balance>0&&m.received>0&&admin)firstActions.append(act(state.first_live_approved?'Revoke Live approval':'Allow Campaign Live',()=>actionForm(state.first_live_approved?'first_live_revoke':'first_live_approve')));
    if(firstActions.childElementCount)g.append(firstActions);
   }
   if(m.recurring&&m.held)g.append(el('p','Reminders paused. '+(state.resume_authorized?'Developer can now record Live.':'Verify next month advance to authorize restart.'),'muted'));
   const pending=m.periods.flatMap(x=>(x.receipts||[]).filter(t=>t.verification_state==='PENDING').map(t=>({...t,month:x.month})));
   if(pending.length){const pendingRow=el('div','','pv2-controls');pendingRow.append(act(pending.length+' payment(s) to verify',()=>history(scope)));g.append(pendingRow);}
   if(modern&&!m.recurring&&admin)g.append(act('Adjust outstanding',()=>go('Approve one-time balance adjustment',panel=>{panel.append(el('p','Verified receipts stay unchanged. Enter the new remaining balance.','muted'));form(panel,[['outstanding','New outstanding (₹)',m.balance,{type:'number',step:'0.01',required:true}],['reason','Reason','',{required:true,max:1000}]],'Confirm adjustment',async d=>{if(!confirm('Approve this new outstanding amount? Verified receipts will remain unchanged.'))return;await api('r3d_services',{op:'adjust_once',data:{id:p.id,version:p.version,scope:m.scope,outstanding:Number(d.outstanding),reason:d.reason,confirmed:true}});await openDetail(p.id,false,'payments');});})));
   actions.append(act('History',()=>history(scope)),more);actions.classList.add('sw-payment-actions');g.append(actions);area.append(g);
  }
  if(!scopes.length){area.append(el('p','No payment records yet.','muted'));if(admin&&!modern)area.append(act('Set up first payment',setup));}
  if(privileged()&&!accountView&&correctionAvailable)area.append(act('Payment corrections',correctionHistory));
 }
 home();
}


async function drawDirectory(){navEnter('directory',drawDirectory);show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Developer & RM Directories'),button('Refresh',drawDirectory));const d=await core('directory');for(const [r,title] of [['PRIMARY_DEV','DMT Partners List — Primary'],['MAJOR_DEV','DMT Partners List — Major'],['RM','RMS List']]){const sec=section(root,title);table(sec,['Name','Email','Mobile','Assigned projects','Account','Assignment availability','Performance rating','RM rating','Action'],d.people.filter(x=>x.role===r).map(x=>[button(x.name,()=>openTeamWorkspace(x.id,r,x)),x.email,x.mobile,x.role_projects,ui15AccountBadge(x.state),r==='RM'?'—':x.suspended?'Suspended':'Available',x.performance_rating||'Under development',x.rm_rating||'Under development',r==='RM'||auditMode?'—':button(x.suspended?'Allow assignments':'Suspend new assignments',async()=>{const reason=prompt('Reason (optional):','');if(reason===null)return;await core('suspension',{id:x.id,role:r,version:x.version,suspended:!x.suspended,reason});await drawDirectory();})]));}const m=section(root,'Managers — Email recipients only');m.append(el('p','No login accounts. Email delivery will be added in a later phase.','muted'));for(const x of auditMode?d.managers:[...d.managers,null]){const card=el('details','');card.append(el('summary',x?x.name:'Add manager recipient'));if(auditMode){for(const [k,v] of [['Email',x.email],['Mobile',x.mobile],['Active',x.active?'Yes':'No']])info(card,k,textOrDash(v));}else form(card,[['name','Name',x?.name,{required:true,max:120}],['email','Email',x?.email,{required:true,type:'email',max:254}],['mobile','Mobile',x?.mobile,{max:40}],['active','Active',x&&!x.active?'false':'true',{options:[['true','Yes'],['false','No']]}]],'Save recipient',async v=>{await core('manager_save',{...v,id:x?.id??'',version:x?.version??0,active:v.active==='true'});await drawDirectory();});m.append(card);}}
// Phase 1C.1 — manual reporting, separate from financial ledger.
const reports=(op,data={})=>api('reports',{op,data}).then(x=>x.result);
let reportState={offset:0,search:''};
const currentMonth=()=>{const parts=new Intl.DateTimeFormat('en',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit'}).formatToParts(new Date());return parts.find(x=>x.type==='year').value+'-'+parts.find(x=>x.type==='month').value;};
async function openReports(){reportState={offset:0,search:''};await drawReports();}
function prismProjectReference(p){
 const ref=el('div','','d-project-reference');
 ref.append(el('span','Project ID: '+textOrDash(p.short_code||p.project_code||p.id)));
 return ref;
}
function legacyReportStatus(live){
 if(live!==true&&live!==false)return ui15Badge('—');
 return ui15Badge(live?'LIVE':'Not live',live?'green':'grey',live?'✓':'d-minus');
}
async function drawReports(){
 const state=navCopy(reportState),rows=await r3fPrepare(()=>reports('list',state));navEnter('reports',async()=>{reportState=navCopy(state);await drawReports();});show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1','Weekly & Monthly Reports (legacy)'),el('p','Internal reports only. No payment fields, customer publishing or automated reminders.','muted'));
 const toolbar=el('div','','da157 d-toolbar');toolbar.append(button('Refresh',drawReports));root.append(toolbar);
 form(toolbar,[['search','Search customer / business / project',reportState.search,{max:200}]],'Search',async d=>{reportState={search:d.search,offset:0};await drawReports();});
 if(!rows.length)root.append(el('p','No assigned reporting projects match this view.','muted'));
 else root.append(da157.grid('da157 da1571-exact d-records',rows.map(p=>da157.reportRecord({
  customer:p.display_name,business:p.business_name,projectId:prismProjectReference(p),
  metaStatus:legacyReportStatus(p.meta_live),googleStatus:legacyReportStatus(p.google_live),
  open:button('Open Reports',()=>drawReportMonth(p,currentMonth()))
 }))));
 const actions=el('div','','actions');if(reportState.offset)actions.append(readButton('Previous',async()=>{reportState.offset-=50;await drawReports();}));if(rows.length===50)actions.append(readButton('Next',async()=>{reportState.offset+=50;await drawReports();}));root.append(actions);
}
async function drawReportMonth(p,month){
 const state=navCopy(reportState),d=await r3fPrepare(()=>reports('detail',{id:p.id,month}));navEnter('report:'+p.id+':'+month,async()=>{reportState=navCopy(state);await drawReportMonth(p,month);});show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('p',p.short_code||p.project_code,'eyebrow'),daPearlFrost.heading('customer',p.display_name,p.business_name),button('Back to report projects',drawReports));
 form(root,[['month','Reporting month',month,{type:'month',required:true}]],'Open month',d=>drawReportMonth(p,d.month),true);
 root.append(el('p','Reporting month: '+d.month+' · '+(d.meta_live||d.google_live?'Ads currently live':'Ads currently not live')+' · Manual reporting; historical reports remain available.','muted'));
 const slots=[1,2,3,4,...(d.weekly_slots===5?[5]:[]),0];
 for(const slot of slots){const sec=section(root,slot===0?'Monthly Report':'Weekly Report '+slot+(slot===5?' (fifth Sunday)':''));const cards=el('div','','info-grid');
 for(const role of ['PRIMARY_DEV',...(d.show_rm?['RM']:[])]){const row=d.rows.find(x=>x.slot===slot&&x.source_role===role);const card=el('article','','record');card.append(el('h3',role==='RM'?'RM Report':'Primary Developer Report'),ui15Badge(row?'Submitted':'Not submitted',row?'green':undefined),...(row?[el('p','Submitted by '+row.author+' · '+stamp(row.submitted_at),'muted')]:[]));
 if(row){const body=el('div',row.text,'report-text');card.append(body,el('p','Last edited by '+row.edited_by+' · '+stamp(row.edited_at),'muted'));const hist=el('details','');hist.append(el('summary','Revision history (latest 20)'));for(const r of row.revisions){hist.append(el('p','Version '+r.version+' · '+r.edited_by+' · '+stamp(r.edited_at),'muted'),el('p',r.text));}card.append(hist);}
 if(editable()&&(role==='RM'?d.can_rm:d.can_primary))form(card,[['text','Report text',row?.text||'',{multiline:true,max:1500,required:true}]],'Save report',async values=>{await reports('save',{id:p.id,month,slot,source_role:role,version:row?.version||0,text:values.text});await drawReportMonth(p,month);msg('Report saved.');});cards.append(card);
 }sec.append(cards);}
}

// Phase 1C.2: additive campaign workspace; existing operational/finance views remain unchanged.
const campaigns=(op,data={},signal)=>api('campaigns',{op,data},signal).then(x=>x.result);
const campaignViews={all:'Monthly Primary Campaigns',meta:'Meta Ads Live Campaigns',google:'Google Ads Live Campaigns',history:'Campaign History'};
const campaignStatuses=['LIVE','TEMPORARILY_CLOSED','PERMANENTLY_CLOSED','ON_HOLD','CUSTOMER_DELAY'];
const campaignObjectives=['Awareness','Traffic','Engagement','Leads','App Promotion','Sales','Other'];
let campaignState={view:'all',offset:0,search:''};
const statusLabel=s=>s.replaceAll('_',' ');
const liveMatch=(c,v)=>v==='all'||(v==='meta'&&c.platform==='META'&&c.status==='LIVE')||(v==='google'&&c.platform==='GOOGLE'&&c.status==='LIVE')||(v==='history'&&c.status==='PERMANENTLY_CLOSED');
async function drawCampaignSummary(){const root=$('dashboardBody');const x=section(root,'New campaign workspace');try{const s=await campaigns('summary');const g=el('div','','stat-grid');info(g,'Configured customers',s.customers);info(g,'Campaigns',s.campaigns);info(g,'Live Meta campaigns / customers',s.meta+' / '+s.meta_customers);info(g,'Live Google campaigns / customers',s.google+' / '+s.google_customers);x.append(g,el('p','New campaign counts only. Legacy project counts above are separate until reconciliation.','muted'),button('Open campaign workspace',()=>openCampaigns()));}catch(e){x.append(el('p',e.message,'muted'));}}
async function openCampaigns(view='all'){campaignState={view,offset:0,search:''};await drawCampaignList();}
async function drawCampaignList(){const state=navCopy(campaignState),rows=await r3fPrepare(()=>campaigns('list',state));navEnter('campaigns:'+state.view,async()=>{campaignState=navCopy(state);await drawCampaignList();});show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('p','CAMPAIGN WORKSPACE · STAGING','eyebrow'),el('h1',campaignViews[campaignState.view]),el('p','New campaign records only. Existing project statuses, reports and payments remain in the legacy views until reconciliation.','muted'));
 ap2Screen(root,6);const context=ap2('small','','Campaign Workspace · Staging');root.querySelector(':scope > .eyebrow')?.remove();ap2ReferenceHeader(root,'megaphone',{context});const tabs=ap2('div','nav');tabs.setAttribute('aria-label','Campaign views');for(const [v,label] of Object.entries(campaignViews)){const b=button(label,async()=>{campaignState={...campaignState,view:v,offset:0};await drawCampaignList();});b.classList.add('d-'+({all:'mint',meta:'sapphire',google:'gold',history:'violet'})[v]);b.dataset.view=v;const parts={all:['Monthly Primary','Campaigns'],meta:['Meta Ads','Live Campaigns'],google:['Google Ads','Live Campaigns'],history:['Campaign History','']};const copy=ap2('span','navtext',parts[v][0]);if(parts[v][1])copy.append(ap2('span','sub',parts[v][1]));b.setAttribute('aria-label',label);b.replaceChildren(v==='meta'||v==='google'?ap2Platform(v):ap2Icon(v==='all'?'calendar-days':'history','brand'),copy);b.setAttribute('aria-pressed',String(v===campaignState.view));tabs.append(b);}root.append(tabs);
 form(root,[['search','Search customer / business / project',campaignState.search,{max:200}]],'Search',async d=>{campaignState.search=d.search;campaignState.offset=0;await drawCampaignList();});ap2Search(root);
 const content=el('div','');if(!rows.length)content.append(el('p','No customers match this view.','muted'));
 content.classList.add('ap2-results');
 for(const p of rows){
  const warning=!p.canonical?el('p','Multiple legacy projects: administrator reconciliation needed before changes.','muted'):
   !p.campaign_count&&campaignState.view==='all'?el('small','Not configured in new campaign workspace','muted'):null;
  const card=ap2CampaignRecord(p,warning);
  content.append(navAnchor(card,'campaign-customer:'+p.id));
 }
 const pg=el('div','','actions');if(campaignState.offset>0)pg.append(readButton('Previous',async()=>{campaignState.offset-=50;await drawCampaignList();}));if(rows.length===50)pg.append(readButton('Next',async()=>{campaignState.offset+=50;await drawCampaignList();}));content.append(pg);appendLoadedContent(root,content);}
const configFields=(c=null)=>[['name','Campaign name',c?.name||'',{required:true,max:200}],['platform','Platform',c?.platform||'META',{options:(c?[c.platform]:['META','GOOGLE']).map(x=>[x,x==='META'?'Meta Ads':'Google Ads'])}],['objective','Campaign objective',c?.objective||'Leads',{options:campaignObjectives.map(x=>[x,x])}],['daily_budget','Daily ad budget (₹)',c?.daily_budget??0,{type:'number',step:'0.01',required:true}],['leads_required','Daily lead entry required',c&&!c.leads_required?'false':'true',{options:[['true','Yes'],['false','No']]}]];
function campaignForm(parent,c,fn){const f=form(parent,configFields(c),c?'Save configuration':'Create campaign',fn);const obj=f.elements.namedItem('objective'),req=f.elements.namedItem('leads_required');obj.addEventListener('change',()=>{req.value=obj.value==='Leads'?'true':'false';});}
async function drawCampaignCustomer(p){const state=navCopy(campaignState),d=await r3fPrepare(()=>campaigns('detail',{id:p.id}));navEnter('campaign:'+state.view+':'+p.id,async()=>{campaignState=navCopy(state);await drawCampaignCustomer(p);});show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('p',p.short_code||p.project_code,'eyebrow'),daPearlFrost.heading('customer',p.display_name,p.business_name),navStack.at(-1)?.key==='dashboard'?button('Back to dashboard',navBack):button('Back to customers',drawCampaignList));ap2Screen(root,7);const hero=ap2('div','hero'),id=ap2('div','identity'),copy=ap2('div','identity-text');copy.append(ap2('small','','Customer'),ap2('strong','',p.display_name),ap2('span','',p.business_name));id.append(ap2('span','avatar',ap2Initials(p.display_name)),copy);hero.append(id);const ref=ap2('details','id-details');ref.append(ap2('summary','','Project ID'),ap2('div','identifier',textOrDash(p.short_code||p.project_code)));hero.append(ref);root.querySelector('.pf-title')?.replaceWith(hero);if(!hero.isConnected)root.insertBefore(hero,root.lastChild);root.querySelector(':scope > .eyebrow')?.remove();const back=root.lastElementChild;back.classList.add('ap2-back');root.prepend(back);const content=ap2('div','content');content.append(el('p','One customer assignment · Separate businesses and campaigns · '+(editable()&&d.can_write?'Editable':'Read-only'),'muted'));
 if(editable()&&d.can_write&&campaignState.view==='all'){const add=ap2('details','action');add.append(el('summary','Add business'));form(add,[['name','Business name',d.businesses.length?'':p.business_name||'',{required:true,max:240}]],'Add business',async v=>{await campaigns('business_add',{id:p.id,...v});await drawCampaignCustomer(p);msg('Business saved.');});content.append(add);}
 for(const b of d.businesses){const visible=b.campaigns.filter(c=>liveMatch(c,campaignState.view));if(!visible.length&&campaignState.view!=='all')continue;const sec=ap2('section','business');content.append(sec);const business=ap2('header','business-header'),bt=ap2('div','biztext');bt.append(ap2('small','','Business'),ap2('strong','',b.name));business.append(ap2Icon('hv-business','bizicon'),bt);sec.append(business);if(editable()&&d.can_write&&campaignState.view==='all'){const add=ap2('details','action');add.append(el('summary','Add campaign'));const request_id=crypto.randomUUID();campaignForm(add,null,async v=>{await campaigns('campaign_add',{id:p.id,business_id:b.id,request_id,...v});await drawCampaignCustomer(p);msg('Campaign saved.');});sec.append(add);}
 for(const c of visible){const card=ap2('details','campaign');card.dataset.approvedPlatform=c.platform.toLowerCase();const head=el('summary','');
 const label=ap2('span','campaign-label');label.append(ap2('small','',c.platform+' · '+c.objective),ap2('strong','',c.name));head.append(ap2Platform(c.platform,'platform-icon'),label,ap2Icon('ap2-chevron','chev'));const signal=ap2('div','signal');signal.append(ui15CampaignBadge(c.status),ap2('small','',c.platform+' Ads'));
 const body=ap2('div','campaign-body');body.append(signal);const facts=ap2('div','facts');facts.append(ap2Add(ap2TextPair('Objective',c.objective),'fact'),ap2Add(ap2TextPair('Daily budget',money(c.daily_budget)),'fact'));body.append(facts,ap2('div','lead','Lead entry '+(c.leads_required?'required':'not required')));const collapsed=ap2('span','collapsed-signal');collapsed.append(ui15CampaignBadge(c.status));head.append(collapsed);card.append(head,body);
 const g=ap2('div','metrics');
 for(const [label,value] of [['Active days',c.duration.active_days],['Weeks completed',c.duration.weeks],['Months (30-day basis)',c.duration.months],['Paused days',c.duration.paused_days]])g.append(ap2Add(ap2TextPair(label,value),'metric'));body.append(g,el('p','First LIVE: '+stamp(c.first_live_at)+' · Whole elapsed active days; 30-day months provisional.','muted'));
 if(editable()&&d.can_write){const edit=el('details','');edit.append(el('summary','Edit configuration'));campaignForm(edit,c,async v=>{await campaigns('campaign_edit',{id:p.id,campaign_id:c.id,version:c.version,...v});await drawCampaignCustomer(p);msg('Configuration saved.');});body.append(edit);
 const status=el('details','');status.append(el('summary','Change status / reactivate'));const fields=[['status','New status',campaignStatuses.includes(c.status)?c.status:'LIVE',{options:campaignStatuses.map(x=>[x,statusLabel(x)])}],['reason','Reason (required when not LIVE)','',{multiline:true,max:1500}]];if(!c.first_live_at){fields.push(['start_date','First LIVE date (blank = now)','',{type:'date'}],['confirm_continuous','For a past start: confirm continuously LIVE since that date','false',{options:[['false','No'],['true','Yes — verified uninterrupted history']]}]);}form(status,fields,'Save status',async v=>{await campaigns('status',{id:p.id,campaign_id:c.id,version:c.version,...v});await drawCampaignCustomer(p);msg('Status saved.');});body.append(status);
 const imp=el('details','');imp.append(el('summary','Record improvement'));form(imp,[['reason','Creative / video / targeting changes','',{required:true,multiline:true,max:1500}]],'Save improvement',async v=>{await campaigns('improvement',{id:p.id,campaign_id:c.id,version:c.version,...v});await drawCampaignCustomer(p);msg('Improvement recorded.');});body.append(imp);}
 const hist=el('div','','campaign-history');const loadHistory=async(offset=0)=>{const rows=await campaigns('history',{id:p.id,campaign_id:c.id,offset});replaceTableContent(hist,el('h3','Campaign timeline'));for(const e of rows){const item=el('div','','receipt');const eventHead=el('div','','pf-summary-meta');eventHead.append(el('strong',e.event_type));if(e.new_status)eventHead.append(ui15CampaignBadge(e.new_status));item.append(eventHead,el('p',e.actor+' · '+stamp(e.recorded_at),'muted'));if(e.event_type==='STATUS'){
 const period=el('div','','pf-summary-meta');period.append(el('span','Effective: '+stamp(e.effective_at)));
 if(e.previous_status)period.append(el('span','Previous status'),ui15CampaignBadge(e.previous_status));
 item.append(period);
 }if(e.reason)item.append(el('p',e.reason));if(e.event_type==='CREATED'&&e.detail){for(const [key,value] of Object.entries(e.detail))item.append(el('p',key.replaceAll('_',' ')+': '+textOrDash(value),'muted'));}if(e.event_type==='CONFIGURATION'&&e.detail?.after){for(const [key,value] of Object.entries(e.detail.after)){if(e.detail.before?.[key]!==value)item.append(el('p',key.replaceAll('_',' ')+': '+textOrDash(e.detail.before?.[key])+' → '+textOrDash(value),'muted'));}}if(e.event_type==='STATUS'&&e.detail?.historical_start_attested)item.append(el('small','Historical uninterrupted LIVE period confirmed.','muted'));hist.append(item);}const nav=el('div','','actions');if(offset)nav.append(button('Newer',()=>loadHistory(offset-50)));if(rows.length===50)nav.append(button('Older',()=>loadHistory(offset+50)));hist.append(nav);};body.append(ap2Add(readButton('View timeline',()=>loadHistory()),'timeline-button'),hist);sec.append(card);}}
 if(!d.businesses.length)content.append(el('p','No businesses configured. Add a business to begin.','muted'));appendLoadedContent(root,content);}

// Phase 1C.3 — customer-owned lead access, explicit portal link, campaign sheets.
const leads=async(op,data={},signal)=>(await api('leads',{op,data},signal)).result;
const leadStatuses=['CNR (Call not received)','SO (Switched off)','CW (Call waiting)','NN (No network)','NC (Not connected)','NI (No incoming)','IN (Invalid number)','CCB (Call cut busy)','INTRESTED','NOT INTRESTED','CONVERTED'];
const leadStages=[['first_call','First Call'],['reminder_1','Second Call'],['reminder_2','Third Call'],['reminder_3','Fourth Call']];
const istDate=()=>new Date(Date.now()+19800000).toISOString().slice(0,10);
const istLocal=v=>v?new Date(new Date(v).getTime()+19800000).toISOString().slice(0,16):'';
const elapsedLabel=ms=>{const mins=Math.max(0,Math.floor(ms/60000));return (mins>=1440?Math.floor(mins/1440)+'d ':'')+Math.floor(mins%1440/60)+'h '+mins%60+'m';};
let leadListState={search:'',offset:0},leadState=null,portalState={search:'',offset:0};
async function openPortalLinks(reset=true){if(reset)portalState={search:'',offset:0};const state=navCopy(portalState);navEnter('portal-links',()=>{portalState=navCopy(state);return openPortalLinks(false);});show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Customer Login Linking'),el('p','Explicitly link the correct customer account. This grants access to all leads belonging to that customer. Never link by name similarity. Verify identity before confirming.','muted'));
 form(root,[['search','Search customer / project',portalState.search,{max:200}]],'Search',async d=>{portalState={search:d.search,offset:0};await openPortalLinks(false);},true);
 const rows=await leads('portal_links',portalState);for(const r of rows){const x=el('article','','record');x.append(el('h3',r.customer),el('p',textOrDash(r.business_name)+' · '+r.project_id,'muted'),el('p',r.portal_login?'Linked: '+r.portal_login+' · '+r.portal_name:'Not linked'));
 if(editable()&&r.portal_login)x.append(button('Unlink customer login',async()=>{if(!confirm('Revoke lead access for '+r.portal_login+'?'))return;await leads('portal_link',{project_id:r.project_id,login_id:'',expected_portal_user_id:r.portal_user_id});await openPortalLinks(false);msg('Customer access revoked.');}));else if(editable())form(x,[['login_id','Exact existing Customer User ID','',{required:true,max:64}]],'Link customer login',async d=>{if(!confirm('Grant '+d.login_id+' access to leads for '+r.customer+'? Verify the account identity first.'))return;await leads('portal_link',{project_id:r.project_id,login_id:d.login_id,expected_portal_user_id:r.portal_user_id});await openPortalLinks(false);msg('Customer linked.');});root.append(x);}
 if(!rows.length)root.append(el('p','No matching operational customers.','muted'));const nav=el('div','','actions');if(portalState.offset)nav.append(readButton('Previous',async()=>{portalState.offset-=50;await openPortalLinks(false)}));if(rows.length===50)nav.append(readButton('Next',async()=>{portalState.offset+=50;await openPortalLinks(false)}));root.append(nav);
}
async function openLeads(reset=true){if(reset)leadListState={search:'',offset:0};const state=navCopy(leadListState),rows=await r3fPrepare(()=>leads('list',state));navEnter('lead-list',()=>{leadListState=navCopy(state);return openLeads(false);});show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1',me.roles.includes('CUSTOMER')?'My Leads':'Customer Leads'),el('p','Select a customer, business and campaign. Existing Google Sheets are not modified.','muted'));
 form(root,[['search','Search customer / business / campaign',leadListState.search,{max:200}]],'Search',async d=>{leadListState={search:d.search,offset:0};await openLeads(false)},true);
 if(!rows.length)root.append(el('p','No lead campaigns available. If you are a customer, ask your administrator to link your login.','muted'));
 const groups=new Map();
 for(const r of rows){
  if(!groups.has(r.project_id))groups.set(r.project_id,[]);
  groups.get(r.project_id).push(r);
 }
 for(const group of groups.values()){
  const record=el('details','','record da-aligned-record');
  const summary=el('summary','','da-aligned-summary');
  const customer=daPearlFrost.identity('customer',group[0].customer,group.length+' campaign(s) on this page');
  customer.classList.add('da-aligned-identity');
  summary.append(customer);
  const body=el('div','','da-aligned-body');
  for(const r of group){
   const row=el('div','','da-aligned-child');
   const campaign=daPearlFrost.identity('campaign',r.campaign,r.business);
   campaign.classList.add('da-aligned-identity');
   const actions=el('div','','da-aligned-meta');
   actions.append(el('span',r.platform+' · '+r.objective),ui15CampaignBadge(r.status),readButton('Open leads',()=>{
    leadState={campaign:r,month:istDate().slice(0,7),search:'',offset:0};
    return drawLeadSheet();
   }));
   row.append(campaign,actions);body.append(row);
  }
  record.append(summary,body);root.append(record);
 }
 const nav=el('div','','actions');if(leadListState.offset)nav.append(readButton('Previous',async()=>{leadListState.offset-=50;await openLeads(false)}));if(rows.length===50)nav.append(readButton('Next',async()=>{leadListState.offset+=50;await openLeads(false)}));root.append(nav);
}
function leadDetailFields(fields,l=null){return [['lead_date','Lead date',l?.lead_date||istDate(),{type:'date',required:true}],['generated_at','Original lead generated date/time (IST, optional)',istLocal(l?.generated_at),{type:'datetime-local'}],['name','Name',l?.name||'',{max:200}],['mobile','Mobile number',l?.mobile||'',{max:60}],['email','Email ID',l?.email||'',{max:254}],['city','City',l?.city||'',{max:200}],...fields.map(f=>['custom_'+f.id,f.label,l?.custom_values?.[f.id]||'',{max:1000}])];}
function packLead(d,fields){return {lead_date:d.lead_date,generated_at:d.generated_at?new Date(d.generated_at+'+05:30').toISOString():'',name:d.name,mobile:d.mobile,email:d.email,city:d.city,custom_values:Object.fromEntries(fields.map(f=>[f.id,d['custom_'+f.id]||'']))};}
function parseLeadDelimited(text){text=text.replace(/^\uFEFF/,'').replace(/[\r\n]+$/,'');if(!text)throw Error('Paste or select a CSV / TSV file first');const sep=text.split(/\r?\n/,1)[0].includes('\t')?'\t':',';const rows=[];let row=[],cell='',quoted=false,closed=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}if(c===sep||c==='\r'||c==='\n'){row.push(cell);cell='';closed=false;if(c!==sep){if(c==='\r'&&text[i+1]==='\n')i++;if(row.some(v=>v.trim()))rows.push(row);row=[];}continue;}if(closed)throw Error('Invalid quoted CSV cell');if(c==='"'&&!cell){quoted=true;continue;}if(c==='"')throw Error('Invalid quote in CSV');cell+=c;}if(quoted)throw Error('Unclosed CSV quote');row.push(cell);if(row.some(v=>v.trim()))rows.push(row);if(rows.length<2||rows.length>201)throw Error('Include a header and 1–200 rows per batch');return rows;}
function importLeadRows(text,fields){const rows=parseLeadDelimited(text),norm=s=>s.trim().toLowerCase().replace(/\s+/g,' '),aliases={'lead date':'lead_date','date':'lead_date','generated at':'generated_at','name':'name','mobile':'mobile','mobile no.':'mobile','mobile number':'mobile','phone':'mobile','email':'email','email id':'email','city':'city'};const keys=rows[0].map(x=>aliases[norm(x)]||fields.find(f=>norm(f.label)===norm(x))?.id||null);if(keys.some(x=>!x)||new Set(keys).size!==keys.length)throw Error('Unknown or duplicate headings. Use only the template headings or visible custom columns.');if(!keys.includes('mobile')&&!keys.includes('email'))throw Error('Mobile or Email heading is required.');return rows.slice(1).map((r,i)=>{if(r.length!==keys.length)throw Error('Column count mismatch at data row '+(i+1));const obj={request_id:crypto.randomUUID(),custom_values:{}};keys.forEach((k,j)=>{const v=r[j].trim();if(['lead_date','generated_at','name','mobile','email','city'].includes(k))obj[k]=v;else obj.custom_values[k]=v;});if(!obj.mobile&&!obj.email)throw Error('Mobile or email required at row '+(i+1));if(obj.lead_date&&!/^\d{4}-\d{2}-\d{2}$/.test(obj.lead_date))throw Error('Lead date must use YYYY-MM-DD at row '+(i+1));if(obj.generated_at&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/.test(obj.generated_at))throw Error('Generated at must include timezone at row '+(i+1));return obj;});}
const smartStandard=[['lead_date','Lead Date'],['generated_at','Generated At'],['name','Name'],['mobile','Mobile'],['email','Email'],['city','City'],['source_id','External Lead ID (internal duplicate check)']];
const smartNorm=s=>s.trim().toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function smartTargets(fields){return [...smartStandard,...fields.filter(f=>f.visible!==false).map(f=>[f.id,f.label])];}
function smartAuto(headers,fields,platform){
 const aliases={lead_date:['lead date','date'],generated_at:['generated at','created time','created at','lead created time','lead creation time','timestamp'],name:['name','full name','lead name'],mobile:['mobile','mobile no','mobile number','phone','phone number','phone no','contact number'],email:['email','email id','email address'],city:['city','town'],source_id:['lead id','leadgen id','lead gen id','external lead id',...(platform==='META'?['id']:[])]};
 const proposed=headers.map(h=>{const norm=smartNorm(h);if(!norm)return '';const matches=smartTargets(fields).filter(([k,label])=>smartNorm(label)===norm||aliases[k]?.includes(norm));return matches.length===1?matches[0][0]:'';});
 return proposed.map(k=>k&&proposed.filter(x=>x===k).length===1?k:'');
}
// Preserve saved valid choices and explicit ignores of already-known fields. Only new visible, unambiguous custom targets fill blank slots.
function smartMergeMapping(saved,headers,fields,platform){
 const auto=smartAuto(headers,fields,platform),allowed=new Set(smartTargets(fields).map(x=>x[0]));
 const restored=Array.isArray(saved?.mapping)&&saved.mapping.length===headers.length;
 if(!restored)return {mapping:auto,restored:false,added:0,legacy:false};
 const known=Array.isArray(saved.known_field_ids)?new Set(saved.known_field_ids):null;
 const custom=new Set(fields.filter(f=>f.visible!==false).map(f=>f.id));
 const mapping=saved.mapping.map(x=>allowed.has(x)?x:'');const used=new Set(mapping.filter(Boolean));let added=0;
 auto.forEach((k,i)=>{if(!saved.mapping[i]&&custom.has(k)&&!used.has(k)&&(!known||!known.has(k))){mapping[i]=k;used.add(k);added++;}});
 return {mapping,restored:true,added,legacy:!known};
}
function smartRead(text){const rows=parseLeadDelimited(text);if(rows[0].length>200||rows[0].some(h=>h.length>500))throw Error('Maximum 200 CSV columns, 500 characters per heading');rows.slice(1).forEach((r,i)=>{if(r.length!==rows[0].length)throw Error('Column count mismatch at data row '+(i+1));});return rows;}
function smartDate(v,row){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Invalid date at row '+row+'; use YYYY-MM-DD');return v;}
function smartGenerated(v,row,zone){if(/^\d{4}-\d{2}-\d{2}$/.test(v))return {date:smartDate(v,row)};let t=v.replace(' ','T').replace(/([+-]\d{2})(\d{2})$/,'$1:$2');if(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?$/.test(t)){if(!zone)throw Error('Generated time has no timezone at row '+row+'; choose source timezone');t+=zone;}if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(t)||!Number.isFinite(Date.parse(t)))throw Error('Invalid generated timestamp at row '+row);smartDate(t.slice(0,10),row);return {time:new Date(t).toISOString()};}
function smartPack(rows,mapping,fields,zone=''){
 const allowed=new Set(smartTargets(fields).map(x=>x[0]));const active=mapping.filter(Boolean);
 if(mapping.length!==rows[0].length||active.some(k=>!allowed.has(k))||new Set(active).size!==active.length)throw Error('Each CRM column can be mapped only once. Check visible columns.');
 if(!active.includes('mobile')&&!active.includes('email'))throw Error('Map Mobile or Email before importing.');
 return rows.slice(1).map((r,i)=>{const obj={request_id:crypto.randomUUID(),custom_values:{}};let sourceDate='';mapping.forEach((k,j)=>{if(!k)return;let v=r[j].trim();if(k==='generated_at'){if(v){const parsed=smartGenerated(v,i+1,zone);if(parsed.time)obj.generated_at=parsed.time;else sourceDate=parsed.date;}return;}if(k==='lead_date'){if(v)obj.lead_date=smartDate(v,i+1);return;}if(k==='mobile')v=v.replace(/^p:(?=\+?\d)/i,'');if(k==='source_id'){if(v){v=v.replace(/^l:/i,'');if(!v||v.length>200||/^\d+(?:\.\d+)?e[+-]?\d+$/i.test(v))throw Error('Invalid or spreadsheet-rounded external lead ID at row '+(i+1));obj.source_id=v;}return;}if(smartStandard.some(x=>x[0]===k))obj[k]=v;else obj.custom_values[k]=v;});if(!obj.lead_date&&sourceDate)obj.lead_date=sourceDate;if(!obj.mobile&&!obj.email)throw Error('Mobile or email required at row '+(i+1));return obj;});
}
const smartImport=(op,data)=>api('smart_import',{op,data}).then(x=>x.result);
function drawBulkLead(root,cid,fields){
 const wrap=el('details','','record');wrap.append(el('summary','Smart CSV import / Bulk paste'),el('p','Upload the original CSV or paste spreadsheet rows. Only standard and visible custom columns are imported; unmatched columns are ignored. 1–200 rows per batch. External lead IDs prevent repeat imports within this campaign. Use Update missing custom fields to fill blanks on existing IDs without changing original lead details or calling history.','muted'));
 const file=el('input','');file.type='file';file.accept='.csv,.tsv,.txt,text/csv,text/tab-separated-values';const area=el('textarea','');area.placeholder='Paste original CSV / spreadsheet rows including headers';area.rows=6;const mapBox=el('div',''),preview=el('div','');let state=null,prepared=null,loadedText='';
 const invalidate=()=>{state=null;prepared=null;mapBox.replaceChildren();replaceTableContent(preview);};area.addEventListener('input',invalidate);
 file.addEventListener('change',async()=>{try{if(!file.files?.[0])return;if(file.files[0].size>131072)throw Error('File too large; split into smaller batches');const bytes=new Uint8Array(await file.files[0].arrayBuffer());const encoding=bytes[0]===255&&bytes[1]===254?'utf-16le':bytes[0]===254&&bytes[1]===255?'utf-16be':'utf-8';area.value=new TextDecoder(encoding,{fatal:true}).decode(bytes);invalidate();}catch(e){msg(e.message);}});
 wrap.append(file,area,button('Detect & map columns',async()=>{
  invalidate();const text=area.value;if(new TextEncoder().encode(text).length>131072)throw Error('File too large; split into smaller batches');const rows=smartRead(text),headers=rows[0];const saved=await smartImport('mapping',{campaign_id:cid,headers});if(area.value!==text)return;loadedText=text;
  const targets=smartTargets(fields),auto=smartAuto(headers,fields,leadState?.campaign?.platform);const {mapping,restored,added,legacy}=smartMergeMapping(saved,headers,fields,leadState?.campaign?.platform);
  state={rows,headers,mapping};mapBox.append(el('h3','Match CSV columns'),el('p',rows.length-1+' rows detected. '+(restored?'Saved mapping loaded. '+added+' newly matching custom column(s) suggested. '+(legacy?'Older mapping has no field snapshot; review new suggestions. ':'')+'Existing choices preserved; hidden targets ignored.':'Suggested matches selected. Review before importing.'),'muted'));
  const grid=el('div','','smart-map');const selects=[];headers.forEach((h,i)=>{const label=el('label','');label.append(el('span',h||'(Unnamed column)'));const select=el('select','');for(const [value,name] of [['','Ignore column'],...targets]){const opt=el('option',name);opt.value=value;select.append(opt);}select.value=mapping[i];selects.push(select);select.addEventListener('change',()=>{mapping[i]=select.value;prepared=null;replaceTableContent(preview);});label.append(select);grid.append(label);});mapBox.append(button('Reset to automatic matches',()=>{auto.forEach((v,i)=>{mapping[i]=v;selects[i].value=v;});prepared=null;replaceTableContent(preview);msg('Automatic matches applied. Review before preview.');}),grid);
  const zone=el('select','');for(const [v,l] of [['','Require explicit timezone in source'],['+05:30','Treat timezone-less times as IST'],['Z','Treat timezone-less times as UTC']]){const opt=el('option',l);opt.value=v;zone.append(opt);}const zl=el('label','');zl.append(el('span','Source timestamp timezone (only if missing from CSV)'),zone);zone.addEventListener('change',()=>{prepared=null;replaceTableContent(preview);});mapBox.append(zl);
  const remember=el('input','');remember.type='checkbox';remember.checked=true;const rl=el('label','','smart-check');rl.append(remember,el('span','Remember mapping for this campaign and CSV header layout'));mapBox.append(rl);
  mapBox.append(button('Preview import',()=>{if(!state||loadedText!==area.value)throw Error('CSV changed. Detect columns again.');if(!prepared)prepared=smartPack(rows,mapping,fields,zone.value);replaceTableContent(preview,el('h3',prepared.length+' rows ready'),el('p',mapping.filter(Boolean).length+' mapped columns; '+mapping.filter(x=>!x).length+' ignored. Duplicate external IDs checked at confirmation.','muted'));
   const cols=targets.filter(([k])=>mapping.includes(k)&&k!=='source_id');table(preview,cols.map(x=>x[1]),prepared.slice(0,5).map(r=>cols.map(([k])=>r[k]??r.custom_values[k]??'—')));
   if(prepared.some(r=>!r.source_id))preview.append(el('p','Some rows have no external lead ID. Re-uploading those rows as a new import may create duplicates. No phone-based merging.','muted'));
   preview.append(button('Confirm import',async()=>{if(!prepared||loadedText!==area.value)throw Error('CSV or mapping changed. Preview again.');const data={campaign_id:cid,headers,mapping:[...mapping],remember:remember.checked,known_field_ids:fields.filter(f=>f.visible!==false).map(f=>f.id),rows:prepared};if(new TextEncoder().encode(JSON.stringify({action:'smart_import',op:'import',data})).length>131072)throw Error('Batch too large. Split into smaller batches.');const res=await smartImport('import',data);await drawLeadSheet();msg(res.saved+' leads added; '+res.duplicate_source_ids+' duplicate external IDs skipped; '+res.already_saved+' existing request rows retained.');}));
   const candidateKeys=new Set(fields.filter(f=>f.visible!==false).map(f=>f.id));
   if(mapping.includes('source_id')&&mapping.some(k=>candidateKeys.has(k))&&prepared.every(r=>r.source_id)&&new Set(prepared.map(r=>r.source_id)).size===prepared.length){
    preview.append(el('p','Already imported? Update only blank custom fields for matching external lead IDs. No new leads or standard fields are changed. Existing nonblank values and response history are retained.','muted'));
    preview.append(button('Update missing custom fields',async()=>{if(!prepared||loadedText!==area.value)throw Error('CSV or mapping changed. Preview again.');if(!window.confirm('Fill only missing custom fields on existing leads in this campaign? Existing values, calling history and timestamps will not change. Unmatched IDs will be skipped.'))return;const data={campaign_id:cid,headers,mapping:[...mapping],remember:remember.checked,known_field_ids:fields.filter(f=>f.visible!==false).map(f=>f.id),rows:prepared};if(new TextEncoder().encode(JSON.stringify({action:'smart_import',op:'backfill',data})).length>131072)throw Error('Batch too large. Split into smaller batches.');const res=await smartImport('backfill',data);await drawLeadSheet();msg(res.updated_rows+' existing leads updated; '+res.updated_fields+' missing custom fields filled; '+res.unchanged+' unchanged; '+res.unmatched+' external IDs not found. No new leads added.');}));
   }else preview.append(el('p','To update missing fields, map a visible custom column and a unique external lead ID for every row.','muted'));
  }));
 }),mapBox,preview);root.append(wrap);
}
const leadResponseLabels={on_time:'On Time',late:'Responded Late',overdue:'Delayed',awaiting:'Awaiting Response'};
const leadResponseWindow=7200000;
const leadSheetPageSize=50;
const leadSummaryLimit=1000;

function leadResponse(l,serverTime){
 const responded=Boolean(l.first_customer_response_at);
 const end=l.first_customer_response_at||serverTime;
 if(!l.entered_at||!end)return null;
 const elapsed=new Date(end)-new Date(l.entered_at);
 if(!Number.isFinite(elapsed))return null;
 const late=elapsed>leadResponseWindow;
 return {elapsed,status:responded?(late?'late':'on_time'):(late?'overdue':'awaiting')};
}
function leadResponseCell(l,serverTime){
 const response=leadResponse(l,serverTime);
 if(!response)return ui15Badge('Unavailable');
 const {elapsed,status}=response;
 const delay=status==='late'||status==='overdue'?' · '+elapsedLabel(elapsed-leadResponseWindow)+(status==='late'?' late':' overdue · Lead freshness risk'):'';
 return ui15Badge(leadResponseLabels[status]+' · '+elapsedLabel(elapsed)+delay,ui15ResponseTones[status]);
}
async function readLeadResponses(query,firstPage,asOf,signal){
 if(!asOf||!Number.isFinite(Date.parse(asOf)))throw Error('Response time unavailable');
 const groups=Object.fromEntries(Object.keys(leadResponseLabels).map(status=>[status,[]]));
 const seen=new Set();
 for(let offset=0;offset<=leadSummaryLimit;offset+=leadSheetPageSize){
  signal.throwIfAborted();
  const page=offset===0&&firstPage?firstPage:await leads('detail',{...query,offset},signal);
  signal.throwIfAborted();
  if(!Array.isArray(page?.rows)||page.rows.length>leadSheetPageSize)throw Error('Invalid lead page');
  for(const lead of page.rows){
   if(!lead.id||seen.has(lead.id)||seen.size>=leadSummaryLimit)throw Error('Lead summary incomplete');
   const response=leadResponse(lead,asOf);
   if(!response)throw Error('Lead response unavailable');
   seen.add(lead.id);
   groups[response.status].push(lead);
  }
  if(page.rows.length<leadSheetPageSize)return groups;
 }
 throw Error('Lead summary incomplete');
}

async function drawLeadSheet(){
 leadSummaryRequest?.abort();
 const root=$('coreBody'),s=leadState,c=s.campaign,cid=c.campaign_id,list=navCopy(leadListState);
 const query={campaign_id:cid,month:s.month?s.month+'-01':'',search:s.search};
 const d=await r3fPrepare(()=>leads('detail',{...query,offset:s.offset}));
 if(leadState!==s)return;
 const remember=()=>{
  const state=navCopy(s);
  navEnter('lead-sheet:'+cid,async()=>{leadState=navCopy(state);leadListState=navCopy(list);await drawLeadSheet();});
 };
 remember();show('core');r3fReadyRead();
 const frame=navCurrent;
 replaceTableContent(root,el('p','CUSTOMER LEADS · STAGING','eyebrow'),ap2LeadHero(c),s.from_daily?button('Back to daily entry',navBack):button('Back to campaigns',()=>openLeads(false)));
 ap2Screen(root,10);const heading=root.querySelector('h1');
 if(navCurrent!==frame||!heading.isConnected||leadState!==s)return;
 const fields=d.fields.filter(f=>f.visible);root.append(el('p',editable()&&d.can_manage?'Lead entry & follow-up access':editable()&&d.customer_access?'Your leads · calling and follow-up only':'Read-only audit','muted'));
 const toolbar=ap2('div','toolbar');toolbar.append(readButton('Refresh',drawLeadSheet),button('All months',()=>{s.month='';s.offset=0;s.responseStatus='';s.responseOffset=0;return drawLeadSheet()}));if(superAdmin()&&!accountView&&c.project_id)toolbar.append(button('View customer account',()=>openLinkedCustomerView(c)));root.append(toolbar);form(root,[['month','Lead month (blank = all)',s.month,{type:'month'}],['search','Search name / mobile / email / city',s.search,{max:200}]],'Apply filters',async v=>{s.month=v.month;s.search=v.search;s.offset=0;s.responseStatus='';s.responseOffset=0;await drawLeadSheet();},true);
 if(editable()&&d.can_manage){const cols=el('details','','record');cols.append(el('summary','Manage custom columns'),el('p','Hide retains historic data. Rename affects the heading, not the stored field identity. Up to 40 per campaign.','muted'));form(cols,[['label','New column name','',{max:100,required:true}]],'Add column',async v=>{await leads('field_add',{campaign_id:cid,label:v.label});await drawLeadSheet();msg('Column added.');});for(const f of d.fields)form(cols,[['label','Column label',f.label,{max:100,required:true}],['visible','Visibility',String(f.visible),{options:[['true','Visible'],['false','Hidden — retain data']]}]],'Save column',async v=>{await leads('field_edit',{campaign_id:cid,field_id:f.id,version:f.version,label:v.label,visible:v.visible==='true'});await drawLeadSheet();msg('Column updated.');});root.append(cols);
 const add=el('details','','record');add.append(el('summary','Add lead'));let req=crypto.randomUUID();form(add,leadDetailFields(fields),'Add lead',async v=>{const r=await leads('bulk_add',{campaign_id:cid,rows:[{request_id:req,...packLead(v,fields)}]});await drawLeadSheet();msg(r.saved?'Lead added. Customer timer started.':'Lead already saved.');});root.append(add);drawBulkLead(root,cid,fields);}
 const tools=ap2('details','panel');tools.append(ap2('summary','','Manage leads / import'));const toolNodes=[...root.querySelectorAll(':scope > details.record')];for(const node of toolNodes)tools.append(node);if(toolNodes.length)root.append(tools);
 const tableBox=section(root,'Lead sheet');
 tableBox.classList.add('lead-grid');
 const summary=el('div','','ui15-lead-summary');
 const countNote=el('p','Counting response statuses for the selected month and search…','muted');
 countNote.setAttribute('role','status');
 const grid=el('div','','v2-kpis ap2-stats');
 const warnings=el('div','');
 summary.append(el('h3','Customer response'),countNote,grid,warnings);
 const responseNote=el('p','Response time starts at CRM entry and counts recorded customer actions.','muted');
 const scrollHint=el('p','Choose Cards or Compact list on phone; Sheet shows every column on desktop.','muted ui15-table-hint');
 const results=el('div','','lead-results');
 tableBox.append(summary,responseNote,scrollHint,results);
 let groups=null;
 const cards=[];
 const heads=['Lead date','Name','Mobile','Email','City',...fields.map(f=>f.label),'CRM entry','Talked','Responsed',...leadStages.flatMap(([_,name])=>[name,'Timestamp']),'Customer response','Open'];
 function renderRows(focusPage=false){
  const selected=groups&&s.responseStatus;
  const matches=selected?groups[selected]:d.rows;
  const offset=selected?s.responseOffset:0;
  const rows=matches.slice(offset,offset+leadSheetPageSize);
  const nav=el('div','','actions ui15-pagination');
  const previous=selected?offset>0:s.offset>0;
  const next=selected?offset+leadSheetPageSize<matches.length:rows.length===leadSheetPageSize;
  const pageButton=(label,step)=>button(label,()=>{
   if(!selected){s.offset+=step;return drawLeadSheet();}
   s.responseOffset+=step;remember();renderRows(true);
  });
  if(previous)nav.append(pageButton('Previous',-leadSheetPageSize));
  if(next)nav.append(pageButton('Next',leadSheetPageSize));
  replaceTableContent(results);
  if(!rows.length)results.append(el('p','No leads in this view.','muted'));
  else{
   table(results,heads,rows.map(l=>[l.lead_date,l.name,l.mobile,l.email,l.city,...fields.map(f=>l.custom_values[f.id]),stamp(l.entered_at),l.talked?'✓':'—',l.responded?'✓':'—',...leadStages.flatMap(([key])=>[l.followups[key]?.status,stamp(l.followups[key]?.timestamp)]),leadResponseCell(l,d.server_time),(()=>{const actions=el('div','','approved-lead-actions');if(editable()&&d.can_followup&&d.customer_access&&me.roles.includes('CUSTOMER')&&!auditMode)actions.append(customerDialControl(l,'Lead'));actions.append(button('Open',()=>drawLeadRecord(l,d,fields)));return actions;})()]));
   const viewport=results.querySelector('.table-scroll');
   viewport.tabIndex=0;
   viewport.setAttribute('role','region');
   viewport.setAttribute('aria-label','Lead records table');
   if(focusPage)viewport.focus({preventScroll:true});
  }
  const from=selected?offset:s.offset;
  if(rows.length)nav.prepend(el('small',(from+1)+'–'+(from+rows.length)+(selected?' of '+matches.length:''),'muted'));
  results.append(nav);
 }
 for(const [status,label] of Object.entries(leadResponseLabels)){
  const card=v2Card(label,'…','','',()=>{
   s.responseStatus=s.responseStatus===status?'':status;
   s.responseOffset=0;remember();
   for(const [key,option] of cards)option.setAttribute('aria-pressed',String(key===s.responseStatus));
   renderRows();
  },'accent',ui15ResponseTones[status]);
  card.classList.add('ap2-tone','ap2-'+({on_time:'green',late:'amber',overdue:'red',awaiting:'blue'})[status]);card.disabled=true;
  card.setAttribute('aria-pressed','false');
  cards.push([status,card]);grid.append(card);
 }
 renderRows();
 const request=new AbortController();
 leadSummaryRequest=request;
 void readLeadResponses(query,s.offset===0?d:null,d.server_time,request.signal).then(result=>{
  if(navCurrent!==frame||!summary.isConnected||request.signal.aborted)return;
  groups=result;
  if(s.responseStatus&&!groups[s.responseStatus]?.length)s.responseStatus='';
  if(s.responseStatus)s.responseOffset=Math.min(s.responseOffset||0,Math.floor((groups[s.responseStatus].length-1)/leadSheetPageSize)*leadSheetPageSize);
  for(const [status,card] of cards){
   card.querySelector('.v2-value').textContent=groups[status].length.toLocaleString('en-IN');
   card.disabled=!groups[status].length;
   card.setAttribute('aria-pressed',String(status===s.responseStatus));
  }
  countNote.textContent='Counts cover all leads matching the selected month and search.';
  ui15Alert(warnings,groups.overdue.length,'leads overdue without a response');
  if(s.responseStatus)renderRows();
 }).catch(()=>{
  if(navCurrent!==frame||!summary.isConnected||request.signal.aborted)return;
  for(const [,card] of cards)card.querySelector('.v2-value').textContent='—';
  countNote.textContent='Response totals are unavailable for this view. Try refreshing or narrowing the month or search.';
 }).finally(()=>{if(leadSummaryRequest===request)leadSummaryRequest=null;});
}

async function openDirectCallSheet(campaign,leadId){
 const d=await r3fPrepare(()=>leads('detail',{campaign_id:campaign.campaign_id,lead_id:leadId}));
 const l=d.rows.find(x=>x.id===leadId);if(!l)throw Error('Lead no longer available in this view. Refresh Follow-up Monitoring.');
 navEnter('followup-call:'+campaign.campaign_id+':'+leadId,()=>openDirectCallSheet(campaign,leadId));r3fReadyRead();leadState={campaign,month:'',search:'',offset:0};show('core');drawLeadRecord(l,d,d.fields.filter(f=>f.visible),{campaign,leadId});
}
// Click-to-call uses the lead's stored number, not an API write or a call attempt.
function leadDialNumber(raw){const value=String(raw??'').trim();if(!/^\+?[0-9() .-]+$/.test(value))return '';const number=value.replace(/[() .-]/g,'');return /^\+?[0-9]{7,15}$/.test(number)?number:'';}
function customerDialControl(l,label){const number=leadDialNumber(l.mobile),wrap=el('div','','call-dial-control');if(!number){const unavailable=el('button','Call Now','call-dial-unavailable');unavailable.type='button';unavailable.disabled=true;wrap.append(unavailable,el('small','No valid phone number available','muted'));return wrap;}const link=el('a','','call-dial-link');link.href='tel:'+number;link.setAttribute('aria-label','Call Now — '+label+' — '+number);const icon=approvedIcon('ui15-phone');link.append(icon,el('span','Call Now'));wrap.append(link,el('small',number,'muted'));return wrap;}
function rmDialPreview(label){const wrap=el('div','','call-dial-control'),b=el('button','','call-dial-unavailable');b.type='button';b.disabled=true;b.setAttribute('aria-label','Call Now — '+label+' — RM read-only');const icon=approvedIcon('ui15-phone');b.append(icon,el('span','Call Now'));wrap.append(b,el('small','RM view only · Customer calls','muted'));return wrap;}
function drawLeadRecord(l,d,fields,direct=null){const state=navCopy(leadState),list=navCopy(leadListState),key=(direct?'followup-call:':'lead:')+state.campaign.campaign_id+':'+l.id;const restore=async()=>{
 if(direct)return openDirectCallSheet(direct.campaign,direct.leadId);
 leadState=navCopy(state);leadListState=navCopy(list);
 const fresh=await r3fPrepare(()=>leads('detail',{campaign_id:state.campaign.campaign_id,month:state.month?state.month+'-01':'',search:state.search,offset:state.offset}));navEnter(key,restore);show('core');r3fReadyRead();const row=fresh.rows.find(x=>x.id===l.id);if(!row){await drawLeadSheet();msg('Lead no longer available in this view.');return;}drawLeadRecord(row,fresh,fresh.fields.filter(f=>f.visible));};navEnter(key,restore);const root=$('coreBody'),cid=leadState.campaign.campaign_id;replaceTableContent(root,el('h1',l.name||l.mobile||l.email),direct?button('Back to follow-up monitoring',navBack):button('Back to lead sheet',drawLeadSheet));ap2Screen(root,10);if(direct)root.append(el('p',[direct.campaign.customer,direct.campaign.business,direct.campaign.campaign].filter(Boolean).join(' · '),'muted'));const g=el('div','','info-grid approved-lead-details ap2-contact');for(const [k,v] of [['Lead date',l.lead_date],['Mobile',l.mobile],['Email',l.email],['City',l.city],['Original generated time',stamp(l.generated_at)],['CRM entry',stamp(l.entered_at)],['First customer response',stamp(l.first_customer_response_at)],...fields.map(f=>[f.label,l.custom_values[f.id]])])info(g,k,textOrDash(v));if(!d.customer_access)info(g,'Developer entry delay',l.generated_at?elapsedLabel(new Date(l.entered_at)-new Date(l.generated_at)):'Unknown — source timestamp not supplied');const detailHero=ap2('div','panel detailhero tone '+({on_time:'green',late:'amber',overdue:'red',awaiting:'blue'})[leadResponse(l,d.server_time)?.status]),main=ap2('div','leadmain'),copy=ap2('div','leadname');
 copy.append(ap2('strong','',l.name||l.mobile||l.email),ap2('span','',textOrDash(l.mobile)));main.append(ap2('span','avatar',ap2Initials(l.name)),copy,leadResponseCell(l,d.server_time));detailHero.append(main);
 if(editable()&&d.can_followup&&d.customer_access&&me.roles.includes('CUSTOMER')&&!auditMode)detailHero.append(customerDialControl(l,'Lead'));
 root.querySelector('h1')?.remove();root.append(detailHero,g);
 if(editable()&&d.can_manage){const edit=el('details','','record');edit.append(el('summary','Edit original lead details'));form(edit,leadDetailFields(fields,l),'Save lead details',async v=>{await leads('lead_edit',{campaign_id:cid,lead_id:l.id,version:l.version,...packLead(v,fields)});await (direct?navBack():navParent(drawLeadSheet));msg('Lead updated. Original entry and response timestamps retained.');});root.append(edit);}
 const f=section(root,'Calling & follow-ups');f.classList.add('approved-followup');const save=async(field,value)=>{await leads('followup',{campaign_id:cid,lead_id:l.id,version:l.version,field,value});await (direct?navBack():navParent(drawLeadSheet));msg('Follow-up saved.');};for(const [key,label] of [['talked','Talked'],['responded','Responsed']]){const row=el('div','','section-head');const lab=el('label',label);const chk=el('input','');chk.type='checkbox';chk.checked=l[key];chk.disabled=!editable()||!d.can_followup;if(auditMode)row.append(el('span',label+': '+(l[key]?'Yes':'No')));else{lab.prepend(chk);row.append(lab);}if(editable()&&d.can_followup)row.append(button('Save '+label,()=>save(key,chk.checked)));f.append(row);}for(const [key,label] of leadStages){const box=el('div','','record approved-call-stage');box.append(approvedAddIcon(el('strong',label),'ui15-phone'),el('p',textOrDash(l.followups[key]?.status)+' · '+stamp(l.followups[key]?.timestamp),'muted'));if(editable()&&d.can_followup){const dial=me.roles.includes('CUSTOMER')&&d.customer_access&&!auditMode;const area=dial?el('div','','call-stage-actions'):box;if(dial)box.append(area);form(area,[['status','Calling result',l.followups[key]?.status||'',{options:[['','— Clear status —'],...leadStatuses.map(x=>[x,x])]}]],'Save '+label,v=>save(key,v.status));if(dial)area.append(customerDialControl(l,label));}if(!auditMode&&me.roles.includes('RM')&&!me.roles.includes('CUSTOMER')){const preview=rmDialPreview(label);if(!d.can_followup){const area=el('div','','call-stage-actions'),read=el('div','');while(box.firstChild)read.append(box.firstChild);area.append(read,preview);box.append(area);}else box.append(preview);}f.append(box);}
 const history=section(root,'Activity history');const load=async(offset=0)=>{const rows=await leads('history',{campaign_id:cid,lead_id:l.id,offset});replaceTableContent(history,el('h2','Activity history'));for(const e of rows){const box=el('div','','record');box.append(el('strong',e.event_type),el('p',e.actor+' · '+stamp(e.recorded_at),'muted'));if(e.event_type==='FOLLOWUP')box.append(el('p',(leadStages.find(([key])=>key===e.detail.field)?.[1]||e.detail.field.replaceAll('_',' '))+': '+textOrDash(e.detail.after)));else if(e.event_type==='DETAILS')box.append(el('p',e.detail?.method==='CSV_MISSING_CUSTOM_FIELDS'?'Missing custom fields filled from CSV; original entry and calling history preserved.':'Original lead details revised; previous values retained in audit.'));history.append(box);}if(!rows.length)history.append(el('p','No activity history available.','muted'));const nav=el('div','','actions');if(offset)nav.append(button('Newer',()=>load(offset-50)));if(rows.length===50)nav.append(button('Older',()=>load(offset+50)));history.append(nav);};history.append(button('View activity',()=>load()));
 const modes=ap2('div','modes');const contact=ap2('div','panel');for(const n of [...root.children])if(n!==detailHero&&n!==f&&n!==history&&n.tagName!=='BUTTON')contact.append(n);root.insertBefore(modes,detailHero.nextSibling);modes.after(contact);
 const panels=[f,contact,history];const choose=i=>{panels.forEach((n,j)=>n.hidden=i!==j);[...modes.children].forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));};['Calls & follow-ups','Contact details','Activity'].forEach((label,i)=>{const b=ap2('button','',label);b.type='button';b.prepend(ap2Icon(i===0?'ui15-phone':i===1?'♙':'◷'));b.onclick=()=>choose(i);modes.append(b);});choose(0);
}
// UI.3 — approved Purple V2. Read-only presentation over existing authorized endpoints.
const navIcons={'Follow-up Monitoring':'ui15-phone','My Follow-ups':'ui15-phone','Campaign Performance Reports':'▧','Daily Lead Entry':'ui15-calendar','Developer Lead Entry Monitoring':'ui15-calendar','Customer Scoreboard':'ui15-chart','My Performance Scoreboard':'ui15-chart','Team':'♙','Customers':'♙','Dashboard':'ui15-grid','Project Continuity':'◷','Payment Analytics':'₹','Payment History':'₹','Monthly Primary Projects':'▤','Primary Project':'▤','Major Projects':'▣','Major Project':'▣','Meta Ads Live Projects':'◎','Google Ads Live Projects':'◎','Developer & RM Directories':'♙','User Management':'ui15-shield','Campaign Management':'ui15-target','Weekly & Monthly Reports (legacy)':'▧','Customer Leads':'☷','My Leads':'☷','My Services':'▣','Customer Login Linking':'↔','Change Password':'⚙'};
// Local SVG line icons; no external CDN, no HTML injection from records.
const iconPaths={'ap2-search':'M11 3a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM17 17l5 5','ap2-meta':'M3 14C3 8 5 5 8 5c4 0 7 14 11 14 2 0 3-2 3-5 0-5-2-9-5-9-5 0-8 14-12 14-2 0-3-2-3-5z','ap2-google':'M6 20H3l9-16h3l9 16h-5L12 7M3 20h8l3-5','ap2-chevron':'M9 5l7 7-7 7','ap2-arrow':'M6 18L18 6M8 6h10v10','ap2-globe':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18','r3e-list':'M4 6h2m3 0h11M4 12h2m3 0h11M4 18h2m3 0h11','r3e-refresh':'M20 11a8 8 0 1 0-2.2 6.2M20 4v7h-7','d-minus':'M5 12h14','hv-business':'M4 21V6h16v15H4zM8 6V3h8v3M8 10h2m4 0h2m-8 4h2m4 0h2M10 21v-4h4v4','⌂':'M3 10l9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z','₹':'M6 4h12M6 8h12M7 4c8 0 8 9 0 9H6l11 8','▤':'M12 3 3 8l9 5 9-5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5','▣':'M3 4h18v13H3zM8 21h8M12 17v4','◎':'M4 11l12-5v12L4 13zM16 6l4-2v16l-4-2M6 14l2 6h3l-2-5','♙':'M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M17 4a4 4 0 0 1 0 7M20 21v-2a4 4 0 0 0-3-4','◉':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8v4l4 2','▧':'M6 3h9l4 4v14H5V3zM14 3v5h5M8 12h8M8 16h8','☷':'M3 4h18v16H3zM3 9h18M3 14h18M9 4v16','↔':'M3 7h17m-5-4 5 4-5 4M21 17H4m5-4-5 4 5 4','⚙':'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9 3h6l1 3 3 1 2 4-2 4-3 1-1 5H9l-1-5-3-1-2-4 2-4 3-1z','✓':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 12l3 3 5-6','◷':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2','!':'M12 3 2 20h20L12 3zM12 9v5m0 3h.01','ui15-hourglass':'M7 3h10M7 21h10M8 3v4c0 2 2 3 4 5-2 2-4 3-4 5v4M16 3v4c0 2-2 3-4 5 2 2 4 3 4 5v4','ui15-lock':'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3','ui15-pause':'M9 5v14m6-14v14','ui15-grid':'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','ui15-target':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 11v2','ui15-chart':'M3 3v18h18M7 17l5-7 4 3 5-7','ui15-calendar':'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18M8 15h3m3 0h2','ui15-phone':'M5 3h4l2 5-3 2a13 13 0 0 0 6 6l2-3 5 2v4c0 2-1 3-3 3C9 22 2 15 2 6c0-2 1-3 3-3z','ui15-shield':'M12 3l8 3v6c0 5-4 8-8 10-4-2-8-5-8-10V6zM8 12l3 3 5-6','wallet':'M3 6h16v14H3zM3 6l14-3v3M14 11h7v5h-7z'};
function uiIcon(key,cls='v2-icon'){const box=el('span','',cls);box.setAttribute('aria-hidden','true');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.65');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',iconPaths[key]||'M4 4h16v16H4z');svg.append(path);box.append(svg);return box;}
function decorateMenu(){for(const b of $('menu').querySelectorAll('button')){const name=b.textContent;b.dataset.menu=name;b.setAttribute('aria-label',name);if(r539DesktopActive&&r539Open)b.removeAttribute('title');else b.title=name;const icon=uiIcon(navIcons[name]||'•','nav-icon');b.replaceChildren(icon,el('span',name,'nav-label'));const warm=()=>r3fPrioritizeMenu(name);b.addEventListener('pointerenter',warm,{passive:true});b.addEventListener('touchstart',warm,{passive:true});b.addEventListener('focus',warm);}syncMenu();}
function syncMenu(){const k=navCurrent?.key||'';let label=k==='dashboard'?'Dashboard':k.startsWith('r4-')?'Payment History':k==='daily-entry'?dailyEntryMenu():k.startsWith('team-')?'Team':k.startsWith('customers-')?'Customers':k.startsWith('continuity')?'Project Continuity':(k==='payment-overview'||k==='payment-leaderboard')?'Payment Analytics':k.startsWith('pay:')?'Payment Analytics':k==='directory'?'Developer & RM Directories':k==='users'||k==='reset'?'User Management':(k==='change'||k==='view-password')?'Change Password':k.startsWith('campaign')?'Campaign Management':(k.startsWith('weekly-')||k.startsWith('monthly-'))?'Campaign Performance Reports':k.startsWith('report')?'Weekly & Monthly Reports (legacy)':(k.startsWith('followup-'))?(me?.roles.includes('CUSTOMER')?'My Follow-ups':'Follow-up Monitoring'):k==='scoreboard'?(me?.roles.includes('CUSTOMER')?'My Performance Scoreboard':'Customer Scoreboard'):k.startsWith('lead')?(me?.roles.includes('CUSTOMER')?'My Leads':'Customer Leads'):k==='portal-links'?'Customer Login Linking':k==='my-services'?'My Services':k.startsWith('list:')||k.startsWith('project:')||k==='intake'?viewState.label:'';for(const b of $('menu').querySelectorAll('button[data-menu]')){if(b.dataset.menu===label)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}}
const mobileLayout=matchMedia('(max-width:800px)');
function syncMenuToggle(){
 const mobileOpen=document.body.classList.contains('mobile-menu-open');
 da1572Layout.setMobileMenu(mobileOpen);
 $('menuToggle').setAttribute('aria-expanded',String(mobileOpen));
}
function closeMobileMenu(){if(document.body.classList.contains('mobile-menu-open'))document.body.classList.remove('mobile-menu-open');syncMenuToggle();}
$('menuToggle').addEventListener('pointerdown',()=>{if(me&&!me.mustChangePassword)r3fWarmMenuViews(0);},{passive:true});
$('menuToggle').addEventListener('click',()=>{
 if(r539DesktopActive)return;
 const opened=document.body.classList.toggle('mobile-menu-open');
 syncMenuToggle();
 if(opened){r3fWarmMenuViews(0);$('menu').querySelector('button[aria-current="page"]:not(:disabled), button:not(:disabled)')?.focus({preventScroll:true});}
});
$('menu').addEventListener('click',e=>{if(e.target.closest('button:not(:disabled)'))closeMobileMenu();},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('mobile-menu-open')){closeMobileMenu();dockAccount.focus();}});
mobileLayout.addEventListener('change',()=>closeMobileMenu());syncMenuToggle();
da1572Layout.installKeyboardViewport();
function menuAction(name){const b=[...$('menu').querySelectorAll('button[data-menu]')].find(x=>x.dataset.menu===name);if(b)b.click();}
// UI.15 — universal presentation tokens. No authorization, timing or write logic.
const ui15ToneIcons={green:'✓',orange:'◷',red:'!',blue:'ui15-hourglass',grey:'ui15-lock',violet:'ui15-pause'};
const ui15ResponseTones={on_time:'green',late:'orange',overdue:'red',awaiting:'blue'};
const ui15TaskTones={completed_on_time:'green',zero_on_time:'green',completed_late:'orange',zero_late:'orange',overdue:'red',pending:'blue',upcoming:'blue',review:'orange',stopped:'grey',waiting:'grey',unassigned:'grey'};
const ui15CampaignTones={LIVE:'green',TEMPORARILY_CLOSED:'violet',PERMANENTLY_CLOSED:'red',ON_HOLD:'violet',CUSTOMER_DELAY:'orange'};
const ui15AccountTones={ACTIVE:'green',INACTIVE:'grey',DISABLED:'grey',DEACTIVATED:'grey',RESETTING:'blue',PENDING:'blue'};
const ui15PaymentTones={received:'green',pending:'blue',partial:'violet',overdue:'red'};
function ui15Tone(node,tone){if(Object.hasOwn(ui15ToneIcons,tone)){node.classList.add('ui15-tone');node.dataset.ui15Tone=tone;}return node;}
function ui15Badge(label,tone,iconKey=null){if(!Object.hasOwn(ui15ToneIcons,tone))return el('span',textOrDash(label),'muted');const b=ui15Tone(el('span','','ui15-badge'),tone);b.append(uiIcon(iconKey||ui15ToneIcons[tone],'ui15-status-icon'),el('span',textOrDash(label)));return b;}
function ui15CampaignBadge(status){return ui15Badge(status ? statusLabel(status) : status,ui15CampaignTones[status],status==='PERMANENTLY_CLOSED'?'ui15-lock':null);}
const ui15ProjectTones={OPERATIONAL:'green',DRAFT:'blue'};
const ui15ContinuityTones={LIVE:'green',Closed:'grey','Paused / not live':'violet','Not started':'blue'};
function ui15ProjectBadge(state){return ui15Badge(state,ui15ProjectTones[state]);}
function ui15AccountBadge(state){return ui15Badge(state,ui15AccountTones[state]);}
function ui15WeeklyTone(status){const k=String(status??'').trim().toLowerCase().replaceAll('_',' ').replace(/\s+/g,' ');return ({'submitted':'green','submitted on time':'green','submitted late':'orange','overdue':'red','pending':'blue','upcoming':'blue','due':'blue','due now':'blue','not due':'blue','locked':'grey','not applicable':'grey','not eligible':'grey'})[k];}
function ui15LedgerBadges(period){
 const expected=Math.round(Number(period.expected)*100),v=Math.round(Number(period.verified_total)*100);
 if(period.expected==null||period.verified_total==null||!Number.isFinite(expected)||!Number.isFinite(v))return [];
 return [ui15PaymentBadges({period,v,balance:Math.max(0,expected-v)})];
}
const paymentOverdue=entry=>entry.balance>0&&entry.period.due&&entry.period.due<istDate();
function ui15PaymentBadges(entry){const b=el('div','','ui15-badge-group');if(entry.v>0)b.append(ui15Badge('Received','green'));if(entry.balance>0){b.append(ui15Badge('Pending','blue'));if(entry.v>0)b.append(ui15Badge('Partial','violet','wallet'));if(paymentOverdue(entry)){b.dataset.ui15Tone='red';b.append(ui15Badge('Overdue','red'));}}if(!b.childNodes.length)b.append(el('span','—','muted'));return b;}
function ui15Alert(parent,count,label,before=null){if(!(Number(count)>0))return;const a=ui15Tone(el('div','','ui15-alert'),'red');a.append(uiIcon('!','ui15-status-icon'),el('span',String(count)+' '+label));parent.insertBefore(a,before);}
function v2Card(label,value,detail,icon,fn,tone='accent',statusTone=null){const b=readButton('',fn);b.className='v2-card tone-'+tone;const semantic=statusTone??ui15PaymentTones[tone];ui15Tone(b,semantic);b.classList.add('ui15-card');const top=el('span','','v2-card-top');top.append(uiIcon(tone==='partial'?'wallet':ui15ToneIcons[semantic]||icon),el('span','›','v2-arrow'));b.append(top,el('span',label,'v2-label'),el('strong',String(value),'v2-value'));if(detail)b.append(el('span',detail,'v2-sub'));return daPearlFrost.centerKpi(b);}
function v2Quick(root){const wrap=el('div','','v2-section');wrap.append(el('h2','Quick actions'));const grid=el('div','','v2-quick');for(const b of $('menu').querySelectorAll('button[data-menu]')){const n=b.dataset.menu;if(n==='Dashboard')continue;// delegate directly so the existing run() guard is entered only once
 const q=el('button','','v2-quick-item');q.type='button';q.addEventListener('click',()=>menuAction(n));q.append(uiIcon(navIcons[n]||'•'),el('span',n));grid.append(q);}wrap.append(grid);root.append(wrap);}
// Existing list returns authorized rows, including ledger periods for administrators. Bound reads; never present a truncated total as complete.
async function readProjectPages(view,search='',kind=null,signal){const rows=[],seen=new Set();for(let offset=0;offset<500;offset+=50){const batch=await core('list',{view,search,kind,offset},signal);signal?.throwIfAborted();if(!Array.isArray(batch))throw Error('Invalid project list');for(const p of batch){if(seen.has(p.id))throw Error('Project list changed. Refresh to retry.');seen.add(p.id);rows.push(p);}if(batch.length<50)return {rows,complete:true};}return {rows,complete:false};}
async function readOverviewProjects(signal){if(!canOverview())throw Error('Overview is restricted.');const result=await readProjectPages(overviewView(),'',null,signal);if(rmOverview()&&result.rows.some(p=>!p.assignments?.some(a=>a.role==='RM'&&a.id===me.id)))throw Error('Assigned project scope could not be verified. Refresh to retry.');return result;}
function periodTotals(rows){let expected=0,verified=0,pending=0,partial=0,overdue=0;const entries=[];const today=istDate();for(const p of rows){if(!Array.isArray(p.periods))throw Error('Payment details are unavailable.');for(const period of p.periods){const e=Math.round(Number(period.expected)*100),v=Math.round(Number(period.verified_total)*100);if(!Number.isFinite(e)||!Number.isFinite(v))throw Error('Invalid payment totals');const balance=Math.max(0,e-v);expected+=e;verified+=v;pending+=balance;if(balance>0&&v>0)partial+=balance;if(balance>0&&period.due&&period.due<today)overdue+=balance;entries.push({p,period,balance,v});}}return {expected,verified,pending,partial,overdue,entries};}
function paymentHero(t,open){const pct=t.expected>0?t.verified/t.expected*100:0;
 const progress=el('progress','',open?'d-progress':'v2-progress');
 progress.max=100;progress.value=Math.min(100,Math.max(0,pct));
 progress.setAttribute('aria-label','Verified payment collection');
 if(open){
  const panel=el('div','','d-panel d-mint dashboard-payments da1573-verified');
  const link=button('View payments →',()=>openPaymentOverview());
  link.className='d-open';
  panel.append(el('p','Total Verified Payments','d-title'),el('strong',money(t.verified/100),'d-value'),
   el('p',t.expected>0?pct.toFixed(1)+'% of total payable received':'No expected amount recorded','d-label'),
   link,progress);
  panel.children[0].classList.add('da1573-overview-label');panel.children[1].classList.add('da1573-overview-value');panel.children[2].classList.add('da1573-overview-meta');
  return panel;
 }
 const x=ui15Tone(el('div','','v2-hero pf-payment-summary'),'green');
 const head=el('div','','v2-hero-head');const a=el('div','');a.append(el('p','Total Verified Payments','muted'),el('strong',money(t.verified/100),'v2-amount tone-received'),el('p',t.expected>0?pct.toFixed(1)+'% of total payable received':'No expected amount recorded','muted'));head.append(a);x.append(head,progress);return x;}
async function openProjectFrom(view,label,id,ledger=false,kind=null){
 viewState={view,label,kind,offset:0,search:''};
 const restoring=navRestoring,signal=readNavigation?.signal;
 const load=openDetail(id,r3eNeedOptions()),frame=navCurrent,visit=routeVisit;
 const rendered=await load;
 if(!ledger||restoring||!rendered)return;
 const isCurrent=()=>navCurrent===frame&&routeVisit===visit&&!signal?.aborted&&!navQueued;
 if(!isCurrent())return;
 if(typeof $('coreBody').cpSelectTab==='function')$('coreBody').cpSelectTab('payments',true);
 const target=$('paymentLedger');
 if(target)da1572Layout.reveal(target,{isCurrent,focus:true});
 else msg('Payment ledger is unavailable for this project.');
}
function r3ePaymentGroups(entries,filter){
 const groups=new Map();
 for(const x of entries){
  if(!(filter==='verified'?x.v>0:filter==='pending'?x.balance>0:filter==='partial'?x.balance>0&&x.v>0:paymentOverdue(x)))continue;
  let g=groups.get(x.p.id);if(!g){g={p:x.p,entries:[],expected:0,verified:0,balance:0};groups.set(x.p.id,g);}
  g.entries.push(x);g.expected+=Math.round(Number(x.period.expected)*100);g.verified+=x.v;g.balance+=x.balance;
 }
 return [...groups.values()];
}
function r3ePaymentCard(group,filter,view,label){
 const {p,entries,expected,verified,balance}=group,card=el('article','','sw-list-row r3e-payment-card'),head=el('div','','r3e-payment-head'),identity=el('div','','sw-list-identity');
 identity.append(el('strong',p.customer.display_name),el('small',textOrDash(p.customer.business_name)+' · '+textOrDash(p.short_code||p.project_code)));head.append(identity);
 const status=filter==='overdue'?'Overdue':filter==='partial'?'Partial':filter==='verified'?(balance>0?'Part received':'Received'):'Pending';
 card.dataset.swPayTone=filter==='overdue'?'overdue':filter==='partial'?'part':filter==='verified'?(balance>0?'part':'paid'):'unpaid';
 head.append(ui15Badge(status,filter==='overdue'?'red':filter==='partial'?'orange':filter==='verified'&&balance===0?'green':'blue'));card.append(head);
 const fields=el('div','','sw-list-fields r3e-payment-metrics');
 for(const [name,value] of [['Agreed amount',expected],['Verified',verified],['Balance',balance]]){const f=el('div','','sw-list-field');f.append(el('small',name),el('strong',money(value/100)));fields.append(f);}card.append(fields);
 const periods=el('div','','r3e-periods');
 for(const x of entries){const row=el('div','','r3e-period'),a=el('div','','r3e-period-copy'),b=el('div','','r3e-period-value');
  a.append(el('strong',x.period.scope+' · '+(x.period.kind==='RECURRING'?'Month '+x.period.month:'One-time')),el('small','Due: '+dpLabel(x.period.due)));
  b.append(el('strong',money(x.balance/100)),el('small','Outstanding'));row.append(a,b);periods.append(row);}
 card.append(periods);
 const promise=p.payment_v2?.first_promise_date||p.payment_v2?.promise_date;
 if(promise)card.append(el('small','Payment promise: '+dpLabel(promise),'r3e-payment-promise'));
 const open=navAnchor(r3fProjectButton(readButton('View Details →',()=>openProjectFrom(view,label,p.id,false)),view,p.id),'payment-result:'+p.id);open.classList.add('sw-open');card.append(open);return card;
}
// R533: use the existing authorized billing-period ledger; never infer dates or add overlapping balances.
function r533ReceiptMonths(rows,today){
 const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;
 const cents=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Math.round(Number(v)*100))?Math.round(Number(v)*100):NaN;
 const unavailable=()=>({available:false,months:[]});
 if(!validDate(today))return unavailable();
 const byMonth=new Map();let total=0;
 for(const p of rows){
  if(!Array.isArray(p.periods))return unavailable();
  for(const period of p.periods){
   const expected=cents(period.verified_total);if(!Number.isSafeInteger(expected)||expected<0)return unavailable();
   if(!Array.isArray(period.receipts)){if(expected!==0)return unavailable();continue;}
   let sum=0;
   for(const r of period.receipts){
    if(r?.verification_state!=='VERIFIED')continue;
    const amount=cents(r.amount),date=r.received_date;
    if(!Number.isSafeInteger(amount)||amount<0||!validDate(date)||date>today)return unavailable();
    sum+=amount;total+=amount;
    if(!Number.isSafeInteger(sum)||!Number.isSafeInteger(total))return unavailable();
    if(amount>0){const key=date.slice(0,7);byMonth.set(key,(byMonth.get(key)||0)+amount);}
   }
   if(sum!==expected)return unavailable();
  }
 }
 const current=today.slice(0,7),first=[...byMonth.keys()].sort()[0];
 if(!first)return {available:true,months:[],total:0};
 const index=m=>Number(m.slice(0,4))*12+Number(m.slice(5,7))-1;
 const start=index(first),end=index(current);
 if(end-start>1200||end<start)return unavailable();
 const months=[];let cumulative=0;
 for(let i=start;i<=end;i++){
  const key=String(Math.floor(i/12)).padStart(4,'0')+'-'+String(i%12+1).padStart(2,'0');
  const value=byMonth.get(key)||0,previous=months.at(-1)?.value??null;
  cumulative+=value;
  months.push({key,value,previous,cumulative});
 }
 return {available:true,months,total};
}
function r533Change(value,previous){
 if(previous===null)return {text:'No prior month',tone:'neutral'};
 if(previous===0)return value>0?{text:'New collection',tone:'up'}:{text:'No change',tone:'neutral'};
 const pct=(value-previous)/previous*100;
 return {text:pct===0?'0.0%':(pct>0?'↑ +':'↓ −')+Math.abs(pct).toFixed(1)+'%',tone:pct>0?'up':pct<0?'down':'neutral'};
}
function r533RingShare(a,b){
 return Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>=0&&b>=0&&Number.isSafeInteger(a+b)&&a+b>0?a/(a+b)*100:null;
}
function r533Svg(label,viewBox){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox',viewBox);svg.setAttribute('role','img');svg.setAttribute('aria-label',label);return svg;
}
function r533SvgNode(svg,tag,attrs,txt){
 const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
 for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
 if(txt!==undefined)n.textContent=txt;svg.append(n);return n;
}
function r533Donut(a,b,label,first,second,centre,detail){
 const shell=el('div','','r533-donut'),share=r533RingShare(a,b);
 const svg=r533Svg(label+': '+first+' '+money(a/100)+', '+second+' '+(b===null?'not available':money(b/100)),'0 0 240 240');
 const circle={cx:120,cy:120,r:99,fill:'none','stroke-width':19,pathLength:100,transform:'rotate(-90 120 120)'};
 r533SvgNode(svg,'circle',{...circle,stroke:'#dce5ef'});
 if(b===null&&a>0)r533SvgNode(svg,'circle',{...circle,stroke:'#23876b'});
 if(share!==null){
  r533SvgNode(svg,'circle',{...circle,stroke:'#385d99','stroke-dasharray':'100 0'});
  if(share>0)r533SvgNode(svg,'circle',{...circle,stroke:'#17674d','stroke-dasharray':share+' '+(100-share)});
 }
 const center=el('div','','r533-donut-center');center.append(el('small',centre),el('strong',money(a/100)),el('small',detail,'r533-delta'));
 shell.append(svg,center);
 const legend=el('div','','r533-legend');
 for(const [name,value,tone] of [[first,a,'received'],[second,b,'pending']]){
  const row=el('div','','r533-legend-item');row.dataset.tone=tone;row.append(el('span','','r533-dot'),el('span',name),el('strong',value===null?'—':money(value/100)));legend.append(row);
 }
 const panel=el('div','','r533-ring-panel');panel.append(shell,legend);return panel;
}
function r533MonthLabel(key){return new Intl.DateTimeFormat('en-IN',{month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(key+'-01T00:00:00Z'));}
function r533TrendChart(months,lifetime){
 const svg=r533Svg(lifetime?'Cumulative verified billing receipts by month':'Verified billing receipts by month; green increase, red decrease','0 0 340 112');
 const W=340,left=12,right=328,base=84,top=17,n=months.length;
 const values=months.map(m=>lifetime?m.cumulative:m.value),max=Math.max(1,...values);
 const y=v=>base-v/max*(base-top),step=(right-left)/Math.max(1,n),x=i=>left+step*(i+.5);
 for(const pct of [0,.33,.66,1])r533SvgNode(svg,'line',{x1:left,x2:right,y1:y(max*pct),y2:y(max*pct),stroke:'#dce5ef','stroke-dasharray':'3 4'});
 if(lifetime){
  const points=values.map((v,i)=>x(i)+','+y(v)).join(' ');
  r533SvgNode(svg,'polygon',{points:x(0)+','+base+' '+points+' '+x(n-1)+','+base,fill:'#dcefe7'});
  r533SvgNode(svg,'polyline',{points,fill:'none',stroke:'#17674d','stroke-width':2.5,'stroke-linejoin':'round'});
  r533SvgNode(svg,'circle',{cx:x(n-1),cy:y(values.at(-1)),r:3,fill:'#17674d'});
 }else for(let i=0;i<n;i++){
  const m=months[i],tone=r533Change(m.value,m.previous).tone,h=base-y(m.value),width=Math.min(32,step*.66);
  const rect=r533SvgNode(svg,'rect',{x:x(i)-width/2,y:y(m.value),width,height:Math.max(0,h),rx:3,fill:tone==='down'?'#ba4053':tone==='up'?'#26876b':'#6689b7'});
  const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=r533MonthLabel(m.key)+': '+money(m.value/100);rect.append(title);
 }
 const ticks=n<=6?Array.from({length:n},(_,i)=>i):[0,Math.floor((n-1)/2),n-1];
 for(const i of ticks)r533SvgNode(svg,'text',{x:x(i),y:104,'text-anchor':n===1?'middle':i===0?'start':i===n-1?'end':'middle',fill:'#475569','font-size':9},r533MonthLabel(months[i].key));
 return svg;
}
function r533Analytics(rows,t){
 const chart=el('section','','r533-analytics'),head=el('div','','r533-analytics-title');
 head.append(approvedIcon('chart-no-axes-combined'),el('h2','Collection Performance'));chart.append(head);
 const controls=el('div','','r533-period-controls'),content=el('div','','r533-chart-content');
 const today=istDate(),data=r533ReceiptMonths(rows,today);
 // Fail closed if dated records do not reconcile to the existing verified amount.
 const dated=data.available&&data.total===t.verified;
 const months=dated?data.months:[],current=today.slice(0,7);
 let mode='monthly',selected=months.at(-1)?.key||current;
 const buttons={};
 for(const [key,label] of [['monthly','Month-wise'],['lifetime','Lifetime']]){
  const b=el('button',label);b.type='button';b.addEventListener('click',()=>{mode=key;render();});controls.append(b);buttons[key]=b;
 }
 chart.append(controls,content);
 function render(){
  for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(mode===key));
  content.replaceChildren();
  if(mode==='lifetime'){
   if(r533RingShare(t.verified,t.pending)!==null||t.verified===0&&t.pending===0)content.append(r533Donut(t.verified,t.pending,'Lifetime amounts','Received','Pending','Verified receipts','Lifetime total'));
   else content.append(el('p','Lifetime chart unavailable for these amounts.','r533-note'));
   content.append(el('p','Received vs pending amounts. Partial and overdue are included in pending; this is not the collection percentage.','r533-note'));
   if(months.length){content.append(el('h3','Cumulative Collections'),r533TrendChart(months,true),el('p','First dated verified receipt: '+r533MonthLabel(months[0].key)+' · '+r533MonthLabel(months.at(-1).key),'r533-note'));}
   else content.append(el('p',dated?'No dated verified receipts yet.':'Verified receipt dates unavailable or not reconciled for this view.','r533-note'));
   return;
  }
  if(!dated||!months.length){content.append(el('p',dated?'No verified receipts yet.':'Verified receipt dates unavailable or not reconciled for this view. Monthly comparison is not shown.','r533-note'));return;}
  const pick=el('select','');pick.setAttribute('aria-label','Select collection month');
  for(const m of [...months].reverse()){const o=el('option',r533MonthLabel(m.key));o.value=m.key;pick.append(o);}
  pick.value=selected;pick.addEventListener('change',()=>{selected=pick.value;render();content.querySelector('select')?.focus({preventScroll:true});});
  const i=months.findIndex(m=>m.key===selected),m=months[i],change=r533Change(m.value,m.previous);
  content.append(pick,r533Donut(m.value,m.previous,'Selected and previous month verified receipts','Selected month','Previous month','Verified receipts',change.text));
  content.querySelector('.r533-delta').dataset.change=change.tone;
  if(m.key===current)content.append(el('p',m.previous===null?'Month to date · No prior month data.':'Month to date vs previous full month.','r533-note'));
  const windowMonths=months.slice(Math.max(0,i-11),i+1);
  content.append(el('h3','Monthly Payment Trend'),r533TrendChart(windowMonths,false));
  const list=el('div','','r533-month-list');
  for(const item of [...windowMonths].reverse()){
   const delta=r533Change(item.value,item.previous),row=el('div','','r533-month-row'),status=el('span',delta.text,'r533-delta');status.dataset.change=delta.tone;
   row.append(el('span',r533MonthLabel(item.key)),el('strong',money(item.value/100)),status);list.append(row);
  }
  const history=el('details','','r534-month-history');history.append(el('summary','Monthly details · '+windowMonths.length+' months'),list);content.append(history);
 }
 render();return chart;
}

// R534: current assignment attribution only. No cross-account ranking or new privileged endpoint.
const r534CanRank=()=>!!me&&privileged()&&!accountView&&!auditMode;
function r534RMGroups(rows,people=[]){
 const groups=new Map(),seen=new Set(),unassigned=[];
 const add=(id,name)=>{
  if(typeof id!=='string'||!id)return null;
  if(!groups.has(id))groups.set(id,{id,name:String(name||id),rows:[],customers:new Set()});
  return groups.get(id);
 };
 for(const person of people)if(person?.role==='RM')add(person.id,person.name);
 for(const p of rows){
  if(!p?.id||seen.has(p.id)||!Array.isArray(p.assignments))throw Error('RM attribution could not be verified.');
  seen.add(p.id);
  const rms=p.assignments.filter(a=>a.role==='RM');
  if(!rms.length){unassigned.push(p);continue;}
  const ids=new Set(rms.map(a=>a.id));
  if(ids.size!==1||!rms[0].id)throw Error('Conflicting RM assignments. Ranking unavailable.');
  const group=add(rms[0].id,rms[0].name);if(!group)throw Error('RM assignment is invalid.');
  group.rows.push(p);group.customers.add(p.customer?.id||p.id);
 }
 return {groups:[...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'en-IN')||a.id.localeCompare(b.id)),unassigned};
}
function r534RankData(groups,today){
 const entries=[];let monthlyAvailable=true;const months=new Set([today.slice(0,7)]);
 for(const g of groups){
  let verified=0;
  for(const p of g.rows){
   if(!Array.isArray(p.periods))throw Error('Payment data is unavailable.');
   for(const period of p.periods){
    const n=Math.round(Number(period.verified_total)*100);
    if(period.verified_total==null||period.verified_total===''||!Number.isSafeInteger(n)||n<0||!Number.isSafeInteger(verified+n))throw Error('Invalid verified totals.');
    verified+=n;
   }
  }
  const dated=r533ReceiptMonths(g.rows,today);
  if(!dated.available||dated.total!==verified)monthlyAvailable=false;
  for(const m of dated.months)months.add(m.key);
  entries.push({id:g.id,name:g.name,customerCount:g.customers.size,verified,months:new Map(dated.months.map(m=>[m.key,m.value]))});
 }
 return {entries,monthlyAvailable,months:[...months].sort().reverse()};
}
function r534RankOrder(data,period,month){
 if(period==='monthly'&&!data.monthlyAvailable)return null;
 const ranked=data.entries.map(g=>({...g,value:period==='monthly'?(g.months.get(month)||0):g.verified}));
 ranked.sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,'en-IN')||a.id.localeCompare(b.id));
 let rank=0,last=null;
 return ranked.map((g,i)=>{if(g.value!==last)rank=i+1;last=g.value;return {...g,rank};});
}
async function r534Directory(signal){
 if(!r534CanRank())return null;
 try{const d=await core('directory',{},signal);return Array.isArray(d?.people)?d.people:null;}
 catch(e){signal?.throwIfAborted();return null;}
}
function r534LeaderboardLink(rmId){
 const b=readButton('',()=>openPaymentOverview('leaderboard'));b.className='r534-leader-link';
 const copy=el('span','','r533-entry-copy');copy.append(el('strong','RM Collection Leaderboard'),el('small','Compare verified collection performance'));
 const icon=el('span','','approved-icon');icon.setAttribute('aria-hidden','true');
 const trophy=r533Svg('','0 0 24 24');trophy.removeAttribute('role');trophy.setAttribute('aria-hidden','true');
 r533SvgNode(trophy,'path',{d:'M7 3h10v5a5 5 0 0 1-10 0V3ZM7 5H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4M12 13v5m-5 3h10m-8-3h6',fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linecap':'round','stroke-linejoin':'round'});icon.append(trophy);
 b.append(icon,copy,approvedIcon('ap2-chevron'));return b;
}
// A local vector trophy: fixed aspect ratio, animated only on actual page creation.
function r534Trophy(){
 const svg=r533Svg('Golden champion trophy','0 0 150 170');svg.classList.add('r534-trophy-art');
 const ns='http://www.w3.org/2000/svg',node=(parent,tag,attrs)=>{const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));parent.append(n);return n;};
 // Unique SVG IDs keep the gradient scoped even if a cached node is retained.
 const id='r534-gold-'+(++r534Trophy.sequence),defs=node(svg,'defs',{}),gradient=node(defs,'linearGradient',{id,x1:'0%',y1:'0%',x2:'100%',y2:'15%'});
 for(const [offset,color] of [['0%','#99670f'],['18%','#efbf47'],['38%','#fff8c6'],['54%','#e8b23a'],['78%','#ac7214'],['100%','#ffdf80']])node(gradient,'stop',{offset,'stop-color':color});
 const fill='url(#'+id+')';
 const glow=node(svg,'circle',{cx:75,cy:77,r:63,fill:'#fff9d8','fill-opacity':'.48',class:'r534-trophy-glow'});
 const cup=node(svg,'g',{class:'r534-trophy-motion'});
 node(cup,'ellipse',{cx:75,cy:157,rx:55,ry:7,fill:'#80551a',opacity:.16});
 for(const side of [0,1]){
  const group=node(cup,'g',side?{transform:'translate(150 0) scale(-1 1)'}:{});
  node(group,'path',{d:'M38 144 Q1 119 14 62',fill:'none',stroke:'#ad7922','stroke-width':2.6});
  for(let i=0;i<6;i++){
   const x=14+i*2.7,y=67+i*12;
   node(group,'ellipse',{cx:x,cy:y,rx:4.5,ry:10,fill:'#bd9137',transform:'rotate('+(-35-i*7)+' '+x+' '+y+')'});
  }
 }
 const handles='M40 29 H22 C5 29 9 53 19 65 L46 80 M110 29 H128 C145 29 141 53 131 65 L104 80';
 node(cup,'path',{d:handles,fill:'none',stroke:'#996313','stroke-width':11});
 node(cup,'path',{d:handles,fill:'none',stroke:'#f9d978','stroke-width':5.5});
 node(cup,'path',{d:'M32 20 H118 Q117 83 85 96 L84 119 H66 L65 96 Q33 83 32 20Z',fill,stroke:'#a67317','stroke-width':1.4});
 node(cup,'ellipse',{cx:75,cy:20,rx:43,ry:7,fill:'#9d690e',stroke:'#fff0a1','stroke-width':3});
 node(cup,'path',{d:'M42 32 Q42 68 59 81 Q50 52 51 32Z',fill:'#fff9d4',opacity:.85});
 node(cup,'circle',{cx:75,cy:59,r:20,fill:'#d29b30',stroke:'#fff0b3','stroke-width':1.5});
 node(cup,'path',{d:'M75 42 L80 53 L93 55 L84 63 L86 75 L75 69 L64 75 L66 63 L57 55 L70 53Z',fill:'#fff0a3',stroke:'#a87115','stroke-width':.7});
 node(cup,'path',{d:'M64 113 H86 Q90 124 104 129 V136 H46 V129 Q60 124 64 113',fill,stroke:'#966311'});
 node(cup,'rect',{x:42,y:135,width:66,height:17,rx:4,fill:'#6a440c',stroke:'#aa721b'});
 node(cup,'rect',{x:52,y:139,width:46,height:9,rx:2,fill:'#edc45a'});
 const plaque=node(cup,'text',{x:75,y:146,'font-size':6.7,'text-anchor':'middle','font-weight':700,fill:'#68450a'});plaque.textContent='CHAMPION';
 node(cup,'path',{d:'M60 28 L75 27 L53 83 L48 73Z',fill:'#fffde4',class:'r534-trophy-shine'});
 for(const [x,y,s] of [[22,16,7],[127,11,6],[139,68,6],[15,95,5],[114,117,5]]){
  node(svg,'path',{d:'M'+x+' '+(y-s)+' l'+s*.3+' '+s*.7+' '+s*.7+' '+s*.3+' '+(-s*.7)+' '+s*.3+' '+(-s*.3)+' '+s*.7+' '+(-s*.3)+' '+(-s*.7)+' '+(-s*.7)+' '+(-s*.3)+' '+s*.7+' '+(-s*.3)+' Z',fill:'#fffde9',stroke:'#cca342','stroke-width':.6,class:'r534-trophy-spark'});
 }
 return svg;
}
r534Trophy.sequence=0;
function r534Champion(winner,mode,month,joint){
 const card=el('article','','r534-champion'),copy=el('div','','r534-champion-copy');
 copy.append(el('span',joint?'JOINT NO. 1':'NO. 1 RM','r534-champion-badge'),el('small',mode==='monthly'?'COLLECTION CHAMPION':'ALL-TIME CHAMPION','r534-champion-kicker'),el('h2',winner.name),el('small','Verified collection'),el('strong',money(winner.value/100),'r534-champion-value'));
 const main=el('div','','r534-champion-main'),art=el('div','','r534-trophy-box');art.append(r534Trophy());main.append(copy,art);
 const meta=el('div','','r534-champion-meta');meta.append(el('span',winner.customerCount+' assigned customers'),el('span',mode==='monthly'?r533MonthLabel(month):'Lifetime'));
 card.append(main,meta,el('p','Your dedication sets the standard!','r534-champion-ribbon'));
 return card;
}
function r534Leaderboard(parent,groups,directoryAvailable,rmId){
 const today=istDate(),data=r534RankData(groups,today),head=el('div','','r534-leader-period'),controls=el('div','','r533-period-controls'),content=el('div','','r534-leader-content');
 let mode='monthly',month=today.slice(0,7);const buttons={};
 for(const [key,label] of [['monthly','Month-wise'],['lifetime','Lifetime']]){
  const b=el('button',label);b.type='button';b.onclick=()=>{if(mode!==key){mode=key;render();}};buttons[key]=b;controls.append(b);
 }
 const pick=el('select','');pick.setAttribute('aria-label','Leaderboard month');
 for(const key of data.months){const o=el('option',r533MonthLabel(key));o.value=key;pick.append(o);}
 pick.value=month;pick.onchange=()=>{month=pick.value;render();};
 head.append(controls,pick);parent.append(head,el('p','Verified collections · Current RM assignments. Unassigned customers are excluded from ranking.','r534-analytics-note'));
 if(!directoryAvailable)parent.append(el('p','RM directory unavailable. Showing assigned RMs only.','r534-analytics-note'));
 parent.append(content);
 function render(){
  for(const [key,b] of Object.entries(buttons))b.setAttribute('aria-pressed',String(mode===key));
  pick.hidden=mode!=='monthly';content.replaceChildren();
  const ranked=r534RankOrder(data,mode,month);
  if(!ranked){content.append(el('p','Monthly ranking unavailable: one or more assigned ledgers have missing or unreconciled verified receipt dates. Lifetime totals remain available.','r534-analytics-note'));return;}
  if(!ranked.length){content.append(el('p','No relationship managers to rank.','r534-analytics-note'));return;}
  if(ranked[0].value>0)content.append(r534Champion(ranked[0],mode,month,ranked[1]?.rank===1));
  else content.append(el('p','No verified collections in this period. No champion yet.','r534-analytics-note'));
  const list=el('section','','r534-rank-list');list.append(el('h2','Collection Rankings'));
  for(const r of ranked){
   const item=readButton('',()=>openPaymentOverview('all',r.id));item.className='r534-rank-row';item.dataset.rank=r.value>0?String(Math.min(r.rank,4)):'4';item.setAttribute('aria-label','View payment analytics for '+r.name);
   const copy=el('span','','r534-rank-name');copy.append(el('strong',r.name),el('small',r.customerCount+' assigned customers'));
   const val=el('span','','r534-rank-value');val.append(el('strong',money(r.value/100)),el('small','Verified'));
   item.append(el('span','#'+r.rank,'r534-rank-number'),copy,val);list.append(item);
  }
  content.append(list);
 }
 render();
}

async function openPaymentOverview(filter='all',rmId=null){
 if(!canOverview()||(filter==='record'&&(!privileged()||auditMode)))throw Error('Payment overview action is restricted.');
 if((rmId!==null||filter==='leaderboard')&&!r534CanRank())throw Error('RM analytics is restricted to Admin.');
 const view=overviewView(),label=overviewLabel(),titles={verified:'Payment Received',pending:'Pending Payment',partial:'Partial Payment',overdue:'Overdue Payment',record:'Record Payment'};
 const signal=readNavigation?.signal;
 const result=await r3fPrepare(async sig=>{
  if(da89Scope(r3eOverviewRead)&&r3eOverviewRead.view===view)return r3eOverviewRead.result;
  const ticket={actor:me,ctx:accountView,mode:auditMode,epoch:navEpoch,generation:da90Generation,day:istDate(),view};
  const result=await readOverviewProjects(sig);
  if(da89Scope(ticket))r3eOverviewRead={...ticket,result};
  return result;
 });
 signal?.throwIfAborted();
 const {rows:allRows,complete}=result;
 const mayRank=r534CanRank();
 const directory=complete&&mayRank&&(filter==='all'||filter==='leaderboard'||rmId!==null)?await r3fPrepare(sig=>r534Directory(sig)):null;
 signal?.throwIfAborted();
 let groups=null,groupError=null;
 if(complete&&mayRank&&(filter==='all'||filter==='leaderboard'||rmId!==null)){
  try{groups=r534RMGroups(allRows,directory||[]);}catch(e){groupError=e.message;}
 }
 if(rmId!==null&&!groups?.groups.some(g=>g.id===rmId))throw Error('Selected RM scope is unavailable. Reopen Payment Analytics.');
 const route=filter==='all'?'payment-overview':filter==='leaderboard'?'payment-leaderboard':'pay:'+filter+(rmId?':rm:'+rmId:'');
 navEnter(route,()=>openPaymentOverview(filter,rmId));show('core');r3fReadyRead();
 const root=$('coreBody');
 const title=el('h1',filter==='all'?'Payment Analytics':filter==='leaderboard'?'Collection Leaderboard':titles[filter]);
 replaceTableContent(root,title);
 if(filter==='all'||filter==='leaderboard')r533PaymentHeader(root,readButton('Refresh',()=>openPaymentOverview(filter,rmId)),true,filter==='leaderboard');
 if(!complete){root.append(el('p','More than 500 projects. Aggregate totals are not shown; use Payment History to view records.','muted'),readButton('View project list',()=>openCore(view,label)));return;}
 if(filter==='leaderboard'){
  if(!groups){root.append(el('p',groupError||'RM ranking unavailable.','muted'));return;}
  r534Leaderboard(root,groups.groups,directory!==null,rmId);return;
 }
 const rows=rmId===null?allRows:groups.groups.find(g=>g.id===rmId).rows;
 const t=periodTotals(rows);
 if(filter==='all'){
  let selected=rmId;const scope=el('div','','r534-scope'),body=el('div','','r534-analytics-body');
  const actor=me,context=accountView,mode=auditMode,epoch=navEpoch;
  const active=()=>me===actor&&accountView===context&&auditMode===mode&&navEpoch===epoch&&navCurrent?.key==='payment-overview'&&body.isConnected&&!pending;
  if(mayRank&&groups){
   const pick=el('select','');pick.setAttribute('aria-label','Relationship Manager');
   const all=el('option','All customers · Company total');all.value='';pick.append(all);
   for(const g of groups.groups){const o=el('option',g.name);o.value=g.id;pick.append(o);}
   pick.value=selected||'';pick.onchange=()=>{if(!active()||!r534CanRank())return;selected=pick.value||null;rmId=selected;navCurrent.restore=()=>openPaymentOverview('all',selected);render();da89RememberControls(navCurrent);};
   scope.append(el('label','Relationship Manager'),pick);
   if(directory===null)scope.append(el('small','RM directory unavailable; assigned RMs only.'));
   root.append(scope);
  }else if(mayRank&&groupError)root.append(el('p',groupError,'r534-analytics-note'));
  root.append(body);
  function render(){
   const scoped=selected===null?allRows:groups.groups.find(g=>g.id===selected).rows;
   const totals=periodTotals(scoped);
   const caption=el('p',rmOverview()?'Your assigned customers · read-only':selected?'Current RM assignments · '+groups.groups.find(g=>g.id===selected).name:'Verified receipts · Company total','r534-analytics-note');
   const hero=paymentHero(totals,false);hero.classList.add('r534-kpi-hero');
   const grid=el('div','','v2-kpis r534-kpis');
   for(const [name,key,icon,tone] of [['Payment Received','verified','✓','received'],['Pending Payment','pending','◷','pending'],['Partial Payment','partial','wallet','partial'],['Overdue Payment','overdue','!','overdue']]){
    const item=v2Card(name,money(totals[key]/100),'View details',icon,()=>openPaymentOverview(key,selected),tone);item.dataset.r534Tone=tone;grid.append(item);
   }
   body.replaceChildren(caption,hero,grid);
   if(mayRank&&groups)body.append(r534LeaderboardLink(selected));
   body.append(r533Analytics(scoped,totals));
   if(editable()&&privileged()){const add=readButton('+ Record Payment',()=>openPaymentOverview('record',selected));add.className='primary v2-record-payment';body.append(add);}
   body.append(el('p','Partial and overdue are included in pending balances.','r534-analytics-note'));
  }
  render();return;
 }
 if(rmId!==null)root.append(el('p','Relationship Manager: '+groups.groups.find(g=>g.id===rmId).name,'r534-analytics-note'));
 if(filter==='record'){
  const choices=el('div','','da1572-chooser');
  for(const p of rows){const choice=readButton(p.customer.display_name+' · '+(p.customer.business_name||p.short_code||p.project_code),()=>openProjectFrom(view,label,p.id,true));choices.append(navAnchor(choice,'payment-choice:'+p.id));}
  if(!rows.length)choices.append(el('p','No accessible projects to record a payment.','muted'));root.append(choices);return;
 }
 const paymentGroups=r3ePaymentGroups(t.entries,filter),list=el('div','','sw-list r3e-payment-results');
 root.append(el('p',paymentGroups.length+' customers · '+paymentGroups.reduce((n,g)=>n+g.entries.length,0)+' matching billing periods','muted'));
 const frag=document.createDocumentFragment();
 for(const g of paymentGroups)frag.append(r3ePaymentCard(g,filter,view,label));
 list.append(frag);
 if(!paymentGroups.length)list.append(el('p','No matching billing periods.','muted'));
 root.append(list);$('workspaceContent').scrollTop=0;r3fWarmProjects(view,paymentGroups.slice(0,6).map(g=>g.p));
}
// UI.13 trial: dashboard composition only. Uses existing authorized reads.
function dashboardTabs(root){const nav=el('nav','','ref-tabs');nav.setAttribute('aria-label','Dashboard shortcuts');for(const [label,fn] of [['Overview',()=>{$('workspaceContent').scrollTop=0;}],['Campaigns',()=>openCampaigns()],['Projects',()=>openProjectSubset('primary')],['Customers',()=>openCustomerIndex()],['Payments',()=>openCore(overviewView(),overviewLabel())],...(privileged()?[['Team',()=>openTeamIndex()]]:[])]){const b=readButton(label,fn);if(label==='Overview')b.setAttribute('aria-current','page');nav.append(b);}root.append(nav);}
function collectionTrend(rows){const card=el('section','','ref-trend');const head=el('div','','ref-trend-head');head.append(el('h3','Payment Collection Trend'));const select=el('select','');select.setAttribute('aria-label','Payment trend range');for(const days of [30,7,90]){const o=el('option','Last '+days+' days');o.value=days;select.append(o);}head.append(select);card.append(head);const chart=el('div','','ref-chart');card.append(chart);const receipts=[];let valid=true;for(const p of rows)for(const period of p.periods){if(!Array.isArray(period.receipts)){if(Number(period.verified_total)!==0)valid=false;continue;}let sum=0;for(const r of period.receipts){if(r.verification_state!=='VERIFIED')continue;const value=Math.round(Number(r.amount)*100);if(!Number.isFinite(value)||!/^\d{4}-\d{2}-\d{2}$/.test(r.received_date||'')){valid=false;continue;}sum+=value;receipts.push({date:r.received_date,value});}if(sum!==Math.round(Number(period.verified_total)*100))valid=false;}
const render=()=>{chart.replaceChildren();if(!valid){chart.append(el('p','Verified receipt dates unavailable for this view.','muted'));return;}const days=Number(select.value),today=istDate(),dates=Array.from({length:days},(_,i)=>{const d=new Date(today+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-days+1+i);return d.toISOString().slice(0,10);});const totals=new Map();for(const r of receipts)totals.set(r.date,(totals.get(r.date)||0)+r.value);let sum=0;const values=dates.map(d=>sum+=totals.get(d)||0);if(!sum){chart.append(el('p','No verified receipts in this period.','muted'));return;}const max=Math.max(...values,100),W=400,H=132;const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox',`0 0 ${W} ${H}`);svg.setAttribute('role','img');svg.setAttribute('aria-label','Cumulative verified receipts: '+money(sum/100)+' over '+days+' days');function node(tag,attrs,txt){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt)n.textContent=txt;svg.append(n);return n;}const x=i=>55+i/(days-1)*334,y=v=>100-v/max*82;for(const f of [0,.5,1]){node('line',{x1:55,x2:389,y1:y(max*f),y2:y(max*f),stroke:'#3b3543','stroke-width':.7});node('text',{x:49,y:y(max*f)+4,'text-anchor':'end',fill:'#c5c5ce','font-size':10},new Intl.NumberFormat('en-IN',{notation:'compact',maximumFractionDigits:1}).format(max*f/100));}const pts=values.map((v,i)=>`${x(i)},${y(v)}`).join(' ');node('polygon',{points:`55,100 ${pts} 389,100`,fill:'#8e45d5','fill-opacity':.16});node('polyline',{points:pts,fill:'none',stroke:'#b875ff','stroke-width':2.5,'stroke-linejoin':'round'});node('circle',{cx:389,cy:y(sum),r:3.5,fill:'#d7b4ff'});for(const i of [0,Math.floor((days-1)/2),days-1])node('text',{x:x(i),y:120,fill:'#c5c5ce','font-size':10,'text-anchor':i===0?'start':i===days-1?'end':'middle'},dates[i].slice(5));chart.append(svg,el('small','Cumulative verified receipts · '+money(sum/100),'muted'));};select.addEventListener('change',render);render();return card;}
async function dashboardCampaignPreview(parent,isCurrent,signal,snapshot){
 const frame=navCurrent, saved=frame?.campaignPreview||{};
 const current=()=>!signal.aborted&&isCurrent()&&navCurrent===frame;
 const previewRead=async(action,op,data,requestSignal=signal)=>(await api(action,{op,data},requestSignal)).result;
const box=el('section','','ref-campaigns da157 da1571-exact d-campaign-preview');replaceTableContent(parent,box);const head=el('div','','ref-campaign-head');head.append(el('h2','Campaigns'));const controls=el('div','','ref-campaign-controls');const platform=el('div','','ref-segment');const search=el('input','');search.placeholder='Search preview…';search.setAttribute('aria-label','Search campaign preview');const status=el('select','');status.setAttribute('aria-label','Campaign status');for(const [v,l] of [['','All statuses'],['LIVE','Live'],['TEMPORARILY_CLOSED','Temporarily closed'],['PERMANENTLY_CLOSED','Permanently closed'],['ON_HOLD','On hold'],['CUSTOMER_DELAY','Customer delay']]){const o=el('option',l);o.value=v;status.append(o);}const full=readButton('Open campaigns →',()=>openCampaigns());controls.append(platform,search,status,full);head.append(controls);box.append(head);const metrics=el('div','','campaign-metrics d-statusbar');metrics.setAttribute('aria-live','polite');metrics.setAttribute('aria-label','Filtered campaign preview totals');box.append(metrics);const summary=el('div','');summary.append(head,metrics);box.append(summary);const content=el('div','Loading campaign preview…','ref-preview-content hv-campaign-table');box.append(content);da1573UI.campaignOpen({root:box,summary,list:content});search.value=saved.search||'';status.value=saved.status||'';let rows=[],selected=saved.platform||'',page=saved.page||0;const da77Wide=matchMedia('(min-width:801px)');const da77Default=()=>da77Wide.matches?2:1;let perPage=saved.perPage===10?10:da77Default();let expanded=saved.expanded===true;const countFormat=new Intl.NumberFormat('en-IN');let loaded=false,complete=false,loadingFailed=false;let requestBudget=120,renderedSearch='',renderedPage='';let visibleRows=[],countWorkers=0,searchDelay=0;const countNodes=new Map();
 const da76Toggle=el('button','Show Campaign Performance Cards','da1576-reveal');
 da76Toggle.type='button';da76Toggle.setAttribute('aria-expanded','false');
 if(!content.id)content.id='da1576-campaign-performance';da76Toggle.setAttribute('aria-controls',content.id);
 content.before(da76Toggle);
 da76Toggle.addEventListener('click',()=>{if(!current())return;expanded=!expanded;if(expanded){page=0;perPage=da77Default();}draw();});

const statusCards=[['LIVE','Total Live Campaigns','◎','campaign-leads-value'],['TEMPORARILY_CLOSED','Temporarily Closed Campaigns','◷','campaign-budget-value'],['PERMANENTLY_CLOSED','Permanently Closed Campaigns','ui15-lock','campaign-conversions-value']];
const cards=statusCards.map(([key,label,icon,cls])=>{const card=ui15Tone(el('button','','campaign-metric campaign-status-card'),ui15CampaignTones[key]);card.type='button';const copy=el('span','','campaign-metric-copy');const value=el('strong','Loading…','campaign-metric-value '+cls);copy.append(el('span',label,'campaign-metric-label'),value);card.append(uiIcon(key==='PERMANENTLY_CLOSED'?icon:ui15ToneIcons[ui15CampaignTones[key]]||icon,'campaign-metric-icon'),copy);card.addEventListener('click',()=>{status.value=key;expanded=true;page=0;draw();});metrics.append(card);da1573UI.statusTone(card,({LIVE:'green',TEMPORARILY_CLOSED:'purple',PERMANENTLY_CLOSED:'red'})[key]);return {key,card,value};});
function durationValue(c,key){const value=c.duration?.[key];return value!==null&&value!==undefined&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0?countFormat.format(Number(value)):'—';}
function rowCount(row,key){const stats=row.stats;const value=stats?.state==='ready'?countFormat.format(stats[key]):stats?.state==='loading'?'…':'—';const node=el('span',value,'campaign-count hv-value '+(key==='converted'?'campaign-converted':'campaign-leads'));node.dataset.hvValue=key==='converted'?'conversions':'leads';if(stats?.state==='unavailable')node.title='Lead data unavailable or read limit reached';if(!countNodes.has(row))countNodes.set(row,{});countNodes.get(row)[key]=node;return node;}
async function countLeadSheet(row,requestSignal){const seen=new Set();let converted=0;for(let offset=0;offset<1000;offset+=50){if(requestSignal.aborted||!current())return null;if(requestBudget<=0)throw Error('Dashboard read limit');requestBudget--;const data=await previewRead('leads','detail',{campaign_id:row.c.id,month:'',search:'',offset},requestSignal);if(requestSignal.aborted||!current())return null;if(!Array.isArray(data?.rows)||data.rows.length>50)throw Error('Invalid lead page');for(const lead of data.rows){if(lead.id==null||seen.has(String(lead.id))||!lead.followups||typeof lead.followups!=='object')throw Error('Incomplete lead page');seen.add(String(lead.id));if(leadStages.some(([key])=>lead.followups[key]?.status==='CONVERTED'))converted++;}if(data.rows.length<50)return {state:'ready',leads:seen.size,converted};}throw Error('Lead count exceeds dashboard read limit');}
function updateCounts(row){const nodes=countNodes.get(row);if(!nodes)return;for(const key of ['leads','converted']){const node=nodes[key];if(!node||!node.isConnected)continue;node.textContent=row.stats.state==='ready'?countFormat.format(row.stats[key]):row.stats.state==='loading'?'…':'—';if(row.stats.state==='unavailable')node.title='Lead data unavailable or read limit reached';}}
function loadCounts(){
 if(!loaded||!current())return;
 while(countWorkers<2){
  const row=visibleRows.find(r=>r.stats.state==='loading'&&!r.countInFlight);
  if(!row)break;
  const requestSignal=signal;
  row.countInFlight=true;
  countWorkers++;
  void (async()=>{
   try{
    const stats=await countLeadSheet(row,requestSignal);
    if(!requestSignal.aborted&&stats)row.stats=stats;
   }catch{
    if(!requestSignal.aborted)row.stats={state:'unavailable'};
   }finally{
    row.countInFlight=false;
    countWorkers--;
    if(current()){updateCounts(row);loadCounts();}
   }
  })();
 }
}

function draw(){if(!current()||navCurrent?.key!=='dashboard')return;if(perPage!==10&&perPage!==da77Default()){perPage=da77Default();page=0;}renderedSearch=search.value;const query=renderedSearch.trim().toLowerCase();const matching=rows.filter(({p,b,c})=>(!selected||c.platform===selected)&&[p.display_name,b.name,c.name,c.objective].join(' ').toLowerCase().includes(query));const list=matching.filter(({c})=>!status.value||c.status===status.value);if(loaded)page=Math.min(page,Math.max(0,Math.ceil(list.length/perPage)-1));frame.campaignPreview={platform:selected,status:status.value,search:search.value,page,expanded,perPage};for(const {key,card,value} of cards){const n=matching.filter(({c})=>c.status===key).length;value.textContent=loadingFailed?'—':!loaded?'Loading…':(complete?'':'≥ ')+countFormat.format(n);card.setAttribute('aria-pressed',String(status.value===key));card.disabled=!loaded||loadingFailed;card.title='Filter the table by '+statusLabel(key)+(complete?'':' (loaded campaigns only)');}
 if(content.previousElementSibling!==da76Toggle)content.before(da76Toggle);
 da76Toggle.textContent=(expanded?'Hide':'Show')+' Campaign Performance Cards';
 da76Toggle.setAttribute('aria-expanded',String(expanded));
 da76Toggle.disabled=loadingFailed;if(loadingFailed)da76Toggle.textContent='Campaign preview unavailable — use Open campaigns';
 content.hidden=!expanded;
 content.dataset.da1576PageSize=String(perPage);
 if(!expanded){visibleRows=[];countNodes.clear();renderedPage='';replaceTableContent(content);return;}
 const nextRows=list.slice(page*perPage,(page+1)*perPage);
const pageKey=JSON.stringify([loaded,loadingFailed,page,perPage,list.length,...nextRows.map(row=>row.c.id)]);
if(pageKey===renderedPage){loadCounts();return;}
renderedPage=pageKey;visibleRows=nextRows;countNodes.clear();replaceTableContent(content);if(!list.length)content.append(el('p',loaded?'No matching campaigns in this preview.':'Loading campaign preview…','muted'));else table(content,['Customer Name','Business Name','Campaign Name','Platform','Objective','Daily Budget','Total Budget','Total Leads','Total Conversions','Status','Total Days','Weeks','Months','Action'],visibleRows.map(row=>{const {p,b,c}=row;return [da157.identity('Customer Name',p.display_name,'gold','customer'),da157.identity('Business Name',b.name,'gold','business'),da157.identity('Campaign Name',c.name,'violet','campaign'),c.platform==='META'?'Meta Ads':'Google Ads',c.objective,campaignDailyBudget(c.daily_budget),campaignBudgetPlaceholder(),rowCount(row,'leads'),rowCount(row,'converted'),ui15CampaignBadge(c.status),durationValue(c,'active_days'),durationValue(c,'weeks'),durationValue(c,'months'),navAnchor(readButton('Open Campaign',()=>{campaignState={view:'all',offset:0,search:p.project_code};show('core');return drawCampaignCustomer(p);}),'dashboard-campaign:'+c.id)];}));
 const foot=el('div','','ref-preview-footer da1576-footer');
 const goPageTop=()=>{requestAnimationFrame(()=>{if(current()&&expanded&&da76Toggle.isConnected)da76Toggle.scrollIntoView({block:'start',behavior:'instant'});});};
 const pager=el('div','','da1576-pager');
 const changePreviewPage=direction=>{
  if(!current()||!expanded)return;
  const viewport=$('workspaceContent'),before=viewport.scrollTop;
  const keepFocus=content.contains(document.activeElement)&&document.activeElement.matches(':focus-visible');
  page+=direction;draw();
  if(!current()||!viewport.isConnected)return;
  if(keepFocus){const buttons=content.querySelectorAll('.da1576-pager button');const wanted=buttons[direction>0?1:0];const fallback=buttons[direction>0?0:1];const target=wanted&&!wanted.disabled?wanted:fallback;if(target&&!target.disabled)target.focus({preventScroll:true});}
  viewport.scrollTop=before;
 };
 const prev=button('← Previous',()=>{if(page>0)changePreviewPage(-1);});
 const next=button(perPage===10?'Next 10 Cards →':perPage===2?'Next 2 Cards →':'Next Card →',()=>{if((page+1)*perPage<list.length)changePreviewPage(1);});
 prev.disabled=page===0||!loaded;next.disabled=!loaded||(page+1)*perPage>=list.length;
 const indicator=el('small',!loaded?'Loading…':list.length?(perPage===1?String(page+1):String(page*perPage+1)+'–'+String(Math.min((page+1)*perPage,list.length)))+' of '+list.length:'0 campaigns','da1576-page-label');
 indicator.setAttribute('aria-live','polite');pager.append(prev,indicator,next);foot.append(pager);
 if(loaded&&list.length){const size=button(perPage!==10?'Show 10 Cards':(da77Default()===2?'Show 2 Cards':'Show 1 Card'),()=>{perPage=perPage===10?da77Default():10;page=0;draw();goPageTop();});size.classList.add('da1576-page-size');size.setAttribute('aria-pressed',String(perPage===10));foot.append(size);}
 content.append(foot);loadCounts();
 }
for(const [v,label] of [['','All'],['META','Meta Ads'],['GOOGLE','Google Ads']]){const b=button(label,()=>{selected=v;page=0;for(const x of platform.children)x.setAttribute('aria-pressed',String(x===b));draw();});b.setAttribute('aria-pressed',String(v===selected));platform.append(b);}function bindPreviewSignal(){const resize=()=>draw();da77Wide.addEventListener('change',resize,{signal});signal.addEventListener('abort',()=>{clearTimeout(searchDelay);if(search.value!==frame.campaignPreview?.search)frame.campaignPreview={platform:selected,status:status.value,search:search.value,page:0,expanded,perPage};},{once:true});}bindPreviewSignal();search.addEventListener('input',()=>{clearTimeout(searchDelay);searchDelay=setTimeout(()=>{page=0;draw();},120);});status.addEventListener('change',()=>{clearTimeout(searchDelay);page=0;if(status.value)expanded=true;draw();});try{draw();const projects=[],seen=new Set();let listComplete=false;for(let offset=0;offset<500;offset+=50){const batch=await previewRead('campaigns','list',{view:'all',offset,search:''});if(!current()||navCurrent?.key!=='dashboard')return;if(!Array.isArray(batch)||batch.length>50)throw Error('Invalid campaign list');for(const p of batch){if(p.id==null||seen.has(p.id))throw Error('Campaign list changed; refresh');seen.add(p.id);projects.push(p);}if(batch.length<50){listComplete=true;break;}}const allConfigured=projects.filter(p=>Number(p.campaign_count)>0);const configured=allConfigured.slice(0,50);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)));if(!current()||navCurrent?.key!=='dashboard')return;const results=await continuityMap(configured,async p=>{if(!current()||navCurrent?.key!=='dashboard')return {status:'rejected'};try{return {status:'fulfilled',value:await previewRead('campaigns','detail',{id:p.id})};}catch(e){return {status:'rejected'};}});if(!current()||navCurrent?.key!=='dashboard')return;let detailsComplete=true;const campaignIds=new Set();results.forEach((result,i)=>{if(result.status!=='fulfilled'||!Array.isArray(result.value?.businesses)){detailsComplete=false;return;}let count=0;for(const b of result.value.businesses){if(!Array.isArray(b.campaigns)){detailsComplete=false;continue;}for(const c of b.campaigns){if(c.id==null||campaignIds.has(c.id)){detailsComplete=false;continue;}campaignIds.add(c.id);count++;rows.push({p:configured[i],b,c,stats:{state:'loading'}});}}if(count!==Number(configured[i].campaign_count))detailsComplete=false;});complete=listComplete&&allConfigured.length<=50&&detailsComplete;loaded=true;draw();snapshot.resume=nextSignal=>{signal=nextSignal;bindPreviewSignal();if(search.value!==renderedSearch){page=0;draw();}else loadCounts();};if(!complete)box.append(el('small','Partial results: ≥ indicates loaded counts only.','muted da1594-partial-notice'));}catch(e){if(current()){loadingFailed=true;draw();replaceTableContent(content,el('p','Campaign preview unavailable. Use Open campaigns.','muted'));}}}

async function renderV2Dashboard(){
 stopDashboardPreview();
 stopDashboardTabs();
 const preview=new AbortController();
 dashboardPreview=preview;
 if(renderedDashboardFrame)renderedDashboardFrame.dashboardSnapshot=null;
 renderedDashboardFrame=navCurrent;
 const root=$('dashboardBody');replaceTableContent(root);if(canOverview())root.append(el('h2',rmOverview()?'Assigned projects overview':'Business overview','v2-dashboard-heading'));if(!canOverview()){v2Quick(root);root.append(el('p','Your assigned work and permitted modules are available above.','muted'));navCurrent.dashboardSnapshot={content:root,revision:dashboardRevision,actor:me,ctx:accountView,mode:auditMode,summaryReady:true,deadlineReady:true,resume:()=>{}};r3fWarmMenuViews(40);return;}dashboardTabs(root);const top=el('div','','v2-top ref-top da157 da1571-exact d-dashboard-top d-paypair da1573-overview-pair');const grid=el('div','','v2-kpis ref-kpis da157 da1571-exact d-kpis da1573-overview-kpis');const overview=el('div','','ref-overview');const extraGrid=el('div','','v2-kpis ref-extra-kpis');root.append(top,grid,overview,extraGrid);const frame=navCurrent,snapshot={content:top,revision:dashboardRevision,createdAt:Date.now(),actor:me,ctx:accountView,mode:auditMode,summaryReady:false,deadlineReady:false,resume:null};frame.dashboardSnapshot=snapshot;const quick=el('details','','record ref-quick');quick.append(el('summary','Quick actions'));v2Quick(quick);root.append(quick);const attention=el('div','','da1594-monitor-grid');const monitorCard=(label,icon,tone,fn)=>{const b=readButton('',fn);b.classList.add('da1594-monitor-card');b.dataset.da1594Tone=tone;const tile=uiIcon(icon,'da1594-monitor-icon');const glyph=({reports:'▥',daily:'▦',score:'◫'})[tone];if(glyph)tile.textContent=glyph;b.append(tile,el('span',label,'da1594-monitor-label'));return b;};attention.append(monitorCard('Open reports workspace','ui15-chart','reports',openReports));if(canDailyEntry())attention.append(monitorCard('Developer Lead Entry Monitoring','ui15-calendar','daily',()=>openDailyEntry()));if(canScoreboard())attention.append(monitorCard('Customer Scoreboard','ui15-chart','score',()=>openScoreboard()),monitorCard('Follow-up Monitoring','ui15-phone','follow',()=>openFollowupMonitor()));root.append(attention);const actor=me,ctx=accountView,mode=auditMode;const inScope=()=>me===actor&&accountView===ctx&&auditMode===mode&&top.isConnected&&navCurrent===frame;
 const current=()=>!preview.signal.aborted&&inScope()&&dashboardPreview===preview;const loading=el('div','Loading payment and project totals…','crm-placeholder');top.append(loading);overview.append(el('p','Loading campaigns…','crm-placeholder'));const slots=Array.from({length:6},()=>el('div','Loading…','crm-placeholder crm-kpi-placeholder'));grid.append(...slots.slice(0,4));extraGrid.append(...slots.slice(4));const put=(i,node)=>{
  if(i<4){
   node.classList.add('d-'+['gold','sapphire','mint','rose'][i],'da1573-kpi','da1573-tone-'+['gold','sky','mint','rose'][i]);
   node.querySelector('.v2-label')?.classList.add('da1573-label');node.querySelector('.v2-value')?.classList.add('da1573-value');node.querySelector('.v2-sub')?.classList.add('da1573-kpi-meta');
   node.classList.remove('ui15-tone','pf-kpi');
   delete node.dataset.ui15Tone;
   node.querySelector('.v2-card-top').remove();
  }
  if(i===4||i===5){node.classList.add('da1596-extra');node.dataset.da1596Tone=i===4?'pending':'leads';const icon=node.querySelector('.v2-icon');if(icon)icon.textContent=i===4?'⌛':'▤';}
  slots[i].replaceWith(node);
 };const remove=(i)=>slots[i].remove();
const projectsJob=(async()=>{try{const ovView=overviewView(),ovTicket={actor,ctx,mode,epoch:navEpoch,generation:da90Generation,day:istDate(),view:ovView};const projects=await readOverviewProjects(preview.signal);if(!current())return;if(da89Scope(ovTicket))r3eOverviewRead={...ovTicket,result:projects};const rows=projects.rows,operational=rows.filter(p=>p.state==='OPERATIONAL');if(!projects.complete){top.replaceChildren(el('p','More than 500 projects: aggregate ledger counts unavailable. Open the corresponding modules.','muted'));for(const i of [0,2,3,4,5])remove(i);return;}const t=periodTotals(rows);top.replaceChildren(paymentHero(t,true));
 const trend=el('details','','record mlg-trend-details');
 trend.append(el('summary','Payment collection trend'));
 const loadTrend=()=>{
  if(!trend.open||!inScope()||!dashboardPreview||dashboardPreview.signal.aborted)return;
  trend.append(collectionTrend(rows));
  trend.removeEventListener('toggle',loadTrend);
 };
 trend.addEventListener('toggle',loadTrend);
 overview.after(trend);put(0,daPearlFrost.kpi(v2Card('Customers',String(new Set(operational.map(p=>p.customer.id||p.id)).size),'Operational customer records','♙',()=>openCustomerIndex()),'customer'));put(2,daPearlFrost.kpi(v2Card('Primary projects',operational.filter(p=>p.services?.some(x=>x.category==='PRIMARY'&&x.state!=='DISCONTINUED')||p.assignments?.some(x=>x.role==='PRIMARY_DEV')).length,'Marketing services','▤',()=>openProjectSubset('primary')),'primary'));put(3,daPearlFrost.kpi(v2Card('Major projects',operational.filter(p=>p.has_major).length,'Development services','▣',()=>rmOverview()?openCore('rm','Major Projects','major'):openCore('major','Major Projects')),'major'));put(4,v2Card('Pending payments',money(t.pending/100),'Outstanding balance','₹',()=>openPaymentOverview('pending'),'pending'));put(5,v2Card('Customer leads','Open','Lead sheets','☷',openLeads));}catch(e){if(current()){top.replaceChildren(el('p','Dashboard summary unavailable: '+e.message,'muted'));for(const i of [0,2,3,4,5])remove(i);}}})();
const campaignsJob=(async()=>{try{const s=await campaigns('summary',{},preview.signal);if(!current())return;put(1,v2Card('Live campaigns',Number(s.meta)+Number(s.google),'Meta '+s.meta+' · Google '+s.google,'◎',()=>openLiveCampaignOverview(),'received'));const resumeCampaigns=signal=>{void dashboardCampaignPreview(overview,inScope,signal,snapshot).catch(()=>{if(inScope()&&!signal.aborted)overview.replaceChildren(el('p','Campaign preview unavailable. Use Open campaigns.','muted'));});};snapshot.resume=resumeCampaigns;resumeCampaigns(preview.signal);}catch(e){if(current()){remove(1);snapshot.resume=()=>{};overview.replaceChildren(el('h2','Campaign overview'),el('p','Campaign summary unavailable: '+e.message,'muted'));}}})();await Promise.all([projectsJob,campaignsJob]);if(current()){snapshot.summaryReady=true;snapshot._da77Theme=document.documentElement.dataset.da77Theme||'';const legacy=el('details','','record');legacy.append(el('summary','Legacy project counts · Weeks & Months'));const actor=me,ctx=accountView,mode=auditMode;const body=el('div','');legacy.append(body);let busy=false,loaded=false;const load=async()=>{if(busy||loaded||!legacy.open||me!==actor||accountView!==ctx||auditMode!==mode||!legacy.isConnected||!dashboardPreview)return;const signal=dashboardPreview.signal;busy=true;body.replaceChildren(el('p','Loading counts…','muted'));try{const s=await core('summary',{view:rmOverview()?'rm':'monthly'},signal);if(signal.aborted||navCurrent!==frame||me!==actor||accountView!==ctx||auditMode!==mode||!legacy.isConnected)return;body.replaceChildren();const g=el('div','','stat-grid');info(g,'Operational projects',s.total);info(g,'Legacy Meta LIVE projects',s.live);info(g,'Legacy Google LIVE projects',s.google_live);body.append(g);for(const [title,values] of [['Weeks Completed',s.weeks],['Months Completed',s.months]]){const x=section(body,title);table(x,['Completed','Projects'],Object.entries(values||{}));}loaded=true;}catch(e){if(!signal.aborted&&navCurrent===frame&&me===actor&&accountView===ctx&&auditMode===mode&&legacy.isConnected)body.replaceChildren(el('p','Counts unavailable. Close and reopen to retry.','muted'));}finally{busy=false;}};legacy.addEventListener('toggle',load);root.append(legacy);r3fWarmMenuViews(20);}}
async function openCustomerIndex(){const view=overviewView();const {rows,complete}=await r3fPrepare(sig=>da89Scope(r3eOverviewRead)&&r3eOverviewRead.view===view?Promise.resolve(r3eOverviewRead.result):readOverviewProjects(sig));navEnter('customer-index',openCustomerIndex);show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1','Operational customers'),el('p','Customers grouped by database identity; select a project to open its workspace.','muted'));const groups=new Map();for(const p of rows.filter(p=>p.state==='OPERATIONAL')){const key=p.customer.id||p.id;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(p);}if(!complete)root.append(el('p','First 500 projects only.','muted'));for(const group of groups.values()){const card=el('article','','record');card.append(daPearlFrost.heading('customer',group[0].customer.display_name,null,'h3'));for(const p of group)card.append(navAnchor(r3fProjectButton(readButton(p.customer.business_name||p.project_code,()=>openCustomerWorkspace(p.id,overviewView(),overviewLabel())),overviewView(),p.id),'customer-project:'+p.id));root.append(card);}if(!groups.size)root.append(el('p','No operational customers.','muted'));r3fWarmProjects(overviewView(),rows.filter(p=>p.state==='OPERATIONAL'));}
async function openLiveCampaignOverview(){navEnter('live-v2',openLiveCampaignOverview);show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Live campaigns'),button('Meta Ads Live',()=>openCampaigns('meta')),button('Google Ads Live',()=>openCampaigns('google')));}
async function openProjectSubset(type){const view=rmOverview()?'rm':'monthly';const {rows,complete}=await r3fPrepare(sig=>rmOverview()?((da89Scope(r3eOverviewRead)&&r3eOverviewRead.view===view)?Promise.resolve(r3eOverviewRead.result):readOverviewProjects(sig)):readProjectPages('monthly','',null,sig));navEnter('subset:'+type,()=>openProjectSubset(type));show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1','Primary projects'));const matches=rows.filter(p=>p.services?.some(x=>x.category==='PRIMARY'&&x.state!=='DISCONTINUED')||p.assignments?.some(x=>x.role==='PRIMARY_DEV'));if(!complete)root.append(el('p','First 500 projects only.','muted'));table(root,['Customer','Business','Open'],matches.map(p=>[p.customer.display_name,p.customer.business_name,r3fProjectButton(readButton('Open',()=>openProjectFrom(rmOverview()?'rm':'monthly','Monthly Primary Projects',p.id)),rmOverview()?'rm':'monthly',p.id)]));r3fWarmProjects(rmOverview()?'rm':'monthly',matches);}
// Global search uses only existing server-authorized reads. No impersonation or direct database access.
let searchTimer=null,searchGeneration=0,searchRequest=null;
function clearGlobal(){clearTimeout(searchTimer);searchRequest?.abort();searchRequest=null;searchGeneration++;$('globalQuery').value='';$('globalResults').replaceChildren();$('globalResults').hidden=true;}
function scopeViews(){if(privileged())return [['payment','Payment History']];const out=[];if(me.roles.includes('PRIMARY_DEV'))out.push(['primary','Primary Project']);if(me.roles.includes('MAJOR_DEV'))out.push(['major','Major Project']);if(me.roles.includes('RM'))out.push(['rm','Monthly Primary Projects']);return out;}
async function globalSearch(q,token,actor,signal){const result=$('globalResults');const matches=[],errors=[];const add=(label,sub,fn)=>matches.push({label,sub,fn});const valid=()=>!signal.aborted&&me===actor&&token===searchGeneration;try{if(!valid())return;const views=scopeViews(),staff=privileged(),customer=me.roles.includes('CUSTOMER');const jobs=views.map(([view,label])=>({view,label,request:core('list',{view,search:q,offset:0},signal)}));if(staff)jobs.push({directory:true,request:core('directory',{},signal)});else if(customer)jobs.push({customer:true,request:leads('list',{search:q,offset:0},signal)});const responses=await Promise.allSettled(jobs.map(j=>j.request));if(!valid())return;const seen=new Set();for(let i=0;i<jobs.length;i++){const j=jobs[i],r=responses[i];if(r.status!=='fulfilled'){errors.push(r.reason?.message||'Unavailable');continue;}if(j.directory){for(const x of r.value.people||[])if([x.name,x.loginId,x.email,x.mobile,x.role].join(' ').toLowerCase().includes(q.toLowerCase()))add(x.name,x.role.replaceAll('_',' ')+' · '+(x.loginId||''),()=>openTeamWorkspace(x.id,x.role,x));}else if(j.customer){for(const row of r.value)add(row.customer,row.business+' · '+row.campaign,()=>{leadState={campaign:row,month:istDate().slice(0,7),search:'',offset:0};return drawLeadSheet();});}else{for(const p of r.value){const key=p.id+':'+j.view;if(seen.has(key))continue;seen.add(key);add(p.customer.display_name,(p.customer.business_name||p.project_code)+' · Customer',()=>openCustomerWorkspace(p.id,j.view,j.label));}}}if(!valid())return;result.replaceChildren();for(const x of matches.slice(0,20)){const b=el('button','','search-result');b.type='button';b.append(el('strong',x.label),el('small',x.sub,'muted'));b.addEventListener('click',()=>{if(pending)return;clearGlobal();run(x.fn);});result.append(b);}if(!matches.length)result.append(el('p',errors.length?'Search unavailable for one or more sources.':'No matching accessible records.','muted'));if(matches.length>=20)result.append(el('small','Showing first 20 matches. Refine your search.','muted'));if(errors.length&&matches.length)result.append(el('small','Some sources unavailable.','muted'));}catch(e){if(valid())result.replaceChildren(el('p','Search unavailable.','muted'));}}
$('globalQuery').addEventListener('input',()=>{clearTimeout(searchTimer);searchRequest?.abort();const request=new AbortController();searchRequest=request;const token=++searchGeneration,q=$('globalQuery').value.trim(),actor=me;const result=$('globalResults');result.replaceChildren();result.hidden=q.length<2||!me||me.mustChangePassword;if(result.hidden)return;result.append(el('p','Searching…','muted'));searchTimer=setTimeout(()=>globalSearch(q,token,actor,request.signal),300);});
$('globalQuery').addEventListener('keydown',e=>{if(e.key==='Escape'){clearGlobal();$('globalQuery').blur();}});document.addEventListener('click',e=>{if(!$('globalSearch').contains(e.target)&&!$('globalResults').hidden){clearGlobal();}});
async function openCustomerWorkspace(id,view,label){const p=await r3fPrepare(sig=>r3fReadProject(view,id,sig));navEnter('customer-v2:'+view+':'+id,()=>openCustomerWorkspace(id,view,label));show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,daPearlFrost.heading('customer',p.customer.display_name,p.customer.business_name),el('p',p.project_code,'muted'));const g=el('div','','v2-kpis');g.append(v2Card('Project details','Open','Services and assigned team','▤',()=>openProjectFrom(view,label,id)));if(Array.isArray(p.periods))g.append(v2Card('Payment history','Open','Recorded ledger','₹',()=>openProjectFrom(view,label,id,true)));if(p.state==='OPERATIONAL'&&(privileged()||p.assignments.some(a=>a.id===me.id&&['PRIMARY_DEV','RM'].includes(a.role)&&me.roles.includes(a.role)))){g.append(v2Card('Campaigns','Open','Selected project','◎',()=>openCustomerCampaigns(p)),v2Card('Lead sheets','Open','Selected project','☷',()=>openCustomerLeads(p)),v2Card('Reports','Open','Selected project','▧',()=>openCustomerReports(p)));}root.append(g);}
async function openCustomerCampaigns(p){campaignState={view:'all',offset:0,search:p.project_code};const rows=await campaigns('list',campaignState);const match=rows.find(r=>r.id===p.id);if(!match)throw Error('No accessible campaign workspace for this project.');await drawCampaignCustomer(match);}
async function openCustomerLeads(p){navEnter('customer-leads-v2:'+p.id,()=>openCustomerLeads(p));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Lead sheets'),daPearlFrost.identity('customer',p.customer.display_name,p.customer.business_name));const cards=el('div','','pf-stack pf-linked-campaigns');root.append(cards);let count=0;for(let offset=0;offset<500;offset+=50){const rows=await leads('list',{search:p.customer.display_name,offset});for(const r of rows.filter(r=>r.project_id===p.id)){cards.append(daPearlFrost.identityButton('campaign',r.campaign,r.business,()=>{leadState={campaign:r,month:istDate().slice(0,7),search:'',offset:0};return drawLeadSheet();}));count++;}if(rows.length<50)break;}if(!count)root.append(el('p','No accessible lead campaigns found in the first 500 matches.','muted'));}
async function openCustomerReports(p){navEnter('customer-reports-v2:'+p.id,()=>openCustomerReports(p));show('core');const root=$('coreBody');replaceTableContent(root,el('h1',p.customer.display_name+' — Reports'));const rows=await reports('list',{search:p.project_code,offset:0});const match=rows.find(r=>r.id===p.id);if(match)await drawReportMonth(match,currentMonth());else root.append(el('p','No accessible reporting project found.','muted'));}
// UI.6: privileged management workspaces. Never change actor or session.
const teamRoles={RM:'Relationship Managers',MAJOR_DEV:'Major Developers',PRIMARY_DEV:'Primary Developers'};
const superAdmin=()=>!!me&&me.roles.includes('SUPER_ADMIN');
async function openTeamIndex(role=null,search=''){if(!me||!privileged())throw Error('Team management is restricted.');if(role&&!teamRoles[role])throw Error('Invalid team role.');const d=await r3fPrepare(()=>core('directory'));navEnter('team-index:'+(role||'all'),()=>openTeamIndex(role,search));show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1','Team'),el('p','Open the member’s actual role dashboard using your own admin session. Account management is separate.','muted'));if(!role){const g=el('div','','v2-kpis');for(const [key,label] of Object.entries(teamRoles))g.append(v2Card(label,d.people.filter(x=>x.role===key).length,'View team members','♙',()=>openTeamIndex(key)));root.append(g);return;}root.append(el('h2',teamRoles[role]),button('Choose team role',()=>navParent(()=>openTeamIndex())));form(root,[['search','Search name, User ID, email or mobile',search,{max:200}]],'Search',v=>openTeamIndex(role,v.search));const q=search.trim().toLowerCase();const matches=d.people.filter(x=>x.role===role&&[x.name,x.loginId,x.email,x.mobile].join(' ').toLowerCase().includes(q));table(root,['Name','User ID','Email','Mobile','Assigned projects','Account','Open'],matches.map(x=>[button(x.name,()=>openTeamWorkspace(x.id,role,x)),x.loginId,x.email,x.mobile,x.role_projects,ui15AccountBadge(x.state),button(x.state==='ACTIVE'?'Open workspace':'Manage account',()=>openTeamWorkspace(x.id,role,x))]));if(!matches.length)root.append(el('p','No matching team members.','muted'));}
async function openTeamWorkspace(id,role,hint=null){if(!privileged()||!teamRoles[role])throw Error('Team management is restricted.');if(hint?.id===id&&hint.role===role&&hint.state==='ACTIVE')return enterAccountView(id,'team',role);const d=await core('directory');const u=d.people.find(x=>x.id===id&&x.role===role);if(!u)throw Error('Team member unavailable');if(u.state!=='ACTIVE')return openTeamManagement(id,role);return enterAccountView(id,'team',role);}
async function openTeamManagement(id,role,filter='all'){if(!me||!privileged())throw Error('Team management is restricted.');navEnter('team-v2:'+id+':'+role,()=>openTeamManagement(id,role,filter));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Team workspace'));const d=await core('directory');const u=d.people.find(x=>x.id===id&&x.role===role);if(!u)throw Error('Team member unavailable');replaceTableContent(root,el('h1',u.name),el('p',teamRoles[role]+' · User ID: '+u.loginId,'muted'),ui15AccountBadge(u.state),el('p','Admin management view — not signed in as this member.','muted'));const {rows,complete}=await readProjectPages('payment');if(!me)return;const assigned=rows.filter(p=>p.assignments.some(a=>a.id===id&&a.role===role));const grid=el('div','','v2-kpis');const subsets={all:assigned,primary:assigned.filter(p=>p.services?.some(s=>s.category==='PRIMARY'&&s.state!=='DISCONTINUED')),major:assigned.filter(p=>p.has_major),operational:assigned.filter(p=>p.state==='OPERATIONAL')};for(const [key,label] of [['all','Assigned projects'],['operational','Operational projects'],['primary','Primary projects'],['major','Major projects']])grid.append(v2Card(label,complete?subsets[key].length:'—','Open project list','▤',()=>openTeamManagement(id,role,key)));root.append(grid,el('h2',({all:'Assigned projects',operational:'Operational projects',primary:'Primary projects',major:'Major projects'})[filter]||'Assigned projects'));if(!complete)root.append(el('p','First 500 projects only. Counts unavailable.','muted'));table(root,['Customer','Business','State','Open'],(subsets[filter]||assigned).map(p=>[button(p.customer.display_name,()=>openCustomerWorkspace(p.id,'payment','Payment History')),p.customer.business_name,ui15ProjectBadge(p.state),readButton('Open full project',()=>openProjectFrom('payment','Payment History',p.id))]));if(u.state==='ACTIVE')root.append(button('View full account dashboard',()=>enterAccountView(id,'team',role)));root.append(button('Team directory',()=>openTeamIndex(role)));}
async function customerDirectoryData(){if(!superAdmin())throw Error('Customer account directory is restricted to Super Admin.');const readLinks=async()=>{const links=[],seen=new Set();let linksComplete=false;for(let offset=0;offset<500;offset+=50){const batch=await leads('portal_links',{search:'',offset});if(!Array.isArray(batch))throw Error('Invalid customer links');for(const row of batch){if(seen.has(row.project_id))throw Error('Customer links changed. Refresh to retry.');seen.add(row.project_id);links.push(row);}if(batch.length<50){linksComplete=true;break;}}return {links,linksComplete};};const [{users},projects,{links,linksComplete}]=await Promise.all([api('listUsers'),readProjectPages('payment'),readLinks()]);return {users:users.filter(u=>u.roles.includes('CUSTOMER')),rows:projects.rows,links,complete:projects.complete&&linksComplete};}
async function openCustomersDirectory(search=''){if(!superAdmin())throw Error('Customer account directory is restricted to Super Admin.');navEnter('customers-index',()=>openCustomersDirectory(search));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Customers'),el('p','All customer login accounts, including accounts not yet linked to a project. Manage existing records using your Super Admin session.','muted'));form(root,[['search','Search customer, User ID, business, mobile or email',search,{max:200}]],'Search',v=>openCustomersDirectory(v.search));const d=await customerDirectoryData();if(!me)return;const q=search.trim().toLowerCase();const byId=new Map(d.rows.map(p=>[p.id,p]));const matches=v=>v.join(' ').toLowerCase().includes(q);if(!d.complete)root.append(el('p','Project or link list is limited to the first 500 records. Missing links are not assumed unlinked.','muted'));const accounts=section(root,'Customer login accounts');const rows=d.users.filter(u=>matches([u.name,u.loginId,u.email,u.mobile,...d.links.filter(l=>l.portal_user_id===u.id).flatMap(l=>{const p=byId.get(l.project_id);return [l.customer,l.business_name,p?.customer.mobile,p?.customer.email,p?.project_code];})]));table(accounts,['Customer','User ID','Email','Mobile','Account','Projects','Open'],rows.map(u=>[daPearlFrost.identityButton('customer',u.name,null,()=>openCustomerAccount(u.id,u)),u.loginId,u.email,u.mobile,ui15AccountBadge(u.state),d.complete?d.links.filter(l=>l.portal_user_id===u.id).length:'—',button('Open customer account',()=>openCustomerAccount(u.id,u))]));if(!rows.length)accounts.append(el('p','No matching customer accounts.','muted'));const records=section(root,'Customer project records');const linkByProject=new Map(d.links.map(l=>[l.project_id,l]));const projects=d.rows.filter(p=>matches([p.customer.display_name,p.customer.business_name,p.customer.mobile,p.customer.email,p.project_code,linkByProject.get(p.id)?.portal_login]));table(records,['Customer','Business','User ID','State','Open'],projects.map(p=>[daPearlFrost.identityButton('customer',p.customer.display_name,null,()=>{const link=linkByProject.get(p.id);const u=d.users.find(x=>x.id===link?.portal_user_id&&x.state==='ACTIVE');return u?openCustomerAccount(u.id,u):openCustomerWorkspace(p.id,'payment','Payment History');}),p.customer.business_name,linkByProject.get(p.id)?.portal_login|| (d.complete?'—':'Unknown'),ui15ProjectBadge(p.state),(()=>{const actions=el('div','','actions');actions.append(button('Open customer workspace',()=>openCustomerWorkspace(p.id,'payment','Payment History')),readButton('Open full project',()=>openProjectFrom('payment','Payment History',p.id)));return actions;})()]));if(!projects.length)records.append(el('p','No matching project records.','muted'));}
async function openLinkedCustomerView(c){
 if(!superAdmin()||accountView||!c?.project_id)throw Error('Customer account view is unavailable.');
 for(let offset=0;offset<500;offset+=50){const rows=await leads('portal_links',{search:c.customer||'',offset});if(!Array.isArray(rows))throw Error('Invalid customer links.');const link=rows.find(r=>r.project_id===c.project_id);if(link){if(!link.portal_user_id)throw Error('No customer login linked to this project. Use Customer Login Linking.');return openCustomerAccount(link.portal_user_id);}if(rows.length<50)throw Error('Linked customer account not found. Check Customer Login Linking.');}
 throw Error('Customer link search limit reached. Open the account from Customers.');
}
async function openCustomerAccount(id,hint=null){if(!superAdmin())throw Error('Customer account directory is restricted to Super Admin.');if(hint?.id===id&&hint.roles?.includes('CUSTOMER')&&hint.state==='ACTIVE')return enterAccountView(id,'customer','CUSTOMER');const {users}=await api('listUsers');const u=users.find(x=>x.id===id&&x.roles.includes('CUSTOMER'));if(!u)throw Error('Customer account unavailable');if(u.state!=='ACTIVE')return openCustomerManagement(id);return enterAccountView(id,'customer','CUSTOMER');}
async function openCustomerManagement(id){if(!superAdmin())throw Error('Customer account directory is restricted to Super Admin.');navEnter('customers-account:'+id,()=>openCustomerManagement(id));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Customer account'));const d=await customerDirectoryData();if(!me)return;const u=d.users.find(x=>x.id===id);if(!u)throw Error('Customer account unavailable');replaceTableContent(root,daPearlFrost.heading('customer',u.name),el('p','Customer User ID: '+u.loginId,'muted'),ui15AccountBadge(u.state),el('p','Super Admin management view — not a customer login. Edits use existing authorized operations and audit rules.','muted'));const profile=section(root,'Login account');const fields=el('div','','info-grid');for(const [label,value] of [['User ID',u.loginId],['Email',u.email],['Mobile',u.mobile],['State',u.state]])info(fields,label,textOrDash(value));profile.append(fields);if(canManage(u)&&u.state!=='RESETTING'){const a=el('div','','actions');a.append(button(u.state==='ACTIVE'?'Deactivate account':'Activate account',async()=>{if(!confirm('Change account state for '+u.loginId+'?'))return;await api('setState',{targetId:u.id,version:u.version,active:u.state!=='ACTIVE'});await openCustomerManagement(id);msg('Account state updated.');}));if(u.state==='ACTIVE')a.append(button('Reset password',()=>{target=u;$('resetName').textContent=u.name;show('reset');}));profile.append(a);}const linked=d.links.filter(l=>l.portal_user_id===id);const projects=section(root,'Linked projects');if(!d.complete)projects.append(el('p','Project or link list is incomplete; refresh or use Customer Login Linking.','muted'));if(!linked.length)projects.append(el('p',d.complete?'No linked operational projects.':'No linked projects in loaded records.','muted'));for(const l of linked){const p=d.rows.find(x=>x.id===l.project_id);const card=el('article','','record');card.append(daPearlFrost.heading('customer',l.customer,l.business_name,'h3'),button('Open customer workspace',()=>openCustomerWorkspace(l.project_id,'payment','Payment History')),button(auditMode?'Open full project':'Edit full project',()=>openProjectFrom('payment','Payment History',l.project_id)));if(p?.state==='OPERATIONAL')card.append(button('Campaigns',()=>openCustomerCampaigns(p)),button('Lead sheets',()=>openCustomerLeads(p)),button('Reports',()=>openCustomerReports(p)));projects.append(card);}if(u.state==='ACTIVE')root.append(button('View full account dashboard',()=>enterAccountView(id,'customer','CUSTOMER')));root.append(button('Customer Login Linking',()=>openPortalLinks()),button('User Management',async()=>{show('users');await loadUsers();}));}

// UI.5 — platform-wise monthly project continuity. All reads use existing authorized RPCs.
const continuityPlatforms={META:'Meta Ads',GOOGLE:'Google Ads'};
const monthlyPrimary=s=>s.category==='PRIMARY'&&s.billing_type==='MONTHLY'&&['ACTIVE','PAUSED'].includes(s.state);
async function continuityMap(items,fn){const out=new Array(items.length);let next=0;await Promise.all(Array.from({length:Math.min(4,items.length)},async()=>{while(next<items.length){const i=next++;out[i]=await fn(items[i]);}}));return out;}
function continuityDuration(ms){return {active_days:Math.floor(ms/86400000),weeks:Math.floor(ms/604800000),months:Math.floor(ms/2592000000)};}
function continuityUnion(intervals){let total=0,start=null,end=null;for(const [a,b] of intervals.sort((x,y)=>x[0]-y[0])){if(start===null){start=a;end=b;}else if(a<=end){end=Math.max(end,b);}else{total+=end-start;start=a;end=b;}}return total+(start===null?0:end-start);}
async function continuityIntervals(pid,c,asOf){const events=[],seen=new Set();let complete=false;for(let offset=0;offset<5000;offset+=50){const rows=await campaigns('history',{id:pid,campaign_id:c.id,offset});if(!Array.isArray(rows))throw Error('Invalid history');for(const e of rows){if(seen.has(e.id))throw Error('History changed; refresh');seen.add(e.id);events.push(e);}if(rows.length<50){complete=true;break;}}if(!complete)throw Error('History limit reached');const first=Date.parse(c.first_live_at);if(!Number.isFinite(first)||first>asOf)throw Error('Invalid first LIVE date');const status=events.filter(e=>e.event_type==='STATUS'&&Date.parse(e.effective_at)>=first&&Date.parse(e.effective_at)<=asOf).sort((a,b)=>Number(a.id)-Number(b.id));if(!status.length||status[0].new_status!=='LIVE'||Date.parse(status[0].effective_at)!==first||status.at(-1).new_status!==c.status)throw Error('Incomplete or changed campaign history');const intervals=[];for(let i=0;i<status.length;i++){const a=Date.parse(status[i].effective_at),b=i+1<status.length?Date.parse(status[i+1].effective_at):asOf;if(!Number.isFinite(a)||!Number.isFinite(b)||b<a)throw Error('Invalid status interval');if(status[i].new_status==='LIVE')intervals.push([a,b]);}return intervals;}
async function continuityRows(platform){const {rows,complete}=await readOverviewProjects();if(!complete)throw Error('Project list exceeds 500 records. A complete global ranking cannot be shown with the existing API limit.');const candidates=rows.filter(p=>p.state==='OPERATIONAL'&&p.services?.some(monthlyPrimary));const result=await continuityMap(candidates,async p=>{const label=continuityPlatforms[platform].toLowerCase();const specific=p.services.filter(s=>s.label?.toLowerCase()===label);const billed=specific.some(monthlyPrimary);if(specific.length&&!billed)return null;let d;try{d=await campaigns('detail',{id:p.id});if(!Array.isArray(d.businesses))throw Error('Invalid campaign data');}catch(e){if(!me)throw e;return {p,billed,items:[],duration:null,first:null,status:'History unavailable',note:'Platform cannot be confirmed from campaign records.',unclassified:!billed};}const items=d.businesses.flatMap(b=>(b.campaigns||[]).filter(c=>c.platform===platform).map(c=>({...c,business:b.name})));if(!billed&&!items.length)return null;const started=items.filter(c=>c.first_live_at);const first=started.length?started.map(c=>c.first_live_at).sort((a,b)=>Date.parse(a)-Date.parse(b))[0]:null;const live=items.some(c=>c.status==='LIVE');let status=live?'LIVE':items.length===0?'Not configured':started.length===0?'Not started':items.every(c=>c.status==='PERMANENTLY_CLOSED')?'Closed':'Paused / not live';let duration=null,note=billed?'Monthly platform service':'Monthly project; platform billing not separately configured';if(started.length===1){const v=started[0].duration;if(v&&['active_days','weeks','months'].every(k=>Number.isFinite(Number(v[k]))&&v[k]!=null&&Number(v[k])>=0))duration={active_days:Number(v.active_days),weeks:Number(v.weeks),months:Number(v.months)};else note+=' · Duration unavailable';}else if(started.length>1){try{const asOf=Date.now();const histories=await continuityMap(started,c=>continuityIntervals(p.id,c,asOf));duration=continuityDuration(continuityUnion(histories.flat()));}catch(e){if(!me)throw e;note+=' · Combined history unavailable; not estimated';}}else if(!items.length){note+=' · Legacy duration not verified';}return {p,billed,items,duration,first,status,note};});return {rows:result.filter(r=>r&&!r.unclassified),unclassified:result.filter(r=>r?.unclassified).length};}
function continuityName(p){return p.customer.display_name+' / '+(p.customer.business_name||'—');}
function continuitySort(rows,sort){return [...rows].sort((a,b)=>{const x=a.duration?.active_days,y=b.duration?.active_days;if(x==null&&y!=null)return 1;if(y==null&&x!=null)return -1;return (x==null?0:(sort==='asc'?x-y:y-x))||continuityName(a.p).localeCompare(continuityName(b.p))||a.p.id.localeCompare(b.p.id);});}
async function openContinuity(platform=null,filters={sort:'desc',status:'all',search:''}){if(!canOverview())throw Error('Project continuity is restricted.');if(platform&&!continuityPlatforms[platform])throw Error('Invalid platform');const state=navCopy(filters);navEnter('continuity:'+(platform||'choose'),()=>openContinuity(platform,state));show('core');const root=$('coreBody');replaceTableContent(root,el('h1','Project Continuity'),el('p',(rmOverview()?'Your assigned projects only. ':'')+'Monthly primary projects · Platform-wise active duration','muted'));if(!platform){const grid=el('div','','v2-kpis');for(const [key,label] of Object.entries(continuityPlatforms))grid.append(v2Card(label,'Open','View monthly projects','◷',()=>openContinuity(key)));root.append(grid);return;}root.append(el('h2',continuityPlatforms[platform]+' — Monthly projects'));const tools=el('div','','actions');tools.append(button('Choose platform',()=>navParent(()=>openContinuity())),button('Refresh',()=>openContinuity(platform,state)));root.append(tools,el('p','One row per project. Active time counts recorded LIVE intervals for this platform only; overlapping campaigns count once. Weeks = 7 days; months = 30 days. Unknown durations sort last.','muted'));const loading=el('p','Loading authorized project history…','muted');root.append(loading);const loaded=await continuityRows(platform);if(!me)return;loading.remove();if(loaded.unclassified)root.append(el('p',loaded.unclassified+' monthly project(s) could not be classified because campaign details were unavailable. Refresh to retry.','muted'));const controls=el('div','','form-grid');const sort=control('sort','Sort by active days',state.sort,{options:[['desc','Longest running first'],['asc','Shortest running first']]});const status=control('status','Project status',state.status,{options:[['all','All monthly projects'],['live','LIVE'],['other','Not LIVE / history unavailable']]});const search=control('search','Search customer, business, RM or developer',state.search,{max:200});controls.append(sort,status,search);root.append(controls);const list=el('div','');root.append(list);const read=()=>{state.sort=sort.querySelector('select').value;state.status=status.querySelector('select').value;state.search=search.querySelector('input').value;};const render=()=>{read();navEnter('continuity:'+platform,()=>openContinuity(platform,navCopy(state)));list.replaceChildren();const needle=state.search.trim().toLowerCase();const match=continuitySort(loaded.rows.filter(r=>(state.status==='all'||(state.status==='live'?r.status==='LIVE':r.status!=='LIVE'))&&[r.p.customer.display_name,r.p.customer.business_name,r.p.customer.mobile,r.p.project_code,...r.p.assignments.map(a=>a.name)].join(' ').toLowerCase().includes(needle)),state.sort);list.append(el('p',match.length+' of '+loaded.rows.length+' monthly projects','muted'));if(!match.length){list.append(el('p','No matching monthly projects.','muted'));return;}list.append(da157.grid('da157 da1571-exact d-records',match.map(r=>{
 const p=r.p,c=p.customer;
 const open=()=>openProjectFrom(overviewView(),overviewLabel(),p.id);
 const details=el('div','');
 details.append(el('p',r.note,'muted'));
 for(const item of r.items){
  const line=el('p','');
  line.append(el('span',item.business+' · '+item.name+' '),ui15CampaignBadge(item.status),el('span',' · '+(item.first_live_at?textOrDash(item.duration?.active_days)+' days / '+textOrDash(item.duration?.weeks)+' weeks / '+textOrDash(item.duration?.months)+' months':'Not started')));
  details.append(line);
 }
 if(!r.duration&&p.primary)details.append(el('p','Legacy manual counts (not platform-specific): '+textOrDash(p.primary.weeks_completed)+' weeks / '+textOrDash(p.primary.months_completed)+' months','muted'));
 return da157.continuityRecord({
  customer:button(c.display_name,open),business:c.business_name,members:prismTeam(p,projectRoles.slice(0,2)),
  duration:[da157.metric('Active Days',r.duration?.active_days),da157.metric('Weeks',r.duration?.weeks),da157.metric('Months',r.duration?.months)],
  firstLive:stamp(r.first),status:ui15Badge(r.status,ui15ContinuityTones[r.status]),
  contact:[prismProjectReference(p),el('p','Mobile: '+textOrDash(c.mobile)),el('p','Email: '+textOrDash(c.email))],
  campaigns:da157.disclosure(r.items.length+' campaign(s)',details),open:readButton('Open Full Project',open)
 });
})));};for(const x of [sort,status])x.querySelector('select').addEventListener('change',render);search.querySelector('input').addEventListener('input',render);render();}

// Phase 1C.5.1: additive structured campaign reports. Legacy text reports remain available.
const weeklyRaw=[['leads','Total Leads'],['impressions','Impressions'],['reach','Reach'],['clicks','Clicks (all)'],['refeed','Total Data Refeed'],['budget','Weekly Total Budget (INR)'],['spend','Actual Amount Spent (INR)']];
const weeklyMappingFields=[['external_id','Campaign ID (required)'],['campaign_name','Campaign Name'],['start','Reporting starts (required)'],['end','Reporting ends (required)'],['currency','Currency'],...weeklyRaw.filter(([k])=>k!=='refeed')];
const weeklyAliases={external_id:['campaign id'],campaign_name:['campaign name'],start:['reporting starts','reporting start','report start date','start date'],end:['reporting ends','reporting end','report end date','end date'],currency:['currency','account currency'],leads:['leads','total leads','meta leads'],impressions:['impressions'],reach:['reach'],clicks:['clicks all','all clicks','clicks (all)'],spend:['amount spent','amount spent inr','amount spent (inr)','spend','actual amount spent','actual spend']};
const weeklyNorm=s=>String(s).trim().normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function weeklyReadCSV(text){if(new TextEncoder().encode(text).length>131072)throw Error('CSV maximum 128 KiB. Export campaign-level rows only.');const rows=parseLeadDelimited(text),headers=rows[0].map(s=>s.trim());if(!headers.length||headers.length>200||headers.some(h=>!h||h.length>160)||new Set(headers.map(weeklyNorm)).size!==headers.length)throw Error('Use unique non-empty headers (max 200 columns, 160 characters each).');if(rows.slice(1).some(r=>r.length!==headers.length))throw Error('CSV column count mismatch.');return {headers,rows:rows.slice(1)};}
function weeklyAutoMap(headers){const out={};for(const [key,aliases] of Object.entries(weeklyAliases)){const matches=headers.filter(h=>aliases.map(weeklyNorm).includes(weeklyNorm(h)));if(matches.length===1)out[key]=matches[0];}return out;}
function weeklyValidateMap(mapping,headers){const allowed=new Set(weeklyMappingFields.map(([k])=>k));if(!mapping.external_id||!mapping.start||!mapping.end||Object.entries(mapping).some(([k,h])=>!allowed.has(k)||!headers.includes(h))||new Set(Object.values(mapping)).size!==Object.keys(mapping).length)throw Error('Map unique Campaign ID, Reporting starts and Reporting ends columns.');if(!weeklyRaw.some(([k])=>k!=='refeed'&&mapping[k]))throw Error('Map at least one raw metric.');return mapping;}
function weeklyDate(s){const v=String(s??'').trim();if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('CSV date must be YYYY-MM-DD. Check reporting dates.');return v;}
function weeklyNumber(s,k){let v=String(s??'').trim();if(!v||v==='—'||v==='-'||v.toLowerCase()==='n/a')return null;const currency=['daily_budget','budget','spend'].includes(k);if(currency)v=v.replace(/^(?:₹\s*|INR\s+)/i,'');if(v.includes(',')){if(!/^(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})*,\d{3})(?:\.\d+)?$/.test(v))throw Error('Invalid grouped number for '+k);v=v.replace(/,/g,'');}if(!/^\d+(?:\.\d{1,2})?$/.test(v))throw Error('Invalid number for '+k);const n=Number(v);if(!Number.isFinite(n)||n>1e12||(!currency&&!Number.isInteger(n)))throw Error('Invalid number for '+k);return n;}
function weeklyMetrics(raw){const div=(a,b,m=1,p=2)=>a==null||b==null||b===0?null:Number((a*m/b).toFixed(p));if(raw.reach!=null&&raw.impressions!=null&&raw.reach>raw.impressions)throw Error('Reach cannot exceed impressions.');return {...raw,cpl:div(raw.spend,raw.leads),cpm:div(raw.spend,raw.impressions,1000),cpc:div(raw.spend,raw.clicks),ctr:div(raw.clicks,raw.impressions,100,4),frequency:div(raw.impressions,raw.reach,1,4)};}
function weeklyCandidates(file,mapping,week,bound){weeklyValidateMap(mapping,file.headers);const at=(r,k)=>mapping[k]?String(r[file.headers.indexOf(mapping[k])]??'').trim():'';const matching=[];for(let idx=0;idx<file.rows.length;idx++){const r=file.rows[idx];const id=at(r,'external_id');if(!/^\d{1,40}$/.test(id))continue;if(bound&&id!==bound)continue;let start,end;try{start=weeklyDate(at(r,'start'));end=weeklyDate(at(r,'end'));}catch{continue;}if(start!==week.range_start||end!==week.range_end)continue;const currency=at(r,'currency').toUpperCase();if(currency&&currency!=='INR')throw Error('Matching CSV row is not INR. Currency conversion is not supported.');matching.push({idx,id,name:at(r,'campaign_name'),start,end,currency});}if(!matching.length)throw Error('No row matches the required campaign ID and exact date range. Export campaign-level metrics for '+week.range_start+' to '+week.range_end+'.');const counts=new Map();for(const r of matching)counts.set(r.id,(counts.get(r.id)||0)+1);return matching.filter(r=>counts.get(r.id)===1).length===matching.length?matching:(()=>{throw Error('Multiple matching rows for a campaign and date range. Export one campaign-level row; breakdowns cannot be summed safely.');})();}
function weeklyCSVValues(file,mapping,chosen){const r=file.rows[chosen.idx],out={};for(const [key] of weeklyRaw)if(key!=='refeed'&&mapping[key])out[key]=weeklyNumber(r[file.headers.indexOf(mapping[key])],key);if(!Object.values(out).some(v=>v!=null))throw Error('Selected CSV row contains no usable numeric metrics.');weeklyMetrics(out);return out;}
async function weeklyHeaderKey(headers){if(!crypto.subtle)throw Error('CSV import requires a secure HTTPS workspace.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(headers))))).map(x=>x.toString(16).padStart(2,'0')).join('');}
const weeklyAPI=async(op,data={})=>{const ctx=accountView,actor=me,mode=auditMode;const {result}=await rawApi('weekly_reports',{op,data,...(ctx?{targetId:ctx.user.id}:{})});if(me!==actor||accountView!==ctx||auditMode!==mode)throw Error('Workspace changed; refresh.');return result;};
let weeklyListState={search:'',offset:0};
async function openWeeklyReports(reset=true){if(reset)weeklyListState={search:'',offset:0};const s=navCopy(weeklyListState),rows=await r3fPrepare(()=>weeklyAPI('list',s));navEnter('weekly-reports',()=>{weeklyListState=navCopy(s);return openWeeklyReports(false);},true);show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('p','CAMPAIGN REPORTING · PHASE 1C.5.1','eyebrow'),el('h1','Campaign Performance Reports'),monthlyTabs('weekly'),el('p','Internal weekly reports · Monday–Sunday · India time. Legacy reports remain separate.','muted'));ap2Screen(root,11);form(root,[['search','Search customer / business / campaign',s.search,{max:200}]],'Search',v=>{weeklyListState={search:v.search,offset:0};return openWeeklyReports(false);});ap2Search(root);const content=el('div','');if(!rows.length)content.append(el('p','No accessible campaigns with recorded LIVE history.','muted'));else table(content,['Customer Name','Business Name','Campaign Name','Platform','Objective','Status','Reports'],rows.map(c=>[daPearlFrost.identity('customer',c.customer),daPearlFrost.identity('business',c.business),daPearlFrost.identity('campaign',c.campaign),c.platform==='META'?'Meta Ads':'Google Ads',c.objective,ui15CampaignBadge(c.status),readButton('Open report',()=>openWeeklyMonth(c,currentMonth()))]));const p=el('div','','actions');if(s.offset)p.append(readButton('Previous',()=>{weeklyListState.offset-=50;return openWeeklyReports(false);}));if(rows.length===50)p.append(readButton('Next',()=>{weeklyListState.offset+=50;return openWeeklyReports(false);}));content.append(p);appendLoadedContent(root,content);}
const weeklyColumns=[['leads','Total Leads'],['cpl','CPL'],['impressions','Impressions'],['reach','Reach'],['cpm','CPM'],['cpc','CPC'],['ctr','CTR'],['frequency','Frequency'],['clicks','Clicks'],['refeed','Total Data Refeed'],['daily_budget','Daily Budget'],['budget','Weekly Total Budget'],['conversions','Total Conversions'],['spend','Amount Spent']];
function weeklyDisplay(metrics,k){const v=metrics?.[k];if(v==null)return '—';if(['cpl','cpm','cpc','daily_budget','budget','spend'].includes(k))return money(v);if(k==='ctr')return Number(v).toFixed(2)+'%';if(k==='frequency')return Number(v).toFixed(2);return Number(v).toLocaleString('en-IN');}
async function openWeeklyMonth(c,month){
 const key='weekly-report:'+c.campaign_id+':'+month,d=await r3fPrepare(()=>weeklyAPI('detail',{campaign_id:c.campaign_id,month}));
 navEnter(key,()=>openWeeklyMonth(c,month));show('core');r3fReadyRead();
 const root=$('coreBody'),meta=el('div','','pf-summary-meta pf-report-meta');
 meta.append(el('span',(c.platform==='META'?'Meta Ads':'Google Ads')+' · '+c.objective),ui15CampaignBadge(c.status));
 replaceTableContent(root,el('p','WEEKLY PERFORMANCE REPORT','eyebrow'),ap2ReportHero(c),meta,button('Back to campaign reports',()=>openWeeklyReports(false)));ap2Screen(root,11);
 form(root,[['month','Reporting month',month,{type:'month',required:true}]],'Open month',v=>openWeeklyMonth(c,v.month),true);

 const content=el('div',''),grid=el('div','','stat-grid weekly-report-kpis');
 const applicable=d.rows.filter(r=>r.eligible||r.report);
 const submitted=applicable.filter(r=>r.report);
 const overdue=applicable.filter(r=>r.status==='Overdue').length;
 info(grid,'Applicable weeks',applicable.length);
 grid.querySelector('.info')?.classList.add('weekly-applicable-weeks');
 const unknownTiming=submitted.some(r=>!['Submitted on time','Submitted late'].includes(r.status));
 const groups=[
  ['green','Submitted',r=>Boolean(r.report),false],
  ['orange','Submitted late',r=>r.status==='Submitted late',unknownTiming],
  ['red','Overdue',r=>r.status==='Overdue',false],
  ['blue','Pending',r=>r.status==='Pending',false]
 ];
 const sec=section(content,'Weekly Campaign Metrics');sec.classList.add('weekly-report-grid');
 if(!d.rows.length)sec.append(el('p','No applicable campaign history in this month.','muted'));
 else table(sec,['Weeks','Date Range',...weeklyColumns.map(x=>x[1]),'Status','Action'],d.rows.map((r,i)=>{
  const row=r.report,actions=el('div','','actions');
  if(row||r.can_submit)actions.append(readButton(r.can_submit?(row?'Edit':'Submit'):'View',()=>openWeeklyEditor(c,month,d,r)));
  return ['Week '+(i+1),r.range_start+' — '+r.range_end,...weeklyColumns.map(([k])=>weeklyDisplay(row?.metrics,k)),ui15Badge(r.status,ui15WeeklyTone(r.status)),actions];
 }));
 const rows=[...sec.querySelectorAll('tbody tr')],cards=[];
 let selected=null;
 for(const [tone,label,matches,incomplete] of groups){
  const count=applicable.filter(matches).length;
  const card=ui15Tone(el('button','','ui15-week-card'),tone);
  card.type='button';card.disabled=count===0;card.setAttribute('aria-pressed','false');
  card.append(uiIcon(ui15ToneIcons[tone],'ui15-status-icon'),el('strong',incomplete?(count?'≥ '+count:'—'):String(count)),el('span',label));
  if(incomplete)card.title='Submission timing is unavailable for some reports';
  cards.push(card);grid.append(card);
  card.addEventListener('click',()=>{
   selected=selected===card?null:card;
   for(const option of cards)option.setAttribute('aria-pressed',String(option===selected));
   rows.forEach((tr,i)=>{tr.hidden=Boolean(selected)&&!matches(d.rows[i]);});
  });
 }
 const guidance=el('p','Weeks intersecting the selected month may appear in adjacent months but are saved once under their Monday date. Submit from Sunday onward. A Sunday export can be partial-day; revise if needed.','muted');
 content.prepend(grid,guidance);
 ui15Alert(content,overdue,'weekly reports overdue',sec);
 content.append(el('p','Total Conversions is entered and confirmed by the developer for each week. Use Follow-up Monitoring or confirm the total with the customer. CSV import never fills this field, and it is not calculated from CRM lead statuses or attributed to Meta/Google. Saved totals are visible to authorized RM, Admin and Super Admin users.','muted'));
 appendLoadedContent(root,content);
}
function weeklySetInputs(inputs,values){
 const imported=[];
 for(const [key] of weeklyRaw){
  if(!Object.hasOwn(values,key)||(key==='spend'&&values[key]==null))continue;
  inputs[key].value=values[key]??'';
  imported.push(inputs[key]);
 }
 return imported;
}
async function openWeeklyEditor(c,month,d,w){const key='weekly-editor:'+c.campaign_id+':'+w.week_start;const restore=async()=>{const fresh=await r3fPrepare(()=>weeklyAPI('detail',{campaign_id:c.campaign_id,month}));const current=fresh.rows.find(r=>r.week_start===w.week_start);if(!current||(!current.report&&!current.can_submit))return openWeeklyMonth(c,month);return openWeeklyEditor(c,month,fresh,current);};navEnter(key,restore);show('core');const root=$('coreBody'),row=w.report,meta=el('div','','pf-summary-meta pf-report-meta');meta.append(el('span',w.range_start+' — '+w.range_end),ui15Badge(w.status,ui15WeeklyTone(w.status)));replaceTableContent(root,el('p','WEEKLY PERFORMANCE REPORT','eyebrow'),ap2ReportHero(c),meta,button('Back to weekly metrics',()=>openWeeklyMonth(c,month)));ap2Screen(root,11);const can=!!w.can_submit&&editable()&&!accountView;let source=row?.source?.kind==='meta_csv'?{...row.source,original:Object.fromEntries(weeklyRaw.filter(([k])=>Object.hasOwn(row.source.original||{},k)).map(([k])=>[k,row.source.original[k]]))}:{kind:'manual'};
 const summary=section(root,'Submission details');summary.classList.add('approved-submission-details');summary.append(el('p',row?'First submitted: '+stamp(row.first_submitted_at)+' · Last updated: '+stamp(row.updated_at)+' · Version '+row.version:'Not submitted','muted'),el('p',source.kind==='meta_csv'?'Source: developer-confirmed Meta CSV · ID '+source.external_id:'Source: manual entry','muted'));const customerSourceLabel=({ADBRID_CRM:'Digital Adbird CRM',CUSTOMER_PERSONAL_CRM:"Customer's Personal CRM",GOOGLE_SHEET:'Google Sheet'})[row?.source?.customer_update_source];if(customerSourceLabel)summary.append(el('p','Customer conversion update source this week: '+customerSourceLabel,'muted'));if(!can){if(row){table(summary,['Metric','Value'],weeklyColumns.map(([k,label])=>[label,weeklyDisplay(row.metrics,k)]));summary.append(el('p',row.notes||'No observations','report-text'));}}else{const sourceStatus=el('p',source.kind==='meta_csv'?'Meta CSV source retained':'Manual entry','muted');const sec=section(root,'Weekly metrics entry');approvedFold(summary,'Submission details / version');sec.append(sourceStatus);const inputs={},f=el('form','','form-grid weekly-entry-form');const csvFeedback=el('p','','weekly-csv-feedback');csvFeedback.setAttribute('role','status');csvFeedback.setAttribute('aria-live','polite');csvFeedback.hidden=true;let csvHighlightTimer;const clearCSVFeedback=()=>{clearTimeout(csvHighlightTimer);csvFeedback.hidden=true;csvFeedback.textContent='';for(const field of Object.values(inputs))field.classList.remove('weekly-csv-highlight');};
 const dailyBudgetField=control('daily_budget','Daily Budget (INR)',row?.metrics?.daily_budget??'',{type:'number',min:'0',step:'.01',required:true});
 const dailyBudgetInput=dailyBudgetField.querySelector('input');dailyBudgetInput.max='1000000000000';
 for(const [k,label] of weeklyRaw){if(k==='budget')f.append(dailyBudgetField);const field=control(k,label,row?.metrics?.[k]??'',{type:'number',step:['budget','spend'].includes(k)?'.01':'1'});inputs[k]=field.querySelector('input');inputs[k].max='1000000000000';f.append(field);}const previouslyConfirmed=row?.metrics?.conversion_basis==='Developer confirmed weekly total'?row.metrics.conversions:'',conversionField=control('confirmed_conversions','Total Conversions (developer confirmed)',previouslyConfirmed??'',{type:'number',min:'0',step:'1',required:true});const conversionInput=conversionField.querySelector('input');conversionInput.max='1000000000000';const customerSourceField=control('customer_update_source','Customer conversion update source this week',row?.source?.customer_update_source||'',{options:[['','Select update source'],['ADBRID_CRM','Digital Adbird CRM'],['CUSTOMER_PERSONAL_CRM',"Customer's Personal CRM"],['GOOGLE_SHEET','Google Sheet']]});const customerSourceInput=customerSourceField.querySelector('select');f.append(conversionField,el('p','Required for every weekly report. Check Follow-up Monitoring or confirm the total with the customer. This stays separate from CSV metrics. Zero is a valid confirmed total.','muted'),customerSourceField,el('p','If the customer could not update this week, add the context in developer observations.','muted'));const derived=el('div','','stat-grid weekly-derived pf-display-grid');const note=control('notes','Developer observations',row?.notes||'',{multiline:true,max:1500});const rawValues=()=>Object.fromEntries(weeklyRaw.map(([k])=>[k,weeklyNumber(inputs[k].value,k)]));const redraw=()=>{replaceTableContent(derived,el('h3','Performance metrics'));try{const m=weeklyMetrics(rawValues());m.daily_budget=weeklyNumber(dailyBudgetInput.value,'daily_budget');m.conversions=weeklyNumber(conversionInput.value,'Total Conversions');const order=['leads','spend','conversions','cpl','impressions','reach','clicks','ctr','cpc','cpm','frequency','daily_budget','budget','refeed'];table(derived,['Metric','Value'],order.map(k=>[weeklyColumns.find(x=>x[0]===k)[1],weeklyDisplay(m,k)]));}catch(e){derived.append(el('p',e.message,'muted'));}};f.addEventListener('input',redraw);redraw();const controls=el('div','','actions');controls.append(button('Use manual entry',()=>{source={kind:'manual'};clearCSVFeedback();sec.querySelectorAll('.weekly-csv-applied').forEach(b=>{b.classList.remove('weekly-csv-applied');b.textContent='Apply CSV values to report';});sourceStatus.textContent='Manual entry (previous source remains in revision history).';}));sec.append(controls);
 if(c.platform==='META'){const imp=section(sec,'Smart Meta Metrics CSV Import');imp.append(el('p','Export one INR campaign-level row for '+w.range_start+' to '+w.range_end+'. Map Amount spent to Actual Amount Spent. If spend is missing, verify it in Meta Ads Manager and enter it manually. Results and cost per result require a confirmed metric match.','muted'));const file=el('input','');file.type='file';file.accept='.csv,.tsv,text/csv,text/tab-separated-values';file.setAttribute('aria-label','Original Meta metrics CSV');const mapArea=el('div','','weekly-map'),preview=el('div','','weekly-import-preview');imp.append(file,mapArea,preview);let fileData=null,headerKey=null,loadGeneration=0;file.addEventListener('change',()=>{const token=++loadGeneration;run(async()=>{mapArea.replaceChildren();replaceTableContent(preview);const picked=file.files?.[0];if(!picked)return;if(picked.size>131072)throw Error('CSV maximum 128 KiB.');const parsed=weeklyReadCSV(await picked.text()),hash=await weeklyHeaderKey(parsed.headers);const saved=await weeklyAPI('mapping',{campaign_id:c.campaign_id,header_key:hash});if(token!==loadGeneration||navCurrent?.key!==key)return;fileData=parsed;headerKey=hash;const defaults=saved.mapping||weeklyAutoMap(parsed.headers),selects={};const mappingGrid=el('div','','form-grid');for(const [k,label] of weeklyMappingFields){const field=control(k,label,defaults[k]||'',{options:[['','Ignore / unavailable'],...parsed.headers.map(h=>[h,h])]});selects[k]=field.querySelector('select');selects[k].addEventListener('change',()=>replaceTableContent(preview));mappingGrid.append(field);}mapArea.append(el('p',saved.mapping?'Saved column mapping restored.':'Suggested mapping — review before import.','muted'),mappingGrid,button('Preview matched CSV rows',()=>{replaceTableContent(preview);const mapping=Object.fromEntries(Object.entries(selects).filter(([,x])=>x.value).map(([k,x])=>[k,x.value]));const matches=weeklyCandidates(fileData,mapping,w,saved.external_id||null);const choice=control('row','Matching campaign row',String(matches[0].idx),{options:matches.map(x=>[String(x.idx),(x.name||'Campaign')+' · ID '+x.id+' · '+x.start+' — '+x.end])});const select=choice.querySelector('select'),box=el('div','','weekly-csv-values');const paint=()=>{box.replaceChildren();try{const chosen=matches.find(x=>String(x.idx)===select.value),values=weeklyCSVValues(fileData,mapping,chosen);table(box,['Metric','Imported value'],Object.entries(weeklyMetrics(values)).map(([k,v])=>[weeklyRaw.find(x=>x[0]===k)?.[1]||k.toUpperCase(),weeklyDisplay({[k]:v},k)]));}catch(e){box.append(el('p',e.message,'muted'));}};select.addEventListener('change',paint);const check=el('input','');check.type='checkbox';const label=el('label','');label.className='weekly-confirm';label.append(check,document.createTextNode(' I confirm the selected external campaign ID, INR account currency, metric meanings and exact dates. Saving the first CSV report binds this ID to the CRM campaign.'));const apply=button('Apply CSV values to report',()=>{if(!check.checked)throw Error('Confirm the campaign ID, date range, INR and mapping first.');const chosen=matches.find(x=>String(x.idx)===select.value);if(!chosen)throw Error('Select a valid row.');const vals=weeklyCSVValues(fileData,mapping,chosen);const imported=weeklySetInputs(inputs,vals);source={kind:'meta_csv',external_id:chosen.id,header_key:headerKey,mapping,start:w.range_start,end:w.range_end,currency:'INR',confirmed:true,original:vals};sourceStatus.textContent='CSV values loaded · ID '+chosen.id+' · review and submit. Corrections are allowed.';redraw();apply.textContent='✓ CSV Applied';apply.classList.add('weekly-csv-applied');csvFeedback.hidden=false;csvFeedback.textContent='✓ CSV values successfully applied. '+(vals.spend==null?'CSV spend is unavailable. Check Actual Amount Spent below. ':'Review the fields below. ')+'Report not saved yet.';for(const field of imported){field.classList.remove('weekly-csv-highlight');void field.offsetWidth;field.classList.add('weekly-csv-highlight');}clearTimeout(csvHighlightTimer);csvHighlightTimer=setTimeout(()=>{for(const field of imported)field.classList.remove('weekly-csv-highlight');},2300);csvFeedback.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});msg('CSV preview applied; report is not saved yet.');});const resetApply=()=>{apply.textContent='Apply CSV values to report';apply.classList.remove('weekly-csv-applied');};select.addEventListener('change',()=>{resetApply();check.checked=false;});check.addEventListener('change',()=>{if(!check.checked)resetApply();});preview.append(choice,box,label,apply);paint();}));});});}
 else sec.append(el('p','Google Ads: manual entry available. CSV mapping will be enabled after the actual Google export format is verified.','muted'));
 const submit=el('button',row?'Save report revision':'Confirm & Submit Weekly Report','primary');submit.type='submit';f.append(note,submit);sec.append(csvFeedback,f,derived,el('p','Total Conversions is a separate developer-confirmed weekly total; it is never imported from CSV or calculated from lead statuses. Blank values in other metrics mean unavailable; zero means recorded zero. Spend is separate from budget. Calculated ratios use raw counts (all clicks).','muted'));approvedWeeklyForm(f,sec,derived);f.addEventListener('submit',e=>{e.preventDefault();run(async()=>{const metrics=rawValues();weeklyMetrics(metrics);if(!Object.values(metrics).some(v=>v!=null))throw Error('Enter at least one numeric metric.');const confirmedConversions=weeklyNumber(conversionInput.value,'Total Conversions');if(confirmedConversions===null)throw Error('Enter the developer-confirmed Total Conversions.');const dailyBudget=weeklyNumber(dailyBudgetInput.value,'daily_budget');if(dailyBudget===null)throw Error('Enter the Daily Budget for this week.');if(!confirm('Submit this weekly report for '+c.campaign+' ('+w.range_start+' to '+w.range_end+')? Verify values and dates.'))return;await weeklyAPI('save',{campaign_id:c.campaign_id,week_start:w.week_start,range_start:w.range_start,range_end:w.range_end,version:row?.version||0,metrics,daily_budget:dailyBudget,confirmed_conversions:confirmedConversions,customer_update_source:customerSourceInput.value,source,notes:note.querySelector('textarea').value});await openWeeklyMonth(c,month);msg('Weekly report saved.');});});}
 if(row){const hist=section(root,'Revision history');hist.classList.add('approved-revision-history');hist.append(button('Load previous revisions',async()=>{const history=await weeklyAPI('history',{campaign_id:c.campaign_id,week_start:w.week_start});if(navCurrent?.key!==key)return;replaceTableContent(hist,el('h2','Revision history (latest 20)'));if(!history.length)hist.append(el('p','No previous revisions.','muted'));for(const v of history){const item=el('details','');item.append(el('summary','Version '+v.version+' · '+stamp(v.archived_at)));table(item,['Metric','Value'],weeklyColumns.map(([k,label])=>[label,weeklyDisplay(v.snapshot.metrics,k)]));item.append(el('p',v.snapshot.notes||'No observations','report-text'),el('p','Source: '+v.snapshot.source.kind,'muted'));hist.append(item);}}));}
}

// Phase 1C.5.2 — monthly reports. Independent records; weekly workflow retained.
const monthlyAPI=async(op,data={})=>{
 const ctx=accountView,actor=me,mode=auditMode;
 const {result}=await rawApi('monthly_reports',{op,data,...(ctx?{targetId:ctx.user.id}:{})});
 if(me!==actor||accountView!==ctx||auditMode!==mode)throw Error('Workspace changed; refresh.');
 return result;
};
const monthlyPrevious=()=>{const [y,m]=currentMonth().split('-').map(Number);return new Date(Date.UTC(y,m-2,1)).toISOString().slice(0,7);};
const monthlyLabel=m=>new Date(m+'-01T12:00:00Z').toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',month:'long',year:'numeric'});
const monthlyDue=m=>{const [y,n]=m.split('-').map(Number);return new Date(Date.UTC(y,n,1,12)).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric'});};
const monthlyStatuses=[['Submitted on time','on_time','green'],['Submitted late','late','orange'],['Overdue','overdue','red'],['Pending','pending','blue']];
function monthlyTabs(active){
 const tabs=el('div','','da52-tabs');
 for(const [key,label,fn] of [['weekly','Weekly Reports',()=>navParent(()=>openWeeklyReports(false))],['monthly','Monthly Reports',()=>navParent(()=>openMonthlyReports(false))]]){
  const b=readButton(label,fn);b.setAttribute('aria-pressed',String(key===active));b.disabled=key===active;tabs.append(b);
 }
 return tabs;
}
function monthlyIdentity(c){
 const box=el('div','','da52-identities');
 for(const [label,val,cls] of [['Customer Name',c.customer,'da52-name'],['Business Name',c.business,'da52-name'],['Campaign Name',c.campaign,'da52-campaign-name']]){
  const item=el('div','',cls);item.append(el('small',label),el('strong',textOrDash(val)));box.append(item);
 }
 return box;
}
function monthlyStatusBadge(status){
 const tone=monthlyStatuses.find(x=>x[0]===status)?.[2]||'grey';
 return el('span',status,'da52-badge da52-'+tone);
}
async function openMonthlyReports(reset=false){
 if(reset||!monthlyListState.month)monthlyListState={month:monthlyPrevious(),status:'',search:'',offset:0};
 const s=navCopy(monthlyListState),key='monthly-reports',data=await r3fPrepare(()=>monthlyAPI('list',s));
 navEnter(key,()=>{monthlyListState=navCopy(s);return openMonthlyReports(false);});show('core');r3fReadyRead();
 const root=$('coreBody'),view=el('div','','da52-view');
 replaceTableContent(root,el('h1','Campaign Performance Reports'),monthlyTabs('monthly'),view);ap2Screen(root,11);
 const due=el('div','','da52-deadline'),label=el('div','');
 label.append(el('strong','Monthly submission deadline'),el('p',monthlyLabel(s.month)+' reporting period'),el('small','11:59 PM IST'));
 due.append(label,el('b',monthlyDue(s.month)));view.append(due);
 const f=el('form','','da52-controls'),month=control('month','Reporting month',s.month,{type:'month',required:true}),status=control('status','Report status',s.status,{options:[['','All statuses'],...monthlyStatuses.map(([n])=>[n,n]),['Not applicable','Not applicable']]});
 const m=month.querySelector('input');m.min='2000-01';m.max=currentMonth();
 const search=control('search','Search customer / campaign',s.search,{max:200});search.classList.add('da52-search');search.querySelector('input').placeholder='Search customer / campaign';
 const apply=el('button','Search','primary');apply.type='submit';f.append(month,status,search,apply);view.append(f);
 const update=()=>{if(!f.reportValidity())return;monthlyListState={month:m.value,status:status.querySelector('select').value,search:search.querySelector('input').value.trim(),offset:0};return openMonthlyReports(false);};
 f.addEventListener('submit',e=>{e.preventDefault();runRead(update,apply);});
 m.addEventListener('change',()=>{status.querySelector('select').value='';runRead(update,m);});status.querySelector('select').addEventListener('change',()=>runRead(update,status));

 const kpis=el('div','','da52-stats');
 for(const [name,k,tone] of monthlyStatuses){
  const b=readButton('',()=>{monthlyListState={...s,status:s.status===name?'':name,offset:0};return openMonthlyReports(false);});
  b.className='da52-stat da52-'+tone;b.setAttribute('aria-pressed',String(s.status===name));
  b.append(el('span',name),el('b',String(data.counts?.[k]??0)));kpis.append(b);
 }
 view.append(kpis);
 if(data.reminder)view.append(el('p','Monthly report reminder · '+monthlyLabel(s.month)+' report is overdue.','da52-reminder'));
 const grid=el('div','','da52-records');
 for(const c of data.rows||[]){
  const card=el('article','','da52-card ap2-panel'),line=el('div','','da52-row');
  line.append(el('span',(c.platform==='META'?'Meta Ads':'Google Ads')+' · '+String(c.campaign_status||'').replaceAll('_',' ')),monthlyStatusBadge(c.report_status));
  const presentlyOpen=s.month<currentMonth(),can=data.can_write&&!accountView&&editable()&&presentlyOpen&&c.report_status!=='Not applicable';
  const b=readButton(can?(c.version?'Open / revise monthly report':'Submit monthly report'):'View monthly report',()=>openMonthlyEditor(c,s.month));b.className='da52-cta primary';
  card.append(ap2ReportHero(c),line,b);grid.append(card);
 }
 if(!data.rows?.length)grid.append(el('p','No matching campaigns.','muted'));
 view.append(grid);
 const pager=el('div','','da52-pager actions');
 if(s.offset)pager.append(readButton('Previous',()=>{monthlyListState={...s,offset:Math.max(0,s.offset-50)};return openMonthlyReports(false);}));
 if(s.offset+50<data.total)pager.append(readButton('Next',()=>{monthlyListState={...s,offset:s.offset+50};return openMonthlyReports(false);}));
 if(pager.childElementCount)view.append(pager);
}
const monthlyFields=[['leads','Total Leads'],['spend','Actual Amount Spent (INR)'],['conversions','Total Conversions'],['budget','Total Budget (INR)'],['impressions','Impressions'],['reach','Reach'],['clicks','Clicks (all)'],['refeed','Total Data Refeed']];
const monthlyCSVKeys=['impressions','reach','clicks','spend'];
const monthlyObjectKeys=['external_id','campaign_name','start','end','currency',...monthlyCSVKeys];
const monthlyHistoryFields=[...monthlyFields,['cpl','CPL'],['cpm','CPM'],['cpc','CPC'],['ctr','CTR'],['frequency','Frequency']];
function monthlyImport(view,c,month,d,inputs,onApply){
 const panel=el('details','','da52-surface');panel.append(el('summary','Smart Meta CSV Import'),el('p','Export one campaign-level INR row for '+d.range_start+' to '+d.range_end+'. Budget, Leads and Conversions remain manual.','muted'));
 const file=el('input','');file.type='file';file.accept='.csv,.tsv,text/csv,text/tab-separated-values';file.setAttribute('aria-label','Meta monthly metrics CSV');
 const output=el('div','');panel.append(file,output);view.append(panel);
 let generation=0;
 file.addEventListener('change',()=>{const gen=++generation;run(async()=>{
  output.replaceChildren();const picked=file.files?.[0];if(!picked)return;
  if(picked.size>131072)throw Error('CSV maximum 128 KiB.');
  const parsed=weeklyReadCSV(await picked.text()),header=await weeklyHeaderKey(parsed.headers),saved=await monthlyAPI('mapping',{campaign_id:c.campaign_id,month,header_key:header});
  if(gen!==generation||!panel.isConnected)return;if(saved.binding_conflict)throw Error('Campaign ID binding conflict. Contact Admin.');
  const defaults=saved.mapping||weeklyAutoMap(parsed.headers),selects={},fields=el('div','','da52-formgrid'),preview=el('div','');
  for(const k of monthlyObjectKeys){const lbl=weeklyMappingFields.find(([key])=>key===k)?.[1]||k;
   const field=control(k,lbl,defaults[k]||'',{options:[['','Ignore / unavailable'],...parsed.headers.map(h=>[h,h])]});
   selects[k]=field.querySelector('select');selects[k].addEventListener('change',()=>preview.replaceChildren());fields.append(field);
  }
  const previewButton=button('Preview matched CSV rows',()=>{
   preview.replaceChildren();const mapping=Object.fromEntries(Object.entries(selects).filter(([,x])=>x.value).map(([k,x])=>[k,x.value]));
   if(!monthlyCSVKeys.some(k=>mapping[k]))throw Error('Map at least one optional Meta metric.');
   const matches=weeklyCandidates(parsed,mapping,d,saved.external_id||null);
   const choice=control('row','Matching campaign row',String(matches[0].idx),{options:matches.map(x=>[String(x.idx),(x.name||'Campaign')+' · ID '+x.id])});
   const select=choice.querySelector('select'),valuesBox=el('div',''),check=el('input','');check.type='checkbox';
   const confirmLabel=el('label','','da52-confirm');confirmLabel.append(check,document.createTextNode(' I confirm the campaign ID, exact dates, metric mapping and INR currency.'));
   const getValues=()=>{const chosen=matches.find(x=>String(x.idx)===select.value);if(!chosen)throw Error('Select a row.');
    const values=weeklyCSVValues(parsed,mapping,chosen);return {chosen,values:Object.fromEntries(Object.entries(values).filter(([k])=>monthlyCSVKeys.includes(k)))};};
   const paint=()=>{check.checked=false;valuesBox.replaceChildren();try{const {values}=getValues();for(const [k,v] of Object.entries(values))valuesBox.append(el('p',(monthlyFields.find(x=>x[0]===k)?.[1]||k)+': '+weeklyDisplay({[k]:v},k)));}catch(e){valuesBox.append(el('p',e.message));}};
   select.addEventListener('change',paint);paint();
   const use=button('Apply CSV values to report',()=>{if(!check.checked)throw Error('Confirm campaign ID, dates and INR first.');
    const {chosen,values}=getValues();
    for(const [k,v] of Object.entries(values))inputs[k].value=v??'';
    onApply({kind:'meta_csv',external_id:chosen.id,header_key:header,mapping,start:d.range_start,end:d.range_end,currency:'INR',confirmed:true,original:values});
    msg('CSV metrics applied; manual totals unchanged. Report not saved yet.');
   });
   preview.append(choice,valuesBox,confirmLabel,use);
  });output.append(fields,previewButton,preview);
 });});
}
async function openMonthlyEditor(c,month){
 const key='monthly-editor:'+c.campaign_id+':'+month,d=await r3fPrepare(()=>monthlyAPI('detail',{campaign_id:c.campaign_id,month}));
 navEnter(key,()=>openMonthlyEditor(c,month));show('core');r3fReadyRead();
 const root=$('coreBody'),view=el('div','','da52-view'),head=el('div','','da52-card');
 head.append(ap2ReportHero(c));
 replaceTableContent(root,button('Back to campaign reports',()=>openMonthlyReports(false)),el('h1',monthlyLabel(month)),view);ap2Screen(root,11);
 view.append(head);

 const row=d.report,can=d.can_submit&&editable()&&!accountView,meta=el('div','','da52-row');meta.append(el('span',c.platform==='META'?'Meta Ads':'Google Ads'),monthlyStatusBadge(d.status));
 head.append(meta,el('p',d.range_start+' — '+d.range_end+' · Due '+monthlyDue(month)+' at 11:59 PM IST','muted'));
 if(month===currentMonth()&&!row)view.append(el('p','Submission opens after the month ends.','da52-reminder'));
 if(row)view.append(el('p','First submitted: '+stamp(row.first_submitted_at)+' · Last updated: '+stamp(row.updated_at)+' · Version '+row.version,'muted'));
 if(!can){
  if(!row)view.append(el('p','No report submitted yet.','muted'));
  else{
   const read=el('div','','da52-surface'),grid=el('div','','da52-formgrid');
   table(grid,['Metric','Value'],monthlyHistoryFields.map(([k,l])=>[l,weeklyDisplay(row.metrics,k)]));grid.classList.add('approved-monthly-metrics');
   read.append(el('h2','Monthly report details'),grid,el('p',row.notes||'No observations','report-text'),el('p','Source: '+(row.source?.kind==='meta_csv'?'Meta CSV':'Manual')+' · '+(row.source?.customer_update_source||'Not specified'),'muted'));view.append(read);
  }
 }else{
  let source=row?.source?.kind==='meta_csv'?{...row.source,original:Object.fromEntries(monthlyCSVKeys.filter(k=>Object.hasOwn(row.source.original||{},k)).map(k=>[k,row.source.original[k]]))}:{kind:'manual'};
  const f=el('form','','da52-editor-form'),sec=el('div','','da52-surface'),grid=el('div','','da52-formgrid'),inputs={},sourceLabel=el('p',source.kind==='meta_csv'?'Meta CSV source retained':'Manual entry','muted');
  sec.append(el('h2','Monthly report details'));
  for(const [k,l] of monthlyFields){const req=['budget','leads','conversions'].includes(k),field=control(k,l+(req?' *':''),row?.metrics?.[k]??'',{type:'number',step:['budget','spend'].includes(k)?'.01':'1',required:req});inputs[k]=field.querySelector('input');inputs[k].max='1000000000000';grid.append(field);}
  const raw=()=>Object.fromEntries(monthlyFields.filter(([k])=>k!=='conversions').map(([k])=>[k,weeklyNumber(inputs[k].value,k)]));
  const derived=el('div','','da52-derived');
  const redraw=()=>{try{const m=weeklyMetrics(raw());derived.textContent=['cpl','cpm','cpc','ctr','frequency'].map(k=>k.toUpperCase()+': '+weeklyDisplay(m,k)).join(' · ');}catch(e){derived.textContent=e.message;}};
  f.addEventListener('input',redraw);sec.append(grid,el('p','Total Budget, Leads and Conversions must be manually confirmed. Weekly totals are not aggregated.','muted'),derived,sourceLabel);f.append(sec);redraw();
  if(c.platform==='META'){
   monthlyImport(f,c,month,d,inputs,v=>{source=v;sourceLabel.textContent='Meta CSV loaded · ID '+v.external_id;redraw();});
   f.append(button('Use manual entry',()=>{source={kind:'manual'};sourceLabel.textContent='Manual entry';}));
  }else f.append(el('p','Google Ads: manual entry. CSV support after Google export validation.','muted'));
  const notes=control('notes','Developer observations',row?.notes||'',{multiline:true,max:1500}),customerSource=control('customer_update_source','Customer update source',row?.source?.customer_update_source||'',{options:[['','Select update source'],['ADBRID_CRM','Digital Adbird CRM'],['CUSTOMER_PERSONAL_CRM',"Customer's Personal CRM"],['GOOGLE_SHEET','Google Sheet']]});
  const extra=el('div','','da52-surface');extra.append(customerSource,notes);f.append(extra);
  const submit=el('button',row?'Save report revision':'Confirm & Submit Monthly Report','da52-cta primary');submit.type='submit';f.append(submit);view.append(f);
  f.addEventListener('submit',e=>{e.preventDefault();run(async()=>{
   const metrics=raw();weeklyMetrics(metrics);const conversions=weeklyNumber(inputs.conversions.value,'conversions');
   if(metrics.budget===null||metrics.leads===null||conversions===null)throw Error('Enter Total Budget, Total Leads and Total Conversions.');
   if(!confirm('Submit '+monthlyLabel(month)+' report for '+c.campaign+'? Check all values and dates.'))return;
   await monthlyAPI('save',{campaign_id:c.campaign_id,month,range_start:d.range_start,range_end:d.range_end,version:row?.version||0,metrics,confirmed_conversions:conversions,source,customer_update_source:customerSource.querySelector('select').value,notes:notes.querySelector('textarea').value});
   await navParent(()=>openMonthlyReports(false));msg('Monthly report saved.');
  },submit);});
 }
 if(row){
  const hist=el('div','','da52-surface');hist.append(el('h2','Revision history'),readButton('Load previous revisions',async()=>{
    const history=await monthlyAPI('history',{campaign_id:c.campaign_id,month});if(!hist.isConnected)return;
    hist.replaceChildren(el('h2','Revision history (latest 20)'));
    if(!history.length)hist.append(el('p','No previous revisions.','muted'));
    for(const r of history){const detail=el('details','');detail.append(el('summary','Version '+r.version+' · '+stamp(r.archived_at)));
     for(const [k,l] of monthlyHistoryFields)detail.append(el('p',l+': '+weeklyDisplay(r.snapshot.metrics,k)));
     detail.append(el('p',r.snapshot.notes||'No observations','report-text'));hist.append(detail);}
   }));view.append(hist);
 }
}

// Android shell delegates Back to the existing CRM navigation stack.
window.daAndroidBack=()=>{
 const walletDialog=document.querySelector('dialog.wallet-v5-tools-dialog[open]');if(walletDialog){walletDismissTools(walletDialog);return true;}
 if(pending)return true;
 if(document.body.classList.contains('mobile-menu-open')){closeMobileMenu();return true;}
 if(!dockPanel.hidden){dockMore(false);return true;}
 if(!$('globalResults').hidden){clearGlobal();return true;}
 if(dockSearchButton.getAttribute('aria-expanded')==='true'){dockSearch(false);return true;}
 if(me&&(navStack.length||accountView)){ $('workspaceBack').click();return true; }
 return false;
};
const startup=$('sessionStartup');
async function restoreStartupSession(){
 startup.hidden=false;$('login').hidden=true;
 $('sessionRetry').hidden=true;$('sessionStatus').textContent='Checking your session…';
 try{const {user}=await api('me');await run(()=>signedIn(user));startup.hidden=true;}
 catch(e){
  if(e.status===401){signedOut();startup.hidden=true;}
  else{$('login').hidden=true;$('sessionStatus').textContent='Unable to connect. Check your internet and try again.';$('sessionRetry').hidden=false;}
 }
}
$('sessionRetry').addEventListener('click',restoreStartupSession);
restoreStartupSession();

// Phase 1C.4.1: read-only response performance; no new calling events or score penalties.
function canScoreboard(){return !!me?.roles.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM','CUSTOMER'].includes(r));}
function responseRate(s){const eligible=Number(s.on_time)+Number(s.late)+Number(s.overdue);return eligible?((100*Number(s.on_time)/eligible).toFixed(1)+'%'):'—';}
async function openScoreboard(state={month:istDate().slice(0,7),search:'',status:'all',offset:0}){
 if(!canScoreboard())throw Error('Scoreboard unavailable');
 const snapshot=navCopy(state),ctx=accountView;const {result:d}=await r3fPrepare(()=>rawApi('scoreboard',{op:'read',data:state,...(ctx?{targetId:ctx.user.id}:{})}));navEnter('scoreboard',()=>openScoreboard(snapshot));show('core');r3fReadyRead();const root=$('coreBody');replaceTableContent(root,el('h1',me.roles.includes('CUSTOMER')?'My Performance Scoreboard':'Customer Scoreboard'),el('p','Two-hour first recorded customer action · CRM entry time · IST month. Future-due unanswered leads are excluded from the response-rate denominator.','muted'));
 const f=el('form','','form-grid');const month=el('input');month.type='month';month.value=state.month;month.min='2000-01';month.max=istDate().slice(0,7);month.required=true;const search=el('input');search.value=state.search;search.maxLength=200;search.placeholder=me.roles.includes('CUSTOMER')?'Lead name / mobile / email / city':'Customer / business / campaign';const select=el('select');for(const [v,n] of [['all','All responses'],['on_time','On time'],['late','Responded late'],['overdue','Overdue without response'],['awaiting','Awaiting response']]){const o=el('option',n);o.value=v;select.append(o);}select.value=state.status;for(const [n,x] of [['CRM entry month',month],['Search',search],['Lead list filter',select]]){const l=el('label',n);l.append(x);f.append(l);}const apply=el('button','Apply filters','primary');apply.type='submit';f.append(apply);f.addEventListener('submit',e=>{e.preventDefault();runRead(()=>openScoreboard({month:month.value,search:search.value,status:select.value,offset:0}),apply);});root.append(f,readButton('Refresh',()=>openScoreboard(snapshot)));

 const s=d.summary;const grid=el('div','','v2-kpis');const cards=[['Total leads','total','accent','all'],['On time','on_time','received','on_time'],['Responded late','late','pending','late'],['Overdue — no response','overdue','overdue','overdue'],['Awaiting response','awaiting','accent','awaiting']];for(const [n,k,t,filter] of cards)grid.append(v2Card(n,s[k],'Selected CRM entry month','◷',()=>openScoreboard({...state,status:filter,offset:0}),t,ui15ResponseTones[k]));root.append(grid);ui15Alert(root,s.overdue,'leads overdue without response');
 const rates=el('div','','info-grid');info(rates,'On-time response rate',responseRate(s));info(rates,'Average recorded response',s.avg_seconds==null?'—':elapsedLabel(Number(s.avg_seconds)*1000));info(rates,'As of',stamp(d.as_of));root.append(rates,el('p','Response rate = on-time / (on-time + late + overdue unanswered). This is a measured response rate, not an approved rating or proof of actual contact.','muted'));
 const g=section(root,'Campaign breakdown');if(d.campaigns.length>500)g.append(el('p','Showing first 500 campaigns; search to narrow. Totals include all matching leads.','muted'));if(!d.campaigns.length)g.append(el('p','No leads entered in the selected period.','muted'));else table(g,['Customer','Business','Campaign','Total','On time','Late','Overdue','Awaiting','On-time rate'],d.campaigns.slice(0,500).map(c=>[c.customer,c.business,c.campaign,c.total,c.on_time,c.late,c.overdue,c.awaiting,responseRate(c)]));
 const list=section(root,'Response records — '+select.options[select.selectedIndex].text);const names={on_time:'On time',late:'Responded late',overdue:'Overdue',awaiting:'Awaiting response'};if(!d.rows.length)list.append(el('p','No matching leads.','muted'));else table(list,['Lead','Customer / Campaign','CRM entry','First recorded response','Status','Open'],d.rows.slice(0,50).map(r=>[r.lead_name||'Unnamed lead',r.customer+' / '+r.campaign,stamp(r.entered_at),stamp(r.responded_at),ui15Badge(names[r.response_state]||r.response_state,ui15ResponseTones[r.response_state]),readButton('Open lead sheet',()=>{leadState={campaign:r,month:'',search:'',offset:0};return drawLeadSheet();})]));const pager=el('div','','actions');if(state.offset>0)pager.append(readButton('Previous',()=>openScoreboard({...state,offset:Math.max(0,state.offset-50)})));if(d.rows.length>50)pager.append(readButton('Next',()=>openScoreboard({...state,offset:state.offset+50})));list.append(pager);
}

// Phase 1C.4.2: read-only monitoring from recorded customer calling events.
async function followupRead(data){const ctx=accountView;return (await rawApi('followup_monitor',{op:'read',data,...(ctx?{targetId:ctx.user.id}:{})})).result;}
async function openFollowupDirectory(state={search:'',offset:0},customer=null){
 if(!canScoreboard())throw Error('Follow-up monitoring unavailable');
 const portal=me.roles.includes('CUSTOMER'),campaignList=portal||!!customer;
 const key=portal?'followup-campaigns:mine':customer?'followup-campaigns:'+customer.customer_id:'followup-customers',snap=navCopy(state),chosen=customer?navCopy(customer):null;
 navEnter(key,()=>openFollowupDirectory(snap,chosen));show('core');const root=$('coreBody');
 replaceTableContent(root,el('h1',portal?'My Follow-ups':customer?customer.customer+' — Campaigns':'Follow-up Monitoring'),el('p',campaignList?'Select a campaign to monitor its leads and calling history.':'Select a customer to view their campaigns. Only your authorized customers are shown.','muted'));
 if(customer&&!portal)root.append(button('Back to customers',navBack));
 const actor=me,ctx=accountView,mode=auditMode;
 const current=()=>me===actor&&accountView===ctx&&auditMode===mode&&navCurrent?.key===key;
 form(root,[['search',campaignList?'Search business / campaign':'Search customer',state.search,{max:200}]],'Apply filters',v=>openFollowupDirectory({search:v.search,offset:0},customer));
 root.append(button('Refresh',()=>openFollowupDirectory(snap,chosen)));
 // A customer login maps to at most one customer (unique portal_user_id). Resolve it
 // through the existing authorized directory, never from a name or login ID.
 let selected=customer;
 if(portal){const own=await followupRead({layout:'customers',search:'',offset:0});if(!current())return;
  if(!Array.isArray(own.customers)||!Number.isInteger(own.total))throw Error('Customer campaign directory requires SQL 036.');
  if(own.total>1)throw Error('Unexpected customer scope. Please contact your administrator.');
  selected=own.customers[0]||null;
 }
 const d=portal&&!selected?{total:0,campaigns:[]}:await followupRead({...state,layout:campaignList?'campaigns':'customers',...(selected?{customer_id:selected.customer_id}:{})});
 if(!current())return;
 const count=el('div','','v2-kpis');const card=el('div','','v2-card tone-accent');card.append(el('span',campaignList?'Total campaigns':'Total customers','v2-label'),el('strong',String(d.total),'v2-value'),el('span',state.search?'Matching your search':'Within your authorized scope','v2-sub'));count.append(card);root.append(count);
 const list=section(root,campaignList?'Select campaign':'Select customer');
 const rows=campaignList?d.campaigns:d.customers;
 if(!Array.isArray(rows))throw Error('Customer campaign directory requires SQL 036.');
 if(!rows.length)list.append(el('p',campaignList?'No lead campaigns available.':'No matching customers.','muted'));
 else if(campaignList)table(list,['Business','Campaign','Platform','Objective','Status','Open'],rows.map(r=>[r.business,r.campaign,r.platform,r.objective,ui15CampaignBadge(r.status),readButton('Open follow-up monitoring',()=>openFollowupMonitor({month:'',search:'',status:'all',offset:0,campaign:r}))]));
 else table(list,['Customer','Lead campaigns','Open'],rows.map(r=>[r.customer,r.campaign_count,button('View campaigns',()=>openFollowupDirectory({search:'',offset:0},r))]));
 const pager=el('div','','actions');if(state.offset>0)pager.append(readButton('Previous',()=>openFollowupDirectory({...state,offset:Math.max(0,state.offset-50)},customer)));if(state.offset+50<d.total)pager.append(readButton('Next',()=>openFollowupDirectory({...state,offset:state.offset+50},customer)));list.append(pager);
}
async function openFollowupMonitor(state={month:'',search:'',status:'all',offset:0}){
 if(!canScoreboard())throw Error('Follow-up monitoring unavailable');
 if(!state.campaign)return openFollowupDirectory();
 const c=state.campaign,key=c?'followup-monitor:'+c.campaign_id:'followup-monitor',snapshot=navCopy(state),ctx=accountView;const {result:d}=await r3fPrepare(()=>rawApi('followup_monitor',{op:'read',data:{month:state.month,search:state.search,status:state.status,offset:state.offset,layout:'lead',...(c?{campaign_id:c.campaign_id,customer_id:c.customer_id}:{})},...(ctx?{targetId:ctx.user.id}:{})}));navEnter(key,()=>openFollowupMonitor(snapshot));show('core');r3fReadyRead();const root=$('coreBody');
 replaceTableContent(root,el('h1',me.roles.includes('CUSTOMER')?'My Follow-ups':'Follow-up Monitoring'),el('p','Customer calling records · IST deadlines · All entry months by default, including older overdue tasks. No automatic calls or messages.','muted'));
 if(c){
 const context=el('div','','pf-identities hv-identity-grid');
 context.setAttribute('aria-label','Selected customer and campaign');
 context.append(daPearlFrost.identity('customer',c.customer),daPearlFrost.identity('business',c.business),daPearlFrost.identity('campaign',c.campaign,[c.platform,c.objective].filter(Boolean).join(' · ')));
 root.append(context,button('Back to campaigns',navBack));if(superAdmin()&&!accountView&&c.project_id)root.append(button('View customer account',()=>openLinkedCustomerView(c)));}
 const names={all:'Actionable and completed stages',upcoming:'Upcoming / due now',overdue:'Overdue',completed_on_time:'Completed on time',completed_late:'Completed late',review:'Needs review',stopped:'Closed',waiting:'Waiting for previous stage'};
 const f=el('form','','form-grid');const month=el('input');month.type='month';month.value=state.month;month.min='2000-01';month.max=istDate().slice(0,7);const search=el('input');search.value=state.search;search.maxLength=200;search.placeholder=c?'Lead name / mobile / email / city':'Customer / business / campaign';const select=el('select');for(const [v,n] of Object.entries(names)){const o=el('option',n);o.value=v;select.append(o);}select.value=state.status;
 for(const [n,x] of [['CRM entry month (blank = all)',month],['Search',search],['Task status',select]]){const l=el('label',n);l.append(x);f.append(l);}const apply=el('button','Apply filters','primary');apply.type='submit';f.append(apply);f.addEventListener('submit',e=>{e.preventDefault();runRead(()=>openFollowupMonitor({...state,month:month.value,search:search.value,status:select.value,offset:0}),apply);});root.append(f,readButton('Refresh',()=>openFollowupMonitor(snapshot)));
 const actor=me,mode=auditMode;
 const cards=[['Overdue tasks','overdue','overdue'],['Upcoming tasks','upcoming','accent'],['Completed on time','completed_on_time','received'],['Completed late','completed_late','pending'],['Needs review','review','pending'],['Closed Follow-ups','stopped','accent']];const grid=el('div','','v2-kpis');for(const [n,k,t] of cards)grid.append(v2Card(n,d.summary[k],'Follow-up stages, not unique leads','◷',()=>openFollowupMonitor({...state,status:k,offset:0}),t,ui15TaskTones[k]));root.append(grid);ui15Alert(root,d.summary.overdue,'follow-up stages overdue');
 root.append(el('p','First Call: entry +2h. Second Call: unsuccessful first call +2h. Third Call: 7 PM IST (next day if needed). Fourth Call: following morning 9 AM IST. Terminal outcomes close remaining calls (no further calls required). Interested or inconsistent records require review. Latest recorded customer stage actions only; owner/staff updates and checkboxes do not count as calls. No customer rating penalty in this release.','muted'),el('p','As of '+stamp(d.as_of)+' · Refresh to update deadlines.','muted'));
 const list=section(root,'Follow-up records — '+names[state.status]);list.classList.add('followup-lead-grid');
 const date=t=>t?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(new Date(t))+' IST':'—';
 const reasons={'CONVERTED':'Converted','NOT INTRESTED':'Not Interested','IN (Invalid number)':'Invalid Number'};
 const call=(r,key)=>{const st=r.stages.find(x=>x.stage===key),box=el('div','','call-summary');if(!st){box.append(el('span','Unavailable','muted'));return box;}
 const stateName=names[st.task_state]||st.task_state, outcome=st.task_state==='stopped'?(reasons[st.closing_reason]||'Closing reason unavailable'):(st.outcome||'—');
 box.append(ui15Badge(stateName+' · '+outcome,ui15TaskTones[st.task_state]));
 if(st.due_at||st.recorded_at){box.append(el('span','Due: '+date(st.due_at)+' | Recorded: '+date(st.recorded_at),'muted'));}
 if(st.due_at&&['overdue','completed_late'].includes(st.task_state)){const diff=new Date(st.recorded_at||d.as_of)-new Date(st.due_at);box.append(el('span',elapsedLabel(diff)+(st.task_state==='overdue'?' overdue':' late'),'muted'));}
 if(st.task_state==='stopped')box.append(el('span','No further call required','muted'));
 const raw=r.sheet_followups?.[key];if(raw?.status&&(raw.status!==st.outcome||new Date(raw.timestamp).getTime()!==new Date(st.recorded_at).getTime()))box.append(el('span','Lead sheet: '+raw.status+' · '+date(raw.timestamp)+' (not counted here)','muted'));
 return box;};
 if(!Array.isArray(d.lead_rows)){list.append(el('p','Grouped lead view requires SQL 032. Apply the database update before using this view.','muted'));return;}
 list.append(el('p','One row per lead. Filters match any call; all four calls remain visible. Cards count individual stages, not unique leads. Scroll horizontally for all details.','muted'));
 const staff=d.lead_rows.some(r=>!r.customer_access);
 if(!d.lead_rows.length)list.append(el('p','No matching leads.','muted'));else table(list,['Lead Name',...(c?[]:['Customer / Business / Campaign']),'Lead date','Mobile','Email','City','Custom details','Generated (IST)','CRM entry (IST)',...(staff?['Developer entry delay']:[]),'Talked','Responsed',...leadStages.map(x=>x[1]),'Customer response','Call Sheet'],d.lead_rows.slice(0,50).map(r=>[r.lead_name||'Unnamed lead',...(c?[]:[[r.customer,r.business,r.campaign].join(' / ')]),r.lead_date,r.mobile,r.email,r.city,r.custom_details.map(f=>f.label+': '+textOrDash(f.value)).join(' · ')||'—',date(r.generated_at),date(r.entered_at),...(staff?[r.customer_access?'—':r.generated_at?elapsedLabel(new Date(r.entered_at)-new Date(r.generated_at)):'Unknown — source timestamp not supplied']:[]),r.talked?'✓':'—',r.responded?'✓':'—',...leadStages.map(([key])=>call(r,key)),leadResponseCell(r,d.as_of),button('Call Sheet',()=>openDirectCallSheet(r,r.lead_id))]));
 const pager=el('div','','actions');if(state.offset>0)pager.append(readButton('Previous',()=>openFollowupMonitor({...state,offset:Math.max(0,state.offset-50)})));if(d.lead_rows.length>50)pager.append(readButton('Next',()=>openFollowupMonitor({...state,offset:state.offset+50})));list.append(pager);
}

// Phase 1C.4.3: shared role renderer; actual developer identity required to attest.
function canDailyEntry(){return !!me&&me.roles.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM'].includes(r));}
function dailyEntryMenu(){return me?.roles.includes('PRIMARY_DEV')&&!privileged()?'Daily Lead Entry':'Developer Lead Entry Monitoring';}
async function openDailyEntry(state={date:'',search:'',status:'all',developer_id:'',offset:0}){
 if(!canDailyEntry())throw Error('Access denied');
 state={date:'',search:'',status:'all',developer_id:'',offset:0,...state};
 const snapshot=navCopy(state),ctx=accountView;const read={...state};const {result:d}=await r3fPrepare(()=>rawApi('daily_entry',{op:'read',data:read,...(ctx?{targetId:ctx.user.id}:{})}));navEnter('daily-entry',()=>openDailyEntry(snapshot));show('core');r3fReadyRead();const root=$('coreBody'),actor=me,mode=auditMode;
 replaceTableContent(root,el('h1',dailyEntryMenu()),el('p','Daily lead delivery · IST · Developer declarations, not independently verified ad-platform totals.','muted'));ap2Screen(root,9);const dailyContext=ap2('small','','Developer lead delivery · IST');const dailyHeader=ap2ReferenceHeader(root,'clipboard-list',{context:dailyContext,titleFirst:true});

 const statuses={all:'All eligible campaigns',pending:'Pending',overdue:'Overdue',completed_on_time:'Completed on time',completed_late:'Completed late',zero_on_time:'No leads · On time',zero_late:'No leads · Late',unassigned:'Unassigned'};
 const timeLabel=t=>t?new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).format(new Date(t)).toUpperCase()+' IST':'Not active';
 const head=el('div','','daily-deadline ap2-deadline');const copy=ap2('div','deadline-main');copy.append(el('small',d.date===d.today?"Today's Lead Entry Deadline":'Selected date deadline','muted'),el('strong',timeLabel(d.due_at),'daily-deadline-value'),el('small','Monitoring date: '+d.date,'muted'));head.append(uiIcon('◷','followup-context-icon'),copy);root.append(head);
 if(d.date!==d.today)head.append(el('p',"Today's deadline: "+timeLabel(d.today_due_at),'muted'));
 if(d.next_deadline)head.append(el('p','Next deadline: '+d.next_deadline.deadline.slice(0,5)+' IST · Effective '+d.next_deadline.effective_on,'muted'));
 if(d.can_set_deadline&&editable()){const details=el('details','','record');details.append(el('summary','Change Deadline'),el('p','New time applies from tomorrow. Past deadlines are preserved.','muted'));form(details,[['deadline','New daily deadline (IST)',d.next_deadline?.deadline?.slice(0,5)||(d.today_due_at?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(d.today_due_at)):'19:00'),{type:'time',required:true}]],'Save deadline',async v=>{if(!confirm('Apply this new deadline from tomorrow?'))return;await rawApi('daily_entry',{op:'deadline',data:v});await openDailyEntry(state);msg('Deadline scheduled for tomorrow.');});root.append(details);}
 if(d.deadline_history?.length){const hist=el('details','','record');hist.append(el('summary','Deadline change history'));table(hist,['Effective date','Time (IST)','Changed by','Recorded (IST)'],d.deadline_history.map(x=>[x.effective_on,x.deadline,x.changed_by||'Initial default',stamp(x.changed_at)]));root.append(hist);}
 const filter=el('div','','daily-filters ap2-filters');root.append(filter);form(filter,[['date','Monitoring date',d.date,{type:'date',required:true}],['search','Customer / campaign / developer',state.search,{max:200}],['status','Status',state.status,{options:Object.entries(statuses)}]],'Apply filters',v=>openDailyEntry({...state,...v,offset:0}),true);const dateInput=filter.querySelector('input[type=date]');if(dateInput){dateInput.max=d.today;dateInput.min=d.starts_on;}const rf=ap2Add(readButton('Refresh',()=>openDailyEntry({...state,date:d.date})),'refresh');rf.replaceChildren(ap2Icon('refresh-cw'));rf.setAttribute('aria-label','Refresh');if(dailyHeader)dailyHeader.append(rf);else root.insertBefore(rf,head);
 const grid=ap2('div','summary');for(const [key,tone,icon] of [['all','total','ui15-calendar'],['completed_on_time','done','✓'],['pending','pending','ui15-hourglass'],['overdue','overdue','!'],['completed_late','late','◷'],['zero_on_time','noleads','✓'],['zero_late','nolate','◷'],['unassigned','unassigned','ui15-lock']]){const card=ap2Add(readButton('',()=>openDailyEntry({...state,date:d.date,status:key,offset:0})),'kpi '+tone);card.append(ap2Icon(icon,'kpi-icon'),ap2('span','kpi-label',key==='all'?'Total campaigns':statuses[key]),ap2('strong','',String(key==='all'?d.summary.total:d.summary[key])));card.setAttribute('aria-pressed',String(state.status===key));grid.append(card);}root.append(grid);ui15Alert(root,d.summary.overdue,'daily campaign declarations overdue');
 if(!me.roles.includes('PRIMARY_DEV')||privileged()){const list=section(root,'Developer-wise performance');if(state.developer_id)list.append(readButton('Show all developers',()=>openDailyEntry({...state,developer_id:'',offset:0})));for(const x of d.developers){const c=ap2('article','developer'),head=ap2('header','dev-head'),name=ap2('div','dev-name');name.append(ap2('strong','',x.developer||'Unassigned'),ap2('small','',x.total+' campaigns'));head.append(ap2('span','avatar',ap2Initials(x.developer)),name);if(x.developer_id){const v=ap2Add(readButton('View Campaigns',()=>openDailyEntry({...state,date:d.date,developer_id:x.developer_id,offset:0})),'view-btn');v.append(ap2Icon('chevron-right'));head.append(v);}const stats=ap2('div','dev-stats');for(const [label,value] of [['On time',x.on_time],['Late',x.late],['Pending',x.pending],['Overdue',x.overdue]]){const n=ap2('div');n.append(ap2('strong','',String(value)),ap2('small','',label));stats.append(n);}c.append(head,stats);list.append(c);}}
 const list=section(root,'Daily campaign records — '+statuses[state.status]);if(d.date<d.starts_on)list.append(el('p','Monitoring starts '+d.starts_on+'. Earlier days are not scored.','muted'));else if(!d.rows.length)list.append(el('p','No matching eligible campaigns.','muted'));
 const cardList=el('div','','da1573-monitor-list');list.append(cardList);
 for(const r of d.rows){const card=el('article','','record daily-entry-record'),top=el('div','','section-head'),name=el('div','');name.append(el('small',r.customer+' · '+r.business,'muted'),el('h2',r.campaign),el('p',r.platform+' · '+(r.developer||'Unassigned'),'muted'));card.dataset.ui15Tone=ui15TaskTones[r.task_state]||'';top.append(name,ui15Badge(statuses[r.task_state]||r.task_state,ui15TaskTones[r.task_state]));card.append(top);const fields=el('div','','info-grid');for(const [l,v] of [['Leads entered that day',r.entered_count],['Entered by assigned developer',r.developer_entered_count],['Known leads for date',r.known_count],['Deadline',stamp(r.due_at)],['Last confirmation',stamp(r.declared_at)],['Delay',Number(r.delay_seconds)>0?elapsedLabel(Number(r.delay_seconds)*1000):'—']])info(fields,l,String(v));card.append(fields);
 if(r.declaration_id&&['pending','overdue'].includes(r.task_state))card.append(el('p','New lead entry or count change after confirmation — confirm again.','lead-late'));
 const actions=el('div','','actions');actions.append(readButton('Open Lead Sheet',()=>{leadState={from_daily:true,campaign:{campaign_id:r.campaign_id,project_id:r.project_id,customer:r.customer,business:r.business,campaign:r.campaign,platform:r.platform,objective:'Leads'},month:d.date.slice(0,7),search:'',offset:0};return drawLeadSheet();}));
 if(me.roles.includes('PRIMARY_DEV')&&editable()){const allowed=d.can_declare&&r.developer_id===me.id;for(const [choice,label] of [['completed',d.date===d.today?"Today's Lead Entry Completed":'Confirm Lead Entry Completed'],['zero',d.date===d.today?'No Leads Generated Today':'No Leads Generated on Date']]){const b=button(label,async()=>{if(!confirm('Confirm '+label+' for '+r.campaign+' on '+d.date+'? This is your declaration, not an ad-platform verification.'))return;await rawApi('daily_entry',{op:'declare',data:{date:d.date,campaign_id:r.campaign_id,outcome:choice,expected_declaration_id:r.declaration_id,request_id:crypto.randomUUID()}});await openDailyEntry({...state,date:d.date});msg('Daily declaration saved.');});if(choice==='completed')b.classList.add('primary');b.disabled=!allowed||(choice==='zero'?Number(r.known_count)>0:Number(r.known_count)===0&&Number(r.entered_count)===0);if(!allowed)b.title='Only the actual assigned developer can attest';actions.append(b);}if(!allowed)card.append(el('p','Account view: developer declarations must be submitted from the actual developer login.','muted'));}
 da1573UI.compactDaily({card,head:top,identity:name,campaign:name.children[1],customer:name.children[0],platformDeveloper:name.children[2],status:top.children[1],taskState:r.task_state,fields,metrics:Array.from(fields.children).map((node,i)=>({node,label:node.children[0],value:node.children[1],shortLabel:['Entered','By developer','Known leads','Deadline','Last confirmation','Delay'][i]})),actions,openSheet:actions.firstElementChild});
 card.append(actions);if(r.history?.length){const hist=el('details','');hist.append(el('summary','Declaration history (latest 20)'));table(hist,['Recorded (IST)','Declaration','Known leads','Entries'],r.history.map(x=>[stamp(x.recorded_at),x.outcome==='zero'?'No leads generated':'Completed',x.known_count,x.entry_count]));card.append(hist);}ap2Add(card,'record');card.dataset.status=({completed_on_time:'done',completed_late:'late',zero_on_time:'noleads',zero_late:'nolate'})[r.task_state]||r.task_state;ap2Add(top,'rec-head');top.prepend(ap2Platform(r.platform));const statusNode=top.querySelector('.da1573-monitor-badge');if(statusNode){const signal=ap2('div','rec-signal');signal.append(statusNode,ap2('small','',r.platform==='META'?'Meta Ads':'Google Ads'));top.after(signal);}ap2Add(fields.querySelector('.da1573-monitor-counts'),'lead-metrics');ap2Add(fields.querySelector('.da1573-monitor-times'),'time-data');ap2Add(actions.firstElementChild,'sheet');cardList.append(card);}
 const pager=el('div','','actions');if(state.offset>0)pager.append(readButton('Previous',()=>openDailyEntry({...state,offset:Math.max(0,state.offset-50)})));if(state.offset+d.rows.length<d.total_matching)pager.append(readButton('Next',()=>openDailyEntry({...state,offset:state.offset+50})));list.append(pager,el('p','As of '+stamp(d.as_of)+' IST · Refresh to recompute. No automated calls, notifications or platform verification.','muted'));
}

/* Digital Adbird CRM | Magnetic Liquid Glass | UI.14.1 slim trial
   Load after existing crm.js. Presentation only, no write requests. */
(() => {
  'use strict';
  if (typeof renderV2Dashboard !== 'function' || typeof dashboardTabs !== 'function' ||
      typeof rawApi !== 'function' || typeof canDailyEntry !== 'function') {
    console.warn('Magnetic Glass: compatible UI.13 CRM required.'); return;
  }
  if (document.documentElement.classList.contains('mlg-enabled')) return;
  document.documentElement.classList.add('mlg-enabled','hv-enabled');
  const glyphs = {
    Overview: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    Campaigns: 'M3 9v6l13 5V4L3 9zM7 16l2 5h3l-2-4M19 8l3-2M19 16l3 2',
    Projects: 'M12 3 2 8l10 5 10-5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
    Customers: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M9.5 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 4a4 4 0 0 1 0 7M21 21v-2a4 4 0 0 0-4-4',
    Payments: 'M3 6h18v14H3zM3 10h18M15 15h3',
    Team: 'M16 21v-2a4 4 0 0 0-4-4h-1a4 4 0 0 0-4 4v2M11.5 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 7a3 3 0 0 0 0 6M20 7a3 3 0 0 1 0 6M2 21v-2a3 3 0 0 1 3-3M22 21v-2a3 3 0 0 0-3-3'
  };
  function icon(label) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    for (const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.6','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'})) svg.setAttribute(k,v);
    const path = document.createElementNS(ns,'path'); path.setAttribute('d',glyphs[label] || glyphs.Overview); svg.append(path); return svg;
  }
  const originalTabs = dashboardTabs;
  dashboardTabs = function(root) {
    originalTabs(root);
    const nav = root.querySelector('.ref-tabs'); if (!nav) return;
    nav.classList.add('mlg-tabs');
    const buttons = [...nav.querySelectorAll('button')];
    if (!buttons.length) return;
    const selected = buttons.find(b => b.getAttribute('aria-current') === 'page') || buttons[0];
    const pill = el('span','','mlg-pill'); pill.setAttribute('aria-hidden','true'); nav.prepend(pill);
    const viewport=$('workspaceContent'),listeners=new AbortController();
    const options={signal:listeners.signal};
    const hover=matchMedia('(hover:hover) and (pointer:fine)');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    let target=selected,painted=null,frame=0,scrollTimer=0,lastSize='',lastPosition='';
    let pointerX,pointerY,pointerTargeted=false;
    function paint(){
      frame=0;
      if(!nav.isConnected||!nav.clientWidth)return;
      const outer=nav.getBoundingClientRect(),inner=target.getBoundingClientRect();
      const size=inner.width+'|'+inner.height;
      const x=Math.round(inner.left-outer.left-nav.clientLeft+nav.scrollLeft);
      const y=Math.round(inner.top-outer.top-nav.clientTop+nav.scrollTop);
      if(painted!==target){
        painted?.classList.remove('mlg-pill-target');
        target.classList.add('mlg-pill-target');
        painted=target;
      }
      if(size!==lastSize){pill.style.width=inner.width+'px';pill.style.height=inner.height+'px';lastSize=size;}
      const position=x+'|'+y;
      if(position!==lastPosition){pill.style.transform='translate3d('+x+'px,'+y+'px,0)';lastPosition=position;}
      pill.classList.add('mlg-pill-ready');
    }
    function move(button=target){
      target=button;
      if(!frame)frame=requestAnimationFrame(paint);
    }
    for(const button of buttons){
      const label=button.textContent.trim();
      button.replaceChildren(icon(label),el('span',label));
    }
    nav.addEventListener('focusin',event=>{
      const button=event.target.closest('button');
      if(buttons.includes(button)){pointerTargeted=false;move(button);}
    },options);
    nav.addEventListener('focusout',event=>{if(!nav.contains(event.relatedTarget))move(selected);},options);
    nav.addEventListener('pointermove',event=>{
      if(!hover.matches||reduced.matches||event.pointerType!=='mouse'||event.buttons||nav.classList.contains('mlg-pill-scroll-lock'))return;
      const {clientX:x,clientY:y}=event;
      if(x===pointerX&&y===pointerY)return;
      pointerX=x;pointerY=y;
      const button=event.target.closest('button');
      if(buttons.includes(button)&&button!==target&&!button.disabled){pointerTargeted=true;move(button);}
    },{...options,passive:true});
    nav.addEventListener('pointerleave',()=>{if(pointerTargeted){pointerTargeted=false;move(selected);}},options);
    viewport.addEventListener('scroll',()=>{
      if(!hover.matches||navCurrent?.key!=='dashboard')return;
      if(pointerTargeted&&target!==selected){
        nav.classList.add('mlg-pill-scroll-lock');
        move(selected);
      }
      if(!nav.classList.contains('mlg-pill-scroll-lock'))return;
      clearTimeout(scrollTimer);
      scrollTimer=setTimeout(()=>nav.classList.remove('mlg-pill-scroll-lock'),120);
    },{...options,passive:true});
    const resize=new ResizeObserver(()=>move());
    resize.observe(nav);
    stopDashboardTabs=()=>{
      listeners.abort();resize.disconnect();cancelAnimationFrame(frame);clearTimeout(scrollTimer);
      stopDashboardTabs=()=>{};
    };
    move(selected);
  };
  // Keep all original role menus, filters, payment calculations and callbacks.
  // Add deadline from the same read endpoint as openDailyEntry(), without calling its renderer.
  const originalDashboard = renderV2Dashboard;
  renderV2Dashboard = async function(...args) {
    const actor = me, ctx = accountView, mode = auditMode;
    const job = originalDashboard.apply(this,args);
    const controller=dashboardPreview,frame=navCurrent;
    const root = $('dashboardBody');
    const top = root.querySelector('.ref-top');
    const valid = () => !!actor && me===actor && accountView===ctx && auditMode===mode && top?.isConnected && navCurrent===frame && dashboardPreview===controller && !controller?.signal.aborted;
    if (!top || !canDailyEntry()) return job;
    const deadlineJob = rawApi('daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0},...(ctx?{targetId:ctx.user.id}:{})},controller?.signal).then(data=>({data}),error=>({error}));
    await job;
    if (!valid()) return;
    const hero = top.querySelector('.dashboard-payments');
    if (!hero) return; // Preserve original errors/partial totals.
    const card = el('button','','d-panel d-violet dashboard-deadline da1573-deadline'); card.type='button';
    card.append(el('span','Daily Lead Entry Deadline','d-title da1573-overview-label'));
    const value = el('strong','Loading…','d-value da1573-overview-value');
    const note = el('span','IST · Daily monitoring','d-label da1573-overview-meta'); card.append(value,note);
    card.addEventListener('click',() => runRead(() => openDailyEntry(),card));
    top.append(card);
    // Let navigation finish while the deadline read completes independently.
    const updateDeadline=async (request,signal)=>{
      const deadlineCurrent=()=>!!actor&&me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame&&top.isConnected&&card.isConnected&&dashboardPreview?.signal===signal&&!signal?.aborted;
      try {
        const deadlineResult = await request;
        if(deadlineResult.error)throw deadlineResult.error;
        const {result:d} = deadlineResult.data;
        if (!deadlineCurrent()) return;
        const due = d?.today_due_at || (d?.date===d?.today ? d?.due_at : null);
        const date = due ? new Date(due) : null;
        value.textContent = date && Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:true}).format(date).toUpperCase() : 'Not active';
        note.textContent = d?.today ? `IST · ${d.today}` : 'IST · Daily monitoring';
      } catch (_) { if(deadlineCurrent()) {value.textContent='Unavailable';note.textContent='Open monitoring to retry';} }
      finally{if(deadlineCurrent()&&frame.dashboardSnapshot)frame.dashboardSnapshot.deadlineReady=true;}
    };
    if(frame.dashboardSnapshot)frame.dashboardSnapshot.resumeDeadline=signal=>{const request=rawApi('daily_entry',{op:'read',data:{date:'',search:'',status:'all',developer_id:'',offset:0},...(ctx?{targetId:ctx.user.id}:{})},signal).then(data=>({data}),error=>({error}));void updateDeadline(request,signal);};
    void updateDeadline(deadlineJob,controller?.signal);
  };
  // UI.14.9: no full panel fade/slide. Keep magnetic pill animation only.
})();

/* Fixed-size feedback for user scrolls, independent of pane size and route motion. */
if(document.querySelector('link[href^="./crm-glass-theme.css"]')){
 const finePointer=matchMedia('(pointer:fine)');
 const thumb=el('span','','crm-scroll-indicator');
 thumb.hidden=true;
 thumb.setAttribute('aria-hidden','true');
 document.body.append(thumb);
 let hideTimer=0, paint=0, intendedPane=null, intentUntil=0;
 const hide=()=>{
  intendedPane=null;
  thumb.hidden=true;
  clearTimeout(hideTimer);
 };
 resetScrollFeedback=()=>{
  cancelAnimationFrame(paint);
  paint=0;
  hide();
 };
 const observedPanes=new WeakSet();
 const bindPane=(pane,isRail=false)=>{
  if(!pane||observedPanes.has(pane))return;
  observedPanes.add(pane);
  let cachedBounds=null,cachedRange=0;
  const measurePane=()=>{cachedBounds=pane.getBoundingClientRect();cachedRange=pane.scrollHeight-pane.clientHeight;};
  const ro=!isRail&&typeof ResizeObserver==='function'?new ResizeObserver(measurePane):null;
  ro?.observe(pane);
  const markIntent=()=>{
   if(!finePointer.matches)return;
   intendedPane=pane;
   intentUntil=performance.now()+700;
   measurePane();
  };
  pane.addEventListener('wheel',markIntent,{passive:true});
  pane.addEventListener('keydown',event=>{
   if(!event.defaultPrevented&&event.target===pane
    &&['ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' '].includes(event.key))markIntent();
  });
  pane.addEventListener('scroll',()=>{
   if(paint||pane!==intendedPane||performance.now()>intentUntil||pending||navRestoring
    )return;
   paint=requestAnimationFrame(()=>{
    paint=0;
    if(pane!==intendedPane||pending||navRestoring)return;
    if(isRail&&!pane.isConnected){hide();return;}
    if(isRail||!cachedBounds)measurePane();
    const bounds=cachedBounds,range=cachedRange;
    if(range<1||bounds.height<26){hide();return;}
    const fraction=Math.max(0,Math.min(1,pane.scrollTop/range));
    const top=bounds.top+2+(bounds.height-26)*fraction;
    thumb.style.transform='translate3d('+Math.round(bounds.right-3)+'px,'+Math.round(top)+'px,0)';
    thumb.hidden=false;
    clearTimeout(hideTimer);
    hideTimer=setTimeout(hide,450);
   });
  },{passive:true});
 };
 for(const pane of [$('workspaceContent'),$('menu')])bindPane(pane);
 r540BindRailScroll=pane=>bindPane(pane,true);
 if(r539Rail)r540BindRailScroll(r539Rail);
}

// UI.15.9.0 — explicit refresh of the current route, no navigation or writes.
function da90VisiblePanel(){return $('workspaceContent').querySelector(':scope > .panel:not([hidden])');}
function da90Value(control){return control.matches('input[type=checkbox],input[type=radio]')?control.checked:control.value;}
function da90HasDraft(frame,panel){
 for(const c of panel.querySelectorAll('form input,form select,form textarea')){
  if(c.disabled||c.readOnly||c.type==='hidden')continue;
  if(c.type==='file'){if(c.files?.length)return true;continue;}
  if(c.type==='password'&&c.value)return true;
  const before=frame.da89Controls?.get(c);
  if(before!==undefined&&da90Value(c)!==before)return true;
  if(before===undefined&&c.matches('input:not([type=checkbox]):not([type=radio]),textarea')&&c.value!==c.defaultValue)return true;
 }
 return false;
}
function da90CanRefresh(frame,panel,checkDraft=true){
 return !!(me&&frame&&panel&&navCurrent===frame&&typeof frame.restore==='function'&&!pending&&!document.hidden
  &&!$('workspace').hidden&&!document.body.classList.contains('mobile-menu-open')
  &&$('dockAccountActions').hidden&&$('globalResults').hidden
  &&!['reset','change','view-password'].includes(frame.key)&&(!checkDraft||!da90HasDraft(frame,panel)));
}
async function da90RefreshCurrent(frame){
 if(!frame||navCurrent!==frame||!me)return;
 // Refresh current view only; other retained screens stay in RAM.
 da89Clear();da88Clear();dashboardRevision++;
 frame.da90ReadGeneration=-1;frame.da89Bad=false;frame.da89Ready=false;
 stopDashboardPreview();leadSummaryRequest?.abort();
 const signal=readNavigation?.signal;
 if(frame.key==='dashboard')frame.dashboardSnapshot=null;
 await frame.restore();
 if(frame.key==='dashboard'&&navCurrent===frame&&frame.da90DashboardTask){
  const preview=dashboardPreview;
  const abort=()=>{if(dashboardPreview===preview)stopDashboardPreview();};
  signal?.addEventListener('abort',abort,{once:true});
  try{await frame.da90DashboardTask;}
  finally{signal?.removeEventListener('abort',abort);}
 }
 signal?.throwIfAborted();
}
function da90PullOffset(dx,dy){return dy>0&&dy>Math.abs(dx)*1.25?Math.min(76,dy*.52):0;}
function da90InstallPull(){
 const viewport=$('workspaceContent');
 const ring=document.createElement('div');ring.id='da90-refresh-indicator';ring.hidden=true;
 ring.setAttribute('role','status');ring.setAttribute('aria-label','Refreshing page');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d','M20 11a8 8 0 1 0-2.2 6.2M20 4v7h-7');
 path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','2.4');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');
 svg.append(path);ring.append(svg);document.body.append(ring);
 let gesture=null,refreshing=false,settle=0;
 function resetVisual(panel,immediate=false){
  clearTimeout(settle);
  if(panel){delete panel.dataset.da90Dragging;panel.style.setProperty('--da90-offset','0px');}
  ring.hidden=true;delete ring.dataset.armed;delete ring.dataset.refreshing;
  const clean=()=>{panel?.classList.remove('da90-pulling');panel?.style.removeProperty('--da90-offset');};
  if(immediate)clean();else settle=setTimeout(clean,180);
 }
 function cancel(immediate=false){
  if(!gesture)return;const panel=gesture.panel;gesture=null;resetVisual(panel,immediate);
 }
 function show(g,offset){
  g.panel.classList.add('da90-pulling');g.panel.dataset.da90Dragging='true';
  g.panel.style.setProperty('--da90-offset',offset+'px');
  ring.style.left=g.left+'px';ring.style.top=(g.top+Math.min(38,offset*.6))+'px';
  ring.style.setProperty('--da90-opacity',String(Math.min(1,offset/40)));
  ring.style.setProperty('--da90-angle',Math.round(offset*5)+'deg');
  ring.dataset.armed=String(offset>=56);ring.hidden=false;
 }
 viewport.addEventListener('touchstart',e=>{
  if(e.touches.length!==1){cancel(true);return;}
  if(refreshing||viewport.scrollTop>1)return;
  const panel=da90VisiblePanel(),frame=navCurrent;
  if(!da90CanRefresh(frame,panel)||!panel.contains(e.target)||e.target.closest('input,textarea,select,[contenteditable=true]'))return;
  for(let node=e.target;node&&node!==viewport;node=node.parentElement){
   if(node.scrollTop>1&&node.scrollHeight>node.clientHeight+2)return;
  }
  clearTimeout(settle);
  if(panel.classList.contains('da90-pulling'))resetVisual(panel,true);
  const t=e.touches[0],rect=viewport.getBoundingClientRect(),pr=panel.getBoundingClientRect();
  gesture={frame,panel,id:t.identifier,x:t.clientX,y:t.clientY,left:rect.left+rect.width/2,top:Math.max(rect.top,pr.top)+4,offset:0,locked:false};
 },{passive:true});
 viewport.addEventListener('touchmove',e=>{
  const g=gesture;if(!g)return;
  if(e.touches.length!==1||!da90CanRefresh(g.frame,g.panel,false)){cancel(true);return;}
  const t=e.touches[0];if(t.identifier!==g.id){cancel(true);return;}
  const dx=t.clientX-g.x,dy=t.clientY-g.y;
  if(!g.locked){
   if(Math.abs(dx)<9&&Math.abs(dy)<9)return;
   if(viewport.scrollTop>1||dy<=0||dy<=Math.abs(dx)*1.25||!e.cancelable){cancel(true);return;}
   g.locked=true;
  }
  if(!e.cancelable){cancel(true);return;}
  e.preventDefault();
  g.offset=da90PullOffset(dx,dy);
  show(g,g.offset);
 },{passive:false});
 viewport.addEventListener('touchend',e=>{
  const g=gesture;if(!g)return;gesture=null;
  if(g.locked&&e.cancelable)e.preventDefault();
  if(!g.locked||g.offset<56||!da90CanRefresh(g.frame,g.panel)){resetVisual(g.panel);return;}
  refreshing=true;
  delete g.panel.dataset.da90Dragging;g.panel.style.setProperty('--da90-offset','48px');
  ring.dataset.refreshing='true';ring.dataset.armed='true';ring.style.top=(g.top+22)+'px';ring.style.setProperty('--da90-angle','0deg');
  void (async()=>{
   try{await runRead(()=>da90RefreshCurrent(g.frame));}
   finally{refreshing=false;resetVisual(g.panel,navCurrent!==g.frame);}
  })();
 },{passive:false});
 viewport.addEventListener('touchcancel',()=>cancel(true),{passive:true});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)cancel(true);});
 window.addEventListener('resize',()=>cancel(true),{passive:true});
}
da90InstallPull();
if(window.daR4Panel){
 window.daR4Panel.configure({
  api,
  getUser:()=>me?{...me,auditMode:auditMode===true}:null,
  enterRoute:(key,restore)=>navEnter(key,restore),
  showCore:()=>show('core'),
  getCoreBody:()=>$('coreBody'),
  showMessage:text=>msg(text),
  clearReadCaches:()=>{da88Clear();da89Clear();dashboardRevision++;},
  openProjectById:id=>openDetail(id,true,'overview'),
  openPaymentHistory:search=>{viewState={view:'payment',label:'Payment History',kind:null,offset:0,search:search||''};void drawList(true);}
 });
}

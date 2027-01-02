/* V118 — real support and monitoring over session-authorized R7 RPC.
   No browser-side permissions are relied upon for server access. */
const r7ReadOps=['catalog','tickets','detail','notifications','counts','monitor','performance','campaign_metrics'];
let r7PollTimer=null,r7PollScope=null,r7Unread=null,r7PollController=null;
let r7LastActivity=Date.now();
function r7CanWrite(){return !!me&&!auditMode&&!accountView&&!me.mustChangePassword;}
function r7Role(){return me?.roles.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')?'ADMIN':me?.roles.includes('RM')?'RM':me?.roles.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV')?'DEV':'CUSTOMER';}
async function r7Api(op,data={}){
 const ctx=accountView,actor=me,mode=auditMode;
 if(!actor||actor.mustChangePassword)throw Error('Sign in first');
 const read=r7ReadOps.includes(op);
 if(!read&&!r7CanWrite())throw Error('Read-only workspace');
 const body={op,data,...(ctx?{targetId:ctx.user.id}:{})};
 // R7 foreground reads do not evict all other screen caches on a support-only error.
 // Keep the existing write pipeline, invalidation and read-only guards unchanged.
 let result;
 if(!read){({result}=await rawApi('r7_support',body));}
 else{
  if(typeof daSwrWarming!=='undefined'&&daSwrWarming)await daSwrWarming;
  const da88Read=op!=='counts'&&typeof da88Ticket==='function'?da88Ticket('r7_support',body):null;
  const da88Cached=da88Read&&typeof da88Get==='function'?da88Get(da88Read):null;
  if(da88Cached!==null){
   if(actor!==me||ctx!==accountView||mode!==auditMode)throw Error('Workspace changed. Reopen this view.');
   return da88Cached;
  }
  const outer=readNavigation?.signal,controller=new AbortController();
  const abort=()=>controller.abort(outer?.reason);
  if(outer?.aborted)abort();else outer?.addEventListener('abort',abort,{once:true});
  const timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const opts={method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'r7_support',...body}),credentials:'same-origin',cache:'no-store',signal:controller.signal};
   const {r:response,data:payload}=typeof daR11ReadFetch==='function'?await daR11ReadFetch('/api/crm',opts):await fetch('/api/crm',opts).then(async r=>({r,data:await r.json()}));
   controller.signal.throwIfAborted();
   if(!response.ok){
    if(response.status===401&&actor===me&&ctx===accountView&&mode===auditMode)signedOut();
    throw Object.assign(Error(payload.error||'Request failed'),{status:response.status});
   }
   result=payload.result;
   if(da88Read&&typeof da88Put==='function')da88Put(da88Read,result);
  }catch(e){
   if(controller.signal.aborted&&!outer?.aborted)throw Error('Request timed out. Please try again.');
   throw e;
  }finally{clearTimeout(timeout);outer?.removeEventListener('abort',abort);}
 }
 if(actor!==me||ctx!==accountView||mode!==auditMode)throw Error('Workspace changed. Reopen this view.');
 return result;
}
function r7PausePoll(){
 r7LastActivity=Date.now();
 r7PollController?.abort();
}
function r7StopPoll(){clearTimeout(r7PollTimer);r7PollTimer=null;r7PollScope=null;r7PollController?.abort();r7PollController=null;r7Unread=null;}
function r7PaintBadge(){
 const label=r7Unread===null?'—':String(r7Unread);
 for(const node of document.querySelectorAll('[data-r7-unread]')){
  if(node.textContent!==label)node.textContent=label;
  if(node.classList.contains('r5-bell-count')&&node.hidden!==!r7Unread)node.hidden=!r7Unread;
 }
}
function r7HasVisibleBadge(){
 return [...document.querySelectorAll('[data-r7-unread]')].some(n=>n.isConnected&&!n.parentElement?.closest('[hidden]'));
}
function r7StartPoll(){
 r7StopPoll();
 if(!me||me.mustChangePassword)return;
 const scope={actor:me,ctx:accountView,mode:auditMode};r7PollScope=scope;
 const valid=()=>r7PollScope===scope&&me===scope.actor&&accountView===scope.ctx&&auditMode===scope.mode;
 const schedule=delay=>{if(valid())r7PollTimer=setTimeout(go,delay);};
 const go=async()=>{
  r7PollTimer=null;
  if(!valid())return;
  // Idle-only background requests; never compete with opening a page or editing.
  if(document.hidden||pending||Date.now()-r7LastActivity<8000||Date.now()-r7LastActivity>900000||!r7HasVisibleBadge()){schedule(60000);return;}
  const controller=new AbortController();r7PollController=controller;
  const timeout=setTimeout(()=>controller.abort(),8000);
  try{
   // Intentionally bypass rawApi/navigation/cache state. Authentication still
   // uses the same session-protected server endpoint and scoped RPC.
   const response=await fetch('/api/crm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'r7_support',op:'counts',data:{},...(scope.ctx?{targetId:scope.ctx.user.id}:{})}),credentials:'same-origin',cache:'no-store',signal:controller.signal});
   if(!response.ok)return;
   const d=(await response.json()).result;
   if(valid()&&!controller.signal.aborted&&Number.isSafeInteger(d?.unread)&&d.unread>=0&&d.unread!==r7Unread){r7Unread=d.unread;r7PaintBadge();}
  }catch{/* A failed background badge request cannot disrupt the current page. */}
  finally{
   clearTimeout(timeout);
   if(r7PollController===controller)r7PollController=null;
   schedule(60000);
  }
 };
 schedule(15000);
}
for(const event of ['pointerdown','keydown','wheel','touchmove'])document.addEventListener(event,r7PausePoll,{passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)r7PausePoll();});
function r7CustomerBell(slot){
 const bell=readButton('In-app Notifications',()=>r7Notifications());bell.className='r5-bell-btn';bell.setAttribute('aria-label','In-app Notifications');
 const icon=window.daReferenceIcons?.create('bell')||uiIcon('r7-bell','v116-icon'),badge=el('span',r7Unread===null?'':String(r7Unread),'r5-bell-count');
 badge.dataset.r7Unread='1';badge.hidden=!r7Unread;bell.replaceChildren(icon,badge);slot.replaceChildren(bell);
}
function r7DashboardCard(root){
 if(!me||me.mustChangePassword)return;
 const bar=el('div','','r7-board r7-dash-shortcut'),a=readButton('Notifications',()=>r7Notifications()),n=el('strong',r7Unread===null?'—':String(r7Unread),'r7-badge');n.dataset.r7Unread='1';
 a.replaceChildren(uiIcon('r7-bell','v116-icon'),el('span','Notifications'),n);bar.append(a,readButton('Customer Support',()=>r7Tickets()));root.append(bar);
}
function r7Root(key,restore,title,tone='blue'){
 navEnter(key,restore);show('core');r3fReadyRead();
 const root=$('coreBody'),page=el('section','','r7-board'),hero=el('h1',title,'r7-hero');hero.dataset.tone=tone;
 page.append(hero);replaceTableContent(root,page);return page;
}
function r7Kpis(parent,items){
 const grid=el('div','','r7-kpis');
 for(const [name,value,tone] of items){const item=el('div','','r7-kpi');item.dataset.tone=tone||'blue';item.append(el('small',name),el('strong',value==null?'—':String(value)));grid.append(item);}parent.append(grid);
}
function r7Tabs(parent,items,selected,choose){
 const bar=el('div','','r7-tabs');
 for(const [key,label] of items){const b=readButton(label,()=>choose(key));b.setAttribute('aria-pressed',String(key===selected));bar.append(b);}parent.append(bar);
}
function r7Card(parent,title,sub,tone='blue'){
 const card=el('article','','r7-record'),header=el('div','','r7-record-head');header.dataset.tone=tone;
 header.append(el('h2',title),el('p',sub||''));card.append(header);parent.append(card);return card;
}
function r7Pairs(parent,items){
 const grid=el('div','','r7-pairs');
 for(const [label,value] of items){const item=el('div','','r7-pair');item.append(el('span',label),el('strong',value==null||value===''?'—':String(value)));grid.append(item);}parent.append(grid);
}
function r7Pager(parent,offset,length,go){
 if(!offset&&length<50)return;const row=el('div','','actions r7-pager');
 if(offset)row.append(readButton('Previous',()=>go(Math.max(0,offset-50))));
 if(length===50)row.append(readButton('Next',()=>go(offset+50)));parent.append(row);
}
const r7Status={OPEN:'Open',IN_PROGRESS:'In Progress',RESOLVED:'Resolved — confirmation pending',CLOSED:'Closed'};
const r7Tone={OPEN:'blue',IN_PROGRESS:'gold',RESOLVED:'green',CLOSED:'slate'};
function r7NoticeKind(n){
 const text=String(n.title||'').toLowerCase();
 if(n.key?.startsWith('pay:')||/payment|invoice/.test(text))return /overdue|late/.test(text)?['red','wallet']:['gold','wallet'];
 if(n.ticket_id||/ticket|query|support/.test(text))return ['violet','ui15-phone'];
 if(/meeting|zoom/.test(text)||String(n.body||'').includes('Zoom meeting'))return ['blue','▣'];
 if(/resolved|completed/.test(text))return ['green','✓'];
 return ['teal','r7-bell'];
}
function r7NoticeSplit(rows){return {unread:rows.filter(n=>!n.read_at),read:rows.filter(n=>!!n.read_at)};}
async function r7Notifications(offset=0){
 // The current RPC orders unread first. Both lists use the authorized server rows,
 // never a browser-only read flag. History is fetched only when requested.
 const d=await r7Api('notifications',{offset:0}),page=r7Root('r7-notifications',()=>r7Notifications(),'Notifications','slate');
 page.classList.add('r7-premium');
 const heading=page.querySelector('.r7-hero'),count=el('small','','r7-premium-count');
 heading.append(count);const top=el('div','','r7-premium-top'),unread=el('div','','r7-premium-list'),history=el('details','','r7-premium-history');
 const historyHead=el('summary','Notification History'),historyBody=el('div','','r7-premium-list');history.append(historyHead,historyBody);
 const status=el('p','','r7-premium-status');status.setAttribute('aria-live','polite');status.hidden=true;
 const actor=me,ctx=accountView,mode=auditMode,frame=navCurrent;
 const active=()=>page.isConnected&&me===actor&&accountView===ctx&&auditMode===mode&&navCurrent===frame;
 let countValue=Number(d.unread)||0,rows=r7NoticeSplit(d.rows).unread,historyRows=[],historyOffset=0,historyDone=false,historyBusy=false,historyGeneration=0,marking=false;
 const expanded=new Set(),recentReads=new Map();
 function say(message){status.textContent=message;status.hidden=!message;}
 function setCount(n){countValue=Math.max(0,Number(n)||0);r7Unread=countValue;r7PaintBadge();count.textContent=countValue+' unread notification'+(countValue===1?'':'s');if(all)all.disabled=marking||countValue===0;}
 const all=r7CanWrite()?button('Mark all as read',markAll):null;
 if(all){all.classList.add('r7-premium-mark-all');top.append(all);}
 const refresh=readButton('Refresh notifications',async()=>{await refreshUnread();if(history.open)await loadHistory(true);});refresh.classList.add('r7-premium-refresh');top.append(refresh);
 page.append(top,status,unread,history);
 if(!ctx&&!mode)globalThis.daR61Push?.mount(page,actor.id,active);
 function card(n,read){
  const [tone,icon]=r7NoticeKind(n),item=el('details','','r7-premium-card');item.dataset.tone=tone;item.open=expanded.has(n.key);item.addEventListener('toggle',()=>{if(item.open)expanded.add(n.key);else expanded.delete(n.key);});
  const summary=el('summary','','r7-premium-summary'),mark=uiIcon(icon,'r7-premium-icon'),copy=el('span','','r7-premium-copy'),title=el('strong',n.title),time=el('small',n.due_on?'Due: '+n.due_on:stamp(n.created_at)),preview=el('span',n.body,'r7-premium-preview');
  copy.append(title,time,preview);summary.append(mark,copy);if(!read)summary.append(el('span','','r7-premium-dot'));summary.append(uiIcon('ap2-chevron','r7-premium-chevron'));item.append(summary);
  const content=el('div','','r7-premium-content');content.append(el('p',n.body));const actions=el('div','','r7-premium-actions');
  if(n.body==='Open Meeting Link Management to join this Zoom meeting.'&&canOpenMeetingLinks())actions.append(readButton('Open Meeting',openMeetingLinks));
  if(n.ticket_id)actions.append(readButton('Open Ticket',()=>r7Ticket(n.ticket_id)));
  if(n.key.startsWith('pay:')&&!accountView)actions.append(readButton('Payment History',()=>r7Role()==='ADMIN'||r7Role()==='RM'?v117Open('Payments & Billing','Payment History','Payment History'):openCore('scoped_payment','Payment History',null,true)));
  if(!read&&r7CanWrite())actions.append(button('Mark as read',async()=>{if(marking)return;marking=true;setCount(countValue);try{await r7Api('mark_read',{key:n.key});if(!active())return;moveRead(n);await refreshUnread();if(history.open)await loadHistory(true);}finally{marking=false;if(active())setCount(countValue);}}));
  if(actions.childElementCount)content.append(actions);item.append(content);return item;
 }
 function renderUnread(){unread.replaceChildren(...rows.map(n=>card(n,false)));if(!rows.length)unread.append(el('p',countValue?'Unread notifications not loaded. Refresh to retry.':'You’re all caught up.','r7-premium-empty'));if(rows.length<countValue)unread.append(readButton('Load more notifications',async()=>{const next=await r7Api('notifications',{offset:rows.length});if(!active())return;if(Number(next.unread)!==countValue){await refreshUnread();return;}const seen=new Set(rows.map(n=>n.key));rows.push(...r7NoticeSplit(next.rows).unread.filter(n=>!seen.has(n.key)));renderUnread();}));}
 function renderHistory(){historyBody.replaceChildren(...historyRows.map(n=>card(n,true)));if(!historyRows.length&&historyDone)historyBody.append(el('p','No read notifications.','r7-premium-empty'));if(!historyDone)historyBody.append(readButton('Load more history',()=>loadHistory()));}
 function moveRead(n,paint=true){rows=rows.filter(x=>x.key!==n.key);const saved={...n,read_at:new Date().toISOString()};recentReads.set(n.key,saved);if(!historyRows.some(x=>x.key===n.key))historyRows.unshift(saved);expanded.delete(n.key);historyGeneration++;historyOffset=0;historyDone=false;setCount(countValue-1);if(paint){renderUnread();if(history.open)renderHistory();}}
 async function refreshUnread(){try{const latest=await r7Api('notifications',{offset:0});if(!active())return;rows=r7NoticeSplit(latest.rows).unread;setCount(latest.unread);renderUnread();}catch(e){if(active())say('Read status saved where confirmed. Refresh to check the latest notifications.');}}
 async function loadHistory(reset=false){
  if(historyBusy||!active())return;historyBusy=true;const token=historyGeneration;
  try{
   if(reset){historyRows=[...recentReads.values()].reverse();historyOffset=0;historyDone=false;}
   let result=await r7Api('notifications',{offset:countValue+historyOffset});
   if(!active()||token!==historyGeneration)return;
   if(Number(result.unread)!==countValue){await refreshUnread();historyRows=[...recentReads.values()].reverse();historyOffset=0;result=await r7Api('notifications',{offset:countValue});if(!active()||token!==historyGeneration)return;if(Number(result.unread)!==countValue){say('Notifications changed. Reopen history to retry.');return;}}
   const seen=new Set(historyRows.map(n=>n.key));const read=r7NoticeSplit(result.rows).read;
   historyRows.push(...read.filter(n=>!seen.has(n.key)));historyOffset+=result.rows.length;historyDone=result.rows.length<50;renderHistory();
  }catch(e){if(active())say('History unavailable. Close and reopen to retry.');}
  finally{historyBusy=false;}
 }
 async function markAll(){
  if(marking||!countValue||!r7CanWrite())return;marking=true;setCount(countValue);let marked=0;
  try{
   const keys=new Map();const total=countValue;
   for(let pos=0;pos<total;pos+=50){const batch=await r7Api('notifications',{offset:pos});if(!active())return;for(const n of r7NoticeSplit(batch.rows).unread)keys.set(n.key,n);if(batch.rows.length<50)break;}
   for(const n of keys.values()){await r7Api('mark_read',{key:n.key});if(!active())return;marked++;moveRead(n,false);say('Marked '+marked+' of '+keys.size+' as read.');}
   say('Marked '+marked+' notifications as read.');
  }catch(e){if(active())say('Marked '+marked+' notifications. Remaining alerts can be retried.');throw e;}
  finally{marking=false;if(active()){renderUnread();if(history.open)renderHistory();await refreshUnread();setCount(countValue);if(history.open)await loadHistory(true);}}
 }
 history.addEventListener('toggle',()=>{if(history.open)void loadHistory(true);});
 setCount(countValue);renderUnread();
}
async function r7Tickets(state={kind:'all',status:'all',search:'',offset:0}){
 state={kind:'all',status:'all',search:'',offset:0,...state};
 const snap={...state},d=await r7Api('tickets',state),page=r7Root('r7-tickets',()=>r7Tickets(snap),'Customer Support','blue');
 r7Tabs(page,[['all','All'],['TICKET','Tickets'],['QUERY','Queries']],state.kind,kind=>r7Tickets({...state,kind,offset:0}));
 if(r7CanWrite()){const row=el('div','','actions');row.append(readButton('Raise Ticket',()=>r7Create('TICKET')),readButton('Ask Query',()=>r7Create('QUERY')));page.append(row);}
 form(page,[['search','Search customer / subject',state.search,{max:200}],['status','Status',state.status,{options:[['all','All'],...Object.entries(r7Status)]}]],'Apply filters',v=>r7Tickets({...state,...v,offset:0}),true);
 for(const t of d){
  const card=r7Card(page,t.subject,t.customer+' · '+(t.service||'General'),r7Tone[t.status]);
  r7Pairs(card,[['Status',r7Status[t.status]],['Resolution date',t.due_on],['Reschedules',t.reschedules]]);
  card.append(readButton('Open '+(t.kind==='QUERY'?'Query':'Ticket'),()=>r7Ticket(t.id)));
 }
 if(!d.length)page.append(el('p','No matching tickets or queries.','muted'));
 r7Pager(page,state.offset,d.length,offset=>r7Tickets({...state,offset}));
}
async function r7Create(kind,state={search:'',offset:0},chosen=null){
 if(!r7CanWrite())throw Error('Read-only workspace');
 const rows=await r7Api('catalog',state),page=r7Root('r7-create:'+kind,()=>r7Create(kind,state,chosen),kind==='TICKET'?'Raise Ticket':'Ask Query','blue');
 form(page,[['search','Find customer',state.search,{max:200}]],'Search',v=>r7Create(kind,{search:v.search,offset:0}),true);
 if(!chosen){
  for(const c of rows){const card=r7Card(page,c.display_name,c.business_name,'blue');card.append(readButton('Select customer',()=>r7Create(kind,state,c)));}
  if(!rows.length)page.append(el('p','No authorized customers found.','muted'));
  r7Pager(page,state.offset,rows.length,offset=>r7Create(kind,{...state,offset}));return;
 }
 const card=r7Card(page,chosen.display_name,chosen.business_name);
 page.append(readButton('Change customer',()=>r7Create(kind,state,null)));
 const serviceOptions=chosen.services.map(s=>[s.id,s.label]);
 if(kind==='QUERY'&&r7Role()!=='DEV')serviceOptions.unshift(['','General query']);
 if(!serviceOptions.length){card.append(el('p','No eligible service found. Use a general query or contact Admin.','muted'));return;}
 const requestKey=crypto.randomUUID();
 form(card,[['service_id','Service',serviceOptions[0][0],{options:serviceOptions}],['subject','Subject','',{required:true,max:160}],['description','Description','',{required:true,max:2000,multiline:true}],['attachment_url','Evidence link (optional, HTTPS)','',{type:'url',max:1000}]],kind==='TICKET'?'Raise Ticket':'Ask Query',async v=>{
  const d=await r7Api('create',{customer_id:chosen.id,service_id:v.service_id||null,kind,subject:v.subject,description:v.description,attachment_url:v.attachment_url||null,request_key:requestKey});
  await navParent(()=>r7Tickets());await r7Ticket(d.id);
 });
}
async function r7Ticket(id){
 const d=await r7Api('detail',{ticket_id:id}),t=d.ticket,page=r7Root('r7-ticket:'+id,()=>r7Ticket(id),t.kind==='QUERY'?'Query Details':'Ticket Details','blue');
 const card=r7Card(page,t.subject,d.customer+' · '+(d.service||'General'),r7Tone[t.status]);
 card.append(el('p',t.description));
 if(t.attachment_url){try{const url=new URL(t.attachment_url);if(url.protocol==='https:'&&!url.username&&!url.password){const a=el('a','Open evidence link');a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';card.append(a);}}catch{}}
 r7Pairs(card,[['Status',r7Status[t.status]],['Resolution date',t.due_on],['Original resolution date',t.first_due_on],['Reschedules',t.reschedules],['Responsible RM',d.rm],['Assigned Developer',d.developer]]);
 if(t.reschedules>=2)card.append(el('p','Repeated Reschedule — Admin and Super Admin alerted.','r7-alert'));
 if(r7CanWrite()&&t.status!=='CLOSED'){
  const version=t.version,send=async(action,v)=>{
   await r7Api('update',{ticket_id:id,version,action,message:v.message,...(v.due_on?{due_on:v.due_on}:{})});
   await r7Ticket(id);
  };
  const actionForm=(label,action,fields)=>{const outer=el('details','','r7-action');outer.append(el('summary',label));const f=form(outer,fields,label,v=>send(action,v));const due=f.elements.namedItem('due_on');if(due){due.min=action==='reschedule'&&t.due_on>=istDate()?new Date(new Date(t.due_on+'T00:00:00Z').getTime()+86400000).toISOString().slice(0,10):istDate();due.value=due.min;}page.append(outer);};
  const reason=[['message','Details / reason (shared with customer and assigned team)','',{multiline:true,required:true,max:2000}]];
  if(r7Role()!=='CUSTOMER'&&['OPEN','IN_PROGRESS'].includes(t.status)){
   const label=t.due_on?'Reschedule':'Set Resolution Date';
   actionForm(label,t.due_on?'reschedule':'set_date',[['due_on','Resolution date',t.due_on||istDate(),{type:'date',required:true,min:istDate()}],...reason]);
   actionForm('Resolve','resolve',reason);
  }
  if(r7Role()==='CUSTOMER'&&t.status==='RESOLVED'){
   actionForm('Confirm Resolution','confirm',reason);actionForm('Reopen Ticket','reopen',reason);
  }
  actionForm('Reply','reply',reason);
 }
 const hist=section(page,'Ticket History');
 for(const e of d.events){const entry=el('div','','r7-history');entry.append(el('strong',({CREATED:'Created',DATE_SET:'Resolution date set',RESCHEDULED:'Rescheduled',RESOLVED:'Resolved',CONFIRMED:'Confirmed',REOPENED:'Reopened',REPLY:'Reply'})[e.type]||e.type),el('small',e.actor+' · '+stamp(e.created_at),'muted'),el('p',e.message));
  if(e.new_due_on&&(e.type==='DATE_SET'||e.type==='RESCHEDULED'))entry.append(el('p',(e.old_due_on?e.old_due_on+' → ':'')+e.new_due_on));hist.append(entry);}
}
async function r7Monitor(type='projects',state={search:'',offset:0}){
 if(type==='payments')return r62UpcomingPayments(type,state);
 state={search:'',offset:0,screen:'overview',...state};
 const d=await r7Api('monitor',state),page=r7Root('r7-monitor:projects'+(state.screen==='records'?':records':''),()=>r7Monitor(type,state),state.screen==='records'?'All service records':'Service Monitoring','blue');
 page.classList.add('r62-service-monitor');
 if(state.screen==='overview'){
  const metrics=el('div','','r36-card r62-service-metrics');
  for(const [label,count,key,tone] of [['Active customers',d.customers,'users-round','green'],['Primary services',d.primary,'layers','blue'],['Major services',d.major,'monitor','navy']]){
   const stat=el('div','','r62-static-metric');stat.append(r36Icon(key,tone),el('strong',String(count??'—')),el('span',label));metrics.append(stat);
  }page.append(metrics,el('h2','Support & attention'));
  const support=el('div','','r36-card');
  for(const [label,count,key,tone] of [['Open tickets',d.open,'clipboard-list','blue'],['Overdue tickets',d.overdue,'triangle-alert','red'],['Management attention',d.escalated,'clock','gold'],...(['ADMIN','RM'].includes(r7Role())?[['Customers without RM',d.unassigned_rm,'users-round','gold']]:[])])support.append(r36Row(key,tone,label,null,el('strong',String(count??'—'))));
  page.append(support,readButton('Customer Support',()=>r7Tickets()),readButton('All service records',()=>r7Monitor(type,{...state,screen:'records',offset:0})));return;
 }
 navCurrent.r53Search={query:state.search,apply:q=>r7Monitor(type,{...state,search:q,offset:0})};
 const list=el('div','','r36-card r62-service-list');
 for(const p of d.rows){const b=p.balance||{},item=el('details','','r62-service-item'),h=el('summary'),copy=el('span','','r62-copy');
  copy.append(el('strong',p.customer),el('small',p.business),r9IdentityServices([p.service]));const label=el('span',p.state||'Unavailable','r64-service-state');label.dataset.state=p.state||'';copy.append(label);
  h.append(window.daServiceIdentity.businessBadge(p.business),copy,approvedIcon('chevron-right'));item.append(h);
  for(const [label,value] of [['Category',p.category],['Billing',p.billing_type],['Live since',b.original_live],['Current service month',b.current_month]])item.append(r36Value(label,value));
  list.append(item);
 }
 if(!d.rows.length)list.append(el('p','No matching services.','muted'));
 page.append(list);r7Pager(page,state.offset,d.rows.length,offset=>r7Monitor(type,{...state,offset}));
}
async function r62UpcomingPayments(type='projects',state={search:'',offset:0}){
 const d=await r7Api('monitor',state),payments=type==='payments',page=r7Root('r7-monitor:'+type,()=>r7Monitor(type,state),payments?'Upcoming Payments':'Project Monitoring',payments?'green':'blue');
 r7Kpis(page,[['Active Customers',d.customers,'green'],['Primary Services',d.primary,'blue'],['Major Services',d.major,'violet'],['Open Tickets',d.open,'blue'],['Overdue Tickets',d.overdue,'red'],['Escalations',d.escalated,'gold']]);
 if(r7Role()==='ADMIN'||r7Role()==='RM')r7Kpis(page,[['Customers without RM',d.unassigned_rm,'gold']]);
 form(page,[['search','Search customer / service',state.search,{max:200}]],'Search',v=>r7Monitor(type,{search:v.search,offset:0}),true);
 for(const p of d.rows){
  const b=p.balance||{},dates=p.payment_dates||[],card=r7Card(page,p.customer,p.business+' · '+p.service,p.state==='ACTIVE'?'green':'slate');
  if(payments){
   r7Pairs(card,[['Agreed fee',money(b.agreed_amount)],['Verified collected',money(b.gross_collected)],['Remaining',money(b.remaining)],['Next due date',b.next_due_date]]);
   for(const period of dates)r7Pairs(card,[['Period due',period.due_date],['Amount due',money(period.remaining)],['Payment Promise',period.promise_date]]);
  }else{
   r7Pairs(card,[['Category',p.category],['Billing',p.billing_type],['Live since',b.original_live],['Current service month',b.current_month]]);
  }
 }
 if(!d.rows.length)page.append(el('p','No matching services.','muted'));
 page.append(el('p','Service-level records from existing billing data; campaign spend and lead metrics remain in Campaign Management.','muted'));
 r7Pager(page,state.offset,d.rows.length,offset=>r7Monitor(type,{...state,offset}));
}
async function r7Performance(role){
 const rows=await r7Api('performance',{role}),page=r7Root('r7-performance:'+role,()=>r7Performance(role),role==='RM'?'RM Performance':'Developer Performance','violet');
 page.append(el('p','Measured ticket resolution against original committed date. No fabricated composite scores; attribution uses the assignee recorded when the ticket was created.','muted'));
 for(const p of rows){
  const rate=p.measured?Math.round(100*p.on_time/p.measured)+'%':'Not enough data';
  const card=r7Card(page,p.full_name,rate+' · '+p.measured+' measured resolutions',p.measured&&p.on_time===p.measured?'green':'blue');
  r7Pairs(card,[['Assigned tickets',p.total],['Pending',p.pending],['Overdue',p.overdue],['Resolved',p.resolved],['On time',p.on_time],['Repeated Reschedules',p.escalations]]);
 }
 if(!rows.length)page.append(el('p','No eligible team members.','muted'));
 if(typeof canDailyEntry==='function'&&canDailyEntry())page.append(readButton(dailyEntryMenu(),()=>openDailyEntry()));
 if(typeof canScoreboard==='function'&&canScoreboard())page.append(readButton('Customer Scoreboard',()=>openScoreboard()),readButton('Follow-up Monitoring',()=>openFollowupMonitor()));
}
async function r7CampaignMetrics(state={month:istDate().slice(0,7),search:'',offset:0}){
 const d=await r7Api('campaign_metrics',state),page=r7Root('r7-campaign-metrics',()=>r7CampaignMetrics(state),'Metrics Overview','blue');
 r7Kpis(page,[['Campaigns',d.count,'blue'],['Reported',d.reported,'green'],['Total Leads',d.leads,'green'],['Actual Spend',d.spend==null?'—':money(d.spend),'violet'],['Confirmed Conversions',d.conversions,'blue']]);
 page.append(el('p','Submitted monthly reports only. Spend available for '+d.spend_coverage+' of '+d.count+' campaigns. Weekly reports are not added to monthly totals.','muted'));
 form(page,[['month','Reporting month',state.month,{type:'month',required:true}],['search','Customer / campaign',state.search,{max:200}]],'Apply filters',v=>r7CampaignMetrics({month:v.month,search:v.search,offset:0}),true);
 for(const c of d.rows){const m=c.metrics||{},card=r7Card(page,c.name,c.customer+' · '+c.platform,c.platform==='GOOGLE'?'gold':'blue');
 r7Pairs(card,[['Current status',c.status],['Live since',c.first_live_at?c.first_live_at.slice(0,10):null],['Current daily budget',money(c.daily_budget)],['Monthly budget',m.budget==null?null:money(m.budget)],['Leads',m.leads],['Actual spend',m.spend==null?null:money(m.spend)],['Conversions',m.conversions],['Impressions',m.impressions],['Clicks',m.clicks],['CPL',m.cpl==null?null:money(m.cpl)]]);
 if(!c.metrics)card.append(el('p','No monthly report submitted.','muted'));}
 if(!d.rows.length)page.append(el('p','No matching campaigns for this month.','muted'));
 r7Pager(page,state.offset,d.rows.length,offset=>r7CampaignMetrics({...state,offset}));
}

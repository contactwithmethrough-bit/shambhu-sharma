/* Read-only live view for customers and management; assigned staff update real evidence. */
function r10Date(value){if(!value)return 'Not recorded';const s=String(value);const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+'T00:00:00+05:30':s);return Number.isNaN(date.getTime())?'Not recorded':new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(date);}
function r10Time(value){if(!value)return 'Not recorded';return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(new Date(value));}
const r10Status={COMPLETED:'Completed',NOT_RECORDED:'Not recorded',DELAYED:'Overdue',IN_PROGRESS:'In progress',PAUSED:'Paused',UPCOMING:'Upcoming'};
const r10WaitLabels={CUSTOMER:'Waiting for customer',CUSTOMER_APPROVAL:'Waiting for customer approval',PLATFORM:'Waiting for platform',PAYMENT:'Waiting for payment'};
async function r10TimelineRequest(op,data,signal,fresh=false){
 if(!r9CanOpen())throw Error('Open your own workspace.');
 const actor=me,mode=auditMode,edit=superEdit();
 const opts={method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'project_checklist',op,data})};
 if(signal&&op==='read')opts.signal=signal;
 const {r:res,data:out}=op==='read'?await daR11ReadFetch('/api/crm',opts,{retain:true,fresh}):await daR11WriteFetch('/api/crm',opts);
 if(me!==actor||accountView||auditMode!==mode||superEdit()!==edit)throw Error('Workspace changed.');
 if(!res.ok)throw Error(out.error||'Timeline unavailable.');return out.result;
}
async function r10TimelinePage(id,editor){
 const root=r9Page('live-timeline:'+id,'Live Work Progress',()=>r10TimelinePage(id,editor));root.classList.add('r10-timeline');
 const content=el('div','','r10-content');root.append(content);
 const actor=me,mode=auditMode,edit=superEdit();let snapshot=null,busy=false,signature='',selectedDay=null;const expanded=new Map();
 const active=()=>root.isConnected&&me===actor&&!accountView&&auditMode===mode&&superEdit()===edit;
 async function refresh(poll=false){
  if(!active()||busy)return;
  busy=true;
  try{const data=await r10TimelineRequest('read',{service_id:id},poll?null:readNavigation?.signal,poll);if(!active())return;
   const next=JSON.stringify(data);if(next!==signature){snapshot=data;signature=next;render();}
  }catch(e){if(!active()||poll)return;if(snapshot){msg(e.message||'Timeline unavailable.');return;}content.replaceChildren(el('p',e.message,'muted'),readButton('Retry',()=>refresh()));}
  finally{busy=false;}
 }
 async function write(op,payload){
  if(!active()||busy)return;busy=true;
  try{const data=await r10TimelineRequest(op,{service_id:id,...payload});if(!active())return;
   const focused=document.activeElement?.dataset?.r11Task;
   const scrolls=[];for(let node=content;node;node=node.parentElement)if(node.scrollTop)scrolls.push([node,node.scrollTop]);
   const pageScroll=document.scrollingElement?.scrollTop||0;
   snapshot=data;signature=JSON.stringify(data);render();
   for(const [node,top] of scrolls)if(node.isConnected)node.scrollTop=top;
   if(document.scrollingElement)document.scrollingElement.scrollTop=pageScroll;
   if(focused)content.querySelector('[data-r11-task="'+focused+'"]')?.focus({preventScroll:true});
   msg(op==='set_task'?'Task updated.':op==='link_review'?'Review linked.':'Timeline updated.');
  }finally{busy=false;}
 }
 function render(){
  const s=snapshot,t=s.timeline;content.replaceChildren();
  const identity=el('section','','r10-card');
  identity.append(el('h2',s.customer||s.business||'Customer'),el('p',[s.business,s.project_code].filter(Boolean).join(' · '),'r10-muted'),el('p',s.label||'Project','r10-service'),r9Field('Current stage',s.stage));content.append(identity);
  const actions=el('div','','r10-actions');actions.append(readButton('Refresh',()=>refresh()));
  if(typeof editor==='function'&&r8Mode()!=='CUSTOMER')actions.append(readButton(s.can_edit?'Open Work Progress Editor':'View Work Progress',editor));
  if(r8Mode()!=='DEV'&&!s.can_edit)actions.append(readButton(r8Mode()==='CUSTOMER'?'Customer Approvals':'Quality & Customer Approvals',()=>r8List({id,label:s.label,customer:s.customer,state:'ACTIVE'},'all',0,true)));
  content.append(actions);
  if(!t){
   const p=el('section','','r10-card');p.append(el('h3','Project schedule'),r9Field('Assigned on',r10Date(s.assignment_date)));
   if(s.can_start&&!auditMode){
    const fields=s.family==='meta_ads'?[['setup','Facebook account and page','',{required:true,options:[['','Select account setup'],['EXISTING','Customer has account and page · 3 days'],['NEW','Customer has no account and page · 7 days']]}]]:s.default_days?[]:[['days','Project duration (calendar days)','',{type:'number',min:1,required:true}]];
    if(s.default_days)p.append(r9Field('Planned duration',s.default_days+' calendar days'));
    form(p,fields,'Start Timeline',d=>write('start',s.family==='meta_ads'?{setup:d.setup}:s.default_days?{}:{days:Number(d.days)}));
   }else p.append(el('p',s.assignment_date?'Timeline has not been configured. Previously completed work is not backdated.':'Waiting for developer assignment.','r10-muted'));
   content.append(p);return;
  }
  const summary=el('section','','r10-card');summary.append(el('h3',t.completed_at?'Completed':t.paused?'Timeline paused':'Project timeline'),r9Field('Assigned on',r10Date(t.start_date)),r9Field('Planned duration',t.days+' calendar days'+(t.extension_days?' + '+t.extension_days+' extended days':'')),r9Field('Original completion date',r10Date(t.original_due)),r9Field('Expected completion date',r10Date(t.expected_due)));
  if(t.setup==='EXISTING'||t.setup==='NEW')summary.append(r9Field('Facebook setup',t.setup==='EXISTING'?'Existing account and page':'New account and page'));
  if(t.paused)summary.append(el('p',t.wait_reasons.map(k=>r10WaitLabels[k]||'External delay').join(' · '),'r10-pause'));
  if(t.pause_days||t.paused)summary.append(r9Field('Calendar days excluded',t.pause_days));
  content.append(summary);
  const counts=el('section','','r10-card r11-progress');
  const n=Number(t.task_count||0),done=Number(t.completed_task_count||0);
  const bar=el('progress','','r11-meter');bar.max=Math.max(n,1);bar.value=done;bar.setAttribute('aria-label','Completed checklist tasks');
  counts.append(el('h3','Daily Task Checklist'),el('strong',done+' of '+n+' tasks completed'),bar);
  if(selectedDay===null||!t.milestones.some(m=>m.task_day===selectedDay))selectedDay=(t.milestones.find(m=>m.date===t.today)||t.milestones.find(m=>m.completed_count<m.task_count)||t.milestones.at(-1))?.task_day??null;
  if(s.can_edit&&!t.completed_at){
   const picker=el('select','');picker.setAttribute('aria-label','Select working day');
   for(const m of t.milestones){const option=el('option','Day '+m.day+' · '+r10Date(m.date)+' · '+m.task);option.value=String(m.task_day);picker.append(option);}
   picker.value=String(selectedDay);
   const label=el('label','Select working day');label.append(picker);counts.append(label);
   picker.addEventListener('change',()=>{selectedDay=Number(picker.value);expanded.set(selectedDay,true);render();content.querySelector('[data-r11-day="'+selectedDay+'"]')?.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});});
  }
  content.append(counts);
  const timeline=el('ol','','r10-days');
  const reviewLabel={SCRIPT:'Script',VIDEO:'Video',CREATIVE:'Creative',DESIGN:'Design',DELIVERY:'Customer delivery'};
  const sourceLabel={WORK_STAGE:'Synced from work progress',REVIEW:'Synced from review & approval',DESIGN_APPROVAL:'Synced from company design approval',PROJECT_STATUS:'Synced from actual project status'};
  const reviewState={NOT_LINKED:'Awaiting review link',CHANGES_REQUIRED:'Changes required',AWAITING_APPROVAL:'Awaiting approval',PENDING:'Pending'};
  const openReview=()=>r8List({id,label:s.label,customer:s.customer,state:'ACTIVE'},'all');
  for(const m of t.milestones){
   const tasks=m.tasks||[],finished=tasks.length>0&&Number(m.completed_count)===tasks.length;
   const status=finished?'COMPLETED':t.completed_at?'NOT_RECORDED':m.date<t.today?'DELAYED':m.date===t.today?(t.paused?'PAUSED':'IN_PROGRESS'):'UPCOMING';
   const step=el('li','','r10-day');step.dataset.status=status;step.dataset.r11Day=String(m.task_day);
   const dot=el('span',finished?'✓':String(m.day),'r10-dot');dot.setAttribute('aria-hidden','true');
   const card=el('details','','r10-step r11-day-card');
   card.open=expanded.has(m.task_day)?expanded.get(m.task_day):t.milestones.length<=7||m.task_day===selectedDay;
   const heading=el('summary','','r11-day-summary');const head=el('div','','r10-step-heading');head.append(el('strong','Day '+m.day+' · '+r10Date(m.date)),el('span',r10Status[status]||status,'r10-status'));
   heading.append(head,el('p',m.task,'r10-task'),el('small',m.completed_count+' / '+m.task_count+' tasks','r10-muted'));
   card.append(heading);card.addEventListener('toggle',()=>{if(card.isConnected)expanded.set(m.task_day,card.open);});
   const list=el('div','','r11-task-list');
   for(const task of tasks){
    const checked=task.status==='COMPLETED';
    const line=el('div','','r11-task-row');line.dataset.state=task.status;
    const text=el('div','','r11-task-copy');text.append(el('span',task.label,'r11-task-label'));
    if(task.source!=='MANUAL')text.append(el('small',sourceLabel[task.source]||'Synced status','r10-muted'));
    if(checked&&task.done_at)text.append(el('small','Recorded '+r10Time(task.done_at),'r10-muted'));
    if(!checked&&task.source!=='MANUAL')text.append(el('small',reviewState[task.status]||'Awaiting recorded completion','r11-task-status'));
    if(task.editable&&s.can_edit&&!t.completed_at){
     const toggle=button('',()=>write('set_task',{version:t.version,task_day:m.task_day,task_id:task.id,checked:!checked}));
     toggle.classList.add('r11-task-check');toggle.dataset.r11Task=m.task_day+'-'+task.id;toggle.setAttribute('role','checkbox');toggle.setAttribute('aria-checked',String(checked));toggle.setAttribute('aria-label',task.label);toggle.append(el('span',checked?'✓':'','r11-check-mark'));line.append(toggle,text);
    }else{const mark=el('span',checked?'✓':'○','r11-read-mark');mark.setAttribute('aria-label',checked?'Completed':'Not completed');line.append(mark,text);}
    list.append(line);
   }
   card.append(list);
   if(finished&&m.tasks_completed_at)card.append(el('small','All tasks recorded '+r10Time(m.tasks_completed_at),'r10-muted'));
   if(!finished&&m.actual_at)card.append(el('small','Previous milestone recorded '+r10Time(m.actual_at)+' · detailed tasks not all recorded','r10-muted'));
   if(s.can_edit&&!t.completed_at){
    const groupKeys=new Set(tasks.map(a=>a.group).filter(Boolean));
    for(const g of (t.review_groups||[]).filter(a=>groupKeys.has(a.group))){
     const link=el('div','','r11-review-link');const current=g.options.find(x=>x.series_id===g.linked_series);
     link.append(el('strong',(reviewLabel[g.group]||g.group)+' approval'));
     if(g.linked_series)link.append(el('small',current?'Linked: '+current.title+' · V'+current.version:'Review linked · check latest attachment','r10-muted'));
     if(!g.linked_series||superEdit()){
      if(g.options.length){
       const choices=[['','Select existing review'],...g.options.map(x=>[x.series_id,x.title+' · V'+x.version])];
       form(link,[['series_id','Approval source',g.linked_series||'',{required:true,options:choices}]],g.linked_series?'Change review link':'Link review',d=>write('link_review',{version:t.version,review_group:g.group,series_id:d.series_id}));
      }else link.append(el('small','Submit the matching attachment in Quality Review first, then link it here.','r10-muted'));
     }
     link.append(readButton('Open Quality Review',openReview));card.append(link);
    }
   }
   if(m.updates.length){const items=el('ul','','r10-updates');for(const u of m.updates)items.append(el('li',u.stage+' · '+r10Time(u.at)));card.append(items);}
   step.append(dot,card);timeline.append(step);
  }
  content.append(timeline);
  const complete=el('section','','r10-card');complete.append(el('h3','Completion'),r9Field('Expected',r10Date(t.expected_due)),r9Field('Actual',t.completed_at?r10Time(t.completed_at):'Awaiting recorded completion'));
  if(!t.completed_at)complete.append(el('small','Completion is recorded from the actual launch or delivery stage, not automatically from the calendar.','r10-muted'));
  content.append(complete);
  if(s.can_edit&&!t.completed_at){
   const delay=el('section','','r10-card');delay.append(el('h3','External delay'));
   if(t.external_wait)delay.append(el('p',r10WaitLabels[t.external_wait]||'External delay','r10-pause'),button('Resume after delay',()=>write('external_resume',{version:t.version})));
   else form(delay,[['reason','Waiting for','',{required:true,options:[['','Choose reason'],['CUSTOMER','Customer response'],['PLATFORM','Platform approval / verification'],['PAYMENT','Payment']]}]],'Pause timeline',d=>write('external_wait',{version:t.version,reason:d.reason}));
   content.append(delay);
  }
  if(s.can_extend&&!t.completed_at){const ext=el('section','','r10-card');ext.append(el('h3','Extend deadline'));form(ext,[['days','Additional calendar days','',{type:'number',min:1,required:true}],['reason','Reason','',{required:true,max:500,multiline:true}]],'Extend deadline',d=>write('extend',{version:t.version,days:Number(d.days),reason:d.reason}));content.append(ext);}
  if(s.extension_history.length){const ext=el('section','','r10-card');ext.append(el('h3','Deadline changes'));for(const e of s.extension_history)ext.append(el('p','+'+e.days+' days · '+r10Time(e.at)+(e.reason?' · '+e.reason:'')));content.append(ext);}
  if(t.recent_updates.length){const recent=el('section','','r10-card');recent.append(el('h3','Recent work updates'));for(const u of t.recent_updates)recent.append(el('p',u.stage+' · '+r10Time(u.at),'r10-muted'));content.append(recent);}
 }
 content.append(el('p','Loading project timeline…','muted'));await refresh();
 // Poll read-only views without interrupting editable forms or leaving background requests behind.
 function schedule(){if(!active())return;setTimeout(async()=>{if(active()&&!document.hidden&&!pending&&snapshot&&!snapshot.can_edit&&!snapshot.can_extend)await refresh(true);schedule();},20000);}
 schedule();
}

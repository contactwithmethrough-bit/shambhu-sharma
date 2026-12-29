/* Read-only live view for customers and management; assigned staff update real evidence. */
function r10Date(value){if(!value)return 'Not recorded';const s=String(value);const date=new Date(/^\d{4}-\d{2}-\d{2}$/.test(s)?s+'T00:00:00+05:30':s);return Number.isNaN(date.getTime())?'Not recorded':new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}).format(date);}
function r10Time(value){if(!value)return 'Not recorded';return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit',timeZone:'Asia/Kolkata'}).format(new Date(value));}
const r10Status={COMPLETED:'Completed',NOT_RECORDED:'Not recorded',DELAYED:'Overdue',IN_PROGRESS:'In progress',PAUSED:'Paused',UPCOMING:'Upcoming'};
const r10WaitLabels={CUSTOMER:'Waiting for customer',CUSTOMER_APPROVAL:'Waiting for customer approval',PLATFORM:'Waiting for platform',PAYMENT:'Waiting for payment'};
async function r10TimelineRequest(op,data,signal){
 if(!r9CanOpen())throw Error('Open your own workspace.');
 const actor=me,mode=auditMode,edit=superEdit();
 const opts={method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({action:'project_timeline',op,data})};
 if(signal&&op==='read')opts.signal=signal;
 const res=await fetch('/api/crm',opts),out=await res.json();
 if(me!==actor||accountView||auditMode!==mode||superEdit()!==edit)throw Error('Workspace changed.');
 if(!res.ok)throw Error(out.error||'Timeline unavailable.');return out.result;
}
async function r10TimelinePage(id,editor){
 const root=r9Page('live-timeline:'+id,'Live Work Progress',()=>r10TimelinePage(id,editor));root.classList.add('r10-timeline');
 const content=el('div','','r10-content');root.append(content);
 const actor=me,mode=auditMode,edit=superEdit();let snapshot=null,busy=false,signature='';
 const active=()=>root.isConnected&&me===actor&&!accountView&&auditMode===mode&&superEdit()===edit;
 async function refresh(poll=false){
  if(!active()||busy)return;
  busy=true;
  try{const data=await r10TimelineRequest('read',{service_id:id},poll?null:readNavigation?.signal);if(!active())return;
   const next=JSON.stringify(data);if(!poll||next!==signature){snapshot=data;signature=next;render();}
  }catch(e){if(!active()||poll)return;content.replaceChildren(el('p',e.message,'muted'),readButton('Retry',()=>refresh()));}
  finally{busy=false;}
 }
 async function write(op,payload){
  if(!active()||busy)return;busy=true;
  try{const data=await r10TimelineRequest(op,{service_id:id,...payload});if(!active())return;
   snapshot=data;signature=JSON.stringify(data);render();msg('Timeline updated.');
  }finally{busy=false;}
 }
 function render(){
  const s=snapshot,t=s.timeline;content.replaceChildren();
  const identity=el('section','','r10-card');
  identity.append(el('h2',s.customer||s.business||'Customer'),el('p',[s.business,s.project_code].filter(Boolean).join(' · '),'r10-muted'),el('p',s.label||'Project','r10-service'),r9Field('Current stage',s.stage));content.append(identity);
  const actions=el('div','','r10-actions');actions.append(readButton('Refresh',()=>refresh()));
  if(typeof editor==='function'&&r8Mode()!=='CUSTOMER')actions.append(readButton(s.can_edit?'Open Work Progress Editor':'View Work Progress',editor));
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
  const timeline=el('ol','','r10-days');
  for(const m of t.milestones){
   const step=el('li','','r10-day');step.dataset.status=m.status;
   const dot=el('span',m.status==='COMPLETED'?'✓':String(m.day),'r10-dot');dot.setAttribute('aria-hidden','true');
   const card=el('div','','r10-step');const heading=el('div','','r10-step-heading');heading.append(el('strong','Day '+m.day+' · '+r10Date(m.date)),el('span',r10Status[m.status]||m.status,'r10-status'));card.append(heading,el('p',m.task,'r10-task'));
   if(m.actual_at)card.append(el('small','Recorded '+r10Time(m.actual_at),'r10-muted'));
   if(m.updates.length){const items=el('ul','','r10-updates');for(const u of m.updates)items.append(el('li',u.stage+' · '+r10Time(u.at)));card.append(items);}
   if(s.can_edit&&!t.completed_at&&m.milestone&&m.milestone<t.days&&!m.actual_at){card.append(button('Confirm this milestone',()=>write('mark_done',{version:t.version,day:m.milestone})));}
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

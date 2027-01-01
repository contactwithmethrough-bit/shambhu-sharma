/* R59: delegated single-select and calendar/time picker. Original controls, form
   names, native validation, options and app listeners remain authoritative. */
(() => {
 'use strict';
 if(typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 const types=new Set(['date','month','time','datetime-local']);
 const node=(tag,txt='',cls='')=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
 const btn=(text,fn,cls='')=>{const b=node('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;};
 const enabled=e=>e?.isConnected&&!e.matches(':disabled')&&!e.readOnly&&!e.hidden&&!e.closest('[hidden],[inert]');
 const eligible=e=>enabled(e)&&((e.tagName==='SELECT'&&!e.multiple&&e.size<=1)||(e.tagName==='INPUT'&&types.has(e.type)));
 const target=e=>{const t=e.target?.closest?.('select,input');return eligible(t)?t:null;};
 const titleOf=e=>e.getAttribute('aria-label')||[...e.labels||[]].map(l=>[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim()).find(Boolean)||({date:'Select date',month:'Select month',time:'Select time','datetime-local':'Select date and time'}[e.type]||'Select option');
 let active=null;
 function dismiss(){if(!active)return false;active.finish();return true;}
 window.daR59Picker=Object.freeze({close:dismiss});
 function open(source){
  if(active||!eligible(source))return false;
  const start=source.value,index=source.selectedIndex,owner=source.closest('dialog');
  const dialog=node('dialog','','r59-picker'),title=node('h2',titleOf(source)),content=node('div'),actions=node('div','','r59-actions');
  title.id='daR59PickerTitle';dialog.setAttribute('aria-labelledby',title.id);dialog.append(title,content,actions);
  const stale=()=>!eligible(source)||source.value!==start||(source.tagName==='SELECT'&&source.selectedIndex!==index)||(owner&&(!owner.open||!owner.isConnected));
  let finished=false;
  function finish(apply){
   if(finished)return;finished=true;const live=!stale();active=null;
   if(dialog.open)dialog.close();dialog.remove();
   if(live&&source.isConnected)source.focus({preventScroll:true});
   if(live&&apply)apply();
  }
  function commit(value,option){
   if(stale()){finish();return;}
   if(source.tagName==='SELECT'){
    if(!option||option.disabled||option.closest('optgroup')?.disabled||source.options[value]!==option){finish();return;}
    if(value===index){finish();return;}
    finish(()=>{source.selectedIndex=value;emit(source);});
   }else if(value===start)finish();else finish(()=>{source.value=value;emit(source);});
  }
  function emit(e){e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}
  if(source.tagName==='SELECT'){
   content.className='r59-choices';let group=null;
   [...source.options].forEach((opt,i)=>{
    const g=opt.closest('optgroup');if(g&&g!==group)content.append(node('div',g.label,'r59-group'));group=g;
    if(opt.hidden)return;
    const b=btn('',()=>commit(i,opt),'r59-option');b.append(node('span',opt.label||opt.textContent),node('span','','r59-mark'));
    b.setAttribute('aria-pressed',String(i===index));b.disabled=opt.disabled||!!g?.disabled;b.lastChild.setAttribute('aria-hidden','true');content.append(b);
   });
   actions.append(btn('Cancel',()=>finish()));
  }else buildCalendar(source,content,actions,commit,finish);
  dialog.addEventListener('cancel',e=>{e.preventDefault();finish();});
  dialog.addEventListener('close',()=>finish(),{once:true});
  dialog.addEventListener('click',e=>{if(e.target!==dialog)return;const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)finish();});
  document.body.append(dialog);active={finish};
  try{dialog.showModal();return true;}catch{active=null;dialog.remove();return false;}
 }
 const pad=n=>String(n).padStart(2,'0');
 const ymd=(y,m,d)=>String(y).padStart(4,'0')+'-'+pad(m)+'-'+pad(d);
 const leap=y=>y%4===0&&(y%100!==0||y%400===0);
 const days=(y,m)=>[31,leap(y)?29:28,31,30,31,30,31,31,30,31,30,31][m-1];
 const names=['January','February','March','April','May','June','July','August','September','October','November','December'];
 function buildCalendar(source,body,actions,commit,finish){
  const type=source.type,monthOnly=type==='month',timeOnly=type==='time',hasTime=timeOnly||type==='datetime-local';
  const probe=source.cloneNode(false);probe.removeAttribute('id');probe.removeAttribute('name');
  const valid=value=>{probe.value=value;return probe.value===value&&probe.validity.valid;};
  const now=new Date(),today=ymd(now.getFullYear(),now.getMonth()+1,now.getDate());
  let chosen=source.value.split('T')[0];if(timeOnly)chosen='';
  const lower=source.min.split('T')[0],upper=source.max.split('T')[0];
  if(!chosen&&!timeOnly){chosen=monthOnly?today.slice(0,7):today;if(lower&&chosen<lower)chosen=lower;if(upper&&chosen>upper)chosen=upper;}
  let [year,month]=chosen.split('-').map(Number);if(!year)year=now.getFullYear();if(!month)month=now.getMonth()+1;
  const dateAllowed=str=>type==='datetime-local'?(!lower||str>=lower)&&(!upper||str<=upper):valid(str);
  const error=node('p','','r59-error');error.setAttribute('role','status');
  const calendar=node('div');if(!timeOnly)body.append(calendar);
  let clock=null;
  if(hasTime){const label=node('label','Time (24-hour)','r59-field');clock=node('input');clock.type='text';clock.placeholder='HH:MM';clock.inputMode='text';clock.autocomplete='off';clock.value=timeOnly?(source.value||'09:00'):(source.value.split('T')[1]||'09:00');label.append(clock);body.append(label);}
  function render(focusValue){
   calendar.replaceChildren();const nav=node('div','','r59-navigation');
   const shift=n=>{if(monthOnly){year+=n;}else{month+=n;if(month===0){month=12;year--;}if(month===13){month=1;year++;}}render();};
   const prev=btn('‹',()=>shift(-1)),next=btn('›',()=>shift(1));prev.setAttribute('aria-label',monthOnly?'Previous year':'Previous month');next.setAttribute('aria-label',monthOnly?'Next year':'Next month');prev.disabled=year===1&&(monthOnly||month===1);next.disabled=year===9999&&(monthOnly||month===12);
   nav.append(prev,node('strong',monthOnly?String(year):names[month-1]+' '+year),next);calendar.append(nav);
   const label=node('label','Year','r59-field'),jump=node('input');jump.type='number';jump.min='1';jump.max='9999';jump.value=String(year);jump.addEventListener('change',()=>{const n=Number(jump.value);if(Number.isInteger(n)&&n>=1&&n<=9999){year=n;render();}});label.append(jump);calendar.append(label);
   const grid=node('div','',monthOnly?'r59-grid r59-month-grid':'r59-grid');
   if(!monthOnly){for(const d of ['M','T','W','T','F','S','S'])grid.append(node('span',d));const first=new Date(0);first.setUTCFullYear(year,month-1,1);first.setUTCHours(0,0,0,0);for(let i=0;i<(first.getUTCDay()+6)%7;i++)grid.append(node('span'));}
   const add=(text,val,aria)=>{const b=btn(text,()=>{chosen=val;error.textContent='';render(val);});b.disabled=!dateAllowed(val);b.setAttribute('aria-pressed',String(chosen===val));b.setAttribute('aria-label',aria);b.dataset.value=val;grid.append(b);};
   if(monthOnly){for(let m=1;m<=12;m++){const v=ymd(year,m,1).slice(0,7);add(names[m-1].slice(0,3),v,names[m-1]+' '+year);}}
   else for(let d=1;d<=days(year,month);d++){const v=ymd(year,month,d);add(String(d),v,names[month-1]+' '+d+', '+year);}
   calendar.append(grid);if(focusValue)[...grid.querySelectorAll('button')].find(b=>b.dataset.value===focusValue)?.focus({preventScroll:true});
  }
  if(!timeOnly)render();body.append(error);
  actions.append(btn('Cancel',()=>finish()));if(!source.required)actions.append(btn('Clear',()=>commit('')));
  actions.append(btn('Apply',()=>{
   const entered=clock?.value.trim()||'';const val=timeOnly?entered:type==='datetime-local'?chosen+'T'+entered:chosen;
   if(!val||!valid(val)){error.textContent='Choose a valid value within the allowed range.';return;}commit(val);
  },'r59-primary'));
 }
 // Prevent the WebView's native select/picker default without replacing DOM controls.
 // Click activation (not pointerdown) avoids opening when a finger is scrolling.
 document.addEventListener('mousedown',e=>{if(target(e)&&e.button===0)e.preventDefault();},true);
 document.addEventListener('click',e=>{const t=target(e);if(t&&open(t)){e.preventDefault();e.stopImmediatePropagation();}},true);
 document.addEventListener('keydown',e=>{const t=target(e);if(!t||e.isComposing||e.ctrlKey||e.metaKey)return;
  const activate=e.key==='Enter'||e.key===' '||e.key==='F4'||(e.altKey&&e.key==='ArrowDown')||(t.tagName==='SELECT'&&['ArrowUp','ArrowDown'].includes(e.key));
  if(activate&&open(t)){e.preventDefault();e.stopImmediatePropagation();}
 },true);
})();

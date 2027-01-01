(()=>{
 'use strict';
 const ownerKey='daR61PushOwner';let current=null,busy=false,loginGeneration=0;
 function supported(){return window.isSecureContext&&'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window&&!document.documentElement.dataset.da1583Native&&!window.Capacitor?.isNativePlatform?.();}
 function owner(){try{return localStorage.getItem(ownerKey);}catch{return null;}}
 function setOwner(id){try{id?localStorage.setItem(ownerKey,id):localStorage.removeItem(ownerKey);}catch{}}
 async function request(op,subscription){
  const r=await fetch('/api/crm',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'r61_push',op,...(subscription?{subscription:subscription.toJSON()}: {})})});
  const j=await r.json();if(!r.ok)throw Error(j.error||'Notification service unavailable');return j;
 }
 async function existing(){const reg=await navigator.serviceWorker.getRegistration(new URL('./',location.href));return reg?.pushManager.getSubscription();}
 function publicKey(s){const raw=atob(s.replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(raw,c=>c.charCodeAt(0));}
 function sameKey(sub,key){const a=new Uint8Array(sub.options.applicationServerKey||[]),b=publicKey(key);return a.length===b.length&&a.every((x,i)=>x===b[i]);}
 async function onLogin(id){
  current=id;const generation=++loginGeneration;if(!supported())return;
  try{
   const sub=await existing();if(generation!==loginGeneration||!sub)return;
   if(owner()!==id||Notification.permission!=='granted'){await sub.unsubscribe();setOwner(null);return;}
   // Renew opted-in current browser; never request permission automatically.
   const s=await request('status');if(!s.configured||generation!==loginGeneration)return;
   if(!sameKey(sub,s.publicKey)){await sub.unsubscribe();setOwner(null);return;}
   await request('enable',sub);
  }catch{}
 }
 async function onLogout(){
  current=null;++loginGeneration;if(!supported())return;
  try{const sub=await existing();if(sub)await sub.unsubscribe();}catch{}setOwner(null);
 }
 function mount(page,id,active){
  if(!supported())return;
  const card=document.createElement('div');card.className='r7-premium-card';
  const label=document.createElement('p');label.textContent='Browser notifications';
  const note=document.createElement('p');note.className='muted';note.setAttribute('role','status');
  const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Checking…';b.disabled=true;
  card.append(label,note,b);page.insertBefore(card,page.querySelector(".r7-premium-list"));
  let enabled=false,configured=false;
  async function paint(){
   try{
    const s=await request('status'),sub=await existing();if(!active())return;
    enabled=!!sub&&owner()===id&&Notification.permission==='granted';configured=s.configured;
    b.textContent=enabled?'Disable on this browser':'Enable on this browser';
    b.disabled=!enabled&&(!configured||Notification.permission==='denied');
    note.textContent=enabled?(configured?'Enabled for this browser. Reopen CRM within 30 days to keep it active.':'Browser subscribed; server delivery is disabled.'):!configured?'Server setup is pending.':Notification.permission==='denied'?'Allow notifications in browser settings first.':'Receive alerts even when the CRM tab is closed.';
   }catch{if(active()){b.disabled=true;note.textContent='Notification setup unavailable. Reopen this page to retry.';}}
  }
  b.onclick=async()=>{
   if(busy||!active())return;busy=true;b.disabled=true;
   try{
    if(enabled){const sub=await existing();if(sub){await request('disable',sub);await sub.unsubscribe();}setOwner(null);}
    else{
     if(!configured||await Notification.requestPermission()!=='granted')throw Error('Notification permission not granted.');
     if(!active())return;
     const cfg=await request('status');if(!cfg.configured||!active())return;
     const reg=await navigator.serviceWorker.register('./crm-r61-push-sw.js',{scope:'./',updateViaCache:'none'});
     await navigator.serviceWorker.ready;let sub=await reg.pushManager.getSubscription();
     if(sub&&(owner()!==id||!sameKey(sub,cfg.publicKey))){await sub.unsubscribe();sub=null;}
     sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey(cfg.publicKey)});
     try{if(!active())throw Error('Account or page changed.');await request('enable',sub);setOwner(id);}
     catch(e){await sub.unsubscribe();setOwner(null);throw e;}
    }
    await paint();
   }catch(e){if(active()){await paint();note.textContent=e.message||'Could not update notification settings.';}}
   finally{busy=false;}
  };
  void paint();
 }
 window.daR61Push={mount,onLogin,onLogout};
 // Only open the authorized notification center, after login; never trust a push id as access.
 const url=new URL(location.href);
 if(url.searchParams.has('notification')){
  const tick=()=>{const slot=document.querySelector('#dockNotifications:not([hidden]) button');if(slot&&!document.querySelector('#workspace')?.hidden){url.searchParams.delete('notification');history.replaceState(history.state,'',url.href);slot.click();return;}setTimeout(tick,500);};
  // Stop when document is unloaded; keep login screen available if session expired.
  setTimeout(tick,500);
 }
})();

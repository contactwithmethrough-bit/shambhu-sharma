/* Private, network-only push worker: never caches authenticated CRM content. */
self.addEventListener('push',event=>{
 let id='';try{id=event.data.json().id||'';}catch{}
 if(!/^[0-9a-f-]{36}$/i.test(id))id='';
 event.waitUntil(self.registration.showNotification('DigitalAdBird',{body:'You have a new CRM notification. Tap to view.',icon:'./android-app-icon.png',tag:id?'da-'+id:'da-crm',data:{id}}));
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();
 const id=event.notification.data?.id||'';
 const target=new URL('./index.html',self.registration.scope);
 target.searchParams.set('notification',/^[0-9a-f-]{36}$/i.test(id)?id:'new');
 event.waitUntil(self.clients.openWindow(target.href));
});

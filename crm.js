'use strict';
const $=id=>document.getElementById(id);
let me=null, target=null, pending=false;
const sections=['dashboard','change','users','reset'];
const msg=text=>{$('message').textContent=text||''};
function show(id){for(const s of sections)$(s).hidden=s!==id;}
function el(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',()=>run(fn));return b;}
async function api(action,body={}){const r=await fetch('/api/crm',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body}),credentials:'same-origin',cache:'no-store'});const data=await r.json();if(!r.ok){if(r.status===401&&action!=='login'&&action!=='changePassword')signedOut();throw Error(data.error||'Request failed');}return data;}
async function run(fn){if(pending)return;pending=true;msg('');const buttons=[...document.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await fn();}catch(e){msg(e.message||'Request failed');}finally{pending=false;buttons.forEach(b=>b.disabled=false);}}
function signedOut(){me=null;target=null;$('login').hidden=false;$('workspace').hidden=true;$('logout').hidden=true;$('userList').replaceChildren();$('changeForm').reset();$('resetForm').reset();$('createForm').reset();$('loginForm').reset();}
const privileged=()=>me.roles.includes('SUPER_ADMIN')||me.roles.includes('ADMIN');
function signedIn(u){me=u;$('login').hidden=true;$('workspace').hidden=false;$('logout').hidden=false;$('welcome').textContent='Welcome, '+u.name;$('roleText').textContent=u.roles.join(' · ');$('menu').replaceChildren();const menu=$('menu');
 if(u.mustChangePassword){menu.append(el('p','Temporary password: change required.','muted'));show('change');return;}
 const home=()=>{show('dashboard');$('dashboardBody').replaceChildren(el('p','Your account is active. Project, payment and reporting modules are scheduled for later build phases.','muted'));};
 menu.append(button('Dashboard',home));
 if(privileged()){menu.append(button('User Management',async()=>{show('users');await loadUsers()}));const t=$('types');t.replaceChildren();for(const [value,label] of [['primary','Primary Developer'],['major','Major Developer'],['both','Both Developer'],['rm','Relationship Manager'],['customer','Customer'],...(u.roles.includes('SUPER_ADMIN')?[['admin','Admin']]:[])]){const o=el('option',label);o.value=value;t.append(o);}}
 for(const [role,label] of [['PRIMARY_DEV','Primary Project'],['MAJOR_DEV','Major Project'],['RM','RM Projects'],['CUSTOMER','My Services']])if(u.roles.includes(role))menu.append(button(label,()=>{show('dashboard');$('dashboardBody').replaceChildren(el('h2',label),el('p','Not connected to project data in Phase 1A.','muted'));}));
 menu.append(button('Change Password',()=>show('change')));home();}
function canManage(u){return u.id!==me.id&&!u.roles.includes('SUPER_ADMIN')&&(!u.roles.includes('ADMIN')||me.roles.includes('SUPER_ADMIN'));}
async function loadUsers(){const {users}=await api('listUsers');const list=$('userList');list.replaceChildren();for(const u of users){const item=el('article','','record');item.append(el('strong',u.name),el('p',u.loginId+' · '+u.roles.join(' / ')+' · '+u.state,'muted'),el('p',u.email+' · Assigned projects: '+u.assignedProjects));if(canManage(u)&&u.state!=='RESETTING'){const actions=el('div','','actions');actions.append(button(u.state==='ACTIVE'?'Deactivate':'Activate',async()=>{if(!confirm((u.state==='ACTIVE'?'Deactivate ':'Activate ')+u.name+'? Existing project history is retained.'))return;await api('setState',{targetId:u.id,version:u.version,active:u.state!=='ACTIVE'});await loadUsers();msg('Account state updated. Reassign affected projects when Phase 1B is available.');}));if(u.state==='ACTIVE')actions.append(button('Reset Password',()=>{target=u;$('resetName').textContent=u.name;show('reset');}));item.append(actions);}list.append(item);}}
function submit(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();const f=e.currentTarget;const values=Object.fromEntries(new FormData(f));f.querySelectorAll('input[type=password]').forEach(x=>x.value='');run(()=>fn(values,f));});}
submit('loginForm',async values=>signedIn((await api('login',values)).user));
submit('changeForm',async values=>{await api('changePassword',values);signedOut();msg('Password changed. Sign in with your new password.');});
submit('createForm',async (values,f)=>{await api('createUser',values);f.reset();await loadUsers();msg('Account created; first sign-in requires password change.');});
submit('resetForm',async values=>{if(!target)return;await api('resetPassword',{targetId:target.id,version:target.version,password:values.password});target=null;show('users');await loadUsers();msg('Temporary password reset. Old sessions revoked.');});
$('cancelReset').addEventListener('click',()=>{target=null;$('resetForm').reset();show('users');});
$('refresh').addEventListener('click',()=>run(loadUsers));$('logout').addEventListener('click',()=>run(async()=>{await api('logout');signedOut();}));
api('me').then(({user})=>signedIn(user)).catch(()=>signedOut());

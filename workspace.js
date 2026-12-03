const $ = id => document.getElementById(id);
let sheets = [];
const message = text => { $('message').textContent = text; };
async function api(action, data = {}) {
 const r = await fetch('/api/workspace', {method:'POST', credentials:'same-origin', cache:'no-store', headers:{'Content-Type':'application/json'}, body:JSON.stringify({action,...data})});
 const body = await r.json(); if (!r.ok) { const e = new Error(body.error || 'Request failed'); e.status=r.status; throw e; } return body;
}
function showLogin(text='') { sheets=[]; $('sheets').replaceChildren(); $('dashboard').hidden=true; $('login').hidden=false; $('pwd').value=''; message(text); }
function render(){ const q=$('search').value.trim().toLowerCase(); const items=sheets.filter(s=>s.name.toLowerCase().includes(q)); $('sheets').replaceChildren(); for(const s of items){const card=document.createElement('article');card.className='glass-card';const type=document.createElement('p');type.className='ws-type';type.textContent=s.type==='folder'?'GOOGLE DRIVE FOLDER':'GOOGLE SHEETS';const title=document.createElement('h2');title.textContent=s.name;const link=document.createElement('a');link.href=s.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent=s.type==='folder'?'Open Folder ↗':'Open Sheet ↗';card.append(type,title,link);$('sheets').append(card);} if(!items.length){const p=document.createElement('p');p.textContent='No resources found.';$('sheets').append(p);} }
function showDashboard(data){sheets=data.sheets; $('loginForm').reset(); $('login').hidden=true; $('dashboard').hidden=false; $('search').value=''; render();message('');}
$('search').addEventListener('input',render);
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;message('Signing in…');try{showDashboard(await api('login',{uid:$('uid').value,pwd:$('pwd').value}));}catch(e){showLogin(e.message);}finally{b.disabled=false;}});
$('logout').addEventListener('click',async()=>{try{await api('logout');showLogin('Signed out.');}catch(e){message('Logout failed. Please retry.');}});
async function check(){try{showDashboard(await api('list'));}catch(e){showLogin(e.status===401?'': 'Workspace unavailable. Check configuration or deployment.');}}
window.addEventListener('pageshow',e=>{if(e.persisted){$('dashboard').hidden=true; $('sheets').replaceChildren();check();}});
check();
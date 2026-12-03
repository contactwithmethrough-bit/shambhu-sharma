import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
const COOKIE='__Host-workspace'; const TTL=3600;
const hash=s=>createHash('sha256').update(s).digest();
const equal=(a,b)=>timingSafeEqual(hash(a),hash(b));
const sign=(s,key)=>createHmac('sha256',key).update(s).digest('base64url');
const cookie=(token,age)=>`${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
function resourceType(value){
  if(typeof value!=='string'||/\s/.test(value))return null;
  try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
    if(u.hostname==='docs.google.com'&&/^\/spreadsheets\/d\/[A-Za-z0-9_-]+(?:\/|$)/.test(u.pathname))return 'sheet';
    if(u.hostname==='drive.google.com'&&/^\/drive\/(?:u\/\d+\/)?folders\/[A-Za-z0-9_-]+\/?$/.test(u.pathname))return 'folder';
  }catch{}return null;
}
function config(){const {WORKSPACE_USER:u,WORKSPACE_PASSWORD:p,WORKSPACE_SECRET:k,WORKSPACE_SHEETS:j}=process.env;if(!u||!p||p.length<20||!k||k.length<32||!j)throw Error('config');const sheets=JSON.parse(j);if(!Array.isArray(sheets)||sheets.some(s=>!s||typeof s.name!=='string'||!s.name.trim()||!resourceType(s.url)))throw Error('config');return {u,p,k,sheets:sheets.map(({name,url})=>({name,url,type:resourceType(url)}))};}
function valid(req,c){const value=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';const [expiry,mac,extra]=value.split('.');return !extra&&/^\d{10}$/.test(expiry||'')&&Number(expiry)>Math.floor(Date.now()/1000)&&Number(expiry)<=Math.floor(Date.now()/1000)+TTL&&typeof mac==='string'&&equal(mac,sign(expiry+'|'+c.u+'|'+c.p,c.k));}
async function handler(req){const headers={'Cache-Control':'no-store, private','Content-Type':'application/json','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'};const reply=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...extra}});if(req.method!=='POST')return reply(405,{error:'Method not allowed'});if(req.headers.get('origin')!==new URL(req.url).origin)return reply(403,{error:'Origin denied'});if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(415,{error:'Invalid request'});try{const c=config();const raw=await req.text();if(raw.length>4096)return reply(413,{error:'Request too large'});let b;try{b=JSON.parse(raw);}catch{return reply(400,{error:'Invalid request'});}if(!b||typeof b!=='object')return reply(400,{error:'Invalid request'});if(b.action==='logout')return reply(200,{ok:true},{'Set-Cookie':cookie('',0)});if(b.action==='login'){if(typeof b.uid!=='string'||typeof b.pwd!=='string'||b.uid.length>128||b.pwd.length>256)return reply(400,{error:'Invalid credentials'});const userOK=equal(b.uid,c.u),passOK=equal(b.pwd,c.p);if(!userOK||!passOK)return reply(401,{error:'Incorrect User ID or password'});const exp=String(Math.floor(Date.now()/1000)+TTL);return reply(200,{sheets:c.sheets},{'Set-Cookie':cookie(exp+'.'+sign(exp+'|'+c.u+'|'+c.p,c.k),TTL)});}if(b.action==='list')return valid(req,c)?reply(200,{sheets:c.sheets}):reply(401,{error:'Login required'});return reply(400,{error:'Invalid action'});}catch{return reply(503,{error:'Workspace configuration unavailable'});}}

export { handler as GET, handler as POST };

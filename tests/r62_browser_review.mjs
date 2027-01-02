// Isolated component/browser review; no authentication, customer records, external API or writes.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const src=read('crm/crm.js'),shell=read('crm/crm-adaptive-shell.js'),r4=read('crm/r4-payment-panel.js');
function cut(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i,a);return s.slice(i,j);}
function line(s,a){const i=s.indexOf(a);assert(i>=0,a);return s.slice(i,s.indexOf('\n',i));}
const parts=[
 line(src,'function el('),
 line(src,'const textOrDash='),
 line(src,'function navAnchor('),
 line(src,'const monthlyLabel='),
 line(src,'const monthlyStatuses='),
 line(src,'const currentMonth='),
 line(src,'function approvedIcon('),
 line(src,'const iconPaths='),
 line(src,'function uiIcon('),
 cut(src,'function r36Icon(','function r36CampaignIdentity('),
 cut(src,'function r42WeekOptions(','function r42ListUpdate('),
 cut(src,'function r62FilterPopup(','function r42ReportFilters('),
 cut(src,'function r62StatusGlyph(','function r42MonitorItem('),
 cut(src,'function monthlyStatusBadge(','async function openMonthlyReports('),
 cut(src,'function r62IntakeForm(','async function openDetail('),
 cut(src,'function wsMenuRow(','function wsMenuGrid('),
 cut(src,'function r9IdentityServices(','async function r9CustomerList('),
 cut(r4,'function r62AssignmentSummary(','async function readAssignmentSummary('),
 cut(shell,'async function daShellAssign(','// A short, cancellable selection animation'),
];
const runtime=`
'use strict';
const q=new URLSearchParams(location.search),theme=q.get('theme')||'light';
document.documentElement.dataset.da77Theme=theme;
const $=id=>document.getElementById(id), root=$('coreBody');
const checks=[], opened=[];
function check(ok,label,details){checks.push({ok:!!ok,label,...(details?{details}:{})});}
const readButton=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=()=>fn();return b;};
let me={roles:['SUPER_ADMIN']},accountView=null,navCurrent=null,readNavigation={signal:new AbortController().signal},restore;
const editable=()=>true,privileged=()=>true,roleExecPrimary=()=>true;
const r9Page=(key,title,back)=>{restore=back;navCurrent={};root.replaceChildren();const p=el('section','','da-ws-page r9-page');p.append(el('h1',title,'da-ws-title'));root.append(p);return p;};
const mk=(id,category,role)=>({project_id:id,state:'ACTIVE',category,advance_verified:true,instance_label:'Long campaign service name for testing responsive text',assigned_dev:{assignee_id:role,role,name:'Long developer name with wrapping',account_state:'ACTIVE'}});
const rows=Array.from({length:3},(_,i)=>({id:'p'+i,state:'OPERATIONAL',customer:{id:'c'+i,display_name:'Synthetic customer '+i+' with a long display name',business_name:'Example business and professional enterprise '+i}}));
const readProjectPages=async()=>({rows,complete:true});
const r11ProjectChooser=p=>opened.push(p.id);
window.daR4Panel={readAssignmentSummary:async(customer,project)=>r62AssignmentSummary({common_rm:{rm_user_id:'rm',name:'Example relationship manager',account_state:'ACTIVE'},services:[project==='p1'?{...mk(project,'PRIMARY','PRIMARY_DEV'),assigned_dev:null}:mk(project,'PRIMARY','PRIMARY_DEV'),...(project==='p0'?[mk(project,'MAJOR','MAJOR_DEV')]:[])]},project)};
${parts.join('\n')}
function fit(label,sel){for(const e of root.querySelectorAll(sel)){const r=e.getBoundingClientRect(),details={element:e.tagName+'.'+[...e.classList].join('.'),clientWidth:e.clientWidth,scrollWidth:e.scrollWidth,left:r.x,right:r.right,width:r.width};check(r.width>0&&r.x>=-1&&r.right<=innerWidth+1,label+' bounds',details);check(e.scrollWidth<=e.clientWidth+2,label+' internal width',details);}}
function next(){return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));}
async function until(predicate,timeout=2000){const end=performance.now()+timeout;do{if(predicate())return true;await next();}while(performance.now()<end);return false;}
function hit(element){const b=element.getBoundingClientRect();const t=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);return t===element||element.contains(t);}
function contrast(a,b){const lum=s=>{const m=s.match(/[0-9.]+/g);if(!m||m.length<3)return NaN;const v=m.slice(0,3).map(x=>{x=Number(x)/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;});return v[0]*.2126+v[1]*.7152+v[2]*.0722;};const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}

(async()=>{
 try{
  const mode=q.get('mode')||'report';
  if(mode==='report'){
   root.dataset.ap2='11';
   const page=el('section','','r36-card');
   const data=Array.from({length:6},(_,i)=>({campaign_id:'synthetic',customer:'Synthetic customer with a long professional name',business:'Example Business with a long description',campaign:'An extended lead generation campaign label',platform:'META',week_start:r42WeekOptions('2027-05')[i][0],range_start:r42WeekOptions('2027-05')[i][0],range_end:'2027-05-31',report_status:i%2?'Overdue':'Pending'}));
   page.append(r62ReportGroup('weekly',data,{month:'2027-05'},r=>opened.push(r.week_start),false));root.append(page);
   const card=el('div','','r36-card r62-status-strip');for(const status of ['Submitted on time','Submitted late','Overdue','Pending'])card.append(r62StatusTile(readButton('',()=>opened.push(status)),status,3,status));root.append(card);
   const control=el('label','Report status');const select=el('select');for(const label of ['All statuses','Overdue'])select.append(el('option',label));control.append(select);root.append(r62FilterPopup(control,'Filters','May 2027'));
   check(root.querySelectorAll('.r62-period-button').length===6,'six actual week controls');
   root.querySelectorAll('.r62-period-button')[4].click();check(opened[0]===data[4].week_start,'correct week action');
   const trigger=root.querySelector('.r62-filter-trigger');trigger.scrollIntoView({block:'center'});trigger.click();const dialog=root.querySelector('dialog');check(dialog.open,'filter dialog opens');await next();check(dialog.getBoundingClientRect().right<=innerWidth+1,'filter dialog fits');check(getComputedStyle(dialog,'::backdrop').backdropFilter!=='none','modal blur');
   check(await until(()=>Number(getComputedStyle(dialog).opacity)>.99&&hit(dialog.querySelector('button'))),'popup opening settles and Close is clickable');
   if(q.get('popup')==='1'){window.__reviewPopupReady=true;check(await until(()=>window.__reviewResume===true,6000),'popup image captured before close');}
   dialog.querySelector('button').click();check(!dialog.open,'dialog closes');
   check(await until(()=>getComputedStyle(dialog).display==='none'&&!dialog.matches(':modal')&&hit(trigger)),'popup closure settles; backdrop no longer blocks underlying controls');await next();
   check(document.activeElement===trigger||!dialog.contains(document.activeElement),'closed popup does not retain focus');
   fit('report','.r62-report-group,.r62-period-strip,.r62-period-button,.r62-status-tile,.r62-filter-launcher');
  } else if(mode==='assignment'){
   await daShellAssign();await next();
   check(root.querySelectorAll('.r62-assignment-row').length===3,'all distinct projects');
   const assigned=root.querySelector('.r65-assign-filter select');assigned.value='Assigned';assigned.dispatchEvent(new Event('change',{bubbles:true}));
   check(root.querySelectorAll('.r62-assignment-row').length===2,'assigned filter');
   await restore();await next();check(root.querySelectorAll('.r62-assignment-row').length===2,'restore selection on Back');
   for(const filter of root.querySelectorAll('.r65-assign-filter select')){const style=getComputedStyle(filter),ink=style.webkitTextFillColor||style.color,bg=style.backgroundColor,ratio=contrast(ink,bg);check(ratio>=4.5,'assignment filter text contrast >= 4.5:1',{label:filter.textContent,ink,bg,ratio});}
   const b=root.querySelector('.r62-assignment-row');b.click();check(opened[0]==='p0','exact project dispatch');
   for(const b of root.querySelectorAll('.r62-assignment-row')){
    const centers=[...b.children].filter(x=>x.matches('.da-ws-badge,.da-ws-chevron')).map(x=>{let r=x.getBoundingClientRect();return r.y+r.height/2;});
    check(centers.length===2&&Math.max(...centers)-Math.min(...centers)<=3,'icons horizontally centered');
   }
   fit('assignment','.r65-assignment-row,.r65-assignment-metric');
  } else {
   const f=el('form');for(const name of ['Customer name','Business','Mobile','Email','Address','Partner name & ID','Monthly & One Time']){let l=el('label',name),i=el('input');i.value='Synthetic entry';l.append(i);f.append(l);}
   let btn=el('button','Create customer');btn.type='submit';f.append(btn);root.append(f);r62IntakeForm(f);await next();
   check(root.querySelectorAll('.r62-field-row').length===7,'all seven fields');fit('intake','.r62-fields,.r62-field-row,.r62-field-row input');
   const call=el('details','','r62-call-stage r36-card'),h=el('summary','','r62-call-head');h.append(r36Icon('phone','navy'),el('strong','Fourth Call with a long label'),el('small','Submitted / Recorded'),approvedIcon('chevron-right'));call.append(h,el('p','Example long note with no customer data.','r62-call-note'));root.append(call);call.open=true;
   const payment=el('article','','r62-payment-card'),period=el('div','','r62-payment-period');period.append(el('span','Monthly billing period and long due date'),el('strong','₹12,345,67,890.00','r62-money'));payment.append(period);root.append(payment);await next();
   fit('call and payment','.r62-call-stage,.r62-call-head,.r62-payment-card,.r62-payment-period');
   const hr=h.getBoundingClientRect();for(const child of h.children){const r=child.getBoundingClientRect();check(r.left>=hr.left-1&&r.right<=hr.right+1,'call child within header',{element:child.tagName+'.'+[...child.classList].join('.'),left:r.left,right:r.right,headerLeft:hr.left,headerRight:hr.right});}
   const arrow=h.lastElementChild,icon=arrow.getBoundingClientRect(),svg=arrow.querySelector('svg').getBoundingClientRect();check(Math.abs(icon.width-16)<=1&&Math.abs(svg.width-16)<=1,'actual chevron wrapper and SVG fit the track',{wrapperWidth:icon.width,svgWidth:svg.width});
   const headColor=getComputedStyle(h).color,cardColor=getComputedStyle(call).color;check(headColor===cardColor,'call heading uses card theme ink',{headColor,cardColor});
  }
  check(document.documentElement.scrollWidth<=innerWidth+2,'no document horizontal overflow');
 }catch(e){checks.push({ok:false,label:e.stack||String(e)});}
 window.__review={mode:q.get('mode'),theme,width:innerWidth,checks};
 document.body.dataset.reviewDone='true';
})();
`;
const styles=[...read('crm/index.html').matchAll(/<link\b[^>]*href="([^"]+\.css(?:\?[^"]*)?)"[^>]*>/gi)].map(m=>'<link rel="stylesheet" href="/crm/'+m[1].replace(/^\.\//,'')+'">').join('');
const html='<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+styles+'<style>body{margin:0}#coreBody{max-width:100%;box-sizing:border-box} .review-root{padding:12px;max-width:1050px;margin:auto}</style></head><body class="da1572 da1573"><main class="review-root"><div id="workspaceContent"><div id="coreBody"></div></div></main><script src="/crm/crm-reference-icons.js"></script><script src="/crm/crm-service-identity.js"></script><script src="/crm/crm-r59-picker.js"></script><script src="/__fixture.js"></script></body></html>';
// Test the generated browser source, not only the outer template. Catch escaped regex bugs.
const contrastGenerated=new Function(cut(runtime,'function contrast(','(async()=>')+';return contrast;')();
assert.equal(contrastGenerated('rgb(0, 0, 0)','rgb(255, 255, 255)'),21);
assert.equal(contrastGenerated('rgb(255, 255, 255)','rgb(255, 255, 255)'),1);
assert(contrastGenerated('rgb(255, 255, 255)','rgb(39, 61, 118)')>=4.5);
assert(Number.isNaN(contrastGenerated('not a color','rgb(0, 0, 0)')));
if(process.argv.includes('--prepare-only')){new Function(runtime);console.log('PASS fixture source generation and generated contrast calculator (4 checks); no browser executed.');process.exit(0);}
const candidates=[process.env.DA_EDGE_PATH,process.env['ProgramFiles(x86)']&&path.join(process.env['ProgramFiles(x86)'],'Microsoft/Edge/Application/msedge.exe'),process.env.ProgramFiles&&path.join(process.env.ProgramFiles,'Microsoft/Edge/Application/msedge.exe'),'/usr/lib/chromium/chromium'].filter(Boolean);
const edge=candidates.find(p=>fs.existsSync(p));assert(edge,'Edge/Chromium executable unavailable; set DA_EDGE_PATH to actual browser executable.');
const out=path.join(root,'r62-browser-results');fs.mkdirSync(out,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'da-r62-edge-'));
const server=http.createServer((req,res)=>{
 const p=new URL(req.url,'http://localhost').pathname;
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; font-src 'self' data:; object-src 'none'; form-action 'none'; base-uri 'none'");
 if(p==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;}
 if(p==='/__fixture.js'){res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end(runtime);return;}
 if(!p.startsWith('/crm/')){res.writeHead(404).end();return;}
 const f=path.resolve(root,'.'+p);
 if(!f.startsWith(path.join(root,'crm')+path.sep)||!fs.existsSync(f)||!fs.statSync(f).isFile()){res.writeHead(404).end();return;}
 const mime={'.css':'text/css','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2'};
 res.setHeader('Content-Type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=spawn(edge,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-sync','--disable-background-networking','--disable-extensions','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
try{
 const portFile=path.join(profile,'DevToolsActivePort');for(let i=0;i<100&&!fs.existsSync(portFile);i++)await sleep(100);
 assert(fs.existsSync(portFile),'Edge DevTools startup failed');
 const port=fs.readFileSync(portFile,'utf8').split(/\r?\n/)[0],pages=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
 await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
 let seq=0;const pend=new Map();
 const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++seq,t=setTimeout(()=>{pend.delete(id);reject(Error(method+' timeout'));},15000);pend.set(id,{resolve,reject,t});ws.send(JSON.stringify({id,method,params}));});
 ws.addEventListener('message',ev=>{const m=JSON.parse(ev.data);if(m.id){const p=pend.get(m.id);if(p){clearTimeout(p.t);pend.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}}else if(m.method==='Fetch.requestPaused'){const p=m.params;void call(p.request.url.startsWith(base+'/')?'Fetch.continueRequest':'Fetch.failRequest',p.request.url.startsWith(base+'/')?{requestId:p.requestId}:{requestId:p.requestId,errorReason:'BlockedByClient'}).catch(()=>{});}});
 await call('Page.enable');await call('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 const results=[];
 for(const theme of ['light','dark','co'])for(const width of [320,360,390,414,1280])for(const mode of (process.argv.includes('--assignment-only')?['assignment']:process.argv.includes('--focus-review')?['report','assignment']:['report','assignment','intake'])){
  await call('Emulation.setDeviceMetricsOverride',{width,height:width<500?820:900,deviceScaleFactor:1,mobile:width<500});
  const popup=mode==='report'&&(width===390||width===1280),caseId=theme+'-'+width+'-'+mode;await call('Page.navigate',{url:base+'/?theme='+theme+'&mode='+mode+'&case='+caseId+(popup?'&popup=1':'')});
  let review,popupCaptured=false;for(let i=0;i<100;i++){await sleep(100);try{
   if(popup&&!popupCaptured){const ready=await call('Runtime.evaluate',{expression:'window.__reviewPopupReady===true && new URLSearchParams(location.search).get("case")==='+JSON.stringify(caseId),returnByValue:true});if(ready.result.value){const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});fs.writeFileSync(path.join(out,theme+'-'+width+'-report-popup.png'),Buffer.from(shot.data,'base64'));await call('Runtime.evaluate',{expression:'window.__reviewResume=true'});popupCaptured=true;}}
   const r=await call('Runtime.evaluate',{expression:'document.body?.dataset.reviewDone==="true" && window.__review',returnByValue:true});const v=r.result.value;if(v&&v.theme===theme&&v.mode===mode&&v.width===width){review=v;break;}}catch{}}
  if(!review)review={theme,width,mode,checks:[{ok:false,label:'No fixture completion at expected viewport'}]};
  const pass=review.checks.every(c=>c.ok);console.log(pass?'PASS':'FAIL',theme,width,mode);results.push(review);
  if(!pass||width===390||width===1280){const layout=mode==='intake'?await call('Page.getLayoutMetrics'):null;const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:!!layout,...(layout?{clip:{x:0,y:0,width,height:Math.max(width<500?820:900,Math.ceil(layout.cssContentSize.height)),scale:1}}:{})});fs.writeFileSync(path.join(out,theme+'-'+width+'-'+mode+'.png'),Buffer.from(shot.data,'base64'));}
 }
 fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
 const failed=results.filter(r=>!r.checks.every(c=>c.ok));console.log('Browser review:',results.length-failed.length,'passed,',failed.length,'failed.');
 if(failed.length)process.exitCode=1;
}finally{ws?.close();browser.kill();server.close();console.log('Results:',out);console.log('Synthetic component review only; not live navigation, native keyboard, or database testing.');}

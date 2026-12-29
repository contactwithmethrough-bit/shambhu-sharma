import assert from 'node:assert/strict';
import fs from 'node:fs';
const js=fs.readFileSync('crm/crm.js','utf8'),panel=fs.readFileSync('crm/r4-payment-panel.js','utf8');
const sql=fs.readFileSync('supabase/migrations/20261229040000_customer_project_navigation_notes.sql','utf8');
for(const part of ["r11OpenCustomer(c.project_id,privileged()?'payment':'rm')","()=>r10ServicePage(s.id)","detailRouteKey(state,id)","':service:'+state.serviceProject.id","serviceProject.id,label:serviceProject.label","['customer','payments','services','tracking']"])assert.ok(js.includes(part),part);
for(const part of ['notesOnly','n.r4_service_id===serviceProject.id','s.id===serviceProject.id','serviceProject?.id','n.author_id===meId',"r.isDev&&n.note_channel==='DEVELOPER'","host.openServiceProject(s.id||s.r4_service_id)"])assert.ok(panel.includes(part),part);
for(const part of ["mode='RM' AND n.note_channel='RM'","mode='DEV' AND n.note_channel='DEVELOPER'","n.author_id=u","crm.r7_can(u,n.customer_id,n.r4_service_id)","crm.super_edit_active(p_hash,u)","MANAGEMENT APPROVAL ONLY","DEVELOPER EXECUTION ONLY"])assert.ok(sql.includes(part),part);
console.log('PASS: customer/project route separation, selected service scope, note ownership and retained role guards (static assertions).');

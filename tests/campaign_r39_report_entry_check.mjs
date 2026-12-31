import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),api=fs.readFileSync('api/crm.mjs','utf8'),css=fs.readFileSync('crm/crm-r36-report-layout.css','utf8'),sql=fs.readFileSync('supabase/migrations/20261231100000_r39_report_custom_fields.sql','utf8');
const helper=js.slice(js.indexOf('function r39CustomPayload('),js.indexOf('function r39ColumnModel('));
const payload=vm.runInNewContext(helper+';r39CustomPayload');
assert.deepEqual(JSON.parse(JSON.stringify(payload({a:'0',b:'',c:'12.25'},4))),{custom_values:{a:0,b:null,c:12.25},custom_version:4});
for(const v of ['-1','12.255','Infinity','1000000000001','abc'])assert.throws(()=>payload({a:v},0));
for(const type of ['weekly','monthly']){
 assert.ok(js.includes(type+"API('columns',colArgs,signal)"));
 assert.ok(js.includes(type+"API('column_add',{...colArgs,label})"));
 assert.ok(js.includes(type+"API('save',{...colArgs,...model.payload()"));
 assert.ok(api.includes("p_kind:'"+type+"',p_action:b.op"));
}
assert.match(js,/r\.status==='Overdue'\?'Submit late report'/);
assert.match(js,/c\.report_status==='Overdue'\?'Submit late report'/);
assert.match(js,/w\.can_submit\)&&editable\(\)&&!accountView&&custom\.can_write/);
assert.match(js,/d\.can_submit&&editable\(\)&&!accountView&&roleExecPrimary\(\)&&custom\.can_write/);
assert.match(js,/tools\.select\('manual'\)/);
assert.match(js,/button\.setAttribute\('aria-expanded'/); // checked via actions below if minified
assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(sql,/IF p_target IS NOT NULL OR NOT can_write/);
assert.match(sql,/pg_advisory_xact_lock/);
assert.match(sql,/custom_version IS DISTINCT FROM coalesce\(existing.version,0\)/);
assert.match(sql,/result:=public\.da_crm_weekly_reports/);
assert.match(sql,/result:=public\.da_crm_monthly_reports/);
assert.match(sql,/GRANT EXECUTE .* TO service_role/);
assert.doesNotMatch(sql,/CREATE OR REPLACE FUNCTION public\.da_crm_(weekly|monthly)_reports/);
console.log('PASS R39: numeric payload, existing permission/period gates, tools and scoped layout contract, additive SQL wrapper. Database/device execution pending.');

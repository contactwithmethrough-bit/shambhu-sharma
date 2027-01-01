import assert from 'node:assert/strict';
import {createECDH,generateKeyPairSync,hkdfSync,createDecipheriv,createPublicKey,verify} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {pushConfig,validSubscription,encryptPush,sendPush,authorizedWorker} from '../server/web-push.mjs';
import {makePushWorker} from '../api/crm-push-worker.mjs';
const {privateKey}=generateKeyPairSync('ec',{namedCurve:'prime256v1'});
const env={CRM_WEB_PUSH_ENABLED:'true',CRM_WEB_PUSH_SUBJECT:'mailto:test@example.com',CRM_WEB_PUSH_WORKER_SECRET:'a'.repeat(64),CRM_WEB_PUSH_PRIVATE_JWK:JSON.stringify(privateKey.export({format:'jwk'})),CRM_SUPABASE_URL:'https://test.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'test'};
const cfg=pushConfig(env);assert(cfg);assert.equal(pushConfig({...env,CRM_WEB_PUSH_ENABLED:'false'}),null);
const receiver=createECDH('prime256v1'),pub=receiver.generateKeys(),auth=Buffer.alloc(16,7);
const sub={endpoint:'https://fcm.googleapis.com/fcm/send/demo',keys:{p256dh:pub.toString('base64url'),auth:auth.toString('base64url')}};
assert(validSubscription(sub));
for(const endpoint of ['http://fcm.googleapis.com/fcm/send/demo','https://localhost/push','https://fcm.googleapis.com.evil.test/push','https://foo@fcm.googleapis.com/push','https://fcm.googleapis.com:444/push'])assert.equal(validSubscription({...sub,endpoint}),null);
const msg={id:'12345678-1234-1234-1234-123456789abc'},buf=encryptPush(sub,msg);
const salt=buf.subarray(0,16),sender=buf.subarray(21,86),encrypted=buf.subarray(86);
const hk=(key,salt,info,len)=>Buffer.from(hkdfSync('sha256',key,salt,info,len));
const ikm=hk(receiver.computeSecret(sender),auth,Buffer.concat([Buffer.from('WebPush: info\0'),pub,sender]),32);
const dec=createDecipheriv('aes-128-gcm',hk(ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16),hk(ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12));
dec.setAuthTag(encrypted.subarray(-16));const result=Buffer.concat([dec.update(encrypted.subarray(0,-16)),dec.final()]);
assert.equal(result.at(-1),2);assert.deepEqual(JSON.parse(result.subarray(0,-1)),msg);
await sendPush(cfg,sub,msg,'test',async(url,opts)=>{
 assert.equal(url,sub.endpoint);assert.equal(opts.redirect,'error');assert.equal(opts.headers['Content-Encoding'],'aes128gcm');
 const token=opts.headers.Authorization.match(/t=([^,]+)/)[1],parts=token.split('.');
 assert.equal(JSON.parse(Buffer.from(parts[1],'base64url')).aud,'https://fcm.googleapis.com');
 assert(verify('sha256',Buffer.from(parts.slice(0,2).join('.')),{key:createPublicKey(privateKey),dsaEncoding:'ieee-p1363'},Buffer.from(parts[2],'base64url')));
 return {status:201};
});
assert(!authorizedWorker('Bearer wrong',cfg.secret));
let finished=false;
const worker=makePushWorker(env,async(url,opts)=>{
 if(url.endsWith('_claim'))return Response.json([{id:'a',lease:'b',notification_id:msg.id,subscription:sub}]);
 if(url.endsWith('_finish')){assert.equal(JSON.parse(opts.body).p_status,201);finished=true;return Response.json({ok:true});}
 return {status:201};
});
assert.equal((await worker(new Request('https://example.com',{method:'POST'}))).status,403);
assert.equal((await worker(new Request('https://example.com',{method:'POST',headers:{authorization:'Bearer '+cfg.secret}}))).status,200);assert(finished);
const sql=readFileSync('supabase/updates/r61_web_push.sql','utf8'),ui=readFileSync('crm/crm-r61-web-push.js','utf8'),sw=readFileSync('crm/crm-r61-push-sw.js','utf8');
for(const x of ['ENABLE ROW LEVEL SECURITY','FOR UPDATE OF q SKIP LOCKED','n.recipient_id=s.user_id','crm.r7_can','s.expires_at>now()','UNIQUE(subscription_id,notification_id)','p_status IN (404,410)','TO service_role'])assert(sql.includes(x));
assert(ui.includes('Notification.requestPermission()'));assert(ui.includes('sub.unsubscribe()'));assert(!sw.includes("addEventListener('fetch'"));assert(sw.includes('showNotification'));
console.log('PASS R61: encrypted payload roundtrip, VAPID signature, endpoint allowlist, worker auth/dispatch, SQL scope/lease and browser opt-in contracts. Mock transport only.');

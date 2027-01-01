import { createECDH, createPrivateKey, hkdfSync, createCipheriv, randomBytes, sign, timingSafeEqual } from 'node:crypto';
const b64 = b=>Buffer.from(b).toString('base64url');
const decode = s=>typeof s==='string'&&/^[A-Za-z0-9_-]+$/.test(s)?Buffer.from(s,'base64url'):Buffer.alloc(0);
export function validSubscription(s){
 if(!s||typeof s.endpoint!=='string'||s.endpoint.length>2048)return null;
 let u;try{u=new URL(s.endpoint);}catch{return null;}
 const h=u.hostname;
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||u.search||u.pathname==='/'||
 !(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(h)||h.endsWith('.push.apple.com')||h.endsWith('.notify.windows.com')))return null;
 const p=decode(s.keys?.p256dh),a=decode(s.keys?.auth);
 if(p.length!==65||p[0]!==4||a.length!==16)return null;
 try{const e=createECDH('prime256v1');e.generateKeys();e.computeSecret(p);}catch{return null;}
 return {endpoint:u.href,keys:{p256dh:b64(p),auth:b64(a)}};
}
export function pushConfig(env){
 try{
  if(env.CRM_WEB_PUSH_ENABLED!=='true'||!/^mailto:[^\s@]+@[^\s@]+$/.test(env.CRM_WEB_PUSH_SUBJECT||'')||!(/^[a-f0-9]{64}$/i.test(env.CRM_WEB_PUSH_WORKER_SECRET||'')))return null;
  const key=createPrivateKey({key:JSON.parse(env.CRM_WEB_PUSH_PRIVATE_JWK),format:'jwk'});
  if(key.asymmetricKeyDetails?.namedCurve!=='prime256v1')return null;
  const jwk=key.export({format:'jwk'});
  const publicKey=b64(Buffer.concat([Buffer.from([4]),decode(jwk.x),decode(jwk.y)]));
  return {key,publicKey,subject:env.CRM_WEB_PUSH_SUBJECT,secret:env.CRM_WEB_PUSH_WORKER_SECRET};
 }catch{return null;}
}
export function authorizedWorker(header,secret){
 const actual=Buffer.from(header||''),expected=Buffer.from('Bearer '+secret);
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
function expand(key,salt,info,len){return Buffer.from(hkdfSync('sha256',key,salt,info,len));}
export function encryptPush(sub,message){
 const receiver=decode(sub.keys.p256dh),auth=decode(sub.keys.auth);
 const sender=createECDH('prime256v1');const pub=sender.generateKeys();const salt=randomBytes(16);
 const ikm=expand(sender.computeSecret(receiver),auth,Buffer.concat([Buffer.from('WebPush: info\0'),receiver,pub]),32);
 const cek=expand(ikm,salt,Buffer.from('Content-Encoding: aes128gcm\0'),16),nonce=expand(ikm,salt,Buffer.from('Content-Encoding: nonce\0'),12);
 const clear=Buffer.concat([Buffer.from(JSON.stringify(message)),Buffer.from([2])]);
 if(clear.length>3900)throw Error('Push payload too large');
 const cipher=createCipheriv('aes-128-gcm',cek,nonce),enc=Buffer.concat([cipher.update(clear),cipher.final(),cipher.getAuthTag()]);
 const rs=Buffer.alloc(4);rs.writeUInt32BE(4096);
 return Buffer.concat([salt,rs,Buffer.from([pub.length]),pub,enc]);
}
export async function sendPush(cfg,raw,message,topic,fetcher=fetch){
 const sub=validSubscription(raw);if(!sub)return 410;
 const jwt=b64(JSON.stringify({typ:'JWT',alg:'ES256'}))+'.'+b64(JSON.stringify({aud:new URL(sub.endpoint).origin,exp:Math.floor(Date.now()/1000)+3600,sub:cfg.subject}));
 const signature=b64(sign('sha256',Buffer.from(jwt),{key:cfg.key,dsaEncoding:'ieee-p1363'}));
 const res=await fetcher(sub.endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers:{Authorization:'vapid t='+jwt+'.'+signature+', k='+cfg.publicKey,'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'3600',Urgency:'normal',Topic:topic},body:encryptPush(sub,message)});
 return res.status;
}

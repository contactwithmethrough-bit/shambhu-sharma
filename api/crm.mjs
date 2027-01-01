import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto';
import { pushConfig, validSubscription } from '../server/web-push.mjs';
import { dispatchAssignment, dispatchConfigured } from '../server/assignment-email-worker.mjs';
const b64uToBuf = s => (typeof s === 'string' && /^[A-Za-z0-9_-]+$/.test(s)) ? Buffer.from(s, 'base64url') : null;
function parseClientData(s) {
 const buf = b64uToBuf(s);
 if (!buf || buf.length > 4096) return null;
 try { const obj = JSON.parse(buf.toString('utf8')); return obj && typeof obj === 'object' ? { buf, obj } : null; } catch { return null; }
}
function parseAuthData(s) {
 const buf = b64uToBuf(s);
 if (!buf || buf.length < 37) return null;
 return { buf, rpIdHash: buf.subarray(0, 32), flags: buf[32], signCount: buf.readUInt32BE(33) };
}
function validSpkiKey(spkiB64u, alg) {
 const spkiBuf = b64uToBuf(spkiB64u);
 if (!spkiBuf || spkiBuf.length < 32 || (alg !== -7 && alg !== -257)) return null;
 try {
  const pubKey = createPublicKey({ key: spkiBuf, format: 'der', type: 'spki' });
  const expected = alg === -7 ? 'ec' : 'rsa';
  return pubKey.asymmetricKeyType === expected ? pubKey : null;
 } catch { return null; }
}
function verifyPasskeySig(spkiB64u, alg, authDataBuf, clientDataBuf, sigB64u) {
 const pubKey = validSpkiKey(spkiB64u, alg);
 const sigBuf = b64uToBuf(sigB64u);
 if (!pubKey || !sigBuf) return false;
 const signedData = Buffer.concat([authDataBuf, createHash('sha256').update(clientDataBuf).digest()]);
 try { return verify('sha256', signedData, pubKey, sigBuf); } catch { return false; }
}
const COOKIE = '__Host-da-crm';
const TTL = 8 * 3600;
const hash = s => createHash('sha256').update(s).digest('hex');
const fail = (status, message) => Object.assign(new Error(message), { status });
const loginId = s => typeof s === 'string' && /^[a-z0-9][a-z0-9._-]{2,63}$/.test(s.trim().toLowerCase()) ? s.trim().toLowerCase() : null;
const uuid = s => typeof s === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
const validVersion = n => Number.isSafeInteger(n) && n > 0;
const validDate = s => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(s);
const validMoney = n => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 999999999999.99 && Math.round(n * 100) / 100 === n;
const validReason = s => typeof s === 'string' && s.trim().length > 0 && s.trim().length <= 1000;
const validProof = (provider, ref) => {
 if (provider == null && ref == null) return true;
 if (typeof provider !== 'string' || typeof ref !== 'string' || !ref.trim() || ref.length > 1000) return false;
 if (provider === 'EXTERNAL_HTTPS' || provider === 'DRIVE_LINK') return /^https:\/\/[^\s]+$/.test(ref.trim());
 if (provider === 'SUPABASE_STORAGE') return !/^[\\/]/.test(ref.trim()) && !/\s/.test(ref.trim()) && !ref.includes('..') && !ref.includes('://');
 return false;
};
const r4ErrorMap = {
 FORBIDDEN:[403,'Access denied'],
 INVALID_INPUT:[400,'Invalid request parameters'],
 INVALID_ACTION:[400,'Unsupported payment action'],
 INVALID_ASSIGNEE:[400,'Selected team member is ineligible'],
 REASON_REQUIRED:[400,'Enter a reason'],
 CONFIRM_BANK_CHECK:[400,'Confirm bank payment check first'],
 CONFIRM_CORRECTION:[400,'Confirm the correction explicitly'],
 CONFIRM_REAL_CAMPAIGN_PAUSE:[400,'Confirm the actual campaign is paused'],
 R4_SERVICE_NOT_FOUND:[404,'Service not found'],
 R4_RECEIPT_NOT_FOUND:[404,'Receipt not found'],
 R4_PERIOD_NOT_FOUND:[404,'Billing period not found'],
 R4_CROSS_CUSTOMER_ALLOCATION:[403,'Cannot allocate across customers or mismatched services'],
 R4_SERVICE_NOT_IN_PERIOD:[400,'Service is not part of this billing period'],
 R6_ADVANCE_APPLIED_USE_REFUND:[400,'An applied prepaid month must be refunded through the refund workflow'],
 R6_RESERVED_FUNDS:[400,'Amount exceeds available unallocated cash after advance reservation'],
 R6_CANCEL_RESERVATION_FIRST:[409,'Cancel unused advance reservations before changing this receipt or service'],
 R6_ACTIVE_MONTHLY_ONLY:[400,'Choose an active monthly service'],
 R6_REFUND_REVIEW_REQUIRED:[409,'Existing refunds require ledger reconciliation before reserving advance'],
 R6_REVIEW_FEE_SCHEDULE:[409,'Review the service fee schedule before reserving or posting advance'],
 R6_INITIAL_PERIOD_REQUIRED:[400,'Create the first billing period before reserving future months'],
 R4_VERIFIED_RECEIPT_REQUIRED:[403,'Only verified receipts can be allocated'],
 R4_PENDING_CORRECTION_BLOCKS_ALLOCATION:[409,'Pending correction blocks new allocations on this receipt'],
 R4_EXCEEDS_RECEIPT_BALANCE:[400,'Allocation exceeds available receipt balance'],
 R4_EXCEEDS_SERVICE_BALANCE:[400,'Allocation exceeds service balance for this period'],
 R4_INVALID_REVERSAL:[400,'Invalid allocation reversal'],
 R4_SERVICE_NOT_ACTIVE:[403,'Service must be active'],
 R4_FULL_SERVICE_PAYMENT_REQUIRED:[403,'Full first payment or early-Live approval required'],
 R4_SERVICE_ADVANCE_REQUIRED:[403,'Verified advance required on this service'],
 R4_VERIFY_SERVICE_ADVANCE_FIRST:[403,'Verify an advance on this service first'],
 R4_DUPLICATE_LINKED_INTAKE_TX:[409,'Linked intake receipt is already counted canonically'],
 R4B_INVALID_IDEMPOTENCY_KEY:[400,'Idempotency key must be 8–128 characters'],
 R4B_IDEMPOTENCY_CONFLICT:[409,'Idempotency key already used with different request details'],
 R4B_INVALID_PROOF_REF:[400,'Invalid payment proof reference'],
 R4B_GST_AMOUNT_MISMATCH:[400,'Taxable + GST amount must equal the receipt amount'],
 R4B_DUPLICATE_TRANSACTION_REF:[409,'Transaction reference already exists on an active receipt'],
 R4B_PENDING_CORRECTION_BLOCKS_ALLOCATION:[409,'Pending correction blocks new allocations on this receipt'],
 R4B_CORRECTION_NOT_PENDING:[409,'Correction has already been reviewed'],
 R4B_CORRECTION_WOULD_INVALIDATE_ACTIVE_SERVICE:[409,'Correction would invalidate an active or live service'],
 R4B_USE_COORDINATED_SOURCE_CORRECTION:[409,'Use coordinated correction for legacy or intake receipts'],
 R4B_STALE_VERSION:[409,'Record changed; refresh and retry'],
 R4B_ACCOUNT_NOT_FOUND:[404,'Receiving account not found or inactive'],
 R4B_CUSTOMER_NOT_FOUND:[404,'Customer not found'],
 R4B_PACKAGE_NOT_FOUND:[404,'Billing package not found'],
 R4B_INVALID_CATALOG_SERVICE:[400,'Invalid catalog service'],
 R4B_SERVICE_NOT_ACTIVATABLE:[400,'Service cannot be activated in its current state'],
 R4B_SERVICE_BILLING_REVIEW_REQUIRED:[403,'Resolve service billing details before activation'],
 R4B_VERIFY_ADVANCE_BEFORE_ACTIVATE:[403,'Verify and allocate an advance before activating'],
 R4B_INVALID_STATE_TRANSITION:[400,'Invalid service state transition'],
 R4B_INVALID_AMOUNT:[400,'Enter a valid positive amount'],
 R4B_INVALID_DATE:[400,'Enter a valid date'],
 R4B_MONTHLY_ONLY:[400,'Action applies to monthly services only'],
 R4B_RECURRING_ONLY:[400,'Action applies to recurring packages only'],
 R4B_ONE_TIME_ONLY:[400,'Action applies to one-time services only'],
 R4B_CANNOT_MODIFY_FROZEN_PERIOD:[400,'Cannot modify a frozen billing period'],
 R4B_SEPARATE_PACKAGE_SINGLE_SERVICE:[400,'Separate package allows only one active service'],
 R4B_BILLING_KIND_MISMATCH:[400,'Service billing type does not match package kind'],
 R4B_MEMBER_NOT_ACTIVE:[404,'Active package member not found'],
 R4B_PERIOD_ALREADY_EXISTS:[409,'Billing period already exists'],
 R4B_CREATE_INITIAL_PERIOD_FIRST:[400,'Create the initial billing period first'],
 R4B_SERVICE_FEE_REQUIRED:[400,'Positive service fee required'],
 R4B_NO_BILLABLE_MEMBERS:[400,'No billable services in this package'],
 R4B_INSTALLMENTS_ALREADY_DEFINED:[409,'Installments already defined for this service period'],
 R4B_INSTALLMENT_SUM_EXCEEDS_FEE:[400,'Installment total exceeds frozen service fee'],
 R4B_EXCEEDS_INSTALLMENT_BALANCE:[400,'Allocation exceeds installment milestone balance'],
 R4B_RECEIVING_ACCOUNT_REQUIRED:[400,'Choose a receiving account or destination'],
 R4B_RECEIPT_NOT_PENDING:[409,'Receipt is not pending verification'],
 R4B_RECEIPT_ALREADY_VOID:[409,'Receipt is already void'],
 R4B_INVALID_SOURCE_TYPE:[400,'Invalid receipt source type'],
 R4B_INVALID_ROLE:[400,'Invalid developer role'],
 R4B_FIRST_LIVE_APPROVAL_NOT_AVAILABLE:[400,'Early-Live approval is not available for this service'],
 R4B_ASSIGNED_DEVELOPER_REQUIRED:[403,'Only the assigned developer can record Live'],
 R4B_ALREADY_LIVE:[409,'Service is already Live'],
 R4B_HOLD_NOT_AVAILABLE:[400,'Service hold is not available'],
 R4B_RESUME_NOT_AVAILABLE:[400,'Service resume authorization is not available'],
 R4B_VERIFY_RENEWAL_FIRST:[403,'Verify next-month renewal payment before authorizing resume'],
 R4B_RESUME_AUTHORIZATION_REQUIRED:[403,'Admin resume authorization required before going Live'],
 R4B_SERVICE_HELD:[400,'Promises are disabled while a service is on hold'],
 R4B_INVALID_PROMISE_DATE:[400,'Choose a promise date on or after today'],
 R4B_PERIOD_ALREADY_PAID:[400,'This period is already paid in full'],
 R4B_ALLOCATION_NOT_FOUND:[404,'Allocation not found on this receipt'],
 R5_REFUND_EXCEEDS_CASH:[400,'Cumulative refund cannot exceed refundable verified cash'],
 R5_SERVICE_REFUND_EXCEEDS_PAID:[400,'Service refund cannot exceed net collected amount for that service'],
 R5_REFUND_ALLOCATION_MISMATCH:[400,'Service refund split must equal total refund amount'],
 R5_OPERATIONAL_STOP_CONFIRM_REQUIRED:[400,'Confirm all active campaigns, work, and billing must be stopped before permanent closure'],
 R5_NO_REFUNDABLE_CASH:[400,'No refundable verified payment found for this customer'],
 R5_CANNOT_CANCEL_REFUNDED_RECEIPT:[409,'Receipts with recorded refunds cannot be cancelled'],
 R5_SERVICE_PERMANENTLY_CLOSED:[403,'This service is permanently closed; active updates are blocked'],
 R5_INVALID_DESIGN_APPROVAL:[400,'Design approval must be Pending, Approved, or Changes Required'],
 UNKNOWN_ACTION:[400,'Unsupported R5 operation']
};
const progressService = field => ({google:'google ads',meta:'meta ads',website:'website',whatsapp:'whatsapp api',crm:'crm',app:'app development',seo:'seo'})[String(field||'').split('_')[0]];
const activeProgressService = (p,label) => Array.isArray(p?.services)&&p.services.some(s=>s.state==='ACTIVE'&&String(s.label||'').trim().toLowerCase()===label);
const password = s => typeof s === 'string' && s.length >= 12 && s.length <= 72 && Buffer.byteLength(s) <= 72;
const email = s => typeof s === 'string' && s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const roleTypes = { admin:['ADMIN'], primary:['PRIMARY_DEV'], major:['MAJOR_DEV'], both:['PRIMARY_DEV','MAJOR_DEV'], rm:['RM'], customer:['CUSTOMER'] };
const cookie = (token,age) => `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`;
const tokenOf = req => (req.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
function config(env) {
 const {CRM_SUPABASE_URL:url,CRM_SUPABASE_SERVICE_ROLE_KEY:service,CRM_SUPABASE_ANON_KEY:anon,CRM_ORIGIN:origin} = env;
 if (!url||!service||!anon||!origin) throw fail(503,'CRM staging configuration is incomplete');
 let base, allowed; try { base=new URL(url);allowed=new URL(origin); } catch {throw fail(503,'Invalid CRM configuration');}
 if (base.protocol!=='https:'||allowed.protocol!=='https:'||base.username||base.password||base.search||base.hash||base.pathname!=='/'||allowed.origin!==origin) throw fail(503,'Invalid CRM configuration');
 return {base:base.origin,service,anon,origin};
}
function client(c,fetcher) {
 async function call(path,body,admin=true,method='POST') {
  const key=admin?c.service:c.anon;
  let res;try{res=await fetcher(c.base+path,{method,headers:{apikey:key,Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(10000)});}catch{throw fail(503,'Database or authentication service unavailable');}
  let data;try{data=await res.json()}catch{throw fail(503,'Unexpected provider response');}
  if(!res.ok){
   if(data.message==='SESSION_REQUIRED')throw fail(401,'Login required');
   if(data.message==='DAILY_ENTRY_COUNT_MISMATCH')throw fail(400,'Check entered leads: zero requires no known leads for that date; completion requires lead records.');
   if(path.endsWith('/da_crm_lifecycle_v2')){
    const errors={VERIFY_ADVANCE_FIRST:'Verify a positive advance payment before assigning the team or marking Live.',VERIFY_RENEWAL_FIRST:'Verify a payment for the next month before restarting.',ASSIGN_TEAM_FIRST:'Assign a Primary Developer first.',LIFECYCLE_DATE_MANAGED:'Campaign start is recorded when the developer marks Live.',AGREED_AMOUNT_REQUIRED:'Enter positive service fees before activation.',INVALID_MONTH_OR_SCOPE:'Choose a valid payment month or service.',INVALID_PAYMENT:'Check amount and received date.',PAYMENT_EXCEEDS_BALANCE:'Payment exceeds the remaining balance, including pending receipts.',INVALID_PROMISE_DATE:'Choose a promise date on or after the next payment date and today.',INVALID_EXTENSION:'Enter 1–180 additional days.',REASON_REQUIRED:'Enter a reason.',RESUME_AUTHORIZATION_REQUIRED:'Admin must authorize restart after verifying next month advance.',RESUME_NOT_AVAILABLE:'Restart is not available.',CAMPAIGN_NOT_LIVE:'Campaign must have been Live first.',USE_PAYMENT_V2_ACTION:'Use Add Payment in the V2 payment panel.',FULL_FIRST_PAYMENT_REQUIRED:'Verify the full first-month payment or get Admin approval before Live.',ASSIGNED_DEVELOPER_REQUIRED:'Only the assigned Primary Developer can record actual Live.',INVALID_FIRST_PROMISE:'Choose a valid first balance promise date.',FIRST_LIVE_APPROVAL_NOT_AVAILABLE:'First Live approval is not available.',SERVICE_NOT_ACTIVE:'This service is not active on the project.'};
    if(Object.hasOwn(errors,data.message))throw fail(data.code==='42501'?403:400,errors[data.message]);
   }
   if(path.endsWith('/da_crm_project_checklist')){
    const messages={'TASK IS CONTROLLED BY EXISTING WORKFLOW':'This task is synchronized from its original workflow and cannot be checked manually.','CHOOSE A MATCHING REVIEW FROM THIS SERVICE':'Choose the matching review from this service and assignment period.','SUPER ADMIN EDIT MODE REQUIRED TO CHANGE REVIEW LINK':'Only Super Admin Edit Mode can correct an existing review link.','TIMELINE VERSION CHANGED':'Timeline changed. Refresh before updating.','ONLY ASSIGNED DEVELOPER OR SUPER ADMIN EDIT MODE':'Only the assigned developer or Super Admin Edit Mode can edit this checklist.'};
    if(Object.hasOwn(messages,data.message))throw fail(data.code==='40001'?409:data.code==='42501'?403:400,messages[data.message]);
   }
   if(path.endsWith('/da_crm_payment_correction')){
    const messages={REASON_REQUIRED:'Enter a reason.',TARGET_MONTH_NOT_FOUND:'Choose an existing payment month.',PAYMENT_EXCEEDS_BALANCE:'Payment would exceed the remaining amount.',CORRECTION_WOULD_INVALIDATE_ACTIVE_PAYMENT:'Cannot remove the only verified advance for an assigned or active project.',CANNOT_CHANGE_FUTURE_CYCLE:'Cannot move a payment into a future billing cycle.',CORRECTION_ALREADY_PENDING:'Review the existing correction first.',RECEIPT_CHANGED_REJECT_CORRECTION:'Payment changed. Reject this request and refresh.',CORRECTION_NOT_PENDING:'Correction already reviewed.',RECEIPT_NOT_EDITABLE:'Payment is not editable.'};
    if(Object.hasOwn(messages,data.message))throw fail(data.code==='40001'?409:400,messages[data.message]);
   }
   if(path.endsWith('/da_crm_intake_v3')&&data.message==='NOT_ENROLLED')throw fail(404,'Advance-first not enrolled');
   if(path.endsWith('/da_crm_customer_workspace')){
    const errors={ACCOUNT_ALREADY_LINKED_OR_INVALID:'Customer already has a linked login. Refresh.',ACCOUNT_ALREADY_EXISTS_USE_LINK:'Login already exists. Link the existing customer account instead.',INVALID_ACCOUNT_DETAILS:'Check login ID and customer email. Update the customer record before using a different email.',INVALID_PORTAL_ACCOUNT:'Choose an active customer login.',REASON_REQUIRED:'Enter a reason.'};
    if(Object.hasOwn(errors,data.message))throw fail(400,errors[data.message]);
    if(data.code==='23505')throw fail(409,'This login is already linked or exists. Refresh; do not create a duplicate.');
   }
   if(data.message==='VERIFY_INTAKE_ADVANCE_FIRST')throw fail(403,'Verify the first advance before adding services or activating.');
   if(data.message==='LINKED_ADVANCE_REQUIRES_COORDINATED_CORRECTION')throw fail(409,'Allocated advance needs a coordinated correction. This is not available yet.');
   if(data.message==='ADVANCE_EXCEEDS_UNALLOCATED')throw fail(400,'Amount exceeds the unallocated verified advance.');
   if(path.endsWith('/da_crm_meeting_links')){
    if(data.code==='42501')throw fail(403,'Access denied');
    if(data.code==='40001')throw fail(409,'This link changed or was archived. Refresh links and try again.');
    if(['22023','22P02','23502','23514'].includes(data.code))throw fail(400,'Check the meeting link or recipients.');
    if(['PGRST202','42883','42P01'].includes(data.code))throw fail(503,'Meeting links are unavailable until the CRM meeting setup is complete.');
    throw fail(503,'Meeting links could not be loaded right now. Please try again.');
   }
   if(path.endsWith('/da_crm_r7_support')){
    if(data.code==='42501')throw fail(403,'Access denied');
    if(data.code==='40001'||data.code==='23505')throw fail(409,'Ticket changed. Reopen the ticket and try again.');
    if(['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,'Invalid support details or resolution date.');
    throw fail(503,'Support unavailable. Verify the V118 database migration.');
   }
   if(path.endsWith('/da_crm_r4_foundation')||path.endsWith('/da_crm_r4_payments')||path.endsWith('/da_crm_r4_payment_views')||path.endsWith('/da_crm_r5_operations')||path.endsWith('/da_crm_r5_developer_payment_history')||path.endsWith('/da_crm_r6_wallet')||path.endsWith('/da_crm_r6_advance')){
    if(Object.hasOwn(r4ErrorMap,data.message)){const [st,msg]=r4ErrorMap[data.message];throw fail(st,msg);}
    if(data.code==='42501')throw fail(403,'Access denied');
    if(data.code==='40001'||data.code==='23505')throw fail(409,'Record changed or duplicate entry detected');
    if(['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,'Invalid payment request details');
    throw fail(503,'Payment service operation failed');
   }
   if(path.includes('/da_crm_passkey_')){
    if(res.status===404||['PGRST202','42883','42P01'].includes(data.code))throw fail(503,'Biometric setup needs the passkey SQL migration first. Use password login.');
    if(data.code==='23505')throw fail(409,'This Face ID or Fingerprint is already registered on an account.');
   }
   if(data.code==='42501')throw fail(403,'Access denied');
   if(data.message==='INVALID_START_DATE')throw fail(400,'First LIVE date cannot be in the future or before 2000');
   if(data.message==='HISTORICAL_START_REQUIRES_CONFIRMATION')throw fail(400,'Confirm verified uninterrupted past LIVE history');
   if((path.endsWith('/da_crm_leads')||path.endsWith('/da_crm_smart_import')||path.endsWith('/da_crm_account_view'))&&['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,({INVALID_PORTAL_LOGIN:'Choose an existing active Customer login; no staff accounts allowed',UNLINK_FIRST:'Unlink the existing customer login first',INVALID_FIELD_LABEL:'Enter a unique custom heading; standard headings are reserved',INVALID_CUSTOM_VALUES:'Custom fields changed; refresh the campaign and check the values',INVALID_LEAD_DETAILS:'Enter a phone or email and valid lead date/details',INVALID_GENERATED_TIME:'Source generation time cannot be after CRM entry',FIELD_LIMIT:'Maximum 40 custom columns per campaign',INVALID_ROWS:'Import 1–200 valid rows per batch',INVALID_MAPPING:'Check mapped columns and refresh if a custom column changed',INVALID_SOURCE_ID:'Invalid external lead ID or conflicting request; preview again',BACKFILL_REQUIRES_FIELDS:'Map an external lead ID and at least one visible custom column',BACKFILL_REQUIRES_UNIQUE_IDS:'Each row must have a unique external lead ID to update missing fields',INVALID_FOLLOWUP:'Select a valid calling status'})[data.message]||'Invalid lead details or option; check values');
   if(path.endsWith('/da_crm_r42_weekly_monitor')&&['PGRST202','42883','42P01'].includes(data.code))throw fail(503,'Weekly monitoring requires the R42 database update.');
   if(path.endsWith('/da_crm_r39_report_entry')&&['PGRST202','42883','42P01'].includes(data.code))throw fail(503,'R39 report columns require the database migration first.');
   if(path.endsWith('/da_crm_r39_report_entry')&&['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,({INVALID_FIELD_LABEL:'Enter a unique custom metric label, not a standard metric.',FIELD_LIMIT:'Maximum 20 custom columns per campaign/report type.',INVALID_CUSTOM_VALUES:'Check custom report values and refresh if columns changed.',NOT_ELIGIBLE:'This reporting period is not eligible.'})[data.message]||'Check report values, date range and CSV mapping.');
   if(path.endsWith('/da_crm_monthly_reports')&&['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,({CAMPAIGN_ID_MISMATCH:'CSV campaign ID does not match the bound campaign',INVALID_SOURCE:'Check CSV date range, mapping and INR confirmation',REQUIRED_MANUAL_TOTALS:'Enter Total Budget and Total Leads',INVALID_CONVERSIONS:'Enter whole-number Total Conversions',REPORT_DATE_MISMATCH:'Reporting dates changed; reopen the report',NOT_ELIGIBLE:'Campaign is not eligible in this month'})[data.message]||'Check required monthly report fields and dates');
   if(['22023','22P02','22003','22007','22008','23502','23514'].includes(data.code))throw fail(400,'Invalid project or payment details; check required fields and options');
   if(data.code==='40001'||data.code==='23505')throw fail(409,'Record changed or already exists');
   if(path.includes('/token?')&&[400,401,422].includes(res.status))throw fail(401,'Incorrect User ID or password');
   if(res.status===429)throw fail(429,'Too many requests; try later');
   if(path.includes('/admin/users')&&[400,422].includes(res.status))throw fail(400,'Authentication account rejected; check email and password');
   throw fail(503,'Operation failed; check staging provider logs');
  }
  return data;
 }
 return {
  rpc:(name,body)=>call('/rest/v1/rpc/da_crm_'+name,body),
  signIn:(email,password)=>call('/auth/v1/token?grant_type=password',{email,password},false),
  create:(email,password)=>call('/auth/v1/admin/users',{email,password,email_confirm:true}),
  setPassword:(id,password)=>call('/auth/v1/admin/users/'+id,{password},true,'PUT'),
  async ensurePrivateBucket(bucket){
   const res=await fetcher(c.base+'/storage/v1/bucket',{method:'POST',headers:{apikey:c.service,Authorization:`Bearer ${c.service}`,'Content-Type':'application/json'},body:JSON.stringify({id:bucket,name:bucket,public:false}),signal:AbortSignal.timeout(10000)});
   if(!res.ok&&res.status!==409){let d={};try{d=await res.json();}catch{}if(!String(d?.message||'').toLowerCase().includes('already exists'))throw fail(503,'Private proof storage unavailable');}
  },
  async uploadPrivateObject(bucket,key,bytes,mime){
   await this.ensurePrivateBucket(bucket);
   const res=await fetcher(c.base+'/storage/v1/object/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{apikey:c.service,Authorization:`Bearer ${c.service}`,'Content-Type':mime,'x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw fail(503,'Unable to store private payment proof');
  },
  async signPrivateObject(bucket,key,expiresIn=120){
   const res=await fetcher(c.base+'/storage/v1/object/sign/'+bucket+'/'+key.split('/').map(encodeURIComponent).join('/'),{method:'POST',headers:{apikey:c.service,Authorization:`Bearer ${c.service}`,'Content-Type':'application/json'},body:JSON.stringify({expiresIn}),signal:AbortSignal.timeout(10000)});
   let data={};try{data=await res.json();}catch{}
   if(!res.ok||typeof data?.signedURL!=='string')throw fail(404,'Proof file not available');
   const path=data.signedURL.startsWith('/')?data.signedURL:'/'+data.signedURL;
   return c.base+(path.startsWith('/storage/v1')?path:'/storage/v1'+path);
  }
 };
}
export function makeHandler({env=process.env,fetcher=fetch}={}) {
 return async req=>{
  const headers={'Content-Type':'application/json','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer'};
  const reply=(status,body,extra={})=>new Response(JSON.stringify(body),{status,headers:{...headers,...extra}});
  try{
   if(req.method!=='POST')return reply(405,{error:'Method not allowed'},{Allow:'POST'});
   const c=config(env);
   // Keep same-origin enforcement; allow only the explicit company alias on the existing CRM deployment.
   const requestOrigin=new URL(req.url).origin;
   const companyAlias=c.origin==='https://shambhu-sharma-ecru.vercel.app'&&requestOrigin==='https://app.digitaladbird.com';
   if(req.headers.get('origin')!==requestOrigin||(requestOrigin!==c.origin&&!companyAlias))return reply(403,{error:'Origin denied'});
   if(!req.headers.get('content-type')?.startsWith('application/json'))return reply(415,{error:'JSON required'});
   if(Number(req.headers.get('content-length')||0)>4194304)return reply(413,{error:'Request too large'});
   const raw=await req.text();if(Buffer.byteLength(raw)>4194304)return reply(413,{error:'Request too large'});
   let b;try{b=JSON.parse(raw);}catch{return reply(400,{error:'Invalid JSON'});}
   if(!b||typeof b!=='object'||Array.isArray(b))return reply(400,{error:'Invalid request'});
   const isBulkImport=(b.action==='leads'&&b.op==='bulk_add')||(b.action==='smart_import'&&['mapping','import','backfill'].includes(b.op))||(b.action==='accountView'&&((b.module==='smart_import'&&['mapping','import','backfill'].includes(b.op))||(b.module==='leads'&&b.op==='bulk_add')));
   const isR5Upload=b.action==='r5'&&b.op==='proof_upload';
   const maxBytes=isR5Upload?4194304:b.action==='workspace_profile'&&b.op==='save'?196608:isBulkImport?131072:b.action==='r5'?32768:8192;
   if(Buffer.byteLength(raw)>maxBytes)return reply(413,{error:'Request too large'});
   const db=client(c,fetcher);
   const v2Available=c.base==='https://kudegfuoyuvneflouozl.supabase.co';
   // UI configuration hint only. Database gates remain authoritative.
   const withAssignmentEmailFlag=user=>({...user,assignmentEmailConfigured:!!(Array.isArray(user?.roles)&&user.roles.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')&&user.auditMode!==true&&!user.mustChangePassword&&c.base==='https://kudegfuoyuvneflouozl.supabase.co'&&['https://app.digitaladbird.com','https://shambhu-sharma-ecru.vercel.app'].includes(requestOrigin)&&dispatchConfigured(env))});
   if(b.action==='login'){
    const uid=loginId(b.loginId);if(!uid||typeof b.password!=='string'||b.password.length>256)return reply(401,{error:'Incorrect User ID or password'});
    const found=await db.rpc('login_lookup',{p_login:uid,p_key:hash('login:'+uid)});
    if(found.limited)return reply(429,{error:'Too many attempts; try again in 15 minutes'});
    if(!found.id)return reply(401,{error:'Incorrect User ID or password'});
    const auth=await db.signIn(found.email,b.password);
    if(auth.user?.id!==found.id)return reply(401,{error:'Incorrect User ID or password'});
    const token=randomBytes(32).toString('base64url');
    const user=await db.rpc('session_create',{p_id:found.id,p_version:found.version,p_hash:hash(token)});
    return reply(200,{user:withAssignmentEmailFlag(user)},{'Set-Cookie':cookie(token,TTL)});
   }
   if(b.action==='passkey_login_options'){
    const rpId=new URL(requestOrigin).hostname;
    const rawId=typeof b.loginId==='string'?b.loginId.trim():'';
    const uid=rawId?loginId(rawId):null;
    if(rawId&&!uid)return reply(400,{error:'Enter a valid User ID or leave it blank'});
    let allowCredentials=[];
    if(uid){
     const found=await db.rpc('passkey_lookup',{p_login_id:uid});
     if(Array.isArray(found?.credential_ids))allowCredentials=found.credential_ids;
     if(!allowCredentials.length)return reply(404,{error:'No Face ID or Fingerprint set up for this User ID. Sign in with password and set it up in Menu → Biometric Setup.'});
    }
    const challenge=randomBytes(32).toString('base64url');
    await db.rpc('passkey_challenge',{p_challenge:challenge,p_purpose:'login',p_rp_id:rpId,p_login_id:uid||null});
    return reply(200,{challenge,rpId,allowCredentials});
   }
   if(b.action==='passkey_login_verify'){
    if(typeof b.credentialId!=='string'||b.credentialId.length<16||b.credentialId.length>512)return reply(400,{error:'Invalid biometric credential'});
    const rpId=new URL(requestOrigin).hostname;
    let cred,consumed,nextSignCount=0;
    if(b.mode==='native_android'){
     if(typeof b.challenge!=='string'||b.challenge.length<20||typeof b.signature!=='string'||b.signature.length<16)return reply(401,{error:'Biometric verification failed'});
     consumed=await db.rpc('passkey_consume_challenge',{p_challenge:b.challenge,p_purpose:'login',p_rp_id:rpId});
     if(!consumed?.found)return reply(401,{error:'Biometric request expired. Please try again.'});
     cred=await db.rpc('passkey_lookup',{p_credential_id:b.credentialId});
     if(!cred?.found)return reply(401,{error:'This Face ID / Fingerprint is not registered. Sign in with password and set it up first.'});
     if(consumed.login_id&&cred.login_id!==consumed.login_id)return reply(401,{error:'Biometric does not match the entered User ID'});
     const pubKey=validSpkiKey(cred.public_key_spki,Number(cred.alg));
     const sigBuf=b64uToBuf(b.signature);
     const signedBytes=Buffer.from(rpId+'|'+b.challenge,'utf8');
     let ok=false;try{ok=!!(pubKey&&sigBuf&&verify('sha256',signedBytes,pubKey,sigBuf));}catch{ok=false;}
     if(!ok)return reply(401,{error:'Biometric signature verification failed'});
     nextSignCount=Number(cred.sign_count||0)+1;
    }else{
     const cd=parseClientData(b.clientDataJSON);
     const ad=parseAuthData(b.authenticatorData);
     if(!cd||!ad||cd.obj.type!=='webauthn.get'||cd.obj.origin!==requestOrigin||typeof cd.obj.challenge!=='string')return reply(401,{error:'Biometric verification failed'});
     consumed=await db.rpc('passkey_consume_challenge',{p_challenge:cd.obj.challenge,p_purpose:'login',p_rp_id:rpId});
     if(!consumed?.found)return reply(401,{error:'Biometric request expired. Please try again.'});
     const expectedRpHash=createHash('sha256').update(rpId).digest();
     if(!ad.rpIdHash.equals(expectedRpHash)||(ad.flags&0x01)===0||(ad.flags&0x04)===0)return reply(401,{error:'Device biometric verification required'});
     cred=await db.rpc('passkey_lookup',{p_credential_id:b.credentialId});
     if(!cred?.found)return reply(401,{error:'This Face ID / Fingerprint is not registered. Sign in with password and set it up first.'});
     if(consumed.login_id&&cred.login_id!==consumed.login_id)return reply(401,{error:'Biometric does not match the entered User ID'});
     if(!verifyPasskeySig(cred.public_key_spki,Number(cred.alg),ad.buf,cd.buf,b.signature))return reply(401,{error:'Biometric signature verification failed'});
     const prevCount=Number(cred.sign_count||0);
     if(prevCount>0&&ad.signCount<=prevCount)return reply(401,{error:'Biometric security check failed. Re-register this device.'});
     nextSignCount=ad.signCount;
    }
    const found=await db.rpc('login_lookup',{p_login:cred.login_id,p_key:hash('login:'+cred.login_id)});
    if(found.limited)return reply(429,{error:'Too many attempts; try again in 15 minutes'});
    if(!found.id||found.id!==cred.user_id)return reply(401,{error:'Account is unavailable or disabled'});
    await db.rpc('passkey_touch',{p_id:cred.id,p_sign_count:nextSignCount});
    const token=randomBytes(32).toString('base64url');
    const user=await db.rpc('session_create',{p_id:found.id,p_version:found.version,p_hash:hash(token)});
    return reply(200,{user:withAssignmentEmailFlag(user)},{'Set-Cookie':cookie(token,TTL)});
   }
   const token=tokenOf(req);
   if(!/^[A-Za-z0-9_-]{43}$/.test(token))return reply(401,{error:'Login required'});
   const p_hash=hash(token);
   if(b.action==='logout'){try{await db.rpc('r61_push_session_logout',{p_hash});}catch{}await db.rpc('logout',{p_hash});return reply(200,{ok:true},{'Set-Cookie':cookie('',0)});}
   const me=await db.rpc('me',{p_hash});
   // Session authority is read from PostgreSQL; requests never supply an override flag.
   const isSuper=me.roles?.includes('SUPER_ADMIN')===true;
   let superEdit=false;
   if(isSuper&&!me.mustChangePassword){
    try{superEdit=(await db.rpc('super_edit_mode',{p_hash,p_action:'read',p_enabled:false}))?.enabled===true;}catch(e){if(b.action==='setEditMode')throw e;}
   }
   superEdit=superEdit&&!me.auditMode;
   if(b.action==='me')return reply(200,{user:withAssignmentEmailFlag({...me,superEditMode:superEdit})});
   if(b.action==='setEditMode'){
    if(!isSuper||me.mustChangePassword)return reply(403,{error:'Super Admin only'});
    if(typeof b.enabled!=='boolean'||Object.keys(b).some(k=>!['action','enabled'].includes(k)))return reply(400,{error:'Invalid edit mode request'});
    if(me.auditMode===true)await db.rpc('set_audit_mode',{p_hash,p_enabled:false});
    const mode=await db.rpc('super_edit_mode',{p_hash,p_action:'set',p_enabled:b.enabled});
    return reply(200,{user:withAssignmentEmailFlag({...me,auditMode:false,superEditMode:mode?.enabled===true})});
   }
   if(me.mustChangePassword&&b.action!=='changePassword')return reply(403,{error:'Change your temporary password first'});
   if(b.action==='r61_push'){
    if(me.auditMode===true)return reply(403,{error:'Open your own workspace first'});
    const cfg=pushConfig(env),op=b.op;
    if(!['status','enable','disable'].includes(op))return reply(400,{error:'Invalid push operation'});
    if(op==='status')return reply(200,{configured:!!cfg,publicKey:cfg?.publicKey||null});
    const sub=validSubscription(b.subscription);
    if(!sub)return reply(400,{error:'Invalid browser push subscription'});
    if(op==='enable'&&!cfg)return reply(503,{error:'Browser push is not configured'});
    return reply(200,{result:await db.rpc('r61_push_subscription',{p_hash,p_action:op,p_data:sub})});
   }
   // Role separation: actual session roles, never browser-provided view/role.
   const managementRole=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
   const actualRM=!managementRole&&me.roles?.includes('RM');
   const actualDev=!managementRole&&!actualRM&&me.roles?.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV');
   const primaryDev=actualDev&&me.roles.includes('PRIMARY_DEV');
   const majorDev=actualDev&&me.roles.includes('MAJOR_DEV');
   const actualCustomer=me.roles?.length===1&&me.roles[0]==='CUSTOMER';
   if(b.action==='createUser'&&(!managementRole||(!me.roles.includes('SUPER_ADMIN')&&['admin','rm'].includes(b.type))))
    return reply(403,{error:'Only Super Admin may create Admin or RM accounts'});
   if(b.action==='project_progress'&&b.op==='save'&&!actualDev&&!superEdit)return reply(403,{error:'Only assigned developers may update progress'});
   if(b.action==='project_review'){
    if(b.op==='submit'&&!actualDev&&!superEdit)return reply(403,{error:'Only assigned developers may submit creatives'});
    if(['review','release'].includes(b.op)&&!managementRole)return reply(403,{error:'Only Admin or Super Admin may review or release creatives'});
    if(b.op==='customer_decide'&&!actualCustomer&&!actualDev&&!actualRM&&!superEdit)return reply(403,{error:'Customer or confirmed staff response required'});
   }
   if(b.action==='r5'){
    if(['primary_work_save','creative_save','creative_edit','creative_delete','campaign_cycle_select'].includes(b.op)&&!actualDev&&!superEdit)return reply(403,{error:'Developer execution only'});
    if(b.op==='creative_approve'&&!managementRole)return reply(403,{error:'Company approval requires management'});
    if(['note_add','note_edit'].includes(b.op)&&!superEdit&&(!(actualRM||actualDev)||(b.op==='note_add'&&(b.data?.note_channel!==(actualRM?'RM':'DEVELOPER')||(actualDev&&!b.data?.r4_service_id)))))return reply(403,{error:'Only assigned staff may edit their own note channel'});
    if(b.op==='major_work_save'){
     const approvalOnly=!!b.data&&Object.keys(b.data).every(k=>['r4_service_id','design_approval','idempotency_key'].includes(k))&&['APPROVED','CHANGES_REQUIRED','PENDING'].includes(b.data.design_approval);
     if(!superEdit&&(managementRole?!approvalOnly:!majorDev||Object.hasOwn(b.data||{},'design_approval')))return reply(403,{error:'Developer stages and management design approval must be saved separately'});
    }
   }
   if(b.action==='core'&&b.op==='progress'){
    const field=b.data?.field||'';
    const allowed=superEdit||(field==='rm_note'?actualRM:field==='developer_note'?false:field.endsWith('_approval')?managementRole:/^(website|crm|seo|app|whatsapp)_/.test(field)?majorDev:primaryDev);
    if(!allowed)return reply(403,{error:'This progress field belongs to another role'});
   }
   if(b.action==='campaigns'&&['business_add','campaign_add','campaign_edit','status','improvement'].includes(b.op)&&!primaryDev&&!superEdit)return reply(403,{error:'Campaign execution belongs to assigned Primary Developer'});
   if(['weekly_reports','monthly_reports'].includes(b.action)&&['save','mapping','column_add'].includes(b.op)&&!primaryDev&&!superEdit)return reply(403,{error:'Report editing belongs to assigned Primary Developer'});
   if(b.action==='reports'&&b.op==='save'&&!superEdit&&!(b.data?.source_role==='RM'?actualRM:primaryDev))return reply(403,{error:'Only the report owner role may edit'});
   if(b.action==='leads'){
    if(['field_add','field_edit','bulk_add','lead_edit'].includes(b.op)&&!primaryDev&&!superEdit)return reply(403,{error:'Lead entry belongs to assigned Primary Developer'});
    if(b.op==='followup'&&!actualRM&&!actualCustomer&&!superEdit)return reply(403,{error:'Follow-ups belong to RM or the customer'});
   }
   if(b.action==='smart_import'&&['mapping','import','backfill'].includes(b.op)&&!primaryDev&&!superEdit)return reply(403,{error:'Lead import belongs to assigned Primary Developer'});
   if(['project_timeline','project_checklist'].includes(b.action)){
    if(!v2Available)return reply(403,{error:'Project timeline is not enabled'});
    const d=b.data,op=b.op,checklist=b.action==='project_checklist',keys={read:['service_id'],start:['service_id','setup','days'],extend:['service_id','version','days','reason'],external_wait:['service_id','version','reason'],external_resume:['service_id','version'],...(checklist?{set_task:['service_id','version','task_day','task_id','checked'],link_review:['service_id','version','review_group','series_id']}:{mark_done:['service_id','version','day']})};
    if(!Object.hasOwn(keys,op)||!d||typeof d!=='object'||Array.isArray(d)||Object.keys(b).some(k=>!['action','op','data'].includes(k))||Object.keys(d).some(k=>!keys[op].includes(k))||!uuid(d.service_id))return reply(400,{error:'Invalid timeline request'});
    if(op!=='read'&&(me.auditMode||(!actualDev&&!superEdit)||(op==='extend'&&!superEdit)))return reply(403,{error:'Timeline editing is restricted to assigned developers; extensions require Super Admin Edit Mode'});
    if(!['read','start'].includes(op)&&(!Number.isSafeInteger(d.version)||d.version<0))return reply(400,{error:'Invalid timeline version'});
    if(op==='start'&&(d.setup!==undefined&&!['EXISTING','NEW'].includes(d.setup)||d.days!==undefined&&(!Number.isSafeInteger(d.days)||d.days<1||d.days>180)))return reply(400,{error:'Invalid timeline setup'});
    if(op==='extend'&&(!Number.isSafeInteger(d.days)||d.days<1||d.days>365||typeof d.reason!=='string'||!d.reason.trim()||d.reason.length>500))return reply(400,{error:'Enter valid extension and reason'});
    if(op==='mark_done'&&(!Number.isSafeInteger(d.day)||d.day<1||d.day>180))return reply(400,{error:'Invalid milestone'});
    if(op==='external_wait'&&!['CUSTOMER','PLATFORM','PAYMENT'].includes(d.reason))return reply(400,{error:'Choose a delay reason'});
    if(op==='set_task'&&(!Number.isSafeInteger(d.task_day)||d.task_day<1||d.task_day>545||!Number.isSafeInteger(d.task_id)||d.task_id<1||d.task_id>20||typeof d.checked!=='boolean'))return reply(400,{error:'Invalid checklist task'});
    if(op==='link_review'&&(!['SCRIPT','VIDEO','CREATIVE','DESIGN','DELIVERY'].includes(d.review_group)||!uuid(d.series_id)))return reply(400,{error:'Choose a valid review'});
    return reply(200,{result:await db.rpc(checklist?'project_checklist':'project_timeline',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='project_progress'){
    if(!v2Available)return reply(403,{error:'Project progress is not enabled in this environment'});
    const d=b.data,op=b.op;
    const keys={customer_catalog:['active'],customers:['active','inactive','service_key','offset','search'],service_catalog:['category','service_key','bucket','stage','search'],services:['category','service_key','bucket','stage','offset','search'],detail:['service_id'],history:['service_id','offset'],save:['service_id','version','stage','note']};
    if(!Object.hasOwn(keys,op)||!d||typeof d!=='object'||Array.isArray(d)||Object.keys(b).some(k=>!['action','op','data'].includes(k))||Object.keys(d).some(k=>!keys[op].includes(k)))return reply(400,{error:'Invalid project progress request'});
    if(op==='save'&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(['customer_catalog','customers'].includes(op)&&!me.roles?.some(r=>['ADMIN','SUPER_ADMIN','RM'].includes(r)))return reply(403,{error:'Customer directory is restricted'});
    if(op==='save'&&!actualDev&&!superEdit)return reply(403,{error:'Only assigned developers may update progress'});
    if(d.inactive!==undefined&&typeof d.inactive!=='boolean'||d.active===true&&d.inactive===true||d.active!==undefined&&typeof d.active!=='boolean'||d.offset!==undefined&&(!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000)||d.category!==undefined&&!['PRIMARY','MAJOR'].includes(d.category))return reply(400,{error:'Invalid filters'});
    for(const k of ['service_key','bucket','stage','search','note'])if(d[k]!==undefined&&(typeof d[k]!=='string'||d[k].length>(k==='note'?1000:200)))return reply(400,{error:'Invalid progress input'});
    if(['detail','history','save'].includes(op)&&!uuid(d.service_id))return reply(400,{error:'Choose a service'});
    if(op==='save'&&(!Number.isSafeInteger(d.version)||d.version<0||typeof d.stage!=='string'||!d.stage.trim()))return reply(400,{error:'Choose a valid stage and version'});
    return reply(200,{result:await db.rpc('project_progress',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='project_review'){
    const d=b.data,op=b.op;
    const keys={services:['search','offset','groups','service_key','stage'],list:['service_id','filter','offset'],submit:['service_id','previous_id','title','drive_url','kind','note'],review:['id','decision','rating','note'],release:['id'],customer_decide:['id','decision','source','note']};
    if(!Object.hasOwn(keys,op)||!d||typeof d!=='object'||Array.isArray(d)||Object.keys(b).some(k=>!['action','op','data'].includes(k))||Object.keys(d).some(k=>!keys[op].includes(k)))return reply(400,{error:'Invalid project review request'});
    if(!['services','list'].includes(op)&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(d.offset!==undefined&&(!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000))return reply(400,{error:'Invalid offset'});
    if(d.groups!==undefined&&typeof d.groups!=='boolean'||d.service_key!==undefined&&(typeof d.service_key!=='string'||d.service_key.length>120)||d.stage!==undefined&&(typeof d.stage!=='string'||d.stage.length>200))return reply(400,{error:'Invalid service stage filter'});
    if(d.search!==undefined&&(typeof d.search!=='string'||d.search.length>200))return reply(400,{error:'Invalid search'});
    if(d.service_id!==undefined&&!uuid(d.service_id)||d.previous_id!==undefined&&!uuid(d.previous_id)||d.id!==undefined&&!uuid(d.id))return reply(400,{error:'Invalid service or review ID'});
    if(d.note!==undefined&&(typeof d.note!=='string'||d.note.length>1000))return reply(400,{error:'Notes must be at most 1000 characters'});
    if(op==='submit'){
     if(!uuid(d.service_id)||typeof d.title!=='string'||!d.title.trim()||d.title.trim().length>120||!['VIDEO','IMAGE','DOC','OTHER'].includes(d.kind)||typeof d.drive_url!=='string'||d.drive_url.length>1000)return reply(400,{error:'Enter a title, service and valid Google Drive file link'});
     try{
      const url=new URL(d.drive_url.trim());if(url.protocol!=='https:'||url.hostname!=='drive.google.com'||url.port||url.username||url.password)throw Error();
      const id=url.pathname.match(/^\/file\/d\/([A-Za-z0-9_-]{10,150})(?:\/|$)/)?.[1]||(url.pathname==='/open'?url.searchParams.get('id'):null);
      if(!id||! /^[A-Za-z0-9_-]{10,150}$/.test(id))throw Error();
      const key=url.searchParams.get('resourcekey');if(key&&!/^[A-Za-z0-9_-]{1,200}$/.test(key))throw Error();
      d.drive_url='https://drive.google.com/file/d/'+id+'/view'+(key?'?resourcekey='+key:'');
     }catch{return reply(400,{error:'Paste a Google Drive file sharing link, not a folder or website URL'});}
    }
    if(['review','release','customer_decide'].includes(op)&&!uuid(d.id))return reply(400,{error:'Review ID required'});
    return reply(200,{result:await db.rpc('project_review',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='workspace_profile'){
    if(!['read','save'].includes(b.op)||Object.keys(b).some(k=>!['action','op','data'].includes(k)))return reply(400,{error:'Invalid profile request'});
    const d=b.data;
    if(!d||typeof d!=='object'||Array.isArray(d))return reply(400,{error:'Invalid profile data'});
    if(b.op==='read'&&Object.keys(d).length)return reply(400,{error:'Invalid profile read'});
    if(b.op==='save'){
     if(me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
     if(Object.keys(d).length!==2||!Object.hasOwn(d,'name')||!Object.hasOwn(d,'photo')||typeof d.name!=='string'||!d.name.trim()||d.name.trim().length>80||/[\x00-\x1f\x7f]/.test(d.name))return reply(400,{error:'Invalid display name or profile data'});
     if(d.photo!==null){
      if(typeof d.photo!=='string'||d.photo.length>160040||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(d.photo))return reply(400,{error:'Invalid profile photo'});
      const encoded=d.photo.slice(23),bytes=Buffer.from(encoded,'base64');
      if(bytes.length<4||bytes.length>120000||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217||bytes.toString('base64')!==encoded)return reply(400,{error:'Invalid JPEG photo'});
     }
    }
    return reply(200,{result:await db.rpc('workspace_profile',{p_hash,p_action:b.op,p_data:b.op==='save'?{name:d.name.trim(),photo:d.photo}:{}})});
   }
   if(b.action==='passkey_status'){
    return reply(200,{passkeys:await db.rpc('passkey_list',{p_hash})});
   }
   if(b.action==='passkey_register_options'){
    if(me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    const rpId=new URL(requestOrigin).hostname;
    const challenge=randomBytes(32).toString('base64url');
    const myLogin=String(me.loginId||me.login_id||'').trim().toLowerCase();
    if(!myLogin)return reply(400,{error:'Account login ID missing'});
    await db.rpc('passkey_challenge',{p_challenge:challenge,p_purpose:'register',p_rp_id:rpId,p_user_id:me.id,p_login_id:myLogin});
    return reply(200,{challenge,rpId,user:{id:Buffer.from(me.id,'utf8').toString('base64url'),name:myLogin,displayName:me.name||myLogin}});
   }
   if(b.action==='passkey_register_verify'){
    if(me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    const alg=Number(b.alg);
    const kind=b.kind==='face'||b.kind==='fingerprint'?b.kind:'passkey';
    const label=typeof b.label==='string'?b.label.trim().slice(0,80):'';
    if(typeof b.credentialId!=='string'||b.credentialId.length<16||b.credentialId.length>512||!validSpkiKey(b.publicKeySpki,alg))return reply(400,{error:'Unsupported biometric key. Use a modern browser or device.'});
    const rpId=new URL(requestOrigin).hostname;
    if(b.mode==='native_android'){
     if(typeof b.challenge!=='string'||b.challenge.length<20)return reply(400,{error:'Biometric registration verification failed'});
     const consumed=await db.rpc('passkey_consume_challenge',{p_challenge:b.challenge,p_purpose:'register',p_rp_id:rpId});
     if(!consumed?.found||consumed.user_id!==me.id)return reply(401,{error:'Registration session expired. Please try again.'});
    }else{
     const cd=parseClientData(b.clientDataJSON);
     const ad=parseAuthData(b.authenticatorData);
     if(!cd||!ad||cd.obj.type!=='webauthn.create'||cd.obj.origin!==requestOrigin||typeof cd.obj.challenge!=='string')return reply(400,{error:'Biometric registration verification failed'});
     const consumed=await db.rpc('passkey_consume_challenge',{p_challenge:cd.obj.challenge,p_purpose:'register',p_rp_id:rpId});
     if(!consumed?.found||consumed.user_id!==me.id)return reply(401,{error:'Registration session expired. Please try again.'});
     const expectedRpHash=createHash('sha256').update(rpId).digest();
     if(!ad.rpIdHash.equals(expectedRpHash)||(ad.flags&0x01)===0||(ad.flags&0x04)===0)return reply(400,{error:'Device biometric verification is required to register'});
    }
    const saved=await db.rpc('passkey_register',{p_hash,p_credential_id:b.credentialId,p_public_key_spki:b.publicKeySpki,p_alg:alg,p_kind:kind,p_label:label});
    return reply(201,saved);
   }
   if(b.action==='passkey_remove'){
    if(me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(!uuid(b.id))return reply(400,{error:'Invalid biometric record'});
    return reply(200,await db.rpc('passkey_delete',{p_hash,p_id:b.id}));
   }
   // Phase 1C.6.1D: fixed synthetic provider smoke test; never dispatch outbox events.
   if(b.action==='emailProviderSandboxCheck'){
    if(!Array.isArray(me.roles)||!me.roles.includes('SUPER_ADMIN')||me.auditMode===true)return reply(403,{error:'Super Admin Mode required'});
    if(requestOrigin!=='https://app.digitaladbird.com'||c.base!=='https://kudegfuoyuvneflouozl.supabase.co')return reply(403,{error:'Staging sandbox check only'});
    if(Object.keys(b).length!==1)return reply(400,{error:'Sandbox check accepts no parameters'});
    const key=env.BREVO_API_KEY;
    if(typeof key!=='string'||!/^xkeysib-[A-Za-z0-9_-]+$/.test(key))return reply(503,{error:'Brevo API key missing or invalid'});
    const mailbox='notifications@digitaladbird.com';
    const payload={sender:{name:'Digital AdBird',email:mailbox},to:[{email:mailbox}],subject:'Digital AdBird CRM - server sandbox check - no mail',htmlContent:'<p>Synthetic staging sandbox check. No customer data.</p>',headers:{'X-Sib-Sandbox':'drop'}};
    let res;
    try{
     res=await fetcher('https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,accept:'application/json','content-type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(10000),redirect:'error'});
    }catch{return reply(503,{error:'Brevo sandbox unavailable'});}
    if(res.status!==201)return reply(503,{error:'Brevo sandbox rejected',providerStatus:res.status});
    let result;
    try{result=await res.json();}catch{return reply(503,{error:'Unexpected sandbox response'});}
    if(typeof result?.messageId!=='string'||!result.messageId.trim())return reply(503,{error:'Unexpected sandbox response'});
    return reply(200,{ok:true,mode:'SANDBOX',accepted:true,mailSent:false});
   }
   // Phase 1C.6.1E1: one explicit manual assignment; record intent only.
   // The existing core RPC independently enforces actor, project, version and assignment rules.
   if(b.action==='assignWithEmailIntent'||b.action==='assignAndSendEmail'){
    const sending=b.action==='assignAndSendEmail';
    if(!Array.isArray(me.roles)||!me.roles.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')||me.auditMode===true)return reply(403,{error:'Admin Mode required'});
    if(c.base!=='https://kudegfuoyuvneflouozl.supabase.co'||!['https://app.digitaladbird.com','https://shambhu-sharma-ecru.vercel.app'].includes(requestOrigin))return reply(403,{error:'Staging assignment intent only'});
    if(Object.keys(b).length!==3||b.confirmation!==(sending?'SEND_ASSIGNMENT_EMAIL':'RECORD_ASSIGNMENT_NOTIFICATION_INTENT')||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Confirm a single assignment notification intent'});
    const d=b.data;
    if(Object.keys(d).length!==5||!['id','version','view','role','assignee'].every(k=>Object.hasOwn(d,k))||!uuid(d.id)||!validVersion(d.version)||typeof d.view!=='string'||!/^[a-z_]{1,32}$/.test(d.view)||!['PRIMARY_DEV','MAJOR_DEV'].includes(d.role)||!uuid(d.assignee))return reply(400,{error:'Invalid notification assignment'});
    if(sending&&!dispatchConfigured(env))return reply(503,{error:'Assignment email sending is disabled'});
    // V2 assignments use Save Only until notification integration is reviewed.
    const project=await db.rpc('lifecycle_v2',{p_hash,p_action:'detail',p_data:{id:d.id,view:d.view}});
    if(project?.payment_v2?.enabled===true)return reply(403,{error:'Use Save only for Payment V2 assignments.'});
    const saved=await db.rpc('c61_assign',{p_hash,p_data:{id:d.id,version:d.version,view:d.view,role:d.role,assignee:d.assignee}});
    if(!saved||!Object.hasOwn(saved,'result'))return reply(503,{error:'Assignment outcome needs review; refresh before retrying'});
    if(!sending)return reply(200,{result:saved.result});
    let notification;
    try{notification=await dispatchAssignment({rpc:db.rpc,p_hash,auditId:saved.audit_id,env,fetcher});}
    catch{notification={status:'REVIEW_REQUIRED'};}
    return reply(200,{result:saved.result,notification});
   }
   // A caller cannot stamp the internal marker on a routine assignment or account-view request.
   if((b.action==='core'||(b.action==='accountView'&&b.module==='core'))&&b.data&&typeof b.data==='object'&&!Array.isArray(b.data))delete b.data.mail_intent;
   // Session-level mode is authoritative; never trust a browser-supplied mode flag.
   if(b.action==='setAuditMode'){
    if(!me.roles?.includes('SUPER_ADMIN'))return reply(403,{error:'Audit Mode is restricted to Super Admin'});
    if(typeof b.enabled!=='boolean')return reply(400,{error:'Invalid mode'});
    if(b.enabled&&superEdit)await db.rpc('super_edit_mode',{p_hash,p_action:'set',p_enabled:false});
    return reply(200,{user:withAssignmentEmailFlag(await db.rpc('set_audit_mode',{p_hash,p_enabled:b.enabled}))});
   }
   if(b.action==='meeting_links'){
    const admin=me.roles?.some(role=>role==='ADMIN'||role==='SUPER_ADMIN');
    const staff=admin||me.roles?.some(role=>['RM','PRIMARY_DEV','MAJOR_DEV'].includes(role));
    const op=b.op,d=b.data;
    if(!staff||me.auditMode===true||b.targetId!==undefined||b.module!==undefined||(op!=='list'&&!admin))return reply(403,{error:'Access denied'});
    const fields={list:[],save:['id','version','label','url'],archive:['id','version'],send:['id','version','audience','request_id','title','message','starts_at_ist']};
    if(!Object.hasOwn(fields,op)||!d||typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(key=>!fields[op].includes(key))||
       (op!=='list'&&!uuid(d.id))||(op!=='list'&&(op!=='save'||Object.hasOwn(d,'version'))&&!validVersion(d.version)))return reply(400,{error:'Invalid meeting link request'});
    if(op==='save'&&(typeof d.label!=='string'||!d.label.trim()||d.label.length>100||
       typeof d.url!=='string'||d.url.length>1000||/[\s\\]/.test(d.url)||
       !/^https:\/\/([a-z0-9-]+\.)*zoom\.us\/(j\/\d+|my\/[A-Za-z0-9._-]+)(\?[^\s#]+)?$/.test(d.url)))return reply(400,{error:'Enter a link name and valid HTTPS zoom.us join link'});
    if(op==='send'){
     if(!['rm','developer','both'].includes(d.audience)||!uuid(d.request_id))return reply(400,{error:'Choose a valid team'});
     if(Object.hasOwn(d,'message')&&(typeof d.message!=='string'||d.message.length>500||/\u0000/.test(d.message)))return reply(400,{error:'Enter a meeting message of up to 500 characters'});
     if(Object.hasOwn(d,'title')&&(typeof d.title!=='string'||d.title.length>100||/[\r\n\u0000]/.test(d.title)))return reply(400,{error:'Enter a single-line meeting title of up to 100 characters'});
     const start=d.starts_at_ist;
     if(start!==undefined&&start!==null){
      if(typeof start!=='string'||!/^[1-9]\d{3}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start))return reply(400,{error:'Enter a valid meeting date and time in IST'});
      const time=new Date(start+'Z');
      if(!Number.isFinite(time.getTime())||time.toISOString().slice(0,16)!==start)return reply(400,{error:'Enter a valid meeting date and time in IST'});
     }
     d.starts_at_ist=start??null;
     d.title=(d.title??'').trim();
     d.message=(d.message??'').trim();
    }
    return reply(200,{result:await db.rpc('meeting_links',{p_hash,p_action:op,p_data:d})});
   }
   // V118 — independently authorized support RPC. Never trust browser role or customer scope.
   if(b.action==='r7_support'){
    const reads=['catalog','tickets','detail','notifications','counts','monitor','performance','campaign_metrics'];
    const writes=['create','update','mark_read'],op=b.op,d=b.data;
    if(!v2Available||!d||typeof d!=='object'||Array.isArray(d)||b.module!==undefined||!reads.concat(writes).includes(op))return reply(400,{error:'Invalid support request'});
    if(!me.roles?.some(r=>['ADMIN','SUPER_ADMIN','RM','PRIMARY_DEV','MAJOR_DEV','CUSTOMER'].includes(r)))return reply(403,{error:'Access denied'});
    if(b.targetId!==undefined&&(!uuid(b.targetId)||!me.roles.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')||!reads.includes(op)))return reply(403,{error:'Account view is read-only for support'});
    if(me.auditMode===true&&writes.includes(op))return reply(403,{error:'Audit Mode is read-only'});
    const allowed={catalog:['search','offset'],tickets:['search','offset','status','kind'],detail:['ticket_id'],notifications:['offset'],counts:[],monitor:['search','offset'],performance:['role'],campaign_metrics:['month','search','offset'],create:['customer_id','service_id','kind','subject','description','attachment_url','request_key'],update:['ticket_id','version','action','message','due_on'],mark_read:['key']};
    const str=(x,min,max)=>typeof x==='string'&&x.trim().length>=min&&x.length<=max;
    const link=x=>{if(x==null||x==='')return true;try{const url=new URL(x);return str(x,1,1000)&&url.protocol==='https:'&&!url.username&&!url.password&&!/\s/.test(x);}catch{return false;}};
    if(Object.keys(d).some(k=>!allowed[op].includes(k))||(d.search!==undefined&&!str(d.search,0,200))||
       (d.offset!==undefined&&(!Number.isSafeInteger(d.offset)||d.offset<0||d.offset>10000000))||
       (op==='tickets'&&((d.status!==undefined&&!['all','OPEN','IN_PROGRESS','RESOLVED','CLOSED'].includes(d.status))||(d.kind!==undefined&&!['all','TICKET','QUERY'].includes(d.kind))))||
       (op==='detail'&&!uuid(d.ticket_id))||
       (op==='performance'&&!['RM','DEVELOPER'].includes(d.role))||
       (op==='campaign_metrics'&&(typeof d.month!=='string'||!/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(d.month)))||
       (op==='create'&&(!uuid(d.customer_id)||(d.service_id!==null&&!uuid(d.service_id))||!['TICKET','QUERY'].includes(d.kind)||(d.kind==='TICKET'&&!d.service_id)||!str(d.subject,1,160)||!str(d.description,1,2000)||!link(d.attachment_url)||!str(d.request_key,8,128)))||
       (op==='update'&&(!uuid(d.ticket_id)||!validVersion(d.version)||!['set_date','reschedule','resolve','confirm','reopen','reply'].includes(d.action)||!str(d.message,1,2000)||(['set_date','reschedule'].includes(d.action)?!validDate(d.due_on):d.due_on!==undefined)))||
       (op==='mark_read'&&!str(d.key,1,250)))return reply(400,{error:'Check support request details'});
    return reply(200,{result:await db.rpc('r7_support',{p_hash,p_action:op,p_data:d,p_target:b.targetId??null})});
   }
   // Additive read-only scoreboard. The database independently authorizes the actual session and optional view target.
   if(b.action==='scoreboard'||b.action==='followup_monitor'){
    if(b.op!=='read'||!b.data||typeof b.data!=='object'||Array.isArray(b.data)|| (b.targetId!==undefined&&(!uuid(b.targetId)||!me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN'))))return reply(400,{error:'Invalid scoreboard request'});
    return reply(200,{result:await db.rpc(b.action,{p_hash,p_target:b.targetId??null,p_data:b.data})});
   }
   // Phase 1C.5.1: additive, independently authorized report RPC.
   if(b.action==='weekly_reports'){
    if(!['list','monitor','detail','history','mapping','save','columns','column_add'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data)||(b.targetId!==undefined&&!uuid(b.targetId)))return reply(400,{error:'Invalid weekly report request'});
    if(b.op==='save'&&(!Number.isSafeInteger(b.data.confirmed_conversions)||b.data.confirmed_conversions<0||b.data.confirmed_conversions>1e12))return reply(400,{error:'Enter total conversions as a whole number from 0 to 1,000,000,000,000.'});
    if(b.op==='save'&&b.data.daily_budget!==undefined){
     const budget=b.data.daily_budget;
     if(!Number.isFinite(budget)||budget<0||budget>1e12||Math.round(budget*100)/100!==budget)return reply(400,{error:'Enter a Daily Budget from 0 to 1,000,000,000,000 INR with up to two decimal places.'});
    }
    if(b.op==='save'&&b.data.customer_update_source!==undefined&&!['','ADBRID_CRM','CUSTOMER_PERSONAL_CRM','GOOGLE_SHEET'].includes(b.data.customer_update_source))return reply(400,{error:'Choose a valid customer lead update source.'});
    if(!me.roles?.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM'].includes(r)))return reply(403,{error:'Access denied'});
    if(b.targetId!==undefined&&(!me.roles.some(r=>r==='SUPER_ADMIN'||r==='ADMIN')||['save','mapping','column_add'].includes(b.op)))return reply(403,{error:'Account view is read-only for weekly reports'});
    if(['save','mapping','column_add'].includes(b.op)&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(['save','mapping','column_add'].includes(b.op)&&!me.roles.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV'].includes(r)))return reply(403,{error:'Only assigned Primary Developer or Admin may edit reports'});
    if(['columns','column_add'].includes(b.op)||(b.op==='save'&&Object.hasOwn(b.data,'custom_values')))return reply(200,{result:await db.rpc('r39_report_entry',{p_hash,p_target:b.targetId??null,p_kind:'weekly',p_action:b.op,p_data:b.data})});
     if(b.op==='monitor'){
      const d=b.data;if(typeof d.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.month)||!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000||typeof d.search!=='string'||d.search.length>200||!['','Submitted on time','Submitted late','Overdue','Pending','Not applicable'].includes(d.status)||typeof d.week_start!=='string'||(d.week_start&&!/^\d{4}-\d{2}-\d{2}$/.test(d.week_start)))return reply(400,{error:'Invalid weekly report filter'});
      return reply(200,{result:await db.rpc('r42_weekly_monitor',{p_hash,p_target:b.targetId??null,p_data:d})});
     }
    return reply(200,{result:await db.rpc('weekly_reports',{p_hash,p_target:b.targetId??null,p_action:b.op,p_data:b.data})});
   }
   // Phase 1C.5.2: independent monthly reports with the same session and account-view checks.
   if(b.action==='monthly_reports'){
    if(!['list','detail','history','mapping','save','columns','column_add'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data)||(b.targetId!==undefined&&!uuid(b.targetId)))return reply(400,{error:'Invalid monthly report request'});
    if(!me.roles?.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM'].includes(r)))return reply(403,{error:'Access denied'});
    if(b.targetId!==undefined&&(!me.roles.some(r=>r==='SUPER_ADMIN'||r==='ADMIN')||['save','mapping','column_add'].includes(b.op)))return reply(403,{error:'Account view is read-only for monthly reports'});
    if(['save','mapping','column_add'].includes(b.op)&&(me.auditMode===true||!me.roles.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV'].includes(r))))return reply(403,{error:'Monthly reports are read-only for this account'});
    const d=b.data;
    if(typeof d.month!=='string'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.month)||(b.op!=='list'&&!uuid(d.campaign_id)))return reply(400,{error:'Invalid reporting month or campaign'});
    if(b.op==='save'){
     const m=d.metrics;
     if(!m||typeof m!=='object'||Array.isArray(m)||!Number.isSafeInteger(m.leads)||m.leads<0||m.leads>1e12||!Number.isFinite(m.budget)||m.budget<0||m.budget>1e12||Math.round(m.budget*100)/100!==m.budget||!Number.isSafeInteger(d.confirmed_conversions)||d.confirmed_conversions<0||d.confirmed_conversions>1e12)return reply(400,{error:'Enter valid Total Budget, Total Leads and Total Conversions.'});
     if(d.customer_update_source!==undefined&&!['','ADBRID_CRM','CUSTOMER_PERSONAL_CRM','GOOGLE_SHEET'].includes(d.customer_update_source))return reply(400,{error:'Choose a valid customer lead update source.'});
    }
    if(['columns','column_add'].includes(b.op)||(b.op==='save'&&Object.hasOwn(d,'custom_values')))return reply(200,{result:await db.rpc('r39_report_entry',{p_hash,p_target:b.targetId??null,p_kind:'monthly',p_action:b.op,p_data:d})});
    return reply(200,{result:await db.rpc('monthly_reports',{p_hash,p_target:b.targetId??null,p_action:b.op,p_data:d})});
   }
   if(b.action==='daily_entry'){
    if(!['read','declare','deadline'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data)||(b.targetId!==undefined&&!uuid(b.targetId)))return reply(400,{error:'Invalid daily entry request'});
    if(!me.roles?.some(r=>['SUPER_ADMIN','ADMIN','PRIMARY_DEV','RM'].includes(r)))return reply(403,{error:'Access denied'});
    if(b.targetId!==undefined&&(!me.roles.some(r=>r==='SUPER_ADMIN'||r==='ADMIN')||b.op!=='read'))return reply(403,{error:'Account view is read-only for developer declarations'});
    if(b.op!=='read'&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(b.op==='deadline'&&!me.roles.includes('SUPER_ADMIN'))return reply(403,{error:'Only Super Admin may change the deadline'});
    if(b.op==='declare'&&(!me.roles.includes('PRIMARY_DEV')||me.roles.some(r=>r==='SUPER_ADMIN'||r==='ADMIN')))return reply(403,{error:'Only the assigned developer may declare completion'});
    return reply(200,{result:await db.rpc('daily_entry',{p_hash,p_target:b.targetId??null,p_action:b.op,p_data:b.data})});
   }
   if(me.auditMode===true){
    const reads={core:['options','list','detail','summary','directory','payment_log'],campaigns:['list','summary','detail','history'],reports:['list','detail'],leads:['list','detail','history','portal_links'],payment_planner:['read'],payment_correction:['history'],customer_workspace:['list','read','read_project'],r3d_customer:['source_read','deleted_list'],r4_foundation:['audit_summary','check_service_access'],r4_payments:['accounts_list','service_detail','package_detail','receipt_detail','customer_ledger','list_overdue','audit_log','correction_history'],r4_payment_views:['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list'],r5:['customer_workspace','developer_payment_history','notifications_list','developer_dashboard','rm_dashboard','accounts_public','proof_signed_url']};
    const viewReads={profile:['open'],core:['options','list','detail','summary'],campaigns:['list','summary','detail','history'],reports:['list','detail'],leads:['list','detail','history']};
    const read=b.action==='listUsers'||b.action==='listUsersPage'||(Object.hasOwn(reads,b.action)&&reads[b.action].includes(b.op))||(b.action==='accountView'&&Object.hasOwn(viewReads,b.module)&&viewReads[b.module].includes(b.op));
    if(!read)return reply(403,{error:'Audit Mode is read-only. Switch to Super Admin Mode to make changes.'});
   }
   if(b.action==='accountView'){
    const staff=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    if(!staff)return reply(403,{error:'Account view is restricted'});
    const allowed={profile:['open'],core:['options','list','detail','summary','progress'],campaigns:['list','summary','detail','history','business_add','campaign_add','campaign_edit','status','improvement'],reports:['list','detail','save'],leads:['list','detail','history','field_add','field_edit','bulk_add','lead_edit','followup'],smart_import:['mapping','import','backfill']};
    if(!uuid(b.targetId)||!Object.hasOwn(allowed,b.module)||!allowed[b.module].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid account view request'});
    if(v2Available&&b.module==='core'&&b.op==='progress'){
     if(!uuid(b.data.id))return reply(400,{error:'Invalid project'});
     const project=await db.rpc('lifecycle_v2',{p_hash,p_action:'detail',p_data:{id:b.data.id,view:'payment'}});
     if(project?.payment_v2?.enabled===true)return reply(403,{error:'Use the actual assigned developer login or owner project for V2 updates.'});
    }
    if(b.module==='core'&&b.op==='progress'&&progressService(b.data.field)){
     if(!uuid(b.data.id)||!validVersion(b.data.version))return reply(400,{error:'Invalid project or version'});
     const project=await db.rpc('account_view',{p_hash,p_target:b.targetId,p_module:'core',p_action:'detail',p_data:{id:b.data.id,view:b.data.view}});
     if(!activeProgressService(project,progressService(b.data.field)))return reply(403,{error:'This service is not active on the project.'});
     if(project.version!==b.data.version)return reply(409,{error:'Refresh the project before saving.'});
    }
    const result=await db.rpc('account_view',{p_hash,p_target:b.targetId,p_module:b.module,p_action:b.op,p_data:b.data});
    if(v2Available&&b.module==='core'&&b.op==='detail'&&result?.id===b.data.id){
     const project=await db.rpc('lifecycle_v2',{p_hash,p_action:'detail',p_data:{id:b.data.id,view:'payment'}});
     if(project?.payment_v2?.enabled===true)return reply(200,{result:{...result,payment_v2:project.payment_v2}});
    }
    return reply(200,{result});
   }
   if(b.action==='smart_import'){
    if(!['mapping','import','backfill'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid smart import request'});
    return reply(200,{result:await db.rpc('smart_import',{p_hash,p_action:b.op,p_data:b.data})});
   }
   if(b.action==='leads'){
    if(!['list','portal_links','portal_link','detail','field_add','field_edit','bulk_add','lead_edit','followup','history'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid leads request'});
    return reply(200,{result:await db.rpc('leads',{p_hash,p_action:b.op,p_data:b.data})});
   }
   if(b.action==='campaigns'){
    if(!['list','summary','detail','business_add','campaign_add','campaign_edit','status','improvement','history'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid campaign request'});
    return reply(200,{result:await db.rpc('campaigns',{p_hash,p_action:b.op,p_data:b.data})});
   }
   if(b.action==='reports'){
    if(!['list','detail','save'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid reports request'});
    return reply(200,{result:await db.rpc('reports',{p_hash,p_action:b.op,p_data:b.data})});
   }
   // Payment reminders are preferences only; no outbound provider or scheduling.
   // R4C.2: Authoritative R4 service-wise payment APIs (service_role RPC boundary only).
   if(b.action==='r4_foundation'){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid R4 foundation request'});
    const d=b.data,admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    if(b.op==='audit_summary'){
     if(!admin)return reply(403,{error:'Access denied'});
     return reply(200,{result:await db.rpc('r4_foundation',{p_hash,p_action:'audit_summary',p_data:{}})});
    }
    if(b.op==='check_service_access'){
     if(!uuid(d.r4_service_id)||!['admin','rm','primary','major','customer'].includes(d.mode))return reply(400,{error:'Invalid service access check'});
     return reply(200,{result:await db.rpc('r4_foundation',{p_hash,p_action:'check_service_access',p_data:{r4_service_id:d.r4_service_id,mode:d.mode}})});
    }
    return reply(400,{error:'Invalid R4 foundation action'});
   }
   if(b.action==='r4_payment_views'){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid payment view request'});
    const d=b.data,op=b.op;
    const admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    const rm=me.roles?.includes('RM');
    const dev=me.roles?.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV');
    const allowedOps=['overview_summary','customers_billing_list','receipts_list','list_upcoming_renewals','promises_list','service_reminder_read','developer_services_list'];
    if(!allowedOps.includes(op))return reply(400,{error:'Invalid payment view action'});
    if(['overview_summary','customers_billing_list','receipts_list'].includes(op)&&!admin)return reply(403,{error:'Access denied'});
    if(['list_upcoming_renewals','promises_list','service_reminder_read'].includes(op)&&!admin&&!rm)return reply(403,{error:'Access denied'});
    if(op==='developer_services_list'&&!admin&&!dev)return reply(403,{error:'Access denied'});
    if(d.limit!==undefined&&(!Number.isInteger(d.limit)||d.limit<1||d.limit>100))return reply(400,{error:'Invalid page limit (1–100)'});
    if(d.offset!==undefined&&(!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000))return reply(400,{error:'Invalid page offset'});
    if(d.search!==undefined&&(typeof d.search!=='string'||d.search.length>200))return reply(400,{error:'Invalid search query'});
    if(d.from_date!==undefined&&d.from_date!==''&&!validDate(d.from_date))return reply(400,{error:'Invalid from_date'});
    if(d.to_date!==undefined&&d.to_date!==''&&!validDate(d.to_date))return reply(400,{error:'Invalid to_date'});
    if(d.customer_id!==undefined&&d.customer_id!==''&&!uuid(d.customer_id))return reply(400,{error:'Invalid customer_id'});
    if(op==='service_reminder_read'&&!uuid(d.r4_service_id))return reply(400,{error:'Invalid r4_service_id'});
    if(op==='promises_list'&&d.r4_service_id!==undefined&&d.r4_service_id!==''&&!uuid(d.r4_service_id))return reply(400,{error:'Invalid r4_service_id'});
    if(op==='list_upcoming_renewals'&&d.days_ahead!==undefined&&(!Number.isInteger(d.days_ahead)||d.days_ahead<1||d.days_ahead>180))return reply(400,{error:'Invalid days_ahead (1–180)'});
    if(op==='customers_billing_list'&&d.status!==undefined&&!['all','paid','partial','unpaid','overdue','pending_verify'].includes(d.status))return reply(400,{error:'Invalid billing status filter'});
    if(op==='receipts_list'){
     if(d.verification_state!==undefined&&d.verification_state!==''&&!['PENDING','VERIFIED','VOID'].includes(d.verification_state))return reply(400,{error:'Invalid verification_state'});
     if(d.source_type!==undefined&&d.source_type!==''&&!['R4_DIRECT','LEGACY_TX','INTAKE_V3'].includes(d.source_type))return reply(400,{error:'Invalid source_type'});
    }
    if(op==='promises_list'&&d.status!==undefined&&d.status!==''&&!['ACTIVE','FULFILLED','SUPERSEDED','BROKEN','CANCELLED'].includes(d.status))return reply(400,{error:'Invalid promise status'});
    return reply(200,{result:await db.rpc('r4_payment_views',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='r4_payments'){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid R4 payment request'});
    const d=b.data,op=b.op;
    const isSuper=me.roles?.includes('SUPER_ADMIN');
    const admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    const rm=me.roles?.includes('RM');
    const dev=me.roles?.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV');
    const customerOnly=me.roles?.includes('CUSTOMER')&&me.roles.every(r=>r==='CUSTOMER');
    const readOps=['accounts_list','service_detail','package_detail','receipt_detail','customer_ledger','list_overdue','audit_log','correction_history'];
    const adminWriteOps=['account_save','service_create','service_activate','service_discontinue','service_reactivate','service_schedule_fee_change','package_create','package_add_member','package_remove_member','package_set_renewal_date','period_create_initial','period_create_next','installment_define','receipt_record','receipt_attach_proof','receipt_verify','receipt_register_legacy','payment_allocate','assign_developer','rm_set','service_first_live_approve','service_first_live_revoke','service_hold','service_resume_authorize','correction_request','correction_confirm','correction_reject'];
    const devWriteOps=['service_mark_live','service_resume_live'];
    const allOps=[...readOps,...adminWriteOps,...devWriteOps,'service_promise_set'];
    if(op==='receipt_reject')return reply(400,{error:'Use VOID_RECEIPT via correction_request to reject a pending receipt'});
    if(!allOps.includes(op))return reply(400,{error:'Unsupported R4 payment action'});
    const isRead=readOps.includes(op);
    if(!isRead&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    // Role-based access checks mirroring R4B database rules.
    if(['accounts_list','receipt_detail','audit_log','correction_history'].includes(op)&&!admin)return reply(403,{error:'Access denied'});
    if(op==='list_overdue'&&!admin&&!rm)return reply(403,{error:'Access denied'});
    if(['package_detail','customer_ledger'].includes(op)&&!admin&&!rm&&!customerOnly)return reply(403,{error:'Access denied'});
    if(op==='service_detail'&&!admin&&!rm&&!dev&&!customerOnly)return reply(403,{error:'Access denied'});
    if(adminWriteOps.includes(op)&&!admin)return reply(403,{error:'Access denied'});
    if(devWriteOps.includes(op)&&!dev)return reply(403,{error:'Only assigned developers may perform this action'});
    if(op==='service_promise_set'&&!admin&&!rm)return reply(403,{error:'Access denied'});
    if(op==='correction_confirm'&&d.allow_balance_drop===true&&!isSuper)return reply(403,{error:'Super Admin required for balance-drop override'});
    // Optional idempotency key validation on writes.
    if(!isRead&&d.idempotency_key!==undefined&&d.idempotency_key!==null&&d.idempotency_key!==''){
     if(typeof d.idempotency_key!=='string'||d.idempotency_key.trim().length<8||d.idempotency_key.trim().length>128)return reply(400,{error:'Idempotency key must be 8–128 characters'});
    }
    // Targeted per-action payload validation.
    if(['service_detail','service_activate','service_discontinue','service_reactivate','service_schedule_fee_change','service_first_live_approve','service_first_live_revoke','service_mark_live','service_hold','service_resume_authorize','service_resume_live','assign_developer'].includes(op)&&!uuid(d.r4_service_id))return reply(400,{error:'Invalid r4_service_id'});
    if(['package_detail','package_add_member','package_remove_member','package_set_renewal_date','period_create_initial','period_create_next'].includes(op)&&!uuid(d.package_id))return reply(400,{error:'Invalid package_id'});
    if(['receipt_detail','receipt_attach_proof','receipt_verify','payment_allocate','correction_request'].includes(op)&&!uuid(d.canonical_receipt_id))return reply(400,{error:'Invalid canonical_receipt_id'});
    if(['customer_ledger','service_create','package_create','receipt_record','rm_set'].includes(op)&&!uuid(d.customer_id))return reply(400,{error:'Invalid customer_id'});
    if(['audit_log','correction_history'].includes(op)){
     if(d.customer_id!==undefined&&d.customer_id!==''&&!uuid(d.customer_id))return reply(400,{error:'Invalid customer_id'});
     if(d.r4_service_id!==undefined&&d.r4_service_id!==''&&!uuid(d.r4_service_id))return reply(400,{error:'Invalid r4_service_id'});
     if(d.canonical_receipt_id!==undefined&&d.canonical_receipt_id!==''&&!uuid(d.canonical_receipt_id))return reply(400,{error:'Invalid canonical_receipt_id'});
    }
    if(op==='account_save'){
     if(d.id!==undefined&&d.id!==''&&!uuid(d.id))return reply(400,{error:'Invalid account id'});
     if((!d.id||d.id==='')&&(typeof d.code!=='string'||!/^[A-Z0-9_]{2,40}$/.test(d.code.trim().toUpperCase())||typeof d.label!=='string'||!d.label.trim()||d.label.length>120))return reply(400,{error:'Invalid account code or label'});
     if(d.account_type!==undefined&&!['BANK','UPI','CASH','OTHER'].includes(d.account_type))return reply(400,{error:'Invalid account type'});
     if(d.gst_default!==undefined&&!['WITH_GST','WITHOUT_GST','UNCONFIRMED'].includes(d.gst_default))return reply(400,{error:'Invalid GST default'});
     if(d.id&&!validVersion(d.version))return reply(400,{error:'Valid account version required'});
    }
    if(op==='receipt_record'){
     if(!validMoney(Number(d.amount))||!validDate(d.received_date))return reply(400,{error:'Check receipt amount and date'});
     if(!['UPI','BANK_TRANSFER','NEFT','RTGS','IMPS','CASH','CHEQUE','CARD','OTHER'].includes(d.payment_method))return reply(400,{error:'Invalid payment method'});
     if(d.receiving_account_id!==undefined&&d.receiving_account_id!==''&&!uuid(d.receiving_account_id))return reply(400,{error:'Invalid receiving account'});
     if((!d.receiving_account_id||d.receiving_account_id==='')&&(typeof d.destination!=='string'||!d.destination.trim()))return reply(400,{error:'Choose a receiving account or destination'});
     if(d.gst_type!==undefined&&!['WITH_GST','WITHOUT_GST','UNCONFIRMED'].includes(d.gst_type))return reply(400,{error:'Invalid GST type'});
     if((d.taxable_amount!=null||d.gst_amount!=null)&&(typeof Number(d.taxable_amount)!=='number'||!Number.isFinite(Number(d.taxable_amount))||!Number.isFinite(Number(d.gst_amount))))return reply(400,{error:'Invalid GST breakdown amounts'});
     if(!validProof(d.proof_provider,d.proof_ref))return reply(400,{error:'Invalid payment proof reference'});
     if(d.proof_mime!==undefined&&d.proof_mime!==null&&d.proof_mime!==''&&!['image/jpeg','image/png','image/webp','application/pdf'].includes(d.proof_mime))return reply(400,{error:'Invalid proof MIME type'});
    }
    if(op==='receipt_attach_proof'){
     if(!validVersion(d.version)||!validProof(d.proof_provider,d.proof_ref)||!d.proof_provider||!d.proof_ref)return reply(400,{error:'Valid proof reference and version required'});
    }
    if(op==='receipt_verify'&&d.confirmed!==true)return reply(400,{error:'Confirm bank payment check first'});
    if(op==='payment_allocate'){
     if(!validReason(d.reason)||!Array.isArray(d.allocations)||!d.allocations.length||d.allocations.length>50)return reply(400,{error:'Provide allocation rows and a reason'});
     for(const row of d.allocations){
      if(!row||!uuid(row.r4_period_id)||!uuid(row.r4_service_id)||!validMoney(Number(row.amount))||(row.installment_id!==undefined&&row.installment_id!==null&&row.installment_id!==''&&!uuid(row.installment_id)))return reply(400,{error:'Invalid allocation row'});
     }
    }
    if(op==='service_promise_set'){
     if(!uuid(d.r4_service_id)||!uuid(d.r4_period_id)||!validDate(d.promise_date)||!['FIRST_BALANCE','RENEWAL','INSTALLMENT'].includes(d.promise_kind)||!validReason(d.reason))return reply(400,{error:'Check promise service, period, date, kind and reason'});
    }
    if(op==='service_hold'&&(!validVersion(d.version)||!validReason(d.reason)||d.confirmed_pause!==true))return reply(400,{error:'Confirm campaign pause, version and reason'});
    if(op==='correction_request'){
     if(!['EDIT_METADATA','EDIT_AMOUNT_DATE','VOID_RECEIPT','REVERSE_ALLOCATION','REALLOCATE'].includes(d.operation)||!validReason(d.reason))return reply(400,{error:'Choose a valid correction operation and enter a reason'});
    }
    if(['correction_confirm','correction_reject'].includes(op)){
     if(!uuid(d.correction_id))return reply(400,{error:'Invalid correction_id'});
     if(op==='correction_confirm'&&d.confirmed!==true)return reply(400,{error:'Confirm the correction explicitly'});
     if(op==='correction_reject'&&!validReason(d.reason))return reply(400,{error:'Enter a rejection reason'});
    }
    if(op==='receipt_register_legacy'&&(!['LEGACY_TX','INTAKE_V3'].includes(d.source_type)||!uuid(d.source_id)))return reply(400,{error:'Invalid legacy receipt reference'});
    if(op==='installment_define'&&(!uuid(d.r4_service_id)||!uuid(d.r4_period_id)||!Array.isArray(d.installments)||!d.installments.length||d.installments.length>24))return reply(400,{error:'Invalid installment definition'});
    return reply(200,{result:await db.rpc('r4_payments',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='r6_wallet'||b.action==='r6_advance'){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid payment request'});
    const d=b.data,op=b.op,admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    if(b.action==='r6_wallet'){
     if(!me.roles?.some(r=>['ADMIN','SUPER_ADMIN','RM','PRIMARY_DEV','MAJOR_DEV','CUSTOMER'].includes(r)))return reply(403,{error:'Access denied'});
     const badKey=op==='detail'?Object.keys(d).some(k=>k!=='customer_id'):Object.keys(d).some(k=>!['customer_ids','search','limit','offset'].includes(k));
     const badIds=d.customer_ids!==undefined&&(!Array.isArray(d.customer_ids)||d.customer_ids.length>250||d.customer_ids.some(x=>!uuid(x)));
     const badFilters=(d.search!==undefined&&(typeof d.search!=='string'||d.search.length>200))||(d.limit!==undefined&&(!Number.isInteger(d.limit)||d.limit<1||d.limit>250))||(d.offset!==undefined&&(!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000));
     if(!['list','version','detail'].includes(op)||badKey||(op==='detail'?!uuid(d.customer_id):(badIds||badFilters)))return reply(400,{error:'Invalid wallet request'});
     return reply(200,{result:await db.rpc('r6_wallet',{p_hash,p_action:op,p_data:d})});
    }
    if(!admin||me.auditMode===true&&op!=='list')return reply(403,{error:'Admin payment access required'});
    if(op==='list'?!uuid(d.customer_id):op==='cancel'?(!uuid(d.plan_id)||!validReason(d.reason)):op==='reserve'?(!uuid(d.receipt_id)||!uuid(d.r4_service_id)||!Number.isInteger(d.months)||d.months<1||d.months>24||!validMoney(d.monthly_fee)||!validReason(d.reason)||typeof d.request_key!=='string'||d.request_key.length<8||d.request_key.length>128):true)return reply(400,{error:'Invalid advance request'});
    return reply(200,{result:await db.rpc('r6_advance',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='r5'){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid R5 request'});
    const d=b.data,op=b.op,admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    const staff=admin||me.roles?.some(r=>['RM','PRIMARY_DEV','MAJOR_DEV'].includes(r));
    if(!staff)return reply(403,{error:'Access denied'});
    const r5ReadOps=['customer_workspace','developer_payment_history','notifications_list','developer_dashboard','rm_dashboard','accounts_public','proof_signed_url'];
    const r5AdminWriteOps=['first_payment_save','services_sync','payment_save','payment_divide','payment_redistribute','receipt_confirm_bank','receipt_edit','receipt_cancel','refund_save','service_close','assignments_save'];
    const r5StaffWriteOps=['primary_work_save','creative_save','creative_edit','creative_approve','creative_delete','major_work_save','campaign_cycle_select','note_add','note_edit','notifications_mark_read','proof_upload'];
    if(!r5ReadOps.includes(op)&&!r5AdminWriteOps.includes(op)&&!r5StaffWriteOps.includes(op))return reply(400,{error:'Unsupported R5 operation'});
    if(!r5ReadOps.includes(op)&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    if(r5AdminWriteOps.includes(op)&&!admin)return reply(403,{error:'Only Admin or Super Admin may perform this operation'});
    if(op==='proof_upload'){
     const allowedMimes={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
     if(!uuid(d.customer_id)||typeof d.content_base64!=='string'||!Object.hasOwn(allowedMimes,d.mime))return reply(400,{error:'Upload JPG, PNG, WebP, or PDF proof with valid customer'});
     const rawB64=d.content_base64.replace(/^data:[^;]+;base64,/i,'');
     const buf=Buffer.from(rawB64,'base64');
     if(!buf.length||buf.length>3*1024*1024)return reply(413,{error:'Proof file must be under 3 MB'});
     const ext=allowedMimes[d.mime];
     const objKey=`${d.customer_id}/${randomBytes(16).toString('hex')}.${ext}`;
     await db.uploadPrivateObject('r5-payment-proofs',objKey,buf,d.mime);
     const proof_sha256=createHash('sha256').update(buf).digest('hex');
     return reply(200,{result:{proof_provider:'SUPABASE_STORAGE',proof_ref:objKey,proof_mime:d.mime,proof_sha256}});
    }
    if(op==='proof_signed_url'){
     if(!admin)return reply(403,{error:'Only Admin or Super Admin may view private payment proof'});
     if(!validProof('SUPABASE_STORAGE',d.proof_ref))return reply(400,{error:'Invalid private storage key'});
     return reply(200,{result:{url:await db.signPrivateObject('r5-payment-proofs',d.proof_ref.trim(),120)}});
    }
    if(op==='accounts_public'&&!admin)return reply(403,{error:'Only Admin or Super Admin may view receiving accounts'});
    if(op==='creative_approve'&&!admin)return reply(403,{error:'Only Admin or Super Admin may approve creatives'});
    if(op==='developer_payment_history'){
     if(admin||me.roles?.includes('RM')||!me.roles?.some(r=>r==='PRIMARY_DEV'||r==='MAJOR_DEV'))return reply(403,{error:'Developer access only'});
     if(!uuid(d.customer_id)||Object.keys(d).some(k=>k!=='customer_id'))return reply(400,{error:'Invalid customer_id'});
     return reply(200,{result:await db.rpc('r5_developer_payment_history',{p_hash,p_customer_id:d.customer_id})});
    }
    if(op==='customer_workspace'&&!uuid(d.customer_id))return reply(400,{error:'Invalid customer_id'});
    if(['first_payment_save','payment_save'].includes(op)){
     if(!uuid(d.customer_id)||!validMoney(d.amount)||!validDate(d.received_date))return reply(400,{error:'Enter valid customer, positive amount and payment date'});
     if(!validProof(d.proof_provider,d.proof_ref))return reply(400,{error:'Invalid payment proof reference'});
    }
    if(['payment_divide','payment_redistribute'].includes(op)&&(!uuid(d.canonical_receipt_id)||!Array.isArray(d.allocations)||!d.allocations.length))return reply(400,{error:'Select a receipt and service split amounts'});
    if(op==='refund_save'&&(!uuid(d.customer_id)||!validMoney(d.refund_amount)||!validReason(d.reason)||!['CONTINUE','ON_HOLD','PERMANENTLY_CLOSED'].includes(d.post_status)||(d.post_status==='PERMANENTLY_CLOSED'&&d.operational_stop_confirmed!==true)||!validProof(d.refund_proof_provider,d.refund_proof_ref)))return reply(400,{error:'Enter valid refund details, reason, proof, and post-refund confirmation'});
    if(op==='service_close'&&(!uuid(d.r4_service_id)||!validReason(d.reason)||d.operational_stop_confirmed!==true))return reply(400,{error:'Confirm operational stop and enter closure reason'});
    if(op==='note_add'&&(!uuid(d.customer_id)||typeof d.note_text!=='string'||!d.note_text.trim()||d.note_text.length>3000||!validProof(d.attachment_provider,d.attachment_ref)))return reply(400,{error:'Enter note text (max 3000 chars) and valid attachment'});
    if(op==='creative_save'&&(!uuid(d.r4_service_id)||typeof d.gdrive_url!=='string'||!/^https:\/\/[^\s]+$/.test(d.gdrive_url.trim())))return reply(400,{error:'Enter a valid HTTPS Google Drive link'});
    return reply(200,{result:await db.rpc('r5_operations',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='payment_planner'){
    if(!me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')||b.targetId!==undefined||b.module!==undefined)return reply(403,{error:'Payment settings are restricted to the owner workspace'});
    if(!['read','save'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid payment preference'});
    if(b.op==='save'&&me.auditMode===true)return reply(403,{error:'Audit Mode is read-only'});
    const d=b.data;
    if(!uuid(d.id)||!['SHARED','PRIMARY','MAJOR'].includes(d.scope)||!['RECURRING','ONE_TIME'].includes(d.kind))return reply(400,{error:'Invalid payment group'});
    if(b.op==='save'){
     const days=n=>n===null||(Number.isInteger(n)&&n>=1&&n<=30);
     if(!Number.isSafeInteger(d.revision)||d.revision<0||typeof d.paused!=='boolean'||typeof d.on_due!=='boolean'||!days(d.before_days)||!days(d.after_days)||!['EMAIL','WHATSAPP','BOTH'].includes(d.channel))return reply(400,{error:'Invalid reminder settings'});
    }
    return reply(200,{result:await db.rpc('payment_planner',{p_hash,p_action:b.op,p_data:d})});
   }
   if(b.action==='payment_correction'){
    if(!v2Available||!me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')||b.targetId!==undefined||b.module!==undefined)return reply(403,{error:'Payment correction requires the owner workspace.'});
    if(!['history','request','confirm','reject'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid correction request'});
    const d=b.data;
    if(!uuid(d.id)||typeof d.view!=='string'||!/^[a-z_]{1,32}$/.test(d.view)||(b.op!=='history'&&!validVersion(d.version)))return reply(400,{error:'Invalid payment or project version'});
    const reason=typeof d.reason==='string'&&d.reason.trim().length>0&&d.reason.length<=1000;
    if(b.op==='request'){
     if(!uuid(d.receipt_id)||!['EDIT','CANCEL'].includes(d.operation)||!reason)return reply(400,{error:'Choose a payment and enter a reason'});
     if(d.operation==='EDIT'&&(!Number.isSafeInteger(d.month)||d.month<0||typeof d.amount!=='number'||!Number.isFinite(d.amount)||d.amount<=0||d.amount>999999999999.99||Math.round(d.amount*100)/100!==d.amount||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||!['UPI','BANK','CASH','OTHER'].includes(d.mode)||typeof d.reference!=='string'||d.reference.length>200))return reply(400,{error:'Check payment details'});
    }
    if(['confirm','reject'].includes(b.op)&&(!uuid(d.correction_id)||(b.op==='confirm'&&d.confirmed!==true)||(b.op==='reject'&&!reason)))return reply(400,{error:'Explicit review is required'});
    return reply(200,{result:await db.rpc('payment_correction',{p_hash,p_action:b.op,p_data:d})});
   }
   if(b.action==='intake_v3'){
    if(!v2Available||!me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN')||me.auditMode===true||b.targetId!==undefined||b.module!==undefined)return reply(403,{error:'Advance-first requires the owner admin workspace.'});
    if(!['create','enroll','advance_add','advance_verify','allocate'].includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid advance request'});
    const d=b.data;
    if(b.op!=='create'&&(!uuid(d.id)||!validVersion(d.version)))return reply(400,{error:'Refresh the project and retry'});
    const amount=typeof d.amount==='number'&&Number.isFinite(d.amount)&&d.amount>0&&d.amount<=999999999999.99&&Math.round(d.amount*100)/100===d.amount;
    if(b.op==='advance_add'){
     const destinations={WITH_GST:['UPI','Razorpay','Digital Adbird account'],WITHOUT_GST:['Mr. Rajesh Sir','Mr. Dev Sir'],UNCONFIRMED:['Not confirmed']};
     if(!uuid(d.request_id)||!amount||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||!['UPI','BANK','CASH','OTHER'].includes(d.mode)||typeof d.reference!=='string'||d.reference.length>200||!Object.hasOwn(destinations,d.gst_record)||!destinations[d.gst_record].includes(d.destination))return reply(400,{error:'Check amount, payment date, GST record and receiving account.'});
    }
    if(b.op==='advance_verify'&&(!uuid(d.receipt_id)||d.confirmed!==true))return reply(400,{error:'Confirm the actual bank payment first.'});
    if(b.op==='allocate'&&(!uuid(d.request_id)||!uuid(d.receipt_id)||!amount||!['PRIMARY','MAJOR'].includes(d.scope)||(d.kind!==undefined&&!['RECURRING','ONE_TIME'].includes(d.kind))))return reply(400,{error:'Check advance allocation.'});
    return reply(200,{result:await db.rpc('intake_v3',{p_hash,p_action:b.op,p_data:d})});
   }
   if(['r3d_services','r3d_customer'].includes(b.action)){
    if(!v2Available||b.targetId!==undefined||b.module!==undefined||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid workflow request'});
    const allowed=b.action==='r3d_services'?['revise','adjust_once']:['deleted_list','delete','restore','source_read','source_set'];
    if(!allowed.includes(b.op))return reply(400,{error:'Invalid workflow action'});
    const admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    const source=['source_read','source_set'].includes(b.op);
    if(!admin&&!(source&&me.roles?.some(r=>['RM','PRIMARY_DEV','MAJOR_DEV'].includes(r))))return reply(403,{error:'Access denied'});
    if(me.auditMode===true&&!['source_read','deleted_list'].includes(b.op))return reply(403,{error:'Audit Mode is read-only'});
    return reply(200,{result:await db.rpc(b.action,{p_hash,p_action:b.op,p_data:b.data})});
   }
   if(b.action==='core'){
    const v2Ops=['payment_add','promise','extend','hold','resume','payment_log','first_promise','first_live_approve','first_live_revoke'];
    const actions=['options','list','detail','summary','create','edit','sync','service','assign','progress','period','correct_scope','receipt','verify','void','directory','suspension','manager_save',...(v2Available?v2Ops:[])];
    if(!actions.includes(b.op)||!b.data||typeof b.data!=='object'||Array.isArray(b.data))return reply(400,{error:'Invalid core request'});
    const d=b.data,admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    const includeIntake=d.include_intake===true;delete d.include_intake;
    if(b.op==='create'){
     if(d.lifecycle===true&&!v2Available)return reply(400,{error:'Payment V2 is unavailable in this environment.'});
     if(v2Available)d.lifecycle=true;else delete d.lifecycle;
    }
    if(v2Ops.includes(b.op)&&(!uuid(d.id)||typeof d.view!=='string'||(b.op!=='payment_log'&&!validVersion(d.version))))return reply(400,{error:'Invalid Payment V2 request'});
    if(v2Ops.includes(b.op)&&!admin&&!(me.roles?.includes('RM')&&['promise','first_promise','payment_log'].includes(b.op)))return reply(403,{error:'Access denied'});
    if(b.op==='payment_add'){
     const amount=Number(d.amount),month=Number(d.month);
     if(!['PRIMARY','MAJOR'].includes(d.scope)||!Number.isFinite(amount)||amount<=0||amount>1e12||Math.round(amount*100)/100!==amount||!Number.isSafeInteger(month)||month<0||!/^\d{4}-\d{2}-\d{2}$/.test(d.date||'')||typeof d.reference!=='string'||d.reference.length>200||!['UPI','BANK','CASH','OTHER'].includes(d.mode))return reply(400,{error:'Invalid payment details'});
    }
    if(['promise','extend','hold','resume','first_promise','first_live_approve','first_live_revoke'].includes(b.op)&& (typeof d.reason!=='string'||!d.reason.trim()||d.reason.length>1000))return reply(400,{error:'Enter a reason'});
    if(v2Available&&(b.op==='void'||(b.op==='receipt'&&d.receipt_id)))return reply(409,{error:'Use Edit or Cancel Payment for audited corrections.'});
    // Service-specific progress is allowed only for the project's active purchased services.
    // Use the same authorized detail view and version as the subsequent write.
    if(b.op==='progress'&&progressService(d.field)&&(!uuid(d.id)||!validVersion(d.version)))return reply(400,{error:'Invalid project or version'});
    if(!v2Available&&b.op==='progress'&&progressService(d.field)){
     const project=await db.rpc('core',{p_hash,p_action:'detail',p_data:{id:d.id,view:d.view}});
     if(!activeProgressService(project,progressService(d.field)))return reply(403,{error:'This service is not active on the project.'});
     if(project.version!==d.version)return reply(409,{error:'Refresh the project before saving.'});
    }
    // Prevent changes that the installed V2 foundation does not yet reconcile.
    if(v2Available&&['service','sync','void','progress'].includes(b.op)&&uuid(d.id)){
     const project=await db.rpc('lifecycle_v2',{p_hash,p_action:'detail',p_data:{id:d.id,view:d.view}});
     if(b.op==='progress'&&progressService(d.field)){
      if(!activeProgressService(project,progressService(d.field)))return reply(403,{error:'This service is not active on the project.'});
      if(project.version!==d.version)return reply(409,{error:'Refresh the project before saving.'});
     }
     if(project?.payment_v2?.enabled===true){
      if(b.op==='service'&&project.state!=='DRAFT')return reply(409,{error:'V2 service fees are locked after activation; fee-change workflow is pending.'});
      if(b.op==='sync'&&project.state==='DRAFT'){
       const active=project.services?.filter(s=>s.state==='ACTIVE')||[];
       if(!active.length||active.some(s=>!(s.category==='PRIMARY'&&['MONTHLY','ONE_TIME'].includes(s.billing_type)||s.category==='MAJOR'&&s.billing_type==='ONE_TIME')||!(Number(s.agreed_amount)>0)))return reply(400,{error:'Choose a positive fee and a supported monthly or one-time service.'});
      }
      if(b.op==='void'&&!project.periods?.some(p=>p.receipts?.some(t=>t.id===d.receipt_id&&t.verification_state==='PENDING')))return reply(409,{error:'Verified receipts cannot be voided in V2 until the correction workflow is available.'});
      if(b.op==='progress'&&['meta_status','google_status'].includes(d.field)){
       const label=d.field==='meta_status'?'META ADS IS LIVE':'GOOGLE ADS IS LIVE';
       if(project.primary?.[d.field]===label&&d.value!==label)return reply(409,{error:'Use Temporary hold in Payments after pausing the actual ads. Direct Live closure is disabled for V2 pilot.'});
       if(project.payment_v2.held&&d.value!==label)return reply(409,{error:'Campaign is on hold. Use the payment restart workflow.'});
      }
      if(b.op==='progress'&&['META ADS IS LIVE','GOOGLE ADS IS LIVE'].includes(d.value)&&(!project.payment_v2.original_live||project.payment_v2.held)&&!(d.view==='primary'&&me.roles?.includes('PRIMARY_DEV')&&project.assignments?.some(a=>a.role==='PRIMARY_DEV'&&a.id===me.id)))return reply(403,{error:'Assigned Primary Developer must record actual Live.'});
     }
    }
    const routed=v2Available&&['create','detail','sync','service','assign','progress','receipt','verify','void','period','correct_scope','edit',...v2Ops].includes(b.op);
    const result=await db.rpc(routed?'lifecycle_v2':'core',{p_hash,p_action:b.op,p_data:d});
    if(b.op==='detail'&&includeIntake&&v2Available&&admin&&me.auditMode!==true&&d.view==='payment'&&result?.payment_v2?.enabled===true){
     try{return reply(200,{result:await db.rpc('intake_v3',{p_hash,p_action:'detail',p_data:{id:d.id}})});}
     catch(e){if(e.status!==404||e.message!=='Advance-first not enrolled')throw e;}
    }
    return reply(200,{result:b.op==='options'?{...result,paymentV2Available:v2Available,paymentCorrectionAvailable:v2Available,advanceFirstAvailable:v2Available}:result});
   }
   if(b.action==='customer_workspace'){
    if(!v2Available)return reply(403,{error:'Customer workspace is unavailable in this environment.'});
    const d=b.data,op=b.op,admin=me.roles?.some(r=>r==='ADMIN'||r==='SUPER_ADMIN');
    if(!['list','read','read_project','my','set_mode','link','create_account'].includes(op)||!d||typeof d!=='object'||Array.isArray(d))return reply(400,{error:'Invalid customer workspace request'});
    if(['my'].includes(op)){
     if(!me.roles?.includes('CUSTOMER')||me.roles.some(r=>r!=='CUSTOMER'))return reply(403,{error:'Access denied'});
     return reply(200,{result:await db.rpc('customer_workspace',{p_hash,p_action:'my',p_data:{}})});
    }
    if(!admin&&!(me.roles?.includes('RM')&&['read','read_project','set_mode'].includes(op)))return reply(403,{error:'Access denied'});
    if(op==='read_project'&&!uuid(d.project_id)||!['list','read_project'].includes(op)&&!uuid(d.customer_id))return reply(400,{error:'Invalid customer or project'});
    if(op==='create_account'){
     if(!admin||!validVersion(d.version)||!loginId(d.login_id)||!email(d.email)||!password(d.password))return reply(400,{error:'Enter login ID, customer email and a 12–72 byte temporary password.'});
     const input={customer_id:d.customer_id,version:d.version,login_id:loginId(d.login_id),email:d.email.trim().toLowerCase()};
     await db.rpc('customer_workspace',{p_hash,p_action:'prepare',p_data:input});
     const auth=await db.create(input.email,d.password);
     if(!uuid(auth.id))throw fail(503,'Account provisioning interrupted');
     // The profile and link are atomic; an interrupted Auth-only user cannot enter CRM.
     try{return reply(201,{result:await db.rpc('customer_workspace',{p_hash,p_action:'provision',p_data:{...input,portal_user_id:auth.id}})});}
     catch{throw fail(409,'Account provisioning needs review. Do not retry creation blindly; check User Management.');}
    }
    if(op==='link'&&(!validVersion(d.version)||!uuid(d.portal_user_id)))return reply(400,{error:'Choose a customer account.'});
    if(op==='set_mode'&&(!Number.isSafeInteger(d.version)||d.version<0||!['ADBIRD_CRM','GOOGLE_SHEET','EXTERNAL_CRM'].includes(d.mode)))return reply(400,{error:'Choose a valid leads mode.'});
    if(op==='list'&&((d.search!==undefined&&(typeof d.search!=='string'||d.search.length>200))||(d.offset!==undefined&&(!Number.isInteger(d.offset)||d.offset<0||d.offset>10000000))||(d.state!==undefined&&!['','all','pending','active','disabled'].includes(d.state))))return reply(400,{error:'Invalid customer workspace filter'});
    return reply(200,{result:await db.rpc('customer_workspace',{p_hash,p_action:op,p_data:d})});
   }
   if(b.action==='listUsers')return reply(200,{users:await db.rpc('list_users',{p_hash})});
   if(b.action==='listUsersPage'){
    const raw=b.data??b;
    const search=raw.search===undefined?'':raw.search;
    const userId=raw.user_id===undefined?(raw.userId===undefined?null:raw.userId):raw.user_id;
    const roleGroup=raw.role_group===undefined?(raw.roleGroup===undefined?'all':raw.roleGroup):raw.role_group;
    const state=raw.state===undefined?'ALL':raw.state;
    const pureCustomer=raw.pure_customer===undefined?(raw.pureCustomer===undefined?false:raw.pure_customer):raw.pure_customer;
    const limit=raw.limit===undefined?50:raw.limit;
    const offset=raw.offset===undefined?0:raw.offset;
    if((userId!==null&&!uuid(userId))||typeof search!=='string'||search.length>200||!['all','staff','customer'].includes(roleGroup)||!['ALL','ACTIVE','INACTIVE','DISABLED','RESETTING'].includes(String(state).toUpperCase())||typeof pureCustomer!=='boolean'||!Number.isInteger(limit)||limit<1||limit>100||!Number.isInteger(offset)||offset<0||offset>10000000)return reply(400,{error:'Invalid user page filter'});
    return reply(200,await db.rpc('list_users_page',{p_hash,p_data:{...(userId?{user_id:userId}:{}),search,role_group:roleGroup,state:String(state).toUpperCase(),pure_customer:pureCustomer,limit,offset}}));
   }
   if(b.action==='createUser'){
    const roles=Object.hasOwn(roleTypes,b.type)?roleTypes[b.type]:null;
    const uid=loginId(b.loginId),name=typeof b.name==='string'?b.name.trim():'';
    if(!roles||!uid||!name||name.length>120||!email(b.email)||!password(b.password)||typeof (b.mobile??'')!=='string'||(b.mobile??'').length>40)return reply(400,{error:'Invalid account details; password must be 12–72 bytes'});
    await db.rpc('can_create',{p_hash,p_roles:roles});
    const auth=await db.create(b.email.trim().toLowerCase(),b.password);
    if(!uuid(auth.id))throw fail(503,'Account provisioning interrupted');
    // On failure, an orphan Auth user cannot access CRM without a profile. Do not blindly delete an account after an ambiguous network failure.
    const user=await db.rpc('create_user',{p_hash,p_id:auth.id,p_login:uid,p_name:name,p_email:b.email.trim().toLowerCase(),p_mobile:(b.mobile??'').trim(),p_roles:roles});
    return reply(201,{user});
   }
   if(b.action==='setState'){
    if(!uuid(b.targetId)||!validVersion(b.version)||typeof b.active!=='boolean')return reply(400,{error:'Invalid target'});
    return reply(200,{user:await db.rpc('set_state',{p_hash,p_target:b.targetId,p_version:b.version,p_active:b.active})});
   }
   if(b.action==='resetPassword'||b.action==='changePassword'){
    const self=b.action==='changePassword',target=self?me.id:b.targetId,version=self?me.version:b.version;
    if(!uuid(target)||!validVersion(version)||!password(b.password))return reply(400,{error:'Invalid password or target; minimum 12 characters'});
    if(self){if(typeof b.oldPassword!=='string'||b.oldPassword===b.password)return reply(400,{error:'Provide current and a different new password'});const old=await db.signIn(me.email,b.oldPassword);if(old.user?.id!==me.id)return reply(401,{error:'Incorrect current password'});}
    const op=await db.rpc('begin_password',{p_hash,p_target:target,p_version:version,p_self:self});
    // If the provider fails, the profile stays RESETTING and old CRM sessions remain revoked.
    await db.setPassword(target,b.password);
    await db.rpc('finish_password',{p_target:target,p_version:op.version,p_actor:op.actor,p_force_change:!self});
    return reply(200,{ok:true},self?{'Set-Cookie':cookie('',0)}:{});
   }
   return reply(400,{error:'Unknown action'});
  }catch(e){return reply(e.status||503,{error:e.status?e.message:'CRM operation unavailable'});}
 };
}
const handler=makeHandler();
export {handler as GET,handler as POST};

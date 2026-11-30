import {initializeApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {onRequest} from 'firebase-functions/v2/https';
import {onValueWritten} from 'firebase-functions/v2/database';
import {defineSecret} from 'firebase-functions/params';
import {createReminderService,ALLOWED_ORIGINS,ReminderError} from './core.mjs';
import {createSolapi} from './provider.mjs';

initializeApp();
const apiKey=defineSecret('PRESENCE_SOLAPI_API_KEY'),apiSecret=defineSecret('PRESENCE_SOLAPI_API_SECRET');
const opts={region:'asia-southeast1',secrets:[apiKey,apiSecret],serviceAccount:process.env.REMINDER_RUNTIME_SERVICE_ACCOUNT||'recruiting-reminders-runtime@presence-team.iam.gserviceaccount.com',timeoutSeconds:540,maxInstances:2,concurrency:4};
const database=getDatabase();
const db={get:path=>database.ref(path).get().then(s=>s.val()),set:(path,value)=>database.ref(path).set(value),transaction:(path,fn)=>database.ref(path).transaction(fn,undefined,false).then(result=>({committed:result.committed,value:result.snapshot.val()}))};
function service() {
  let key='',secret='';try{key=apiKey.value();secret=apiSecret.value();}catch{/* Fail closed without bound secrets. */}
  const credentialsReady=Boolean(key&&secret);
  const allowedOwners=(process.env.REMINDER_ALLOWED_OWNERS||'admin').split(',').map(x=>x.trim()).filter(Boolean);
  const config={enabled:process.env.REMINDER_ENABLED==='true',credentialsReady,providerVerified:process.env.REMINDER_PROVIDER_VERIFIED==='true',allowedOwners,maxDaily:Math.min(100,Math.max(1,Number(process.env.REMINDER_MAX_DAILY)||30))};
  return createReminderService({db,provider:credentialsReady?createSolapi({apiKey:key,secret}):null,config});
}
export const recruitingReminderApi=onRequest({...opts,cors:false},async(req,res)=>{
  res.set('Cache-Control','no-store');res.set('Vary','Origin');
  const origin=req.get('Origin');
  if(!ALLOWED_ORIGINS.includes(origin)){res.status(403).json({error:'origin_not_allowed'});return;}
  res.set('Access-Control-Allow-Origin',origin);res.set('Access-Control-Allow-Headers','Authorization, Content-Type');res.set('Access-Control-Allow-Methods','POST, OPTIONS');
  if(req.method==='OPTIONS'){res.status(204).end();return;}
  if(req.method!=='POST'){res.status(405).json({error:'post_required'});return;}
  if(!req.is('application/json')||Number(req.get('Content-Length'))>8192||req.rawBody?.length>8192){res.status(400).json({error:'invalid_request'});return;}
  try {
    const match=/^Bearer ([^\s]+)$/.exec(req.get('Authorization')||'');
    if(!match)throw new ReminderError('login_required',401);
    let token;try{token=await getAuth().verifyIdToken(match[1],true);}catch{throw new ReminderError('invalid_token',401);}
    // Anonymous Firebase auth is only a transport identity; workbook session mapping is mandatory.
    const result=await service().api(token.uid,req.body);res.status(200).json(result);
  } catch(error) {res.status(error instanceof ReminderError?error.status:500).json({error:error instanceof ReminderError?error.code:'internal_error'});}
});
export const recruitingReminderCandidateWritten=onValueWritten({...opts,ref:'/userPreferences/{owner}/recruitingCamp/candidates/{candidateId}',instance:'presence-team-default-rtdb',retry:true},async event=>{
  const s=service();
  try{await s.reconcileManualRecipient(event.params.owner,event.params.candidateId);await s.syncCandidate(event.params.owner,event.params.candidateId);}catch(error){if(['owner_not_allowed','inactive_account','invalid_owner','provider_review_required','cancellation_unconfirmed','provider_rejected'].includes(error.code))return;throw error;}
});
export const recruitingReminderSettingsWritten=onValueWritten({...opts,ref:'/userPreferences/{owner}/recruitingCamp/settings/reminders',instance:'presence-team-default-rtdb',retry:true},async event=>{
  const s=service();let cursor='';
  try{do{const page=await s.reconcile(event.params.owner,cursor);if(page.results.some(r=>['busy_retry','lease_lost','internal_error'].includes(r.reason)))throw new ReminderError('busy_retry');cursor=page.nextCursor;}while(cursor);}catch(error){if(['owner_not_allowed','inactive_account','invalid_owner'].includes(error.code))return;throw error;}
});
export const recruitingReminderAccountStatusWritten=onValueWritten({...opts,ref:'/users/{owner}/status',instance:'presence-team-default-rtdb',retry:true},async event=>{if(event.data.after.val()!=='active')await service().cancelInactiveOwner(event.params.owner);});

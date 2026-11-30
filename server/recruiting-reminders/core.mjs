import {createHash, randomUUID} from 'node:crypto';

export const DEFAULT_TEMPLATE = '{name}님 안녕하세요~ 오늘 면접 리마인드 연락 남깁니다 곧 뵈어요 😊';
export const SENDER = '01051781713';
export const ALLOWED_ORIGINS = ['https://presence.co.kr', 'https://hub.presence.co.kr'];
export const DEFAULT_CONFIG = Object.freeze({enabled:false, credentialsReady:false, providerVerified:false, allowedOwners:['admin'], maxDaily:30, sender:SENDER, leaseMs:120000});
export class ReminderError extends Error { constructor(code, status=409) { super(code); this.code=code; this.status=status; } }
export const hash = value => createHash('sha256').update(String(value)).digest('hex');
const safeKey = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
export function validDay(day) { try{return typeof day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(`${day}T00:00:00Z`).toISOString().slice(0,10)===day;}catch{return false;} }
export const koreaDay = now => new Date(now + 32400000).toISOString().slice(0,10);
export function scheduledAt(day, time='09:00') { return validDay(day) && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? Date.parse(`${day}T${time}:00+09:00`) : NaN; }
export function mobile(value) {
  if (typeof value !== 'string' || !/^[\d\s()+-]+$/.test(value)) return '';
  let result=value.replace(/\D/g,''); if(result.startsWith('82'))result=`0${result.slice(2)}`;
  return /^010\d{8}$/.test(result) || /^01[16789]\d{7,8}$/.test(result) ? result : '';
}
export function settingsOf(value) { const v=value&&typeof value==='object'?value:{};return {enabled:v.enabled===true,time:v.time||'09:00',timezone:'Asia/Seoul',template:v.template||DEFAULT_TEMPLATE}; }
export function desired(candidate, settings, now, immediate=false) {
  const s=settingsOf(settings), day=candidate?.interviewDate;
  let reason='';
  if (!candidate || candidate.deleted || candidate.status!=='booked') reason='not_booked';
  else if (!validDay(day)) reason='invalid_interview_date';
  else if (!String(candidate.name||'').trim() || String(candidate.name).length>80 || /[\r\n\u0000-\u001f]/.test(candidate.name)) reason='invalid_name';
  else if (candidate.reminderExcludedDates?.[day]===true) reason='excluded';
  else if (candidate.reminderManual?.[day]?.confirmedAt) reason='manual_confirmed';
  else if (!mobile(candidate.mobile)) reason='invalid_mobile';
  const due=scheduledAt(day,s.time), interview=scheduledAt(day,candidate?.interviewTime);
  const body=String(s.template).replaceAll('{name}',String(candidate?.name||'').trim());
  if(!reason && (!String(s.template).includes('{name}') || body.length>1000 || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(body)))reason='invalid_template';
  // SMS/LMS cannot preserve supplementary-plane emoji; never silently alter user copy.
  if(!reason && /[\u{10000}-\u{10ffff}]/u.test(body))reason='template_requires_review';
  if(!reason && !Number.isFinite(interview))reason='invalid_interview_time';
  if(!reason && immediate && (day!==koreaDay(now) || interview<=now))reason='not_current_interview';
  if(!reason && !immediate && (!Number.isFinite(due) || due<=now+1000))reason='scheduled_time_passed';
  if(!reason && !immediate && due>=interview)reason='reminder_not_before_interview';
  const horizon=new Date(now);horizon.setUTCMonth(horizon.getUTCMonth()+6);
  if(!reason && !immediate && due>horizon.getTime())reason='outside_provider_horizon';
  const recipient=mobile(candidate?.mobile), fingerprint=hash(JSON.stringify([candidate?.id,day,candidate?.interviewTime,recipient,body,s.time]));
  return {reason,day,due,body,recipient,fingerprint,revision:Number(candidate?.revision||0),recipientMasked:recipient?`${recipient.slice(0,3)}-****-${recipient.slice(-4)}`:''};
}
export const jobKey = (candidateId, day) => `${day}_${hash(candidateId).slice(0,32)}`;
const sourceRoot = owner => `userPreferences/${owner}/recruitingCamp`;
const statusRoot = owner => `recruitingReminderStatus/${owner}`;
const PUBLIC_FIELDS=['candidateId','interviewDate','status','reason','scheduledAt','updatedAt','recipientMasked','providerStatus'];
const publicJob = job => Object.fromEntries(PUBLIC_FIELDS.filter(k=>job[k]!==undefined).map(k=>[k,job[k]]));

export function createReminderService({db,provider,config={},now=Date.now}) {
  const cfg={...DEFAULT_CONFIG,...config};
  async function activeOwner(owner) {
    if(!safeKey(owner))throw new ReminderError('invalid_owner',403);
    const user=await db.get(`users/${owner}`);
    if(user?.status!=='active')throw new ReminderError('inactive_account',403);
    return user;
  }
  async function identify(authUid) {
    if(!safeKey(authUid))throw new ReminderError('login_required',401);
    const session=await db.get(`authSessions/${authUid}`);
    if(!safeKey(session?.userUid) || typeof session.idKey!=='string' || !/^[^.#$\[\]/]{1,128}$/.test(session.idKey))throw new ReminderError('workbook_login_required',401);
    const index=await db.get(`loginIndex/${session.idKey}`);
    if(index!==session.userUid)throw new ReminderError('invalid_session',401);
    await activeOwner(session.userUid);return session.userUid;
  }
  const allowed=owner=>cfg.allowedOwners.includes(owner);
  async function alreadyContacted(plan,owner,candidateId) {
    if(!plan.recipient||!validDay(plan.day))return false;
    for(const sourceOwner of cfg.allowedOwners) {
      if(!safeKey(sourceOwner))continue;
      const records=await db.get(`${sourceRoot(sourceOwner)}/candidates`)||{};
      if(Object.entries(records).some(([id,c])=>{const confirmation=c?.reminderManual?.[plan.day];return !(sourceOwner===owner&&id===candidateId)&&confirmation?.confirmedAt&&(mobile(confirmation.recipient)||mobile(c?.mobile))===plan.recipient;}))return true;
    }
    return false;
  }
  async function capabilities(owner) {
    await activeOwner(owner);
    const settings=settingsOf(await db.get(`${sourceRoot(owner)}/settings/reminders`));
    const serverConnected=Boolean(cfg.credentialsReady&&cfg.providerVerified);
    const authorized=allowed(owner);
    const templateReason=/[\u{10000}-\u{10ffff}]/u.test(settings.template)?'template_requires_review':'';
    const reason=!authorized?'owner_not_allowed':!serverConnected?'not_configured':!cfg.enabled?'disabled':templateReason;
    return {connected:!reason,serverConnected,authorized,autoEnabled:!reason&&settings.enabled,reason:reason||'',timezone:'Asia/Seoul',sender:cfg.sender,time:settings.time,supportedActions:['status','list',...(authorized?['reconcile','cancel','poll','send-now']:[])]};
  }
  async function requireAllowed(owner) {await activeOwner(owner);if(!allowed(owner))throw new ReminderError('owner_not_allowed',403);}
  async function withLease(owner, task) {
    const token=randomUUID(),path=`recruitingReminderLeases/${owner}`;
    const lock=await db.transaction(path,value=>value?.until>now()?undefined:{token,until:now()+cfg.leaseMs});
    if(!lock.committed)throw new ReminderError('busy_retry');
    const assertLease=async()=>{if((await db.get(path))?.token!==token)throw new ReminderError('lease_lost');};
    try{return await task(assertLease);}finally{await db.transaction(path,value=>value?.token===token?null:undefined);}
  }
  async function write(owner,key,job,patch,assertLease) {
    await assertLease();const next={...job,...patch,updatedAt:now()};
    await db.set(`${statusRoot(owner)}/${key}`,next);return next;
  }
  async function groupState(owner,key,job,assertLease) {
    if(!job.groupId)return job;
    const group=await provider.getGroup(job.groupId);
    let status='unknown';
    if(group.status==='SCHEDULED'&&Date.parse(group.scheduledDate)===job.scheduledAt)status='scheduled';
    else if(['SENDING','PROCESSING'].includes(group.status))status='submitted';
    else if(group.status==='COMPLETE') status=Number(group.count?.total)===1&&Number(group.count?.sentSuccess)===1&&Number(group.count?.sentFailed||0)===0?'delivered':'failed';
    else if(['FAILED','SYSTEM-ERROR','DELETED'].includes(group.status))status='failed';
    // PENDING after an interrupted operation is not proof that sending is safe to retry.
    return write(owner,key,job,{status,providerStatus:group.status,reason:status==='unknown'?'provider_review_required':'',operation:null},assertLease);
  }
  async function cancelJob(owner,key,job,assertLease) {
    if(['delivered','submitted'].includes(job.status))throw new ReminderError('already_submitted');
    if(!job.groupId) {
      if(job.status==='unknown'||job.operation)throw new ReminderError('provider_review_required');
      return write(owner,key,job,{status:'cancelled',reason:'',operation:null},assertLease);
    }
    if(!provider||!cfg.credentialsReady)throw new ReminderError('not_configured',503);
    await assertLease();const group=await provider.getGroup(job.groupId);
    if(['SENDING','PROCESSING','COMPLETE'].includes(group.status)) {
      await groupState(owner,key,job,assertLease);throw new ReminderError('already_submitted');
    }
    if(group.status!=='PENDING'&&group.status!=='SCHEDULED')throw new ReminderError('provider_review_required');
    if(group.status==='SCHEDULED') {
      job=await write(owner,key,job,{operation:'cancelling'},assertLease);
      try {
        const response=await provider.cancel(job.groupId);
        if(response.status!=='PENDING')throw new ReminderError('cancellation_unconfirmed');
      } catch(error) {
        await write(owner,key,job,{status:'unknown',reason:'cancellation_unconfirmed',operation:'cancelling'},assertLease);throw new ReminderError('cancellation_unconfirmed');
      }
    }
    return write(owner,key,job,{status:'cancelled',reason:'',operation:null,providerStatus:'PENDING'},assertLease);
  }
  async function claimQuota(owner,key,plan) {
    const recipientHash=hash(plan.recipient),claimKey=hash(`${owner}:${key}`);
    let reason='daily_limit';
    const claim=await db.transaction(`recruitingReminderQuota/${plan.day}`,value=>{
      const claims=value?.claims||{},previous=claims[claimKey];
      const duplicate=Object.entries(claims).some(([k,c])=>k!==claimKey&&c.recipientHash===recipientHash);
      if(duplicate){reason='duplicate_recipient';return undefined;}
      if(!previous&&Object.keys(claims).length>=cfg.maxDaily)return undefined;
      return {claims:{...claims,[claimKey]:{recipientHash,jobKey:key,owner,claimedAt:previous?.claimedAt||now()}}};
    });
    if(!claim.committed)throw new ReminderError(reason);
  }
  async function syncCandidate(owner,candidateId,{immediate=false,confirm=false}={}) {
    await requireAllowed(owner);
    if(!safeKey(candidateId))throw new ReminderError('invalid_candidate',400);
    if(immediate&&!confirm)throw new ReminderError('explicit_confirmation_required',400);
    return withLease(owner,async assertLease=>{
      const candidate=await db.get(`${sourceRoot(owner)}/candidates/${candidateId}`);
      const settings=settingsOf(await db.get(`${sourceRoot(owner)}/settings/reminders`));
      const cap=await capabilities(owner), plan=desired(candidate&&{...candidate,id:candidateId},settings,now(),immediate);
      if(!plan.reason&&await alreadyContacted(plan,owner,candidateId))plan.reason='recipient_already_contacted';
      const jobs=await db.get(statusRoot(owner))||{};
      const key=validDay(candidate?.interviewDate)?jobKey(candidateId,candidate.interviewDate):null;
      let job=key?jobs[key]:null;
      // Cancel old dates and changed reservations BEFORE creating any replacement.
      for(const [oldKey,old] of Object.entries(jobs).filter(([,j])=>j.candidateId===candidateId)) {
        if(['delivered','submitted'].includes(old.status)) {
          if(oldKey===key)return publicJob(old);
          continue;
        }
        if(old.status==='unknown'||old.operation)throw new ReminderError('provider_review_required');
        const changed=oldKey!==key||old.fingerprint!==plan.fingerprint||plan.reason||!cap.connected||!settings.enabled||immediate;
        if(changed&&old.groupId&&old.status!=='cancelled')await cancelJob(owner,oldKey,old,assertLease);
      }
      if(!key)return {candidateId,status:'blocked',reason:plan.reason};
      job=await db.get(`${statusRoot(owner)}/${key}`)||{candidateId,interviewDate:plan.day,createdAt:now()};
      if(job.status==='scheduled'&&job.fingerprint===plan.fingerprint&&!immediate&&!plan.reason&&cap.autoEnabled)return publicJob(job);
      if(job.suppressedHash===plan.fingerprint)return publicJob(job);
      const reason=plan.reason||(!cap.connected?cap.reason:(!immediate&&!settings.enabled?'auto_disabled':''));
      if(reason)return publicJob(await write(owner,key,job,{status:'blocked',reason,operation:null},assertLease));
      if(!provider||!cfg.credentialsReady)throw new ReminderError('not_configured',503);
      try{await claimQuota(owner,key,plan);}catch(error){await write(owner,key,job,{status:'blocked',reason:error.code||'quota_unavailable',operation:null},assertLease);throw error;}
      job=await write(owner,key,job,{fingerprint:plan.fingerprint,sourceRevision:plan.revision,recipientMasked:plan.recipientMasked,scheduledAt:immediate?now():plan.due,status:'preparing',reason:'',groupId:null,operation:'creating'},assertLease);
      try {
        const created=await provider.createGroup(hash(`${owner}:${key}`).slice(0,32));
        if(!created.groupId||created.status!=='PENDING')throw new ReminderError('provider_response_invalid');
        job=await write(owner,key,job,{groupId:created.groupId,providerStatus:'PENDING',operation:'adding'},assertLease);
        const added=await provider.addMessage(job.groupId,{to:plan.recipient,from:cfg.sender,text:plan.body,autoTypeDetect:true,customFields:{job:hash(`${owner}:${key}`).slice(0,32)}});
        if(added.errorCount!==0||added.resultList?.length!==1||added.resultList[0].statusCode!=='2000')throw new ReminderError('message_rejected');
        // Re-read authoritative inputs and account immediately before the provider can send.
        const latest=await db.get(`${sourceRoot(owner)}/candidates/${candidateId}`);
        const latestSettings=await db.get(`${sourceRoot(owner)}/settings/reminders`);
        const final=desired(latest&&{...latest,id:candidateId},latestSettings,now(),immediate);
        if(!final.reason&&await alreadyContacted(final,owner,candidateId))final.reason='recipient_already_contacted';
        const finalCap=await capabilities(owner);
        if(final.fingerprint!==plan.fingerprint||final.reason||!finalCap.connected||(!immediate&&!finalCap.autoEnabled)) {
          return publicJob(await write(owner,key,job,{status:'blocked',reason:'source_changed_before_submit',operation:null},assertLease));
        }
        job=await write(owner,key,job,{operation:immediate?'sending':'scheduling'},assertLease);
        // Never submit a past timestamp: some provider APIs turn it into immediate delivery.
        if(!immediate&&plan.due<=now()+1000)throw new ReminderError('scheduled_time_passed');
        const submitted=immediate?await provider.send(job.groupId):await provider.schedule(job.groupId,new Date(plan.due).toISOString());
        if(!immediate&&(submitted.status!=='SCHEDULED'||Date.parse(submitted.scheduledDate)!==plan.due))throw new ReminderError('schedule_unconfirmed');
        if(immediate&&!['SENDING','PROCESSING','COMPLETE'].includes(submitted.status))throw new ReminderError('send_unconfirmed');
        return publicJob(await write(owner,key,job,{status:immediate?'submitted':'scheduled',providerStatus:submitted.status,operation:null,reason:''},assertLease));
      } catch(error) {
        // Any mutation with an uncertain outcome stays blocked. No automatic re-send.
        const uncertain=error.uncertain!==false;
        await write(owner,key,job,{status:uncertain?'unknown':'failed',reason:uncertain?'provider_review_required':'provider_rejected',operation:uncertain?job.operation:null},assertLease);
        throw new ReminderError(uncertain?'provider_review_required':'provider_rejected',502);
      }
    });
  }
  async function cancel(owner,candidateId,day) {
    await requireAllowed(owner);if(!safeKey(candidateId)||!validDay(day))throw new ReminderError('invalid_job',400);
    return withLease(owner,async assertLease=>{
      const key=jobKey(candidateId,day),job=await db.get(`${statusRoot(owner)}/${key}`);
      if(!job||job.candidateId!==candidateId||job.interviewDate!==day)throw new ReminderError('job_not_found',404);
      const cancelled=await cancelJob(owner,key,job,assertLease);
      return publicJob(await write(owner,key,cancelled,{suppressedHash:job.fingerprint||'',reason:'user_cancelled'},assertLease));
    });
  }
  async function poll(owner,candidateId,day) {
    await requireAllowed(owner);if(!safeKey(candidateId)||!validDay(day))throw new ReminderError('invalid_job',400);
    return withLease(owner,async assertLease=>{
      const key=jobKey(candidateId,day),job=await db.get(`${statusRoot(owner)}/${key}`);
      if(!job?.groupId)throw new ReminderError('provider_review_required');
      if(!cfg.credentialsReady)throw new ReminderError('not_configured',503);
      return publicJob(await groupState(owner,key,job,assertLease));
    });
  }
  async function reconcile(owner,cursor='') {
    await requireAllowed(owner);if(cursor&&!safeKey(cursor))throw new ReminderError('invalid_cursor',400);
    const records=await db.get(`${sourceRoot(owner)}/candidates`)||{};
    const existing=await db.get(statusRoot(owner))||{};
    const ids=[...new Set([...Object.keys(records),...Object.values(existing).map(j=>j.candidateId)])].filter(safeKey).sort().filter(id=>id>cursor);
    const page=ids.slice(0,25),results=[];
    for(const id of page){try{results.push(await syncCandidate(owner,id));}catch(error){results.push({candidateId:id,status:'blocked',reason:error.code||'internal_error'});}}
    return {results,nextCursor:ids.length>page.length?page.at(-1):null};
  }
  // Internal account-status trigger: inactive accounts must still be able to have
  // their already-reserved provider jobs cancelled by the trusted server.
  async function cancelInactiveOwner(owner) {
    if(!safeKey(owner)||!allowed(owner))return;
    const user=await db.get(`users/${owner}`);if(user?.status==='active')return;
    return withLease(owner,async assertLease=>{
      const jobs=await db.get(statusRoot(owner))||{};
      for(const [key,job] of Object.entries(jobs))if(!['delivered','submitted','cancelled'].includes(job.status)&&job.groupId)await cancelJob(owner,key,job,assertLease);
    });
  }
  async function reconcileManualRecipient(owner,candidateId) {
    if(!safeKey(owner)||!allowed(owner)||!safeKey(candidateId))return;
    const source=await db.get(`${sourceRoot(owner)}/candidates/${candidateId}`);
    for(const [day,confirmation] of Object.entries(source?.reminderManual||{})) {
      const phone=mobile(confirmation?.recipient)||mobile(source?.mobile);
      if(!phone||!validDay(day)||!confirmation?.confirmedAt)continue;
      for(const peerOwner of cfg.allowedOwners) {
        const records=await db.get(`${sourceRoot(peerOwner)}/candidates`)||{};
        for(const [id,c] of Object.entries(records))if(!(peerOwner===owner&&id===candidateId)&&c?.interviewDate===day&&mobile(c?.mobile)===phone)await syncCandidate(peerOwner,id);
      }
    }
  }
  async function api(authUid,body={}) {
    if(!body||typeof body!=='object'||Array.isArray(body))throw new ReminderError('invalid_request',400);
    const owner=await identify(authUid),cap=await capabilities(owner);
    if(body.action==='status')return cap;
    if(body.action==='list')return {...cap,jobs:allowed(owner)?Object.values(await db.get(statusRoot(owner))||{}).map(publicJob):[]};
    await requireAllowed(owner);
    if(body.action==='reconcile')return {...await reconcile(owner,body.cursor||''),...await capabilities(owner)};
    if(body.action==='cancel')return {job:await cancel(owner,body.candidateId,body.interviewDate)};
    if(body.action==='poll')return {job:await poll(owner,body.candidateId,body.interviewDate)};
    if(body.action==='send-now')return {job:await syncCandidate(owner,body.candidateId,{immediate:true,confirm:body.confirm===true})};
    throw new ReminderError('unsupported_action',400);
  }
  return {identify,capabilities,syncCandidate,cancel,poll,reconcile,cancelInactiveOwner,reconcileManualRecipient,api};
}

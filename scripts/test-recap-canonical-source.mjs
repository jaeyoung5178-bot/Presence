import fs from 'node:fs';import assert from 'node:assert/strict';
import vm from 'node:vm';
const modelSource=fs.readFileSync(new URL('../assets/recap-keynote/model.js',import.meta.url),'utf8');
const modelURL='data:text/javascript;base64,'+Buffer.from(modelSource).toString('base64'),M=await import(modelURL);
const sparseCohort={rows:[{starter:2},{starter:null}],firstFieldCohort:{month:'2026-10',count:5}};
assert.equal(M.recruitingSummary(sparseCohort,'2026-10').firstFieldCohort.conversion,null);
for(const conversion of [0,12.2])assert.equal(M.recruitingSummary({...sparseCohort,firstFieldCohort:{...sparseCohort.firstFieldCohort,conversion}},'2026-10').firstFieldCohort,null);
if(process.env.RECAP_SPARSE_SAVED){const raw=JSON.parse(fs.readFileSync(process.env.RECAP_SPARSE_SAVED,'utf8'))['recaps/keynote/2026-10'],copy=JSON.stringify(raw),hydrated=M.makeDraft({},'2026-10',raw),summary=M.recruitingSummary(hydrated.recruiting,'2026-10');assert.equal(summary.firstFieldCohort.count,5);assert.equal(summary.firstFieldCohort.conversion,null);assert.equal(summary.knownStarter,4);assert.equal(summary.starter,null);assert.equal(hydrated.currentICMembers.length,2);for(const person of hydrated.currentICMembers){const plan=hydrated.icPlans[person.id]||{};for(const key of ['pitch','attitude','student','work','control'])assert(plan[key]==null);assert.equal((person.firstFive||[]).length,0);}assert.equal(JSON.stringify(raw),copy);console.log('PASS actual Firebase sparse cohort hydration, numeric conversion rejected, two IC unknown scores preserved, input immutable');}
const rejectionVM={};vm.createContext(rejectionVM);vm.runInContext(modelSource.slice(modelSource.indexOf('const rejectRow ='),modelSource.indexOf('const rejectTotals =')).replace('const rejectRow =','globalThis.rejectRow ='),Object.assign(rejectionVM,{num:M.num}));const legacyResub=rejectionVM.rejectRow({rejectCLCount:20,rejectSWCount:5,resubmitCount:14,resubmitCLCount:0,resubmitSWCount:0});assert.equal(legacyResub.resubTotal,14);assert.equal(legacyResub.rawTotal,25);assert.equal(legacyResub.clResub,null);assert.equal(legacyResub.swResub,null);assert.equal(rejectionVM.rejectRow({resubmitCount:14,resubmitCLCount:2,resubmitSWCount:3}).resubTotal,14);const oldReject={cl:2,sw:3,clResub:1,swResub:0};assert.equal(JSON.stringify(rejectionVM.rejectRow(oldReject)),JSON.stringify(oldReject));
const row=(uid,pay,teamKey,netPayment)=>({uid,payDate:pay,teamKey,netPayment,assignmentId:'approved',assignmentConfigHash:'fixture'});
const original={weeklyProfitRecaps:{'2026-10-02':{u:row('u','2026-10-02','fuse',1),legacy:row('legacy','2026-10-02','fuse',2)}},profitMonthlyBep:{}},before=JSON.stringify(original);
const teams={fuse:{roster:{u:{}},weekly:{'2026-10-02':{u:row('u','2026-10-02','fuse',0)},'2026-10-09':{u:row('u','2026-10-09','fuse',3)},'2026-09-25':{u:row('u','2026-09-25','fuse',99)}},bep:{'2026-10':{u:0}}},youngwave:{weekly:{'2026-10-02':{other:row('other','2026-10-02','youngwave',9)}}}};
const merged=M.mergeRecapFinancialSource(original,'2026-10',teams,'fuse').state;
assert.equal(merged.weeklyProfitRecaps['2026-10-02'].u.netPayment,0);assert.equal(merged.weeklyProfitRecaps['2026-10-02'].legacy.netPayment,2);assert.equal(merged.weeklyProfitRecaps['2026-10-09'].u.netPayment,3);assert(!merged.weeklyProfitRecaps['2026-09-25']);assert(!merged.weeklyProfitRecaps['2026-10-02'].other);assert.equal(merged.profitMonthlyBep['2026-10'].u,0);assert.equal(JSON.stringify(original),before);
for(const invalid of [row('wrong','2026-10-02','fuse',5),row('u','2026-11-06','fuse',5),row('u','2026-10-02','youngwave',5)]){const r=M.mergeRecapFinancialSource(original,'2026-10',{fuse:{weekly:{'2026-10-02':{u:invalid}}}});assert(!r.state.weeklyProfitRecaps['2026-10-02'].u);assert(r.warnings.length);}
const saved={version:1,month:'2026-09',revision:7,members:[{id:'u',name:'고정예시',incomeWeeks:[1,2,3,4]}]};
let reads=[],deny='',profile={uid:'admin',status:'active',role:'AOP'},access=null;
const values={'users':{u:{uid:'u',name:'예시',role:'TL',status:'active'}},sales:{},'privateConfig/allowedMembers':['예시'],'privateConfig/founder/name':'관리자','recapStudioTeams':teams,'recapStudioTeams/fuse':teams.fuse,'recaps/keynote/2026-09':saved};
globalThis.__recapFixture={session:{currentUser:{uid:'anon'},authStateReady:async()=>{}},database:{},auth:{},db:{ref:(_,p)=>p,get:async path=>{reads.push(path);if(path===deny)throw Error('permission-denied');if(path==='authSessions/anon')return {val:()=>({userUid:profile.uid})};if(path==='users/'+profile.uid)return {val:()=>profile};if(path==='recapStudioAccess/viewers/'+profile.uid)return {val:()=>access};return {val:()=>values[path]??null};},set:()=>{throw Error('WRITE FORBIDDEN');},runTransaction:()=>{throw Error('WRITE FORBIDDEN');}}};
const cloudSource=fs.readFileSync(new URL('../assets/recap-keynote/cloud.js',import.meta.url),'utf8').replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`).replace('let runtime;','let runtime=Promise.resolve(globalThis.__recapFixture);');
const C=await import('data:text/javascript;base64,'+Buffer.from(cloudSource).toString('base64'));let api=C.gateway();await api.restore();let loaded=await api.load('2026-10');assert.equal(loaded.state.weeklyProfitRecaps['2026-10-09'].u.netPayment,3);assert(reads.includes('recapStudioTeams'));const nine=await api.load('2026-09');assert.equal(JSON.stringify(nine.saved),JSON.stringify(saved));deny='recapStudioTeams';await assert.rejects(api.load('2026-10'),/canonical/);deny='';
profile={uid:'lead',status:'active',role:'TL'};access={scope:'team',teamKey:'fuse',active:true};reads=[];api=C.gateway();await api.restore();loaded=await api.load('2026-10');assert(reads.includes('recapStudioTeams/fuse'));assert(!reads.includes('recapStudioTeams'));assert(!reads.includes('recapStudioTeams/youngwave'));assert(!loaded.state.weeklyProfitRecaps['2026-10-02'].other);
access={scope:'team',teamKey:'fuse',revokedAt:1};reads=[];await api.load('2026-10');assert(!reads.some(p=>p.startsWith('recapStudioTeams')));
console.log('PASS canonical>legacy/zero, canonical-only month rows, legacy-only preserved, UID/pay/team guards, exact TL scope/revocation, admin read failure closed, savedSeptember unchanged, no writes');
const confirmed={month:'2026-10',weeks:M.schedule('2026-10'),members:[{id:'u',uid:'u',name:'확정 예시',scores:[1,2,3,4,5],incomeWeeks:[1,null,0,2,3],days:4}],roster:[{id:'u',uid:'u',name:'확정 예시'}],callbacks:{u:2},icPlans:{u:{goal:'유지'}},wins:[{title:'확정 회고'}],sourceNotes:{salesSnapshot:{confirmed:true,month:'2026-10',sourceFile:'attachment.pptx',memberUids:['u']}}};
const fresh={month:'2026-10',weeks:M.schedule('2026-10'),members:[{id:'u',uid:'u',days:100},{id:'extra',uid:'extra'}],roster:[{id:'extra'}]};
const confirmedBytes=JSON.stringify(confirmed);assert.deepEqual(M.preserveDraftSourceSnapshot(confirmed,fresh).members,confirmed.members);assert.equal(JSON.stringify(confirmed),confirmedBytes);assert.equal(M.preserveDraftSourceSnapshot({month:'2026-09'},fresh),null);
for(const change of [{memberUids:['other']},{month:'2026-09'},{confirmed:false},{sourceFile:''}]){const invalid=structuredClone(confirmed);Object.assign(invalid.sourceNotes.salesSnapshot,change);assert.throws(()=>M.preserveDraftSourceSnapshot(invalid,fresh),/기존 내용은 유지/);}
const appSource=fs.readFileSync(new URL('../assets/recap-keynote/app.js',import.meta.url),'utf8');
const appBlock=(from,to)=>{
  const start=appSource.indexOf(from),end=appSource.indexOf(to,start+from.length);
  assert(start>=0&&end>start,'Missing app block '+from);
  return appSource.slice(start,end);
};
// Exercise both entry points with the live adapter and a simulated workbook.
// A confirmed attachment remains the source citation while monthly values refresh.
{
  const liveResult=month=>{
    const [{start,pay}]=M.schedule(month);
    return {sourceComplete:true,warnings:[],state:{
      sourceAt:Date.parse(start+'T12:00:00Z'),
      users:{u:{uid:'u',name:'Author',role:'LR',status:'active'},extra:{uid:'extra',name:'New',role:'LR',status:'active'}},
      memberInfo:{Author:{join:start},New:{join:start}},
      sales:{[start]:{Author:{count:7,checked:true},New:{count:2,checked:true}}},
      weeklyProfitRecaps:{[pay]:{u:{netPayment:430,rejectCLCount:3,rejectSWCount:1,resubmitCount:1}}}
    }};
  };
  let result=liveResult(confirmed.month),loads=0,saves=0,edits=0,toast='';
  const draft=M.makeDraft({},confirmed.month,{...M.makeDraft(result.state,confirmed.month),...structuredClone(confirmed),headline:'Unpublished title',notes:{sales:'Unpublished analysis'}});
  const before=JSON.stringify(draft);
  result.saved={...structuredClone(draft),headline:'Old title',notes:{sales:'Old note'}};
  const ctx={draft,month:confirmed.month,M,user:{uid:'admin'},loadToken:1,changeVersion:0,readOnly:false,
    sourceSyncing:false,sourceSaveBlocked:false,dirty:true,saving:false,editing:true,isShare:false,isPublishedReader:false,
    api:{load:async()=>{loads++;return result;},save:async d=>{saves++;return d;}},
    liveSource:null,noticeMessages:[],$:()=>({open:false}),copy:structuredClone,
    changed:()=>{edits++;ctx.changeVersion++;},toast:m=>{toast=m;},status(){},render(){},renderNotice(){}};
  vm.createContext(ctx);
  vm.runInContext([
    appBlock('function normalizePromotionChecklists(', 'const number ='),
    appBlock('const liveResultComplete=', 'async function makeLoaded('),
    appBlock('async function persistLiveSource(', 'function queueSourceRefresh('),
    appBlock('async function syncLiveSource(', "document.addEventListener('visibilitychange'"),
    appBlock('async function refreshSource(', 'function setEditing(')
  ].join('\n'),ctx);
  assert.equal(await ctx.syncLiveSource(),false);
  assert.equal(loads,0);
  await ctx.refreshSource();
  assert.equal(loads,1);assert.equal(edits,1);assert.equal(ctx.dirty,true);assert.equal(saves,0);
  assert.equal(ctx.liveSource,result);assert.match(toast,/최신 수치를 적용/);
  assert.equal(JSON.stringify(draft),before);
  assert.deepEqual(ctx.draft.sourceNotes.salesSnapshot,confirmed.sourceNotes.salesSnapshot);
  for(const key of ['headline','notes','wins','callbacks','icPlans'])assert.deepEqual(ctx.draft[key],draft[key],key);
  assert.deepEqual(ctx.draft.members.map(m=>m.id).sort(),['extra','u']);
  const user=ctx.draft.members.find(m=>m.id==='u');
  assert.equal(user.scores[0],7);assert.equal(user.days,1);assert.equal(user.incomeWeeks[0],430);
  assert.equal(user.rejectWeeks[0].rawTotal,4);assert.equal(user.rejectWeeks[0].resubTotal,1);
  assert.equal(M.totals(ctx.draft).sales,9);
  const refreshed=JSON.stringify(ctx.draft);
  result={...result,sourceComplete:false,state:{users:{},sales:{}}};
  await ctx.refreshSource();
  assert.equal(JSON.stringify(ctx.draft),refreshed);assert.equal(ctx.dirty,true);
  assert.equal(saves,0);assert.equal(edits,1);assert.match(toast,/적용하지 않았습니다/);
  assert(ctx.noticeMessages.some(s=>s.includes('현재 수치를 유지')));
  result=liveResult('2026-09');ctx.month='2026-09';ctx.draft=M.makeDraft({},ctx.month);
  ctx.dirty=false;ctx.editing=false;ctx.user={uid:'reader'};
  assert.equal(await ctx.syncLiveSource(),true);
  assert.equal(ctx.draft.members.length,2);assert.equal(M.totals(ctx.draft).sales,9);
  assert.equal(ctx.dirty,false);assert.equal(saves,0);
}
console.log('PASS live refresh preserves attachment provenance and unsaved editorial content, updates monthly values and ignores incomplete sources');
const recruiting={rows:Array.from({length:8},(_,i)=>({id:'r'+i,name:'예시'+i,booking:10,showup:5,starter:i===0?2:i===1?1:null})),firstFieldCohort:{month:'2026-10',count:5,presenceVerified:3,externalVerified:1,unattributed:1,conversion:null}};
const summary=M.recruitingSummary(recruiting,'2026-10');assert.equal(summary.starter,null);assert.equal(summary.knownStarter,3);assert.equal(summary.firstFieldCohort.count,5);assert.equal(M.recruitingSummary(recruiting,'2026-09').firstFieldCohort,null);assert.equal(M.recruitingSummary({rows:[{booking:4,showup:2,starter:1}]}).starter,1);
const renderCtx={privateRecap:()=>false,draft:{recruiting,notes:{},goals:{}},month:'2026-10',M,view:()=>({}),fmt:v=>v==null?'—':String(v),esc:String,pct:v=>v==null?'N/A':v+'%',ratio:(a,b)=>a!=null&&b>0?a/b*100:null,rankWithStories:(_r,html)=>html,table:(heads,rows,foot)=>heads.join('|')+rows.join('')+foot,empty:()=>'',totals:()=>({sales:0,avg:0,days:0,income:0,rate:0}),callbackSummary:()=>({missing:0,rate:0,submitted:0,days:0}),monthName:()=>'',avgFmt:String,money:String,nextMonthName:()=>''};vm.createContext(renderCtx);for(const name of ['recruiting','recruitCohortNote','renderRecruit','renderOverview'])vm.runInContext(appSource.split('\n').find(line=>line.startsWith('function '+name+'(')),renderCtx);assert(renderCtx.renderRecruit().includes('10월 첫필드'));assert(renderCtx.renderRecruit().includes('이전 달 면접자'));assert(renderCtx.renderRecruit(true).includes('확인된 스타터'));assert(renderCtx.renderRecruit(true).includes('부분 확정'));assert(renderCtx.renderRecruit(true).includes('<td>3</td>'));assert(renderCtx.renderOverview().includes('첫필드 인원'));assert(renderCtx.renderOverview().includes('5명'));renderCtx.draft.recruiting.firstFieldCohort.count=7;assert(renderCtx.renderOverview().includes('7명'));
if(process.env.RECAP_ACTUAL_SOURCE){const raw=JSON.parse(fs.readFileSync(process.env.RECAP_ACTUAL_SOURCE,'utf8')),teams=Object.fromEntries(['presence','fuse','youngwave'].map(key=>[key,{weekly:raw['recapStudioTeams/'+key+'/weekly']||{}}])),joined=M.mergeRecapFinancialSource({weeklyProfitRecaps:raw.weeklyProfitRecaps||{}},'2026-10',teams).state.weeklyProfitRecaps;let count=0;for(const team of Object.values(teams))for(const [pay,rows]of Object.entries(team.weekly))if(pay.startsWith('2026-10'))for(const [uid,r]of Object.entries(rows)){count++;const normalized=rejectionVM.rejectRow(joined[pay][uid]);assert.equal((normalized.clResub!=null&&normalized.swResub!=null)?normalized.clResub+normalized.swResub:normalized.resubTotal,(M.num(r.resubmitCount)!=null&&M.num(r.resubmitCount)>=0?M.num(r.resubmitCount):(Number(r.resubmitCLCount)||0)+(Number(r.resubmitSWCount)||0)));}assert.equal(count,46);console.log('PASS actual46 canonical rows: resub total equals workbook definition; no financial values printed');}
console.log('PASS independent first-field cohort, null global starters/known partial3, rank+overview labels, cross-cohort conversion suppressed, counts read from payload');
const duplicate=M.mergeRecapFinancialSource(original,'2026-10',{fuse:{weekly:{'2026-10-02':{u:row('u','2026-10-02','fuse',1)}}},youngwave:{weekly:{'2026-10-02':{u:row('u','2026-10-02','youngwave',2)}}}});assert(!duplicate.state.weeklyProfitRecaps['2026-10-02'].u);assert(duplicate.warnings.some(w=>w.includes('중복')));
const icCtx={view:()=>({id:'ic'}),draft:{members:[{id:'monthly'}],roster:[{id:'old',name:'월간IC',role:'IC'}],tree:[{id:'old',name:'월간IC',role:'IC'}],currentICMembers:[{id:'new1',name:'현재IC하나',role:'IC',asOf:'2026-11-12'},{id:'new2',name:'현재IC둘',role:'IC',asOf:'2026-11-12'}],icOrder:['new2','new1'],icPlans:{}},M,Map,Set};vm.createContext(icCtx);for(const name of ['allPeople','icMembers','icPlanPeople'])vm.runInContext(appSource.split('\n').find(l=>l.startsWith('function '+name+'(')),icCtx);const monthlyBefore=JSON.stringify([icCtx.draft.members,icCtx.draft.roster,icCtx.draft.tree]);assert.deepEqual(Array.from(icCtx.icMembers(),m=>m.id),['new2','new1']);assert.deepEqual(Array.from(icCtx.icPlanPeople(),m=>m.id),['new2','new1']);assert.equal(JSON.stringify([icCtx.draft.members,icCtx.draft.roster,icCtx.draft.tree]),monthlyBefore);delete icCtx.draft.currentICMembers;delete icCtx.draft.icOrder;assert.equal(icCtx.icMembers()[0].id,'old');
const event={id:'e',name:'예시',date:'',displayDate:'10월 마지막 주',datePrecision:'week-range',dateRange:{start:'2026-10-26',end:'2026-10-31'},type:'OUT'};renderCtx.draft={month:'2026-10',events:[event],qc:{startCount:1}};renderCtx.number=M.num;renderCtx.shortDate=d=>d.slice(5);renderCtx.tag=String;vm.runInContext(appSource.split('\n').find(l=>l.startsWith('function renderQC(')),renderCtx);assert(renderCtx.renderQC().includes('10월 마지막 주'));vm.runInContext(appSource.split('\n').find(l=>l.startsWith('const setRecords =')).replace('const setRecords =','globalThis.setRecords ='),renderCtx);renderCtx.setRecords('events',[{...event,date:'2026-10-30'}]);assert.equal(renderCtx.draft.events[0].displayDate,undefined);assert.equal(renderCtx.draft.events[0].dateRange,undefined);
console.log('PASS cross-team duplicate fail-closed, currentIC separate from monthly membership/legacy9fallback, QC week-range display and explicit-date metadata cleanup');
renderCtx.draft={month:'2026-10',sourceNotes:{salesSnapshot:{confirmed:true}},events:[event],qc:{startCount:1}};const octoberQC=renderCtx.renderQC();assert(!octoberQC.includes('qc-date-label'));assert(!octoberQC.includes('일자'));assert(octoberQC.includes('사유'));
renderCtx.draft.month='2026-09';
renderCtx.draft.events.push({...event,id:'sept',displayDate:'9월 마지막 주',dateRange:{start:'2026-09-28',end:'2026-09-30'}});
const septemberQC=renderCtx.renderQC();
assert(septemberQC.includes('qc-date-label'));assert(septemberQC.includes('9월 마지막 주'));assert(!septemberQC.includes('10월 마지막 주'));
console.log('PASS October confirmed QC date column omitted; September original date rendering preserved');
const cbDraft={month:'2026-10',sourceNotes:{salesSnapshot:{confirmed:true}},members:[{id:'a',days:8},{id:'b',days:0}],roster:[{id:'extra'}],
  callbacks:{},callbackDays:{b:0},callbackCalendar:{available:true,days:{a:10,b:1}}};
const cbMember=cbDraft.members[0];
assert.equal(M.callbackDays(cbDraft,cbMember),10);
assert.equal(M.callbackDaySource(cbDraft,cbMember),'automatic');
assert.equal(M.callbackDays(cbDraft,cbDraft.members[1]),0);
assert.deepEqual(M.callbackGroups(cbDraft).rows.map(m=>m.id),['a','b']);
assert.equal(M.callbackGroups(cbDraft).rate,null);
cbDraft.callbacks.a=5;assert.equal(M.callbackGroups(cbDraft).rate,50);
cbDraft.callbacks.a=0;assert.equal(M.callbackGroups(cbDraft).rate,0);
delete cbDraft.callbacks.a;assert.equal(M.callbackGroups(cbDraft).rate,null);
cbDraft.callbackDays.a=99;
assert.equal(M.callbackDays(cbDraft,cbMember),99);assert.equal(M.callbackDaySource(cbDraft,cbMember),'manual');
cbDraft.month='2026-09';assert.equal(M.callbackDays(cbDraft,cbMember),99);
console.log('PASS callback calendar denominator, empty/50%/zero/clear, monthly-only scope, and manual override even for confirmed attachments');

import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),read=path=>fs.readFileSync(new URL(path,root),'utf8');
const M=await import('data:text/javascript;base64,'+Buffer.from(read('assets/recap-keynote/model.js')).toString('base64'));
const month='2031-12',weeks=M.schedule(month),day=weeks[0].start;
const record=(count,extra={})=>({count,checked:true,...extra});
const state={sourceAt:Date.parse(day+'T12:00:00Z'),users:{a:{uid:'a',name:'Alpha',role:'LR',status:'active'},b:{uid:'b',name:'Beta',role:'IC',status:'active'},test:{uid:'test',name:'테스트 가입검증',status:'active'}},memberInfo:{Alpha:{join:day},Beta:{join:day}},sales:{[day]:{Alpha:record(8),Beta:record(2),ignored:record(0,{checked:false})}},weeklyProfitRecaps:{[weeks[0].pay]:{a:{netPayment:100,rejectCLCount:3,rejectSWCount:0,resubmitCount:0}}}};
const saved=M.makeDraft(state,month);saved.members=saved.members.filter(m=>m.id==='a');saved.members[0].scores=[99,0,0,0];saved.members[0].team='Manual';saved.members[0].teamManual=true;
Object.assign(saved,{headline:'Written headline',wins:[{id:'win',title:'Written WIN'}],notes:{sales:'Written prose'},goals:{focus:'Written goal'},layout:{'sales:main:0':{'1-2':{t:'Written paragraph',x:4,s:1.2}}},callbacks:{a:3},callbackDays:{a:7},icPlans:{a:{focus:'Written plan'}},events:[{id:'manual',name:'Alpha',reason:'Written reason'}],recruiting:{rows:[{name:'Alpha',booking:9,showup:8,starter:2}],source:'External confirmed'}});
const before=JSON.stringify(saved),fresh=M.hydrateLiveDraft(state,month,saved);
assert.deepEqual(fresh.members.map(m=>m.id),['a','b']);assert.equal(M.totals(fresh).sales,10);assert.equal(fresh.members[0].team,'Manual');
for(const key of ['headline','wins','notes','goals','layout','callbacks','callbackDays','icPlans','events','recruiting'])assert.deepEqual(fresh[key],M.makeDraft({},month,saved)[key]);
assert.equal(JSON.stringify(saved),before);assert.equal(fresh.members[0].rejectWeeks[0].resubTotal,0);assert.equal(fresh.members[1].rejectWeeks[0],null);
const fin=M.financialTotals(fresh);assert.equal(fin.sales,10);assert.equal(fin.rejectSales,8);assert.equal(fin.rejectRate,37.5);assert.equal(fin.reject,3);assert.equal(fin.income,100);assert.deepEqual(fin.rejectCoverage,{entered:1,expected:4});
assert.equal(fresh.liveSource.signature,M.hydrateLiveDraft({...state,sourceAt:state.sourceAt+1000},month,saved).liveSource.signature);
const changed=structuredClone(state);changed.sales[day].Beta.count=3;assert.notEqual(fresh.liveSource.signature,M.hydrateLiveDraft(changed,month,saved).liveSource.signature);
assert.equal(M.currentReportMonth(new Date(day+'T00:00:00Z')),month);
// Match workbook recorded-cell semantics and first-field anchors.
const raw=structuredClone(state);raw.sales[day].Alpha=record(0,{checked:false});assert.equal(M.totals(M.hydrateLiveDraft(raw,month)).days,1);
for(const flag of ['cleared','beforeFirstField','na','rally']){const sample=structuredClone(state);sample.sales[day].Alpha=record(9,{[flag]:true});assert.equal(M.hydrateLiveDraft(sample,month).members.find(m=>m.id==='a').days,0);}
const anchor=structuredClone(state);anchor.memberInfo.Alpha.join=weeks[0].end;assert.equal(M.hydrateLiveDraft(anchor,month).members.find(m=>m.id==='a').days,0);
// Guard asynchronous refresh and automatic persistence independently of Firebase.
const departed=structuredClone(fresh);departed.lifecycle=[{id:'b',name:'Beta',left:day,removed:true}];departed.recruiting={rows:[{name:'Beta',booking:2,showup:1,starter:1}]};departed.events=[{id:'out_b',name:'Beta',type:'OUT',date:month+'-01'}];const rawBefore=JSON.stringify(departed.members);assert.deepEqual(M.performanceMembers(departed).map(row=>row.id),['a']);assert.equal(M.totals(departed).sales,8);assert.equal(M.financialTotals(departed).rejectSales,8);assert.equal(JSON.stringify(departed.members),rawBefore);assert.equal(M.recruitingSummary(departed.recruiting).rows[0].name,'Beta');assert.equal(departed.events[0].name,'Beta');assert.equal(M.reportRecruiting(departed).rows.length,0);assert.equal(M.reportRecruiting(departed).booking,2);assert.equal(M.reportEvents(departed).length,1);assert.equal(M.reportEvents({...departed,events:[{name:'Beta',date:M.monthShift(month,-1)+'-01',type:'OUT'}]}).length,0);
departed.rejectionTrend={history:[M.monthShift(month,-2),M.monthShift(month,-1)].map(month=>({month,sales:30,rawReject:13,resub:3,members:[{id:'a',name:'Alpha',sales:10,rawReject:4,resub:1},{id:'b',name:'Beta',sales:20,rawReject:9,resub:2}]}))};const filtered=M.rejectionTrend(departed);assert.deepEqual(filtered.people.map(row=>row.id),['a']);assert.equal(filtered.rows[0].sales,10);assert.equal(filtered.rows[0].netReject,3);assert.equal(filtered.combined.sales,28);assert.equal(filtered.combined.netReject,9);
assert.equal(M.isPresentationExcluded({...departed,sourceNotes:{presentation:{excludedMemberUids:['a']}}},{memberId:'a'}),true);
assert.equal(M.isPresentationExcluded({...departed,members:[...departed.members,{id:'different',name:'Beta'}]},{id:'different',name:'Beta'}),false);assert.equal(M.isPresentationExcluded(departed,{id:'recruit-entry-id',name:'Beta'}),true);
const today=new Date(Date.now()+9*60*60*1000).toISOString().slice(0,10);assert.equal(M.isPresentationExcluded({sourceAt:1,sourceNotes:{presentation:{asOf:'2000-01-01'}}},{id:'later-departure',left:today}),true);
const app=read('assets/recap-keynote/app.js'),start=app.indexOf('const liveResultComplete='),end=app.indexOf('async function loadMonth(',start);
let saves=0,loads=0;
const result={state,sourceComplete:true,saved};
const ctx={M:{...M,currentReportMonth:()=> '2099-12'},isShare:false,isPublishedReader:false,readOnly:false,user:{uid:'admin'},month,draft:fresh,loadToken:1,dirty:false,saving:false,editing:false,sourceSaveBlocked:false,sourceSyncing:false,changeVersion:0,liveSource:result,noticeMessages:[],sourceTimer:null,sourceUnsubscribe:null,
 api:{save:async d=>{saves++;return {...d,revision:(d.revision||0)+1,updatedAt:1};},load:async()=>{loads++;return result;}},$:()=>({open:false}),copy:structuredClone,normalizePromotionChecklists:x=>x,status:()=>{},render:()=>{},renderNotice:()=>{},changed:()=>{ctx.dirty=true;ctx.changeVersion++;},setTimeout:()=>1,clearTimeout:()=>{},setInterval:()=>{},document:{visibilityState:'visible',addEventListener(){}},window:{addEventListener(){}}};
vm.createContext(ctx);vm.runInContext(app.slice(start,end),ctx);
await ctx.persistLiveSource(result);assert.equal(saves,1);
ctx.user={uid:'tl'};await ctx.persistLiveSource(result);assert.equal(saves,1);
ctx.user={uid:'admin'};await ctx.persistLiveSource({...result,sourceComplete:false});assert.equal(saves,1);
ctx.dirty=true;await ctx.syncLiveSource();assert.equal(loads,0);ctx.dirty=false;
ctx.draft=structuredClone(fresh);ctx.draft.headline='Unsaved editorial';ctx.dirty=true;ctx.editing=true;const savedBefore=saves;assert.equal(await ctx.syncLiveSource({manual:true}),true);assert.equal(ctx.draft.headline,'Unsaved editorial');assert.equal(ctx.dirty,true);assert.equal(saves,savedBefore);ctx.dirty=false;ctx.editing=false;
ctx.api.save=async()=>{saves++;throw Object.assign(new Error('Conflict'),{code:'recap/conflict'});};ctx.liveSource=result;ctx.draft=fresh;
await ctx.persistLiveSource(result);assert.equal(ctx.sourceSaveBlocked,true);const after=saves;await ctx.persistLiveSource(result);assert.equal(saves,after);
ctx.sourceSaveBlocked=false;let finish;ctx.api.load=()=>new Promise(resolve=>finish=resolve);const pending=ctx.syncLiveSource();ctx.month='2032-01';ctx.loadToken++;const untouched=ctx.draft;finish(result);await pending;assert.equal(ctx.draft,untouched);
assert(app.includes('M.hydrateLiveDraft(liveSource.state,month,backup.draft)'));
assert(read('recap-library.html').includes('const current=currentReportMonth()'));
console.log('PASS live roster/source overlay, editorial preservation, matched financial denominator, stable semantic fingerprint, current report month, field predicates, admin-only CAS guards, conflict and stale-request protection');

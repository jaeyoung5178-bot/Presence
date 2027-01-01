import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=name=>fs.readFileSync(new URL('../assets/recap-keynote/'+name,import.meta.url),'utf8');
const load=name=>import('data:text/javascript;base64,'+Buffer.from(read(name)).toString('base64'));
const M=await load('model.js'), {annualSections,planChapters,goalSections,standaloneSections,goalSheetFor,legacySections,readAnnualPlan}=await load('annual-plan.js');
const plan={year:2032,ownerPath:{edition:2}},personalSheet={year:2032,areas:Array.from({length:3},()=>({name:'Area',title:'Aim',detail:'Action'}))};
assert.equal(goalSheetFor(plan,personalSheet),personalSheet);
assert.equal(goalSheetFor(plan,{...personalSheet,year:2031}),null);
assert.equal(goalSheetFor(plan,{...personalSheet,areas:personalSheet.areas.slice(1)}),null);
assert.deepEqual(goalSections.map(([k])=>k),['current','cover','axes','tree','start','results','recruiting','icplan','school','goals','road','personal','rewards','finish']);
assert.deepEqual(standaloneSections.slice(0,4).map(([k])=>k),['cover','axes','current','tree']);
const app=read('app.js'), block=(a,b)=>app.slice(app.indexOf(a),app.indexOf(b,app.indexOf(a)));
const ctx=vm.createContext({M,annualSections,readAnnualPlan,liveSource:null,isShare:false,isPublishedReader:false,user:{uid:'admin',status:'active'}});
vm.runInContext(block('function privateRecap()', 'function ownerNote(')+block('function comparisonRows(','function compareDeductions('),ctx);

assert(ctx.privateRecap());
for(const flags of [{isShare:true},{isPublishedReader:true},{user:{uid:'other',status:'active'}},{user:{uid:'admin',status:'disabled'}}]){
  const original={isShare:false,isPublishedReader:false,user:ctx.user};
  Object.assign(ctx,flags);
  assert.equal(ctx.privateRecap(),false);assert.equal(ctx.ownerHistory(),null);
  Object.assign(ctx,original);
}
const roster=['only','same','same','empty','zero','skip','event','after','before','unknown','cleared','no-show'].map((name,i)=>({id:String(i+1),name}));
const previous=M.schedule('2030-09'), start=previous[0].start,end=previous.at(-1).end;
roster[7].join='2031-01-01';roster[8].left='2029-01-01';
const sales={
  [start]:{only:{count:7,updatedAt:3},same:{count:4},empty:{count:0},zero:{count:0,checked:true},skip:{count:7,na:true},event:{count:2,rally:true},after:{count:9},before:{count:4},unknown:{},cleared:{count:6,cleared:true},'no-show':{count:5,beforeFirstField:true}},
  [start+'|only']:{count:20,updatedAt:2},[end]:{only:{count:1}},
  '2031-01-02':{only:{count:9}}
};
const prior=ctx.priorSales('2031-01',sales,roster);
assert.equal(prior.month,'2030-09');
assert.equal(prior.counts.size,2);
assert.equal(prior.counts.get('1'),8);
assert.equal(prior.counts.get('5'),0);
assert.equal(ctx.priorSales('2031-01',null,roster).counts.size,0);
assert.equal(ctx.association([{a:1,sales:1},{a:2,sales:2}],'a'),null);
assert.equal(ctx.association([1,2,3].map(a=>({sales:3,a})),'a'),null);
assert.equal(ctx.association([1,2,3].map(a=>({sales:4-a,a})),'a'),-1);
assert.equal(ctx.association([1,2,3].map(a=>({sales:a,a})),'a'),1);
assert.equal(readAnnualPlan({month:'2030-12'}),null);
assert.equal(readAnnualPlan({month:'2030-11',sourceNotes:{annualPlan:{},recruitingPlan:{}}}),null);


// Compare only real work. Four earlier pay periods plus the reporting month
// stay in their own positions, including across a year boundary.
const staff=[{id:'a',name:'One'},{id:'b',name:'Two'},{id:'c',name:'Partial'},{id:'d',name:'New'}];
const yr=['2030-09','2030-10','2030-11','2030-12','2031-01'];
const sheet={};
for(const [i,m]of yr.slice(0,-1).entries()){
  const weeks=M.schedule(m);
  sheet[weeks[0].start]={One:{count:10+i,checked:true},Two:{count:i,checked:true},New:{count:0},Partial:i>=2?{count:i*5}:{na:true,count:7}};
  sheet[weeks.at(-1).end]={One:{count:1}};
}
sheet[M.schedule(yr.at(-1))[0].start]={One:{count:100}};
const asOf=()=>({sales:6,days:2});
const history=ctx.salesWindow('2031-01',sheet,staff,staff,asOf);
assert.deepEqual([...history.labels],yr);
assert.deepEqual(Array.from(history.people,p=>[...p.values]),[[11,12,13,14,6],[0,1,2,3,6],[null,null,10,15,6]]);
assert.deepEqual([...history.team.sizes],[2,2,3,3,4]);
assert.deepEqual([...history.team.values],[11,13,25,32,24]);
assert.deepEqual([...history.common.values],[11,13,15,17,12]);
assert.equal(history.maximum,15);
assert.equal(ctx.salesWindow('2031-01',{},staff,staff,asOf),null);
assert.equal(ctx.historyCell(history,staff[3]).includes('button'),false);
ctx.esc=s=>s;ctx.fmt=String;
assert.equal((ctx.historyCell(history,staff[2]).match(/<i style=/g)||[]).length,3);
assert.equal(ctx.historyCell(history,staff[1]).includes('9월 0건'),true);
const thirty=x=>M.financialMemberMetric({}, {scores:[x],rejectWeeks:[{cl:30,sw:0,clResub:0,swResub:0}]}).rejectRate;
assert.equal(thirty(100),30);assert.equal(thirty(30),100);assert.equal(thirty(15),200);assert.equal(thirty(0),null);

const run=vm.createContext({M,baseViews:[{id:'promotion',c:7},{id:'overview',c:8}],INTRO:[],draft:{month:'2030-12',sourceNotes:{annualPlan:{}}},views:[],page:0,annualModel:()=>({ownerPath:{edition:2}}),annualSections,legacySections});
vm.runInContext(block('function rebuildViews(){','function renderCover(){'),run);
run.rebuildViews();
const sequence=Array.from(run.views,v=>v.key);
assert.deepEqual(sequence,['overview:main:0',...annualSections.map(([kind])=>'annual:'+kind)]);
assert.deepEqual(annualSections.map(([kind])=>kind),["current","cover","tree","start","results","recruiting","icplan","school","goals","road","rewards","finish"]);
assert.equal(sequence[1],'annual:current');
assert.equal(sequence[2],'annual:cover');
assert.equal(sequence.at(-1),'annual:finish');
Object.assign(run,{month:'2030-12',location:{hash:''},planState:{},privateRecap:()=>true,hasYearPlan:()=>true,esc:String});
vm.runInContext(block('function ownerNavigation(','function syncOwnerCanvas(')+block('function ownerTabs(','function weekLabels('),run);
for (const [i,[kind]] of annualSections.entries()){
  const hash=kind==='current'?'#master-plan':'#master-plan/'+kind;
  assert.equal(run.annualHash(run.views[i+1]),hash);
  run.location.hash=hash;run.openRecapSection();assert.equal(run.page,i+1,hash);
  const tabs=run.ownerNavigation(run.views[i+1],[]);
  assert.equal((tabs.match(/data-action="page"/g)||[]).length,12);
  assert.equal((tabs.match(/aria-current="page"/g)||[]).length,1);
}
for(const [alias,target] of Object.entries({current:'current',cases:'icplan',first:'goals',second:'goals',teams:'tree'})){
  run.location.hash='#master-plan/'+alias;run.openRecapSection();
  assert.equal(run.views[run.page].kind,target,alias);
}
run.location.hash='#summary';run.openRecapSection();assert.equal(run.page,0);
Object.assign(run,{goalSections,annualModel:()=>({...plan,goalSheet:personalSheet})});
run.rebuildViews();
assert.deepEqual(Array.from(run.views.slice(1),v=>v.kind),goalSections.map(([k])=>k));
for(const k of ['axes','personal']){
  run.location.hash='#master-plan/'+k;run.openRecapSection();
  assert.equal(run.views[run.page].kind,k);
}
run.location.hash='#summary';run.openRecapSection();assert.equal(run.page,0);
assert(run.ownerTabs(run.views[0]).includes('data-index="1"'));
assert(run.ownerTabs({c:1,id:'recruit'}).includes('data-index="'+run.views.findIndex(v=>v.kind==='recruiting')+'"'));
const powerSheet={...personalSheet,power:Array.from('POWER',letter=>({name:letter,title:'Habit',detail:'Action'}))};
assert.equal(planChapters({power:[{}]}),goalSections);
assert.deepEqual(planChapters(powerSheet,true).slice(0,5).map(([key])=>key),['cover','axes','current','power','tree']);
Object.assign(run,{planChapters,annualModel:()=>({...plan,goalSheet:powerSheet})});
run.rebuildViews();
assert.deepEqual(Array.from(run.views.slice(1,6),v=>v.kind),['current','cover','axes','power','tree']);
run.location.hash='#master-plan/power';run.openRecapSection();
assert.equal(run.views[run.page].kind,'power');
run.location.hash='#summary';run.openRecapSection();
run.privateRecap=()=>false;run.location.hash='#master-plan/rewards';run.openRecapSection();
assert.equal(run.page,0);assert.equal(run.ownerTabs(run.views[0]),'');
run.privateRecap=()=>true;run.annualModel=()=>({});run.rebuildViews();
assert.deepEqual(Array.from(run.views.slice(1),v=>v.kind),legacySections.map(([kind])=>kind));
assert.equal(run.annualHash(run.views[1]),'#master-plan');
for(const [hash,kind] of [['#master-plan','cover'],['#master-plan/cover','cover'],['#master-plan/cases','cases'],['#master-plan/teams','teams']]){
  run.location.hash=hash;run.openRecapSection();assert.equal(run.views[run.page].kind,kind);
}
const planState={},planData={year:2031},overview={id:'annual',kind:'cover'};
let destroyed=0;
const player=vm.createContext({planState,annualModel:()=>planData,activePlan:{
  state:planState,kind:'cover',model:JSON.stringify(planData),host:{isConnected:true},
  controller:{destroy:()=>{destroyed++}}
}});
vm.runInContext(block('function keepAnnualView(','function ownerNavigation('),player);
const current=player.activePlan;
assert.equal(player.keepAnnualView(overview),true);
assert.equal(destroyed,0);
player.planState={month:6};
assert.equal(player.keepAnnualView(overview),false);
assert.equal(destroyed,1);
player.activePlan=current;player.planState=planState;planData.year++;
assert.equal(player.keepAnnualView(overview),false);
assert.equal(destroyed,2);
assert.equal(player.activePlan,null);
console.log('PASS rolling sales, missing months, verified zero, loss denominator, private comparison, actual-field eligibility, year boundary and summary → current team → cover, private jumps and backward-compatible plan links');

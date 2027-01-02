import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL('../assets/recap-keynote/'+name,import.meta.url),'utf8');
const M=await import('data:text/javascript;base64,'+Buffer.from(read('model.js')).toString('base64'));
const month='2032-02';
const d={month,qc:{startCount:4},events:[{name:'Other',type:'Out',date:month+'-10'},{name:'Third',type:'In',date:month+'-15'}],
  members:[{name:'Lead',role:'LR'},{name:'Manager',role:'TL'},{name:'Member',role:'IC'}],
  recruiting:{firstFieldCohort:{month,count:1},rows:[{name:'Lead',booking:9,showup:4,starter:1}]}};
const before=JSON.stringify(d),source=M.parseTrainingList(d,'1 First Lead\n01 First Lead\n2032-02-16 Second Manager 18 잔류\n29 Third Lead');
assert.equal(source.rows.length,3);
assert.equal(M.trainingReport(d),null);
for(const line of ['2032-01-31 First Lead','30 First Lead','4 First Member','3 First Unknown','3 First Lead OR','4 First Lead 00000000000','2 First Lead\n6 First Manager'])assert.throws(()=>M.parseTrainingList(d,line));
const monthDraft={...d,sourceNotes:{trainingStarters:source}};
source.rows.push({...source.rows[0]}, {name:'External',leader:'Lead',date:month+'-28',kind:'OR',retained:true},
  {name:'WrongMonth',leader:'Manager',date:'2032-03-01',kind:'PR'}, {name:'InvalidDate',leader:'Manager',date:'2032-02-31',kind:'PR'});
const report=M.trainingReport(monthDraft);
assert.equal(report.total,3);
assert.deepEqual(report.fields,[{name:'Second',leader:'Manager',trainingDate:'2032-02-16',date:'2032-02-18',elapsed:2}]);
assert.throws(()=>M.parseTrainingList(d,'10 First Lead 9'));
assert.deepEqual(report.retained,['Second']);
assert.deepEqual(report.leaders.map(r=>[r.leader,r.count]),[['Lead',2],['Manager',1]]);
assert.deepEqual(report.dates.map(d=>[d.date,d.count]),[['2032-02-01',1],['2032-02-16',1],['2032-02-29',1]]);
assert.equal(M.trainingReport({...monthDraft,month:'2032-03'}),null);
assert.equal(M.trainingMovement(monthDraft).end,4);
const previous={name:'Prior',leader:'Lead',trainingMonth:'2031-12',firstField:month+'-02'};
const priorMonth={...monthDraft,events:[...d.events,{name:previous.name,type:'In',date:month+'-06'}],
  sourceNotes:{trainingStarters:{...source,priorFields:[
    previous,{...previous},{...previous,name:'Second'},
    {...previous,name:'ThisMonth',trainingMonth:month},
    {...previous,name:'BadDay',firstField:month+'-30'},
    {...previous,name:'Next',firstField:'2032-03-01'}
  ]}}};
const priorReport=M.trainingReport(priorMonth);
assert.deepEqual(priorReport.priorFields,[previous]);
assert.equal(priorReport.monthlyFieldCount,2);
assert.equal(priorReport.total,report.total);
assert.deepEqual(priorReport.fields,report.fields);
assert.deepEqual(priorReport.leaders,report.leaders);
const priorCompleted=structuredClone(priorMonth);
priorCompleted.sourceNotes.trainingStarters.rows=source.rows.slice(0,3).map(r=>({...r,retained:r.retained===true}));
const priorMovement=M.trainingMovement(priorCompleted);
assert.equal(priorMovement.otherIns.find(r=>r.name==='Prior')?.firstField,previous.firstField);
assert.equal(priorMovement.end,5);
const editedStarters=M.parseTrainingList(priorMonth,'1 First Lead');
assert.deepEqual(M.trainingReport({...priorMonth,sourceNotes:{trainingStarters:editedStarters}}).priorFields,[previous]);
assert.deepEqual(M.reportRecruiting(d),M.reportRecruiting(monthDraft));
assert.equal(JSON.stringify(d),before);
const cloud=read('cloud.js');
const omit=Function(cloud.slice(cloud.indexOf('function withoutTraining'),cloud.indexOf('export function gateway'))+'\nreturn withoutTraining;')();
assert(!omit(monthDraft).sourceNotes.trainingStarters);
assert(!omit(priorCompleted).sourceNotes.trainingStarters);
assert(!omit({draft:monthDraft}).draft.sourceNotes.trainingStarters);
const privateTree={
  ...monthDraft,currentTreeSource:{privateNames:true},
  currentTree:[{id:'lead-uid',name:'Redacted A',role:'TL'},{id:'test-uid',name:'Redacted B',role:'LR',parent:'lead-uid',team:'Hidden data'}],
  sourceNotes:{...monthDraft.sourceNotes,annualPlan:{ownerPath:{current:{nodes:[{name:'Hidden name'}]}}}}
};
const cleaned=omit({snapshot:privateTree}).snapshot;
assert.equal(cleaned.currentTree[1].parent,cleaned.currentTree[0].id);
assert.equal(cleaned.currentTree[1].role,'LR');
assert(!/Hidden|Redacted|lead-uid|test-uid/.test(JSON.stringify(cleaned)));
assert.equal(privateTree.currentTree[1].name,'Redacted B');
const yearEnd={...monthDraft,sourceNotes:{...monthDraft.sourceNotes,annualPlan:{},presentation:{skipMonthlyGoals:true,unitValue:110000}}};
const slides=[{id:'learning',kind:'goals'},{id:'annual',kind:'current'}];
assert.deepEqual(M.yearPresentation(yearEnd,slides).map(v=>v.id),['annual']);
const closing={sales:90,days:120,income:900001,rawReject:26,resub:6,reject:20,rejectSales:80,incomeComplete:true,rejectComplete:true};
assert.deepEqual(M.closingProductivity(yearEnd,closing),{
  unit:110000,grossValue:9900000,performanceNet:60,hourlySales:10,loss:2200000,rate:25,income:900001
});
for(const partial of [{incomeComplete:false},{rejectComplete:false},{days:0},{reject:null},{rejectSales:0},{reject:81}]){
  assert.equal(M.closingProductivity(yearEnd,{...closing,...partial}),null);
}
assert.equal(M.closingProductivity(monthDraft,closing),null);
assert.equal(M.trainingReport(monthDraft).total,3);
console.log('PASS monthly PR training, retention, deduplication, date and leader checks, independent field records and private register');

// Compute ranks from the verified trainer, irrespective of booking volume.
const named={...monthDraft,roster:[
  {id:'admin',name:'Owner',role:'AOP'},
  {id:'tl',name:'Manager',role:'TL',parent:'admin',upline:'Owner'},
  {id:'lr',name:'Lead',role:'LR',parent:'tl',upline:'Manager'}
]};
const linked=M.trainingReport(named);
assert.deepEqual(linked,report);
assert.equal(linked.fields[0].leader,'Manager');
const conflict=structuredClone(named);
conflict.roster[2].upline='Owner';
assert.deepEqual(M.trainingReport(conflict),report);
assert(!('upline' in linked.leaders[0]));
const interviews={rows:[{name:'Manager',showup:22,booking:30,starter:88},{name:'Lead',showup:12,booking:14,starter:0}]};
const board=M.trainingRanking(interviews,linked);
assert.deepEqual(board.rows.map(r=>[r.name,r.rank,r.starter,r.fieldCount]),[['Lead',1,2,0],['Manager',2,1,1]]);
assert.deepEqual(board.awards.map(a=>[a.badge,a.names,a.value]),[['스타터 1위',['Lead'],2],['쇼업 1위',['Manager'],22]]);
assert.equal(interviews.rows[0].starter,88);
const joint=structuredClone(linked);
joint.leaders.push({leader:'Owner',count:2,direct:true});
interviews.rows.push({name:'Owner',showup:22,booking:35});
const shared=M.trainingRanking(interviews,joint);
assert.deepEqual(shared.rows.map(r=>[r.rank,r.tied]),[[1,true],[1,true],[3,false]]);
assert.deepEqual(shared.awards.map(a=>[a.badge,a.names.length]),[['스타터 공동 1위',2],['쇼업 공동 1위',2]]);
assert(shared.rows.every(r=>!('upper' in r)));
assert.equal(shared.rows.reduce((a,v)=>a+v.starter,0),5);
assert.equal(M.trainingRanking({rows:[]},linked).awards.length,1);
assert.equal(M.trainingRanking({rows:[{name:'Lead',showup:42}]},linked).awards.every(a=>a.names[0]==='Lead'),true);
console.log('PASS direct PR leaders, separate starter and show-up awards, ties, and no double counting');

// Unknown status must never be inferred from a missing retention mark.
assert.equal(report.closed,false);
assert.equal(M.trainingMovement(monthDraft).outs.length,1);
const final=structuredClone(named);
final.sourceNotes.trainingStarters.rows=source.rows.slice(0,3).map(r=>({...r,retained:r.retained===true}));
final.events.push({name:'Third',type:'Out',date:month+'-28'}, {name:'Separate',type:'In',date:month+'-14'});
const movement=M.trainingMovement(final);
assert.equal(movement.closed,true);
assert.deepEqual(movement.ins.map(p=>p.name),['First','Second','Third','Separate']);
assert.deepEqual(movement.outs.map(p=>p.name),['First','Third','Other']);
assert(movement.outs.every(p=>!('date' in p)));
assert.equal(movement.end,5);
assert.deepEqual(movement.byLeader.map(p=>[p.leader,p.retained,p.left]),[['Lead',0,2],['Manager',1,0]]);
assert.deepEqual(movement.exits,[{name:'First',leader:'Lead'},{name:'Third',leader:'Lead'}]);
assert.deepEqual(movement.stays,[{name:'Second',leader:'Manager'}]);
const tree=[{name:'Manager',team:'직접 부킹 10건\n쇼업 8건'},{name:'Lead',team:'부킹 기록 없음'},{name:'Member',team:'Team West'}];
assert.deepEqual(M.treeDisplayNodes(tree).map(n=>n.team),['','','Team West']);
assert.match(tree[0].team,/부킹 10건/);
assert.equal(M.closingProductivity(yearEnd,{...closing,sales:162,days:191,rejectSales:153,reject:68}).grossValue,17820000);
assert.equal(M.parseTrainingList(final,'1 First Lead').rows[0].retained,false);
assert.equal(M.parseTrainingList(final,'1 New Lead').rows[0].retained,undefined);

const fieldPeople=[{id:'A',name:'First',join:month+'-07'},{id:'B',name:'Second'}];
const state={users:{A:{surveys:[{answers:{firstField:month+'-02'}}]}},sales:{}};
for(const [n,props] of [[1,{}],[2,{}],[3,{count:0,checked:true}],[4,{count:0}],[5,{rally:true}],[6,{cleared:true}],[7,{uid:'B'}],[8,{na:true}],[9,{excluded:true}],[29,{}]]){
  state.sales[month+'-'+String(n).padStart(2,'0')]={First:{count:1,uid:'A',...props}};
}
state.sales['2032-03-01']={First:{uid:'A',count:4}};
assert.deepEqual(M.callbackFieldDates(state,month,fieldPeople),{A:[2,3,29],B:[7]});
const calendar=M.callbackCalendarFor(state,month,fieldPeople);
assert.equal(calendar.end,month+'-29');
assert.deepEqual(calendar.days,{A:3,B:1});
const checked={month,members:fieldPeople,callbackCalendar:calendar};
const blank=M.callbackChecklist(checked,state);
assert.equal(blank.people,2);
assert(blank.rows.every(p=>p.submitted==null&&p.rate==null));
checked.callbacks={A:0,B:1};
assert.deepEqual(M.callbackChecklist(checked,state).rows.map(p=>p.rate),[0,100]);
const mock={...checked,members:fieldPeople.map(p=>({...p,team:'North'})),callbacks:{}};
const teamFigures=()=>M.callbackFigures(M.callbackTeamView(mock).columns[0][0]);
assert.deepEqual(teamFigures(),{count:null,rate:null,days:4,label:'팀 합계',rateLabel:'전체 제출률'});
mock.callbacks.A=0;
assert.deepEqual(teamFigures(),{count:0,rate:0,days:3,label:'입력 1/2명',rateLabel:'입력분 제출률'});
mock.callbacks.A=2;
assert.equal(teamFigures().rate,2/3*100);
mock.callbacks.B=1;
assert.deepEqual(teamFigures(),{count:3,rate:75,days:4,label:'팀 합계',rateLabel:'전체 제출률'});
delete mock.callbacks.A;
assert.equal(teamFigures().rate,100);
mock.members[0].team='South';
assert.deepEqual(M.callbackTeamView(mock).columns.flat().map(t=>[t.name,t.rate]),[['South',null],['North',100]]);
const sample=sizes=>({teams:sizes.map((n,i)=>({name:'team'+i,rows:Array.from({length:n},(_,k)=>({id:i+'-'+k}))}))});
const one=M.callbackTeamPages(sample([2,3,7]));
assert.equal(one.length,1);
assert.deepEqual(one[0].map(col=>col.map(g=>g.ids.length)),[[2],[3],[7]]);
const lots=sample([1,18,2,9,15,2,2,1]);
const pages=M.callbackTeamPages(lots);
assert.deepEqual(pages.flat(2).flatMap(g=>g.ids),lots.teams.flatMap(team=>team.rows.map(r=>r.id)));
assert(pages.every(page=>page.length<=3&&page.every(col=>col.length===1&&col[0].ids.length<=7)));
const org={
  month,members:[['owner','AOP','Centre'],['tl','TL','West'],['sub','LR','East'],['ic','IC','East'],['lr','LR','Side'],['tl2','TL','West']]
   .map(([id,role,team])=>({id,name:id,role,team})),
  currentTree:[
    {id:'owner',role:'AOP'},{id:'tl',role:'TL',parent:'owner'},
    {id:'lr',role:'LR',parent:'owner'},{id:'sub',role:'LR',parent:'tl'},
    {id:'ic-node',sourceId:'ic',role:'IC',parent:'sub'},{id:'tl2',role:'TL',parent:'owner'}],
  tree:[{id:'ic',role:'TL',planned:true}],
  callbackDays:{owner:10,tl:2,lr:4,sub:3,ic:5,tl2:1},
  callbacks:{owner:9,tl:2,lr:1,sub:0,ic:2,tl2:1}
};
const rawOrg=JSON.stringify(org),grouped=M.callbackTeamView(org);
assert.deepEqual(grouped.teams.map(t=>t.rows.map(r=>r.id)),[['owner','lr'],['tl','sub','ic'],['tl2']]);
assert.deepEqual(grouped.teams.map(t=>[t.submitted,t.days]),[[10,14],[4,10],[1,1]]);
assert.equal(grouped.rate,60);
assert.equal(grouped.teams[1].rate,40);
assert.equal(grouped.missing,0);
assert.equal(JSON.stringify(org),rawOrg);
delete org.callbacks.sub;
assert.equal(M.callbackChecklist(org).missing,1);
assert.equal(M.callbackChecklist(org).teams[1].rate,null);
org.currentTree.find(n=>n.id==='sub').parent='ic-node';
assert.equal(M.callbackChecklist(org).rows.length,6);
console.log('PASS resolved vs unknown starters, deduplicated movement and independent calendar-month callback attendance');

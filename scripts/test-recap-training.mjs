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
assert.deepEqual(M.reportRecruiting(d),M.reportRecruiting(monthDraft));
assert.equal(JSON.stringify(d),before);
const cloud=read('cloud.js');
const omit=Function(cloud.slice(cloud.indexOf('function withoutTraining'),cloud.indexOf('export function gateway'))+'\nreturn withoutTraining;')();
assert(!omit(monthDraft).sourceNotes.trainingStarters);
assert(!omit({draft:monthDraft}).draft.sourceNotes.trainingStarters);
assert.equal(M.trainingReport(monthDraft).total,3);
console.log('PASS monthly PR training, retention, deduplication, date and leader checks, independent field records and private register');

// Compute ranks from the verified trainer, irrespective of booking volume.
const named={...monthDraft,roster:[
  {id:'admin',name:'Owner',role:'AOP'},
  {id:'tl',name:'Manager',role:'TL',parent:'admin',upline:'Owner'},
  {id:'lr',name:'Lead',role:'LR',parent:'tl',upline:'Manager'}
]};
const linked=M.trainingReport(named);
assert.equal(linked.hasUplines,true);
assert.deepEqual(linked.leaders.map(g=>g.upline),['Manager','Owner']);
assert.equal(linked.fields[0].upline,'Owner');
const conflict=structuredClone(named);
conflict.roster[2].upline='Owner';
assert.equal(M.trainingReport(conflict).leaders[0].upline,undefined);
assert.equal(report.hasUplines,false);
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
assert.equal(shared.rows[0].upper,'팀 최상위');
assert.equal(shared.rows.reduce((a,v)=>a+v.starter,0),5);
assert.equal(M.trainingRanking({rows:[]},linked).awards.length,1);
assert.equal(M.trainingRanking({rows:[{name:'Lead',showup:42}]},linked).awards.every(a=>a.names[0]==='Lead'),true);
console.log('PASS monthly upline cross-check, direct PR ranking, separate starter and show-up awards, ties, and no double counting');

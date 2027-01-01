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

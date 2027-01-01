import assert from 'node:assert/strict';
import fs from 'node:fs';
const load=file=>import('data:text/javascript;base64,'+Buffer.from(fs.readFileSync(new URL('../assets/recap-keynote/'+file,import.meta.url))).toString('base64'));
const M=await load('model.js');
const {firstFieldOptions,planNumbers,branchOptions}=await load('annual-plan.js');
const moves=new Set([2,7,10]);
const months=Array.from({length:12},(_,i)=>({m:i+1,r:2,move:Number(moves.has(i+1)),count:[6,7,9,11,13,15,16,18,20,21,23,25][i],b:130+Math.floor(i/3)*10,s:65+Math.floor(i/3)*5,t:10+Math.floor(i/3)}));
const plan='1 11 111 1111 1112 112 113 12 121 13 14 2 21 211 212 22 23 3 31 32 4 41 42 5 51'.split(' ').map(id=>({id,parent:id.slice(0,-1)}));
const d={months,plan,actual:{count:10},labels:Array(5)};
d.labels.fill('목표');
const prior=JSON.stringify(d);
const n=planNumbers(d);
assert.deepEqual(n.year,{b:1740,s:870,t:138,r:24});
assert.deepEqual(n.halves,[{b:810,s:405,t:63,r:12},{b:930,s:465,t:75,r:12}]);
assert.deepEqual(n.teams,[11,6,3,3,2]);
assert.equal(n.topShare,68);
assert.equal(n.pre-n.leave,n.carry);
assert.equal(n.carry+n.promoted-n.reserve,months[11].count);
assert.equal(n.otherTeams+n.successors,n.after);
assert.deepEqual(branchOptions(d),{sizes:[6,2,1,1],side:6,other:4,cases:[
  {added:0,before:25,half:5,depart:6,after:19,under:4},
  {added:2,before:27,half:6,depart:7,after:20,under:5}
]});
assert.equal(JSON.stringify(d),prior);
for(const q of [1,2,3,4]){
  const t=months[(q-1)*3].t;
  const o=firstFieldOptions(t,{total:15,fields:6});
  assert.deepEqual(o.map(x=>x.starters),[Math.ceil(t*15/6),2*t]);
}
for(const sample of [null,{total:0,fields:0},{total:15,fields:0},{total:1,fields:2}])
  assert.deepEqual(firstFieldOptions(10,sample),[]);
assert.deepEqual(firstFieldOptions(10,{total:4,fields:4}),[{rate:1,starters:10}]);

const views=[{id:'callback'},{id:'learning',key:'learning-goals',kind:'goals'},{id:'ic',items:[]},{id:'overview'},{id:'annual',kind:'cover'}];
const draft={month:'2030-12',callbacks:{},icPlans:{},goals:{focus:'교육\n현장',actions:'연습\n동행'},sourceNotes:{annualPlan:d,
  trainingStarters:{month:'2030-12',rows:[{kind:'PR',name:'예시',date:'2030-12-01',leader:'담당'}]}
}};
const original=JSON.stringify(draft);
const condensed=M.yearPresentation(draft,views);
assert.deepEqual(condensed.map(v=>v.id),['learning','overview','annual']);
assert(condensed[0].january&&condensed[1].yearClose);
assert.equal(JSON.stringify(draft),original);
assert.deepEqual(M.yearPresentation(draft,views.slice(0,-1)),views.slice(0,-1));
assert.equal(M.yearPresentation({...draft,callbacks:{p:0}},views).some(v=>v.id==='callback'),true);
assert.equal(M.yearPresentation({...draft,icPlans:{p:{focus:'피치'}}},views).some(v=>v.id==='ic'),true);
assert.equal(M.yearPresentation({...draft,layout:{'learning-goals':{a:{t:'기존 메모'}}}},views).some(v=>v.january),false);
assert.equal(M.salesComparison({...draft,notes:{sales:'기존 회고'}}),null);
console.log('PASS December private presentation, editor fallback, quarter totals, PR sensitivity and successor headcounts');

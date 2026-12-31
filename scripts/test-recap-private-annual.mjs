import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read=name=>fs.readFileSync(new URL('../assets/recap-keynote/'+name,import.meta.url),'utf8');
const load=name=>import('data:text/javascript;base64,'+Buffer.from(read(name)).toString('base64'));
const M=await load('model.js'), {annualSections,readAnnualPlan}=await load('annual-plan.js');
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

const run=vm.createContext({M,baseViews:[{id:'promotion',c:7},{id:'overview',c:8}],INTRO:[],draft:{month:'2030-12',sourceNotes:{annualPlan:{}}},views:[],page:0,annualModel:()=>({}),annualSections});
vm.runInContext(block('function rebuildViews(){','function renderCover(){'),run);
run.rebuildViews();
const sequence=Array.from(run.views,v=>v.key);
assert.deepEqual(sequence,['overview:main:0',...annualSections.map(([kind])=>'annual:'+kind)]);
assert.equal(sequence[1],'annual:cover');
assert.equal(sequence.at(-1),'annual:finish');
console.log('PASS private comparison, actual-field eligibility, year boundary and summary → annual cover → closing order');

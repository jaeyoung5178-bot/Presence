import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=file=>fs.readFileSync(new URL('../assets/recap-keynote/'+file,import.meta.url),'utf8');
const M=await import('data:text/javascript;base64,'+Buffer.from(read('model.js')).toString('base64'));
const month='2031-12',weeks=M.schedule(month);
const hourly={id:'id-h',uid:'h',name:'Same',days:3,join:weeks[1].start,scores:[0,1,2,3],incomeWeeks:[null,10,20,30]};
const zero={cl:0,sw:0,clResub:0,swResub:0};
const performance={id:'p',name:'Same',days:8,scores:[2,4,2,2],incomeWeeks:[10,20,40,30],rejectWeeks:[{...zero,cl:3,swResub:1},zero,zero,zero]};
const base={...M.makeDraft({},month),members:[hourly,performance],payBasisById:{h:'hourly'}};
assert.deepEqual(M.validate(base),[]);
assert(M.validate({...base,payBasisById:{h:'unknown'}}).length);
for(const showKnown of [false,true]){
  for(const rejectWeeks of [undefined,[null,null,null,null],[null,zero,zero,zero],[zero,zero,{...zero,cl:9},zero]]){
    const h={...hourly,rejectWeeks};
    const draft={...base,members:[h,performance],sourceNotes:{financialScope:{showKnown}}};
    const before=JSON.stringify(draft),a=M.financialMemberMetric(draft,h),t=M.financialTotals(draft);
    assert.equal(a.income,60);assert.equal(a.incomeComplete,true);assert.equal(a.hourly,true);
    assert.equal(a.reject,null);assert.equal(a.rate,null);assert.equal(a.partialReject,false);
    assert.equal(a.alert,false);assert.equal(a.knownIncomeWeeks,3);
    assert.equal(M.isHourly(draft,performance),false);
    assert.deepEqual([t.count,t.sales,t.days,t.income,t.incomeComplete,t.hourlyCount],[2,16,11,160,true,1]);
    assert.deepEqual([t.rawReject,t.resub,t.reject,t.rejectSales,t.rate,t.rejectComplete],[3,1,2,10,20,true]);
    if(showKnown)assert.deepEqual(t.rejectCoverage,{entered:4,expected:4});
    const single=M.financialTotals({...draft,members:[h]});
    assert.deepEqual([single.sales,single.income,single.rejectSales,single.reject,single.rate],[6,60,null,null,null]);
    assert(!single.partialReject);
    const missing={...h,incomeWeeks:[null,10,null,30]};
    assert.equal(M.financialMemberMetric(draft,missing).incomeComplete,false);
    assert.equal(M.financialMemberMetric(draft,{...h,join:weeks[0].end}).incomeComplete,false);
    assert.equal(M.financialMemberMetric(draft,{...h,scores:[1,1,2,3]}).incomeComplete,false);
    assert.equal(M.financialMemberMetric(draft,{...performance,rejectWeeks:weeks.map(()=>zero)}).rate,0);
    assert.equal(JSON.stringify(draft),before);
  }
}
const fresh=M.hydrateLiveDraft({},month,base);
assert.deepEqual(fresh.payBasisById,base.payBasisById);
assert(!M.isHourly(M.hydrateLiveDraft({},M.monthShift(month,1),base),hourly));
const mixed={...base,members:[hourly,{...performance,rejectWeeks:[null,zero,zero,zero]}],sourceNotes:{financialScope:{showKnown:true}}};
assert.equal(M.financialTotals(mixed).partialReject,true);
assert.equal(M.financialTotals(mixed).rejectSales,8);
assert.equal(M.financialTotals(mixed).sales,16);
for(const file of ['model.js','app.js','pptx-export.js'])assert.doesNotMatch(read(file),/정산 확인 금액만 합산|일부 정산 확인 중|정산 확인 세일즈/);
console.log('PASS monthly pay basis, actual income, eligible sales, no forced reject or missing flag');

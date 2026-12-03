import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {execFileSync} from 'node:child_process';

const root=new URL('../',import.meta.url),read=path=>fs.readFileSync(new URL(path,root),'utf8');
const source=read('assets/recap-keynote/model.js');
const modelURL='data:text/javascript;base64,'+Buffer.from(source).toString('base64'),M=await import(modelURL);
const rowVM={num:M.num};vm.createContext(rowVM);
vm.runInContext(source.slice(source.indexOf('const rejectRow ='),source.indexOf('const rejectTotals =')).replace('const rejectRow =','globalThis.rejectRow ='),rowVM);
for(const canonical of [0,3]){
  const row=rowVM.rejectRow({rejectCLCount:7,rejectSWCount:2,resubmitCount:canonical,resubmitCLCount:2,resubmitSWCount:4});
  assert.equal(row.resubTotal,canonical);assert.equal(row.clResub,null);assert.equal(row.swResub,null);
}
for(const missing of [undefined,null,'',-1,'invalid']){
  const row=rowVM.rejectRow({rejectCLCount:7,rejectSWCount:2,resubmitCount:missing,resubmitCLCount:2,resubmitSWCount:4});
  assert.equal(row.clResub+row.swResub,6);
}
const blank=rowVM.rejectRow({rejectCLCount:1,rejectSWCount:0});
assert.equal(blank.clResub,0);assert.equal(blank.swResub,0);
assert.equal(M.memberMetric({scores:[2],incomeWeeks:[0],rejectWeeks:[blank]}).rejectRate,50);
const absent=rowVM.rejectRow(null);assert.equal(absent,null);
assert.equal(M.memberMetric({scores:[1],incomeWeeks:[null],rejectWeeks:[absent]}).rejectRate,null);
for(const value of ['bad',-1,false]){const invalid=rowVM.rejectRow({rejectCLCount:1,rejectSWCount:0,resubmitCount:value});assert.equal(invalid.clResub,null);assert.equal(invalid.swResub,null);}
assert.equal(M.memberMetric({scores:[10],rejectWeeks:[{cl:4,sw:0,clResub:2,swResub:''}]}).resub,2);
assert.equal(M.memberMetric({scores:[10],rejectWeeks:[{cl:4,sw:0,clResub:'bad',swResub:''}]}).resub,null);
assert.equal(M.memberMetric({scores:[10],rejectWeeks:[{cl:4,sw:0,resubTotal:3,clResub:null,swResub:null}]}).resub,3);
assert.equal(M.memberMetric({scores:[10],rejectWeeks:[{cl:4,sw:0,resubTotal:-1}]}).resub,null);

const make=month=>({version:1,month,weeks:M.schedule(month),members:[{id:'example',name:'예시',join:'2030-01-01',role:'LR',days:4,
  scores:M.schedule(month).map((_,i)=>i?0:80),incomeWeeks:M.schedule(month).map(()=>0),
  rejectWeeks:M.schedule(month).map((_,i)=>({cl:i?0:40,sw:0,clResub:i?0:8,swResub:0})),bond:-12500,bep:0}],
  roster:[],tree:[],events:[],wins:[],challenges:[],learning:[],promotions:[],callbacks:{},callbackDays:{},qc:{},icPlans:{},goals:{},notes:{sales:'성과 회고'},recruiting:{rows:[]}});
const draft=make('2031-03');
draft.rejectionTrend={history:[{month:'2031-01',sales:20,rawReject:4,resub:2},{month:'2031-02',sales:100,rawReject:20,resub:0}]};
assert.deepEqual(M.validate(draft),[]);assert.equal(M.memberMetric(draft.members[0]).bond,-12500);
assert.equal(M.financialScopeNote({}), '');assert.equal(M.financialScopeNote({sourceNotes:{financialScope:{sourceAllSales:310,sourceAllDays:130,excludedFieldRecords:[{name:'미정산 예시',sales:10,days:10}]}}}),'전체 필드 310건 / 130일 · 정산 미확인 필드: 미정산 예시 10건/10일');
const before=JSON.stringify(draft),trend=M.rejectionTrend(draft);
assert.equal(trend.rows[2].netReject,32);assert.equal(trend.rows[2].rate,40);
assert.equal(trend.combined.sales,200);assert.equal(trend.combined.netReject,54);assert.equal(trend.combined.rate,27);
assert.notEqual(trend.combined.rate,trend.rows.reduce((sum,row)=>sum+row.rate,0)/3);
assert.equal(JSON.stringify(draft),before);
const incomplete=structuredClone(draft);incomplete.members[0].rejectWeeks[0]=null;
assert.equal(M.rejectionTrend(incomplete).combined.rate,null);
const entered=structuredClone(draft);entered.members[0].rejectWeeks[1]=null;entered.members[0].incomeWeeks[1]=null;
const enteredBefore=JSON.stringify(entered);
assert.equal(M.totals(entered).rejectRate,null);assert.equal(M.financialTotals(entered).rejectRate,null);
entered.sourceNotes={financialScope:{showKnown:true,note:'입력 확인분 기준'}};
const observed=M.financialMemberMetric(entered,entered.members[0]);
assert.equal(observed.rejectRate,40);assert.equal(observed.partialReject,true);assert.deepEqual(observed.rejectCoverage,{entered:3,expected:4});
assert(!M.rejectionCoverageNote(entered).includes('입력 확인분 기준'));
assert.equal(M.financialTotals(entered).rejectRate,40);assert.equal(M.financialTotals(entered).partialReject,true);
assert.equal(M.totals(entered).rejectRate,null);assert.equal(entered.members[0].rejectWeeks[1],null);assert.equal(entered.members[0].incomeWeeks[1],null);
assert.equal(M.rejectionTrend(entered).rows[2].partial,true);assert.equal(M.rejectionTrend(entered).combined.partial,true);
const withoutFlag=structuredClone(entered);delete withoutFlag.sourceNotes;assert.equal(JSON.stringify(withoutFlag),enteredBefore);
const zero=structuredClone(draft);zero.rejectionTrend.history[0]={month:'2031-01',sales:0,rawReject:0,resub:0};
assert.equal(M.rejectionTrend(zero).rows[0].rate,null);
for(const history of [[draft.rejectionTrend.history[1],draft.rejectionTrend.history[0]],[{month:'2031-01',sales:20,rawReject:-1,resub:0},draft.rejectionTrend.history[1]]]){
  const invalid={...draft,rejectionTrend:{history}};assert.equal(M.rejectionTrend(invalid),null);assert(M.validate(invalid).some(error=>error.includes('리젝 추이')));
}

const app=read('assets/recap-keynote/app.js');
const original=app;
function viewList(source,d){
  const context={draft:d,views:[],page:0,M,INTRO:[{id:'cover',key:'cover'},{id:'contents',key:'contents'}],
    baseViews:[{id:'sales',c:0},{id:'weekly',c:0},{id:'income',c:0},{id:'rank',c:1},{id:'qc',c:2}],
    batches:(items,size)=>items.length?Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size)):[[]],
    sortedMembers:()=>d.members,incomeMembers:()=>d.members,textParts:value=>[value],narrativeParts:rows=>rows,recruiting:()=>M.recruitingSummary(d.recruiting)};
  vm.createContext(context);vm.runInContext(source.slice(source.indexOf('function rebuildViews(){'),source.indexOf('function renderCover(){')),context);
  context.rebuildViews();return JSON.parse(JSON.stringify(context.views));
}
for(const month of ['2031-01','2031-02']){
  const snapshot=make(month);assert.equal(M.rejectionTrend(snapshot),null);
  assert.deepEqual(viewList(app,snapshot),viewList(original,snapshot));
}
const views=viewList(app,draft),index=views.findIndex(view=>view.id==='rejectionTrend');
assert.equal(views.filter(view=>view.id==='rejectionTrend').length,1);
assert.equal(views[index-1].id,'sales');assert.equal(views[index+1].kind,'note');
assert.equal(views[index+1].noteTitle,'세일즈 회고');
const compact=structuredClone(draft);compact.sourceNotes={financialScope:{compactTables:true}};compact.members=Array.from({length:10},(_,i)=>({...structuredClone(draft.members[0]),id:'example'+i}));compact.events=Array.from({length:13},(_,i)=>({type:i<6?'In':'OUT'}));compact.recruiting={rows:[],firstFieldCohort:{month:compact.month,count:6,conversion:null}};const compactViews=viewList(app,compact);assert.equal(compactViews.filter(v=>v.id==='sales'&&v.kind!=='note').length,1);assert.equal(compactViews.filter(v=>v.id==='weekly').length,1);assert.equal(compactViews.filter(v=>v.id==='qc').length,1);assert.equal(compactViews.filter(v=>v.id==='rank').length,0);

// Exercise the actual exporter against an in-memory native-object recorder.
class Slide {constructor(){this.calls=[];}addText(...args){this.calls.push(['text',...args]);}addShape(...args){this.calls.push(['shape',...args]);}addTable(...args){this.calls.push(['table',...args]);}addChart(...args){this.calls.push(['chart',...args]);}addNotes(){} }
class Pptx {constructor(){this._slides=[];this.ChartType={line:'line'};}addSlide(){const slide=new Slide();this._slides.push(slide);return slide;}}
const pptxSource=read('assets/recap-keynote/pptx-export.js').replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`);
const P=await import('data:text/javascript;base64,'+Buffer.from(pptxSource).toString('base64'));
const oldViews=[{id:'sales',c:0,title:'팀원별 성과',key:'sales:0',items:draft.members},{id:'sales',c:0,kind:'note',noteTitle:'세일즈 회고',items:'성과 회고'}];
const pptx=P.buildPptx({draft,views:oldViews},Pptx);
assert.equal(pptx._slides.length,3);assert.equal(pptx._slides[1].calls.filter(call=>call[0]==='chart').length,1);
const chart=pptx._slides[1].calls.find(call=>call[0]==='chart');assert.equal(chart[1],'line');assert.deepEqual(chart[2][0].values,[10,20,40]);
assert.equal(pptx._slides[1].calls.filter(call=>call[0]==='table').length,1);
assert(pptx._slides[1].calls.some(call=>call[0]==='text'&&call[1]==='27.0%'));
assert.equal(P.buildPptx({draft,views:[oldViews[0],{id:'rejectionTrend',c:0},oldViews[1]]},Pptx)._slides.length,3);
const partialPptx=P.buildPptx({draft:entered,views:oldViews},Pptx);
assert(partialPptx._slides[1].calls.some(call=>call[0]==='text'&&call[1]==='27.0% *'));
const personal=structuredClone(draft);personal.members=Array.from({length:10},(_,i)=>({...structuredClone(draft.members[0]),id:'example'+i,name:'예시'+i,join:i<7?'2030-01-01':'2031-02-01'}));
personal.rejectionTrend.history.forEach((entry,monthIndex)=>{entry.members=personal.members.slice(0,8+monthIndex).map((member,i)=>({id:member.id,name:member.name,sales:100,rawReject:10+i*3+monthIndex,resub:1}));});
const personalTrend=M.rejectionTrend(personal);assert.equal(personalTrend.people.length,10);assert.equal(new Set(personalTrend.people.map(row=>row.color)).size,10);
const newest=personalTrend.people.find(row=>row.id==='example9');assert.deepEqual(newest.months.map(row=>row.rate),[null,null,40]);assert.equal(newest.combined.rate,40);
const personalPptx=P.buildPptx({draft:personal,views:oldViews},Pptx),personalCharts=personalPptx._slides[1].calls.filter(call=>call[0]==='chart'),personalChart=personalCharts[0];
assert.equal(personalPptx._slides.length,3);assert.deepEqual(personalCharts.map(call=>call[2].length),[7,3]);assert.equal(new Set(personalCharts.flatMap(call=>call[3].chartColors)).size,10);assert.equal(personalChart[3].showValue,false);assert.equal(personalChart[3].displayBlanksAs,'gap');
assert.deepEqual(personalCharts[1][2].find(row=>row.name==='예시9').values,[null,null,40]);
personal.rejectionTrend.history[0].members.push({id:'former',name:'이전 예시',sales:50,rawReject:5,resub:0});
const unionTrend=M.rejectionTrend(personal);assert.equal(unionTrend.people.length,11);assert.equal(new Set(unionTrend.people.map(row=>row.color)).size,11);
const former=unionTrend.people.find(row=>row.id==='former');assert.deepEqual(former.months.map(row=>row.rate),[10,null,null]);assert.equal(former.combined.knownMonths,1);assert.equal(former.combined.rate,10);
personal.rejectionTrend.history[0].members.push({id:'unknown',name:'빈 기록 예시',sales:null,rawReject:null,resub:null});
assert.equal(M.rejectionTrend(personal).people.some(row=>row.id==='unknown'),false);assert.deepEqual(M.validate(personal),[]);
const callbackContext={draft:{month:'2031-03'},callbackRows:()=>[{days:10,submitted:null}],total:values=>values.reduce((sum,value)=>sum+(value??0),0),ratio:M.ratio};vm.createContext(callbackContext);
vm.runInContext(app.split('\n').find(line=>line.startsWith('const callbackSummary =')).replace('const callbackSummary =','globalThis.callbackSummary ='),callbackContext);
assert.equal(callbackContext.callbackSummary().submitted,null);assert.equal(callbackContext.callbackSummary().days,10);
const schedule=make('2031-03');schedule.notes.upcomingSchedule=Array.from({length:6},(_,i)=>({date:'2031-03-'+String(i+1).padStart(2,'0'),title:'예시 일정'}));
const schedulePptx=P.buildPptx({draft:schedule,views:[{id:'upcomingSchedule',c:8}]},Pptx);
for(const call of schedulePptx._slides[0].calls.filter(call=>call[0]==='shape'&&call[1]==='rect'))assert(call[2].y+call[2].h<6.7);
for(const month of ['2031-01','2031-02'])assert.equal(P.buildPptx({draft:make(month),views:[oldViews[0]]},Pptx)._slides.length,1);
console.log('PASS authoritative resubmit zero/fallback/missing, signed bond, weighted history/current derivation, immutable snapshots, unchanged prior-month views, exactly one editable trend chart/table');

const boundaryPeople=[
{id:'old',name:'경력',join:'2030-11-23',months:[{rate:null},{rate:0},{rate:40}],combined:{rate:10}},
{id:'edge',name:'경계',join:'2030-11-24',months:[{rate:0},{rate:0},{rate:0}],combined:{rate:20}},
{id:'new',name:'신입',join:'2030-11-25',months:[{rate:null},{rate:0},{rate:40}],combined:{rate:0}},
{id:'unknown',name:'확인중',join:null,months:[{rate:null},{rate:null},{rate:null}],combined:{rate:null}}
];
const end='2031-03-24',cohorts=M.rejectionTrendGroups({month:'2031-03',weeks:[{end}]},boundaryPeople);
assert.equal(cohorts.asOf,end);assert.deepEqual(cohorts.groups.map(g=>g.people.map(p=>p.id)),[['old','edge'],['new'],['unknown']]);
assert.deepEqual(cohorts.groups[0].lowest.map(p=>p.id),['old']);assert.deepEqual(cohorts.groups[0].highest.map(p=>p.id),['edge']);assert.deepEqual(cohorts.groups[2].lowest,[]);
assert.equal(cohorts.maximum,120);
const monthEnd=M.rejectionTrendGroups({month:'2031-02'},[{...boundaryPeople[0],join:'2030-10-31'}]);
assert.equal(monthEnd.groups[0].people.length,1);
const historical=structuredClone(personal);historical.recruiting={rows:[],firstFieldCohort:{month:historical.month,count:1,conversion:null,firstFieldVerifiedMembers:[{name:'퇴사 예시'}]}};
historical.lifecycle={excludedNames:['퇴사 예시']};
assert.equal(M.reportRecruiting(historical).firstFieldCohort.count,1);assert.equal(M.reportRecruiting(historical).firstFieldCohort.firstFieldVerifiedMembers.length,1);
console.log('PASS calendar-month tenure boundary, missing join separate, zero/null extrema, common axis and historical first-field retention');
const missingJoin=structuredClone(personal);delete missingJoin.members[0].join;
const missingJoinPptx=P.buildPptx({draft:missingJoin,views:oldViews},Pptx);
assert.equal(missingJoinPptx._slides.length,4);
const unknownSlide=missingJoinPptx._slides[2],unknownChart=unknownSlide.calls.find(call=>call[0]==='chart');
assert(unknownChart);assert(unknownChart[2].some(row=>row.name==='예시0'));
const originalColors=new Map(M.rejectionTrend(missingJoin).people.map(person=>[person.id,person.color]));
const lifecycle=structuredClone(missingJoin);lifecycle.members[0].status='retired';
for(const person of M.rejectionTrend(lifecycle).people)assert.equal(person.color,originalColors.get(person.id));
console.log('PASS unknown-tenure native chart/table fallback and cohort-independent stable identity colors');
const calendarSource={users:{example:{uid:'example',name:'예시',role:'LR',status:'active'}},memberInfo:{예시:{join:'2031-03-05'}},sales:{
 '2031-02-28|예시':{uid:'example',count:2,checked:true},
 '2031-03-01|예시':{uid:'example',count:3,checked:true},
 '2031-03-05|예시':{uid:'example',count:0,checked:true},
 '2031-03-06|예시':{uid:'example',count:2,checked:true},
 '2031-03-07|예시':{uid:'example',count:2,na:true},
 '2031-03-08|예시':{uid:'example',count:2,rally:true},
 '2031-03-09|예시':{uid:'example',count:2,cleared:true},
 '2031-03-10|예시':{uid:'example',count:2,excluded:true},
 '2031-03-11|예시':{uid:'example',count:2,beforeFirstField:true},
 '2031-03-12|예시':{uid:'example',count:0,checked:false},
 '2031-03-31|예시':{uid:'example',count:1,checked:true}
}};
const cal=M.hydrateLiveDraft(calendarSource,'2031-03'),cm=cal.members.find(m=>m.id==='example');
assert.equal(cal.callbackCalendar.start,'2031-03-01');assert.equal(cal.callbackCalendar.end,'2031-03-31');assert.equal(M.callbackDays(cal,cm),3);assert.notEqual(cm.days,3);
cal.callbackDays.example=0;cal.callbacks.example=0;
const synced=M.hydrateLiveDraft(calendarSource,'2031-03',cal);assert.equal(M.callbackDays(synced,synced.members[0]),0);assert.equal(synced.callbacks.example,0);
delete synced.callbackDays.example;assert.equal(M.callbackDays(synced,synced.members[0]),3);
assert.equal(M.callbackDays({month:'2031-03'},cm),null);
const beforeSign=cal.liveSource.signature;calendarSource.sales['2031-03-30|예시']={uid:'example',count:0,checked:true};
assert.notEqual(M.hydrateLiveDraft(calendarSource,'2031-03',cal).liveSource.signature,beforeSign);
for(const id of ['a','b','c'])assert.equal(M.rejectionPersonColor(id),M.rejectionPersonColor(id));
const added=structuredClone(personal);added.members.push({...structuredClone(added.members[0]),id:'0',name:'새 인원'});
const beforeAdded=new Map(M.rejectionTrend(personal).people.map(p=>[p.id,p.color]));for(const p of M.rejectionTrend(added).people)if(beforeAdded.has(p.id))assert.equal(p.color,beforeAdded.get(p.id));
console.log('PASS full calendar month callback field days, checked-zero/ineligible dates, explicit zero override persistence, late full-month sync and UID-derived stable colors');
const lateState={users:{late:{uid:'late',name:'달력 신입',role:'IC',status:'active'},future:{uid:'future',name:'다음달 인원',role:'IC',status:'active'}},memberInfo:{'달력 신입':{join:'2031-03-24'},'다음달 인원':{join:'2031-04-02'}},sales:{
 '2031-03-24|달력 신입':{uid:'late',count:1,checked:true},'2031-03-30|달력 신입':{uid:'late',count:0,checked:true},'2031-03-31|달력 신입':{uid:'late',count:1,checked:true}
}};
const lateDraft=M.hydrateLiveDraft(lateState,'2031-03'),lateMember=lateDraft.members.find(member=>member.id==='late');
assert.equal(lateMember.days,0);assert.equal(M.callbackDays(lateDraft,lateMember),3);
assert.equal(M.performanceMembers(lateDraft).some(member=>member.id==='late'),false);
assert.deepEqual(M.callbackMembers(lateDraft).map(member=>member.id),['late']);
assert.equal(M.callbackGroups(lateDraft).rows[0].days,3);
const beforeCallbackOverride=M.performanceMembers(lateDraft).length;lateDraft.callbackDays.late=0;lateDraft.callbacks.late=2;
assert.equal(M.callbackMembers(lateDraft).length,1);assert.equal(M.performanceMembers(lateDraft).length,beforeCallbackOverride);
lateDraft.callbacks.late=0;assert.equal(M.callbackGroups(lateDraft).rows[0].rate,null);
lateDraft.members[0].status='retired';assert.equal(M.callbackMembers(lateDraft).length,0);
assert(app.includes("readOnly||presenting||r.days==null?'disabled':''"));
console.log('PASS calendar-month late joiners without changing performance cohort, future/retired exclusions and zero-target correction row retention');
const personalTrendNote=personalPptx._slides[1].calls.find(call=>call[0]==='text'&&String(call[1]).startsWith('리젝률은 낮을수록'));
assert(personalTrendNote);assert(personalTrendNote[2].y+personalTrendNote[2].h<=6.96,'Trend note must remain above the native footer divider');
console.log('PASS native personal trend note clears footer divider');


const tied=M.rejectionTrendGroups({month:'2031-03',weeks:[{end}]},[...boundaryPeople,{...boundaryPeople[0],id:'tie',combined:{rate:10}},{...boundaryPeople[0],id:'missing-total',combined:{rate:null}}]);
assert.deepEqual(tied.groups[0].lowest.map(p=>p.id).sort(),['old','tie']);assert.deepEqual(tied.groups[1].lowest.map(p=>p.id),['new']);
const endLabels=M.rejectionTrendEndLabels([{id:'last',months:[{rate:20},{rate:null},{rate:null}]},{id:'zero-a',months:[{rate:null},{rate:null},{rate:0}]},{id:'zero-b',months:[{rate:null},{rate:null},{rate:0}]},{id:'absent',months:[{rate:null},{rate:null},{rate:null}]}],120);
assert.equal(endLabels.length,3);assert.equal(endLabels.find(e=>e.person.id==='last').index,0);assert.equal(endLabels.find(e=>e.person.id==='zero-a').row.rate,0);for(let i=0;i<endLabels.length;i++){assert(endLabels[i].label>=0&&endLabels[i].label<=1);if(i)assert(endLabels[i].label-endLabels[i-1].label>=.1399);}
const personalTexts=personalPptx._slides[1].calls.filter(call=>call[0]==='text').map(call=>call[1]);assert(personalTexts.some(text=>text.startsWith('기간 합산 최고')));for(const person of personalTrend.people)assert(personalTexts.some(text=>text.startsWith(person.name+' ')));
assert(app.includes('기간 합산 최고 및 최저 리젝률'));assert(app.includes('trend-end-label'));
console.log('PASS period-weighted extrema instead of last month, tied extrema, valid zero/null distinction, last-observed endpoint labels and separated coincident labels');

assert(pptxSource.includes("end.index<rows.length-1?' ('+labels[end.index]+')':''"));assert(app.includes('trend-end-prior'));

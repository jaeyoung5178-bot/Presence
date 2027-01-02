import {annualSections,planChapters,goalSections,goalSheetFor,legacySections,readAnnualPlan,mountAnnual} from './annual-plan.js?v=20270102-plan-close';
import * as M from './model.js?v=20270102-january';
import {gateway, allowed, shareReader} from './cloud.js?v=20270102-cbteams';

const $ = s => document.querySelector(s);
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const copy = value => JSON.parse(JSON.stringify(value));
function normalizePromotionChecklists(candidate){
  if(!candidate||!Array.isArray(candidate.promotions))return candidate;
  const fail=()=>{throw new Error('프로모션 체크리스트 형식을 확인해 주세요. 기존 입력은 유지됩니다.');};
  const normalize=value=>{
    // Realtime Database omits empty arrays; older records may use keyed lists or text lines.
    const rows=value==null?[]:Array.isArray(value)?value:typeof value==='string'?value.split(/\r?\n/).filter(line=>line.trim()):typeof value==='object'?(typeof value.text==='string'?[value]:Object.values(value)):fail();
    return rows.filter(row=>row!=null).map(row=>{
      if(typeof row==='string')return {text:row.replace(/^\[[ xX]\]\s*/,''),done:/^\[[xX]\]/.test(row)};
      if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.text!=='string')return fail();
      const done=row.done==null||row.done===false||row.done===0||row.done==='false'?false:row.done===true||row.done===1||row.done==='true'?true:fail();
      return {...row,done};
    });
  };
  const promotions=candidate.promotions.map(plan=>plan&&typeof plan==='object'&&!Array.isArray(plan)?{...plan,checks:normalize(plan.checks)}:plan);
  candidate.promotions=promotions;
  return candidate;
}
const number = value => value === '' || value == null ? null : Number(value);
const total = list => list.reduce((a,b) => a + (Number(b) || 0), 0);
const records = kind => kind === 'recruiting' ? (Array.isArray(draft.recruiting) ? draft.recruiting : draft.recruiting?.rows || []) : draft[kind] || [];
const setRecords = (kind,rows) => {if(kind==='events')rows=rows.map(row=>{if(!row.date||!row.displayDate)return row;const next={...row};delete next.displayDate;delete next.datePrecision;delete next.dateRange;return next;});if(kind!=='recruiting'){draft[kind]=rows;return;}draft.recruiting=M.recruitingSummary({...(!Array.isArray(draft.recruiting)&&draft.recruiting||{}),rows});};
const fmt = (v, digits = 0) => v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toLocaleString('ko-KR', {maximumFractionDigits:digits});
const avgFmt = v => v == null || !Number.isFinite(Number(v)) ? '—' : Number(v).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct = v => v == null || !Number.isFinite(Number(v)) ? '—' : `${Number(v).toLocaleString('ko-KR',{minimumFractionDigits:1,maximumFractionDigits:1})}%`;
const money = v => v == null ? '—' : `${fmt(v)}원`;
const ratio = (a,b) => a != null && b > 0 ? a/b*100 : null;
const newId = () => globalThis.crypto?.randomUUID?.() || `recap-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const chapters = [['PERFORMANCE','팀 세일즈 분석'],['RECRUITING','팀 리쿠르팅 분석'],['QUALITY CONTROL','팀원 QC · In & Out'],['WIN & HOW','Win & HOW'],['CHALLENGES','챌린지 & 개선 액션'],['LEARNING PLAN','러닝 플랜'],['TEAM TREE','팀 트리'],['PROMOTION GOAL','프로모션 골'],['OVERVIEW','전체 종합']];
const baseViews = [{id:'sales',c:0,title:'팀원별 성과 한눈에'},{id:'weekly',c:0,title:'주차별 실적'},{id:'income',c:0,title:'인컴 순위'},{id:'recruit',c:1,title:'리쿠르팅'},{id:'rank',c:1,title:'리쿠르팅 랭킹'},{id:'qc',c:2,title:'In · Out & 유지'},{id:'wins',c:3,title:'[WIN & HOW]'},{id:'challenges',c:4,title:'[CHALLENGE]'},{id:'callback',c:5,title:'콜백싯 제출률'},{id:'learning',c:5,title:'학습 & 다음 달 계획'},{id:'ic',c:5,title:'IC 성장 플랜'},{id:'tree',c:6,title:'팀 트리'},{id:'promotion',c:7,title:'프로모션 골'},{id:'overview',c:8,title:'전체 종합'}];
let views=[{id:'cover',c:-1,title:'표지',key:'cover'},{id:'contents',c:-1,title:'목차',key:'contents'},...baseViews.map(v=>({...v,key:v.id+':0'}))];
const params = new URLSearchParams(location.search);
const isShare=location.pathname.endsWith('/recap-share.html');
const isViewer=location.pathname.endsWith('/recap-view.html')||isShare;
const isPublishedReader=isViewer&&!isShare&&params.has('published');
if(!isViewer&&(params.has('published')||params.has('present'))){const target=new URL('recap-view.html',location.href);target.search=location.search;target.hash=location.hash;location.replace(target);}
const now = new Date();
const defaultMonth = M.currentReportMonth(now);
let month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.get('month') || '') ? params.get('month') : defaultMonth;
let user, api, draft, liveSource, page = 0, dirty = false, saving = false, editing = false, presenting = false, readOnly = isViewer || params.has('published');
let pendingModal = null, dialogOrigin = null, noticeMessages = [], loadToken = 0, changeVersion = 0, toastTimer;
let sourceUnsubscribe=null,sourceTimer=null,sourceSyncing=false,sourceSaveBlocked=false;
const view = () => views[page];
const monthName = () => `${month.slice(0,4)}년 ${Number(month.slice(5))}월`;
const knownIncome = () => M.performanceMembers(draft).some(m=>(m.incomeWeeks||[]).some(v=>v!=null)) ? totals().knownIncome : null;
const nextMonthNumber = () => Number(month.slice(5))%12+1;
const nextMonthName = () => {const dt = new Date(Number(month.slice(0,4)), Number(month.slice(5)), 1); return `${dt.getFullYear()}년 ${dt.getMonth()+1}월`;};
const backupKey = () => `presence-recap-keynote:${user?.uid || user?.id || user?.name}:${month}`;
const metrics = m => {
  const a = M.financialMemberMetric(draft,m);
  return {...a, rate:a.rejectRate ?? a.rate ?? null, raw:a.rawReject ?? a.raw ?? null, alert:!privateRecap() && (a.rejectRate ?? a.rate ?? 0) > 35};
};
const totals = () => {const a = M.financialTotals(draft); return {...a,rate:a.rejectRate ?? a.rate ?? null,weeks:a.weekly ?? a.weeks ?? []};};
const callbackRows = () => M.callbackMembers(draft).map(m => {const days=M.callbackDays(draft,m),submitted=number(draft.callbacks?.[m.id]);return {...m,days,submitted,daySource:M.callbackDaySource(draft,m),rate:ratio(submitted,days)};});
const callbackSummary = () => {const rows=callbackRows();const days=rows.some(r=>r.days!=null)?total(rows.map(r=>r.days)):null,submitted=rows.some(r=>r.submitted!=null)?total(rows.map(r=>r.submitted)):null,missing=rows.filter(r=>r.days==null||r.days>0&&r.submitted==null).length;return {rows,days,submitted,rate:missing?null:ratio(submitted,days),missing};};
const activePerformanceMembers = () => M.performanceMembers(draft);
const sortedMembers = () => [...activePerformanceMembers()].sort((a,b)=>(metrics(b).sales||0)-(metrics(a).sales||0));
const bar = (value,max=100,color='') => `<div class="bar-track"><div class="bar-fill ${color}" style="width:${Math.max(0,Math.min(100,(Number(value)||0)/Math.max(1,max)*100))}%"></div></div>`;
const empty = (title,body,action='edit') => `<div class="empty"><strong>${esc(title)}</strong><span>${esc(body)}</span>${(!readOnly||action==='retry-load')&&!presenting?`<button data-action="${action}">내용 입력하기</button>`:''}</div>`;
const kpi = (label,value,sub='',cls='') => `<div class="kpi ${cls}"><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(sub)}</small></div>`;
const tag = (text,cls='') => text ? `<span class="tag ${cls}">${esc(text)}</span>` : '';
const textBox = (title,text) => `<div class="text-box"><h3>${esc(title)}</h3><p>${esc(text||'아직 기록하지 않았습니다.')}</p></div>`;
const table = (heads,rows,foot='') => `<div class="table-wrap"><table class="data-table"><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody>${foot?`<tfoot>${foot}</tfoot>`:''}</table></div>`;
function annotateTableOverflow(){document.querySelectorAll('#canvas .table-wrap').forEach(wrap=>{const overflow=wrap.scrollWidth>wrap.clientWidth+2;let hint=wrap.nextElementSibling?.classList.contains('table-scroll-hint')?wrap.nextElementSibling:null;if(!overflow){wrap.removeAttribute('tabindex');hint?.remove();return;}wrap.tabIndex=0;wrap.setAttribute('role','region');wrap.setAttribute('aria-label','표 · 좌우로 스크롤');if(!hint){hint=document.createElement('p');hint.className='table-scroll-hint';hint.textContent='↔ 좌우로 밀어 표 보기';wrap.after(hint);}const update=()=>{hint.classList.toggle('at-end',wrap.scrollLeft+wrap.clientWidth>=wrap.scrollWidth-2);};wrap.onscroll=update;update();});}
window.addEventListener('resize',annotateTableOverflow);document.fonts?.ready.then(annotateTableOverflow);
const person = m => `<b class="${metrics(m).alert?'danger':''}">${esc(m.name)}</b><span class="role">${esc(m.role||'')}</span>`;
const desc = {wins:'이 달의 핵심 성과 & 실행 전략',challenges:'이 달의 핵심 도전과 해결책'};


const INTRO=[{id:'cover',c:-1,title:'표지',key:'cover'},{id:'contents',c:-1,title:'목차',key:'contents'}];
const batches=(items,size)=>items.length?Array.from({length:Math.ceil(items.length/size)},(_,i)=>items.slice(i*size,(i+1)*size)):[[]];
function textParts(value,size=300){let rest=String(value||''),parts=[];while(rest.length){let cut=Math.min(size,rest.length);if(cut<rest.length){const space=rest.lastIndexOf(' ',cut);if(space>cut*.6)cut=space+1;}parts.push(rest.slice(0,cut));rest=rest.slice(cut);}return parts.length?parts:[''];}
function narrativeParts(items,keys,budget=280){return items.flatMap(item=>{const data=keys.map(k=>[k,String(item[k]||'')]),length=total(data.map(x=>x[1].length));if(length<=budget)return[{...item,continuation:0}];let pages=[],current={...item,continuation:0},remaining=budget;keys.forEach(k=>current[k]='');for(const [key,value]of data){let rest=value;while(rest){if(!remaining){pages.push(current);current={...item,continuation:pages.length};keys.forEach(k=>current[k]='');remaining=budget;}const chunk=rest.slice(0,remaining);current[key]+=chunk;rest=rest.slice(chunk.length);remaining-=chunk.length;}}pages.push(current);return pages;});}
function callbackPages(){const grouped=new Map();for(const row of callbackRows()){const name=row.team||'팀 미지정';if(!grouped.has(name))grouped.set(name,[]);grouped.get(name).push(row);}return [...grouped].flatMap(([name,all])=>batches(all,6).map((rows,i)=>({name,rows,all,part:i,totalParts:Math.ceil(all.length/6)})));}
function incomeMembers(){return [...M.performanceMembers(draft)].filter(m=>(m.incomeWeeks||[]).some(v=>v!=null)).sort((a,b)=>(metrics(b).income??-1)-(metrics(a).income??-1));}
function rebuildViews(){if(!draft)return;const previous=views[page]?.key,newViews=INTRO.map(x=>({...x}));const add=(base,sets,extra={})=>{sets.forEach((items,i)=>newViews.push({...base,...extra,items,key:base.id+':'+(extra.kind||'main')+':'+i,part:i,parts:sets.length}));};
const plan=draft.sourceNotes?.annualPlan && annualModel();
const training=draft.sourceNotes?.trainingStarters && privateRecap() ? M.trainingReport(draft) : null;
for(const base of baseViews){if(plan&&base.id==='promotion')continue;if(base.id==='overview'&&Array.isArray(draft.notes?.upcomingSchedule)&&draft.notes.upcomingSchedule.length)newViews.push({id:'upcomingSchedule',key:'upcomingSchedule:0',c:8,title:'앞으로의 일정',items:[]});if(base.id==='overview'&&draft.notes?.ownerFeedback)newViews.push({id:'ownerFeedback',key:'ownerFeedback:0',c:8,title:'리캡 피드백',items:[]});if(base.id==='rank'&&!training&&(draft.month==='2026-10'&&draft.sourceNotes?.salesSnapshot?.confirmed===true||M.compactFinancialTables(draft)&&M.recruitingSummary(draft.recruiting).firstFieldCohort))continue;if(['sales','weekly','income','rank'].includes(base.id)){const items=base.id==='income'?incomeMembers():base.id==='rank'&&training?M.trainingRanking(recruiting(),training).rows:base.id==='rank'?[...recruiting().rows].sort((a,b)=>(b.showup??-1)-(a.showup??-1)||(b.booked??-1)-(a.booked??-1)||(b.starters??-1)-(a.starters??-1)):sortedMembers();const count=base.id==='rank'?9:items.length===11?11:10;add(base,batches(items,count));}
else if(base.id==='qc'){add(base,(draft.month==='2026-10'&&draft.sourceNotes?.salesSnapshot?.confirmed===true||M.compactFinancialTables(draft))?[M.reportEvents(draft)]:batches(narrativeParts(M.reportEvents(draft),['reason','action'],110),10));if(draft.qc?.retentionWin||draft.qc?.trainingHow)add(base,textParts([draft.qc.retentionWin&&'유지에 도움이 된 WIN\n'+draft.qc.retentionWin,draft.qc.trainingHow&&'교육 · 유지 활동 HOW\n'+draft.qc.trainingHow].filter(Boolean).join('\n\n'),450),{kind:'note',noteTitle:'교육과 유지의 기록'});}
else if(['wins','challenges'].includes(base.id))add(base,batches(draft[base.id]||[],3));
else if(base.id==='learning'){newViews.push({...base,title:nextMonthNumber()+'월 GOAL'+(draft.month==='2026-10'?' (초안)':''),kind:'goals',key:'learning-goals',items:[]});if((draft.learning||[]).some(x=>x.result||x.action?.length>60||x.period==='지난달 회고'))add(base,batches(narrativeParts(draft.learning||[],['action','result'],220),3));}
else if(base.id==='callback'){
  const check=plan?.ownerPath?.edition===2&&draft.callbackCalendar?.available
    ? M.callbackChecklist(draft) : null;
  if(check?.rows.length){
    add({...base,title:'콜백싯 제출률'},M.callbackTeamPages(check),{calendarCheck:true});
  }else add(base,batches(callbackPages(),3));
}
else if(base.id==='ic'){const people=icMembers();if(!people.length)add(base,[[]]);else people.forEach((person,i)=>{newViews.push({...base,items:[person],key:'ic:'+person.id,part:i,parts:people.length});const p=draft.icPlans?.[person.id]||{},detail=[p.focus&&'집중 역량\n'+p.focus,...[1,2,3].map(n=>p['day'+n]&&'DAY '+n+'\n'+p['day'+n])].filter(Boolean).join('\n\n');if(detail.length>450||[1,2,3].some(n=>p['day'+n]?.length>70))textParts(detail,480).forEach((text,k)=>newViews.push({...base,kind:'note',noteTitle:person.name+' · 3일 성장 플랜',items:text,key:'ic-note:'+person.id+':'+k,part:k,parts:Math.ceil(detail.length/480)}));});}
else if(base.id==='tree'){const items=M.treeDisplayNodes(displayTree()).filter(n=>!n.planned).map(n=>({...n,targetRole:''})),large=items.length>24;add({...base,title:Array.isArray(draft.currentTree)?'현재 팀 트리 · '+String(draft.currentTreeSource?.asOf||'').replaceAll('-','.'):'팀 트리'},large?batches(items,8):[items],{treeRows:large,kind:'current'});}
else if(base.id==='promotion'){const plans=new Map((draft.promotions||[]).filter(member=>!M.isPresentationExcluded(draft,member)).map(p=>[p.memberId,p]));if(plans.size||(draft.tree||[]).some(n=>n.planned))add({...base,title:'프로모션 플랜'},[(draft.tree||[]).filter(member=>!M.isPresentationExcluded(draft,member)).map(n=>({...n,targetRole:plans.get(n.id)?.targetRole||'',targetGoal:!!plans.get(n.id)?.goalLabel}))],{kind:'tree'});const expanded=(draft.promotions||[]).filter(member=>!M.isPresentationExcluded(draft,member)).flatMap(p=>{const actions=textParts(p.action,200),checks=batches(p.checks||[],6);return Array.from({length:Math.max(actions.length,checks.length)},(_,i)=>({...p,action:actions[i]||'',checks:checks[i]||[],continuation:i}));});if(!draft.hidePromotionCards)add(base,batches(expanded,2));}
else add(base,[[]]);
if(base.id==='sales'&&M.rejectionTrend(draft))newViews.push({id:'rejectionTrend',c:0,title:'3개월 리젝 추이',key:'rejectionTrend:0',items:[]});
if(base.id==='sales'&&draft.notes?.sales)add(base,textParts(draft.notes.sales,480),{kind:'note',noteTitle:'세일즈 회고'});
if(base.id==='recruit'){
  const note=(training&&draft.sourceNotes.trainingStarters.note)||draft.notes?.recruit;
  if(note)add(base,textParts(note,480),{kind:'note',noteTitle:'리쿠르팅 회고'});
}
}
if(plan){
  const end=newViews.find(v=>v.id==='overview');
  if(end)end.title='전체 성과 요약';
  const sections=plan.goalSheet?.power?planChapters(plan.goalSheet):plan.goalSheet?goalSections:plan.ownerPath?.edition===2?annualSections:legacySections;
  for(const [kind,title] of sections)newViews.push({id:'annual',c:7,kind,title,key:'annual:'+kind,items:[]});
}
if(training)for(const v of newViews){
  if(v.id==='recruit'&&v.kind==='note'&&training.fields.length&&!v.part&&training.fields.length<=8){
    v.training=training;v.noteTitle='첫 교육에서 첫 필드까지';
  }
  if(v.kind||!['recruit','rank','overview','qc'].includes(v.id))continue;
  v.training=training;
  if(v.id==='recruit')v.title=Number(month.slice(5))+'월 신입 스타터';
  if(v.id==='qc'&&v.parts===1)v.movement=M.trainingMovement(draft);
}
views=plan&&training&&(isViewer||presenting||draft.sourceNotes?.presentation?.skipMonthlyGoals===true)?M.yearPresentation(draft,newViews):newViews;const index=views.findIndex(v=>v.key===previous);page=index>=0?index:Math.min(page,views.length-1);}
function renderCover(){const weeks=draft.weeks||[],first=weeks[0]||{},last=weeks.at(-1)||{},range=(start,end)=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(start||'')||!/^\d{4}-\d{2}-\d{2}$/.test(end||''))return '미확인';return start.replaceAll('-','.')+'–'+(start.slice(0,4)===end.slice(0,4)?end.slice(5):end).replaceAll('-','.');};const annual=draft.sourceNotes?.annualPlan&&hasYearPlan();return `<div class="cover-slide"><div class="cover-copy"><span class="eyebrow">PRESENCE · TEAM RECAP</span><p class="cover-month">${esc(month.slice(0,4))}</p><h1>${Number(month.slice(5))}월 리캡</h1><div class="cover-dates"><p><span${annual?' style="white-space:nowrap"':''}>${annual?'세일즈 정산':'기간'}</span><b>${esc(range(first.start,last.end))}</b></p>${annual?`<p><span>리쿠르팅</span><b>${Number(month.slice(5))}월 전체</b></p>`:''}</div><p class="cover-owner">${esc(draft.teamName||'Presence')}<br>${esc(draft.leader||'임재영')}</p></div><div class="cover-geometry"><div class="cover-period"><small>${esc(month.slice(0,4))}</small><strong>${esc(month.slice(5))}</strong><span>MONTHLY RECAP</span><div class="cover-weeks" aria-label="필드 ${weeks.length}주">${weeks.map((_,i)=>`<i style="--w:${i}"></i>`).join('')}</div><em class="cover-weeks-label">FIELD WEEKS</em></div><span class="cover-orbit" aria-hidden="true"></span><i aria-hidden="true"></i><i aria-hidden="true"></i><i aria-hidden="true"></i></div></div>`;}
function renderContents(){return `<div class="contents-grid">${chapterSequence().map(({en,ko:title,c},index)=>`<button class="contents-item" data-action="chapter" data-index="${c}"><span class="contents-index">${String(index+1).padStart(2,'0')}</span><span><strong>${title}</strong><small>${en}</small></span><span class="contents-arrow" aria-hidden="true">↗</span></button>`).join('')}</div>`;}
function firstFieldNote(v){
  const lines=String(v.items||'').split(/\n\s*\n/).filter(Boolean);
  if(v.training.priorFields?.length){
    const prior=v.training.priorFields.map(f=>'<p>'+Number(f.trainingMonth.slice(5))+'월 스타터 '+esc(f.name)+' · 상위리더 '+esc(f.leader)+'<br>'+Number(f.firstField.slice(5,7))+'월 '+Number(f.firstField.slice(8))+'일 첫 필드</p>').join('');
    return '<div class="pr-month-distinct"><b>'+Number(month.slice(5))+'월 전체 첫 필드 <strong>'+v.training.monthlyFieldCount+'명</strong></b>'+prior+'</div>'+lines.map(line=>'<p>'+esc(line)+'</p>').join('');
  }
  const count=lines.at(-1)?.match(/모두 (\d+)명이에요[.]$/);
  if(lines.length!==4||!count||Number(count[1])<v.training.fields.length)return lines.map(s=>'<p>'+esc(s)+'</p>').join('');
  return '<div class="pr-month-distinct"><b>'+Number(month.slice(5))+'월 전체 첫 필드 <strong>'+Number(count[1])+'명</strong></b><p>'+esc(lines.pop())+'</p></div>'+lines.slice(1).map(s=>'<p>'+esc(s)+'</p>').join('')+'<details><summary>면접 쇼업 전월 비교</summary><p>'+esc(lines[0])+'</p></details>';
}
function renderFirstFields(v) {
  const r=v.training;
  const body=r.fields.map(f=>`<tr><td>${esc(f.name)}${retainedBadge(r,f.name)}</td><td>${esc(f.leader)}</td><td>${shortDate(f.trainingDate)}</td><td><b>${shortDate(f.date)}</b></td><td>${f.elapsed}일</td></tr>`).join('');
  return `<section class="pr-field-story" data-private-recap>
    <div class="pr-field-side"><h3>스타터 ${r.total}명 중 <b>${r.fields.length}명</b><strong>${pct(ratio(r.fields.length,r.total))}</strong></h3>
      <table aria-label="스타터의 첫 필드 기록"><thead><tr><th>신입</th><th>상위리더</th><th>첫 교육</th><th>첫 필드</th><th>소요</th></tr></thead><tbody>${body}</tbody></table>
    </div>
    <aside><h3>리쿠르팅 회고</h3>${firstFieldNote(v)}</aside>
  </section>`;
}
function reviewSales(c){
  const a=c.prior,b=c.now,w=c.weekly;
  const stats=[['필드 일수',a.days,b.days,'일'],['세일즈',a.sales,b.sales,'건'],['하루 평균',a.avg,b.avg,'건']];
  const monthRows=stats.map(([k,prev,now,unit],i)=>{
    const show=n=>i===2?avgFmt(n):fmt(n);
    return '<tr><th scope="row">'+k+'</th><td>'+show(prev)+unit+'</td><td>'+show(now)+unit+'</td><td>'+(now<prev?'−':'+')+pct(Math.abs(now-prev)*100/prev)+'</td></tr>';
  }).join('');
  const pair=([label,prev,now,unit],i)=>'<div class="review-pair"><b>'+label+'</b>'+[prev,now].map((v,j)=>'<div><span>'+(j+3)+'주 차</span><i><i style="width:'+v/Math.max(prev,now)*100+'%"></i></i><strong>'+(i?avgFmt(v):fmt(v))+unit+'</strong></div>').join('')+'</div>';
  return '<section class="review-spread" data-private-recap><div class="review-lead"><b>필드 '+(b.days-a.days)+'일 증가</b><b>세일즈 '+(a.sales-b.sales)+'건 감소</b><small>'+esc(c.period)+'</small></div>'+
    '<div class="review-grid"><section><h3>팀 전체 실적</h3><table><thead><tr><th>항목</th><th>11월</th><th>12월</th><th>증감률</th></tr></thead><tbody>'+monthRows+'</tbody></table></section>'+
    '<section><h3>12월 마지막 두 주</h3>'+[['세일즈',w[2],w[3],'건'],['하루 평균',...c.rates,'건']].map(pair).join('')+'</section></div>'+
    '<div class="review-ask"><b>4주 차 필드 '+c.dayDrop+'일 감소, 하루 평균 세일즈는 '+avgFmt(c.rates[0])+'건에서 '+avgFmt(c.rates[1])+'건으로 상승함.</b>'+(c.ask?'<p>'+esc(c.ask)+'</p>':'')+'</div></section>';
}
function nextJanuary(){
  const g=draft.goals||{},t=annualModel().months[0],focus=goalLines(g.focus),actions=goalLines(g.actions);
  const list=[
    [focus[0],actions[0],'나가고 싶어도 못 나간 날이 있었는지 배정표를 펴고 같이 물어봐요.'],
    [focus[1],actions[1],'첫 교육이 끝나면 오후 6시 전까지 전화해서 함께 나갈 날짜를 잡아요.']
  ];
  if(focus.length!==2||actions.length!==2)return '';
  return '<section class="jan-review" data-private-recap><div class="jan-measures">'+[['팀 부킹',t.b+'건'],['쇼업',t.s+'건'],['첫 필드',t.t+'명'],['첫 LR 승급',t.r+'명']].map(([k,v])=>'<span>'+k+'<b>'+v+'</b></span>').join('')+'</div>'+
    list.map(([h,a,n],i)=>'<div class="jan-action"><strong>0'+(i+1)+'</strong><h3>'+esc(h)+'</h3><div><b>'+esc(a)+'</b><p>'+n+'</p></div></div>').join('')+'</section>';
}
function productivityReview(t,r,s,f,p){
  const metrics=[
    ['세일즈',fmt(t.sales)+'건','필드 '+fmt(t.days)+'일 · 일평균 '+avgFmt(t.avg)+'건'],
    ['쇼업',fmt(r.showup)+'건','부킹 '+fmt(r.booked)+'건 · '+pct(ratio(r.showup,r.booked))],
    ['스타터',s.total+'명','이 중 첫 필드 '+s.fields.length+'명 · 잔류 '+s.retained.length+'명'],
    ['월말 인원',fmt(f.end)+'명','월초 '+fmt(f.start)+'명 · 합류 '+f.ins.length+'명 · 퇴사 '+f.outs.length+'명']
  ];
  const results=[
    ['리젝 차감 전 생산성',money(p.grossValue),'전체 '+fmt(t.sales)+'건 × '+money(p.unit)],
    ['리젝 추정 손실액','−'+money(p.loss),'리젝 '+fmt(t.rawReject)+'건 − 리섭 '+fmt(t.resub)+'건'],
    ['실제 인컴',money(p.income),'주간 실지급액 합계'+(t.hourlyCount?' · 시급제 포함':'')]
  ];
  const cells=rows=>rows.map(([k,v,n])=>'<div><h3>'+k+'</h3><b>'+v+'</b><p>'+n+'</p></div>').join('');
  return '<section class="net-review" data-private-recap><div class="close-kpis">'+cells(metrics)+'</div>'+
    '<div class="loss-strip"><div><h3>성과제 세일즈 '+fmt(t.rejectSales)+'건</h3><span>리젝 손실률 <b>'+pct(p.rate)+'</b></span></div>'+
    '<div class="loss-graph" role="img" aria-label="차감 후 '+p.performanceNet+'건, 리젝 손실 '+t.reject+'건"><i style="flex:'+p.performanceNet+'"></i><i style="flex:'+t.reject+'"></i></div>'+
    '<div class="loss-key"><b>차감 후 '+fmt(p.performanceNet)+'건</b><b>리젝 손실 '+fmt(t.reject)+'건</b></div></div>'+
    '<div class="close-values">'+cells(results)+'</div><p class="close-basis">전체 세일즈 '+fmt(t.sales)+'건 = 성과제 '+fmt(t.rejectSales)+'건'+(p.hourlySales?' + 시급제 '+fmt(p.hourlySales)+'건':'')+'</p></section>';
}
function closingReview(){
  const t=totals(),r=recruiting(),s=view().training,f=M.trainingMovement(draft),plan=annualModel();
  const product=M.closingProductivity(draft,t);
  if(product)return productivityReview(t,r,s,f,product);
  const recap=[
    ['세일즈',fmt(t.sales)+'건','필드 '+fmt(t.days)+'일 · 하루 평균 '+avgFmt(t.avg)+'건'],
    ['면접 쇼업',fmt(r.showup)+'건','부킹 '+fmt(r.booked)+'건 · 쇼업률 '+pct(ratio(r.showup,r.booked))],
    ['신입 스타터',fmt(s.total)+'명','첫 필드 '+s.fields.length+'명 · 현재 잔류 '+s.retained.length+'명']
  ];
  const detail=[
    ['팀 인원',f.end==null?null:fmt(f.end)+'명','월초 '+fmt(f.start)+'명 · 합류 '+f.ins.length+'명 · 퇴사 '+f.outs.length+'명'],
    ['인컴',t.income==null?null:money(t.income),t.hourlyCount?'시급제 '+t.hourlyCount+'명 포함':'정산 기간 기준'],
    ['리젝 손실률',t.rate==null?null:pct(t.rate),'손실 '+fmt(t.reject)+'건 ÷ '+(t.hourlyCount?'성과제 ':'')+fmt(t.rejectSales)+'건']
  ].filter(([,v])=>v!=null);
  const ix=views.findIndex(v=>v.id==='annual');
  return '<section class="close-review" data-private-recap><div class="close-main">'+recap.map(([k,v,n])=>'<div><h3>'+k+'</h3><b>'+v+'</b><p>'+n+'</p></div>').join('')+'</div>'+
  '<dl>'+detail.map(([k,v,n])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd><dd>'+n+'</dd></div>').join('')+'</dl>'+
  (draft.sourceNotes?.presentation?.separateMaster?'':'<button data-action="page" data-index="'+ix+'" class="close-plan"><em>'+plan.year+' Master Plan</em><span>'+(plan.ownerPath?.edition===2?'지금의 세 팀에서 다섯 팀까지, 어떻게 키울까요?':'누군가의 첫날을 이끌 다섯 리더를 어떻게 키울까요?')+'</span><b aria-hidden="true">→</b></button>')+'</section>';
}
function renderNote(){if(view().comparison)return reviewSales(view().comparison);if(view().training)return renderFirstFields(view());return `<section class="narrative-page"><span class="tag">${esc(view().noteTitle||'이어지는 기록')}</span><p>${esc(view().items||'기록된 내용이 없습니다.')}</p></section>`;}
function pageCaption(){const v=view();return v.parts>1?`${v.part+1} / ${v.parts}`:'';}

function shortDate(value){const m=String(value||'').match(/^(?:\d{4}-)?(\d{2})-(\d{2})$/);return m?Number(m[1])+'/'+Number(m[2]):'미확인';}
function salesSubtitle(){const weeks=draft.weeks||[],count=M.performanceMembers(draft).length;return `${draft.sourceNotes?.annualPlan&&hasYearPlan()?'실적 집계 '+count+'명':count+'명 재직 팀원'} · 세일즈 높은 순 · 필드 ${shortDate(weeks[0]?.start)}–${shortDate(weeks.at(-1)?.end)}`;}
function performanceBar(value,max,avg=false,reference=null){const width=Math.max(0,Math.min(100,(Number(value)||0)/Math.max(1,max)*100)),ref=reference==null?null:reference/Math.max(1,max)*100;return `<div class="metric-bar-lane ${avg?'avg-bar-lane':''}"><span class="${avg?'avg-fill':'sales-bar'}" style="width:${width}%"></span><b class="metric-bar-value" style="left:calc(${width}% + 8px)" data-counter>${avg?avgFmt(value):fmt(value)}</b>${ref==null?'':`<i class="avg-reference" style="left:${ref}%" aria-label="팀 AVG ${avgFmt(reference)}"></i>`}</div>`;}
// Only the editor's own Hub session may show this comparison. Never put it
// in the saved draft, a shared or published snapshot, or the export payload.
function privateRecap() {
  return !isShare && !isPublishedReader && user?.uid === 'admin' && user.status === 'active';
}
function priorSales(reportMonth, source, roster, lag=4) {
  const prior = M.monthShift(reportMonth,-lag), weeks = M.schedule(prior);
  const start = weeks[0].start, end = weeks.at(-1).end;
  const counts = new Map(), names = new Map(), ids = new Map();
  const result = {month:prior,start,end,counts};
  if (!source || !Object.keys(source).length) return result;
  const keyOf = m => m.uid || m.id;
  const nameOf = name => M.nk(String(name||'').trim().normalize('NFC'));
  for (const person of roster) {
    const id = keyOf(person), name = nameOf(person.name);
    if (!id || !name) continue;
    if (person.join && person.join > end || person.left && person.left < start) continue;
    ids.set(id,person);
    if (!names.has(name)) names.set(name,new Set());
    names.get(name).add(id);
  }
  // Use the same Friday pay periods and daily de-duplication as the workbook.
  // Older source cells can predate roster entry. Keep the original month's
  // recorded work, but never guess the owner of an ambiguous name-only cell.
  const period = Object.fromEntries(Object.entries(source).filter(([key,cell])=>{
    const date=String(cell?.date||key).slice(0,10);
    return date>=start && date<=end;
  }));
  let daily;
  try { daily=M.flatSales(period); }
  catch { return result; }
  const invalid = new Set();
  for (const row of daily) {
    if (row.date<start || row.date>end || row.cleared || row.na || row.beforeFirstField ||
        row.rally || row.excluded || row.excludeFromRoster || row.serviceAccount) continue;
    const matches=names.get(nameOf(row.name));
    const id=row.uid || row.memberUid || (matches?.size===1 ? matches.values().next().value : null);
    if (!ids.has(id)) continue;
    const amount=M.num(row.count);
    if (amount==null || !Number.isSafeInteger(amount) || amount<0) {
      if (row.checked===true || amount!=null) invalid.add(id);
      continue;
    }
    if (!amount && row.checked!==true) continue;
    counts.set(id,(counts.get(id)||0)+amount);
  }
  for (const id of invalid) counts.delete(id);
  return result;
}
// A missing period is never converted to zero. Only the currently visible
// performance roster can participate in the monthly comparison.
function salesWindow(reportMonth, source, roster, members, metric) {
  const periods=[4,3,2,1].map(lag=>priorSales(reportMonth,source,roster,lag));
  const labels=[...periods.map(p=>p.month),reportMonth];
  const people=members.map(m=>{
    const id=m.uid||m.id, current=metric(m);
    const hasSales=Number.isFinite(current.sales)&&(current.sales>0||current.days>0);
    const values=periods.map(p=>p.counts.get(id)??null);
    return {id,name:m.name,values:[...values,hasSales?current.sales:null],current};
  });
  const hasPast=p=>p.values.slice(0,4).some(v=>v!=null);
  const visible=people.filter(hasPast);
  if(!visible.length)return null;
  const complete=visible.filter(p=>p.values.every(v=>v!=null));
  const collect=(group,name)=>{
    const numbers=labels.map((_,i)=>group.map(p=>p.values[i]).filter(v=>v!=null));
    return {name,values:numbers.map(a=>a.length?a.reduce((n,v)=>n+v,0):null),sizes:numbers.map(a=>a.length)};
  };
  const team=collect(people,'재직 팀원 합계');
  const common=complete.length>=2 && complete.length<people.length
    ? collect(complete,'5개월 모두 기록된 '+complete.length+'명 합계') : null;
  const maximum=Math.max(1,...visible.flatMap(p=>p.values.filter(v=>v!=null)));
  return {periods,labels,team,common,people:visible,maximum};
}
function ownerHistory() {
  const state=liveSource?.state;
  if (!privateRecap() || state?.current?.uid!==user.uid || !state.sales || draft?.month!==month) return null;
  const roster=[...(draft.lifecycle||[]),...(draft.roster||[]),...(draft.members||[])];
  return salesWindow(month,state.sales,roster,sortedMembers(),metrics);
}
function salesMonth(iso){return Number(iso.slice(5))+'월'}
function trendHeading(history){
  if(!history)return '';
  return `<div class="history-title" data-private-recap>월별 세일즈 (건)<span class="history-months">${history.labels.map(label=>`<span>${salesMonth(label)}</span>`).join('')}</span></div>`;
}
function historyCell(history,member){
  if(!history)return '';
  const index=member?history.people.findIndex(p=>p.id===(member.uid||member.id)):-1;
  const row=member?history.people[index]:history.team;
  if(!row)return '<td class="history-cell" data-private-recap></td>';
  const alt=row.values.map((n,i)=>n==null?'':salesMonth(history.labels[i])+' '+fmt(n)+'건').filter(Boolean).join(', ');
  const bars=row.values.map((n,i)=>{
    if(n==null)return '<span aria-hidden="true"></span>';
    const label=salesMonth(history.labels[i]);
    const mark=member?`<i style="--v:${n/history.maximum}"></i>`:`<small>${row.sizes[i]}명</small>`;
    return `<span class="history-item" title="${label} ${fmt(n)}건"><b>${fmt(n)}</b>${mark}<em>${label}</em></span>`;
  }).join('');
  return `<td class="history-cell" data-private-recap><button type="button" class="prior-sales" data-action="pair-compare" data-series="${member?index:'team'}" aria-haspopup="dialog" aria-label="${esc(row.name)} 월별 세일즈 확대, ${alt}">${bars}</button></td>`;
}
function payAmount(a) {
  const amount=money(a.income);
  const displayed=a.incomeComplete===false && a.income!=null ? `<span title="입력된 주차 합계">${amount}</span>` : amount;
  return a.hourly ? `<span class="hourly-pay" title="시급제"><img width="16" height="16" src="assets/recap-keynote/hourly-clock.svg" alt="시급제">${displayed}</span>` : displayed;
}
function deductionCell(a,value) {
  if(a.hourly)return '<span class="not-applicable" title="시급제" role="img" aria-label="시급제, 해당 없음">—</span>';
  return a.partialReject && a.rejectSales!=null ? `<span title="집계 대상 ${fmt(a.rejectSales)}건">${value}</span>` : value;
}
function ownerNote(t) {
  if(t.rate==null)return '';
  const base=t.hourlyCount?'성과제 세일즈 ':'';
  const equation=`<b>팀 리젝 손실률 ${pct(t.rate)}</b> = ${fmt(t.reject)}건 ÷ ${base}${fmt(t.rejectSales)}건`;
  return `<div class="table-note sales-reference-note owner-basis" data-private-recap><span>${equation}</span></div>`;
}
function renderSales() {
  const t=totals(), all=sortedMembers(), members=view().items || all;
  if (!members.length) return empty('이달 워크북 기록이 없습니다.','문서 메뉴에서 워크북 수치를 새로 불러올 수 있습니다.','refresh');
  const max=Math.max(1,...all.map(m=>metrics(m).sales||0)), avgMax=Math.max(1,t.avg||0,...all.map(m=>metrics(m).avg||0));
  const own=privateRecap(), earlier=own?ownerHistory():null;
  const heads=['팀원','필드일','세일즈 (건)','AVG (건/일)','실인컴',...(own?['손실 건수','리젝 손실률<small class="loss-basis">당월 실적 대비</small>']:['리젝','리젝률'])];
  if(earlier)heads.push(trendHeading(earlier));
  const body=table(heads,members.map(m=>{
    const a=metrics(m);
    const value=deductionCell(a,pct(a.rate));
    return `<tr><td>${person(m)}</td><td data-num="m:${esc(m.id)}:days">${fmt(a.days)}</td><td>${performanceBar(a.sales,max)}</td><td>${performanceBar(a.avg,avgMax,true,t.avg)}</td><td>${payAmount(a)}</td><td>${deductionCell(a,fmt(a.reject))}</td><td class="${a.alert?'danger':''}">${own?'<span data-private-recap>'+value+'</span>':value}</td>${historyCell(earlier,m)}</tr>`;
  }),`<tr><td>팀 합계</td><td>${fmt(t.days)}</td><td>${fmt(t.sales)}</td><td>${avgFmt(t.avg)}</td><td class="income-total">${money(t.incomeComplete===false?knownIncome():t.income)}</td><td>${fmt(t.reject)}</td><td>${pct(t.rate)}</td>${historyCell(earlier)}</tr>`)
    .replace('class="data-table"',`class="data-table sales-overview-table${own?' owner-overview':''}${earlier?' with-history':''}"`);
  if (own) return body+ownerNote(t);
  return body+`<p class="table-note sales-reference-note"><span>관리 필요: 리젝률 35% 초과(붉은색)</span> · AVG 점선 = 팀 평균 ${avgFmt(t.avg)} · 리젝은 리섭 차감 후 기준</p>`;
}

function showDeductionBasis() {
  if (!privateRecap() || !draft || view().c!==0) return;
  const t=totals(), base=t.rejectSales, earlier=ownerHistory();
  const current=t.rate==null ? (base===0 && t.reject!=null ? '정산 실적 0건 · 비율 산출 불가' : t.hourlyCount===t.count?'시급제 · 해당 없음':'—') : `${fmt(t.reject)}건 ÷ ${t.hourlyCount?'성과제 세일즈 ':''}${fmt(base)}건 = ${pct(t.rate)}`;
  const period=earlier?`<p class="owner-period">직전 4개월 세일즈　${earlier.periods[0].start.replaceAll('-','.')} ~ ${earlier.periods[3].end.replaceAll('-','.')}</p>`:'';
  openModal('당월 실적 대비 리젝 손실률',`<section class="deduction-detail">
    <p class="deduction-equation">${current}</p>
    <p>${t.reject!=null && t.rawReject>=t.resub ? `리젝 ${fmt(t.rawReject)}건 − 리섭 ${fmt(t.resub)}건 = 손실 ${fmt(t.reject)}건` : '리젝에서 리섭을 뺀 건수를 기준으로 합니다.'}</p>
    <p>이전 후원에서 발생한 손실도 이번 달 정산 실적과 비교합니다. 같은 건수가 차감돼도 이번 달 세일즈가 적으면 비율이 높아집니다.</p>
    ${period}
  </section>`,null);
}
// A pair needs both a genuine daily record and complete deductions for this period.
function comparisonRows(earlier) {
  if (!privateRecap() || !earlier) return [];
  const pairs=[];
  for(const member of M.performanceMembers(draft)){
    const sales=earlier.counts.get(member.uid||member.id), a=metrics(member);
    if(sales==null || a.partialReject || !a.rejectComplete ||
       !Number.isFinite(a.rawReject) || !Number.isFinite(a.reject)) continue;
    pairs.push({name:member.name,sales,raw:a.rawReject,net:a.reject});
  }
  return pairs.sort((a,b)=>b.sales-a.sales||b.raw-a.raw);
}
function association(pairs,key){
  if(pairs.length<3)return null;
  const mean=k=>pairs.reduce((sum,r)=>sum+r[k],0)/pairs.length;
  const x=mean('sales'), y=mean(key);
  let xx=0,yy=0,xy=0;
  for(const p of pairs){
    const a=p.sales-x,b=p[key]-y; xx+=a*a;yy+=b*b;xy+=a*b;
  }
  return xx && yy ? Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy))) : null;
}
function renderPairs(earlier){
  const pairs=comparisonRows(earlier);
  if(!pairs.length)return '';
  const prior=Number(earlier.month.slice(5))+'월', current=Number(month.slice(5))+'월';
  const raw=association(pairs,'raw'), net=association(pairs,'net');
  const result=n=>n==null?'산출 보류':(n<-.005?'−':n>=.005?'+':'')+Math.abs(n).toFixed(2);
  const relation=prior+' 세일즈 × '+current+' 리젝';
  const max=k=>Math.max(4,Math.ceil(Math.max(...pairs.map(p=>p[k]))/4)*4);
  const sx=max('sales'), sy=max('raw');
  const ticks=[0,1,2,3,4].map(i=>`<path d="M38 ${222-i*49}H432" stroke="#5c7490" opacity=".42"/><text x="26" y="${228-i*49}" text-anchor="end">${sy*i/4}</text><text x="${38+i*98.5}" y="246" text-anchor="middle">${sx*i/4}</text>`).join('');
  const points=pairs.map(p=>`<circle cx="${38+394*p.sales/sx}" cy="${222-196*p.raw/sy}" r="6" fill="#69ded1" stroke="#10253e" stroke-width="1"><title>${esc(p.name)} · ${p.sales}건, 리젝 ${p.raw}건</title></circle>`).join('');
  const body=pairs.map(p=>`<tr><td>${esc(p.name)}</td><td>${fmt(p.sales)}</td><td>${fmt(p.raw)}</td><td>${fmt(p.net)}</td></tr>`).join('');
  return `
    <p><b>비교 대상 ${pairs.length}명</b> · ${relation}</p>
    <div class="pair-graphic">
      <figure><figcaption>세로　${current} 리젝(건)</figcaption>
        <svg viewBox="0 0 450 260" role="img" aria-label="${prior} 세일즈와 ${current} 리젝 비교. 각 점의 값은 표에서 확인할 수 있어요.">${ticks}${points}</svg>
        <figcaption>가로　${prior} 세일즈(건)</figcaption></figure>
      <table aria-label="두 달 모두 기록이 확인된 인원"><thead><tr><th>팀원</th><th>${prior} 실적</th><th>${current} 리젝</th><th>손실 건수</th></tr></thead><tbody>${body}</tbody></table>
    </div>
    <p class="pair-readout">상관계수　<b>리젝 ${result(raw)}</b>　<b>손실 건수 ${result(net)}</b></p>
    <p class="owner-period">${prior} 실적　${earlier.start.replaceAll('-','.')} ~ ${earlier.end.replaceAll('-','.')}　·　손실 건수 = 리젝 − 리섭</p>
  `;
}
function trendDetail(history,selected){
  const row=history.people[Number(selected)] || (selected==='common'?history.common:null) || history.team;
  const values=row.values, past=values.slice(0,4), now=values[4];
  const fixed=!row.sizes || row===history.common || (history.people.every(p=>p.values.every(v=>v!=null)) && history.team.sizes.every(n=>n===history.people.length));
  const average=fixed && past.every(v=>v!=null)?total(past)/4:null;
  const max=Math.max(1,...values.filter(v=>v!=null));
  const step=[1,2,3,5,10,15,20,25,50,75,100,200,250,500,1000].find(v=>v*5>=max) || Math.ceil(max/5);
  const intervals=Math.max(2,Math.ceil(max/step)), limit=step*intervals;
  const ticks=Array.from({length:intervals+1},(_,i)=>`<span style="bottom:${i*100/intervals}%">${fmt(i*step)}</span>`).join('');
  const marks=values.map((n,i)=>{
    const key=history.labels[i];
    const info=row.sizes && row===history.team && n!=null?`<small>${row.sizes[i]}명</small>`:'';
    const bar=n==null?'':`<div class="focus-column" style="height:${n/limit*100}%"><b>${fmt(n)}</b></div>`;
    return `<div class="focus-slot">${bar}<div class="focus-label">${salesMonth(key)}${info}</div></div>`;
  }).join('');
  const parts=values.map((n,i)=>n==null?'':salesMonth(history.labels[i])+' '+fmt(n)+'건').filter(Boolean);
  const current=salesMonth(history.labels[4]);
  const summary=average==null || now==null ? '' : `<p class="trend-mean">직전 4개월 월평균 <b>${fmt(average,1)}건</b><span aria-hidden="true">→</span>${current} <strong>${fmt(now)}건</strong></p>`;
  const a=row.current || (row===history.team?totals():null);
  const settlement=a && a.reject!=null && a.rawReject!=null && a.resub!=null
    ? `<p class="trend-loss">${current} 리젝 <b>${fmt(a.rawReject)}건</b>　리섭 <b>${fmt(a.resub)}건</b>　손실 <b>${fmt(a.reject)}건</b>${a.partialReject?' · 잠정':''}</p>` : '';
  return `${summary}<div class="focus-chart${row===history.team?' has-counts':''}" role="img" aria-label="${esc(row.name)} 세일즈, ${parts.join(', ')}">
    <div class="focus-ticks" aria-hidden="true">${ticks}</div>
    <div class="focus-series" aria-hidden="true">${marks}</div>
  </div>${settlement}`;
}
function comparisonPanel(history,series){
  const opts=[['team',history.team],...(history.common?[['common',history.common]]:[]),...history.people.map((p,i)=>[String(i),p])];
  const picked=opts.some(([k])=>k===series)?series:(history.common?'common':'team');
  const periods=history.periods.filter(p=>comparisonRows(p).length);
  const labels=history.labels, first=labels[0], last=labels.at(-1);
  const range=first.slice(0,4)+'년 '+salesMonth(first)+' – '+(first.slice(0,4)!==last.slice(0,4)?last.slice(0,4)+'년 ':'')+salesMonth(last);
  return `<section class="deduction-detail history-panel" data-private-recap>
    ${periods.length?`<div class="history-modes" role="group" aria-label="세일즈 분석 보기">
      <button type="button" data-mode="volume" aria-pressed="true">월별 세일즈</button>
      <button type="button" data-mode="compare" aria-pressed="false">${salesMonth(last)} 리젝과 비교</button></div>`:''}
    <div data-panel="volume">
      <div class="history-choice"><select aria-label="세일즈 추이를 볼 팀원">${opts.map(([key,r])=>`<option value="${key}"${key===picked?' selected':''}>${esc(r.name)}</option>`).join('')}</select><span>${range} · 건</span></div>
      <div class="history-plot" aria-live="polite">${trendDetail(history,picked)}</div>
    </div>
    ${periods.length?`<div data-panel="compare" hidden>
      <div class="history-pick" role="group" aria-label="비교할 세일즈 월">${periods.map((p,i)=>`<button type="button" data-period="${p.month}" aria-pressed="${i===0}">${salesMonth(p.month)}</button>`).join('')}</div>
      <div class="pair-review" aria-live="polite">${renderPairs(periods[0])}</div></div>`:''}
  </section>`;
}
function compareDeductions(series){
  if(!privateRecap()||!draft||view().c!==0)return;
  const history=ownerHistory();
  if(!history)return;
  openModal('세일즈 추이',comparisonPanel(history,series),null);
  const panel=$('#dialog .history-panel');
  const picker=panel.querySelector('select');
  picker.onchange=()=>{panel.querySelector('.history-plot').innerHTML=trendDetail(history,picker.value);};
  panel.onclick=e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.mode){
      for(const el of panel.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',String(el===b));
      for(const el of panel.querySelectorAll('[data-panel]'))el.hidden=el.dataset.panel!==b.dataset.mode;
    }else if(b.dataset.period){
      const period=history.periods.find(p=>p.month===b.dataset.period);
      if(!period)return;
      for(const el of panel.querySelectorAll('[data-period]'))el.setAttribute('aria-pressed',String(el===b));
      panel.querySelector('.pair-review').innerHTML=renderPairs(period);
    }
  };
}
let activePlan=null, planState={};
function annualModel(){
  const plan=privateRecap() && draft?.month===month ? readAnnualPlan(draft) : null;
  if(!plan)return null;
  const sheet=liveSource?.state?.current?.uid===user.uid?goalSheetFor(plan,liveSource.goalSheet):null;
  if(sheet)plan.goalSheet=sheet;
  if(!draft.sourceNotes?.trainingStarters)return plan;
  const t=M.trainingReport(draft);
  return t?{...plan,training:{total:t.total,fields:t.fields.length}}:plan;
}
function hasYearPlan(){return !!annualModel()}
function chapterSequence(){
  const list=chapters.map(([en,ko],c)=>({en,ko,c}));
  if(hasYearPlan()){
    if(views.some(v=>v.calendarCheck))list[5]=views.some(v=>v.id==='learning')?{en:'FIELD REVIEW',ko:'콜백싯 · 계획',c:5}:{en:'CALLBACK',ko:'콜백싯 제출률',c:5};
    else if(views.some(v=>v.january))list[5]={en:'JANUARY',ko:'1월 실행 계획',c:5};
    list[8]={en:'OVERVIEW',ko:'전체 성과 요약',c:8};
    list[7]={en:'MASTER PLAN',ko:'마스터플랜',c:7};
    [list[7],list[8]]=[list[8],list[7]];
  }
  return list;
}
function chapterKicker(v){
  const seq=chapterSequence(),i=seq.findIndex(a=>a.c===v.c);
  if(v.calendarCheck)return String(i+1).padStart(2,'0')+' · CALLBACK';
  if(v.january)return String(i+1).padStart(2,'0')+' · JANUARY';
  return String(i+1).padStart(2,'0')+' · '+seq[i]?.en;
}
function goAnnual(section,opts={}){
  if(!hasYearPlan())return;
  const index=views.findIndex(p=>p.id==='annual'&&p.kind===section);
  if(index>=0)navigate(index,opts);
}
function mountPlanView(v){
  const host=$('#canvas .annual-surface'),data=annualModel();
  if(!host||!data)return;
  const controller=mountAnnual(host,data,v.kind,goAnnual,{...planState,logo:'assets/recap-keynote/presence-brand-original.png'});
  activePlan={controller,host,state:planState,kind:v.kind,model:JSON.stringify(data)};
}
// The workbook refreshes in the background. Preserve the selected person,
// month and playback until either the user navigates or the plan is updated.
function keepAnnualView(v){
  if(!activePlan)return false;
  if(v?.id==='annual'&&activePlan.host.isConnected&&activePlan.kind===v.kind&&
     activePlan.state===planState&&activePlan.model===JSON.stringify(annualModel()))return true;
  activePlan.controller.destroy();activePlan=null;
  return false;
}
function ownerNavigation(v,tabs) {
  if(v.id==='annual'){
    return views.map((t,i)=>t.id!=='annual'?'':`<button data-action="page" data-index="${i}" class="${v===t?'active':''}" ${v===t?'aria-current="page"':''}>${esc(t.title)}</button>`).join('');
  }
  tabs=tabs.filter(tab=>views.some(v=>v.id===tab.id));
  const salesPage=views.findIndex(item=>item.comparison);
  if(v.c===0&&salesPage>=0)tabs=tabs.flatMap(tab=>tab.id==='sales'?[tab,{id:'sales-review',title:'전월 비교',index:salesPage}]:[tab]);
  const fieldPage=views.findIndex(item=>item.id==='recruit' && item.kind==='note' && item.training);
  if(v.c===1&&fieldPage>=0)tabs=tabs.flatMap(tab=>tab.id==='recruit'?[tab,{id:'first-field',title:'첫 필드',index:fieldPage}]:[tab]);
  return tabs.map(x=>{
    const title=x.id==='callback'&&views.some(v=>v.calendarCheck)?'콜백싯 제출률':x.id==='learning'&&views.some(v=>v.january)?'1월 실행 계획':x.id==='recruit'&&views.some(v=>v.id==='recruit'&&v.training)?'신입 스타터':privateRecap() && x.id==='rejectionTrend'?'3개월 리젝 손실률 추이':hasYearPlan() && x.id==='overview'?'전체 성과 요약':x.title;
    const active=v.comparison?x.id==='sales-review':v.training&&v.id==='recruit'&&v.kind==='note'?x.id==='first-field':x.id===v.id;
    return `<button data-action="page" data-index="${x.index??views.findIndex(p=>p.id===x.id)}" class="${active?'active':''}" ${active?'aria-current="page"':''}>${esc(title)}</button>`;
  }).join('')+ownerTabs(v);
}
function syncOwnerCanvas(v){
  const personal=privateRecap();
  document.body.classList.toggle('recap-personal',personal);
  document.body.classList.toggle('annual-active',personal&&v.id==='annual');
  if(personal&&isViewer&&window.__forceDesktop){
    const viewport=document.querySelector('meta[name=viewport]');
    const mode=!presenting && (['cover','contents','sales','income','wins','challenges','overview','annual','weekly','callback'].includes(v.id)||v.january||!!v.training)
      ? 'width=device-width, initial-scale=1' : 'width=1440';
    if(viewport.content!==mode)viewport.content=mode;
  }
  if(personal){
    for(const rail of [$('#chapters'),$('#subnav')]){
      const target=rail.querySelector('[aria-current="page"],.active');
      if(target&&rail.scrollWidth>rail.clientWidth){
        const r=rail.getBoundingClientRect(),t=target.getBoundingClientRect();
        if(t.left<r.left||t.right>r.right)rail.scrollLeft+=t.left-r.left-12;
      }
    }
  }
}
function ownerTabs(v) {
  if(!privateRecap())return '';
  if(v.c===0){
    const hasHistory=!!ownerHistory();
    return (hasHistory?'<button type="button" class="basis-help compare-help" data-action="pair-compare" aria-haspopup="dialog">월별 세일즈 추이</button>':'')+
      '<button type="button" class="basis-help" data-action="deduction-basis" aria-haspopup="dialog">손실률 계산 기준</button>';
  }
  if(!hasYearPlan()||v.yearClose)return '';
  const index=views.findIndex(item=>item.id==='annual'&&(v.c!==1||item.kind==='recruiting'));
  if((v.c===1||v.c<0||v.id==='tree'||v.id==='overview')&&index>=0)
    return `<button type="button" class="annual-jump" data-action="page" data-index="${index}">${v.c===1?'리쿠르팅 목표':(v.id==='overview'?'다음　':'')+(Number(month.slice(0,4))+1)+' 마스터플랜'} →</button>`;
  return '';
}
function annualHash(v){
  if(v.training && v.id==='rank' && !v.part)return '#recruiting-rank';
  if(v.training && v.id==='recruit')return v.kind==='note'?'#first-field':'#starters';
  if(v.comparison)return '#sales-review';
  if(v.january||v.januaryPlan)return '#january';
  if(v.id==='qc'&&!v.kind&&!v.part)return '#in-out';
  if(v.id==='weekly'&&!v.part)return '#weekly';
  if(v.id==='callback'&&!v.part)return '#callback';
  if(v.id==='tree'&&v.kind==='current'&&!v.part)return '#team-tree';
  return v.id==='annual'?'#master-plan'+(v.kind===views.find(item=>item.id==='annual')?.kind?'':'/'+v.kind):v.id==='overview'&&hasYearPlan()?'#summary':['sales','income','wins','challenges'].includes(v.id) && !v.part && !v.kind ? '#'+v.id : '';
}
function openRecapSection(){
  if(!privateRecap()||!draft||!location.hash)return;
  rebuildViews();
  const isOwnerPlan=views.some(v=>v.id==='annual'&&v.kind==='current');
  const aliases=isOwnerPlan?{
    '#master-plan/current':'#master-plan',
    '#master-plan/cases':'#master-plan/icplan',
    '#master-plan/first':'#master-plan/goals',
    '#master-plan/second':'#master-plan/goals',
    '#master-plan/teams':'#master-plan/tree'
  }:{'#master-plan/cover':'#master-plan'};
  const hash=location.hash==='#january'&&draft.sourceNotes?.presentation?.skipMonthlyGoals?'#team-tree':aliases[location.hash]||location.hash;
  const index=hash==='#master-plan'?views.findIndex(v=>v.id==='annual'):views.findIndex(v=>annualHash(v)===hash);
  if(index>=0){page=index;planState={}}
}
function weekLabels(){return (draft.weeks||[]).map((w,i)=>({label:`W${i+1}`,date:typeof w==='string'?w:`필드 ${[w.start||w.startDate,w.end||w.endDate].filter(Boolean).join(' ~ ')}${w.pay?` / 급여일 ${w.pay}`:''}`,raw:w}));}
function renderWeekly(){const weeks=weekLabels(),all=sortedMembers(),members=view().items||all,sums=weeks.map((_,i)=>total(all.map(m=>m.scores?.[i]))),max=Math.max(1,...sums);if(!weeks.length)return empty('주차 기록이 없습니다.','워크북 수치를 불러오면 주차별 실적이 표시됩니다.','refresh');return `<div class="weekly-layout"><section class="panel"><h3>주차별 팀 세일즈</h3><div class="week-bars">${weeks.map((w,i)=>`<div class="week-bar"><strong data-counter>${fmt(sums[i])}</strong><i class="weekly-fill" style="--week-ratio:${sums[i]/max};height:${Math.max(3,sums[i]/max*270)}px"></i><span>${w.label}</span></div>`).join('')}</div></section><section>${table(['팀원',...weeks.map(w=>w.label),'합계'],members.map(m=>`<tr><td>${person(m)}</td>${weeks.map((_,i)=>`<td data-num="m:${esc(m.id)}:score:${i}">${fmt(m.scores?.[i])}</td>`).join('')}<td><b>${fmt(metrics(m).sales)}</b></td></tr>`),`<tr><td>팀 합계</td>${sums.map(n=>`<td>${fmt(n)}</td>`).join('')}<td>${fmt(total(sums))}</td></tr>`)}</section></div>${M.financialScopeNote(draft)?`<p class="table-note weekly-scope-note">${esc(M.financialScopeNote(draft))}</p>`:''}`;}

function renderPersonalRejectionTrend(trend){
  const {rows,combined,groups,maximum,asOf}=trend,label=row=>Number(row.month.slice(5))+'월',rate=row=>(row?.rate==null?'—':pct(row.rate));
  const combinedRate=person=>rate(person.combined);
  const extreme=(people,title,kind)=>`<div class="trend-extreme ${kind}"><span>기간 합산 ${people.length>1?'공동 ':''}${title}</span><b>${people.length?people.map(person=>`${esc(person.name)} ${combinedRate(person)}`).join(' · '):'확인 기록 없음'}</b></div>`;
  const panels=groups.map(group=>{
    const x=i=>54+i*123,y=value=>198-value/maximum*174;
    const ends=M.rejectionTrendEndLabels(group.people,maximum),leaders=ends.map(end=>`<path d="M ${x(end.index)} ${y(end.row.rate)} L 324 ${24+end.label*174} L 330 ${24+end.label*174}" fill="none" stroke="#${end.person.color}" stroke-width="1.2" opacity=".75"/>`).join('');
    const endLabels=ends.map(end=>`<div class="trend-end-label" style="top:${(24+end.label*174)/240*100}%;color:#${end.person.color}" data-person="${esc(end.person.id)}"><b>${esc(end.person.name)}</b><span>${rate(end.row)}</span><small class="${end.index<rows.length-1?'trend-end-prior':''}">${label(end.row)}</small></div>`).join('');
    const ticks=Array.from({length:5},(_,i)=>maximum*i/4);
    const grid=ticks.map(value=>`<line x1="54" y1="${y(value)}" x2="300" y2="${y(value)}" stroke="#dce3ed"/><text x="43" y="${y(value)+4}" text-anchor="end" class="trend-axis">${fmt(value,1)}%</text>`).join('');
    const lines=group.people.map(person=>person.months.map((row,i)=>`${i&&row.rate!=null&&person.months[i-1].rate!=null?`<line x1="${x(i-1)}" y1="${y(person.months[i-1].rate)}" x2="${x(i)}" y2="${y(row.rate)}" stroke="#${person.color}" stroke-width="2.6"/>`:''}${row.rate==null?'':`<circle cx="${x(i)}" cy="${y(row.rate)}" r="4" fill="#${person.color}"><title>${esc(person.name)} ${label(row)} ${rate(row)}</title></circle>`}`).join('')).join('');
    const labels=rows.map((row,i)=>`<text x="${x(i)}" y="224" text-anchor="middle" class="trend-axis">${label(row)}</text>`).join('');
    const counts=table(['팀원',...rows.map(label),'3개월 합산'],group.people.map(person=>`<tr><td><i class="trend-person-color" style="background:#${person.color}"></i><b>${esc(person.name)}</b></td>${person.months.map(row=>`<td>${rate(row)}</td>`).join('')}<td><b>${rate(person.combined)}</b></td></tr>`));
    return `<article class="trend-cohort ${group.id==='unknown'?'trend-cohort-unknown':''}"><div class="trend-cohort-heading"><h3>${esc(group.label)} <small>${group.people.length}명</small></h3><div class="trend-extremes" aria-label="${privateRecap()?'기간 합산 리젝 손실률 범위':'기간 합산 최고 및 최저 리젝률'}">${extreme(group.highest,'최고','highest')}${extreme(group.lowest,'최저','lowest')}</div></div>${group.people.length?`<div class="trend-labeled-chart"><svg class="personal-trend-chart" viewBox="0 0 470 240" preserveAspectRatio="none" role="img" aria-label="${esc(group.label)}, 기간 합산 최고·최저 표시. 선 끝 이름은 마지막 확인 월 값. 이름별 색상은 표와 동일">${grid}${lines}${leaders}${labels}</svg>${endLabels}</div>${counts}`:'<p class="table-note">해당 경력의 비교 기록이 없습니다.</p>'}</article>`;
  }).join('');
  return `<section class="rejection-trend rejection-trend-personal"><p class="trend-cohort-rule">${esc(asOf||'기준일 미확인')} 필드 종료일 기준 · 실제 근무 시작일로 4개월 구분 · 경력순 정렬</p><div class="trend-cohorts">${panels}</div><p class="personal-trend-total">${privateRecap()?'3개월 리젝 손실률':'3개월 통합 리젝률'} <strong>${rate(combined)}</strong><span>${privateRecap()?'손실 건수':'순리젝'} ${fmt(combined.netReject)}건 / 세일즈 ${fmt(combined.sales)}건</span></p><p class="table-note">${privateRecap()?'3개월 손실 건수 합계 ÷ 정산 확인 실적 합계 · 과거 후원의 차감도 포함합니다.':'리젝률은 낮을수록 좋습니다 · — 비교 기록 없음 · 통합 리젝률 = 순리젝 합계 ÷ 세일즈 합계'}</p></section>`;
}

function renderRejectionTrend(){const trend=M.rejectionTrend(draft);if(!trend)return empty('리젝 추이 원본을 확인해 주세요.','직전 두 달의 집계가 필요합니다.');if(trend.people.length)return renderPersonalRejectionTrend(trend);const {rows,combined}=trend,points=rows.map((row,i)=>({x:70+i*285,y:row.rate==null?null:220-row.rate/Math.max(50,...rows.map(r=>r.rate||0))*170,row})),max=Math.max(50,...rows.map(r=>r.rate||0)),ticks=[0,max/2,max],label=row=>Number(row.month.slice(5))+'월';return `<section class="rejection-trend"><div class="rejection-trend-top"><svg class="rejection-trend-chart" viewBox="0 0 710 280" role="img" aria-label="${esc(rows.map(row=>label(row)+(privateRecap()?' 리젝 손실률 ':' 리젝률 ')+pct(row.rate)).join(', '))}">${ticks.map(value=>{const y=220-value/max*170;return `<line x1="70" y1="${y}" x2="640" y2="${y}" stroke="#dce3ed"/><text x="52" y="${y+5}" text-anchor="end" class="trend-axis">${fmt(value,1)}%</text>`;}).join('')}${points.slice(1).map((point,i)=>point.y!=null&&points[i].y!=null?`<line x1="${points[i].x}" y1="${points[i].y}" x2="${point.x}" y2="${point.y}" stroke="#245aff" stroke-width="4"/>`:'').join('')}${points.map((point,i)=>`<text x="${point.x}" y="260" text-anchor="middle" class="trend-axis">${label(point.row)}</text>${point.y==null?`<text x="${point.x}" y="140" text-anchor="middle" class="trend-value">미확인</text>`:`<circle cx="${point.x}" cy="${point.y}" r="7" fill="#245aff"/><text x="${point.x}" y="${point.y-18}" text-anchor="${i===0?'start':i===points.length-1?'end':'middle'}" class="trend-value">${pct(point.row.rate)}</text>`}`).join('')}</svg><div class="rejection-trend-combined"><span>${privateRecap()?'3개월 리젝 손실률':'3개월 통합 리젝률'}</span><strong>${pct(combined.rate)}</strong><p>${privateRecap()?'손실 건수':'순리젝'} ${fmt(combined.netReject)}건<br>세일즈 ${fmt(combined.sales)}건</p></div></div>${table(['월','세일즈','입력 리젝','리섭',...(privateRecap()?['손실 건수','리젝 손실률']:['순리젝','리젝률'])],rows.map(row=>`<tr><td>${label(row)}</td><td>${fmt(row.sales)}</td><td>${fmt(row.rawReject)}</td><td>${fmt(row.resub)}</td><td>${fmt(row.netReject)}</td><td>${pct(row.rate)}</td></tr>`),`<tr><td>3개월 합계</td><td>${fmt(combined.sales)}</td><td>${fmt(combined.rawReject)}</td><td>${fmt(combined.resub)}</td><td>${fmt(combined.netReject)}</td><td>${pct(combined.rate)}</td></tr>`)}<p class="table-note">${privateRecap()?'손실 건수 = 리젝 − 리섭 · 3개월 손실 건수 합계 ÷ 정산 확인 실적 합계':'순리젝 = 입력 리젝 − 리섭 · 3개월 통합 리젝률 = 순리젝 합계 ÷ 세일즈 합계'}</p></section>`;}

function renderIncome(){
  const t=totals(),all=incomeMembers(),members=view().items||all,max=Math.max(1,...all.map(m=>metrics(m).income||0)),offset=(view().part||0)*10;
  const count=n=>n==null?'—':fmt(n)+'건';
  const stats=[['입력 리젝',count(t.rawReject)],['리섭',count(t.resub)],[privateRecap()?'손실 건수':'순리젝',count(t.reject)],[privateRecap()?'리젝 손실률':'리젝률',pct(t.rate)]];
  const rows=members.map((m,i)=>{
    const a=metrics(m);
    return `<div class="rank-row-wide"><span class="rank-num">${String(offset+i+1).padStart(2,'0')}</span><div class="rank-person"><b class="${a.alert?'danger':''}">${esc(m.name)}</b><small>${esc(m.role||'')}</small></div>${bar(a.income,max,i+offset===0?'':'pale')}<strong data-counter>${payAmount(a)}</strong></div>`;
  }).join('');
  return `<section class="income-full income-ten"><div class="income-banner"><div><span class="eyebrow">${t.incomeComplete===false?'확인된 인컴':'TEAM INCOME'}</span><strong data-counter>${money(t.incomeComplete===false?knownIncome():t.income)}</strong></div><div class="income-rejection-summary" aria-label="월간 리젝 집계">${stats.map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join('')}</div></div><div class="income-rank-wide">${rows||empty('입력된 팀원이 없습니다.','이달의 인컴 기록이 없습니다.')}</div></section>`;
}

function recruitStoryPicks(r){if(view().training)return trainingPicks(r,view().training);if(r.firstFieldCohort&&draft.month==='2026-10'){return [...(r.rows||[])].filter(x=>x.booked>=5&&x.showup!=null).sort((a,b)=>(ratio(b.showup,b.booked)??-1)-(ratio(a.showup,a.booked)??-1)||(b.showup-a.showup)).slice(0,3).map((row,i)=>({key:i?'recruitEff'+i:'recruitTop',badge:`쇼업률 ${i+1}위`,row,lead:`쇼업 ${fmt(row.showup)} / 부킹 ${fmt(row.booked)} · ${pct(ratio(row.showup,row.booked))}`,how:i?'실행안 · 부킹을 늘리고 참석률을 함께 확인':'실행안 · 면접 전 안내·참석 확인 과정을 정리해 팀 공유'}));}const rows=[...(r.rows||[])].filter(x=>x.booked!=null);const byRank=[...rows].sort((a,b)=>(b.showup??-1)-(a.showup??-1)||(b.booked??-1)-(a.booked??-1)||(b.starters??-1)-(a.starters??-1)),top=byRank[0];const rate=x=>x.booked>0?(r.firstFieldCohort?(x.showup||0)/x.booked:((x.showup||0)+(x.starters||0))/(2*x.booked)):-1;const eff=[...rows].filter(x=>x!==top&&x.booked>=5).sort((a,b)=>rate(b)-rate(a)||(b.starters??0)-(a.starters??0))[0];return [top&&{key:'recruitTop',badge:'🏆 리쿠르팅 1위',row:top,lead:r.firstFieldCohort?'쇼업 실적이 가장 높은 기록입니다.':'가장 많이 만나고 가장 많이 연결했어요'},eff&&{key:'recruitEff',badge:r.firstFieldCohort?'🎯 쇼업 효율 1위':'🎯 전환 효율 1위',row:eff,lead:r.firstFieldCohort?'부킹 대비 쇼업 비율이 높은 기록입니다.':'적은 부킹으로 쇼업·스타터 유실이 가장 적었어요'}].filter(Boolean);}
function autoWin(key,row,r){if(view().training)return ['부킹 '+fmt(row.booked)+'건 · 쇼업 '+fmt(row.showup)+'건','쇼업률 '+pct(ratio(row.showup,row.booked)),'스타터 '+(view().training.leaders.find(g=>g.leader===row.name)?.count||0)+'명'+(view().training.fields.length?' · 첫 필드 '+view().training.fields.filter(f=>f.leader===row.name).length+'명':'')].join('\n');if(r.firstFieldCohort)return [`부킹 ${fmt(row.booked)} → 쇼업 ${fmt(row.showup)}`,`확인된 스타터 ${fmt(row.starters)}명 · 부분 확정`,`쇼업률 ${pct(ratio(row.showup,row.booked))}`].join('\n');const lines=[`부킹 ${fmt(row.booked)} → 쇼업 ${fmt(row.showup)} → 스타터 ${fmt(row.starters)}`];const show=ratio(row.showup,row.booked),start=ratio(row.starters,row.showup),teamShow=ratio(r.showup,r.booked),teamStart=ratio(r.starters,r.showup);if(key==='recruitTop'){lines.push(`팀 부킹의 ${pct(ratio(row.booked,r.booked))} · 팀 스타터의 ${pct(ratio(row.starters,r.starters))}`);lines.push(`쇼업률 ${pct(show)} · 쇼업→스타터 ${pct(start)}`);}else{lines.push(`쇼업률 ${pct(show)} (팀 평균 ${pct(teamShow)})`);lines.push(`쇼업→스타터 ${pct(start)} (팀 평균 ${pct(teamStart)})`);}return lines.join('\n');}
function rankWithStories(r,tableHtml){if(r.firstFieldCohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))){const rankings=key=>{const rows=[...r.rows].filter(x=>number(x[key])!=null).sort((a,b)=>b[key]-a[key]);return rows.slice(0,3).map(row=>({...row,rank:rows.findIndex(other=>other[key]===row[key])+1,tied:rows.filter(other=>other[key]===row[key]).length>1}));},max=Math.max(...r.rows.map(x=>x.starter??0)),names=r.rows.filter(x=>x.starter===max).map(x=>x.name).join('·');return `<div class="rank-layout rank-cohort rank-monthly"><div class="rank-table">${tableHtml}</div><div class="count-top-panels">${[['booked','부킹 TOP 3','건'],['showup','쇼업 TOP 3','명']].map(([key,label,unit])=>`<section><h3>${label}</h3>${table(['순위','팀원',key==='booked'?'부킹':'쇼업'],rankings(key).map(row=>`<tr><td>${row.tied?'공동':''}${row.rank}위</td><td><b>${esc(row.name)}</b></td><td>${fmt(row[key])}${unit}</td></tr>`))}</section>`).join('')}</div></div>`;}if(view().part)return tableHtml;const picks=recruitStoryPicks(r);if(!picks.length)return tableHtml;const editable=!readOnly&&!presenting;const txt=(key,field)=>{const v=draft[key]?.[field]||(r.firstFieldCohort&&field==='how'?picks.find(p=>p.key===key)?.how:'');if(v)return `<p data-text="${key}.${field}">${esc(v)}</p>`;return editable?`<p class="rt-empty" data-text="${key}.${field}">${field==='win'?'더블클릭해 성과 포인트를 적어 주세요':'더블클릭해 팀원이 따라 할 수 있는 방법을 적어 주세요'}</p>`:'<p class="rt-empty">작성 예정</p>';};
return `<div class="rank-layout ${r.firstFieldCohort?'rank-cohort':''}"><div class="rank-table">${tableHtml}</div><div class="rt-cards">${picks.map(({key,badge,row,lead})=>`<article class="rt-card"><header><div><span class="rt-badge">${badge}</span><h3>${esc(row.name)}</h3><small>${lead}</small></div></header><div class="rt-body"><section><h4>WIN</h4><p class="rt-auto">${esc(autoWin(key,row,r))}</p></section><section><h4>HOW</h4>${txt(key,'how')}</section></div></article>`).join('')}</div></div>`;}
function recruiting(){const r=M.reportRecruiting(draft);if(r.firstFieldCohort)r.rows.sort((a,b)=>(b.showup??-1)-(a.showup??-1)||(b.booking??-1)-(a.booking??-1));return {...r,rows:r.rows,booked:r.booking,starters:r.starter};}
function recruitCohortNote(cohort){return cohort?`${Number(cohort.month.slice(5))}월 첫필드 ${fmt(cohort.count)}명`:'';}
function renderRecruit(rank=false){const r=recruiting(),rows=view().items||r.rows,cohort=r.firstFieldCohort;if(view().training)return rank?trainingRanks(r,rows,view().training):renderTraining(r,view().training);if(!rank&&cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))){const active=r.rows.filter(row=>row.booked>=1),external=draft.sourceNotes?.salesSnapshot?.confirmed===true?(cohort.externalRecruiters||[]).filter(row=>typeof row.name==='string'&&number(row.starter)!=null):[];return `<div class="recruit-compact-kpis">${[['부킹',r.booked],['쇼업',r.showup],[Number(draft.month.slice(5))+'월 첫필드',cohort.count]].map(([label,value])=>`<section><span>${label}</span><b>${fmt(value)}</b></section>`).join('')}<small>쇼업률 ${pct(ratio(r.showup,r.booked))}</small></div>`+rankWithStories(r,table(['리쿠르터','부킹','쇼업','쇼업률',Number(draft.month.slice(5))+'월 첫필드'],active.map(row=>`<tr><td><b>${esc(row.name)}</b></td><td>${fmt(row.booked)}</td><td>${fmt(row.showup)}</td><td>${pct(ratio(row.showup,row.booked))}</td><td>${fmt(row.starter)}</td></tr>`).concat(external.map(row=>`<tr><td><b>${esc(row.name)}(외부)</b></td><td>—</td><td>—</td><td>—</td><td>${fmt(row.starter)}</td></tr>`)),`<tr><td data-recruiting-caption>${cohort.unattributed>0?'기록 합계':'전체 합계'}</td><td>${fmt(r.booked)}</td><td>${fmt(r.showup)}</td><td>${pct(ratio(r.showup,r.booked))}</td><td>${fmt(r.knownStarter+total(external.map(row=>number(row.starter))))}</td></tr>`))+(draft.sourceNotes?.recruitingCaption?`<p class="table-note recruiting-source-caption" data-recruiting-caption>${esc(M.cleanRecruitingCaption(draft.sourceNotes.recruitingCaption))}</p>`:'');}return rank?(rows.length?rankWithStories(r,table([cohort?'쇼업순 · 팀원':'랭킹 · 팀원','부킹','쇼업',...(cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))?['쇼업률']:[]),cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))?Number(draft.month.slice(5))+'월 첫필드':cohort?'확인된 스타터':'스타터'],rows.map((row,i)=>`<tr><td><span class="role">${(view().part||0)*(cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))?12:9)+i+1}</span> <b>${esc(row.name)}</b></td><td data-num="r:${esc(row.id)}:booking">${fmt(row.booked)}</td><td data-num="r:${esc(row.id)}:showup">${fmt(row.showup)}</td>${cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))?`<td>${row.booked>0?pct(ratio(row.showup,row.booked)):'—'}</td>`:''}<td><b data-num="r:${esc(row.id)}:starter">${fmt(row.starters)}</b></td></tr>`),`<tr><td>${cohort&&r.rows.some(row=>row.starter==null)?'팀 합계 · 스타터 부분 확정':'팀 합계'}</td><td>${fmt(r.booked)}</td><td>${fmt(r.showup)}</td>${cohort&&(draft.month==='2026-10'||M.compactFinancialTables(draft))?'<td>—</td>':''}<td>${fmt(cohort?r.knownStarter:r.starters)}</td></tr>`))+(cohort?`<p class="table-note" data-recruiting-caption>${esc(recruitCohortNote(cohort))}</p>`:''):empty('리쿠르팅 실적을 입력해 주세요.','부킹 · 쇼업 · 스타터를 기록합니다.')):`<div class="funnel">${[['BOOKING',r.booked,'부킹'],['SHOW UP',r.showup,'쇼업'],cohort?[`${Number(cohort.month.slice(5))}월 첫필드`,cohort.count,'첫필드 인원']:['STARTER',r.starters,'스타터']].map(([en,n,ko])=>`<div class="funnel-step"><small>${en}</small><b data-counter>${fmt(n)}</b><p>${ko}</p></div>`).join('')}</div><div class="recruit-conversions"><div><span>부킹 → 쇼업</span><b data-counter>${pct(ratio(r.showup,r.booked))}</b><p>참석으로 이어진 예약 비율</p></div><div><span>쇼업 → 스타터</span><b data-counter>${cohort?'—':pct(ratio(r.starters,r.showup))}</b><p>${cohort?`${Number(cohort.month.slice(5))}월 첫필드에는 이전 달 면접자도 포함됩니다.`:'첫필드로 이어진 참석 비율'}</p></div></div>${cohort?'':`<p class="table-note">개인별 기록은 다음 리쿠르팅 랭킹 페이지에서 확인합니다.${draft.notes?.recruit?' 이어지는 페이지에 회고가 있습니다.':''}</p>`}`;}

function renderQC(){if(view().movement)return trainingFlow(view().training,view().movement);if(draft.month==='2026-10'&&draft.sourceNotes?.salesSnapshot?.confirmed===true||M.compactFinancialTables(draft)){const all=M.reportEvents(draft),ins=all.filter(e=>e.type==='In'),outs=all.filter(e=>!['In','Retain'].includes(e.type)),countIn=ins.length,countOut=outs.length,start=number(draft.qc?.startCount),list=(rows,incoming)=>rows.length?`<ul>${rows.map(e=>`<li><b>${esc(e.name)}</b><span>${esc((incoming?e.owner:e.reason)||'—')}</span></li>`).join('')}</ul>`:'<p class="qc-month-empty">—</p>';return `<section class="qc-month-summary"><div class="qc-month-totals"><div><span>${Number(draft.month.slice(5))}월 IN</span><b>${countIn}<small>명</small></b></div><div><span>${Number(draft.month.slice(5))}월 OUT</span><b>${countOut}<small>명</small></b></div></div><div class="qc-month-lists"><section><h3>입사 명단 <small>상위리더</small></h3>${list(ins,true)}</section><section><h3>퇴사 명단 <small>사유</small></h3>${list(outs,false)}</section></div><p class="qc-month-context">월초 ${fmt(start)}명 · 월말 ${start==null?'—':fmt(start+countIn-countOut)}명</p></section>`;}const hideDate=false;const all=M.reportEvents(draft),events=(view().items||all).filter(event=>M.reportEvents({...draft,events:[event]}).length),ins=all.filter(e=>e.type==='In').length,outs=all.filter(e=>!['In','Retain'].includes(e.type)).length,start=number(draft.qc?.startCount);return `<div class="flow-line"><div ${hideDate?'style="background:#f3f5f7"':''}><small>월초 인원</small><b ${hideDate?'style="font-size:26px;color:#5f7391"':''} data-num="qc:startCount">${fmt(start)}</b></div><span>+</span><div ${hideDate?'style="background:#e8f3ed;border:1px solid #b9d9c6"':''}><small>In</small><b data-num="qc:inCount">${ins}</b></div><span>−</span><div ${hideDate?'style="background:#fff0e9;border:1px solid #e8c8b8"':''}><small>Out</small><b data-num="qc:outCount">${outs}</b></div><span>=</span><div ${hideDate?'style="background:#f3f5f7"':''}><small ${hideDate?'style="color:#5f7391"':''}>월말 인원</small><b ${hideDate?'style="font-size:26px;color:#5f7391"':''}>${start==null?'—':fmt(start+ins-outs)}</b></div></div>`+(events.length?table(hideDate?['팀원','구분','사유 · 후속 액션','상위리더']:['팀원','일자','구분','사유 · 후속 액션','상위리더'],events.map(e=>`<tr><td><b>${esc(e.name)}${e.continuation?' · 계속':''}</b></td>${hideDate?'':`<td><span class="qc-date-label">${esc(e.displayDate||(e.date?shortDate(e.date):'미입력'))}</span></td>`}<td>${tag(e.type,['In','Retain'].includes(e.type)?'green':e.type==='Out · 확인 필요'?'gold':'')}</td><td class="qc-detail">${esc(e.reason||'사유 미입력')}${e.action?`<small>${esc(e.action)}</small>`:''}</td><td>${esc(e.owner||'미지정')}</td></tr>`)):empty('이달의 In · Out 기록이 없습니다.','이탈 사유는 확인된 내용을 Quit · Cut으로 구분해 기록합니다.'));}

function renderStories(type){
  const items=view().items||draft[type]||[],win=type==='wins';
  return items.length?`<div class="story-rows ${win?'win-rows':'challenge-rows'}">${items.map((s,i)=>{
    const f=M.storyContent(draft,view(),s,i),hidden=value=>value.trim()?'':' hidden';
    return `<article class="story-row story-columns-3${f.titleOnly?' story-title-only':''}" data-story-id="${esc(s.id)}"><section class="story-cell story-title-cell"><span class="story-number">${String((view().part||0)*3+i+1).padStart(2,'0')}</span><h3>${esc(f.title)}</h3>${!win?`<p class="story-cause"${f.cause.trim()?'':' data-le-empty'}>${esc(f.cause)}</p><div class="story-row-meta"${hidden(f.meta)}>${esc(f.meta)}</div>`:''}</section><section class="story-cell story-copy"><h4${hidden(f.leftLabel)}>${esc(f.leftLabel)}</h4><p${hidden(f.left)}>${esc(f.left)}</p></section><section class="story-cell story-copy"><h4${hidden(f.rightLabel)}>${esc(f.rightLabel)}</h4><p${hidden(f.right)}>${esc(f.right)}</p>${win&&(s.next||f.next)?`<div class="story-next"${hidden(f.next)}><h4${hidden(f.nextLabel)}>${esc(f.nextLabel)}</h4><p>${esc(f.next)}</p></div>`:''}</section></article>`;
  }).join('')}</div>`:empty(win?'이번 달의 성공을 기록해 주세요.':'개선할 과제와 다음 액션을 기록해 주세요.',win?'제목만 남기거나 필요한 설명을 함께 적을 수 있습니다.':'제목만 남기거나 필요한 설명을 함께 적을 수 있습니다.');
}
function callbackValues(t) {
  const a=M.callbackFigures(t),partial=t.filled>0&&!t.complete;
  const count=a.count==null?'—':fmt(a.count)+'회';
  const rate=a.rate==null?'입력 중':pct(a.rate);
  return {count,rate,rateLabel:partial?a.rateLabel:'팀 전체 제출률',
    line:count+' / '+fmt(a.days)+'일 · '+rate+(partial?' ('+a.label+')':'')};
}

function renderCallbackCalendar(v){
  const summary=M.callbackTeamView(draft,v.part);
  const editable=!readOnly&&!presenting,all=callbackValues(summary);
  const row=r=>{
    const name=esc(r.name);
    const entry=editable?'<input class="field-entry" type="number" inputmode="numeric" min="0" max="'+r.days+'" step="1" data-callback="'+esc(r.id)+'" value="'+(r.submitted??'')+'" aria-label="'+name+' 콜백싯 제출 횟수" '+(r.days>0?'':'disabled')+'>':(r.submitted==null?'':fmt(r.submitted));
    return '<tr><th scope="row">'+name+'</th><td>'+fmt(r.days)+'</td><td class="field-submitted">'+entry+'</td><td class="field-rate">'+(r.rate==null?'':pct(r.rate))+'</td></tr>';
  };
  const team=t=>{
    const name=esc(t.name)+(t.parts>1?' · '+(t.part+1)+'/'+t.parts:'');
    return '<section class="field-group" data-field-team="'+esc(t.key)+'"><h3>'+name+'</h3>'+
      '<p class="field-subtotal">'+callbackValues(t).line+'</p>'+
      '<table aria-label="'+name+' 콜백싯"><thead><tr><th scope="col">팀원</th><th scope="col">대상일</th><th scope="col">제출</th><th scope="col">제출률</th></tr></thead><tbody>'+
      t.rows.map(row).join('')+'</tbody></table></section>';
  };
  const metric=(label,value,key)=>'<div><span'+(key==='rate'?' data-total-label':'')+'>'+label+'</span><b data-total="'+key+'">'+value+'</b></div>';
  return '<section class="field-calendar'+(editable?' field-edit':'')+'" data-private-recap>'+
    '<div class="field-range">'+metric(all.rateLabel,all.rate,'rate')+metric('콜백싯 제출',all.count,'count')+
    metric('콜백싯 대상일',fmt(summary.days)+'일','days')+metric('미입력',summary.missing+'명','missing')+'</div>'+
    '<div class="field-teams">'+summary.columns.flat().map(team).join('')+'</div>'+
    '<p class="field-period">'+M.callbackCalendarRange(draft)+' · 제출률 = 제출 ÷ 대상일</p></section>';
}

// Keep the focused number field mounted, including during multi-digit input on mobile.
function updateCallbackTotals(input) {
  const panel=input.closest('.field-calendar'),key=input.closest('[data-field-team]').dataset.fieldTeam;
  const summary=M.callbackChecklist(draft),group=summary.teams.find(t=>t.key===key);
  const r=group.rows.find(m=>m.id===input.dataset.callback),team=callbackValues(group),all=callbackValues(summary);
  input.closest('tr').querySelector('.field-rate').textContent=r.rate==null?'':pct(r.rate);
  for(const section of panel.querySelectorAll('[data-field-team]')){
    if(section.dataset.fieldTeam===key)section.querySelector('.field-subtotal').textContent=team.line;
  }
  panel.querySelector('[data-total="count"]').textContent=all.count;
  panel.querySelector('[data-total="rate"]').textContent=all.rate;
  panel.querySelector('[data-total="missing"]').textContent=summary.missing+'명';
  panel.querySelector('[data-total-label]').textContent=all.rateLabel;
}
function renderCallback(){
  if(view().calendarCheck)return renderCallbackCalendar(view());
  const s=callbackSummary(),groups=view().items||callbackPages(),editable=!readOnly&&!presenting;
  return `<p class="callback-calendar-range">${esc(M.callbackCalendarRange(draft))} · 달력상 한 달의 실제 필드일 기준 · 대상일은 개인별로 조정할 수 있습니다.</p><div class="kpis">${kpi('팀 전체 제출률',s.missing?'입력 중':pct(s.rate),'총 제출 ÷ 콜백싯 대상일','featured')}${kpi('콜백싯 제출',fmt(s.submitted)+'회','입력된 제출 횟수 합계')}${kpi('제출대상일수',fmt(s.days)+'일','달력 월 전체의 실제 필드일')}${kpi('미입력',s.missing+'명','빈칸과 0회는 다릅니다')}</div><div class="callback-teams">${groups.map(g=>{
    const {name,rows,all}=g,days=all.some(r=>r.days!=null)?total(all.map(r=>r.days)):null,submitted=all.some(r=>r.submitted!=null)?total(all.map(r=>r.submitted)):null,missing=all.filter(r=>r.days==null||r.days>0&&r.submitted==null).length;
    return `<section class="team-callback"><div class="team-callback-header"><div><h3>${esc(name)}${g.totalParts>1?` · ${g.part+1}/${g.totalParts}`:''}</h3><small>${fmt(submitted)}회 / ${fmt(days)}일 · ${missing?'입력 중':pct(ratio(submitted,days))}</small></div><div class="team-gauge">${bar(missing?null:ratio(submitted,days))}<strong>${missing?'입력 중':pct(ratio(submitted,days))}</strong></div></div>${table(['팀원','대상일','제출','제출률'],rows.map(r=>`<tr><td><b>${esc(r.name)}</b>${draft.month==='2026-10'&&draft.sourceNotes?.callbackConfirmedEntries?.[r.id]?.estimated?tag('역산','gold'):''}<span class="role">${esc(r.role||'')}</span></td><td class="callback-days-cell">${editable?`<input class="callback-days-input" type="number" min="0" max="31" step="1" inputmode="numeric" data-callback-days="${esc(r.id)}" value="${r.days??''}" placeholder="미확인" aria-label="${esc(r.name)} 콜백싯 제출대상일수"><small class="callback-days-source">${r.daySource==='manual'?'직접 조정':r.daySource==='automatic'?'자동 집계':'기록 확인 필요'}</small>${r.daySource==='manual'?`<button class="callback-auto-reset" data-action="callback-auto" data-id="${esc(r.id)}" aria-label="${esc(r.name)} 대상일 자동 집계로 되돌리기">자동</button>`:''}`:`<b>${r.days==null?'미확인':r.days+'일'}</b><small class="callback-days-source">${r.daySource==='manual'?'직접 조정':'달력 월 기준'}</small>`}</td><td><input class="callback-input" type="number" min="0" max="${r.days??''}" step="1" inputmode="numeric" data-callback="${esc(r.id)}" value="${r.submitted??''}" placeholder="미입력" aria-label="${esc(r.name)} 콜백싯 제출 횟수" ${readOnly||presenting||r.days==null?'disabled':''}></td><td><div class="callback-output">${bar(r.submitted==null?null:r.rate)}<b>${r.days==null?'대상일 미확인':!r.days?'해당 없음':r.submitted==null?'미입력':pct(r.rate)}</b></div></td></tr>`))}</section>`;
  }).join('')||empty('필드 기록이 있는 팀원이 없습니다.','워크북 수치를 불러오면 팀별 제출률을 입력할 수 있습니다.','refresh')}</div><p class="table-note">제출률 = 제출 횟수 ÷ 제출대상일수 · 기본값은 ${esc(M.callbackCalendarRange(draft))}의 실제 필드일 · 직접 조정한 대상일은 동기화 후에도 유지됩니다.${s.missing?' · 제출 횟수는 확인된 기록을 직접 입력해 주세요.':''}</p>`;
}

function goalLines(value){return String(value||'').split(/\n+/).map(x=>x.trim()).filter(Boolean);}
function januaryGoals(rows){
  return '<div class="jan-plan"><div class="jan-circle" role="img" aria-label="1월 핵심 전략. 생산성, 리쿠르팅, 트레이닝"><strong>1월<br>핵심 전략</strong><span>생산성</span><span>리쿠르팅</span><span>트레이닝</span></div><div class="jan-rows">'+rows.map(([key,main,detail])=>'<section><b>'+esc(key)+'</b><div><strong>'+esc(main)+'</strong><small>'+esc(detail)+'</small></div></section>').join('')+'</div></div>';
}
function renderGoals(){if(view().januaryPlan)return januaryGoals(view().januaryPlan);if(view().january){const jan=nextJanuary();if(jan)return jan}const g=draft.goals||{},tracks=[];for(const x of draft.learning||[]){const key=x.track||'LEARNING';let t=tracks.find(t=>t.key===key);if(!t)tracks.push(t={key,items:[]});t.items.push(x);}const lines=(v,cls='')=>goalLines(v).map(l=>`<p${cls?` class="${cls}"`:''}>${esc(l)}</p>`).join('')||'<p>미입력</p>';return `<div class="learning-goals goal-v2 ${draft.month==='2026-10'?'goal-october':''}"><div class="goal-targets goal-targets-dark">${[[g.sales==null?'—':fmt(g.sales)+'+','세일즈 · PCS','sales'],[g.income==null?'—':fmt(g.income),draft.month==='2026-10'?'목표 실인컴 · 원':'목표 인컴 · 원','income'],[g.headcount==null?'—':fmt(g.headcount)+'명','스코어링 HC','headcount']].map(([value,label,key])=>`<section><strong data-counter data-num="g:${key}">${esc(value)}</strong><span>${esc(label)}</span></section>`).join('')}</div><div class="goal-columns"><section><h3>GOAL</h3>${lines(g.focus,'goal-strong')}</section><section><h3>ACTION</h3>${lines(g.actions)}</section><section><h3>LEARNING PLAN</h3>${tracks.map(t=>`<div class="goal-track"><b>${esc(t.key)}</b>${t.items.map(x=>`<p>${esc(x.title)}</p>${x.action?`<p>${esc(x.action)}</p>`:''}`).join('')}</div>`).join('')||'<p>미입력</p>'}</section></div>${g.reward?`<div class="goal-reward"><b>REWARD</b><span>${esc(g.reward)}</span></div>`:''}</div>`;}
function renderLearning(){const items=view().items||[];return items.length?`<div class="learn-lanes">${items.map(x=>`<section class="learn-lane"><div class="learn-labels">${tag(x.track)}${tag(x.period,x.period==='다음달 계획'?'green':'')}</div><article class="learn-item"><h3>${esc(x.title||'학습 기록')}${x.continuation?' · 계속':''}</h3><p>${esc(x.action||'실행 내용 미입력')}</p>${x.result?`<div class="learning-result"><small>배운 점 · 기대 결과</small><p>${esc(x.result)}</p></div>`:''}<footer>${esc([x.owner,x.due,x.status].filter(Boolean).join(' · ')||'담당자 · 일정 미입력')}</footer></article></section>`).join('')}</div>`:empty('학습과 다음 달 계획을 기록해 주세요.','IC · 트레이너 · 네트워킹 분야에서 회고와 계획을 각각 남깁니다.');}

const abilities=[['relate','릴레이트'],['booth','부스 컨트롤'],['pitch','피치 능력'],['objection','오브젝션 대응력'],['agreement','약정서 숙련도']];
function icMembers(){if(Array.isArray(draft.currentICMembers)){const seen=new Set(),list=draft.currentICMembers.filter(m=>!M.isPresentationExcluded(draft,m)&&m?.id&&!seen.has(m.id)&&!m.planned&&/\bIC\b/i.test(m.role||'')&&(seen.add(m.id),true)).map(m=>({...m,currentTree:true,firstFive:m.firstFive?.length?m.firstFive:draft.icEvidence?.[m.id]?.firstFive||[]})),order=Array.isArray(draft.icOrder)?draft.icOrder:[];return order.length?order.map(id=>list.find(m=>m.id===id)).filter(Boolean):list;}const people=new Map(allPeople().map(m=>[m.id,m])),selected=new Map();for(const node of draft.tree||[]){if(!node.planned&&/\bIC\b/i.test(node.role||'')){const p=people.get(node.id)||{},evidence=draft.icEvidence?.[node.id];selected.set(node.id,{...p,...node,...(p.teamManual?{team:p.team,teamManual:true}:{}),firstFive:p.firstFive?.length?p.firstFive:evidence?.firstFive||[],join:p.join||evidence?.join||'',currentTree:true});}}for(const id of Object.keys(draft.icPlans||{})){const person=people.get(id);if(person&&!selected.has(id)){const evidence=draft.icEvidence?.[id];selected.set(id,{...person,firstFive:person.firstFive?.length?person.firstFive:evidence?.firstFive||[],join:person.join||evidence?.join||'',currentTree:false});}}const list=M.inheritTeams([...selected.values()].filter(member=>!M.isPresentationExcluded(draft,member)),draft.tree||[]),order=Array.isArray(draft.icOrder)?draft.icOrder:[];return order.length?order.map(id=>list.find(p=>p.id===id)).filter(Boolean):list;}

function renderIC(){const m=view().items?.[0];if(!m)return empty('IC 성장 플랜을 준비해 주세요.','현재 팀 트리의 IC 또는 명시적으로 선택한 팀원의 성장 플랜을 보여줍니다.');const p=draft.icPlans?.[m.id]||{},days=(p.firstDays?.length?p.firstDays.map(sales=>({date:'',sales})):m.firstFive||[]).slice(0,5),known=days.filter(d=>number(d.sales)!=null),sales=known.length?total(known.map(d=>d.sales)):null,avg=known.length?sales/known.length:null,people=icMembers(),index=people.findIndex(p=>p.id===m.id),monthly=(draft.members||[]).find(x=>x.id===m.id);return `<div class="ic-stage"><section class="ic-character-panel"><div class="ic-identity"><span class="eyebrow">${m.asOf?'현재 IC · '+esc(m.asOf.replaceAll('-','.')):m.currentTree?'CURRENT TEAM · IC':'PERSONAL GROWTH PLAN'}</span><h2>${esc(m.name)}</h2><p>${esc(m.team||'팀 미지정')} · ${esc(m.role||'역할 미확인')}</p><span class="tag">평가 기록 ${abilities.filter(([key])=>number(p[key])!=null).length} / 5</span></div><div class="ic-first-days"><h4>실제 첫 5일 기록</h4><div class="five-days">${Array.from({length:5},(_,i)=>`<div title="${esc(days[i]?.date||'날짜별 자료 미확인')}"><small>D${i+1}</small><time>${esc(days[i]?.date?.slice(5)||'—')}</time><b data-num="ic:${esc(m.id)}:d:${i}">${fmt(days[i]?.sales)}</b></div>`).join('')}</div></div><div class="ic-evidence"><div><span>첫 5일 확인 성과</span><b><span data-counter>${fmt(sales)}</span><small>건</small></b></div><div><span>확인 일수 AVG</span><b data-counter>${avgFmt(avg)}</b></div><p>확인 ${known.length} / 5일 · ${known.length?(known.every(d=>d.date)?`${esc(known[0].date)} ~ ${esc(known.at(-1).date)}`:'일자 미기재'):'날짜별 자료 미확인'}</p>${monthly?`<p>${esc(monthName())} 월간 세일즈 ${fmt(metrics(monthly).sales)}건 · 필드 ${fmt(monthly.days)}일</p>`:''}</div></section><section class="ic-stats-panel"><div class="ic-stats-heading"><div><span class="eyebrow">GROWTH ABILITIES</span><h3>다섯 가지 역량</h3></div><span class="ability-scale">${p.scoreScale===100?'직접 평가 · 0–100':p.scoreScale===10?'직접 평가 · 0–10':p.scorePercent?'직접 평가 · 0–100%':'직접 평가 · 0–5'}</span></div><div class="ability-list">${abilities.map(([key,label])=>`<div class="ability"><span>${label}${key==='pitch'?'<small>Tone of Voice · Body Language</small>':''}</span>${bar(p[key],5)}<b data-num="ic:${esc(m.id)}:a:${key}">${p[key]==null?'평가 대기':p.scoreScale===100?fmt(p[key]*20)+'/100':p.scoreScale===10?fmt(p[key]*2)+'/10':p.scorePercent?fmt(p[key]*20)+'%':fmt(p[key],2)+'/5'}</b></div>`).join('')}</div><div class="ic-focus"><b>집중 역량</b><p>${esc(p.focus||'아직 설정하지 않았습니다.')}</p></div><div class="ic-plan-days">${[1,2,3].map(n=>`<div><b>DAY ${n}</b><p>${esc(p['day'+n]?.length>70?'상세 계획은 이어지는 페이지에서 확인합니다.':p['day'+n]||'계획 미입력')}</p></div>`).join('')}</div></section></div><div class="ic-pagination"><button data-action="ic-prev" ${index<=0?'disabled':''} aria-label="이전 팀원">←</button><span>${index+1} / ${people.length} · ${esc(m.name)}</span><button data-action="ic-next" ${index>=people.length-1?'disabled':''} aria-label="다음 팀원">→</button>${!readOnly&&!presenting?`<button data-action="ic-plan" data-id="${esc(m.id)}">역량 · 계획 편집</button>`:''}</div>`;}

function displayTree(){return (Array.isArray(draft.currentTree)?draft.currentTree:(draft.tree||[])).filter(member=>!M.isPresentationExcluded(draft,member));}
function editableTreeKey(){return view()?.id==='tree'&&Array.isArray(draft.currentTree)?'currentTree':'tree';}
function renderTree(){if(!view().treeRows)return renderTreeDiagram();const items=view().items||[],tree=displayTree();return `<div class="tree-head"><p class="tree-legend">이달의 팀 관계 · 리더 연결을 함께 표시합니다.</p>${!readOnly&&!presenting?'<button data-action="tree-add">＋ 팀원 추가</button>':''}</div>`+table(['팀원','역할','연결된 리더','팀','구분'],items.map(n=>`<tr><td><b>${esc(n.name)}</b></td><td>${esc(n.role||'')}</td><td>${esc(tree.find(p=>p.id===n.parent)?.name||'최상위')}</td><td>${esc(n.team||'미지정')}</td><td>${tag(n.planned?'추가 예정':'기존 팀원',n.planned?'gold':'')}</td></tr>`));}
function treeGroups(){const nodes=(draft.tree||[]).filter(member=>!M.isPresentationExcluded(draft,member)),ids=new Set(nodes.map(n=>n.id));return nodes.filter(n=>nodes.some(c=>c.parent===n.id)||!n.parent||!ids.has(n.parent)).flatMap(leader=>{const children=nodes.filter(n=>n.parent===leader.id),sets=batches(children,4);return sets.map((children,part)=>({leader,children,part,parts:sets.length}));});}
function promotionRoleSummary(nodes){if(draft.month!=='2026-10'||view().id!=='promotion')return '';const active=nodes.filter(n=>!n.removed&&!n.deleted&&!['deleted','removed'].includes(String(n.status||'').toLowerCase())),counts=Object.fromEntries(['OP','AOP','TL','LR','IC'].map(r=>[r,0]));let unknown=0;for(const n of active){const role=String(n.targetRole||n.role||'').trim().toUpperCase();if(Object.hasOwn(counts,role))counts[role]++;else unknown++;}return `<section class="promotion-role-summary" aria-label="프로모션 목표 인원"><dl>${Object.entries(counts).map(([r,c])=>`<div><dt>${r}</dt><dd>${c}명</dd></div>`).join('')}${unknown?`<div><dt>미확인</dt><dd>${unknown}명</dd></div>`:''}<div class="promotion-role-total"><dt>Team H/C</dt><dd>${active.length}명</dd></div></dl></section>`;}
function renderTreeDiagram(){const nodes=(view().items||displayTree()).filter(member=>!M.isPresentationExcluded(draft,member)),byId=new Map(nodes.map(n=>[n.id,n])),editable=!readOnly&&!presenting;if(!nodes.length)return empty('저장된 팀 관계가 없습니다.','워크북 원본과 비교한 뒤 이달의 팀 트리에 적용해 주세요.');const children=id=>nodes.filter(n=>n.parent===id),roots=nodes.filter(n=>!n.parent||!byId.has(n.parent)),rendered=new Set();const weight=(node,seen=new Set())=>{if(seen.has(node.id))return 1;const next=new Set(seen).add(node.id),kids=children(node.id).filter(n=>!next.has(n.id));return kids.length?total(kids.map(n=>weight(n,next))):1;};const teamColors={'fuse':'#1f62dc','young wave':'#23866f','lumo in':'#7a52b8'},branchColors=new Map();roots.forEach(root=>children(root.id).forEach((first,i)=>{const color=teamColors[String(first.team||'').trim().toLowerCase()]||(children(first.id).length?['#1f62dc','#23866f','#7a52b8'][i%3]:'#4a6690');const paint=node=>{if(branchColors.has(node.id))return;branchColors.set(node.id,color);children(node.id).forEach(paint);};paint(first);}));const branch=(node,depth)=>{if(rendered.has(node.id))return '';rendered.add(node.id);const parent=byId.get(node.parent),kids=children(node.id).filter(n=>!rendered.has(n.id));return `<li class="org-branch ${node.planned?'planned':''}" data-node-id="${esc(node.id)}" data-parent-id="${esc(node.parent||'')}" style="--branch-weight:${weight(node)};--org-accent:${branchColors.get(node.id)||'#243d61'}"><div class="org-person ${node.planned?'planned':''}" data-depth="${depth}"><span class="org-depth-label">${depth===0?'최상위':depth+'단계'}</span>${(()=>{const promo=view().id==='promotion',role=node.planned?'':promo&&node.targetRole?node.targetRole+(node.targetGoal?' 목표':''):(node.role||''),inline=!node.planned&&(!promo||depth<=1);return `<h3>${esc(node.name)}${inline&&role?` <b class="org-role-inline">${esc(role)}</b>`:''}</h3>${node.planned?'<small>추가 예정</small>':!inline&&role?`<small>${esc(role)}</small>`:''}${depth<=1&&node.team?`<p class="org-team">${esc(node.team)}</p>`:''}`;})()}${editable?`<div class="org-actions"><button data-action="tree-edit" data-id="${esc(node.id)}" aria-label="${esc(node.name)} 연결 편집">연결</button><button data-action="tree-add" data-id="${esc(node.id)}" aria-label="${esc(node.name)} 아래 팀원 추가">＋</button></div>`:''}</div>${kids.length?`<ul class="org-level" aria-label="${esc(node.name)} 직속 구성원">${kids.map(n=>branch(n,depth+1)).join('')}</ul>`:''}</li>`;};let content=roots.map(n=>branch(n,0)).join('');content+=nodes.filter(n=>!rendered.has(n.id)).map(n=>branch(n,0)).join('');return `<div class="tree-board"><div class="tree-summary deck-summary">${view().id==='promotion'?'':`<p>${Array.isArray(draft.currentTree)?String(draft.currentTreeSource?.asOf||'현재').replaceAll('-','.'):(draft.treeSource?.asOf?Number(draft.treeSource.asOf.slice(5,7))+'월':nextMonthNumber()+'월')} 현재 · ${nodes.filter(n=>!n.planned).length}명</p>`}${view().id==='promotion'&&draft.promotionNote?`<p class="promotion-note">${esc(draft.promotionNote)}</p>`:''}${editable?'<button data-action="tree-add">＋ 팀원 추가</button>':''}</div><div class="org-hierarchy org-deck ${nodes.length>14?'org-expanded':''}"><ul class="org-level">${content}</ul></div>${promotionRoleSummary(nodes)}</div>`;}
function renderPromotion(){if(view().kind==='tree')return renderTreeDiagram();const rows=(view().items||draft.promotions||[]).filter(member=>!M.isPresentationExcluded(draft,member));return rows.length?`<div class="promotion-grid">${rows.map(p=>{const m=(draft.members||[]).find(m=>m.id===p.memberId)||(draft.roster||[]).find(m=>m.id===p.memberId);return `<article class="promotion"><div class="promotion-top"><div class="avatar" aria-hidden="true">↗</div><div><span class="eyebrow">NEXT ROLE</span><h3>${esc(m?.name||p.name||'팀원 확인 필요')}</h3><div class="promotion-path">${esc(m?.role||'현재 역할 미확인')} → ${esc(p.targetRole||'목표 역할 미입력')}</div></div></div><div class="promotion-body"><p>${esc(p.action||'준비 액션을 기록해 주세요.')}</p><div class="checklist">${(p.checks||[]).map(c=>`<div class="check-row"><span class="check-dot ${c.done?'done':''}" aria-label="${c.done?'완료':'미완료'}">${c.done?'✓':''}</span><span>${esc(c.text)}</span></div>`).join('')}</div><div class="story-meta">${tag(p.due||'기한 미정')}${tag(p.status||'계획','green')}</div></div></article>`;}).join('')}</div>`:empty('승진 계획을 추가해 주세요.','실제 팀원을 선택하고 목표 역할 · 기한 · 준비 체크리스트를 기록합니다.');}
function renderUpcomingSchedule(){const rows=[...(draft.notes?.upcomingSchedule||[])].sort((a,b)=>String(a.date).localeCompare(String(b.date)));let group='';return `<div class="upcoming-schedule">${rows.map(r=>{const month=String(r.date||'').slice(0,7),heading=month!==group?`<h2>${esc(month.replace('-','년 '))}월</h2>`:'';group=month;return `${heading}<article><time datetime="${esc(r.date)}"><b>${esc(String(r.date||'').slice(8))}</b>${r.time?`<span>${esc(r.time)}</span>`:''}</time><h3>${esc(r.title||'')}</h3></article>`;}).join('')}</div>`;}
function renderOwnerFeedback(){const f=draft.notes?.ownerFeedback||{};return `<div class="owner-feedback"><section class="owner-feedback-question"><span>${esc(f.ownerName||'Owner')} · 질문</span><p>${esc(f.question||'')}</p></section><section><span>임재영 · 답변</span><p>${esc(f.answer||'')}</p></section><section class="owner-feedback-advice"><span>${esc(f.ownerName||'Owner')} · 조언</span><p>${esc(f.advice||'')}</p></section><section class="owner-feedback-key"><span>핵심</span><p>${esc(f.keyTakeaway||'')}</p></section></div>`;}
function renderOverview(){if(view().yearClose)return closingReview();const t=totals(),r=recruiting(),cb=callbackSummary(),g=draft.goals||{};return `<div class="overview-hero"><div><span class="eyebrow">${esc(monthName())} · ${esc(draft.teamName||'Presence')}</span><h2>${Number(month.slice(5))}월 팀 성과 요약</h2><p>${esc(draft.headline||(draft.wins||[])[0]?.title||'이달의 성과와 배움을 기록해 주세요.')}</p></div><div class="hero-score"><span>TEAM SALES</span><b data-counter>${fmt(t.sales)}</b></div></div><div class="overview-grid">${[['AVG',avgFmt(t.avg),'필드 '+fmt(t.days)+'일'],[t.incomeComplete===false?'확인된 인컴':'TEAM INCOME',money(t.incomeComplete===false?knownIncome():t.income),t.incomeComplete===false?'입력된 주차 합계':'입력 급여 주차 합계'],[privateRecap()?'리젝 손실률':'REJECTION',pct(t.rate),privateRecap()?(t.rate==null?'':`손실 ${fmt(t.reject)}건 ÷ ${t.hourlyCount?'성과제':'정산 실적'} ${fmt(t.rejectSales)}건`):'리섭 차감 후 기준'],view().training?['신입 스타터',fmt(view().training.total)+'명',[view().training.fields.length?'첫 필드 '+view().training.fields.length+'명':'상위리더 '+view().training.leaders.length+'명',view().training.retained.length?'현재 잔류 '+view().training.retained.length+'명':''].filter(Boolean).join(' · ')]:[r.firstFieldCohort?'첫필드 인원':'RECRUITING',fmt(r.firstFieldCohort?r.firstFieldCohort.count:r.starters)+'명',r.firstFieldCohort?recruitCohortNote(r.firstFieldCohort):`부킹 ${fmt(r.booked)} · 쇼업 ${fmt(r.showup)}`],['CALLBACK',cb.missing?'입력 중':pct(cb.rate),`${cb.missing?'—':fmt(cb.submitted)}회 / ${fmt(cb.days)}일 · 미입력 ${cb.missing}명`],['LEARNING',(draft.learning||[]).length+'개','회고와 다음 달 계획']].map(([title,note,sub])=>`<div class="overview-tile"><h3>${title}</h3><b data-counter>${esc(note)}</b><p${title==='첫필드 인원'?' data-recruiting-caption':''}>${esc(sub)}</p></div>`).join('')}</div><div class="goal-ribbon"><b>${nextMonthName()}<br>NEXT GOAL</b><div><p>${esc([g.sales!=null&&g.sales!==''&&'세일즈 '+fmt(g.sales)+'+',g.income&&'인컴 '+money(g.income),g.avg!=null&&g.avg!==''&&'AVG '+avgFmt(g.avg),g.recruit!=null&&g.recruit!==''&&'스타터 '+fmt(g.recruit)+'명',g.callback!=null&&g.callback!==''&&'콜백 '+fmt(g.callback,1)+'%'].filter(Boolean).join(' · ')||'다음 달 목표를 입력해 주세요.')}</p>${g.focus||g.actions?'':'<p class="goal-next-note">다음 달 집중 과제를 기록해 주세요.</p>'}</div></div>`;}

const renderers={cover:renderCover,contents:renderContents,sales:renderSales,rejectionTrend:renderRejectionTrend,weekly:renderWeekly,income:renderIncome,recruit:()=>renderRecruit(),rank:()=>renderRecruit(true),qc:renderQC,wins:()=>renderStories('wins'),challenges:()=>renderStories('challenges'),callback:renderCallback,learning:renderLearning,ic:renderIC,tree:renderTree,promotion:renderPromotion,overview:renderOverview,ownerFeedback:renderOwnerFeedback,upcomingSchedule:renderUpcomingSchedule};

// Background reads should never restart entrance animations, reset focus or scroll the rails.
const markupCache=new WeakMap();
function paintMarkup(el,html){
  if(markupCache.get(el)===html&&el.firstChild)return;
  el.innerHTML=html;
  markupCache.set(el,html);
}
let slidePaint=null;
function paintRecapSlide(v,html){
  const host=$('#canvas');
  const key=[month,v.key,readOnly,presenting,editing].join('|');
  const layout=JSON.stringify(draft?.layout?.[layoutKey(v.key)]||null);
  const same=slidePaint?.key===key && slidePaint.el===host.firstElementChild;
  if(same && !editing && slidePaint.html===html && slidePaint.layout===layout) return false;
  host.innerHTML=html;
  const el=host.firstElementChild;
  slidePaint={key,html,layout,el};
  if(same){el.classList.remove('slide-enter');el.classList.add('recap-refresh');}
  applyLayout();
  if(!same)animateSlide();else ++motionGeneration;
  requestAnimationFrame(annotateTableOverflow);
  return true;
}
function renderCanvas(){if(!draft){keepAnnualView(null);return}rebuildViews();syncOwnerCanvas(view());leBar?.remove();leBar=null;leSel=null;const v=view(),intro=v.c<0,isSales=v.id==='sales'&&!v.kind,kicker=isSales?'팀원 성과':intro?(v.id==='cover'?'MONTHLY TEAM RECAP':'CONTENTS'):chapterKicker(v),title=v.kind==='note'?v.noteTitle:privateRecap()&&v.id==='rejectionTrend'?'3개월 리젝 손실률 추이':v.title,subtitle=v.storyReview||v.calendarCheck?'':isSales?salesSubtitle():desc[v.id]||'';const retained=keepAnnualView(v);
if(v.id==='annual'){
  if(!retained){
    $('#canvas').innerHTML=`<article class="slide annual-surface" data-view="annual" data-page-kind="${v.kind}" aria-label="${esc(title)}"></article>`;
    mountPlanView(v);
  }
}else if(!paintRecapSlide(v,`<article class="slide slide-enter ${v.calendarCheck?'callback-check':''} ${v.storyReview?'year-stories':''} ${subtitle?'has-subtitle':'no-subtitle'}" data-view="${v.id}" data-page-kind="${v.kind||'main'}" aria-label="${esc(title)}"><span class="recap-brand-mark" role="img" aria-label="Presence"><img src="assets/recap-keynote/presence-brand-original.png" alt=""></span>${v.id==='cover'?'':`<header class="slide-head"><div><span class="slide-kicker">${kicker}</span><h1>${esc(title)}${v.parts>1?`<span class="continued-badge">${v.part+1} / ${v.parts}</span>`:''}</h1>${subtitle?`<p class="slide-sub">${esc(subtitle)}</p>`:''}</div></header>`}<div class="slide-content">${v.kind==='goals'?renderGoals():v.kind==='note'?renderNote():renderers[v.id]()}</div><footer class="slide-foot">${v.id==='cover'?`<span class="cover-byline">Presence · ${esc(M.leaderLabel(draft))}</span><span>${String(page+1).padStart(2,'0')} / ${views.length}</span>`:isSales?`<span>${String(page+1).padStart(2,'0')} / ${views.length}</span>`:`<span>${esc(draft.teamName||'Presence')} · ${esc(monthName())}${draft.leader?' · '+esc(draft.leader):''}</span><span>${['income','weekly','overview'].includes(v.id)?(privateRecap()?'손실 건수 = 리젝 − 리섭 · ':'리젝은 리섭 차감 후 기준 · '):''}${String(page+1).padStart(2,'0')} / ${views.length}</span>`}</footer></article>`))return;$('#pageCount').textContent=`${String(page+1).padStart(2,'0')} / ${views.length} · ${title}`;$('#presentCount').textContent=`${page+1} / ${views.length}`;document.querySelectorAll('[data-action="prev"]').forEach(b=>b.disabled=page<=0);document.querySelectorAll('[data-action="next"]').forEach(b=>b.disabled=page>=views.length-1);schedulePresentationFit();}
function render(){if(!draft)return;const editList=$('[data-action="training"]');if(editList)editList.hidden=readOnly||!privateRecap();rebuildViews();const v=view();$('#month').value=month;if($('#editorLink'))$('#editorLink').href=`recap-keynote.html?month=${encodeURIComponent(month)}${v.id==='callback'?'#callback':''}`;$('#docName').textContent=`${monthName()} · ${draft.teamName||'Team'} Recap${isShare?'':readOnly?' · 열람':' · 작성 및 저장'}`;paintMarkup($('#chapters'),`<div class="rail-intro"><button class="chapter ${v.id==='cover'?'active':''}" data-action="page" data-index="0"><span class="no">↗</span><span><b>표지</b><small>OPENING</small></span></button><button class="chapter ${v.id==='contents'?'active':''}" data-action="page" data-index="1"><span class="no">☷</span><span><b>목차</b><small>CONTENTS</small></span></button></div>`+chapterSequence().map(({en,ko,c:i},order)=>`<button class="chapter ${i===v.c?'active':''}" data-action="chapter" data-index="${i}" ${i===v.c?'aria-current="page"':''}><span class="no">${String(order+1).padStart(2,'0')}</span><span><b>${ko}</b><small>${en}</small></span></button>`).join(''));$('#chapterLabel').textContent=v.c<0?'TEAM RECAP · OPENING':chapterKicker(v);const tabs=v.c===8&&(draft.notes?.ownerFeedback||draft.notes?.upcomingSchedule?.length)?[...(draft.notes?.upcomingSchedule?.length?[{id:'upcomingSchedule',title:'앞으로의 일정'}]:[]),...(draft.notes?.ownerFeedback?[{id:'ownerFeedback',title:'리캡 피드백'}]:[]),...baseViews.filter(x=>x.c===8)]:v.c<0?INTRO:baseViews.flatMap(x=>x.id==='sales'&&M.rejectionTrend(draft)?[x,{id:'rejectionTrend',c:0,title:'3개월 리젝 추이'}]:[x]).filter(x=>x.c===v.c&&!(x.id==='rank'&&(draft.month==='2026-10'&&draft.sourceNotes?.salesSnapshot?.confirmed===true||M.compactFinancialTables(draft)&&M.recruitingSummary(draft.recruiting).firstFieldCohort)));paintMarkup($('#subnav'),ownerNavigation(v,tabs));renderCanvas();renderEditor();renderNotice();status();document.querySelectorAll('[data-action="save"],[data-action="edit"],[data-action="publish"],[data-action="refresh"],[data-action="pay-basis"],[data-action="import"]').forEach(b=>b.disabled=readOnly);}

function renderNotice(){if(isShare){$('#notice').hidden=true;return;}const entries=[...noticeMessages];if(readOnly)entries.unshift(params.has('published')?'게시된 발표본을 열람하고 있습니다.':(draft?.liveSource?'워크북 원본을 자동 반영한 월별 리캡입니다.':'저장된 리캡을 열람하고 있습니다.'));$('#notice').hidden=!entries.length;paintMarkup($('#notice'),entries.map(esc).join('<br>')+(readOnly&&!isPublishedReader&&user?.uid==='admin'?'<button data-action="open-draft">작성 및 저장으로</button>':''));}
function status(message){$('#saveStatus').textContent=message||(readOnly?(params.has('published')?'게시된 발표본':(draft?.liveSource?'워크북 자동 반영 · 열람 전용':'저장된 리캡 · 열람 전용')):saving?'클라우드에 저장 중…':dirty?'수정됨 · 이 기기에 임시 보관':!draft?.revision?'워크북으로 불러온 새 리캡 · 아직 저장하지 않았습니다.':'클라우드 저장본 · '+(draft?.updatedAt?new Date(draft.updatedAt).toLocaleString('ko-KR',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}):'저장 전'));}
function toast(message){$('#toast').textContent=message;$('#toast').classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('on'),4500);}
function changed(){if(readOnly)return;dirty=true;changeVersion++;draft.updatedAt=Date.now();try{localStorage.setItem(backupKey(),JSON.stringify({draft,at:Date.now(),baseRevision:draft.revision||0}));}catch{status('수정됨 · 기기 임시 저장 실패, 클라우드에 저장해 주세요');}status();}
function bindField(path,label,type='textarea',help=''){const value=path.split('.').reduce((o,k)=>o?.[k],draft);return `<label>${esc(label)}${type==='textarea'?`<textarea data-bind="${path}">${esc(value||'')}</textarea>`:`<input data-bind="${path}" type="${type}" value="${esc(value??'')}" ${type==='number'?'min="0" step="any"':''}>`}${help?`<small class="mini">${esc(help)}</small>`:''}</label>`;}
function editorList(type,title,caption){const rows=records(type).filter(member=>!['promotions','recruiting'].includes(type)||!M.isPresentationExcluded(draft,member));return `<section class="editor-section"><h3>${title}</h3><div class="stack">${rows.map((r,i)=>`<div class="editor-list"><button data-action="edit-record" data-kind="${type}" data-id="${esc(r.id)}">${esc(caption?.(r)||r.title||r.name||`${title} ${i+1}`)}${['wins','challenges'].includes(type)&&M.storyContent(draft,{id:type,key:type+':main:'+Math.floor(i/3)},r,i%3).titleOnly?' · ＋ 설명 추가':''}</button><button data-action="delete-record" data-kind="${type}" data-id="${esc(r.id)}" aria-label="${esc(r.title||r.name||title)} 삭제">×</button></div>`).join('')}</div><button class="primary" data-action="add-record" data-kind="${type}">＋ ${title} 추가</button></section>`;}
function renderEditor(){if(!draft||readOnly)return;const type=view().id;let content=`<section class="editor-section"><h3>리캡 문서</h3>${bindField('teamName','팀 이름','text')}${bindField('leader','작성자 · 리더','text')}${bindField('headline','이달의 한 문장','text')}<p class="mini">변경 내용은 이 기기에 임시 보관됩니다. 상단 저장으로 클라우드에 저장하세요.</p></section>`;
  if(['sales','weekly','income'].includes(type))content+=`<section class="editor-section"><h3>워크북 수치</h3><p class="mini">세일즈 · 필드 · 급여 · 리젝 수치는 워크북을 기준으로 불러옵니다.</p><button data-action="refresh">워크북 수치 새로 불러오기</button>${bindField('notes.sales','세일즈 회고')}</section>`;
  if(['recruit','rank'].includes(type))content+=editorList('recruiting','리쿠르팅 실적')+`<section class="editor-section"><h3>리쿠르팅 Win & How</h3>${recruitStoryPicks(recruiting()).map(({key,badge,row})=>`<p class="mini"><b>${esc(badge)} · ${esc(row.name)}</b> · WIN은 수치로 자동 작성돼요</p>${bindField(key+'.how','HOW · 팀원이 따라 할 방법')}`).join('')}</section><section class="editor-section">${bindField('notes.recruit','리쿠르팅 회고')}</section>`;
  if(type==='qc')content+=`<section class="editor-section">${bindField('qc.startCount','월초 인원','number')}${bindField('qc.inCount','In 집계','number')}${bindField('qc.outCount','Out 집계','number')}${bindField('qc.retentionWin','유지에 도움이 된 WIN')}${bindField('qc.trainingHow','교육 · 유지 활동 HOW')}</section>`+editorList('events','In · Out 기록');
  if(type==='wins')content+=editorList('wins','성과');
  if(type==='challenges')content+=editorList('challenges','개선 액션');
  if(type==='callback')content+=`<section class="editor-section"><h3>콜백싯 입력 · 대상일 조정</h3><p class="mini">${view().calendarCheck?'팀 트리의 TL 이상 리더별로 집계합니다. 팀원을 누르면 대상일을 조정할 수 있습니다.':'해당 월의 실제 필드일을 자동으로 셉니다. 팀원을 누르면 대상일을 조정할 수 있습니다.'}</p>${(view().calendarCheck?M.callbackChecklist(draft).teams.flatMap(t=>t.rows):M.callbackMembers(draft)).map(m=>`<button data-action="member-team" data-id="${esc(m.id)}">${esc(m.name)} · ${esc(m.team||'팀 미지정')}</button>`).join('')}</section>`;
  if(type==='learning')content+=editorList('learning','학습 · 실행 계획',r=>`${r.track} · ${r.title||r.period}`);
  if(type==='ic')content+=`<section class="editor-section"><h3>IC 성장 플랜</h3>${icMembers().map(m=>`<button data-action="ic-plan" data-id="${esc(m.id)}">${esc(m.name)} · 역량 & 3일 플랜</button>`).join('')}<button class="primary" data-action="ic-plan">＋ 팀원 성장 플랜</button><p class="mini">5개 역량을 각각 0~5로 평가합니다. 빈칸은 미평가로 유지합니다. 첫 5일 실적은 실제 날짜별 자료가 있는 경우에만 표시됩니다.</p></section>`;
  if(type==='tree')content+=`<section class="editor-section"><h3>이달의 팀 트리</h3><button class="primary" data-action="tree-add">＋ 팀원 추가</button>${(draft.tree||[]).filter(member=>!M.isPresentationExcluded(draft,member)).map(n=>`<div class="editor-list"><button data-action="tree-edit" data-id="${esc(n.id)}">${esc(n.name)}${n.planned?' · 추가 예정':''}</button>${n.planned?`<button data-action="tree-delete" data-id="${esc(n.id)}" aria-label="${esc(n.name)} 예정 노드 삭제">×</button>`:''}</div>`).join('')}<button data-action="reload-tree">워크북 원본 비교 · 적용</button><p class="mini">팀 트리는 월별로 보존합니다. 원본 다시 불러오기는 이달에 편집한 관계와 추가 예정 노드를 초기화합니다.</p></section>`;
  if(type==='promotion')content+=editorList('promotions','승진 계획',r=>`${allPeople().find(m=>m.id===r.memberId)?.name||'팀원 확인 필요'} → ${r.targetRole||'목표 역할'}`);
  if(type==='ownerFeedback')content+=`<section class="editor-section"><h3>리캡 피드백</h3>${bindField('notes.ownerFeedback.ownerName','Owner','text')}${bindField('notes.ownerFeedback.question','질문')}${bindField('notes.ownerFeedback.answer','임재영 답변')}${bindField('notes.ownerFeedback.advice','Owner 조언')}${bindField('notes.ownerFeedback.keyTakeaway','핵심')}</section>`;
  if(type==='overview')content+=`<section class="editor-section"><h3>${nextMonthName()} 목표</h3>${bindField('goals.sales','세일즈 목표','number')}${bindField('goals.income','인컴 목표 (원)','number')}${bindField('goals.headcount','스코어링 HC 목표','number')}${bindField('goals.avg','AVG 목표','number')}${bindField('goals.recruit','스타터 목표','number')}${bindField('goals.callback','콜백싯 제출률 목표 (%)','number')}${bindField('goals.focus','집중 과제')}${bindField('goals.actions','실행 계획')}${bindField('goals.reward','REWARD','text')}</section>`;
  content=`<section class="editor-section direct-help"><h3>슬라이드에서 바로 편집</h3><p class="mini">글자를 한 번 누르면 선택됩니다. 끌어서 위치를 옮기고, 더블클릭하면 글자를 고칠 수 있어요. 고치는 중에 Enter를 누르면 줄이 바뀌고, 바깥을 누르거나 Esc를 누르면 완료돼요. 위에 뜨는 막대에서 글자 크기·숨기기·원래대로를 고릅니다. 방향키로 미세 이동(Shift+방향키는 크게).</p>${leListHtml()}<button data-action="layout-reset-page">이 페이지 배치 원래대로</button></section>`+content;$('#editor').innerHTML=content;
}
function editTraining() {
  if (readOnly || !privateRecap() || !draft) return;
  const existing=draft.sourceNotes?.trainingStarters;
  const lines=existing?.month===month ? (existing.rows||[]).filter(row=>row.kind==='PR').map(row=>[row.date,row.name,row.leader,...(row.firstField?[row.firstField]:[]),...(row.retained?['잔류']:[])].join(' ')).join('\n') : '';
  openModal(monthName()+' 신입 스타터',
    '<p class="form-intro">PR 신입만 한 줄에 한 명씩 적어 주세요. 첫 필드일은 확인된 경우에만 쓰고, 현재 남은 분은 끝에 ‘잔류’를 붙여 주세요. 전화번호는 입력하지 마세요.</p>'+
    '<div class="form-grid">'+field('training','교육일　신입 이름　상위리더　첫 필드일　잔류',lines,'textarea',{wide:true,required:true})+
      field('trainingNote','스타터 회고',existing?.note||'','textarea',{wide:true})+'</div>', values=>{
      const source=M.parseTrainingList(draft,values.training);
      if(values.trainingNote?.trim()) source.note=values.trainingNote.trim();
      draft.sourceNotes={...draft.sourceNotes,trainingStarters:source};
      changed();rebuildViews();
      navigate(views.findIndex(v=>v.id==='recruit'&&!v.kind));
    },'명단 반영');
}
function retainedBadge(report,name) {
  return report.retained.includes(name)?'<em class="pr-retained">잔류</em>':'';
}
function renderTraining(r,report) {
  const {dates,total,leaders}=report,peak=Math.max(...dates.map(d=>d.count));
  const values=[['부킹',fmt(r.booked),'건'],['쇼업',fmt(r.showup),'건'],['쇼업률',pct(ratio(r.showup,r.booked)),''],
    ['신입 스타터',fmt(total),'명'],
    ...(report.fields.length?[['첫 필드',fmt(report.fields.length),'명']]:[]),...(report.retained.length?[['현재 잔류',fmt(report.retained.length),'명']]:[])];
  const dayBars=dates.map(d=>`<div><span>${esc(d.label)}</span><b>${d.count}명</b><i aria-hidden="true" style="--share:${d.count/peak}"></i></div>`).join('');
  const body=leaders.map(group=>`<tr><th scope="row">${esc(group.leader)}</th>
    <td class="pr-total">${group.count}명</td>
    <td class="pr-people">${dates.flatMap(d=>(group.byDay[d.date]||[]).map(name=>`<span>${esc(name)}<small>${shortDate(d.date)}</small>${retainedBadge(report,name)}</span>`)).join('')}</td></tr>`).join('');
  return `<div class="training-board" data-private-recap>
    <div class="pr-stats${report.retained.length?' with-retained':''}">${values.map(([title,value,unit])=>`<div><span>${title}</span><b>${value}<small>${unit}</small></b></div>`).join('')}</div>
    <div class="pr-panels">
      <section class="pr-register"><h3>신입 명단 <small>상위리더 ${leaders.length}명</small></h3>
        <table aria-label="신입 스타터 명단"><thead><tr><th>상위리더</th><th>인원</th><th>신입 이름 <span>· 1일차 교육일</span></th></tr></thead><tbody>${body}</tbody></table>
      </section>
      <section class="pr-dates"><h3>교육일별 스타터</h3><div class="pr-bars">${dayBars}</div></section>
    </div>
  </div>`;
}
function trainingPicks(r,report) {
  return M.trainingRanking(r,report).awards.map(a=>({...a,row:{name:a.names.join(' · ')},
    how:a.metric==='starter'?'면접을 마치고 첫 교육에 오기까지, 어떤 대화를 이어갔나요?':'면접을 약속한 분들과 시간과 장소를 어떻게 확인했나요?'}));
}
function trainingRanks(r,rows,report) {
  const picks=view().part?[]:trainingPicks(r,report);
  const highlights=picks.map(({key,metric,badge,value,row,how})=>{
    const story=draft[key]?.how || how;
    return `<section class="pr-winner pr-win-${metric}"><header><strong>${badge}</strong><b>${esc(row.name)}</b><span>${fmt(value)}명</span></header><p data-text="${key}.how">${esc(story)}</p></section>`;
  }).join('');
  const max=Math.max(1,...report.leaders.map(g=>g.count));
  const data=rows.map(row=>`<tr><th scope="row"><small>${row.tied?'공동 ':''}${row.rank}위</small><b>${esc(row.name)}</b></th>
    <td class="pr-barnum"><i style="--share:${row.starter/max}" aria-hidden="true"></i><b>${row.starter}</b></td>
    <td>${fmt(row.booking)}</td><td>${fmt(row.showup)}</td><td>${pct(ratio(row.showup,row.booking))}</td>${report.fields.length?`<td>${row.fieldCount}</td>`:''}</tr>`);
  const content=table(['스타터 순위','스타터','부킹','쇼업','쇼업률',...(report.fields.length?['첫 필드']:[])],data,
    `<tr><td>팀 합계</td><td>${report.total}</td><td>${fmt(r.booked)}</td><td>${fmt(r.showup)}</td><td>${pct(ratio(r.showup,r.booked))}</td>${report.fields.length?`<td>${report.fields.length}</td>`:''}</tr>`);
  return `<div class="pr-ranking${rows.length>7?' pr-dense':''}" data-private-recap>${highlights?`<div class="pr-winners">${highlights}</div>`:''}<div class="rank-table">${content}</div></div>`;
}
function closedTrainingFlow(report,flow) {
  const {start,ins,outs,end,stays,exits,otherIns,otherOuts,byLeader}=flow;
  const numbers=[['월초',start],['합류',ins.length],['퇴사',outs.length],['월말',end]];
  const each=byLeader.map(g=>`<tr><th scope="row">${esc(g.leader)}</th><td>${g.total}</td><td>${g.first}</td><td>${g.retained}</td><td>${g.left}</td></tr>`).join('');
  const roster=rows=>rows.map(r=>esc(r.name)).join(' · ');
  const pairs=(label,rows)=>`<table class="starter-pairs" aria-label="${label}와 상위리더">
    <thead><tr><th scope="col">${label} ${rows.length}명</th><th scope="col">상위리더</th></tr></thead>
    <tbody>${rows.map(r=>`<tr><th scope="row">${esc(r.name)}</th><td>${esc(r.leader)}</td></tr>`).join('')}</tbody></table>`;
  return `<div data-private-recap class="training-flow resolved-flow">
    <div class="pr-movement">${numbers.map(([label,n],i)=>`${i?'<span>'+['','+','−','='][i]+'</span>':''}<div><small>${label}</small><b>${fmt(n)}명</b></div>`).join('')}</div>
    <div class="resolved-grid"><section>
      <h3>${Number(month.slice(5))}월 스타터 <b>${report.total}명</b></h3>
      <table aria-label="상위리더별 스타터 현황"><thead><tr><th>상위리더</th><th>스타터</th><th>첫 필드</th><th>잔류</th><th>퇴사</th></tr></thead><tbody>${each}</tbody>
      <tfoot><tr><th>합계</th><td>${report.total}</td><td>${report.fields.length}</td><td>${report.retained.length}</td><td>${exits.length}</td></tr></tfoot></table>
      <div class="resolved-stay">${pairs('잔류 스타터',stays)}
        ${otherIns.length?`<p><span>스타터 외 합류 ${otherIns.length}명</span><b>${roster(otherIns)}${otherIns.length===1&&otherIns[0].firstField?' · '+shortDate(otherIns[0].firstField)+' 첫 필드':''}</b></p>`:''}
      </div></section>
      <section class="resolved-out"><h3>퇴사 <b>${outs.length}명</b></h3>
        ${pairs('퇴사 스타터',exits)}
        ${otherOuts.length?`<div class="other-exits"><span>기존 팀원 ${otherOuts.length}명</span><b>${roster(otherOuts)}</b></div>`:''}
      </section></div></div>`;
}
function trainingFlow(report,flow) {
  if(flow.closed)return closedTrainingFlow(report,flow);
  const {start,ins,outs,end}=flow;
  const first=new Map(report.fields.map(row=>[row.name,row.date]));
  const starter=name=>`<span class="pr-name">${esc(name)}${first.has(name)?`<small class="pr-field">필드 ${shortDate(first.get(name))}</small>`:''}${retainedBadge(report,name)}</span>`;
  const ledger=(title,rows)=>`<section><h3>${title}<b>${rows.length}명</b></h3><ul>${rows.map(row=>`<li><time>${esc(shortDate(row.date))}</time><span>${esc(row.name)}${retainedBadge(report,row.name)}</span>${row.detail?`<small>${esc(row.detail)}</small>`:''}</li>`).join('')}</ul></section>`;
  return `<div data-private-recap class="training-flow">
    <div class="pr-movement">${[['월초',start],['입사',ins.length],['퇴사',outs.length],['월말',end]].map(([label,n],i)=>`${i?'<span>'+['','+','−','='][i]+'</span>':''}<div><small>${label}</small><b>${fmt(n)}명</b></div>`).join('')}</div>
    <div class="pr-lists"><section class="pr-arrivals"><h3>신입 스타터 <small>${[report.fields.length?'첫 필드 '+report.fields.length+'명':'',report.retained.length?'잔류 '+report.retained.length+'명':''].filter(Boolean).join(' · ')||'1일차 교육'}</small><b>${report.total}명</b></h3>
      <ul>${report.leaders.map(group=>`<li><b>${esc(group.leader)}</b><span>${report.dates.flatMap(d=>group.byDay[d.date]||[]).map(starter).join(' · ')}</span></li>`).join('')}</ul>
    </section>${ledger('IN · 입사',ins)}${ledger('OUT · 퇴사',outs)}</div>
  </div>`;
}

function editPayBasis() {
  if (!draft || readOnly || !privateRecap()) return;
  const members=M.performanceMembers(draft).filter(m=>m.uid||m.id);
  if (!members.length) return toast('이달 급여 대상자가 없습니다.');
  const options=[['performance','성과제'],['hourly','시급제']];
  const body=members.map((m,i)=>field('pay'+i,[m.name,m.team].filter(Boolean).join(' · '),M.isHourly(draft,m)?'hourly':'performance','select',{options})).join('');
  openModal(monthName()+' 급여 방식','<div class="form-grid">'+body+'</div>',values=>{
    const next={...draft.payBasisById};
    let modified=false;
    members.forEach((m,i)=>{
      const value=values['pay'+i];
      if (!options.some(([key])=>key===value) || M.isHourly(draft,m)===(value==='hourly')) return;
      next[m.uid||m.id]=value;
      modified=true;
    });
    if(modified){draft.payBasisById=next;changed();render();}
  });
}
function allPeople(){const map=new Map();[...(draft.tree||[]).filter(n=>!n.planned),...(draft.roster||[]),...(draft.members||[])].forEach(m=>{if(m.id)map.set(m.id,m)});return [...map.values()].filter(member=>view()?.id==='qc'||!M.isPresentationExcluded(draft,member)).sort((a,b)=>String(a.name).localeCompare(String(b.name),'ko'));}
function icPlanPeople(){return Array.isArray(draft.currentICMembers)?icMembers():allPeople();}
function openModal(title,body,submit,button='적용'){dialogOrigin=document.activeElement;$('#dialogTitle').textContent=title;$('#dialogBody').innerHTML=body;$('#dialogForm footer').hidden=!submit;$('#dialogForm button[type="submit"]').textContent=button;pendingModal=submit;$('#dialog').showModal();requestAnimationFrame(()=>$('#dialogBody input, #dialogBody select, #dialogBody textarea, #dialogBody button, #dialog .dialog-head button')?.focus());}
function restoreDialogFocus(){if(dialogOrigin?.isConnected&&!dialogOrigin.closest('[hidden]'))dialogOrigin.focus();else (editing?$('#inspector [data-action="close-edit"]'):$('[data-action="present"]'))?.focus();}
function closeModal(){$('#dialog').close();pendingModal=null;restoreDialogFocus();}
function field(name,label,value='',type='text',opts={}){const attrs=`name="${esc(name)}" ${opts.required?'required':''}`;let control;if(type==='select')control=`<select ${attrs}>${(opts.options||[]).map(o=>{const [v,t]=Array.isArray(o)?o:[o,o];return `<option value="${esc(v)}" ${String(v)===String(value)?'selected':''}>${esc(t)}</option>`;}).join('')}</select>`;else if(type==='textarea')control=`<textarea ${attrs}>${esc(value)}</textarea>`;else control=`<input ${attrs} type="${type}" value="${esc(value??'')}" ${type==='number'?`min="${opts.min??0}" ${opts.max!=null?`max="${opts.max}"`:''} step="${opts.step??1}"`:''}>`;return `<label class="${opts.wide?'span2':''}">${esc(label)}${control}${opts.help?`<small class="hint">${esc(opts.help)}</small>`:''}</label>`;}
function confirmAction(title,body,action,button='계속'){openModal(title,`<p class="form-intro">${esc(body)}</p>`,async()=>{await action();return true;},button);}
const statusOptions=['계획','진행 중','완료','보류'];
function editRecord(kind,recordId){if(readOnly||!draft)return;const original=records(kind).find(r=>r.id===recordId)||{id:newId()};let item=kind==='recruiting'?{...original,booked:original.booking??original.booked,starters:original.starter??original.starters}:original;let fields='',title='내용 편집';
  const storyRecordIndex=['wins','challenges'].includes(kind)?records(kind).findIndex(row=>row.id===recordId):-1,storyIndex=storyRecordIndex<0?-1:storyRecordIndex%3,storyView={id:kind,key:kind+':main:'+Math.floor(storyRecordIndex/3)},storyFields=storyIndex<0?null:M.storyContent(draft,storyView,original,storyIndex,true);
  if(storyFields)item={...item,title:storyFields.title,...(kind==='wins'?{win:storyFields.left,how:storyFields.right,next:storyFields.next}:{cause:storyFields.cause,action:storyFields.left,result:storyFields.right})};
  if(kind==='wins'){title='성과 & 성공 요인';fields=field('title','성과 제목',item.title,'text',{required:true,wide:true})+field('win','WIN · 어떤 성과가 있었나요?',item.win,'textarea',{wide:true})+field('how','HOW · 어떻게 만들었나요?',item.how,'textarea',{wide:true})+field('next','NEXT · 무엇을 반복할까요?',item.next,'textarea',{wide:true});}
  if(kind==='challenges'){title='챌린지 & 개선 액션';fields=field('title','개선 과제',item.title,'text',{required:true,wide:true})+field('cause','원인',item.cause,'textarea',{wide:true})+field('action','개선 액션',item.action,'textarea',{wide:true})+field('result','결과 · 확인 방법',item.result,'textarea',{wide:true})+field('owner','담당자',item.owner)+field('due','기한',item.due,'text')+field('status','상태',item.status??'','text');}
  if(kind==='events'){title='팀원 In · Out';fields=field('name','팀원 이름',item.name,'text',{required:true})+field('date','일자',item.date,'date')+field('type','구분',item.type||'In','select',{options:['In','OUT','Retain','Quit','Cut','Out · 확인 필요']})+field('owner','상위리더',item.owner)+field('reason','사유',item.reason,'textarea',{wide:true})+field('action','후속 액션',item.action,'textarea',{wide:true})+field('status','진행 상태',item.status||'계획','select',{options:statusOptions});}
  if(kind==='learning'){title='학습 & 성장 계획';fields=field('track','분야',item.track||'IC','select',{options:['IC','트레이너','네트워킹','NETWORKING','TRAINING','READING']})+field('period','구분',item.period||'지난달 회고','select',{options:['지난달 회고','다음달 계획']})+field('title','제목',item.title,'text',{required:true,wide:true})+field('action','실행 내용 · 방법',item.action,'textarea',{wide:true})+field('result','배운 점 · 기대 결과',item.result,'textarea',{wide:true})+field('owner','담당자',item.owner)+field('due','기한',item.due,'date')+field('status','상태',item.status||'계획','select',{options:statusOptions});}
  if(kind==='recruiting'){title='리쿠르팅 실적';fields=field('name','팀원',item.name,'select',{required:true,wide:true,options:[['','팀원 선택'],...allPeople().map(m=>[m.name,`${m.name} · ${m.role||''}`])]})+field('booked','부킹',item.booked??0,'number')+field('showup','쇼업',item.showup??0,'number')+field('starters','스타터',item.starters??0,'number');}
  if(kind==='promotions'){title='승진 계획';fields=field('memberId','팀원',item.memberId,'select',{required:true,wide:true,options:[['','팀원 선택'],...allPeople().map(m=>[m.id,`${m.name} · ${m.role||''}`])]})+field('targetRole','목표 역할',item.targetRole,'text',{required:true})+field('due','목표 기한',item.due,'date')+field('status','상태',item.status||'계획','select',{options:statusOptions})+field('action','준비 액션 · 마일스톤',item.action,'textarea',{wide:true})+field('checklist','체크리스트 · 한 줄에 하나', (item.checks||[]).map(c=>`${c.done?'[x]':'[ ]'} ${c.text}`).join('\n'),'textarea',{wide:true,help:'완료한 항목은 [x], 준비 중인 항목은 [ ]로 시작해 주세요.'});}
  openModal(title,`<div class="form-grid">${fields}</div>`,data=>{const out={...item,...data};if(kind==='recruiting'){for(const k of ['booked','showup','starters'])out[k]=number(data[k]);if(out.showup>out.booked||out.starters>out.showup)throw new Error('부킹 ≥ 쇼업 ≥ 스타터가 되도록 수치를 확인해 주세요.');out.booking=out.booked;out.starter=out.starters;const other=records(kind).find(r=>r.id!==out.id&&r.name===out.name);if(other)throw new Error('이 팀원의 실적이 이미 있습니다. 기존 기록을 편집해 주세요.');}if(kind==='promotions'){out.checks=data.checklist.split('\n').map(t=>t.trim()).filter(Boolean).map(t=>({text:t.replace(/^\[[ xX]\]\s*/,''),done:/^\[[xX]\]/.test(t)}));delete out.checklist;}if(storyFields){const L=draft.layout?.[layoutKey(storyView.key)]||{},slots=kind==='wins'?{'0-1':'title','1-1':'win','2-1':'how','2-2-1':'next'}:{'0-1':'title','0-2':'cause','1-1':'action','2-1':'result'};for(const [slot,field]of Object.entries(slots)){const path='2-0-'+storyIndex+'-'+slot,o=L[path];if(o){delete o.t;if(String(data[field]??'')!==String(item[field]??''))delete o.h;if(!Object.keys(o).length)delete L[path];}}if(kind==='challenges'&&['owner','due','status'].some(key=>String(data[key]??'')!==String(original[key]??''))){const path='2-0-'+storyIndex+'-0-3';if(L[path]){delete L[path].t;if(!Object.keys(L[path]).length)delete L[path];}}}const rows=[...records(kind)];const i=rows.findIndex(r=>r.id===item.id);if(i<0)rows.push(out);else rows[i]=out;setRecords(kind,rows);changed();render();return true;});
}
function memberTeam(memberId){const member=draft.members.find(m=>m.id===memberId);if(!member)return;openModal(member.name+' · 콜백싯 대상일 · 팀 지정','<div class="form-grid">'+field('team','이달의 팀 이름',member.team||'','text',{required:true})+field('callbackDays','콜백싯 대상일',M.callbackDays(draft,member),'number',{help:'달력 월 실제 필드일을 기준으로 직접 조정합니다. 자동으로 돌아가려면 표의 자동 버튼을 누르세요.'})+'</div>',data=>{const days=number(data.callbackDays);if(days==null||!Number.isInteger(days)||days<0||days>31)throw Error('콜백 대상일수는 0~31 사이 정수로 입력해 주세요.');if(number(draft.callbacks?.[memberId])>days)throw Error('입력한 제출횟수보다 대상일수가 적습니다. 제출횟수를 확인한 뒤 조정해 주세요.');member.team=data.team.trim();const person=(draft.roster||[]).find(m=>m.id===memberId);if(person)person.team=member.team;member.teamManual=true;draft.callbackDays??={};if(days===number(draft.callbackCalendar?.days?.[memberId]))delete draft.callbackDays[memberId];else draft.callbackDays[memberId]=days;changed();render();return true;});}
function callbackAutomatic(memberId){if(readOnly||presenting||!draft)return;const member=draft.members.find(m=>m.id===memberId);if(!member)return;const automatic=number(draft.callbackCalendar?.days?.[memberId]);if(automatic==null){toast('달력 월 전체의 워크북 필드 기록을 먼저 불러와 주세요.');return;}if(number(draft.callbacks?.[memberId])>automatic){toast('자동 대상일보다 입력한 제출횟수가 많습니다. 제출횟수를 확인해 주세요.');return;}delete draft.callbackDays?.[memberId];changed();render();}

function icPlan(memberId){if(readOnly||!draft)return;const member=icPlanPeople().find(m=>m.id===memberId);if(!member){openModal('성장 플랜 팀원 선택',field('memberId','팀원','','select',{required:true,options:[['','팀원 선택'],...icPlanPeople().map(m=>[m.id,`${m.name} · ${m.role||''}`])]}),data=>{closeModal();icPlan(data.memberId);return false;});return;}const p=draft.icPlans?.[member.id]||{},scale=p.scoreScale===100?100:p.scoreScale===10?10:p.scorePercent?100:5;openModal(`${member.name} · IC 성장 플랜`,`<p class="form-intro">역량은 0~${scale}로 평가합니다. 판단하지 않은 항목은 비워 두세요.</p><div class="form-grid">${abilities.map(([key,label])=>field(key,label,p[key]==null?null:p[key]*scale/5,'number',{max:scale,help:key==='pitch'?'Tone of Voice · Body Language':''})).join('')}${field('focus','집중 역량',p.focus,'textarea',{wide:true})}${[1,2,3].map(n=>field(`day${n}`,`DAY ${n} · 목표와 실행`,p[`day${n}`],'textarea',{wide:true})).join('')}</div>`,data=>{abilities.forEach(([key])=>{const value=number(data[key]);data[key]=value==null?null:value*5/scale;});draft.icPlans??={};draft.icPlans[member.id]={...p,...data};if(p.scorePercent)draft.icPlans[member.id].scorePercent=abilities.map(([key])=>data[key]==null?null:data[key]*20);changed();render();return true;});}
function treeAdd(parentId=''){if(readOnly||!draft)return;openModal('어떤 팀원을 추가할까요?',`<div class="choice-grid step-enter"><button type="button" class="choice" data-action="tree-choice-existing" data-id="${esc(parentId)}"><b>기존 팀원 추가</b><span>워크북 팀원을 선택하고<br>연결할 리더를 지정합니다.</span></button><button type="button" class="choice planned" data-action="tree-choice-planned" data-id="${esc(parentId)}"><b>팀원 추가 예정</b><span>이름과 리더를 지정해<br>다음 팀 구성을 계획합니다.</span></button></div>`,null);}
function treePeople(){const map=new Map(M.workbookTree(liveSource?.state||{},draft.tree||[]).filter(m=>!m.planned).map(m=>[m.id,m]));if(Array.isArray(draft.currentTree))for(const m of [...(draft.currentRoster||[]),...(draft.currentICMembers||[])])if(m?.id&&!m.planned)map.set(m.id,{...map.get(m.id),...m});return [...map.values()].filter(member=>!M.isPresentationExcluded(draft,member));}
function treeEditor(nodeId,planned=false,parentId=''){const node=(draft[editableTreeKey()]||[]).find(n=>n.id===nodeId),isPlanned=node?node.planned:planned;const selectedParent=node?.parent||parentId;closeModal();const parents=(draft[editableTreeKey()]||[]).filter(n=>n.id!==nodeId);const people=treePeople();if(node&&!node.planned&&!people.some(p=>p.id===(node.memberId||node.id)))people.push({...node,id:node.memberId||node.id});openModal(node?'팀원 연결 편집':isPlanned?'팀원 추가 예정':'기존 팀원 추가',`<div class="form-grid">${isPlanned?field('name','예정 팀원 이름',node?.name||'New IC','text',{required:true,wide:true}):field('memberId','기존 팀원',node?.memberId||node?.id||'','select',{required:true,wide:true,options:node?[[node.memberId||node.id,`${node.name} · ${node.role||''}`]]:[['','팀원 선택'],...people.map(m=>[m.id,`${m.name} · ${m.role||''}`])]})}${isPlanned?field('role','예정 역할',node?.role||'IC','select',{options:[['IC','IC'],['LR','LR'],['TL','TL']]}):''}${field('parent','연결할 리더',selectedParent,'select',{wide:true,options:[['','최상위에 배치'],...parents.map(n=>[n.id,`${n.name} · ${n.role||''}`])]})}</div><p class="form-intro" style="margin-top:18px">TL 이외의 트레이너에게도 연결할 수 있습니다. 선택한 팀 트리의 연결만 바뀝니다.</p>`,data=>{const actual=isPlanned?null:people.find(m=>m.id===data.memberId);if(!isPlanned&&!actual)throw new Error('기존 팀원을 선택해 주세요.');const existing=node||(!isPlanned?(draft[editableTreeKey()]||[]).find(n=>n.id===actual.id||n.memberId===actual.id||n.name===actual.name):null);const next={...(existing||{}),id:existing?.id||(isPlanned?newId():actual.id),name:isPlanned?data.name.trim():actual.name,role:isPlanned?(data.role||node?.role||'IC'):actual.role,team:isPlanned?'':actual.team,planned:isPlanned,parent:data.parent||null};if(actual)next.memberId=actual.id;let cursor=next.parent;const seen=new Set([next.id]);while(cursor){if(seen.has(cursor))throw new Error('팀 관계가 순환하지 않도록 리더를 다시 선택해 주세요.');seen.add(cursor);cursor=(draft[editableTreeKey()]||[]).find(n=>n.id===cursor)?.parent;}draft[editableTreeKey()]??=[];const i=draft[editableTreeKey()].findIndex(n=>n.id===next.id);if(i<0)draft[editableTreeKey()].push(next);else draft[editableTreeKey()][i]=next;changed();render();return true;});}

function validateDraft(candidate){normalizePromotionChecklists(candidate);if(candidate&&typeof candidate==='object'){for(const key of ['members','tree','roster','weeks','events','wins','challenges','learning','promotions']){if(!Array.isArray(candidate[key]))throw new Error(key+' 항목의 목록 형식을 확인해 주세요.');if(candidate[key].some(row=>!row||typeof row!=='object'||Array.isArray(row)))throw new Error(key+' 항목의 내용 형식을 확인해 주세요.');}for(const key of ['callbacks','qc','icPlans','goals','notes'])if(!candidate[key]||typeof candidate[key]!=='object'||Array.isArray(candidate[key]))throw new Error(key+' 항목의 형식을 확인해 주세요.');if(!Array.isArray(candidate.recruiting)&&(!candidate.recruiting||!Array.isArray(candidate.recruiting.rows)))throw new Error('리쿠르팅 목록 형식을 확인해 주세요.');for(const p of candidate.promotions)if(!Array.isArray(p.checks)||p.checks.some(c=>!c||typeof c.text!=='string'||typeof c.done!=='boolean'))throw new Error('프로모션 체크리스트 형식을 확인해 주세요.');for(const p of Object.values(candidate.icPlans))if(!p||typeof p!=='object'||Array.isArray(p))throw new Error('IC 성장 플랜 형식을 확인해 주세요.');}if(!candidate||candidate.version!==1||!/^\d{4}-\d{2}$/.test(candidate.month||'')||!Array.isArray(candidate.members)||!Array.isArray(candidate.tree))throw new Error('지원하는 Team Recap JSON 형식이 아닙니다.');if(M.validate){const result=M.validate(candidate);if(result===false)throw new Error('리캡 데이터 형식을 확인해 주세요.');if(Array.isArray(result)&&result.length)throw new Error(result.join('\n'));if(result?.ok===false)throw new Error((result.errors||['리캡 데이터 검증 실패']).join('\n'));}return candidate;}
const liveResultComplete=result=>result?.sourceComplete!==false&&result?.state?.sourceComplete!==false&&result?.state?.users!=null&&result?.state?.sales!=null;
async function makeLoaded(result){
  liveSource=result;noticeMessages=result.warnings||[];
  const frozen=isShare||isPublishedReader;
  const snapshot=isPublishedReader?(result.published?.keynote||result.published?.snapshot||result.published?.draft||result.published):result.saved?.draft||result.saved;
  if(frozen){if(!snapshot)throw new Error('이달에 게시된 발표본이 없습니다.');return M.makeDraft({},month,snapshot);}
  if(!liveResultComplete(result)){
    if(!snapshot)throw new Error('원본을 모두 확인하지 못해 자동 생성하지 않았습니다. 다시 시도해 주세요.');
    noticeMessages=[...noticeMessages,'원본 확인이 완료되지 않아 마지막 저장 수치를 유지합니다.'];
    return M.makeDraft({},month,snapshot);
  }
  return M.hydrateLiveDraft(result.state,month,snapshot||result.legacy);
}
async function persistLiveSource(result,token=loadToken){
  if(readOnly||user?.uid!=='admin'||dirty||saving||$('#dialog').open||sourceSaveBlocked||!draft||!liveResultComplete(result)||month>M.currentReportMonth()||draft.liveSource?.signature===(result.saved?.draft||result.saved)?.liveSource?.signature)return;
  const context=draft,contextMonth=month,version=changeVersion;
  saving=true;status('워크북 최신 수치 자동 저장 중…');
  try{
    const saved=await api.save(copy(context),Number(context.revision)||0);
    if(token!==loadToken||draft!==context||month!==contextMonth)return;
    draft.revision=saved.revision;draft.updatedAt=saved.updatedAt;draft.updatedBy=saved.updatedBy;
    if(changeVersion===version)dirty=false;
    liveSource={...result,saved:copy(saved)};
    status();
  }catch(error){
    if(token!==loadToken||draft!==context)return;
    if(error.code==='recap/conflict')sourceSaveBlocked=true;
    noticeMessages=[...(result.warnings||[]),error.message||'자동 저장하지 못했습니다. 현재 원본 보기는 유지됩니다.'];renderNotice();
  }finally{saving=false;status();}
}
function queueSourceRefresh(){if(isShare||isPublishedReader||!user)return;clearTimeout(sourceTimer);sourceTimer=setTimeout(()=>syncLiveSource(),700);}
function watchLiveSources(){sourceUnsubscribe?.();sourceUnsubscribe=null;if(isShare||isPublishedReader||!api.watchSources)return;sourceUnsubscribe=api.watchSources(queueSourceRefresh,error=>{noticeMessages=[error.message||'원본 연결을 확인하지 못했습니다. 현재 내용은 유지합니다.'];renderNotice();});}
async function syncLiveSource(options={}){
  const manual=options.manual===true;
  if(sourceSyncing||!draft||(!manual&&(dirty||editing))||saving||$('#dialog').open||isShare||isPublishedReader)return false;
  const context=draft,contextMonth=month,token=loadToken,version=changeVersion,wasDirty=dirty;sourceSyncing=true;
  try{
    const result=await api.load(contextMonth);
    if(token!==loadToken||draft!==context||month!==contextMonth||changeVersion!==version||saving||(!manual&&(dirty||editing)))return false;
    if(!liveResultComplete(result)){noticeMessages=[...(result.warnings||[]),'원본 확인이 완료되지 않아 현재 수치를 유지합니다.'];renderNotice();return false;}
    const fresh=M.hydrateLiveDraft(result.state,contextMonth,manual?context:result.saved?.draft||result.saved||context);
    // A concurrent revision is incorporated only when this editor has no pending edits.
    draft=normalizePromotionChecklists(fresh);liveSource=result;noticeMessages=result.warnings||[];dirty=wasDirty;if(manual&&wasDirty)changed();render();
    await persistLiveSource(result,token);return true;
  }catch(error){if(token===loadToken){noticeMessages=[error.message||'원본 갱신을 확인하지 못했습니다. 현재 내용은 유지합니다.'];renderNotice();}return false;}
  finally{sourceSyncing=false;}
}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')queueSourceRefresh();});
window.addEventListener('focus',queueSourceRefresh);
window.addEventListener('hashchange',()=>{if (draft && privateRecap() && /^#(?:master-plan(?:\/.*)?|sales|sales-review|january|income|weekly|starters|first-field|recruiting-rank|in-out|team-tree|callback|wins|challenges|summary)$/.test(location.hash)) {openRecapSection();render();}});
setInterval(()=>{if(document.visibilityState!=='hidden')queueSourceRefresh();},30000);
async function loadMonth(next){const token=++loadToken;sourceSaveBlocked=false;clearTimeout(sourceTimer);month=next;draft=null;if($('#editor'))$('#editor').innerHTML='';document.querySelectorAll('[data-action="save"],[data-action="edit"]').forEach(b=>b.disabled=true);$('#month').value=month;$('#canvas').innerHTML='<div class="slide"><div class="empty"><strong>리캡을 불러오는 중…</strong><span>월별 리캡 기록을 확인하고 있습니다.</span></div></div>';status('월별 기록 불러오는 중…');try{const result=await (isViewer?api.read(month,params.has('published')):api.load(month));if(token!==loadToken)return;draft=normalizePromotionChecklists(await makeLoaded(result));if(token!==loadToken)return;draft.month=month;draft.callbacks??={};draft.qc??={};draft.goals??={};draft.notes??={};draft.icPlans??={};dirty=false;const url=new URL(location.href);url.searchParams.set('month',month);history.replaceState(null,'',url);const startPresent=params.has('present')&&!presenting;if(startPresent)setPresent(true,true);openRecapSection();render();if(!readOnly){let backup;try{backup=JSON.parse(localStorage.getItem(backupKey())||'null');}catch{}if(backup?.draft&&backup.draft.month===month&&Number(backup.at)>Number(draft.updatedAt||0)){confirmAction('이 기기에 저장된 수정본이 있습니다.','클라우드 저장 이후 편집한 내용이 이 기기에 남아 있습니다. 복구하면 현재 리캡에 적용되며, 클라우드에는 저장 버튼을 눌러야 반영됩니다.',()=>{draft=validateDraft(liveResultComplete(liveSource)?M.hydrateLiveDraft(liveSource.state,month,backup.draft):backup.draft);dirty=true;render();toast('기기 수정본을 복구했습니다.');},'수정본 복구');}}if(startPresent)$('#canvas').focus({preventScroll:true});watchLiveSources();await persistLiveSource(result,token);}catch(error){noticeMessages=[error.message||'리캡을 불러오지 못했습니다.'];$('#canvas').innerHTML=`<div class="slide">${empty('리캡을 불러오지 못했습니다.',error.message||'연결 상태를 확인해 주세요.','retry-load')}</div>`;renderNotice();status('불러오기 실패 · 다시 시도해 주세요');}}
async function save(){if(!draft||readOnly||saving)return false;try{validateDraft(draft);saving=true;status();const savingDraft=draft,sent=copy(draft),sentVersion=changeVersion,revision=Number(draft.revision)||0;const saved=await api.save(sent,revision);if(draft!==savingDraft){toast(`${sent.month} 리캡을 저장했습니다.`);return true;}draft.revision=saved?.revision??saved?.draft?.revision??revision+1;if(changeVersion===sentVersion){draft.updatedAt=saved?.updatedAt||saved?.draft?.updatedAt||Date.now();dirty=false;try{localStorage.removeItem(backupKey());}catch{}}else{changed();}toast('리캡을 클라우드에 저장했습니다.');return true;}catch(error){status('저장 실패 · 수정 내용은 이 기기에 보관');toast(error.message||'저장하지 못했습니다. 수정 내용은 유지됩니다.');noticeMessages=[error.message||'저장하지 못했습니다. 연결 상태를 확인한 뒤 다시 저장해 주세요.'];renderNotice();return false;}finally{saving=false;status();}}

async function auditTreeSource(){if(readOnly||!draft)return;openModal('워크북 팀 관계 확인','<p class="form-intro">현재 워크북의 팀 구성을 확인하고 있습니다.</p>',null);try{const source=await api.auditTree();if(!$('#dialog').open||$('#dialogTitle').textContent!=='워크북 팀 관계 확인')return;const audit=M.workbookTreeAudit(source.state,draft.tree);const notices=[...(source.warnings||[]),...(audit.warnings||[]),...(audit.errors||[])];const rows=(audit.changes||[]).map(change=>{const before=change.before,after=change.after;return `<tr><td><b>${esc(change.name)}</b><br>${esc(change.type==='added'?'추가':change.type==='removed'?'제외':'변경')}</td><td>${esc(before?[before.role,before.parent||'최상위',before.team||'팀 라벨 없음'].join(' · '):'없음')}</td><td>${esc(after?[after.role,after.parent||'최상위',after.team||'팀 라벨 없음'].join(' · '):'없음')}</td></tr>`;});const body=`<div class="audit-summary"><p class="form-intro">워크북 기준 ${audit.nodes?.length||0}명 · 이달의 저장된 트리와 비교합니다. 팀 라벨은 각 리더가 직접 이끄는 팀 이름이며, 상위 리더 연결과 별도로 확인합니다.</p>${notices.length?`<div class="notice">${notices.map(esc).join('<br>')}</div>`:''}${rows.length?table(['팀원 · 변경','현재 리캡 · 역할/리더/팀','워크북 · 역할/리더/팀'],rows):'<p class="form-intro">확인된 차이가 없습니다.</p>'}<p class="form-intro">적용하면 이달의 리캡 팀 트리만 바뀝니다. 수동 연결과 추가 예정 노드는 원본 관계로 교체됩니다. 워크북 인사 정보는 변경하지 않습니다.</p></div>`;closeModal();openModal('워크북 팀 관계 비교',body+(draft.sourceNotes?.salesSnapshot?'<p class="notice">확정한 과거 팀 구성은 유지합니다. 현재 원본은 비교용으로만 표시합니다.</p>':''),audit.canApply&&!draft.sourceNotes?.salesSnapshot?()=>{draft.tree=copy(audit.nodes);draft.treeSource={status:'verified',source:audit.source,sourceAt:audit.sourceAt,warnings:audit.warnings||[]};liveSource={...liveSource,state:{...(liveSource?.state||{}),...source.state}};if(M.icEvidenceFrom)draft.icEvidence={...(draft.icEvidence||{}),...M.icEvidenceFrom(liveSource.state,audit.nodes)};changed();render();toast('검증된 워크북 팀 관계를 이달의 리캡에 적용했습니다.');return true;}:null,'검증된 트리 적용');}catch(error){$('#dialogBody').innerHTML=`<p class="notice">${esc(error.message||'워크북 팀 관계를 확인하지 못했습니다. 저장된 트리는 유지합니다.')}</p>`;}}

async function refreshSource(){if(readOnly||!draft)return;const updated=await syncLiveSource({manual:true});toast(updated?'워크북 원본에서 최신 수치를 적용했습니다. 작성 내용은 유지됩니다.':'원본을 적용하지 않았습니다. 연결 안내 또는 진행 중인 편집을 확인해 주세요.');}
function setEditing(value){if(readOnly||!draft)return;editing=value;if(!value)leClear();document.body.classList.toggle('editing',value);document.body.classList.toggle('direct-edit',value);renderCanvas();if(value)toast('글자 선택 → 끌어서 이동 · 더블클릭으로 글자 수정(Enter 줄바꿈, 바깥 클릭·Esc로 완료)');$('[data-action="edit"]').setAttribute('aria-expanded',String(value));if(value)requestAnimationFrame(()=>$('#inspector [data-action="close-edit"]').focus());else $('[data-action="edit"]')?.focus();}
function navigate(index,options={}){
  const prev=view();page=Math.max(0,Math.min(views.length-1,Number(index)||0));planState=options;
  if(privateRecap()){
    const url=new URL(location.href),newHash=annualHash(view());
    if(newHash||/^#(?:master-plan(?:\/.*)?|summary|sales|sales-review|january|income|weekly|starters|first-field|recruiting-rank|in-out|team-tree|callback|wins|challenges)$/.test(url.hash))url.hash=newHash;
    if(url.href!==location.href)history.replaceState(null,'',url);
  }
  render();
  if(editing)$('#inspector').scrollTop=0;
  if(!presenting&&(prev?.id==='annual'||view()?.id==='annual')&&innerWidth<780){
    const area=$('#canvasViewport');if(area)area.scrollTop=0;
    $('#canvas').scrollIntoView?.({block:'start'});
  }
}
function setPresent(value,defer=false){presenting=value;if(value){if(editing)setEditing(false);$('#docMenu').hidden=true;}document.body.classList.toggle('presenting',value);$('#presentControls').hidden=!value;if(!defer)renderCanvas();if(!value&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});if(value){$('#canvas').setAttribute('tabindex','-1');$('#canvas').focus({preventScroll:true});}else $('[data-action="present"]').focus();}
async function openViewer(){if(!draft)return;if((dirty||!draft.revision)&&!await save())return;location.href=`recap-view.html?month=${encodeURIComponent(month)}${hasYearPlan()?'&present=1'+annualHash(view()):''}`;}
let exportingPptx=false;
async function downloadPptx(){if(!draft||exportingPptx)return;rebuildViews();const snapshot={draft:copy(draft),views:copy(M.yearPresentation(draft,views)),month,goalSheet:annualModel()?.goalSheet},unsaved=!readOnly&&(dirty||!draft.revision),button=$('[data-action="export-pptx"]');exportingPptx=true;if(button){button.disabled=true;button.textContent='PPTX 생성 중…';}toast(unsaved?'현재 편집 내용으로 PPTX를 만듭니다. 클라우드 저장은 저장 버튼을 사용하세요.':'리캡 PPTX를 만들고 있습니다.');try{const {exportPptx}=await import('./pptx-export.js?v=20270102-january');await exportPptx(snapshot);toast(unsaved?'현재 편집 내용의 PPTX를 내려받았습니다.':'저장된 리캡 PPTX를 내려받았습니다.');}finally{exportingPptx=false;if(button){button.disabled=false;button.textContent='PPT로 저장';}}}
async function action(button){const {action:act,id,kind,index}=button.dataset;if(act==='pair-compare'){compareDeductions(button.dataset.series);return;}if(act==='deduction-basis'){showDeductionBasis();return;}if(isPublishedReader&&!['page','chapter','prev','next','ic-prev','ic-next','present','exit-present','fullscreen','menu','close-dialog','retry-load','logout'].includes(act))return;if(readOnly&&!['page','chapter','prev','next','ic-prev','ic-next','present','exit-present','fullscreen','menu','close-dialog','retry-load','open-draft','export','export-pptx','logout'].includes(act))return;switch(act){case 'save':await save();break;case 'page':navigate(Number(index));break;case 'chapter':navigate(views.findIndex(v=>v.c===Number(index)));break;case 'ic-prev':case 'ic-next':{const list=views.map((v,i)=>({v,i})).filter(x=>x.v.id==='ic'&&!x.v.kind),at=list.findIndex(x=>x.i===page),next=list[at+(act==='ic-next'?1:-1)];if(next)navigate(next.i);break;}case 'prev':navigate(page-1);break;case 'next':navigate(page+1);break;case 'edit':setEditing(!editing);break;case 'close-edit':setEditing(false);break;case 'present':if(isViewer||readOnly)setPresent(true);else await openViewer();break;case 'exit-present':setPresent(false);break;case 'fullscreen':if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen?.();break;case 'menu':$('#docMenu').hidden=!$('#docMenu').hidden;button.setAttribute('aria-expanded',String(!$('#docMenu').hidden));if(!$('#docMenu').hidden)$('#docMenu button').focus();break;case 'close-dialog':closeModal();break;case 'retry-load':await loadMonth(month);break;case 'open-draft':{const url=new URL('recap-keynote.html',location.href);url.searchParams.set('month',month);if(view()?.id==='callback')url.hash='callback';location.href=url;break;}case 'add-record':editRecord(kind);break;case 'edit-record':editRecord(kind,id);break;case 'delete-record':confirmAction('기록 삭제','선택한 기록을 이달의 리캡에서 삭제합니다.',()=>{setRecords(kind,records(kind).filter(r=>r.id!==id));changed();render();},'삭제');break;case 'training':editTraining();break;case 'pay-basis':editPayBasis();break;case 'member-team':memberTeam(id);break;case 'callback-auto':callbackAutomatic(id);break;case 'ic-plan':icPlan(id);break;case 'tree-add':treeAdd(id);break;case 'tree-choice-existing':treeEditor(null,false,id);break;case 'tree-choice-planned':treeEditor(null,true,id);break;case 'tree-edit':treeEditor(id);break;case 'tree-delete':{const node=draft[editableTreeKey()].find(n=>n.id===id);if(!node?.planned)break;confirmAction('추가 예정 노드 삭제',`${node.name} 노드를 삭제합니다. 연결된 하위 노드는 상위 리더에게 연결됩니다.`,()=>{draft[editableTreeKey()].forEach(n=>{if(n.parent===id)n.parent=node.parent||null});draft[editableTreeKey()]=draft[editableTreeKey()].filter(n=>n.id!==id);changed();render();},'삭제');break;}case 'refresh':await refreshSource();break;case 'reload-tree':await auditTreeSource();break;case 'export-pptx':await downloadPptx();break;case 'share':await openShare();break;case 'share-revoke':confirmAction('공유 해제','이 링크로는 더 이상 리캡을 볼 수 없게 됩니다.',async()=>{await api.removeShare(draft.shareToken);delete draft.shareToken;changed();await save();toast('공유를 해제했습니다.');},'공유 해제');break;case 'share-copy':{const input=$('#shareLink');try{await navigator.clipboard.writeText(input.value);toast('공유 링크를 복사했습니다.');}catch{input.select();document.execCommand('copy');toast('공유 링크를 복사했습니다.');}break;}case 'le-pick':{if(!editing)setEditing(true);const el=byPath(id);if(el){leSelect(el);el.scrollIntoView({block:'nearest'});lePlaceBar();}break;}case 'le-restore':{const L=pageLayout();delete L[id];if(draft.layout&&!Object.keys(L).length)delete draft.layout[layoutKey(view()?.key)];changed();renderCanvas();renderEditor();break;}case 'layout-reset-page':confirmAction('이 페이지 배치 원래대로','이 페이지에서 직접 바꾼 글자·크기·위치를 모두 되돌립니다.',()=>{if(draft.layout)delete draft.layout[layoutKey(view()?.key)];changed();renderCanvas();},'되돌리기');break;case 'export':{const blob=new Blob([JSON.stringify(draft,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`Presence-Team-Recap-${month}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('리캡 JSON 파일을 내보냈습니다.');break;}case 'import':$('#importFile').click();break;case 'publish':confirmAction('발표본 게시','현재 리캡을 저장하고 이달의 발표본으로 게시합니다. 이후 편집은 재게시하기 전까지 발표본에 반영되지 않습니다.',async()=>{if(!(await save()))return;await api.publish(copy(draft));toast('발표본을 게시했습니다.');},'저장하고 게시');break;case 'logout':if(dirty)confirmAction('로그아웃','현재 수정본은 이 기기에 남아 있습니다. 클라우드에 저장하려면 취소한 뒤 저장을 눌러 주세요.',async()=>{await api.logout();location.reload();},'로그아웃');else{await api.logout();location.reload();}break;}}

document.addEventListener('click',async e=>{const button=e.target.closest('button[data-action]');if(!button||button.disabled)return;try{if(!['menu','close-dialog'].includes(button.dataset.action)){$('#docMenu').hidden=true;$('[data-action="menu"]').setAttribute('aria-expanded','false');}await action(button);}catch(error){toast(error.message||'작업 중 오류가 발생했습니다.');}});
document.addEventListener('change',e=>{const path=e.target.dataset.bind;if(!path||!draft||readOnly)return;const parts=path.split('.');let obj=draft;parts.slice(0,-1).forEach(p=>{obj[p]??={};obj=obj[p]});const value=e.target.type==='number'?number(e.target.value):e.target.value;if(e.target.type==='number'&&value!=null&&(!Number.isFinite(value)||value<0)){e.target.setCustomValidity('0 이상의 숫자를 입력해 주세요.');e.target.reportValidity();return;}e.target.setCustomValidity('');obj[parts.at(-1)]=value;changed();renderCanvas();$('#docName').textContent=`${monthName()} · ${draft.teamName||'Team'} Recap`;});
document.addEventListener('change',e=>{const memberId=e.target.dataset.callbackDays;if(!memberId||readOnly||presenting||!draft)return;const member=draft.members.find(m=>m.id===memberId);if(!member)return;const value=number(e.target.value);if(value==null||!Number.isInteger(value)||value<0||value>31){e.target.setCustomValidity('대상일수는 0~31 사이 정수를 입력해 주세요.');e.target.reportValidity();return;}if(number(draft.callbacks?.[memberId])>value){e.target.setCustomValidity('입력된 제출횟수보다 대상일수가 적습니다. 제출횟수를 먼저 확인해 주세요.');e.target.reportValidity();return;}e.target.setCustomValidity('');draft.callbackDays??={};draft.callbackDays[memberId]=value;changed();renderCanvas();});
document.addEventListener('input',e=>{
  const input=e.target,id=input.dataset.callback;
  if(!id||readOnly||presenting||!draft)return;
  const member=draft.members.find(m=>m.id===id);
  if(!member)return;
  const value=number(input.value),days=M.callbackDays(draft,member);
  if(days==null||input.validity.badInput||value!=null&&(!Number.isInteger(value)||value<0||value>days)){
    input.setCustomValidity('0~'+days+' 사이의 정수를 입력해 주세요.');
    input.reportValidity();
    return;
  }
  input.setCustomValidity('');
  draft.callbacks??={};
  if(value==null)delete draft.callbacks[id];else draft.callbacks[id]=value;
  changed();
  if(input.closest('[data-field-team]'))return updateCallbackTotals(input);
  renderCanvas();
  const target=[...document.querySelectorAll('[data-callback]')].find(el=>el.dataset.callback===id);
  if(target){target.replaceWith(input);input.focus();}
});
document.addEventListener('change',e=>{
  const t=e.target,id=t.dataset.callback;
  if(!id||!draft||readOnly||t.validity.valid)return;
  t.value=draft.callbacks?.[id]??'';
  t.setCustomValidity('');
  toast('필드일 이내의 제출 횟수를 입력해 주세요.');
});
$('#dialogForm').addEventListener('submit',async e=>{e.preventDefault();if(!pendingModal)return;const button=$('#dialogForm button[type="submit"]');button.disabled=true;try{const submit=pendingModal;const result=await submit(Object.fromEntries(new FormData(e.currentTarget)));if(result!==false&&pendingModal===submit)closeModal();}catch(error){let errorBox=$('#dialogError');if(!errorBox){errorBox=document.createElement('p');errorBox.id='dialogError';errorBox.className='notice';errorBox.setAttribute('role','alert');$('#dialogBody').append(errorBox);}errorBox.textContent=error.message||'입력 내용을 확인해 주세요.';errorBox.scrollIntoView({block:'nearest'});}finally{button.disabled=false;}});
$('#dialog').addEventListener('cancel',()=>{pendingModal=null;requestAnimationFrame(restoreDialogFocus);});
$('#month').addEventListener('change',e=>{const next=e.target.value;if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(next)){e.target.value=month;return;}if(dirty){e.target.value=month;confirmAction('다른 월 리캡 열기','현재 수정본은 이 기기에 임시 보관됩니다. 다른 기기에서도 확인하려면 먼저 클라우드에 저장해 주세요.',()=>loadMonth(next),'다른 월 열기');}else loadMonth(next);});
$('#importFile')?.addEventListener('change',async e=>{const file=e.target.files?.[0];e.target.value='';if(!file)return;try{if(file.size>1024*1024)throw new Error('JSON 파일은 1MB 이하로 가져와 주세요.');const raw=JSON.parse(await file.text());if(raw.month&&raw.month!==month)throw new Error(`${raw.month} 리캡입니다. 해당 월을 먼저 선택해 주세요.`);const imported=validateDraft(raw.version===1?raw:M.importLegacyConfirmed(raw,liveSource?.state||{},month));if(imported.month!==month)throw new Error(`${imported.month} 리캡입니다. 해당 월을 먼저 선택한 뒤 가져와 주세요.`);confirmAction('리캡 JSON 가져오기',`${file.name} · ${imported.month} · 팀원 ${imported.members.length}명. 이 파일의 내용으로 현재 월의 편집본을 교체합니다. 클라우드에는 저장 버튼을 눌러야 반영됩니다.`,()=>{const revision=draft.revision;draft=copy(imported);draft.revision=revision;changed();render();toast('JSON 내용을 가져왔습니다.');},'가져오기');}catch(error){toast(error.message||'JSON 파일을 읽지 못했습니다.');}});
document.addEventListener('keydown',e=>{const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable;if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='s'&&draft&&!readOnly){e.preventDefault();save();return;}if((e.altKey||e.ctrlKey||e.metaKey)&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown','Home','End',' ','MediaTrackNext','MediaTrackPrevious'].includes(e.key))return;if(e.key==='Escape'){if($('#dialog').open)return;if(presenting)setPresent(false);else if(editing)setEditing(false);else{$('#docMenu').hidden=true;$('[data-action="menu"]').setAttribute('aria-expanded','false');$('[data-action="menu"]').focus();}return;}if(!$('#docMenu').hidden&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){const buttons=[...$('#docMenu').querySelectorAll('button:not(:disabled)')],at=buttons.indexOf(document.activeElement);e.preventDefault();buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(at+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length]?.focus();return;}if(typing||$('#dialog').open||!draft)return;if(document.body.classList.contains('blackout')){document.body.classList.remove('blackout');e.preventDefault();return;}if(((e.key==='F5'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey)||(e.key==='Enter'&&(e.metaKey||e.altKey)))&&!presenting){e.preventDefault();setPresent(true);return;}if(presenting&&['.','b','B'].includes(e.key)){e.preventDefault();document.body.classList.add('blackout');return;}const remote=['PageDown','PageUp','MediaTrackNext','MediaTrackPrevious'].includes(e.key);if(!presenting&&!isViewer&&!remote)return;if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.target.closest?.('.table-wrap')&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;if([' ','Enter'].includes(e.key)&&e.target.closest?.('button,a[href],[role=button]'))return;if(!presenting&&editing&&leSel&&!remote)return;if(['ArrowRight','ArrowDown','PageDown','MediaTrackNext'].includes(e.key)||(e.key===' '&&!e.shiftKey)){e.preventDefault();navigate(page+1);}if(['ArrowLeft','ArrowUp','PageUp','MediaTrackPrevious'].includes(e.key)||(e.key===' '&&e.shiftKey)){e.preventDefault();navigate(page-1);}if(e.key==='Home'){e.preventDefault();navigate(0);}if(e.key==='End'){e.preventDefault();navigate(views.length-1);}});
let presentationFitFrame=0;
function schedulePresentationFit(){if(presentationFitFrame)cancelAnimationFrame(presentationFitFrame);presentationFitFrame=requestAnimationFrame(()=>{fitPresentation();fitSlide();});}
// Keep every slide inside its frame: story rows share height by content, and long text shrinks (like PowerPoint autofit) instead of overlapping.
function fitSlide(){const content=$('#canvas .slide .slide-content');if(!content)return;const board=content.querySelector('.story-rows');if(board&&board.children.length)board.style.gridTemplateRows=`repeat(${board.children.length},minmax(min-content,1fr))`;
const texts=[...content.querySelectorAll('h3,h4,p,td,th,li,small,b,strong,span,em,div')].filter(el=>[...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()));
texts.forEach(el=>{if(el.dataset.fitBase)el.style.fontSize=el.dataset.fitBase+'px';});[...content.children].forEach(k=>{k.style.zoom='';});
const fixed=document.body.classList.contains('presenting')||document.body.classList.contains('viewer-fixed');if(!fixed||content.closest('.slide[data-view="callback"]')&&!presenting)return;
const boxes=[content,...(board?[board]:[])],over=()=>boxes.some(b=>b.scrollHeight>b.clientHeight+2)||[...content.querySelectorAll('.story-cell')].some(c=>c.scrollHeight>c.clientHeight+2);if(!over())return;
texts.forEach(el=>{if(!el.dataset.fitBase)el.dataset.fitBase=parseFloat(getComputedStyle(el).fontSize)||16;});
if(board){for(let f=.95;f>=.6&&over();f=Math.round((f-.05)*100)/100)texts.forEach(el=>{el.style.fontSize=(el.dataset.fitBase*f).toFixed(2)+'px';});}if(over()){const kids=[...content.children];for(let z=.96;z>=.6&&over();z=Math.round((z-.03)*100)/100)kids.forEach(k=>{k.style.zoom=z;});}}
function fitPresentation(){presentationFitFrame=0;if(window.__forceDesktop){const land=innerWidth>innerHeight,dw=land?Math.max(screen.width,screen.height):Math.min(screen.width,screen.height);$('#presentControls').style.zoom=String(Math.max(1,Math.min(4,innerWidth/dw*.9)));}const canvas=$('#canvas'),slide=canvas.querySelector('.slide'),frame=$('#canvasViewport'),wide=matchMedia('(min-width:761px)').matches;document.body.classList.toggle('viewer-fixed',wide&&!presenting);if(!canvas||!slide)return;if(!wide){canvas.removeAttribute('style');if(frame)frame.style.height='';slide.style.minHeight='';return;}canvas.style.width='1440px';canvas.style.height='810px';slide.style.minHeight='';if(presenting){if(frame)frame.style.height='';const controls=$('#presentControls').getBoundingClientRect(),availableHeight=Math.max(160,controls.top-32),scale=Math.min((window.innerWidth-48)/1440,availableHeight/810);canvas.style.transform='translateX(-50%) scale('+scale+')';canvas.style.top=(16+Math.max(0,(availableHeight-810*scale)/2))+'px';}else{const width=frame?.getBoundingClientRect().width||canvas.parentElement.clientWidth,scale=Math.min(1,width/1440);if(frame)frame.style.height=810*scale+'px';canvas.style.transform='translateX(-50%) scale('+scale+')';canvas.style.top='0px';}}
let motionGeneration=0;
function animateSlide(){const generation=++motionGeneration;if(directEditing())return;if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const canvas=$('#canvas');canvas.querySelector('.slide')?.animate([{opacity:.35,transform:'translateY(10px)'},{opacity:1,transform:'translateY(0)'}],{duration:220,easing:'cubic-bezier(0,0,.3,1)'});canvas.querySelectorAll('.bar-fill,.sales-bar,.avg-fill,.weekly-fill').forEach((el,i)=>el.animate([{transform:el.classList.contains('weekly-fill')?'scaleY(0)':'scaleX(0)'},{transform:'scale(1)'}],{duration:700,delay:Math.min(i*35,210),easing:'cubic-bezier(0,0,.3,1)',fill:'backwards'}));canvas.querySelectorAll('.ability,.overview-tile,.rank-row-wide').forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],{duration:240,delay:Math.min(i*55,330),easing:'cubic-bezier(0,0,.3,1)',fill:'backwards'}));if(view()?.training||['sales','weekly','income','rejectionTrend','overview'].includes(view()?.id))return;const counters=[...canvas.querySelectorAll('.kpi b,[data-counter]')].map(el=>{const text=el.textContent,match=text.match(/^([^0-9-]*)([0-9,]+(?:\.[0-9]+)?)(.*)$/);if(!match)return null;const value=Number(match[2].replaceAll(',',''));return {el,text,value,prefix:match[1],suffix:match[3],digits:(match[2].split('.')[1]||'').length};}).filter(Boolean);const start=performance.now();function tick(now){if(generation!==motionGeneration)return;const progress=Math.min(1,(now-start)/700),ease=1-Math.pow(1-progress,3);for(const c of counters)if(c.el.isConnected)c.el.textContent=progress===1?c.text:c.prefix+(c.value*ease).toLocaleString('ko-KR',{minimumFractionDigits:c.digits,maximumFractionDigits:c.digits})+c.suffix;if(progress<1)requestAnimationFrame(tick);}requestAnimationFrame(tick);}
const presentationObserver=new ResizeObserver(schedulePresentationFit);presentationObserver.observe($('#canvas'));window.addEventListener('resize',schedulePresentationFit);document.addEventListener('fullscreenchange',schedulePresentationFit);document.fonts?.ready.then(schedulePresentationFit);$('#canvas').addEventListener('load',schedulePresentationFit,true);
$('#canvas').addEventListener('click',e=>{if(!presenting||directEditing()||e.target.closest('button,a,input,select,textarea'))return;const r=$('#canvas').getBoundingClientRect();navigate(page+(e.clientX<r.left+r.width*.3?-1:1));});
let touchStart=null;$('#canvas').addEventListener('touchstart',e=>{if(presenting&&e.touches.length===1)touchStart={x:e.touches[0].clientX,y:e.touches[0].clientY};},{passive:true});$('#canvas').addEventListener('touchend',e=>{if(!touchStart||!presenting)return;const t=e.changedTouches[0],dx=t.clientX-touchStart.x,dy=t.clientY-touchStart.y;touchStart=null;if(Math.abs(dx)>75&&Math.abs(dx)>Math.abs(dy)*1.5)navigate(page+(dx<0?1:-1));},{passive:true});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
window.addEventListener('offline',()=>status('오프라인 · 수정 내용은 이 기기에 보관'));
window.addEventListener('online',()=>{status();queueSourceRefresh();toast('연결되었습니다. 워크북 원본을 자동으로 다시 확인합니다.');});
async function enter(candidate){const permitted=isPublishedReader?candidate?.status==='active':typeof allowed==='function'?await allowed(candidate):true;if(!permitted)throw new Error('팀 리캡에 접근할 권한이 없습니다.');user=candidate;if(!isPublishedReader&&candidate.uid!=='admin'){readOnly=true;document.querySelectorAll('[data-action="save"],[data-action="edit"],[data-action="publish"],[data-action="refresh"],[data-action="pay-basis"],[data-action="import"],[data-action="share"],#editorLink').forEach(el=>el.hidden=true);}$('#login').hidden=true;$('#recapBoot')?.remove();$('#app').hidden=false;await loadMonth(month);}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;$('#loginMsg').textContent='로그인 확인 중…';try{const candidate=await api.login($('#loginId').value.trim(),$('#loginPw').value);$('#loginPw').value='';await enter(candidate);}catch(error){$('#loginMsg').textContent=error.message||'로그인하지 못했습니다. 아이디와 비밀번호를 확인해 주세요.';}finally{button.disabled=false;}});
async function start(){if(isPublishedReader){document.querySelectorAll('#editorLink,#inspector,#importFile,.archive-link,.login-card .text-link,[data-action="export"],[data-action="export-pptx"],[data-action="share"],[data-action="save"],[data-action="edit"],[data-action="publish"],[data-action="refresh"],[data-action="pay-basis"],[data-action="import"]').forEach(el=>el.remove());$('#month').disabled=true;document.querySelectorAll('a.brand').forEach(el=>el.removeAttribute('href'));}if(!$('#canvasViewport')){const frame=document.createElement('div');frame.id='canvasViewport';frame.className='canvas-viewport';$('#canvas').before(frame);frame.append($('#canvas'));}if(!isViewer&&(params.has('published')||params.has('present')))return;if(!isShare&&!isViewer&&!$('[data-action="share"]')){const share=document.createElement('button');share.dataset.action='share';share.textContent='공유 링크';share.title='로그인 없이 이 리캡만 볼 수 있는 링크';$('.toolbar').insertBefore(share,$('[data-action="menu"]'));}if(!isShare&&!isPublishedReader&&!$('[data-action="export-pptx"]')){const button=document.createElement('button');button.dataset.action='export-pptx';button.textContent='PPT로 저장';button.className='pptx-save';button.title='현재 리캡을 편집 가능한 PowerPoint(.pptx)로 다운로드';$('.toolbar').insertBefore(button,$('[data-action="menu"]'));}document.querySelectorAll('.archive-link,.login-card .text-link').forEach(a=>a.href='recap-library.html');if(!isViewer){$('[data-action="present"]').textContent='열람';}else{const link=$('#editorLink');if(link)link.href=`recap-keynote.html?month=${encodeURIComponent(month)}`;}if(isShare){const fullscreen=document.createElement('button');fullscreen.dataset.action='fullscreen';fullscreen.textContent='전체화면';$('#presentControls').append(fullscreen);try{const token=(location.hash.slice(1)||params.get('s')||'').trim(),share=await shareReader().read(token);month=share.month;api={read:async()=>({state:{},saved:share.keynote,published:null,warnings:[]})};document.title=`${share.teamName||'Presence'} ${Number(month.slice(5))}월 리캡`;$('#login').hidden=true;$('#app').hidden=false;await loadMonth(month);if(window.__forceDesktop)setPresent(true);}catch(error){$('#login').hidden=false;$('#loginMsg').textContent=error.message||'공유 리캡을 열 수 없습니다.';}return;}
try{api=typeof gateway==='function'?await gateway({readerOnly:isPublishedReader}):gateway;const fullscreen=document.createElement('button');fullscreen.dataset.action='fullscreen';fullscreen.textContent='전체화면';$('#presentControls').append(fullscreen);const candidate=await api.restore();if(candidate)await enter(candidate);else $('#loginMsg').textContent='Presence 계정으로 로그인해 주세요.';}catch(error){$('#loginMsg').textContent=error.message||'저장된 로그인을 확인하지 못했습니다. 다시 로그인해 주세요.';}finally{$('#recapBoot')?.remove();if($('#app').hidden)$('#login').hidden=false;}}

async function shareLink(){if((dirty||!draft.revision)&&!await save())return null;const d=copy(draft);for(const k of ['sourceNotes','icEvidence','financeSource','importedFrom','shareToken'])delete d[k];const stream=new Blob([new TextEncoder().encode(JSON.stringify(d))]).stream().pipeThrough(new CompressionStream('deflate-raw'));const z=new Uint8Array(await new Response(stream).arrayBuffer());let bin='';for(let k=0;k<z.length;k+=8192)bin+=String.fromCharCode(...z.subarray(k,k+8192));return new URL('recap-share.html#z.'+btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),location.href).href;}
function newShareToken(){const a=new Uint8Array(9);crypto.getRandomValues(a);return btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
async function shortShareLink(){const token=draft.shareToken||newShareToken();await api.createShare(copy({...draft,shareToken:token}),token);if(draft.shareToken!==token){draft.shareToken=token;changed();await save();}return new URL('recap-share.html#'+token,location.href).href;}
async function openShare(){if(readOnly||!draft)return;if((dirty||!draft.revision)&&!await save())return;let link,short=true;try{link=await shortShareLink();}catch(error){if(!/permission|denied/i.test(`${error.code} ${error.message}`)){toast(error.message||'공유 링크를 만들지 못했습니다.');return;}short=false;try{link=await shareLink();}catch{toast('공유 링크를 만들지 못했습니다. 최신 크롬·사파리에서 다시 시도해 주세요.');return;}}openModal('공유 링크',`<p class="form-intro">로그인 없이 이 ${esc(monthName())} 리캡만 넘겨 볼 수 있는 링크입니다. 허브의 다른 페이지로는 이동할 수 없어요.</p><div class="share-row"><input id="shareLink" readonly value="${esc(link)}" aria-label="공유 링크"><button type="button" class="primary" data-action="share-copy">복사</button></div><p class="form-intro" style="margin-top:14px">${short?'리캡을 고쳐 저장한 뒤 <b>공유 링크</b>를 다시 누르면 같은 링크에 최신 내용이 반영돼요.':'짧은 링크용 Firebase 규칙이 아직 없어 긴 링크로 만들었어요. 규칙을 추가하면 다음부터 짧은 링크가 만들어집니다.'}</p><div class="share-row"><a class="text-link" href="${esc(link)}" target="_blank" rel="noopener">새 창에서 열어 보기 ↗</a>${short?'<button type="button" data-action="share-revoke">공유 해제</button>':''}</div>`,null);}
// ---- Direct (PowerPoint-like) editing: click to select, drag to move, double-click to retype, resize text ----
const LAYOUT_W=1440;
const LE_COLORS=[['','원래 색'],['#1475d1','제목 파랑 (Sol.·Res. 목표)'],['#245aff','브랜드 파랑'],['#142139','진한 남색'],['#20324a','본문 글자'],['#64748b','회색'],['#c93232','빨강'],['#237e63','초록'],['#d3a644','골드'],['#ffffff','흰색']];
let leSel=null,leBar=null,leDrag=null;
const directEditing=()=>!!draft&&view()?.id!=='annual'&&editing&&!readOnly&&!presenting&&!isShare;
const layoutKey=k=>String(k||'').replace(/[.#$\/\[\]]/g,'_');
const slideEl=()=>$('#canvas .slide');
function elPath(el){const root=slideEl(),parts=[];for(let n=el;n&&n!==root;n=n.parentElement){const p=n.parentElement;if(!p||!root?.contains(n))return null;parts.unshift([...p.children].indexOf(n));}return parts.length?parts.join('-'):null;}
function byPath(path){let n=slideEl();for(const i of String(path).split('-')){n=n?.children[Number(i)];if(!n)return null;}return n;}
function pageLayout(create){if(!draft.layout||typeof draft.layout!=='object'||Array.isArray(draft.layout))draft.layout={};const k=layoutKey(view()?.key);if(create&&!draft.layout[k])draft.layout[k]={};return draft.layout[k]||{};}
const unitPx=()=>{const s=slideEl();return s&&s.offsetWidth?s.offsetWidth/LAYOUT_W:1;};
function applyOne(el,o){if(!el||!o||el.closest?.('[data-private-recap]'))return;if(typeof o.t==='string'&&!el.children.length&&!(draft?.liveSource&&(el.hasAttribute('data-num')||el.hasAttribute('data-counter')||['sales','weekly','income','callback','overview'].includes(view()?.id)&&el.closest('.data-table')&&el.tagName==='TD'&&el.cellIndex>0))){const displayText=el.hasAttribute('data-recruiting-caption')?M.cleanRecruitingCaption(o.t):o.t;el.textContent=displayText;el.toggleAttribute('data-le-empty',displayText.trim()==='');}el.style.whiteSpace=typeof o.t==='string'&&o.t.includes('\n')?'pre-line':'';el.style.fontSize='';if(o.s&&o.s!==1){const base=parseFloat(getComputedStyle(el).fontSize)||16;el.style.fontSize=(base*o.s).toFixed(2)+'px';}el.style.translate=o.x||o.y?`${(o.x||0)*unitPx()}px ${(o.y||0)*unitPx()}px`:'';el.style.color=o.c||'';el.style.visibility='';el.style.opacity='';if(o.h){if(directEditing())el.style.opacity='.28';else el.style.visibility='hidden';}}
function leListHtml(){if(!draft?.layout)return '';const L=draft.layout[layoutKey(view()?.key)]||{},rows=Object.entries(L);if(!rows.length)return '';return `<p class="mini" style="margin-top:12px"><b>이 페이지에서 바꾼 항목</b> · 지운 글자·숨긴 항목도 여기서 다시 고르거나 되돌릴 수 있어요.</p><div class="stack le-list">${rows.map(([path,o])=>{const label=typeof o.t==='string'?(o.t.trim()||'(빈 칸)'):(byPath(path)?.textContent||'항목').trim();const tags=[typeof o.t==='string'&&'글자',o.s&&'크기',(o.x||o.y)&&'위치',o.c&&'색',o.h&&'숨김'].filter(Boolean).join('·');return `<div class="editor-list"><button data-action="le-pick" data-id="${esc(path)}">${esc(label.slice(0,22))} <small>${esc(tags)}</small></button><button data-action="le-restore" data-id="${esc(path)}" aria-label="${esc(label)} 원래대로" title="원래대로">↺</button></div>`;}).join('')}</div>`;}
function numFromText(text){const m=String(text).replace(/,/g,'').match(/-?\d+(?:\.\d+)?/);return m?Number(m[0]):null;}
function applyNum(path,text){const raw=String(text).trim(),v=raw===''||/^[—–-]$/.test(raw)?null:numFromText(raw);if(raw&&!/^[—–-]$/.test(raw)&&v==null){toast('숫자로 입력해 주세요.');return false;}const before=copy(draft),errorsBefore=new Set(M.validate?M.validate(before):[]),[kind,a,b,c]=path.split(':'),member=(draft.members||[]).find(m=>m.id===a);
switch(kind){case 'm':if(!member)return false;if(b==='score'){member.scores=[...(member.scores||[])];member.scores[Number(c)]=v;}else if(b==='days')member.days=v??0;break;
case 'r':setRecords('recruiting',records('recruiting').map(r=>r.id===a?{...r,[b]:v,...(b==='booking'?{booked:v}:b==='starter'?{starters:v}:{})}:r));break;
case 'cbd':draft.callbackDays={...(draft.callbackDays||{}),[a]:v};break;
case 'qc':draft.qc={...(draft.qc||{}),[a]:v};break;
case 'g':draft.goals={...(draft.goals||{}),[a]:v};break;
case 'ic':{draft.icPlans??={};const p=draft.icPlans[a]=draft.icPlans[a]||{};if(b==='d'){const person=icMembers().find(x=>x.id===a),list=p.firstDays?.length?[...p.firstDays]:(person?.firstFive||[]).map(x=>x.sales);while(list.length<5)list.push(null);list[Number(c)]=v;while(list.length&&list.at(-1)==null)list.pop();p.firstDays=list.map(x=>x??0);}else{const scale=p.scoreScale===100?100:p.scoreScale===10?10:p.scorePercent?100:5;if(v!=null&&(v<0||v>scale)){toast(`0~${scale} 사이로 입력해 주세요.`);return false;}if(!abilities.some(([key])=>key===c))return false;p[c]=v==null?null:v*5/scale;}break;}
default:return false;}
const errors=(M.validate?M.validate(draft):[]).filter(e=>!errorsBefore.has(e));if(errors.length){draft=before;toast(errors[0]);return false;}return true;}
function applyLayout(){const L=draft?.layout?.[layoutKey(view()?.key)];if(!L||typeof L!=='object')return;for(const [path,o] of Object.entries(L))applyOne(byPath(path),o);}
function textTarget(t){if(t.closest('[data-private-recap]'))return null;const root=slideEl();for(let n=t;n&&n!==root&&root?.contains(n);n=n.parentElement){if(n.matches('input,textarea,select'))return null;if(n.hasAttribute('data-le-empty')||[...n.childNodes].some(c=>c.nodeType===3&&c.textContent.trim()))return n;}return null;}
function leClear(){if(leSel){if(leSel.isContentEditable)leCommitText();leSel.classList.remove('le-selected');}leSel=null;leBar?.remove();leBar=null;}
function leSelect(el){leClear();if(!el)return;leSel=el;el.classList.add('le-selected');const b=document.createElement('div');b.className='le-bar collapsed';b.setAttribute('role','toolbar');b.setAttribute('aria-label','선택한 글자 편집');b.innerHTML=`<button type="button" class="le-pencil" data-le="open" title="편집 도구 열기 (크기·색·숨기기)" aria-label="편집 도구 열기" aria-expanded="false">✎</button><div class="le-tools"><button type="button" data-le="smaller" title="글자 작게">가−</button><button type="button" data-le="bigger" title="글자 크게">가+</button><button type="button" data-le="text" title="더블클릭해도 수정됩니다" ${el.children.length?'disabled':''}>글자 수정</button><button type="button" data-le="hide">${pageLayout()[elPath(el)]?.h?'보이기':'숨기기'}</button><button type="button" data-le="reset">원래대로</button><button type="button" data-le="done" aria-label="선택 해제">✓</button><div class="le-colors" role="group" aria-label="글자 색"><span>글자 색</span>${LE_COLORS.map(([c,n])=>`<button type="button" data-le="color" data-color="${c}" title="${n}" aria-label="${n}" class="le-sw${c?'':' auto'}${(pageLayout()[elPath(el)]?.c||'')===c?' on':''}" style="--sw:${c||'transparent'}"></button>`).join('')}<label class="le-custom" title="직접 고르기"><input type="color" data-le-color value="${pageLayout()[elPath(el)]?.c||'#1475d1'}" aria-label="글자 색 직접 고르기"></label></div></div>`;document.body.append(b);leBar=b;lePlaceBar();}
function lePlaceBar(){if(!leBar||!leSel)return;const r=leSel.getBoundingClientRect();if(leBar.classList.contains('collapsed')){leBar.style.left=Math.max(8,Math.min(innerWidth-leBar.offsetWidth-8,r.right-leBar.offsetWidth+10))+'px';leBar.style.top=Math.max(8,r.top-leBar.offsetHeight+6)+'px';return;}leBar.style.left=Math.max(8,Math.min(innerWidth-leBar.offsetWidth-8,r.left))+'px';leBar.style.top=(r.top-leBar.offsetHeight-10<8?r.bottom+10:r.top-leBar.offsetHeight-10)+'px';}
function leUpdate(fn){const path=elPath(leSel);if(!path)return null;const L=pageLayout(true),o={...(L[path]||{})};fn(o);for(const k of Object.keys(o))if(o[k]==null||o[k]===false||(k!=='t'&&o[k]===0)||(k==='s'&&o[k]===1))delete o[k];if(Object.keys(o).length)L[path]=o;else delete L[path];if(!Object.keys(L).length)delete draft.layout[layoutKey(view()?.key)];changed();renderEditor();return o;}
function leEditText(){const el=leSel;if(!el)return;if(el.children.length){toast('여러 조각으로 된 칸입니다. 안쪽 글자를 눌러 수정해 주세요.');return;}el.dataset.leBefore=el.textContent;el.style.whiteSpace='pre-wrap';if(el.classList.contains('rt-empty'))el.textContent='';try{el.contentEditable='plaintext-only';}catch{el.contentEditable='true';}if(!el.isContentEditable)el.contentEditable='true';el.focus();const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);el.addEventListener('blur',()=>{if(el===leSel)leCommitText();},{once:true});}
function leCommitText(cancel){const el=leSel;if(!el||!el.isContentEditable)return;const typed=(el.innerText||el.textContent||'').replace(/\r/g,'').replace(/\n+$/,'');el.removeAttribute('contenteditable');el.style.whiteSpace='';if(cancel){el.textContent=el.dataset.leBefore;return;}const t=typed;if(el.dataset.text){const before=el.classList.contains('rt-empty')?'':el.dataset.leBefore;if(t.trim()!==before.trim()){const parts=el.dataset.text.split('.');let o=draft;parts.slice(0,-1).forEach(k=>{o[k]=o[k]&&typeof o[k]==='object'?o[k]:{};o=o[k];});o[parts.at(-1)]=t.trim();changed();leSel=null;leBar?.remove();leBar=null;renderCanvas();renderEditor();}else el.textContent=el.dataset.leBefore;return;}if(el.dataset.num){const path=elPath(el);if(t.trim()!==el.dataset.leBefore.trim()&&applyNum(el.dataset.num,t)){const L=pageLayout();if(path&&L[path]){delete L[path].t;if(!Object.keys(L[path]).length)delete L[path];}changed();leSel=null;leBar?.remove();leBar=null;renderCanvas();renderEditor();const again=path&&byPath(path);if(again)leSelect(again);toast('수치를 바꿨어요. 합계·비율·그래프가 함께 다시 계산됐습니다.');}else el.textContent=el.dataset.leBefore;return;}el.textContent=t;if(t!==el.dataset.leBefore){const o=leUpdate(o=>{o.t=t;});applyOne(el,o||{});if(el.closest('.story-row')){renderCanvas();renderEditor();return;}}lePlaceBar();}
document.addEventListener('click',e=>{const b=e.target.closest('[data-le]');if(!b||!leSel)return;e.preventDefault();const act=b.dataset.le,el=leSel;if(act==='open'){const open=leBar.classList.toggle('collapsed')===false;b.setAttribute('aria-expanded',String(open));b.textContent=open?'×':'✎';b.title=open?'편집 도구 닫기':'편집 도구 열기 (크기·색·숨기기)';lePlaceBar();return;}if(act==='smaller'||act==='bigger'){const o=leUpdate(o=>{o.s=Math.round(Math.max(.3,Math.min(4,(o.s||1)*(act==='bigger'?1.1:1/1.1)))*100)/100;});applyOne(el,o||{});lePlaceBar();}else if(act==='text')leEditText();else if(act==='hide'){const o=leUpdate(o=>{o.h=!o.h;});applyOne(el,o||{});if(el.closest('.story-row')){renderCanvas();renderEditor();return;}b.textContent=o?.h?'보이기':'숨기기';}else if(act==='reset'){const path=elPath(el);const L=pageLayout();delete L[path];changed();renderCanvas();const again=byPath(path);if(again)leSelect(again);}else if(act==='color'){const o=leUpdate(o=>{o.c=b.dataset.color||null;});applyOne(el,o||{});leBar?.querySelectorAll('.le-sw').forEach(x=>x.classList.toggle('on',x===b));}else if(act==='done')leClear();});
document.addEventListener('input',e=>{if(!e.target.matches?.('[data-le-color]')||!leSel)return;const el=leSel,o=leUpdate(o=>{o.c=e.target.value;});applyOne(el,o||{});leBar?.querySelectorAll('.le-sw').forEach(x=>x.classList.remove('on'));});
$('#canvas').addEventListener('pointerdown',e=>{if(!directEditing()||e.button!==0)return;if(e.target.closest('input,textarea,select'))return;if(leSel?.isContentEditable&&leSel.contains(e.target))return;const el=textTarget(e.target);if(!el){leClear();return;}e.preventDefault();if(el!==leSel)leSelect(el);const o=pageLayout()[elPath(el)]||{};leDrag={el,x:e.clientX,y:e.clientY,ox:o.x||0,oy:o.y||0,moved:false};},true);
document.addEventListener('pointermove',e=>{if(!leDrag)return;const dx=e.clientX-leDrag.x,dy=e.clientY-leDrag.y;if(!leDrag.moved&&Math.hypot(dx,dy)<4)return;leDrag.moved=true;const s=slideEl(),k=(s.getBoundingClientRect().width/s.offsetWidth)||1,u=unitPx();leDrag.nx=leDrag.ox+dx/k/u;leDrag.ny=leDrag.oy+dy/k/u;leDrag.el.style.translate=`${leDrag.nx*u}px ${leDrag.ny*u}px`;lePlaceBar();});
document.addEventListener('pointerup',()=>{if(!leDrag)return;const d=leDrag;leDrag=null;if(d.moved&&d.el===leSel)leUpdate(o=>{o.x=Math.round(d.nx);o.y=Math.round(d.ny);});});
$('#canvas').addEventListener('click',e=>{if(directEditing()&&!e.target.closest('input,textarea,select')){e.preventDefault();e.stopPropagation();}},true);
$('#canvas').addEventListener('dblclick',e=>{if(directEditing()&&leSel)leEditText();});
document.addEventListener('keydown',e=>{if(!leSel||!directEditing())return;if(leSel.isContentEditable){if(e.key==='Escape'||(e.key==='Enter'&&(e.metaKey||e.ctrlKey))){e.preventDefault();leSel.blur();}e.stopPropagation();return;}if(e.key==='Escape'){leClear();e.stopPropagation();e.preventDefault();return;}if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.('.table-wrap'))return;const step=e.shiftKey?10:2,dirs={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]};if(dirs[e.key]){e.preventDefault();e.stopPropagation();const el=leSel,o=leUpdate(o=>{o.x=(o.x||0)+dirs[e.key][0];o.y=(o.y||0)+dirs[e.key][1];});applyOne(el,o||{});lePlaceBar();}},true);
window.addEventListener('resize',()=>lePlaceBar());document.addEventListener('scroll',()=>lePlaceBar(),true);

start();


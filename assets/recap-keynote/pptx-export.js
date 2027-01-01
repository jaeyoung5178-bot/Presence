import * as M from './model.js?v=20270101-annual4';

// All content is drawn as editable PowerPoint text, tables, shapes and charts.
// The only runtime dependency is the same-origin, locally vendored bundle.
const W=13.333333,H=7.5,FONT='Malgun Gothic';
const C={ink:'142139',blue:'245AFF',pale:'EAF0FF',muted:'64748B',line:'DCE3ED',paper:'FFFFFF',soft:'F5F7FB',red:'C93232',green:'237E63'};
const CHAPTERS=[['PERFORMANCE','팀 세일즈 분석'],['RECRUITING','팀 리쿠르팅 분석'],['QUALITY CONTROL','팀원 QC · In & Out'],['WIN & HOW','Win & HOW'],['CHALLENGES','챌린지 & 개선 액션'],['LEARNING PLAN','러닝 플랜'],['TEAM TREE','팀 트리'],['PROMOTION GOAL','프로모션 골'],['OVERVIEW','전체 종합']];
const ABILITIES=[['relate','릴레이트'],['booth','부스 컨트롤'],['pitch','피치 능력'],['objection','오브젝션 대응력'],['agreement','약정서 숙련도']];
const n=M.num,fmt=v=>n(v)==null?'—':n(v).toLocaleString('ko-KR',{maximumFractionDigits:1});
const avg=v=>n(v)==null?'—':n(v).toLocaleString('ko-KR',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=v=>n(v)==null?'—':Math.round(n(v)).toLocaleString('ko-KR')+'원';
const pct=v=>n(v)==null?'—':n(v).toFixed(1)+'%';
const md=value=>/^\d{4}-\d{2}-\d{2}$/.test(String(value||''))?String(value).slice(5).replace('-','.'):'—';
const total=values=>values.reduce((a,b)=>a+(n(b)??0),0);
const text=v=>String(v??'');
const monthTitle=month=>`${month.slice(0,4)}년 ${Number(month.slice(5))}월`;
const rawText=v=>text(v).replace(/\r\n/g,'\n');
// A supplied view may have been built before the current presentation cohort.
// Keep raw draft records intact and apply the same cohort at the export boundary.
function performanceRows(d,rows) {
  const members=M.performanceMembers(d);
  if(!Array.isArray(rows))return members;
  const ids=new Set(members.map(member=>member.id));
  return rows.filter(row=>ids.has(row.id)&&!M.isPresentationExcluded(d,row));
}
const presentationRows=(d,rows)=>Array.isArray(rows)?rows.filter(row=>!M.isPresentationExcluded(d,row)):[];
function promotionPerson(d,row) {
  return [...(d.members||[]),...(d.roster||[]),...(d.currentTree||[]),...(d.tree||[])].find(person=>person.id===row.memberId)||{...row,id:row.memberId};
}
// Layout text is authoritative, including an intentionally empty string.
function layoutText(d,v,path,fallback){const key=String(v.key||'').replace(/[.#$\/\[\]]/g,'_'),value=d.layout?.[key]?.[path];return typeof value?.t==='string'?value.t:fallback;}
function box(slide,value,x,y,w,h,size=16,options={}) {
  slide.addText(rawText(value),{x,y,w,h,fontFace:FONT,fontSize:size,color:C.ink,margin:0,breakLine:false,vertAnchor:'top',
    valign:'mid',fit:'shrink',paraSpaceAfterPt:0,...options});
}
function rect(slide,x,y,w,h,fill=C.soft,line=fill,options={}) {
  slide.addShape('rect',{x,y,w,h,fill:{color:fill},line:{color:line,width:0.6},...options});
}
function line(slide,x,y,w,h,color=C.line,width=1,options={}) {
  slide.addShape('line',{x,y,w,h,line:{color,width},...options});
}
function bar(slide,value,max,x,y,w,h,color=C.blue) {
  rect(slide,x,y,w,h,C.pale);if(n(value)!=null&&value>0)rect(slide,x,y,w*Math.max(0,Math.min(1,value/Math.max(1,max))),h,color);
}
function empty(slide,message='아직 기록하지 않았습니다.') {
  box(slide,message,.7,2.8,11.9,1.1,24,{align:'center',color:C.muted});
}
function table(slide,headers,rows,x,y,widths,{fontSize=14,rowH=.44,footer=null,annual=false}={}) {
  const make=(cells,header=false,last=false)=>cells.map(value=>({text:typeof value==='object'?text(value.text):text(value),options:{bold:header||last,
    color:annual?(last?'EAC891':'F6F5F0'):header?C.paper:C.ink,fill:annual?(header?'243951':last?'1C324B':'13253B'):header?C.ink:last?C.pale:C.paper,align:'center',...(typeof value==='object'?value.options:{})}}));
  const data=[make(headers,true),...rows.map(row=>make(row))];if(footer)data.push(make(footer,false,true));
  slide.addTable(data,{x,y,w:total(widths),colW:widths,rowH,fontFace:FONT,fontSize,color:C.ink,
    margin:[.055,.07,.045,.07],border:{type:'solid',color:annual?'40516A':C.line,pt:.6},autoPage:false,verbose:false,
    valign:'middle',paraSpaceAfterPt:0});
}
function kpis(slide,values,y=1.5) {
  const gap=.18,w=(11.93-gap*(values.length-1))/values.length;
  values.forEach(([label,value,note],i)=>{const x=.7+i*(w+gap);rect(slide,x,y,w,1.02,i===0?C.ink:C.soft);
    box(slide,label,x+.16,y+.1,w-.3,.2,11,{color:i===0?'CAD5E8':C.muted});
    box(slide,value,x+.16,y+.34,w-.3,.36,26,{bold:true,color:i===0?C.paper:C.ink});
    if(note)box(slide,note,x+.16,y+.78,w-.3,.14,9,{color:i===0?'CAD5E8':C.muted});});
}
function header(slide,view,draft,index,count,logoData) {
  slide.background={color:C.paper};
  if(logoData)slide.addImage({data:logoData,x:11.58,y:.25,w:1.04,h:1.04*198/310,altText:'Presence'});
  if(view.id!=='cover'){
    const title=view.kind==='note'?view.noteTitle:view.title;
    box(slide,view.january?'06  JANUARY':view.id==='annual'?'09  MASTER PLAN':view.annualFlow&&view.c===8?'08  OVERVIEW':view.c>=0?`${String(view.c+1).padStart(2,'0')}  ${CHAPTERS[view.c]?.[0]||''}`:'CONTENTS',.7,.32,8,.25,10,{bold:true,color:C.blue});
    box(slide,view.id==='promotion'&&view.kind==='tree'?layoutText(draft,view,'1-0-1',title||''):title||'',.7,.7,10.6,.45,29,{bold:true});
    if(view.parts>1&&!['wins','challenges'].includes(view.id))box(slide,`${(view.part||0)+1} / ${view.parts}`,11.3,1.03,1.3,.2,12,{align:'right',color:C.muted});
    line(slide,.7,1.29,11.93,0,C.line);
  }
  if(!view.storyReview&&['wins','challenges'].includes(view.id))return;
  line(slide,.7,7.01,11.93,0,C.line);
  box(slide,view.id==='annual'?`${draft.teamName||'Presence'} · ${Number(draft.month.slice(0,4))+1} Master Plan`:view.id==='cover'?`Presence · ${M.leaderLabel(draft)}`:[draft.teamName||'Presence',monthTitle(draft.month),draft.leader].filter(Boolean).join(' · '),.7,7.12,10,.15,8.5,{color:C.muted});
  box(slide,`${String(index+1).padStart(2,'0')} / ${count}`,11.4,7.1,1.2,.19,9,{align:'right',color:C.muted});
}
function cover(slide,d) {
  const weeks=d.weeks||[],first=weeks[0]||{},last=weeks.at(-1)||{};
  const range=(a,b)=>a&&b?`${a.replaceAll('-','.')}–${(a.slice(0,4)===b.slice(0,4)?b.slice(5):b).replaceAll('-','.')}`:'미확인';
  box(slide,'PRESENCE · TEAM RECAP',.85,.75,7,.3,13,{bold:true,color:C.blue});
  box(slide,d.month.slice(0,4),.85,1.64,7,.4,24,{color:C.muted});
  box(slide,`${Number(d.month.slice(5))}월 리캡`,.85,2.2,8,1.05,62,{bold:true});
  box(slide,`기간   ${range(first.start,last.end)}`,.88,3.6,7.4,.8,19,{breakLine:false,lineSpacingMultiple:1.2});
  box(slide,`${d.teamName||'Presence'}
${d.leader||'임재영'}`,.88,4.9,5,.8,17,{bold:true});

  rect(slide,9.6,1.2,2.9,5.5,C.blue);box(slide,d.month.slice(5),9.8,2.35,2.5,1.5,93,{bold:true,align:'center',color:C.paper});
  box(slide,'MONTHLY\nRECAP',9.95,4.25,2.25,.8,19,{bold:true,color:C.paper,align:'center'});
}
function contents(slide,annualFlow=false,january=false) {
  const sections=annualFlow?[...CHAPTERS.slice(0,7),['OVERVIEW','전체 성과 요약'],['MASTER PLAN','마스터플랜']]:CHAPTERS;
  if(january)sections[5]=['JANUARY','1월 실행 계획'];
  sections.forEach(([en,ko],i)=>{const col=i%3,row=Math.floor(i/3),x=.7+col*4.03,y=1.65+row*1.55;
    box(slide,String(i+1).padStart(2,'0'),x,y,.54,.38,24,{bold:true,color:C.blue});
    box(slide,ko,x+.68,y,3.1,.53,19,{bold:true});box(slide,en,x+.68,y+.63,3.1,.23,10,{color:C.muted});line(slide,x,y+1.13,3.76,0);});
}
function loadClock(){
  return new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=96;
      canvas.getContext('2d').drawImage(image,0,0,96,96);
      resolve(canvas.toDataURL('image/png'));
    };
    image.onerror=()=>resolve(null);
    image.src=new URL('./hourly-clock.svg',import.meta.url).href;
  });
}
function clockMark(slide,clockData,x,y){
  if(clockData)slide.addImage({data:clockData,x,y,w:.18,h:.18,altText:'시급제'});
  else box(slide,'시급',x-.06,y,.32,.18,9,{color:'315E99',align:'center',bold:true});
}
function sales(slide,d,v,clockData,annual=false) {
  const all=performanceRows(d).sort((a,b)=>(M.financialMemberMetric(d,b).sales??0)-(M.financialMemberMetric(d,a).sales??0)),rows=v.items?performanceRows(d,v.items):all,t=M.financialTotals(d);
  box(slide,`${d.sourceNotes?.financialScope?.label?d.sourceNotes.financialScope.label+' · ':''}필드 ${md(d.weeks?.[0]?.start)}–${md(d.weeks?.at(-1)?.end)}`,.7,1.325,11.9,.18,10.5,{color:C.muted});
  if(!rows.length)return empty(slide,'이달의 워크북 기록이 없습니다.');
  const widths=[1.35,.65,2.72,2.03,2.69,.85,1.64],x=.7,y=1.58,rh=rows.length>10?.36:rows.length>9?.40:.44;
  const data=rows.map(m=>{const a=M.financialMemberMetric(d,m);return [m.name+' '+m.role,fmt(a.days),'','',money(a.income),annual&&a.hourly?'':fmt(a.reject),{text:annual&&a.hourly?'':pct(a.rate),options:{color:!annual&&a.alert?C.red:C.ink,bold:!annual&&a.alert}}];});
  table(slide,['팀원','필드일','세일즈 (건)','AVG (건/일)','실인컴',annual?'손실':'리젝',annual?'리젝 손실률':'리젝률'],data,x,y,widths,{fontSize:12.5,rowH:rh,footer:['팀 합계',fmt(t.days),fmt(t.sales),avg(t.avg),money(t.income),fmt(t.reject),pct(t.rate)]});
  const max=Math.max(1,...all.map(m=>M.financialMemberMetric(d,m).sales||0)),maxAvg=Math.max(1,...all.map(m=>M.financialMemberMetric(d,m).avg||0));
  rows.forEach((m,i)=>{const a=M.financialMemberMetric(d,m),rowY=y+(i+1.5)*rh-.065;
    if(a.hourly)clockMark(slide,clockData,x+total(widths.slice(0,4))+.49,y+(i+1.5)*rh-.09);
    bar(slide,a.sales,max,2.82,rowY,1.8,.13);box(slide,fmt(a.sales),4.68,rowY-.06,.61,.24,12,{bold:true});
    bar(slide,a.avg,maxAvg,5.54,rowY,1.14,.13,'7C9CF6');box(slide,avg(a.avg),6.73,rowY-.06,.61,.24,12,{bold:true});
  });
  box(slide,annual?'리젝 손실률     리젝에서 리섭을 뺀 '+fmt(t.reject)+'건 ÷ '+(t.hourlyCount?'성과제 ':'')+'세일즈 '+fmt(t.rejectSales)+'건':'관리 필요: 리젝률 35% 초과 · 리젝은 리섭 차감 후 기준',.7,6.49,11.9,.38,10,{color:C.muted});
}
function weekly(slide,d,v,pptx) {
  const totals=M.financialTotals(d),weeks=d.weeks,values=totals.weekly;
  if(!weeks.length)return empty(slide,'주차 기록이 없습니다.');
  if(M.financialScopeNote(d)){box(slide,'주차별 팀 세일즈',.7,1.34,11.93,.16,10.5,{color:C.muted});box(slide,M.financialScopeNote(d),.7,6.49,11.93,.38,10.5,{color:C.muted});}
  // A native chart includes an editable embedded workbook, not an image of bars.
  slide.addChart(pptx.ChartType.bar,[{name:'팀 세일즈',labels:weeks.map((_,i)=>`W${i+1}`),values:values.map(value=>n(value))}],
    {x:.75,y:1.54,w:5.45,h:4.85,barDir:'col',catAxisLabelFontFace:FONT,catAxisLabelFontSize:12,valAxisLabelFontSize:10,
      showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'0',dataLabelBkgrdColor:C.paper,
      chartColors:[C.blue],showBorder:false,valGridLine:{color:C.line,width:.4},catAxisLineShow:false,
      valAxisLineShow:false,catAxisLabelColor:C.ink,valAxisLabelColor:C.muted,showCatName:false});
  const rows=performanceRows(d,v.items),widths=[1.1,...weeks.map(()=>.76),.86];
  table(slide,['팀원',...weeks.map((_,i)=>`W${i+1}`),'합계'],rows.map(m=>[m.name,...weeks.map((_,i)=>fmt(m.scores?.[i])),fmt(M.financialMemberMetric(d,m).sales)]),7.25,1.58,widths,{fontSize:12,rowH:rows.length>10?.36:.43,footer:['팀 합계',...values.map(fmt),fmt(totals.sales)]});
}
function personalRejectionTrend(slide,d,pptx,trend){
  const {rows,combined,groups,maximum,asOf}=trend,labels=rows.map(row=>Number(row.month.slice(5))+'월'),rate=row=>(row?.rate==null?'—':pct(row.rate))+(row?.partial?' *':'');
  const visible=groups.filter(group=>group.id!=='unknown'),unknown=groups.find(group=>group.id==='unknown');
  box(slide,(asOf||'기준일 미확인')+' 필드 종료일 기준 · 실제 근무 시작일로 4개월 구분 · 경력순 정렬',.7,1.4,11.93,.19,10,{color:C.muted});
  visible.forEach((group,i)=>{
    const x=.7+i*6.1,w=5.83;
    box(slide,group.label+' · '+group.people.length+'명',x,1.75,2.1,.28,18,{bold:true});
    const extreme=(people,title)=>'기간 합산 '+(people.length>1?'공동 ':'')+title+'  '+(people.length?people.map(person=>person.name+' '+rate(person.combined)).join(' · '):'확인 기록 없음');
    box(slide,extreme(group.highest,'최고'),x+2.15,1.7,w-2.15,.2,10,{color:C.red,align:'right'});
    box(slide,extreme(group.lowest,'최저'),x+2.15,1.96,w-2.15,.2,10,{color:C.green,align:'right'});
    if(group.people.length){
      slide.addChart(pptx.ChartType.line,group.people.map(person=>({name:person.name,labels,values:person.months.map(row=>row.rate)})),{
        x,y:2.2,w,h:1.7,layout:{x:.1,y:.04,w:.62,h:.77},showLegend:false,showTitle:false,showValue:false,
        chartColors:group.people.map(person=>person.color),lineSize:2.1,lineDataSymbol:'circle',lineDataSymbolSize:4.5,
        catAxisLabelFontFace:FONT,catAxisLabelFontSize:11,valAxisLabelFontSize:9,valAxisMinVal:0,valAxisMaxVal:maximum,valAxisMajorUnit:maximum/4,
        valAxisLabelFormatCode:'0"%"',displayBlanksAs:'gap',valGridLine:{color:C.line,width:.4},
        catAxisLineShow:false,valAxisLineShow:false,catAxisLabelColor:C.ink,valAxisLabelColor:C.muted});
      M.rejectionTrendEndLabels(group.people,maximum).forEach(end=>{
        const pointX=x+w*(.1+.62*(end.index+.5)/Math.max(1,rows.length)),pointY=2.2+1.7*(.04+.77*end.point),labelY=2.2+1.7*(.04+.77*end.label),labelX=x+w*.765;
        slide.addShape('line',{x:pointX,y:Math.min(pointY,labelY),w:labelX-pointX-.04,h:Math.max(.001,Math.abs(labelY-pointY)),flipV:labelY<pointY,line:{color:end.person.color,width:.7}});
        box(slide,end.person.name+' '+rate(end.row)+(end.index<rows.length-1?' ('+labels[end.index]+')':''),labelX,labelY-.085,w*.235,.17,9,{bold:true,color:end.person.color});
      });
      table(slide,['팀원',...labels,'3개월 합산'],group.people.map(person=>[{text:person.name,options:{color:person.color,bold:true}},...person.months.map(rate),rate(person.combined)]),x,4.08,[1.25,1,1,1,1.58],{fontSize:10.5,rowH:.22});
    }else box(slide,'해당 경력의 비교 기록이 없습니다.',x,2.8,w,.3,13,{color:C.muted});
  });
  box(slide,'3개월 통합 리젝률',.7,6.42,2.3,.22,12,{color:C.muted});
  box(slide,rate(combined),2.9,6.3,1.7,.4,25,{bold:true,color:C.blue});
  box(slide,'순리젝 '+fmt(combined.netReject)+'건 / 세일즈 '+fmt(combined.sales)+'건',4.9,6.43,7.73,.2,11,{color:C.muted});
  box(slide,'리젝률은 낮을수록 좋습니다 · — 비교 기록 없음 · 통합 리젝률 = 순리젝 합계 ÷ 세일즈 합계'+(unknown?' · 시작일 확인 필요: '+unknown.people.map(person=>person.name).join('·'):'')+(combined.partial?' · * '+M.rejectionCoverageNote(d):''),.7,6.77,11.93,.18,9,{color:C.muted});
}

function unknownRejectionTrend(slide,d,pptx,trend,items){
  const people=items||trend.groups.find(group=>group.id==='unknown')?.people||[],labels=trend.rows.map(row=>Number(row.month.slice(5))+'월'),rate=row=>(row?.rate==null?'—':pct(row.rate))+(row?.partial?' *':'');
  box(slide,'근무 시작일이 확인되기 전까지 4개월 그룹에 임의 배정하지 않습니다.',.7,1.46,11.93,.3,13,{color:C.muted});
  slide.addChart(pptx.ChartType.line,people.map(person=>({name:person.name,labels,values:person.months.map(row=>row.rate)})),{
    x:.7,y:2.06,w:6.4,h:3.9,showLegend:false,showTitle:false,showValue:false,chartColors:people.map(person=>person.color),
    lineSize:2.1,lineDataSymbol:'circle',lineDataSymbolSize:5,catAxisLabelFontFace:FONT,catAxisLabelFontSize:12,
    valAxisLabelFontSize:10,valAxisMinVal:0,valAxisMaxVal:trend.maximum,valAxisMajorUnit:trend.maximum/4,valAxisLabelFormatCode:'0"%"',
    displayBlanksAs:'gap',valGridLine:{color:C.line,width:.4},catAxisLineShow:false,valAxisLineShow:false,
    catAxisLabelColor:C.ink,valAxisLabelColor:C.muted});
  table(slide,['팀원',...labels,'3개월 합산'],people.map(person=>[{text:person.name,options:{color:person.color,bold:true}},...person.months.map(rate),rate(person.combined)]),7.35,2.1,[1.38,.85,.85,.85,1.2],{fontSize:11.5,rowH:.35});
  box(slide,'근무 시작일 확인 필요 · '+people.map(person=>person.name).join(' · '),.7,6.42,11.93,.27,12,{color:C.muted});
  box(slide,'리젝률은 낮을수록 좋습니다 · — 해당 월 비교 기록 없음',.7,6.76,11.93,.18,10,{color:C.muted});
}

function rejectionTrend(slide,d,pptx,v) {
  const trend=M.rejectionTrend(d);if(!trend)return empty(slide,'리젝 추이 원본을 확인해 주세요.');
  if(v?.kind==='unknown')return unknownRejectionTrend(slide,d,pptx,trend,v.items);
  if(trend.people.length)return personalRejectionTrend(slide,d,pptx,trend);const {rows,combined}=trend,labels=rows.map(row=>Number(row.month.slice(5))+'월');
  slide.addChart(pptx.ChartType.line,[{name:'순리젝률',labels,values:rows.map(row=>row.rate)}],
    {x:.7,y:1.62,w:8.02,h:2.9,catAxisLabelFontFace:FONT,catAxisLabelFontSize:13,valAxisLabelFontSize:10,
      showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'t',dataLabelFormatCode:'0.0"%"',
      chartColors:[C.blue],lineSize:3,lineDataSymbol:'circle',lineDataSymbolSize:7,showBorder:false,
      valAxisMinVal:0,valAxisMaxVal:Math.max(50,...rows.map(row=>row.rate||0)),valAxisLabelFormatCode:'0"%"',displayBlanksAs:'gap',
      valGridLine:{color:C.line,width:.4},catAxisLineShow:false,valAxisLineShow:false,
      catAxisLabelColor:C.ink,valAxisLabelColor:C.muted,showCatName:false});
  box(slide,'3개월 통합 리젝률',9.05,1.95,3.4,.28,16,{color:C.muted});
  box(slide,pct(combined.rate)+(combined.partial?' *':''),9.05,2.45,3.4,.7,43,{bold:true,color:C.blue});
  box(slide,`순리젝 ${fmt(combined.netReject)}건 / 세일즈 ${fmt(combined.sales)}건`,9.05,3.48,3.4,.65,15,{color:C.muted});
  table(slide,['월','세일즈','입력 리젝','리섭','순리젝','리젝률'],rows.map((row,i)=>[labels[i],fmt(row.sales),fmt(row.rawReject),fmt(row.resub),fmt(row.netReject),pct(row.rate)+(row.partial?' *':'')]),.7,4.76,[2.03,1.98,1.98,1.98,1.98,1.98],{fontSize:14,rowH:.34,footer:['3개월 합계',fmt(combined.sales),fmt(combined.rawReject),fmt(combined.resub),fmt(combined.netReject),pct(combined.rate)+(combined.partial?' *':'')]});
  box(slide,'순리젝 = 입력 리젝 − 리섭 · 3개월 통합 리젝률 = 순리젝 합계 ÷ 세일즈 합계'+(combined.partial?' · * '+(M.rejectionCoverageNote(d)):''),.7,6.49,11.93,.38,10,{color:C.muted});
}

function income(slide,d,v,clockData,annual=false) {
  const t=M.financialTotals(d),all=performanceRows(d).sort((a,b)=>(M.financialMemberMetric(d,b).income??-1)-(M.financialMemberMetric(d,a).income??-1)),rows=v.items?performanceRows(d,v.items):all;
  const shown=t.incomeComplete?t.income:all.some(m=>(m.incomeWeeks||[]).some(x=>n(x)!=null))?t.knownIncome:null;
  rect(slide,.7,1.5,11.93,1.0,C.ink);box(slide,t.incomeComplete?'TEAM INCOME':'확인된 인컴',.94,1.63,3,.2,11,{color:'BBCBE3'});
  box(slide,money(shown),.94,1.97,4.9,.33,29,{bold:true,color:C.paper});
  const count=n=>n==null?'—':fmt(n)+'건';
  [['입력 리젝',count(t.rawReject)],['리섭',count(t.resub)],[annual?'손실 건수':'순리젝',count(t.reject)],[annual?'리젝 손실률':'리젝률',pct(t.rejectRate)]].forEach(([label,value],i)=>{const x=6.12+i*1.57;box(slide,label,x,1.65,1.43,.18,10,{color:'BBCBE3',align:'center'});box(slide,value,x,1.98,1.43,.28,19,{bold:true,color:C.paper,align:'center'});});
  const max=Math.max(1,...all.map(m=>M.financialMemberMetric(d,m).income||0));
  rows.forEach((m,i)=>{const a=M.financialMemberMetric(d,m),y=2.77+i*(rows.length>10?.367:.4);box(slide,String((v.part||0)*10+i+1).padStart(2,'0'),.75,y,.48,.25,13,{color:C.blue,bold:true});
    box(slide,m.name,1.36,y,1.25,.25,15,{bold:true,color:!annual&&a.alert?C.red:C.ink});box(slide,m.role,2.63,y,.65,.25,11,{color:C.muted});
    if(a.hourly)clockMark(slide,clockData,10.92,y+.035);
    bar(slide,a.income,max,3.42,y+.05,6.62,.14,i? '7C9CF6':C.blue);box(slide,money(a.income),10.27,y,2.28,.27,15,{align:'right',bold:true});});
}
function starterRegister(slide,r,v,rank,pptx){
  const {total:count,leaders,dates,retained,fields}=v.training, cohort=fields.length?{count:fields.length}:null;
  if(rank){
    const board=M.trainingRanking(r,v.training),linked=v.training.hasUplines;
    const rows=v.items||board.rows;
    const winners=v.part?[]:board.awards;
    winners.forEach((winner,i)=>{
      const width=winners.length===2?5.85:11.93,x=.7+i*6.08;
      rect(slide,x,1.52,width,.87,winner.metric==='starter'?C.blue:C.ink);
      box(slide,winner.badge,x+.18,1.78,1.65,.3,14,{color:C.paper,bold:true});
      box(slide,winner.names.join(' · '),x+1.88,1.67,width-3.18,.51,winner.names.length>1?14:20,{color:C.paper,bold:true});
      box(slide,fmt(winner.value)+'명',x+width-1.28,1.65,1.07,.52,22,{align:'right',color:C.paper,bold:true});
    });
    const columns=[linked?2.12:3.93,...(linked?[1.81]:[]),1.6,1.5,1.55,cohort?1.7:3.35,...(cohort?[1.65]:[])];
    const body=rows.map(row=>[(row.tied?'공동 ':'')+row.rank+'위   '+row.name,...(linked?[row.upper]:[]),
      {text:fmt(row.starter),options:{bold:true,color:C.blue}},fmt(row.booking),fmt(row.showup),pct(M.ratio(row.showup,row.booking)),...(cohort?[fmt(row.fieldCount)]:[])]);
    table(slide,['스타터 순위',...(linked?['상위 리더']:[]),'스타터','부킹','쇼업','쇼업률',...(cohort?['첫 필드']:[])],
      body,.7,winners.length?2.68:1.55,columns,{rowH:Math.min(.48,4.05/(body.length+2)),fontSize:13,
        footer:['팀 합계',...(linked?['']:[]),fmt(count),fmt(r.booking),fmt(r.showup),pct(M.ratio(r.showup,r.booking)),...(cohort?[fmt(cohort.count)]:[])]});
    return;
  }
  kpis(slide,[['신입 스타터',fmt(count)+'명','1일차 교육'],...(cohort?[['첫 필드',fmt(cohort.count)+'명']]:[]),...(retained.length?[['현재 잔류',retained.length+'명']]:[]),['부킹',fmt(r.booking)+'건'],['쇼업',fmt(r.showup)+'건'],['쇼업률',pct(M.ratio(r.showup,r.booking))]]);
  box(slide,'담당 리더 '+leaders.length+'명',.7,2.82,6,.3,16,{bold:true});
  const names=g=>dates.flatMap(d=>(g.byDay[d.date]||[]).map(person=>person+' '+md(d.date).replace('.','/')+(retained.includes(person)?' (잔류)':''))).join('    ');
  const linked=v.training.hasUplines;
  table(slide,['담당 리더',...(linked?['상위 리더']:[]),'인원','신입 이름 · 1일차 교육일'],leaders.map(g=>[g.leader,...(linked?[M.trainingUpline(g)]:[]),g.count+'명',{text:names(g),options:{align:'left',fontSize:11.5}}]),.7,3.27,linked?[1.04,1.1,.68,5.62]:[1.21,.81,6.42],{rowH:Math.min(.47,3.42/(leaders.length+1)),fontSize:12});
  box(slide,'교육일별 스타터',9.54,2.82,3.1,.3,16,{bold:true});
  if(slide.addChart && pptx?.ChartType?.bar){
    slide.addChart(pptx.ChartType.bar,[{name:'스타터',labels:dates.map(day=>day.label),values:dates.map(day=>day.count)}],
      {x:9.35,y:3.25,w:3.35,h:3.42,barDir:'bar',catAxisOrientation:'maxMin',catAxisLabelFontFace:FONT,catAxisLabelFontSize:11,
       valAxisLabelPos:'none',valAxisMinVal:0,valAxisMaxVal:Math.max(...dates.map(day=>day.count))+1,valGridLine:{style:'none'},
       valAxisLineShow:false,catAxisLineShow:false,showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',
       chartColors:[C.blue],dataLabelFormatCode:'0"명"',dataLabelColor:C.blue,catAxisLabelColor:C.ink,dataLabelFormatBold:true});
  }
}
function starterMovement(slide,report,flow){
  const {start,ins,outs,end}=flow;
  kpis(slide,[['월초',fmt(start)+'명'],['입사',ins.length+'명'],['퇴사',outs.length+'명'],['월말',fmt(end)+'명']]);
  box(slide,'신입 스타터 '+report.total+'명'+(report.fields.length?'  ·  첫 필드 '+report.fields.length+'명':'')+(report.retained.length?'  ·  현재 잔류 '+report.retained.length+'명':'  ·  1일차 교육'),.7,2.82,6.1,.3,16,{bold:true});
  const linked=report.hasUplines;
  table(slide,['담당',...(linked?['상위']:[]),'신입 이름 · 첫 필드일'],report.leaders.map(g=>[g.leader,...(linked?[M.trainingUpline(g)]:[]),{text:report.dates.flatMap(day=>g.byDay[day.date]||[]).map(name=>{const field=report.fields.find(f=>f.name===name);return name+(field?' '+md(field.date):'')+(report.retained.includes(name)?' (잔류)':'')}).join(' · '),options:{align:'left'}}]),.7,3.26,linked?[.83,1,4.15]:[1.18,4.80],{rowH:.46,fontSize:linked?11:12});
  for(const [x,title,list] of [[6.94,'IN · 입사',ins],[9.92,'OUT · 퇴사',outs]]){
    box(slide,title+' '+list.length+'명',x,2.82,2.69,.3,16,{bold:true});
    table(slide,['일자','이름'],list.map(row=>[md(row.date),[row.name,row.detail].filter(Boolean).join(' ')]),x,3.26,[1.05,1.65],{rowH:.46,fontSize:12});
  }
}

function recruit(slide,d,v,rank=false,pptx) {
  const r=M.reportRecruiting(d),cohort=r.firstFieldCohort;
  if(v.training)return starterRegister(slide,r,v,rank,pptx);
  if(cohort&&(d.month==='2026-10'||M.compactFinancialTables(d))){const rows=r.rows.filter(row=>(row.booking??row.booked)>=1),external=d.sourceNotes?.salesSnapshot?.confirmed===true?(cohort.externalRecruiters||[]).filter(row=>typeof row.name==='string'&&n(row.starter)!=null):[],max=Math.max(...r.rows.map(x=>x.starter??0)),names=r.rows.filter(x=>x.starter===max).map(x=>x.name).join('·');[['부킹',r.booking],['쇼업',r.showup],[Number(d.month.slice(5))+'월 첫필드',cohort.count]].forEach(([label,value],i)=>{const x=.7+i*4.03;rect(slide,x,1.48,3.85,.68,C.soft);box(slide,label,x+.15,1.63,2.1,.2,12,{color:C.muted});box(slide,fmt(value),x+2.3,1.55,1.35,.4,26,{bold:true,align:'right'});});box(slide,'쇼업률 '+pct(M.ratio(r.showup,r.booking)),4.88,2.18,3.6,.19,10,{color:C.muted});table(slide,['리쿠르터','부킹','쇼업','쇼업률',Number(d.month.slice(5))+'월 첫필드'],rows.map((row,i)=>[row.name,fmt(row.booking??row.booked),fmt(row.showup),(row.booking??row.booked)>0?pct(row.showup/(row.booking??row.booked)*100):'—',fmt(row.starter)]).concat(external.map(row=>[row.name+'(외부)','—','—','—',fmt(row.starter)])),.7,2.5,[2.3,1.0,1.0,1.45,1.5],{fontSize:13,rowH:.32,footer:[cohort.unattributed>0?'기록 합계':'전체 합계',fmt(r.booking),fmt(r.showup),'—',fmt(r.knownStarter+total(external.map(row=>n(row.starter))))]});[['booking','부킹 TOP 3','건'],['showup','쇼업 TOP 3','명']].forEach(([key,label,unit],i)=>{const sorted=[...r.rows].sort((a,b)=>(b[key]??b.booked)-(a[key]??a.booked)),top=sorted.slice(0,3),y=2.4+i*1.9;box(slide,label,8.2,y,4.43,.42,17,{bold:true});table(slide,['순위','팀원',key==='booking'?'부킹':'쇼업'],top.map(row=>[(sorted.filter(other=>(other[key]??other.booked)===(row[key]??row.booked)).length>1?'공동':'')+(sorted.findIndex(other=>(other[key]??other.booked)===(row[key]??row.booked))+1)+'위',row.name,fmt(row[key]??row.booked)+unit]),8.2,y+.5,[1.05,1.9,1.48],{fontSize:13,rowH:.31});});if(d.sourceNotes?.recruitingCaption)box(slide,M.cleanRecruitingCaption(layoutText(d,v,'2-2',d.sourceNotes.recruitingCaption)),.7,6.5,11.93,.38,10.5,{color:C.muted});return;}

  if(rank){const rows=presentationRows(d,v.items||r.rows);if(!rows.length)return empty(slide,'리쿠르팅 실적 미입력');table(slide,['랭킹 · 팀원','부킹','쇼업',cohort&&(d.month==='2026-10'||M.compactFinancialTables(d))?Number(d.month.slice(5))+'월 첫필드':cohort?'확인된 스타터':'스타터'],rows.map((row,i)=>[`${(v.part||0)*9+i+1}  ${row.name}`,fmt(row.booking??row.booked),fmt(row.showup),fmt(row.starter??row.starters)]),.7,1.65,[4.7,2.4,2.4,2.43],{rowH:cohort&&(d.month==='2026-10'||M.compactFinancialTables(d))?.37:.45,footer:[cohort?'팀 합계 · 스타터 부분 확정':'팀 합계',fmt(r.booking),fmt(r.showup),fmt(cohort?r.knownStarter:r.starter)]});if(cohort&&(d.month==='2026-10'||M.compactFinancialTables(d))){const top=M.recruitingShowupRanks(r.rows);box(slide,'쇼업률 TOP 5',.7,5.4,2,.23,13,{bold:true});table(slide,['순위','팀원','쇼업 / 부킹','쇼업률'],top.map(row=>[row.rank+'위',row.name,`${fmt(row.showup)} / ${fmt(row.booking??row.booked)}`,pct(row.showup/(row.booking??row.booked)*100)]),.7,5.72,[1.3,4.7,3.0,2.93],{fontSize:12,rowH:.17});}if(cohort)box(slide,M.cleanRecruitingCaption(layoutText(d,v,'2-1',`${Number(cohort.month.slice(5))}월 첫필드 ${fmt(cohort.count)}명`)),.7,6.51,11.9,.25,12,{color:C.muted});return;}
  [['BOOKING','부킹',r.booking],['SHOW UP','쇼업',r.showup],cohort?[`${Number(cohort.month.slice(5))}월 첫필드`,'첫필드 인원',cohort.count]:['STARTER','스타터',r.starter]].forEach(([en,ko,value],i)=>{const x=.7+i*4.03;rect(slide,x,1.75,3.76,2.55,i===0?C.ink:i===1?C.blue:C.pale);const color=i<2?C.paper:C.ink;
    box(slide,en,x+.25,2.02,3.26,.25,13,{color,bold:true});box(slide,fmt(value),x+.25,2.65,3.26,.8,56,{color,bold:true});box(slide,ko,x+.25,3.72,3.26,.25,16,{color});});
  box(slide,'부킹 → 쇼업',.85,4.92,5.3,.3,18,{color:C.muted});box(slide,pct(M.ratio(r.showup,r.booking)),.85,5.42,5.3,.55,35,{bold:true,color:C.blue});
  box(slide,'쇼업 → 스타터',6.7,4.92,5.3,.3,18,{color:C.muted});box(slide,cohort?'—':pct(M.ratio(r.starter,r.showup)),6.7,5.42,5.3,.55,35,{bold:true,color:C.blue});if(cohort)box(slide,`${Number(cohort.month.slice(5))}월 첫필드에는 이전 달 면접자도 포함됩니다.`,6.7,6.1,5.3,.45,11,{color:C.muted});
}
function qc(slide,d,v) {
  if(v.training && v.movement)return starterMovement(slide,v.training,v.movement);
  const events=M.reportEvents(d),ins=events.filter(e=>e.type==='In').length,outs=events.filter(e=>!['In','Retain'].includes(e.type)).length,start=n(d.qc?.startCount);
  if(d.month==='2026-10'&&d.sourceNotes?.salesSnapshot?.confirmed===true||M.compactFinancialTables(d)){
    const incoming=events.filter(e=>e.type==='In'),outgoing=events.filter(e=>!['In','Retain'].includes(e.type));
    for(const [i,label,count,color]of [[0,Number(d.month.slice(5))+'월 IN',ins,C.green],[1,Number(d.month.slice(5))+'월 OUT',outs,C.red]]){const x=.7+i*6.1;rect(slide,x,1.48,5.83,1.03,C.soft);box(slide,label,x+.2,1.64,3,.3,18,{color});box(slide,`${fmt(count)}명`,x+3.5,1.62,2,.55,32,{bold:true,align:'right',color});}
    table(slide,['입사 명단','상위리더'],incoming.map((e,i)=>[e.name,layoutText(d,v,`2-0-1-0-1-${i}-1`,e.owner||'—')]),.7,2.72,[2.1,3.73],{fontSize:14,rowH:.31});
    table(slide,['퇴사 명단','사유'],outgoing.map((e,i)=>[e.name,layoutText(d,v,`2-0-1-1-1-${i}-1`,e.reason||'—')]),6.8,2.72,[2.1,3.73],{fontSize:14,rowH:.31});
    box(slide,`월초 ${fmt(start)}명 · 월말 ${start==null?'—':fmt(start+ins-outs)}명`,.7,6.54,11.93,.28,12,{color:C.muted});return;
  }
  kpis(slide,[['월초 인원',fmt(start)],['In',fmt(ins)],['Out',fmt(outs)],['월말 인원',start==null?'—':fmt(start+ins-outs)]]);
  const rows=(v.items||events).filter(event=>M.reportEvents({...d,events:[event]}).length);if(!rows.length)return box(slide,'이달의 In · Out 기록이 없습니다.',.7,3.8,11.9,.8,22,{align:'center',color:C.muted});
  const md=v=>{const m=String(v||'').match(/^(?:\d{4}-)?(\d{2})-(\d{2})$/);return m?Number(m[1])+'/'+Number(m[2]):(v||'미입력');};
  if(d.month==='2026-10'&&d.sourceNotes?.salesSnapshot?.confirmed===true){table(slide,['팀원','구분','사유 · 후속 액션','상위리더'],rows.map(e=>[e.name,e.type,[e.reason||'사유 미입력',e.action].filter(Boolean).join('\n'),e.owner||'미지정']),.7,2.87,[1.4,1.2,7.72,1.61],{fontSize:10.5,rowH:rows.length>8?.36:.51});return;}
  table(slide,['팀원','일자','구분','사유 · 후속 액션','상위리더'],rows.map(e=>[e.name,e.displayDate||md(e.date),e.type,[e.reason||'사유 미입력',e.action].filter(Boolean).join('\n'),e.owner||'미지정']),.7,2.87,[1.2,1.0,1.1,7.22,1.41],{fontSize:10.5,rowH:rows.length>8?.36:.51});
}
function stories(slide,d,v) {
  const rows=v.items||[],win=v.id==='wins';if(!rows.length)return empty(slide);
  slide.background={color:'EEF7FF'};
  const baseWidths=[5.01,3.29,3.29],gap=.17,h=1.56;
  rows.forEach((row,i)=>{
    const f=M.storyContent(d,v,row,i),active=[0,1,2],widths=baseWidths,xs=[.7];
    widths.slice(0,-1).forEach(w=>xs.push(xs.at(-1)+w+gap));
    const y=1.57+i*1.73,position=new Map(active.map((slot,j)=>[slot,{x:xs[j],w:widths[j]}]));
    active.forEach((slot,j)=>slide.addShape('roundRect',{x:xs[j],y,w:widths[j],h,rectRadius:.13,fill:{color:C.paper},line:{color:C.paper,width:0}}));
    rect(slide,.87,y+.13,.7,.31,'1475D1');
    box(slide,String((v.part||0)*3+i+1).padStart(2,'0'),.87,y+.13,.7,.31,14,{bold:true,color:C.paper,align:'center'});
    const title=position.get(0),hasDetails=!win&&!!(f.cause.trim()||f.meta.trim());
    if(f.title.trim())box(slide,f.title,title.x+.24,y+(hasDetails?.52:.58),title.w-.48,hasDetails?.38:.66,19,{bold:true,align:'center'});
    if(f.cause.trim())box(slide,f.cause,title.x+.27,y+.92,title.w-.54,.4,12,{align:'center'});
    if(f.meta.trim())box(slide,f.meta,title.x+.27,y+1.32,title.w-.54,.16,9,{align:'center',color:C.muted});
    for(const [slot,label,value] of [[1,f.leftLabel,f.left],[2,f.rightLabel,f.right]]){
      const p=position.get(slot);if(!p)continue;
      if(label.trim())box(slide,label,p.x+.19,y+.15,p.w-.38,.3,18,{bold:true,color:'1475D1'});
      const detail=slot===2?[value,f.next.trim()&&[f.nextLabel,f.next].filter(Boolean).join('\n')].filter(Boolean).join('\n\n'):value;
      if(detail.trim())box(slide,detail,p.x+.19,y+.61,p.w-.38,.8,14.5);
    }
  });
}
function callback(slide,d,v) {
  const all=M.callbackMembers(d).map(m=>({...m,days:M.callbackDays(d,m),submitted:n(d.callbacks?.[m.id])})),days=all.some(m=>m.days!=null)?total(all.map(m=>m.days)):null,submitted=all.some(m=>m.submitted!=null)?total(all.map(m=>m.submitted)):null,missing=all.filter(m=>m.days==null||m.days>0&&m.submitted==null).length;
  kpis(slide,[['팀 전체 제출률',missing?'입력 중':pct(M.ratio(submitted,days))],['콜백싯 제출',`${fmt(submitted)}회`],[d.month==='2026-10'?'제출대상일수':'콜백싯 대상일',`${fmt(days)}일`],['미입력',`${missing}명`]]);
  const callbackIds=new Set(all.map(member=>member.id)),callbackRows=items=>(items||[]).filter(member=>callbackIds.has(member.id));
  const groups=(v.items||[]).map(group=>({...group,rows:callbackRows(group.rows||[]),all:callbackRows(group.all||group.rows||[])})).filter(group=>group.rows.length);if(!groups.length)return box(slide,'콜백 기록이 없습니다.',.7,4,11.9,.6,22,{align:'center'});
  groups.forEach((group,i)=>{const columns=Math.min(3,groups.length),w=(11.93-(columns-1)*.18)/columns,x=.7+i*(w+.18),people=group.all||group.rows||[],sumDays=people.some(m=>m.days!=null)?total(people.map(m=>m.days)):null,sumSub=people.some(m=>m.submitted!=null)?total(people.map(m=>m.submitted)):null,miss=people.filter(m=>m.days==null||m.days>0&&m.submitted==null).length;
    box(slide,group.name+(group.totalParts>1?` · ${group.part+1}/${group.totalParts}`:''),x,2.87,w,.35,22,{bold:true});
    box(slide,`${fmt(sumSub)}회 / ${fmt(sumDays)}일 · ${miss?'입력 중':pct(M.ratio(sumSub,sumDays))}`,x,3.35,w,.26,13,{color:C.muted});
    table(slide,['팀원',d.month==='2026-10'?'제출대상일수':'대상일','제출','제출률'],(group.rows||[]).map(m=>[m.name,fmt(m.days),m.submitted==null?'미입력':fmt(m.submitted)+(d.month==='2026-10'&&d.sourceNotes?.callbackConfirmedEntries?.[m.id]?.estimated?' · 역산':''),m.days==null?'대상일 미입력':!m.days?(d.month==='2026-10'?'—':'해당 없음'):m.submitted==null?'미입력':pct(M.ratio(m.submitted,m.days))]),x,3.88,[w*.28,w*.2,w*.24,w*.28],{fontSize:groups.length>2?10.5:12,rowH:.36});});
  box(slide,M.callbackCalendarRange(d)+' · 달력 월 전체 실제 필드일 기준 · 직접 조정값 우선 · 제출률 = 제출 ÷ 대상일',.7,6.7,11.9,.2,10,{color:C.muted});
}
function learning(slide,d,v) {
  const rows=v.items||[];if(!rows.length)return empty(slide);
  rows.forEach((row,i)=>{const x=.7+i*4.03,w=3.86;rect(slide,x,1.58,w,5.12,C.soft);box(slide,[row.track,row.period].filter(Boolean).join(' · '),x+.2,1.83,w-.4,.28,11,{color:C.blue,bold:true});
    box(slide,(row.title||'학습 기록')+(row.continuation?' · 계속':''),x+.2,2.37,w-.4,.64,22,{bold:true});
    box(slide,[row.action||'실행 내용 미입력',row.result&&'배운 점 · 기대 결과\n'+row.result].filter(Boolean).join('\n\n'),x+.2,3.22,w-.4,2.73,16,{valign:'top'});
    box(slide,[row.owner,row.due,row.status].filter(Boolean).join(' · ')||'담당자 · 일정 미입력',x+.2,6.23,w-.4,.25,10,{color:C.muted});});
}
function ic(slide,d,v) {
  const m=presentationRows(d,v.items)[0];if(!m)return empty(slide,'IC 성장 플랜이 없습니다.');const p=d.icPlans?.[m.id]||{},days=(p.firstDays?.length?p.firstDays.map(sales=>({date:'',sales})):m.firstFive||[]).slice(0,5),known=days.filter(row=>n(row.sales)!=null),sales=known.length?total(known.map(row=>row.sales)):null;
  rect(slide,.7,1.53,4.0,5.17,C.ink);box(slide,m.name,.95,1.88,3.5,.55,31,{bold:true,color:C.paper});box(slide,[m.team||'팀 미지정',m.role||'IC'].join(' · '),.95,2.55,3.5,.3,16,{color:'C4D1E6'});
  if(m.asOf)box(slide,'현재 IC · '+String(m.asOf).replaceAll('-','.'),.95,1.61,3.5,.18,9.5,{color:'C4D1E6'});
  box(slide,'실제 첫 5일 기록',.95,3.16,3.5,.26,13,{color:C.paper,bold:true});
  for(let i=0;i<5;i++){const x=.95+i*.69;box(slide,`D${i+1}\n${days[i]?.date?.slice(5)||'—'}`,x,3.58,.64,.5,10,{align:'center',color:'C4D1E6'});box(slide,fmt(days[i]?.sales),x,4.18,.64,.38,22,{bold:true,align:'center',color:C.paper});}
  box(slide,`첫 5일 확인 성과   ${fmt(sales)}건\n확인 일수 AVG   ${avg(known.length?sales/known.length:null)}\n확인 ${known.length} / 5일`,.95,5.08,3.5,1.0,16,{color:C.paper});
  const monthly=performanceRows(d).find(row=>row.id===m.id);box(slide,monthly?`월간 세일즈 ${fmt(M.financialMemberMetric(d,monthly).sales)}건 · 필드 ${fmt(monthly.days)}일`:'',.95,6.3,3.5,.2,9,{color:'C4D1E6'});
  box(slide,'다섯 가지 역량',5.07,1.65,7.1,.4,23,{bold:true});
  ABILITIES.forEach(([key,label],i)=>{const y=2.28+i*.52;box(slide,label,5.07,y,2.25,.27,14,{bold:true});bar(slide,n(p[key]),5,7.56,y+.07,3.2,.14);box(slide,n(p[key])==null?'평가 대기':p.scoreScale===100?`${fmt(p[key]*20)}/100`:p.scoreScale===10?`${fmt(p[key]*2)}/10`:p.scorePercent?`${fmt(p[key]*20)}%`:`${fmt(p[key])}/5`,11.0,y,1.36,.27,13,{align:'right',color:n(p[key])==null?C.muted:C.blue});});
  box(slide,'피치 능력: Tone of Voice · Body Language',5.07,4.96,7.1,.23,10,{color:C.muted});
  box(slide,'집중 역량',5.07,5.37,1.2,.24,11,{bold:true,color:C.blue});box(slide,p.focus||'아직 설정하지 않았습니다.',6.37,5.23,5.95,.72,12);
  for(let i=1;i<=3;i++){const x=5.07+(i-1)*2.49;box(slide,`DAY ${i}`,x,6.0,2.26,.2,10,{color:C.blue,bold:true});const value=p[`day${i}`];box(slide,value?.length>70?'상세 계획은 이어지는 페이지에서 확인합니다.':value||'계획 미입력',x,6.3,2.26,.36,12,{valign:'top'});}
}
function tree(slide,d,v,pptx,index) {
  const nodes=presentationRows(d,v.items||(Array.isArray(d.currentTree)?d.currentTree:d.tree)||[]);if(!nodes.length)return empty(slide,'저장된 팀 관계가 없습니다.');
  if(v.treeRows){const rows=nodes;return table(slide,['팀원','역할','직접 리더','이끄는 팀','구분'],rows.map(node=>[node.name,node.role,nodes.find(p=>p.id===node.parent)?.name||'최상위',node.team||'—',node.planned?'추가 예정':'기존 팀원']),.7,1.64,[2.5,1.1,2.5,4.4,1.43],{fontSize:14,rowH:.52});}
  const map=new Map(nodes.map(node=>[node.id,node])),children=id=>nodes.filter(node=>node.parent===id),roots=nodes.filter(node=>!map.has(node.parent));
  const weights=new Map(),depths=new Map();let maxDepth=0;
  function weigh(node,depth,seen=new Set()){if(seen.has(node.id))throw new Error('순환하는 팀 트리는 PPTX로 내보낼 수 없습니다.');const next=new Set([...seen,node.id]);depths.set(node.id,depth);maxDepth=Math.max(maxDepth,depth);const kids=children(node.id);const value=kids.length?kids.reduce((sum,child)=>sum+weigh(child,depth+1,next),0):1;weights.set(node.id,value);return value;}
  roots.forEach(node=>weigh(node,0));if(weights.size!==nodes.length)throw new Error('팀 트리의 루트와 리더 연결을 확인해 주세요.');
  const positions=new Map(),leafCount=roots.reduce((sum,node)=>sum+weights.get(node.id),0),span=11.65/Math.max(1,leafCount),cardW=Math.min(2.5,span*.91),cardH=.79,step=Math.min(1.25,4.32/Math.max(1,maxDepth));
  function place(node,start){const width=weights.get(node.id)*span,depth=depths.get(node.id);positions.set(node.id,{x:.84+start+width/2-cardW/2,y:1.71+depth*step,w:cardW,h:cardH});let cursor=start;children(node.id).forEach(child=>{place(child,cursor);cursor+=weights.get(child.id)*span;});}
  let cursor=0;roots.forEach(node=>{place(node,cursor);cursor+=weights.get(node.id)*span;});
  if(v.id==='annual'){
    // Reserve the full width of each branch before positioning its lead.
    const first=roots.flatMap(r=>children(r.id)), widths=first.map(n=>Math.max(2,weights.get(n.id)));
    const unit=11.9/total(widths);
    let offset=.72;
    const placeAnnual=(node,start,slots)=>{
      const depth=depths.get(node.id),width=depth===0?2.8:depth===1?Math.min(1.65,slots*unit-.08):unit*.88;
      positions.set(node.id,{x:start+(slots*unit-width)/2,y:1.54+depth*1.03,w:width,h:depth===1?.76:.62});
      let left=start;
      children(node.id).forEach(child=>{const units=weights.get(child.id);placeAnnual(child,left,units);left+=units*unit});
    };
    positions.set(roots[0].id,{x:W/2-1.4,y:1.53,w:2.8,h:.58});
    first.forEach((node,i)=>{placeAnnual(node,offset,widths[i]);offset+=unit*widths[i]});
  }
  const teamColor=node=>{let top=node;const seen=new Set();while(map.get(top.parent)?.parent&&!seen.has(top.id)){seen.add(top.id);top=map.get(top.parent);}const first=roots.flatMap(r=>children(r.id)),named={'fuse':'1F62DC','young wave':'23866F','lumo in':'7A52B8'}[String(top.team||'').trim().toLowerCase()];return named||(children(top.id).length?['1F62DC','23866F','7A52B8'][Math.max(0,first.findIndex(n=>n.id===top.id))%3]:'4A6690');};
  const nodeNames=new Map(nodes.map((node,i)=>[node.id,`org-node-${i}`]));
  nodes.forEach((node,i)=>{if(!map.has(node.parent))return;const from=positions.get(node.parent),to=positions.get(node.id),a=from.x+from.w/2,b=to.x+to.w/2;
    const edgeName=`org-edge-${i}`;slide.addShape('bentConnector3',{x:Math.min(a,b),y:from.y+from.h,w:Math.max(.001,Math.abs(a-b)),h:Math.max(.001,to.y-from.y-from.h),flipH:b<a,line:{color:v.id==='annual'?'8597AB':'7B94BF',width:v.id==='annual'?1:1.2,dashType:node.planned?'dash':'solid'},objectName:edgeName});
    pptx._recapConnections.push({slide:index+1,name:edgeName,parent:nodeNames.get(node.parent),child:nodeNames.get(node.id)});});
  nodes.forEach(node=>{const p=positions.get(node.id),root=!map.has(node.parent),fill=root?C.ink:node.planned?C.paper:C.pale;
    const role=node.planned?'추가 예정':v.id==='promotion'&&node.targetRole?node.targetRole+(node.targetGoal?' 목표':''):(node.role||''),depth=depths.get(node.id),tc=root?C.ink:teamColor(node);
    if(v.id==='annual'){
      const label=root?node.name+'  '+role:depth===1?node.name+'\n'+role:node.name;
      const color=depth===0?'2B394A':depth===1?'243951':'1B2C42';
      slide.addText(label,{...p,shape:'roundRect',fontFace:FONT,bold:true,fontSize:depth===0?15:depth===1?14:12,align:'center',valign:'mid',margin:.02,fit:'shrink',color:depth===0||depth>1&&node.name!=='LR'?'EAC891':'F6F5F0',fill:{color},line:{color:depth===0?'C5A677':'4E637C',width:.8},objectName:nodeNames.get(node.id)});return;
    }
    slide.addText([{text:node.name+(!node.planned&&depth<=1?'  '+role:''),options:{bold:true,breakLine:true,fontSize:14}},...(!node.planned&&depth<=1?[]:[{text:role,options:{fontSize:10,breakLine:depth<=1&&!!node.team}}]),...(depth<=1&&node.team?[{text:node.team,options:{fontSize:10}}]:[])],
      {...p,shape:'roundRect',fontFace:FONT,color:node.planned?tc:C.paper,align:'center',valign:'mid',margin:.055,fit:'shrink',fill:{color:node.planned?C.paper:tc},line:{color:tc,width:node.planned?2:0,dashType:node.planned?'dash':'solid'},objectName:nodeNames.get(node.id)});});
  if(v.id==='promotion'&&d.month==='2026-10'){
    const included=nodes.filter(node=>!node.removed&&!node.deleted&&!['deleted','removed'].includes(String(node.status||'').toLowerCase())),plans=new Map((d.promotions||[]).filter(row=>!M.isPresentationExcluded(d,promotionPerson(d,row))).map(row=>[row.memberId,row.targetRole])),counts={};
    included.forEach(node=>{const role=String(node.targetRole||plans.get(node.id)||node.role||'미지정').trim().toUpperCase();counts[role]=(counts[role]||0)+1;});
    const roles=['OP','AOP','TL','LR','IC'],extra=Object.keys(counts).filter(role=>!roles.includes(role));
    box(slide,[...roles,...extra].map(role=>`${role} ${counts[role]||0}명`).join(' · ')+`  |  Team H/C ${included.length}명`,.7,6.65,11.9,.23,12,{bold:true,color:C.ink});
  }else if(v.id==='annual')box(slide,d.sourceNotes.annualPlan.owner+'을 제외한 목표 리더 '+(nodes.length-1)+'명 · 팀별 인원에는 직속 리더를 포함합니다.',.7,6.65,11.9,.23,11,{color:'BDCAD9'});
  else box(slide,`${nodes.filter(node=>!node.planned).length}명${nodes.some(node=>node.planned)?` · 추가 예정 ${nodes.filter(node=>node.planned).length}명`:''}`,.7,6.65,11.9,.23,10,{color:C.muted});
  if(v.id==='promotion'&&d.promotionNote)box(slide,d.promotionNote,9.0,1.0,3.6,.95,9,{align:'right',color:C.muted,valign:'top'});
}
function promotion(slide,d,v,pptx,index) {
  if(v.kind==='tree')return tree(slide,d,v,pptx,index);
  const rows=(v.items||d.promotions||[]).filter(row=>!M.isPresentationExcluded(d,promotionPerson(d,row)));if(!rows.length)return empty(slide,'등록된 프로모션 골이 없습니다.');
  rows.forEach((row,i)=>{const x=.7+i*6.06,w=5.87,person=promotionPerson(d,row); rect(slide,x,1.58,w,5.1,C.soft);
    box(slide,person?.name||row.name||'팀원 확인 필요',x+.23,1.88,w-.46,.4,27,{bold:true});box(slide,`${person?.role||'현재 역할 미확인'} → ${row.targetRole||'목표 역할 미입력'}`,x+.23,2.48,w-.46,.3,17,{color:C.blue,bold:true});
    box(slide,row.action||'준비 액션 미입력',x+.23,3.05,w-.46,1.25,17,{valign:'top'});
    box(slide,(row.checks||[]).map(check=>`${check.done?'☑':'☐'} ${check.text}`).join('\n'),x+.23,4.56,w-.46,1.45,14,{valign:'top'});
    box(slide,[row.due||'기한 미정',row.status||'계획'].join(' · '),x+.23,6.26,w-.46,.23,11,{color:C.muted});});
}
function upcomingSchedule(slide,d) {
  const rows=[...(d.notes?.upcomingSchedule||[])].sort((a,b)=>String(a.date).localeCompare(String(b.date))||String(a.time||'').localeCompare(String(b.time||'')));
  if(!rows.length)return empty(slide,'등록된 앞으로의 일정이 없습니다.');
  rows.forEach((row,i)=>{const step=Math.min(.96,5.08/rows.length),rowH=Math.min(.79,step-.12),y=1.55+i*step,date=String(row.date||''),year=date.slice(0,4),month=Number(date.slice(5,7)),day=Number(date.slice(8,10));
    rect(slide,.7,y,11.93,rowH,C.soft);box(slide,`${year}년 ${month}월 ${day}일`,.95,y+.15,3.15,.38,19,{bold:true,color:C.blue});
    box(slide,String(row.title??''),4.23,y+.15,5.76,.39,22,{bold:true});box(slide,row.time||'',10.27,y+.19,2.05,.32,16,{align:'right',color:row.time?C.ink:C.muted});
  });
}
function ownerFeedback(slide,d) {
  const f=d.notes?.ownerFeedback;if(!f)return empty(slide,'저장된 Owner 피드백이 없습니다.');
  const owner=f.ownerName||'Owner';
  const blocks=[{label:owner,value:f.question,y:1.51,h:.84},{label:'임재영',value:f.answer,y:2.49,h:1.0},{label:owner,value:f.advice,y:3.63,h:1.50}];
  blocks.forEach(({label,value,y,h})=>{rect(slide,.7,y,11.93,h,C.soft);box(slide,label,.9,y+.13,1.45,.3,12,{bold:true,color:C.blue});box(slide,String(value??''),2.49,y+.12,9.85,h-.22,17,{valign:'top'});});
  rect(slide,.7,5.35,11.93,1.35,C.ink);box(slide,'핵심 조언',.94,5.52,1.35,.28,12,{bold:true,color:'BBCBE3'});box(slide,String(f.keyTakeaway??''),2.49,5.50,9.83,1.01,18,{bold:true,color:C.paper,valign:'top'});
}
function goalPage(slide,d,v){const g=d.goals||{},lines=v=>String(v||'').split(/\n+/).map(x=>x.trim()).filter(Boolean),tracks=[];for(const x of d.learning||[]){const key=x.track||'LEARNING';let t=tracks.find(t=>t.key===key);if(!t)tracks.push(t={key,items:[]});t.items.push(x);}
  [[g.sales==null?'—':fmt(g.sales)+'+','세일즈 · PCS'],[g.income==null?'—':Math.round(n(g.income)).toLocaleString('ko-KR'),d.month==='2026-10'?'목표 실인컴 · 원':'목표 인컴 · 원'],[g.headcount==null?'—':fmt(g.headcount)+'명','스코어링 HC']].forEach(([value,label],i)=>{const x=.7+i*4.03;rect(slide,x,1.5,3.85,1.3,C.ink);box(slide,value,x+.25,1.66,3.4,.6,34,{bold:true,color:C.paper});box(slide,label,x+.25,2.36,3.4,.25,11,{color:'BBCBE3'});});
  const column=(value,col)=>{const parts=lines(value),prefix=`2-0-1-${col}-`,L=d.layout?.[String(v.key).replace(/[.#$\/\[\]]/g,'_')]||{};let count=parts.length;for(const path of Object.keys(L))if(path.startsWith(prefix)&&/^\d+$/.test(path.slice(prefix.length)))count=Math.max(count,Number(path.slice(prefix.length)));return Array.from({length:count},(_,i)=>layoutText(d,v,prefix+(i+1),parts[i]||'')).join('\n\n');};const plan=tracks.map((t,i)=>{const children=[t.key,...t.items.flatMap(x=>[x.title,...(x.action?[x.action]:[])])];return children.map((value,j)=>layoutText(d,v,`2-0-1-2-${i+1}-${j}`,value)).join('\n');}).join('\n\n');const cols=[['GOAL',column(g.focus,0)],['ACTION',column(g.actions,1)],['LEARNING PLAN',plan]];
  cols.forEach(([title,body],i)=>{const x=.7+i*4.03;box(slide,title,x,3.1,3.8,.3,15,{bold:true,color:C.blue});line(slide,x,3.48,3.8,0);box(slide,body,x,3.6,3.8,2.6,13,{valign:'top',bold:i===0});});
  if(g.reward){rect(slide,.7,6.35,11.93,.32,C.soft);box(slide,`REWARD   ${layoutText(d,v,'2-0-2-1',g.reward)}`,.85,6.39,11.6,.24,11,{bold:true});}}
function overview(slide,d,v) {
  const t=M.financialTotals(d),r=M.reportRecruiting(d),rows=performanceRows(d).map(m=>({...m,days:M.callbackDays(d,m),submitted:n(d.callbacks?.[m.id])})),cbDays=total(rows.map(m=>m.days)),cbSub=total(rows.map(m=>m.submitted)),missing=rows.filter(m=>m.days==null||m.days>0&&m.submitted==null).length,g=d.goals||{};
  rect(slide,.7,1.52,11.93,1.3,C.blue);box(slide,`${Number(d.month.slice(5))}월 팀 성과 요약`,.97,1.85,8.6,.54,29,{bold:true,color:C.paper});box(slide,fmt(t.sales),10.3,1.81,2.0,.64,44,{bold:true,color:C.paper,align:'right'});
  if(d.headline||d.wins?.[0]?.title)box(slide,d.headline||d.wins[0].title,.97,2.47,8.8,.22,12,{color:C.paper});
  const values=[['AVG',avg(t.avg),`필드 ${fmt(t.days)}일`],[t.incomeComplete?'TEAM INCOME':'확인된 인컴',money(t.incomeComplete?t.income:(performanceRows(d).some(m=>(m.incomeWeeks||[]).some(value=>n(value)!=null))?t.knownIncome:null)),'입력 급여 주차 합계'],['REJECTION',pct(t.rate),'리섭 차감 후 기준'],v.training?['신입 스타터',fmt(v.training.total)+'명',[v.training.fields.length?'첫 필드 '+v.training.fields.length+'명':'담당 리더 '+v.training.leaders.length+'명',v.training.retained.length?'현재 잔류 '+v.training.retained.length+'명':''].filter(Boolean).join(' · ')]:[r.firstFieldCohort?'첫필드 인원':'RECRUITING',`${fmt(r.firstFieldCohort?r.firstFieldCohort.count:r.starter)}명`,`부킹 ${fmt(r.booking)} · 쇼업 ${fmt(r.showup)}`],['CALLBACK',missing?'입력 중':pct(M.ratio(cbSub,cbDays)),`${missing?'—':fmt(cbSub)}회 / ${cbDays}일 · 미입력 ${missing}명`],['LEARNING',`${(d.learning||[]).length}개`,'회고와 다음 달 계획']];
  values.forEach(([label,value,note],i)=>{const x=.7+(i%3)*4.03,y=3.07+Math.floor(i/3)*1.15;box(slide,label,x,y,3.78,.24,11,{color:C.muted,bold:true});box(slide,value,x,y+.36,3.78,.43,26,{bold:true});box(slide,note,x,y+.87,3.78,.19,10,{color:C.muted});});
  rect(slide,.7,5.68,11.93,.94,C.soft);const nextMonth=new Date(Date.UTC(Number(d.month.slice(0,4)),Number(d.month.slice(5)),1)),nextLabel=`${nextMonth.getUTCFullYear()}년 ${nextMonth.getUTCMonth()+1}월\nNEXT GOAL`;box(slide,nextLabel,.93,5.84,1.6,.5,12,{color:C.blue,bold:true});
  const nextGoal=[g.sales!=null&&g.sales!==''&&'세일즈 '+fmt(g.sales)+'+',g.income&&'인컴 '+money(g.income),g.avg!=null&&g.avg!==''&&'AVG '+avg(g.avg),g.recruit!=null&&g.recruit!==''&&'스타터 '+fmt(g.recruit)+'명',g.callback!=null&&g.callback!==''&&'콜백 '+fmt(g.callback)+'%'].filter(Boolean).join(' · ')||'다음 달 목표 미입력';
  box(slide,layoutText(d,v,'2-2-1-0',nextGoal),2.72,5.82,9.55,.65,14,{bold:true});
}

// Private year-end review. Keep editable data charts and the ledger in step
// with the browser, including the distinction between training and hiring.
function yearSales(slide,v,pptx){
  const c=v.comparison,p=c.prior,q=c.now;
  box(slide,'필드 '+(q.days-p.days)+'일 증가      세일즈 '+(p.sales-q.sales)+'건 감소',.7,1.54,7.2,.49,24,{bold:true});
  box(slide,c.period,8.03,1.59,4.6,.35,12,{align:'right',color:C.muted});
  line(slide,.7,2.2,11.93,0,C.ink);
  const change=(a,b)=>(b>a?'+':'−')+pct(Math.abs((b-a)*100/a));
  box(slide,'팀 전체 실적',.7,2.48,5.62,.38,18,{bold:true});
  table(slide,['항목','11월','12월','증감률'],[
    ['필드 일수',p.days+'일',q.days+'일',change(p.days,q.days)],
    ['세일즈',p.sales+'건',q.sales+'건',change(p.sales,q.sales)],
    ['하루 평균',avg(p.avg)+'건',avg(q.avg)+'건',change(p.avg,q.avg)]
  ],.7,3.01,[1.51,1.39,1.39,1.35],{fontSize:14,rowH:.57});
  box(slide,'12월 마지막 두 주',6.86,2.48,5.76,.38,18,{bold:true});
  [['세일즈',c.weekly.slice(2),'0"건"'],['하루 평균',c.rates,'0.00']].forEach(([title,values,format],i)=>{
    box(slide,i?title+' (건)':title,6.86,3.3+i*1.25,1.30,.42,13,{bold:true});
    slide.addChart(pptx.ChartType.bar,[{name:title,labels:['4주 차','3주 차'],values:[...values].reverse()}],{
      x:8.06,y:2.94+i*1.25,w:4.57,h:1.19,barDir:'bar',catAxisLabelFontFace:FONT,catAxisLabelFontSize:11,
      showLegend:false,showTitle:false,showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:format,
      dataLabelColor:C.ink,dataLabelFormatBold:true,dataLabelFormatFontSize:11,chartColors:['2455CF','96AAC5'],
      showBorder:false,valGridLine:{style:'none'},catAxisLineShow:false,valAxisLabelPos:'none',valAxisMinVal:0,
      valAxisMaxVal:Math.max(...values)*1.35,valAxisLineShow:false,catAxisLabelColor:C.ink,showCatName:false
    });
  });
  line(slide,.7,5.72,11.93,0);
  box(slide,'4주 차에는 필드가 '+c.dayDrop+'일 줄었고, 하루 평균은 '+avg(c.rates[0])+'건에서 '+avg(c.rates[1])+'건으로 올랐어요.',.7,5.96,11.93,.37,17,{bold:true});
  box(slide,c.ask,.7,6.44,11.93,.3,14,{color:C.muted});
}
function yearStories(slide,d,v){
  v.items.forEach((r,i)=>{
    const f=M.storyContent(d,v,r,i),y=1.52+i*1.74;
    if(i)line(slide,.7,y-.16,11.93,0);
    box(slide,String(i+1).padStart(2,'0'),.7,y,3.57,.29,13,{bold:true,color:C.blue});
    box(slide,f.title,.7,y+.4,3.74,.42,16,{bold:true});
    if(f.cause||f.meta)box(slide,[f.cause,f.meta].filter(Boolean).join(' '),.7,y+.9,3.74,.59,12,{color:C.muted,valign:'top'});
    [[f.leftLabel,f.left],[f.rightLabel,[f.right,f.next].filter(Boolean).join(' ')]].forEach(([k,b],j)=>{
      const x=4.8+j*4;
      box(slide,k,x,y,3.8,.32,13,{bold:true,color:C.blue});
      box(slide,b,x,y+.41,3.8,1.05,14,{valign:'top'});
    });
  });
}
function yearClose(slide,d,v){
  const t=M.financialTotals(d),r=M.reportRecruiting(d),s=v.training,f=M.trainingMovement(d);
  [['세일즈',fmt(t.sales)+'건','필드 '+fmt(t.days)+'일 · 하루 평균 '+avg(t.avg)+'건'],
   ['면접 쇼업',fmt(r.showup)+'건','부킹 '+fmt(r.booked)+'건 · 쇼업률 '+pct(M.ratio(r.showup,r.booked))],
   ['신입 스타터',s.total+'명','첫 필드 '+s.fields.length+'명 · 현재 잔류 '+s.retained.length+'명']].forEach(([k,m,l],i)=>{
    const x=.7+i*4.08;
    box(slide,k,x,1.64,3.72,.35,16,{bold:true});
    box(slide,m,x,2.1,3.72,.74,38,{bold:true,color:i===2?C.blue:C.ink});
    box(slide,l,x,3,3.74,.32,13,{color:C.muted});
  });
  const rows=[
    ['팀 인원',f.end==null?null:fmt(f.end)+'명','월초 '+fmt(f.start)+'명 · 입사 '+f.ins.length+'명 · 퇴사 '+f.outs.length+'명'],
    ['인컴',t.income==null?null:money(t.income),t.hourlyCount?'시급제 '+t.hourlyCount+'명 포함':'정산 기간 기준'],
    ['리젝 손실률',t.rejectRate==null?null:pct(t.rejectRate),'손실 '+fmt(t.reject)+'건 ÷ '+(t.hourlyCount?'성과제 ':'')+fmt(t.rejectSales)+'건']
  ].filter(([,v])=>v!=null);
  rows.forEach(([k,m,l],i)=>{
    const y=3.63+i*.67;
    line(slide,.7,y,11.93,0);box(slide,k,.7,y+.13,2.45,.41,15,{bold:true});
    box(slide,m,3.37,y+.13,3.51,.42,17,{bold:true});box(slide,l,7.21,y+.13,5.38,.41,14,{color:C.muted});
  });
  line(slide,.7,5.66,11.93,0);
  box(slide,d.sourceNotes.annualPlan.year+' Master Plan',.7,6.04,2.76,.43,18,{fontFace:'Georgia',color:C.blue});
  box(slide,'누군가의 첫날을 이끌 다섯 리더를 어떻게 키울까요?',3.74,6.02,8.89,.5,19,{bold:true});
}
function yearJanuary(slide,d){
  const j=d.sourceNotes.annualPlan.months[0],g=d.goals;
  const focus=g.focus.split(/\n+/).filter(Boolean),actions=g.actions.split(/\n+/).filter(Boolean);
  [['팀 부킹',j.b+'건'],['쇼업',j.s+'건'],['첫 필드',j.t+'명'],['첫 LR 승급',j.r+'명']].forEach(([k,m],i)=>{
    box(slide,k,.72+3.03*i,1.73,2.77,.35,16,{bold:true});
    box(slide,m,.72+3.03*i,2.15,2.77,.78,36,{bold:true,color:i===2?C.blue:C.ink});
  });
  const advice=['나가고 싶어도 못 나간 날이 있었는지 배정표를 펴고 같이 물어봐요.','첫 교육이 끝나면 오후 6시 전까지 전화해서 함께 나갈 날짜를 잡아요.'];
  focus.forEach((h,i)=>{
    const y=3.39+1.56*i;
    line(slide,.7,y,11.93,0);box(slide,'0'+(i+1),.7,y+.35,.55,.42,15,{bold:true,color:C.blue});
    box(slide,h,1.4,y+.32,4,.56,19,{bold:true});
    box(slide,actions[i],5.67,y+.34,6.94,.38,16,{bold:true});
    box(slide,advice[i],5.67,y+.83,6.94,.49,14,{color:C.muted});
  });
}

// Extend the existing Hub download from the same private annual views as the player.
function annualPage(slide, d, v, pptx, index, count, media={}) {
  const a=d.sourceNotes?.annualPlan, hist=d.sourceNotes?.recruitingPlan;
  if(!a || !hist)throw new Error('연간 계획의 원본을 확인해 주세요.');
  const all=a.months.at(-1), start=a.months[0], owner=a.owner;
  const aim=x=>Math.ceil(x*hist.goal/hist.leaders);
  const roleAt=(person,month=12)=>Object.entries(person.changes||{}).filter(([m])=>+m<=month).at(-1)?.[1]||'LR';
  const pearl='F6F5F0',gold='EAC891',ink='0C192B',mist='BDCAD9';
  slide.background={color:ink};
  const note=(s,y=6.27)=>box(slide,s,.73,y,11.83,.5,14,{color:mist});
  const topic=(s,y=1.52)=>box(slide,s,.7,y,11.93,.55,21,{bold:true,color:gold});
  const panel=(...args)=>{
    const opts=args.pop();
    table(slide,...args,{...opts,annual:true});
  };
  const head=s=>{
    if(media.logo)slide.addImage({data:media.logo,x:11.66,y:.31,w:.89,h:.57,altText:'Presence'});
    box(slide,a.year+' Master Plan',.7,.24,7.8,.25,14,{fontFace:'Georgia',color:gold});
    box(slide,s,.68,.62,10.96,.52,28,{bold:true,color:pearl});
    line(slide,.7,1.29,11.93,0,'48596C');
    line(slide,.7,7.01,11.93,0,'48596C');
    box(slide,'Presence     /     '+a.year+' Master Plan',.71,7.1,9,.19,9,{color:mist});
    box(slide,(index+1)+' / '+count,11.4,7.1,1.2,.19,9,{color:mist,align:'right'});
  };
  const cm=x=>x+'명',num=x=>fmt(x)+'건';
  switch(v.kind){
    case 'cover':case 'tree':{
      const yearEnd=v.kind==='cover', period=yearEnd?all:start, roster=a.plan.filter(p=>p.start<=period.m);
      const items=[{id:'root',name:owner,role:yearEnd?'Owner':'·  12월 Owner 목표',parent:''},...roster.map(p=>({id:p.id,parent:p.parent||'root',name:roleAt(p,period.m),role:p.parent?'':cm(roster.filter(j=>j.id.startsWith(p.id)).length)}))];
      const counts=['OP','AOP','TL','LR'].map(r=>r+' '+cm(roster.filter(p=>roleAt(p,period.m)===r).length));
      head(period.m+'월 목표　직속 '+cm(period.first)+'과 그 아래 '+cm(period.count-period.first)+'　총 '+cm(period.count));
      tree(slide,d,{...v,items},pptx,index);
      if(yearEnd){
        box(slide,counts.join('    '),6.91,4.94,5.54,.4,16,{bold:true,color:gold,align:'right'});
        box(slide,'현재 '+cm(a.actual.count)+'  →  분리 전 '+cm(a.actual.count+start.r)+'  →  잔류 '+cm(start.count)+'  →  연말 '+cm(all.count),6.96,5.55,5.49,.46,13,{color:pearl,align:'right'});
        box(slide,a.qs.map(q=>'Q'+q.idx+'   '+cm(q.count)).join('     '),6.96,6.05,5.49,.34,12,{color:mist,align:'right'});
      }else{
        box(slide,counts.join('     '),.75,5.04,11.83,.48,20,{bold:true,color:gold,align:'center'});
        box(slide,'1월 팀 목표     부킹 '+num(start.b)+'      쇼업 '+num(start.s)+'      첫 필드 '+cm(start.t),.75,5.82,11.83,.42,16,{color:pearl,align:'center'});
      }
      return;
    }
    case 'finish':{
      if(media.closing)slide.addImage({data:media.closing,x:0,y:0,w:W,h:H,altText:'연말 목표'});
      if(media.logo)slide.addImage({data:media.logo,x:.82,y:.62,w:1,h:.64,altText:'Presence'});
      box(slide,a.year+' Master Plan     /     12월 목표',.81,2.12,6.5,.39,16,{fontFace:'Georgia',color:gold});
      box(slide,owner+' Owner',.78,2.74,6.56,.82,44,{bold:true,color:gold});
      box(slide,'다섯 팀, 리더 '+cm(all.count),.78,3.69,6.56,.81,40,{bold:true,color:pearl});
      box(slide,'다섯 리더가 각자 누군가의 첫날을\n이끌 수 있는 팀을 만들고 싶어요.',.82,4.9,6.32,1.03,18,{color:mist});
      return;
    }
    case 'start':{
      const before=a.actual.count+start.r;
      head('1월 브랜치아웃 후 '+cm(start.count)+'과 다시 출발합니다');
      topic('직속 한 명과 하위 리더 한 명을 더 키우고 분리를 준비해요.');
      panel(['시점','내 직속','그 아래','전체 리더'],[
        [hist.year+'년 12월 말',cm(a.actual.first),cm(a.actual.count-a.actual.first),cm(a.actual.count)],
        ['분리 직전',cm(a.actual.first+1),cm(before-a.actual.first-1),cm(before)],
        ['상위 오너 팀으로 이동',cm(a.actual.first+1-start.first),cm(before-start.count-(a.actual.first+1-start.first)),cm(before-start.count)]
      ],.7,2.47,[4.73,2.4,2.4,2.4],{rowH:.65,fontSize:18,footer:['분리 후 내 팀',cm(start.first),cm(start.count-start.first),cm(start.count)]});
      note('직속 4명 포함 10명, 본인 제외 2주 연속 생산성과 개인 요건을 확인해요. 조건이 부족하면 분리를 미뤄요.');return;
    }

    case 'road':{
      const moves=total(a.months.map(m=>m.move)),promotions=total(a.months.slice(1).map(m=>m.r));
      head('1월 '+cm(start.count)+'에서 12월 '+cm(all.count)+'까지');
      topic('매달 첫 LR 승급 '+cm(hist.goal)+'을 목표로 합니다.');
      const labels=a.months.map(m=>m.m+'월');
      slide.addChart(pptx.ChartType.bar,[{name:'직속 리더',labels,values:a.months.map(m=>m.first)},{name:'하위 리더',labels,values:a.months.map(m=>m.count-m.first)}],{
        x:.72,y:2.16,w:11.9,h:2.68,barDir:'col',barGrouping:'stacked',catAxisLabelFontFace:FONT,catAxisLabelFontSize:11,
        showLegend:true,legendPos:'t',legendColor:pearl,legendFontSize:11,legendFontFace:FONT,showTitle:false,
        showValue:true,dataLabelPosition:'ctr',dataLabelFormatCode:'0',dataLabelColor:ink,dataLabelFormatBold:true,dataLabelFormatFontSize:11,
        chartColors:[gold,'A7C0D6'],chartArea:{fill:{color:ink}},plotArea:{fill:{color:ink}},showBorder:false,
        valGridLine:{color:'394B5E',width:.45},valAxisMinVal:0,valAxisMaxVal:25,valAxisMajorUnit:5,showCatName:false,
        catAxisLineShow:false,valAxisLineShow:false,catAxisLabelColor:pearl,valAxisLabelColor:mist,valAxisLabelFontSize:10
      });
      a.qs.forEach((q,i)=>box(slide,'Q'+q.idx+'   '+cm(q.count)+'     '+['직속 5명','첫 AOP','두 번째 AOP','첫 OP'][i],.7+i*3,4.96,2.93,.37,14,{bold:true,color:pearl,align:'center'}));
      line(slide,.7,5.58,11.93,0,'48596C');
      topic('1월 잔류 '+cm(start.count)+' + 2~12월 첫 승급 '+cm(promotions)+' − 추가 이동·이탈 '+cm(moves)+' = 연말 '+cm(all.count),5.76);
      note('2월·7월·10월에 한 명씩 변동을 반영했어요. 추가 이동·이탈이 5명이면 23명, 7명이면 21명이 남아요.',6.35);return;
    }
    case 'first':case 'second':{
      const offset=v.kind==='first'?0:6,list=a.months.slice(offset,offset+6),sum=k=>total(list.map(m=>m[k]));
      const tasks=['담당 리더와 이동 인원 협의','첫 교육 진행 맡기기','첫 필드 동행 일정 잡기','두 팀이 각자 신입과 동행','TL 후보가 두 명의 피치 코칭','두 팀이 교육과 동행 주도','새 팀이 직속 두 명 육성','직속 세 명과 동행 점검','세 팀이 30일 면담 주도','OP 팀 후임 리더 선정','독립 뒤 역할 분담 연습','승급 요건과 후임 점검'];
      head(v.title+' 계획　'+(offset?'9월에 두 번째 AOP, 12월에 첫 OP':'6월까지 직속 5명 포함 리더 15명'));
      box(slide,v.title+' 팀 합계     부킹 '+num(sum('b'))+'     쇼업 '+num(sum('s'))+'     첫 필드 '+cm(sum('t'))+'     첫 LR 승급 '+cm(sum('r')),.7,1.55,11.93,.4,16,{bold:true,color:gold});
      panel(['월','직속','전체','월말 목표','맡길 일'],list.map(m=>[m.m+'월',cm(m.first),cm(m.count),m.short,tasks[m.m-1]]),.7,2.24,[.91,1.06,1.06,4.57,4.33],{fontSize:14,rowH:.5});
      a.qs.slice(offset/3,offset/3+2).forEach((q,i)=>{
        const x=.7+i*6.11;
        box(slide,'Q'+q.idx+'   '+q.title+'   ·   '+cm(q.count),x,6,5.8,.34,15,{color:gold,bold:true});
        box(slide,'부킹 '+num(q.b)+'    쇼업 '+num(q.s)+'    첫 필드 '+cm(q.t),x,6.43,5.8,.29,13,{color:mist});
      });return;
    }
    case 'teams':{
      const sizes=a.labels.map((_,i)=>a.plan.filter(p=>Number(p.id[0])===i+1).length),top=sizes[0]+sizes[1];
      head('다섯 팀에서 다음 리더가 자라는 과정');
      topic('큰 두 팀에 '+cm(top)+'이 있어요. 다른 세 팀도 직접 첫 교육을 맡아요.');
      const groups=a.labels.map((label,i)=>{const team=a.plan.filter(p=>Number(p.id[0])===i+1);return [label,...a.qs.map(q=>{const size=team.filter(p=>p.start<=q.to).length;return size?cm(size):'준비 중'}),['OP','AOP','TL','LR'].map(r=>[r,team.filter(p=>roleAt(p)===r).length]).filter(row=>row[1]).map(row=>row.join(' ')).join(' · ')]});
      panel(['직속 리더 목표','3월','6월','9월','12월','연말 직급별 인원'],groups,.7,2.35,[2.28,1.26,1.18,1.18,1.18,4.85],{fontSize:14,rowH:.53,footer:['전체',...a.qs.map(q=>cm(q.count)),owner+' 제외']});
      note('팀별 인원은 직속 리더를 포함합니다. 첫 OP의 후임은 독립 전에 남을 다섯 명과 직접 첫 교육을 진행해요.',6.32);return;
    }
    case 'recruiting':{
      const pr=M.trainingReport(d);
      if(pr?.fields.length){
        const b=pr.fields.length,actual=b/pr.total,better=Math.min(100,Math.ceil(100*actual-1e-8)+10);
        head('Q1에 매달 첫 필드 '+cm(start.t)+'을 만들려면');
        [['팀 부킹',num(start.b)],['면접 쇼업',num(start.s)],['첫 필드',cm(start.t)],['첫 LR 승급',cm(start.r)]].forEach(([k,m],i)=>{
          const x=.7+i*3.03;box(slide,k,x,1.63,2.86,.35,15,{color:mist,bold:true});
          box(slide,m,x,2.06,2.86,.77,36,{bold:true,color:i===2?gold:pearl});
        });
        panel(['첫 교육 기준','스타터','첫 필드 비율','첫 필드'],[
          ['12월 실적',cm(pr.total),pct(actual*100),cm(b)],
          ['12월 비율 유지',cm(Math.ceil(start.t*pr.total/b)),pct(actual*100),cm(start.t)],
          ...(better>actual*100+1e-8?[['개선 가정',cm(Math.ceil(start.t*100/better)),pct(better),cm(start.t)]]:[])
        ],.7,3.11,[3.53,2.8,2.8,2.8],{fontSize:15,rowH:.52});
        box(slide,'첫 교육 당일 오후 6시 전에 전화하고 첫 현장에 동행할 리더와 날짜를 잡아요.',.7,5.52,11.93,.48,18,{bold:true,color:gold});
        note('개인 기록 환산     첫 승급 '+cm(hist.goal)+'당 부킹 '+num(aim(hist.bookings))+' · 쇼업 약 '+num(aim(hist.shows))+' · 확인된 첫 필드 약 '+cm(aim(hist.fields))+'     /     '+cm(hist.leaders)+' 사례 기준',6.28);return;
      }
      head('내 기록으로 리더 '+cm(hist.goal)+'을 역산하면');
      topic(hist.year+'년 직접 부킹에서 확인한 첫 승급 '+cm(hist.leaders)+' 기준');
      const actual=[hist.bookings,hist.shows,hist.fields,hist.leaders],format=(n,i)=>i<2?num(n):cm(n);
      panel(['구분','직접 부킹','쇼업','첫 필드','첫 LR 승급'],[
        ['연간 기록',...actual.map((n,i)=>format(n,i)+(i===2?' 이상':''))],
        ['개인 기록 환산',...actual.map((n,i)=>format(aim(n),i))]
      ],.7,2.44,[3.13,2.2,2.2,2.2,2.2],{fontSize:17,rowH:.75});
      note('승급 사례가 '+cm(hist.leaders)+'이라 모집 규모를 가늠할 때 참고해요. 개인 월 최고 부킹은 '+num(hist.peak)+'이에요.');return;
    }
    case 'cases':{
      const cases=[...hist.cases].sort((a,b)=>a.days-b.days);
      head('첫 필드에서 리더가 되기까지 '+cases[0].days+'~'+cases.at(-1).days+'일');
      box(slide,owner+' 직접 부킹 '+num(hist.bookings)+'   ·   쇼업 '+num(hist.shows)+'   ·   확인된 첫 필드 최소 '+cm(hist.fields)+'   ·   첫 승급 '+cm(hist.leaders),.7,1.58,11.93,.38,16,{bold:true,color:gold});
      panel(['면접','첫 필드','첫 LR 승급','필드부터 승급','승급일 누적 부킹','면접~승급 부킹'],cases.map(c=>[md(c.interview),md(c.first),md(c.hit),c.days+'일',num(c.booked),num(c.range)]),.7,2.25,[1.38,1.55,1.66,2.32,2.58,2.44],{fontSize:14,rowH:.55});
      box(slide,'누적 부킹은 1월 1일부터, 기간 부킹은 각 면접일부터 승급일까지 집계했어요.',.7,4.66,11.93,.35,13,{color:mist});
      [['첫날','함께 시범 보이기'],['7일째','막힌 한마디 연습'],['14일째','혼자 끝까지 상담'],['30일째','계속할 마음과 목표 듣기']].forEach(([day,how],i)=>{
        const x=.7+i*3.01;
        line(slide,x,5.34,2.8,0,'70859A');
        box(slide,day,x,5.59,2.86,.32,16,{color:gold,bold:true});
        box(slide,how,x,6.1,2.86,.5,15,{color:pearl,bold:true});
      });return;
    }
    case 'goals':{
      head('6월에 인원 기준을 채우고 12월에 Owner 도전');
      panel(['직급','최소 직속','최소 전체','연말 목표'],['TL','AOP','OP','Owner'].map(r=>[r,...a.thresholds[r].map(cm),r==='Owner'?owner:cm(a.plan.filter(p=>roleAt(p)===r).length)]),.7,1.72,[1.55,1.6,1.6,1.62],{fontSize:14,rowH:.61});
      box(slide,'첫 OP 아래 10명의 팀 구성',7.5,1.73,5.08,.39,17,{color:pearl,bold:true});
      box(slide,'AOP 팀 6명   ·   2명   ·   1명   ·   1명',7.5,2.26,5.09,.38,15,{color:gold,bold:true});
      panel(['분리 전','하위 배분','독립','잔류'],[['연말 25명','5명씩','6명','19명'],['육성 후 27명','6명씩','7명','20명']],7.5,2.9,[1.64,1.38,.99,1.12],{fontSize:13,rowH:.57});
      box(slide,'본인 제외, 직속 포함. Owner 생산성과 개인 요건은 상위 오너와 확인해요.',.7,4.97,11.93,.34,13,{color:mist});
      line(slide,.7,5.53,11.93,0,'70859A');
      box(slide,'5명씩 나누면 후임 AOP의 하위 리더가 4명으로 줄어요.',.7,5.77,11.93,.42,19,{bold:true,color:gold});
      note('연말 이후 작은 세 팀에서 LR 2명을 더 키우면 AOP 팀 6명을 유지해요. 독립 후 양쪽의 직급과 생산성 조건도 확인해요.',6.32);return;
    }
    default:throw new Error('알 수 없는 마스터플랜 페이지입니다.');
  }
}

export function buildPptx({draft,views,month,logoData,planMedia,clockData},PptxGenJS) {
  if(typeof PptxGenJS!=='function')throw new Error('PPTX 생성기를 불러오지 못했습니다.');
  const errors=M.validate(draft);if(errors.length)throw new Error(errors.join('\n'));
  if(month&&month!==draft.month)throw new Error('선택 월과 리캡 월이 다릅니다.');
  if(!Array.isArray(views)||!views.length)throw new Error('내보낼 리캡 페이지가 없습니다.');
  const d=M.clone(draft),pages=M.yearPresentation(d,M.clone(views)).filter(v=>{
    if(v.id!=='ic')return true;
    if(Array.isArray(v.items)&&v.items.length)return presentationRows(d,v.items).length>0;
    const id=String(v.key||'').match(/^ic(?:-note)?:([^:]+)/)?.[1];
    return !id||!M.isPresentationExcluded(d,{id});
  }),pptx=new PptxGenJS(),members=performanceRows(d);
  if(M.rejectionTrend(d)&&!pages.some(v=>v.id==='rejectionTrend')){
    const at=pages.reduce((last,v,i)=>v.id==='sales'&&v.kind!=='note'?i:last,-1);
    if(at>=0)pages.splice(at+1,0,{id:'rejectionTrend',c:0,title:'3개월 리젝 추이',key:'rejectionTrend:0'});
  }
  const unknownTrend=M.rejectionTrend(d)?.groups.find(group=>group.id==='unknown');
  if(unknownTrend?.people.length&&!pages.some(v=>v.id==='rejectionTrend'&&v.kind==='unknown')){
    const at=pages.findIndex(v=>v.id==='rejectionTrend');
    if(at>=0)for(let start=0;start<unknownTrend.people.length;start+=7)pages.splice(at+1+start/7,0,{id:'rejectionTrend',c:0,kind:'unknown',title:'리젝 추이 · 근무 시작일 확인 필요',items:unknownTrend.people.slice(start,start+7),part:start/7,parts:Math.ceil(unknownTrend.people.length/7)});
  }
  if((d.month==='2026-10'||M.compactFinancialTables(d))&&members.length<=10){
    for(const id of ['sales','weekly','income']){
      const first=pages.findIndex(v=>v.id===id);if(first<0)continue;
      const items=[...members];
      if(id!=='weekly')items.sort((a,b)=>(M.financialMemberMetric(d,b)[id==='income'?'income':'sales']??-1)-(M.financialMemberMetric(d,a)[id==='income'?'income':'sales']??-1));
      pages[first]={...pages[first],items,part:0,parts:1};
      for(let i=pages.length-1;i>first;i--)if(pages[i].id===id)pages.splice(i,1);
    }
  }
  pptx.layout='LAYOUT_WIDE';pptx.author=d.leader||'Presence';pptx.subject='저장된 월별 Team Recap';pptx.title=`${monthTitle(d.month)} ${d.teamName||'Presence'} Recap`;
  pptx.company=d.teamName||'Presence';pptx.lang='ko-KR';pptx.theme={headFontFace:FONT,bodyFontFace:FONT,lang:'ko-KR'};
  pptx._recapConnections=[];
  const annualFlow=pages.some(v=>v.id==='annual');
  pages.forEach((v,index)=>{const slide=pptx.addSlide();
    if(v.id==='annual'){
      annualPage(slide,d,v,pptx,index,pages.length,planMedia);
      const annualNotes={
          cover:'직속 리더는 첫 줄의 다섯 명입니다. 팀별 인원에는 팀장 한 명이 들어갑니다.',
          start:'1주차에 상위 오너와 OP와 Five Guys 조건을 확인합니다. 2주차에는 새 리더 두 명이 교육을 해 보고, 3주차에는 팀원 의사를 먼저 듣습니다. 4주차에 생산성이나 개인 요건이 부족하면 분리를 미룹니다.',
          tree:'3명, 2명, 1명의 세 팀에서 다시 시작합니다. 2월과 3월에 네 번째와 다섯 번째 직속을 키울 계획입니다.',
          road:'1월 승급 두 명은 분리 전 12명에 이미 들어갑니다. 24명은 올해 처음 LR이 되는 사람 수이고, 25명은 연말에 팀에 남는 리더 수입니다.',
          first:'직속 리더가 신입을 맞이하고 첫 현장을 이끌 수 있는지를 함께 확인해요.',
          second:'OP 후보가 자리를 비우는 날에도 다음 리더가 교육과 첫 현장 동행을 주도하는지 확인해요.',
          teams:'직속 5명과 하위 20명, 모두 25명입니다. 첫 OP 팀과 두 번째 AOP 팀에 17명이 있어요.',
          recruiting:'주 평균 부킹 30건, 쇼업 15건을 생각합니다. 첫 교육에서 첫 필드로 연결되는 비율은 12월 40%예요. 50%는 개선 가정입니다. 기존 LR 후보 네 명 중 두 명이 승급하는 안으로 출발해 실제 기록과 매달 대조합니다.',
          cases:'면접일 기준 직접 부킹을 첫 필드와 LR 승급 설문에 연결했어요. 기간이 겹쳐 각 행의 부킹을 합산하지 않아요. 승급일을 확인한 세 사례만 사용합니다.',
          goals:'25명은 연말 목표입니다. 27명은 연말 이후 다른 팀 인원 변동 없이 여섯 명 팀을 온전히 남기는 방안입니다. 독립한 OP와 후임 AOP가 스스로 리더를 키우고 직급을 유지할 수 있는지 상위 오너와 확인합니다.',
          finish:'다음 첫날에는 누가 곁에 서 줄까요?'
        };
        slide.addNotes(annualNotes[v.kind]||v.title);
      return;
    }
    header(slide,{...v,annualFlow},d,index,pages.length,logoData);
    slide.addNotes(`Presence Team Recap · ${d.month}\n원본 페이지 ${index+1}/${pages.length}: ${v.noteTitle||v.title}\n저장 버전 ${d.revision||0}\n모든 수치는 전달된 리캡 스냅샷 기준입니다. 빈값은 미확인 상태입니다.`);
    if(v.comparison){yearSales(slide,v,pptx);return;}
    if(v.storyReview){yearStories(slide,d,v);return;}
    if(v.yearClose&&v.training){yearClose(slide,d,v);return;}
    if(v.january){yearJanuary(slide,d);return;}
    if(v.kind==='goals'){goalPage(slide,d,v);return;}
    if(v.kind==='note'&&v.training){
      const {total:started,fields,retained}=v.training;
      box(slide,'스타터 '+started+'명 중 '+fields.length+'명',.7,1.65,4.6,.36,20,{bold:true});
      box(slide,pct(M.ratio(fields.length,started)),5.4,1.62,1.9,.4,22,{align:'right',bold:true,color:C.blue});
      const linked=v.training.hasUplines;
      table(slide,['신입','담당 리더',...(linked?['상위 리더']:[]),'첫 교육','첫 필드','소요'],fields.map(f=>[f.name+(retained.includes(f.name)?' (잔류)':''),f.leader,...(linked?[M.trainingUpline(f)]:[]),md(f.trainingDate),md(f.date),f.elapsed+'일']),.7,2.29,linked?[1.59,1.13,1.12,1,1,.76]:[1.9,1.4,1.15,1.15,1.0],{fontSize:linked?11.5:12,rowH:.47});
      box(slide,'리쿠르팅 회고',7.73,1.65,4.9,.36,19,{bold:true});
      box(slide,v.items,7.73,2.27,4.9,4.53,14,{valign:'top'});return;
    }
    if(v.kind==='note'){box(slide,v.items||v.noteText||'기록된 내용이 없습니다.',.85,1.75,11.63,4.8,24,{valign:'top',breakLine:false});return;}
    switch(v.id){case'cover':cover(slide,d);break;case'contents':contents(slide,annualFlow,pages.some(v=>v.january));break;case'sales':sales(slide,d,v,clockData,annualFlow);break;case'rejectionTrend':rejectionTrend(slide,d,pptx,v);break;case'weekly':weekly(slide,d,v,pptx);break;case'income':income(slide,d,v,clockData,annualFlow);break;case'recruit':recruit(slide,d,v,false,pptx);break;case'rank':recruit(slide,d,v,true,pptx);break;case'qc':qc(slide,d,v);break;case'wins':case'challenges':stories(slide,d,v);break;case'callback':callback(slide,d,v);break;case'learning':learning(slide,d,v);break;case'ic':ic(slide,d,v);break;case'tree':tree(slide,d,v,pptx,index);break;case'promotion':promotion(slide,d,v,pptx,index);break;case'upcomingSchedule':upcomingSchedule(slide,d);break;case'ownerFeedback':ownerFeedback(slide,d);break;case'overview':overview(slide,d,v);break;default:throw new Error(`지원하지 않는 리캡 페이지: ${v.id}`);}
  });
  if(pptx._slides.length!==pages.length)throw new Error('PPTX 페이지 수를 확인해 주세요.');
  return pptx;
}

// PptxGenJS emits connector geometry as ordinary shapes. Promote only our named
// hierarchy edges to real OOXML connectors with references to editable node shapes.
export function normalizeRecapChartXML(xml) {
  const ns='http://schemas.openxmlformats.org/drawingml/2006/chart',doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.getElementsByTagName('parsererror').length)throw new Error('PPTX 차트 XML을 확인해 주세요.');
  const plot=doc.getElementsByTagNameNS(ns,'plotArea')[0];if(!plot)throw new Error('PPTX 차트 축을 확인해 주세요.');
  const children=(node,name)=>Array.from(node.children).filter(child=>child.namespaceURI===ns&&child.localName===name);
  const axes=new Set(Array.from(plot.children).filter(node=>/^(cat|val|date|ser)Ax$/.test(node.localName)).map(node=>children(node,'axId')[0]?.getAttribute('val')));
  for(const group of Array.from(plot.children)){
    if(!['barChart','lineChart','areaChart'].includes(group.localName))continue;
    // PptxGenJS 3.12 adds a spare 3D series-axis reference to 2D charts.
    for(const ref of children(group,'axId'))if(!axes.has(ref.getAttribute('val')))ref.remove();
    const ids=children(group,'axId').map(ref=>ref.getAttribute('val'));
    if(ids.length!==2||new Set(ids).size!==2)throw new Error('PPTX 2D 차트 축 연결을 확인해 주세요.');
  }
  return new XMLSerializer().serializeToString(doc);
}
export async function editablePptxBytes(pptx,JSZip=globalThis.JSZip) {
  if(!JSZip?.loadAsync)throw new Error('PPTX 압축 모듈을 불러오지 못했습니다.');
  const bytes=await pptx.write({outputType:'uint8array',compression:true}),zip=await JSZip.loadAsync(bytes);
  for(const name of Object.keys(zip.files).filter(name=>/^ppt\/charts\/chart\d+\.xml$/.test(name)))zip.file(name,normalizeRecapChartXML(await zip.file(name).async('string')));
  for(const name of Object.keys(zip.files).filter(name=>/^ppt\/slides\/slide\d+\.xml$/.test(name)))zip.file(name,(await zip.file(name).async('string')).replace(/<a:tcPr\b[^>]*>/g,tag=>tag.replace(/\banchor="mid"/g,'anchor="ctr"')));
  const bySlide=new Map();for(const binding of pptx._recapConnections||[]){if(!bySlide.has(binding.slide))bySlide.set(binding.slide,[]);bySlide.get(binding.slide).push(binding);}
  for(const [index,bindings]of bySlide){const name=`ppt/slides/slide${index}.xml`;let xml=await zip.file(name).async('string');
    const ids=new Map([...xml.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"[^>]*\bname="([^"]+)"/g)].map(match=>[match[2],match[1]]));
    for(const binding of bindings){const start=ids.get(binding.parent),end=ids.get(binding.child);if(!start||!end)throw new Error('팀 트리 도형 연결을 확인해 주세요.');let converted=false;
      xml=xml.replace(/<p:sp>[\s\S]*?<\/p:sp>/g,shape=>{if(!shape.includes(`name="${binding.name}"`))return shape;converted=true;return shape.replace('<p:sp>','<p:cxnSp>').replace('</p:sp>','</p:cxnSp>').replace('<p:nvSpPr>','<p:nvCxnSpPr>').replace('</p:nvSpPr>','</p:nvCxnSpPr>').replace(/<p:cNvSpPr\b[^>]*(?:\/>|>[\s\S]*?<\/p:cNvSpPr>)/,`<p:cNvCxnSpPr><a:stCxn id="${start}" idx="2"/><a:endCxn id="${end}" idx="0"/></p:cNvCxnSpPr>`);});
      if(!converted)throw new Error('팀 트리 연결선 내보내기를 완료하지 못했습니다.');
    }zip.file(name,xml);
  }
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}

let bundlePromise;
function loadBundle(){
  const constructor=()=>globalThis.PptxGenJS||globalThis.pptxgen;
  if(constructor()&&globalThis.JSZip)return Promise.resolve(constructor());
  if(!bundlePromise)bundlePromise=new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=new URL('./vendor/pptxgen.bundle.js',import.meta.url).href;script.async=true;
    const timer=setTimeout(()=>{script.remove();reject(new Error('PPTX 생성기 연결 시간이 초과되었습니다. 다시 시도해 주세요.'));},20000);
    script.onload=()=>{clearTimeout(timer);constructor()&&globalThis.JSZip?resolve(constructor()):reject(new Error('PPTX 생성기 초기화에 실패했습니다.'));};
    script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('PPTX 생성기를 불러오지 못했습니다. 연결을 확인해 주세요.'));};document.head.append(script);
  }).catch(error=>{bundlePromise=null;throw error;});return bundlePromise;
}
let brandPromise;
function loadBrand(){if(!brandPromise)brandPromise=new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>{const canvas=document.createElement('canvas');canvas.width=310;canvas.height=198;const ctx=canvas.getContext('2d');ctx.drawImage(image,3,0,310,198,0,0,310,198);ctx.globalCompositeOperation='source-in';ctx.fillStyle='#142139';ctx.fillRect(0,0,310,198);resolve(canvas.toDataURL('image/png'));};image.onerror=()=>reject(new Error('Presence 로고를 불러오지 못했습니다.'));image.src=new URL('./presence-brand-original.png',import.meta.url).href;}).catch(error=>{brandPromise=null;throw error;});return brandPromise;}
async function annualMedia(views){
  if(!views?.some(v=>v.id==='annual'))return {};
  async function read(name){
    try{
      const response=await fetch(new URL('./'+name,import.meta.url));
      if(!response.ok)return null;
      const blob=await response.blob();
      if(!blob.type.startsWith('image/'))return null;
      return await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(blob);
      });
    }catch{return null}
  }
  const [logo,closing]=await Promise.all([read('presence-brand-original.png'),read('annual-closing.jpg')]);
  return {logo,closing};
}
export async function exportPptx(payload) {
  const needsClock=performanceRows(payload.draft).some(member=>M.isHourly(payload.draft,member));
  const [Constructor,logoData,planMedia,clockData]=await Promise.all([loadBundle(),loadBrand(),annualMedia(payload.views),needsClock?loadClock():null]);
  const pptx=buildPptx({...payload,logoData,planMedia,clockData},Constructor),bytes=await editablePptxBytes(pptx);
  const fileName=`Presence-Team-Recap-${payload.draft.month}.pptx`,blob=new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.presentationml.presentation'}),url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');anchor.href=url;anchor.download=fileName;document.body.append(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  return {fileName,slides:pptx._slides.length};
}


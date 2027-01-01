// An annual plan is an optional, private continuation of a December recap.
// This module contains no saved team data. The viewer supplies the selected draft.
export const annualSections = [["current","현재 조직도"],["cover","마스터플랜"],["tree","1년 팀 트리"],["start","6명과 출발"],["results","스타터의 성장"],["recruiting","리더 20명 역산"],["icplan","IC 성장 플랜"],["school","섹터리더 스쿨"],["goals","분기별 목표"],["road","내 실행 계획"],["rewards","나에게 주는 보상"],["finish","Owner 도전"]];
export const goalSections = annualSections.flatMap(row => row[0] === 'cover'
  ? [row,['axes','올해의 두 목표']]
  : row[0] === 'road' ? [row,['personal','Personal Goals']] : [row]);
export const standaloneSections = [goalSections[1],goalSections[2],goalSections[0],...goalSections.slice(3)];
export function planChapters(sheet,standalone=false) {
  const order=standalone?standaloneSections:goalSections;
  const ok=Array.isArray(sheet?.power) && sheet.power.length===5 &&
    sheet.power.every((row,i)=>row?.name?.[0]==='POWER'[i] && ['name','title','detail'].every(k=>typeof row?.[k]==='string' && row[k].trim()));
  return ok?order.flatMap(row=>row[0]==='tree'?[['power','POWER · 오너의 행동 원칙'],row]:[row]):order;
}
export function goalSheetFor(plan,sheet) {
  if (plan?.ownerPath?.edition !== 2 || sheet?.year !== plan.year || !Array.isArray(sheet.areas) ||
      sheet.areas.length !== 3 || !sheet.areas.every(v => ['name','title','detail'].every(k => typeof v?.[k] === 'string' && v[k].trim()))) return null;
  return sheet;
}
export const legacySections = [
  ['cover','마스터플랜'], ['start','새 출발'], ['tree','월별 팀 트리'],
  ['road','연간 계획'], ['first','상반기'], ['second','하반기'], ['teams','팀별 성장'],
  ['recruiting','리쿠르팅 목표'], ['cases','리더 육성'], ['goals','승급 기준'], ['finish','연말 목표']
];

export function readAnnualPlan(draft) {
  const model=draft?.sourceNotes?.annualPlan;
  if(!model || draft.month!==(model.year-1)+'-12') return null;
  const array=(x,n)=>Array.isArray(x)&&(!n||x.length===n);
  if(!array(model.plan)||!array(model.months,12)||!array(model.qs,4)||!array(model.labels,5)||
    !model.actual||!model.thresholds) return null;
  const digits=n=>Number.isSafeInteger(n)&&n>=0, positive=n=>digits(n)&&n>0;
  // Goals belong to the plan. A historical interview or questionnaire does
  // not establish the person's first promotion date or a conversion rate.
  if(!positive(model.year)||!positive(model.months[0]?.r)||
    !model.qs.every((q,i)=>q&&q.idx===i+1&&[q.b,q.s,q.t,q.r,q.count,q.from,q.to].every(positive))||
    !model.months.every((v,i)=>v&&v.m===i+1&&[v.q,v.count,v.first,v.b,v.s,v.t,v.add,v.r,v.move].every(digits)) ||
    ![model.actual.first,model.actual.count].every(digits)||
    !['LR','TL','AOP','OP','Owner'].every(k=>array(model.thresholds[k],2)&&model.thresholds[k].every(digits)))return null;
  const rows=model.plan;
  if(rows.length!==25 || !rows.every(p=>p&&typeof p.id==='string'&&/^[1-5]{1,4}$/.test(p.id)&&p.parent===p.id.slice(0,-1)&&
    positive(p.start)&&p.start<=12&&(!p.parent||rows.some(r=>r.id===p.parent&&r.start<=p.start))&&
    Object.entries(p.changes||{}).every(([m,r])=>/^([1-9]|1[012])$/.test(m)&&['TL','AOP','OP','LR'].includes(r)))||
    new Set(rows.map(p=>p.id)).size!==25 || ![11,6,3,3,2].every((n,i)=>n===rows.filter(p=>Number(p.id[0])===i+1).length))return null;
  if(!model.months.every(v=>v.count===rows.filter(p=>p.start<=v.m).length&&v.first===rows.filter(p=>!p.parent&&p.start<=v.m).length))return null;
  if(model.ownerPath?.edition===2){
    const p=model.ownerPath;
    const eq=(v,n)=>array(v,n);
    if(!eq(p.current?.nodes,1+model.actual.count)||!eq(p.office,3)||!eq(p.school,3)||!eq(p.perks,4)||!eq(p.todo,4)||
       !eq(p.monthNumbers,12)||p.monthNumbers.some(r=>!eq(r,5)||!r.every(digits))||
       !eq(p.facts?.columns,4)||!eq(p.facts?.pairs,2)||!eq(p.math?.byQuarter,4)||!eq(p.math?.totals,5)||!eq(p.quarters,4)||
       p.current.nodes.some((r,i)=>!r||!digits(r.x)||r.x>1000||!digits(r.y)||r.y>370||!digits(r.total)||(i===0?r.parent!=null:!digits(r.parent)||r.parent>=i))||
       p.math.byQuarter.some(row=>!eq(row,5)||!row.every(digits))||
       p.math.byQuarter.some((row,q)=>row.some((v,j)=>v!==p.monthNumbers.slice(q*3,q*3+3).reduce((s,r)=>s+r[j],0)))||
       p.math.totals.some((v,i)=>!digits(v)||v!==p.math.byQuarter.reduce((n,r)=>n+r[i],0)))return null;
  }
  return {...model,history:{year:model.year-1,goal:model.months[0].r}};
}


// Keep the headcount at the end of each month separate from first promotions.
// Only aggregate PR counts are supplied to the master plan.
export function planNumbers(d) {
  const jan=d.months[0],dec=d.months.at(-1),pre=d.actual.count+jan.r;
  const promoted=d.months.slice(1).reduce((sum,v)=>sum+v.r,0);
  const reserve=d.months.reduce((sum,v)=>sum+v.move,0);
  const teams=d.labels.map((_,i)=>d.plan.filter(p=>+p.id[0]===i+1).length);
  const branch=1+Math.floor((teams[0]-1)/2);
  const total=(list,key)=>list.reduce((sum,r)=>sum+r[key],0);
  const period=list=>Object.fromEntries(['b','s','t','r'].map(key=>[key,total(list,key)]));
  return {
    pre,leave:pre-jan.count,carry:jan.count,promoted,reserve,teams,branch,
    after:dec.count-branch,successors:teams[0]-branch,otherTeams:dec.count-teams[0],
    topShare:Math.round((teams[0]+teams[1])*100/dec.count),
    halves:[period(d.months.slice(0,6)),period(d.months.slice(6))],year:period(d.months)
  };
}
export function firstFieldOptions(target,training) {
  const a=training?.total,b=training?.fields;
  if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||b<1||b>a||!Number.isSafeInteger(target)||target<1)return [];
  const rate=b/a;
  // Calculate with counts, avoiding rounding the rate before taking a ceiling.
  const next=Math.min(100,Math.ceil(rate*100-1e-8)+10);
  return [{rate,starters:Math.ceil(target*a/b)},...(next>rate*100+1e-8?[{rate:next/100,starters:Math.ceil(target*100/next)}]:[])];
}


// The OP counts in the branch size, but is not one of the leaders being
// divided. Splitting 10 leaders into 5 + 5 breaks up the existing six.
export function branchOptions(d) {
  const main=d.plan.filter(p=>p.id[0]==='1'),sizes=main.filter(p=>p.parent==='1')
    .map(p=>main.filter(other=>other.id.startsWith(p.id)).length).sort((a,b)=>b-a);
  const side=sizes[0],other=main.length-1-side,base=d.plan.length,larger=side-other;
  if(!Number.isInteger(side)||larger<=0||(main.length-1)%2!==0)return null;
  const cases=[0,larger].map(added=>{
    const half=(main.length-1+added)/2;
    return {added,before:base+added,half,depart:1+half,after:base+added-1-half,under:half-1};
  });
  return {sizes,side,other,cases};
}
const annualStyles=`.mentor-check{margin-top:2.4cqw}.mentor-check b{font-size:1.8cqw;color:var(--blue)}.mentor-check p{font-size:1.56cqw;line-height:1.54;margin-top:1cqw;color:var(--muted)}
@container(max-width:740px){.mentor-check b{font-size:18px}.mentor-check p{font-size:16px}}
.coach-path{display:grid;grid-template-columns:repeat(3,1fr);gap:3cqw;margin-top:3.1cqw}
.coach-path button{display:block;text-align:left;border-radius:0;padding:1.6cqw 0;background:transparent;border:0;border-top:1px solid var(--rule);color:var(--ink);cursor:pointer}
.coach-path button>span{color:var(--blue);font-size:1.55cqw}.coach-path button b{font-size:2.05cqw}.coach-path button p{font-size:1.57cqw;line-height:1.5;color:var(--muted);margin-top:.9cqw}
.mentor-people{display:flex;gap:1.4cqw;align-items:center;height:10.6cqw}.mentor-people>span{width:5.7cqw;display:grid;place-items:center;filter:grayscale(1)}
.mentor-people>span.first,.mentor-people>span.first .pin img{filter:none}.mentor-people .pin{width:100%;height:auto;aspect-ratio:1}.mentor-people img,.mentor-people svg{display:block;width:100%;height:auto}
@container(max-width:740px){.coach-path{grid-template-columns:1fr;gap:16px;margin-top:23px}.coach-path button{padding:15px 0}.coach-path button>span,.coach-path button p{font-size:16px}.coach-path button b{font-size:22px}.mentor-people{height:76px;gap:13px}.mentor-people>span{width:48px}}
.calc{margin-top:1em;font-size:.85em;color:var(--muted)}.calc summary{cursor:pointer}.calc p{margin-top:.2em}:host{display:block;container-type:inline-size;width:100%;min-width:0;color-scheme:dark;--ink:#f6f5f0;--muted:#bdc9d7;--blue:#eac891;--rule:#3b4d61;--ground:#0e1b2e;--accent:#eac891}
*{box-sizing:border-box}
h1,h2,h3,figure,p,ul{margin:0}
button{cursor:pointer;background:none;border:0;font:inherit;color:inherit;letter-spacing:inherit;padding:0;touch-action:manipulation;text-align:inherit}
button:focus-visible,[role=button]:focus-visible,summary:focus-visible{outline:0.20833cqw solid #ee7532;outline-offset:0.20833cqw;z-index:4}
button:hover{color:var(--blue)}
button:active{opacity:.84}
b,strong,h1,h2,h3{font-weight:700}
.paper{position:relative;display:flex;flex-direction:column;aspect-ratio:16/9;width:100%;padding:3.19444cqw 4.72222cqw 3.05556cqw;background:var(--ground);color:var(--ink);font-family:Pretendard,'Pretendard Variable','Apple SD Gothic Neo',sans-serif;font-weight:500;font-size:1.45833cqw;line-height:1.48;font-variant-numeric:tabular-nums;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere}
.cap,.bottom,.treehead,.subline,.recruitHead,.seasontop,.quarterplan{display:flex;align-items:center;justify-content:space-between;gap:0.97222cqw}
.cap{font-size:1.31944cqw;line-height:1.2;font-weight:700;color:var(--blue);padding-bottom:1.11111cqw;border-bottom:1px solid var(--rule);margin-bottom:1.59722cqw}
.cap b{font:1.36cqw Georgia,serif;letter-spacing:.035em}.folio{font-size:1.18056cqw;letter-spacing:.045em;color:var(--muted)}
h1{font-size:3.68056cqw;letter-spacing:-.052em;line-height:1.2;text-wrap:balance}h2{font-size:1.875cqw;line-height:1.24;letter-spacing:-.034em}h3{font-size:1.66667cqw;letter-spacing:-.03em;line-height:1.35}
em{color:var(--blue);font-style:normal}p{color:var(--muted);text-wrap:pretty}p.deck{margin-top:0.76389cqw;font-size:1.59722cqw}
.arr{width:1.59722cqw;height:1.59722cqw;vertical-align:-.21em;stroke:currentColor;stroke-width:1.65;fill:none;flex-shrink:0}
.bottom{margin-top:auto;padding-top:1.04167cqw} .bottom p,.foot{font-size:1.31944cqw;line-height:1.5;color:var(--muted)}.foot{margin-top:0.97222cqw}
.forward{display:inline-flex;align-items:center;justify-content:space-between;gap:1.73611cqw;padding:1.04167cqw 1.45833cqw;font-size:1.38889cqw;font-weight:700;background:transparent;color:var(--blue);border-bottom:1px solid #c6a677;padding-inline:0}
.forward:hover{background:transparent;color:var(--ink)}

/* The annual overview and the month player share one set of seats. */
.cover,.tree,.finish{overflow:hidden;isolation:isolate}
.cover,.tree{padding:1.92cqw 3.3333cqw 1.25cqw;background:linear-gradient(122deg,#111f34 0%,#0e1b2e 57%,#0a1627 100%)}
.treehead{position:relative;z-index:1;align-items:flex-start}
.edition{font-size:1.16cqw;color:var(--blue);line-height:1.24;display:flex;align-items:center;gap:1.04cqw;letter-spacing:-.01em}
.edition b,.quarters b,.seasontop>b{font-family:Georgia,'Times New Roman',serif;font-weight:400;font-variant-numeric:lining-nums}
.edition b{font-size:1.53cqw;letter-spacing:.045em}
.edition span{border-left:1px solid #9e896a;padding-left:1.04cqw}
.treehead h1{font-size:2.58cqw;margin-top:.42cqw;line-height:1.18;letter-spacing:-.05em;font-weight:500}
.treehead h1 b{font-weight:700}.treehead h1 em{font-size:1.13em;font-weight:700}
.treehead h1 i{font-style:normal;font-weight:500;font-size:.82em;color:#91a1b7;margin-inline:.12em}
.ranks{display:flex;align-items:center;gap:0;padding-top:.13cqw;color:var(--ink)}
.ranks>div{padding:0 1.7cqw;line-height:1;border-left:1px solid var(--rule);min-width:6.7cqw}
.ranks>div:first-child{border:0;padding-left:0;min-width:5cqw}
.ranks>div:last-child{padding-right:0;min-width:5.7cqw}
.ranks span{display:block;font-size:1.13cqw;color:#b7c6d9;font-weight:700;margin:0 0 .57cqw;letter-spacing:.03em}
.ranks b{font-size:2.59cqw;letter-spacing:-.05em}
.ranks small{font-size:1.12cqw;margin-left:.26cqw;color:var(--muted)}
.subline{position:absolute;left:3.333cqw;right:3.333cqw;top:8.1cqw;color:var(--muted);font-size:1.07cqw;z-index:2;pointer-events:none}
.tools{display:flex;align-items:center;gap:1.4cqw}
.eventkey{display:inline-flex;gap:.54cqw;align-items:center}
.eventkey:before,.node:is(.joined,.raised) .pin:after{content:'';display:block;border-radius:50%;background:#eac891;aspect-ratio:1;width:.57cqw}
.tools button{display:inline-flex;gap:.54cqw;align-items:center;pointer-events:auto;border:1px solid #708099;border-radius:1.5em;padding:.53cqw 1.08cqw;min-height:2.72cqw;color:var(--ink);font-size:1.11cqw;line-height:1.1;font-weight:700}
.tools button svg{width:1.1em;height:1.1em;fill:none;stroke:currentColor;stroke-linejoin:round;stroke-linecap:round;stroke-width:1.7}
.tools button:hover{border-color:var(--blue);color:var(--blue)}
.stage{position:absolute;left:3.3333cqw;right:3.3333cqw;top:7.68cqw}
.plot{position:relative;aspect-ratio:1344/530}
.wires{width:100%;height:100%;position:absolute;inset:0;display:block;pointer-events:none}
.wires path{fill:none;stroke:#697b91;stroke-width:1.55;stroke-linecap:round;stroke-linejoin:round;transition:stroke .25s}
.wires .chosen{stroke:#ecc996;stroke-width:2}
.wires .faint{stroke:#33455a}
.wires.narrow{display:none}
.pin{display:grid;place-items:center;position:relative;flex-shrink:0;width:2.48cqw;height:2.48cqw;isolation:isolate}
.pin img{width:100%;height:100%;display:block;object-fit:contain;filter:grayscale(1) brightness(1.17);user-select:none;pointer-events:none}
.me,.node{position:absolute;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);line-height:1.18;z-index:1}
.me{left:50%;top:8.113%;font-weight:700;font-size:1.72cqw;gap:.91cqw;letter-spacing:-.04em;white-space:nowrap}
.me em{font-family:Georgia,'Times New Roman',serif;font-size:1.065em;letter-spacing:-.025em;font-weight:400}
.me small{display:block;color:var(--muted);font-size:1.03cqw;letter-spacing:.005em;font-weight:500;margin-top:.35cqw}
.me .pin{width:4.17cqw;height:4.17cqw}
.me .pin img,.lead .pin img{filter:none}
.node{left:var(--x);top:var(--y);font-weight:700;transition:opacity .3s}
.node .pin:before,.me .pin:before{position:absolute;inset:0;outline:1px solid transparent;outline-offset:2px;border-radius:50%;content:'';transition:border-color .23s,background .23s}
.node.faint{opacity:.4}
.node:is(:hover,:focus-visible,.selected),.me:hover,.me:focus-visible{color:var(--blue);opacity:1}
.node:is(:hover,:focus-visible,.selected) .pin:before,.me:is(:hover,:focus-visible) .pin:before{outline-color:#dfbf8a;background:#b9915114}
.node:is(.joined,.raised) .pin:after{position:absolute;top:-.15cqw;right:-.15cqw}
.node.lead{width:8.3cqw;gap:.72cqw;font-size:1.38cqw;text-align:left;white-space:nowrap;letter-spacing:.004em}
.lead .pin{width:3.12cqw;height:3.12cqw}
.lead .role{min-width:3.15cqw}.node.lead small{display:block;font-weight:500;font-size:1.08cqw;letter-spacing:-.02em;color:var(--muted);margin-top:.2cqw}
.node.lead small b{color:var(--ink);font-size:1.12em}
.node.member{flex-direction:column;font-size:1.105cqw;min-width:3.9cqw;transform:translate(-50%,-1.24cqw);gap:.25cqw;letter-spacing:.02em}
.node.member.rLR{color:#b3c1d3;font-weight:500}
.node.member.rLR .pin img{filter:grayscale(1) brightness(.96) sepia(.19) hue-rotate(173deg) saturate(1.8)}
.node.member:not(.rLR) .role{color:var(--blue)}
.node.member:not(.rLR) .pin img{filter:saturate(.4) brightness(1.08)}
.call{position:absolute;right:0;bottom:1.2cqw;width:40.9cqw;min-height:10.2cqw;padding:.25cqw .2cqw .25cqw 1.8cqw;border-left:2px solid #ccaa79;line-height:1.45}
.call h3{font-size:1.57cqw;letter-spacing:-.03em;margin-right:1.9cqw}
.call h3 span{color:var(--blue);margin-right:1.1cqw}
.call p{font-size:1.175cqw;line-height:1.45;margin-top:.5cqw;min-height:3.55cqw}
.call .close{position:absolute;top:-.25cqw;right:0;font-size:1.7cqw;color:var(--muted);width:2.26cqw;text-align:center}
.quota{display:flex;align-items:center;gap:1.55cqw;color:var(--muted);font-size:1.09cqw;margin-top:.82cqw}
.quota b{font-size:1.06em;margin-left:.26em;color:var(--ink)}
.calendar{margin-top:auto;border-top:1px solid var(--rule)}
.quarters,.monthline{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0}
.quarters button,.monthline button{display:flex;align-items:center;justify-content:center;gap:.75cqw;position:relative}
.quarters button{font-size:1.17cqw;color:#c3cedc;min-height:3.66cqw;letter-spacing:-.02em}
.quarters b{font-size:1.67cqw;color:var(--blue);letter-spacing:-.015em}
.quarters button+button:before{content:'';width:1px;height:1.45cqw;position:absolute;left:0;background:var(--rule)}
.quarters strong{color:var(--ink)}
.quarters button:is(:hover,.selected){color:var(--blue)}
.monthline{grid-template-columns:repeat(12,minmax(0,1fr));border-top:1px solid var(--rule)}
.monthline button{min-height:3.68cqw;font-size:1.08cqw;color:#b8c3d3;gap:.53cqw}
.monthline button b{font-size:1.47cqw;letter-spacing:-.04em;color:var(--ink)}
.monthline button small{font-size:.72em;font-weight:500;margin-left:.07em}
.monthline button:is(:hover,.selected){background:#ffffff0e}
.monthline button.selected,.monthline button.selected b{color:var(--blue)}
.monthline .selected:before{position:absolute;content:'';top:-1px;left:0;right:0;height:2px;background:var(--blue)}
.finish{padding:4.3cqw 6.25cqw}
.closingArt{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}
.closingText{display:flex;height:100%;flex-direction:column;justify-content:space-between;align-items:flex-start}
.plogo{display:block;width:7.2cqw}
.finish h1{font-size:4.62cqw;letter-spacing:-.055em;line-height:1.19;margin:1.25cqw 0 1.65cqw}
.finish h1 em{font-weight:400;letter-spacing:-.01em;font-family:Georgia,'Times New Roman',serif}
.finish p{font-size:1.72cqw;line-height:1.54;color:#e0e6ee}
.finish .ranks{margin-top:2.3cqw}
.ctas{display:flex;align-items:center;gap:2.5cqw}
.ctas .forward,.ctas .textlink{background:none;color:#ecce99;padding:.75cqw 0;border-radius:0;border-bottom:1px solid #ac956e;font-size:1.27cqw}
.ctas .textlink{color:#e5e8ec;border-color:#788597}
.ctas button:hover{color:white;border-color:currentColor}

.split{display:grid;grid-template-columns:1fr auto 1fr auto 1.05fr;align-items:center;gap:2.29167cqw;padding:2.43056cqw 0 0.41667cqw}
.split>.arr{width:3.125cqw;height:3.125cqw;color:#638097}
.from>b{font-size:4.86111cqw;letter-spacing:-.045em;line-height:1.2;display:block;color:var(--blue);margin:0.34722cqw 0}
.split p{font-size:1.31944cqw;margin-top:0.41667cqw}.dots{display:grid;grid-template-columns:repeat(6,2.43056cqw);gap:0.76389cqw;margin:0.97222cqw 0}
.dots i,.key span{display:block;aspect-ratio:1;border-radius:100%;background:#a7b8ca}
.dots .direct,.key .direct{background:var(--blue)}
.after>div{padding:0.83333cqw 1.31944cqw;border-left:0.20833cqw solid #9eb1c8}
.after>div:first-child{background:#1b2e45;border-color:var(--blue);margin-bottom:0.69444cqw}
.after .dots{grid-template-columns:repeat(6,2.01389cqw);margin:0.625cqw 0 0}
.after h2{font-size:1.59722cqw;display:flex;align-items:baseline;justify-content:space-between}
.after strong{font-size:2.08333cqw}.after>div:first-child strong{color:var(--blue)}
.key{font-size:1.18056cqw;color:var(--muted);display:flex;align-items:center;gap:0.69444cqw}
.key span{width:0.90278cqw}.key span:nth-child(2){margin-left:1.04167cqw}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:2.22222cqw;margin-top:1.59722cqw}.steps section{border-top:1.5px solid #8098b1;padding-top:0.97222cqw}.steps h3{font-size:1.59722cqw;margin-bottom:0.41667cqw}.steps p{font-size:1.31944cqw}
.start .bottom{justify-content:flex-end;padding-top:0.27778cqw}
.growth{display:flex;height:18.47222cqw;align-items:stretch;gap:1.59722cqw;margin-top:0.83333cqw}
.growth button{flex:1;font-size:1.38889cqw;display:flex;flex-direction:column;gap:0.55556cqw;justify-content:flex-end;align-items:center}
.growth button b{font-size:1.59722cqw;font-weight:700}
.growth button i{width:78%;display:block;background:#90a8bf}.growth button span{color:var(--muted)}
.growth .milestone i{background:var(--blue)}.growth button:hover i{background:#f5daab}
.qrow{display:grid;grid-template-columns:repeat(4,1fr);margin:0.83333cqw 0;gap:1.52778cqw}
.qrow button{padding:0.90278cqw 1.04167cqw 0.55556cqw;border-top:2px solid #7d90a6;display:flex;flex-direction:column;gap:0.34722cqw}
.qrow button:hover{background:#1b2e45}.qrow span{font-size:1.25cqw;color:var(--muted)}.qrow b{font-size:1.66667cqw}.qrow .arr{margin-left:0.69444cqw}
.math{margin-top:auto;padding:1.25cqw 1.66667cqw;background:#1b2e45;color:#e4ebf3;font-size:1.66667cqw;line-height:1.38}.math strong{color:var(--blue)}
.seasons{display:grid;grid-template-columns:1fr 1fr;gap:3.81944cqw;margin-top:1.45833cqw}
.seasontop{padding:0.90278cqw 0 1.31944cqw;border-bottom:1.5px solid #708197;justify-content:flex-start}.seasontop b{font-size:1.94444cqw;color:var(--blue)}.seasontop h2{font-size:1.80556cqw}.seasontop strong{font-size:2.36111cqw;margin-left:auto}
.weeklist button{width:100%;display:flex;align-items:center;gap:1.31944cqw;padding:0.97222cqw 0.20833cqw;border-bottom:1px solid var(--rule);min-height:6.31944cqw}.weeklist button:hover{background:#1b2e45}
.weeklist button>span{font-size:1.52778cqw;min-width:3.81944cqw;color:var(--blue)}.weeklist h3{font-size:1.59722cqw}.weeklist p{margin-top:0.20833cqw;font-size:1.31944cqw}
.weeklist button>b{margin-left:auto;font-size:1.80556cqw;white-space:nowrap}.weeklist .arr{color:#657d94}
.quarterplan{background:#1b2e45;padding:1.18056cqw;font-size:1.31944cqw;margin-top:0.97222cqw}.quarterplan span{color:#e4ebf3}
.teamsList{margin-top:1.23cqw;display:grid;grid-template-columns:repeat(5,1fr);gap:0.97222cqw}
.teamsList button{padding:1.11111cqw 0.83333cqw;position:relative;border-block:1px solid var(--rule);display:flex;align-items:center;gap:0.83333cqw;font-size:1.52778cqw}
.teamsList button i{display:block;width:0.90278cqw;height:0.90278cqw;background:var(--tile);border:1px solid var(--stripe)}
.teamsList button b{margin-left:auto}
.teamsList button[aria-pressed=true],.teamsList button:hover{color:#f2ce95;background:#1d3046;border-color:#ac956e}
.teamBody{display:grid;grid-template-columns:1fr 1fr;gap:4.02778cqw;margin:1.22cqw 0 .12cqw}
.teamBody h2{font-size:2.63889cqw;letter-spacing:-.04em;margin-bottom:0.48611cqw}
.squad{position:relative;width:100%;aspect-ratio:600/218;margin:.7cqw 0 .25cqw;container-type:inline-size}
.squad svg{position:absolute;inset:0;width:100%;height:100%;stroke:#788da3;stroke-width:1.5;fill:none}
.squad button{position:absolute;display:flex;align-items:center;justify-content:center;gap:.68cqw;transform:translate(-50%,-50%);font-weight:700;font-size:3cqw;min-height:6cqw;min-width:11cqw;background:var(--ground)}
.squad button .pin{width:4.2cqw;height:4.2cqw}
.squad button:not(.boss) .pin img{filter:grayscale(1) brightness(1.08)}
.squad button.boss .pin img{filter:none}
.squad button:hover span{color:#f1d8af}
.teamBody .sumline{font-size:1.28cqw}.teamBody .kicker{font-size:1.35cqw}
.teamTable h3{font-size:1.73611cqw;border-bottom:1.5px solid #708197;padding-bottom:0.76389cqw}
.teamTable button{display:grid;grid-template-columns:3.81944cqw 5.13889cqw 1fr 1.66667cqw;align-items:center;gap:0.69444cqw;height:4.79167cqw;width:100%;border-bottom:1px solid var(--rule);font-size:1.31944cqw}
.teamTable button b{font-size:1.59722cqw}.teamTable button:hover{background:#1b2e45}
.picker{display:flex;align-items:center;font-size:1.38889cqw;letter-spacing:-.02em}.picker>span{font-weight:700;margin-right:1.38889cqw}
.picker button{border:1px solid #9eb1c3;min-width:5.41667cqw;padding:0.69444cqw 1.11111cqw;text-align:center;font-weight:700;background:transparent;margin-left:-1px}
.picker button:is([aria-pressed=true],:hover){background:var(--blue);color:var(--ground);border-color:var(--blue)}
.funnel{display:grid;grid-template-columns:repeat(4,1fr);margin:2.91667cqw 0 2.22222cqw;border-top:1.5px solid #708197;border-bottom:1px solid #a6b8ca}
.funnel>div{position:relative;padding:2.01389cqw 0 2.36111cqw 1.38889cqw}
.funnel h2{font-size:1.66667cqw}
.funnel strong{display:block;line-height:1.23;font-size:5.83333cqw;letter-spacing:-.039em;color:var(--blue);margin:0.625cqw 0 0.76389cqw}
.funnel strong small{font-size:2.5cqw;letter-spacing:-.05em;margin-left:0.34722cqw}.funnel>div:last-child strong{color:var(--accent)}
.funnel span{font-size:1.45833cqw;color:var(--muted)}
.funnel .arr{position:absolute;right:2.63889cqw;top:43%;height:2.36111cqw;width:2.36111cqw;color:#758da4}
.interpret{display:grid;grid-template-columns:1fr 1fr;gap:4.44444cqw}.interpret p{font-size:1.45833cqw;line-height:1.55;margin-top:0.625cqw}.interpret h3{font-size:1.73611cqw}
table{width:100%;text-align:right;border-collapse:collapse;font-size:1.59722cqw}
th,td{white-space:nowrap;padding:1.25cqw 0.83333cqw;border-bottom:1px solid var(--rule)}
th{background:#22354d;color:#e6e9ed;font-size:1.38889cqw}
th:first-child,td:first-child{text-align:left;padding-left:1.45833cqw}th:last-child,td:last-child{padding-right:1.45833cqw}
td b{font-weight:700;color:var(--blue)}
.casesheet{margin:2.29167cqw 0 1.80556cqw}.casesheet td{font-size:1.73611cqw;position:relative}
.casesheet td i{display:inline-block;height:0.83333cqw;background:#94aabe;width:calc(var(--ratio) * 53%);margin-right:1.11111cqw;vertical-align:middle}
.casesheet th:nth-child(4){width:25%}.casesheet td:nth-child(6){background:#1b2e45}
.cases .interpret p{font-size:1.38889cqw}.cases .bottom p{font-size:1.18056cqw}
.goals .math{padding-block:1.02cqw}.goalsgrid{display:grid;grid-template-columns:56% 1fr;gap:3.81944cqw;margin:2.01389cqw 0 0.90278cqw}
.goalsgrid .foot{margin-top:1.04167cqw}.milestones>div{display:flex;gap:1.38889cqw;padding:0.97222cqw 0;border-top:1px solid var(--rule)}
.milestones>div:first-child{border-top:1.5px solid #708197}.milestones>div>b{color:var(--blue);font-size:1.66667cqw;min-width:4.16667cqw}
.milestones p{font-size:1.38889cqw;margin-top:0.34722cqw}

/* The year in one spread. Keep the tree in view when a month is selected. */
.paper{--ground:#0c192b;--rule:#35475b;--blue:#e9c78f;--muted:#bfcbda}
.cover,.tree{background:var(--ground)}
.cap{color:#c6d0dd;border-color:var(--rule)}.cap b{color:var(--blue)}
:is(.cover,.tree) .call:has(.route-line){border:0;padding-left:0;bottom:.8cqw;width:40.8cqw}
.route-line{display:flex;align-items:center;justify-content:space-between;padding:.75cqw .1cqw .68cqw;border-top:1px solid #668099;border-bottom:1px solid var(--rule)}
.route-line>span{display:block;font-weight:500;font-size:1.08cqw;color:var(--muted)}
.route-line b{display:block;font-size:2.67cqw;letter-spacing:-.04em;line-height:1.14;margin-top:.2cqw;color:var(--ink)}
.route-line small{font-size:.5em;margin-left:.18em;font-weight:500}
.route-line .arr{color:#8b9db0;align-self:flex-end;margin-bottom:.57cqw}
.route-line>span:last-child b{color:var(--blue)}
.call .route-note{font-size:1.12cqw;margin-top:.66cqw;min-height:0}
.node.lead .role{letter-spacing:0}.node.member.rLR{color:#c4ceda}
.dots i,.dots i.direct{background:none}.dots i:not(.direct) .pin img{opacity:.87}
.dots i.direct .pin img{filter:none}.dots .pin{width:100%;height:auto;aspect-ratio:1}
.after>div:first-child{background:transparent}
.after>div{padding:.63cqw 1.25cqw}.after>div+div{border-left-color:#5c7592}
.key button{margin-left:1.3em;border-bottom:1px solid #708197;padding:.12em 0;color:var(--ink)}
.key button:hover{color:var(--blue)}
.steps p{line-height:1.47}.steps section{border-top-color:#536780}
.roadkey{display:flex;align-self:flex-end;gap:1.6cqw;font-size:1.21cqw;color:var(--muted);margin-top:-1.96cqw}
.roadkey>span:before{content:'';display:inline-block;background:var(--blue);width:.72em;height:.72em;margin-right:.4em}
.roadkey>span:last-child:before{background:#839db8}
.growth{height:19cqw;gap:0;display:grid;grid-template-columns:repeat(12,1fr)}
.growth button{justify-content:flex-end;gap:.3cqw;position:relative}
.growth button i{width:43%;height:calc(var(--fill)*.72);background:#839db8;display:flex;flex-direction:column;justify-content:flex-end}
.growth button strong{display:grid;place-items:center;color:var(--ground);font-size:1.07cqw;height:var(--direct);line-height:1;background:var(--blue)}
.growth button b{line-height:1.2;font-size:1.74cqw}.growth button small{font-size:.73em;font-weight:500;margin-left:.1em}
.growth button span{padding-top:.45cqw;text-align:center}
.growth .milestone i{background:#afc5d8}.growth button:hover i{background:#e1ecf5}
.growth .milestone b,.growth button:hover span{color:var(--blue)}
.growth button:nth-child(3n+1):not(:first-child){border-left:1px solid var(--rule)}
.road .qrow{margin:.94cqw 0;gap:0}.qrow button{padding:.82cqw 1.32cqw;border-top-color:#435873;gap:.12cqw}
.qrow b{font-size:1.55cqw;white-space:nowrap}.qrow span{font-size:1.16cqw}.qrow .arr{color:var(--blue)}
.stress,.succession{display:flex;justify-content:space-between;align-items:center;margin-top:auto;padding:1.1cqw 0 .4cqw;border-top:1px solid #758ba1;gap:1.12cqw}
.stress .picker{font-size:1.22cqw}.stress .picker button{min-width:3.9cqw;padding:.5cqw .87cqw}
.road .math{background:none;padding:0;font-size:1.55cqw;margin:0}.road .foot{margin-top:.56cqw}
.succession strong{font-size:2.06cqw;letter-spacing:-.036em}.succession b{font-weight:600;font-size:1.55cqw}
.seasontop>b,.coach b{color:var(--blue)}
.seasontop strong{font-size:2.22cqw}
.weeklist button{padding:1.04cqw .12cqw;gap:1.1cqw;min-height:6.72cqw}
.weeklist button p{font-size:1.28cqw}.weeklist .arr{width:1.34cqw}
.quarterplan{border-block:1px solid #556980;background:transparent;padding:1cqw .28cqw;margin-top:1cqw}
.quarterplan b{color:var(--blue)}
.teamsList button[aria-pressed=true]{background:#17293e;border-color:var(--blue)}
.teams .bottom p{max-width:67cqw;color:var(--ink)}
.mode button{min-width:9.2cqw}
.annual-help{color:var(--muted)}
.funnel{margin:2.42cqw 0 2.22cqw;border-bottom-color:#63768d}
.funnel>div{padding:1.6cqw 0 1.86cqw 1.3cqw}
.funnel>div+div{border-left:1px solid var(--rule);padding-left:2.8cqw}
.funnel>div:first-child{padding-left:.2cqw}
.funnel strong{color:var(--ink);font-size:5.24cqw;line-height:1.18}
.team-target>div:nth-child(3) strong{color:var(--blue)}
.team-target>div:last-child strong{color:var(--ink)}
.team-target>div:last-child{border-left:1px solid #8298af}
.turnout{display:grid;grid-template-columns:1.06fr 1fr;gap:4.72cqw;align-items:center}
.turnout h3{font-size:1.92cqw}
.turnout p{margin-top:1cqw;font-size:1.48cqw;line-height:1.55}
.scenarios>div{display:flex;justify-content:space-between;align-items:center;gap:.9cqw;padding:1.16cqw 0;border-bottom:1px solid var(--rule)}
.scenarios>div:first-child{border-top:1px solid var(--rule)}
.scenarios span{color:var(--muted);font-size:1.22cqw}
.scenarios strong,.scenarios b{font-size:1.67cqw}
.scenarios strong{color:var(--blue)}.scenarios .arr{color:var(--muted)}
.casesheet th:nth-child(4),.casesheet td:nth-child(4){text-align:left;padding-left:1.7cqw}
.casesheet td:nth-child(6){background:transparent}.casesheet td i{background:#a7bdcf;width:calc(var(--ratio)*62%)}
.casesheet td:nth-child(4){color:var(--ink)}
.coach{display:grid;grid-template-columns:1fr 1fr 1fr 1.21fr;gap:1.86cqw;margin:1.1cqw 0 0}
.coach div{display:grid;border-top:1px solid #627991;padding-top:.9cqw;gap:.52cqw}
.coach span{font-size:1.44cqw;line-height:1.3}
.goalsgrid{grid-template-columns:52% 1fr;gap:4.19cqw}
.milestones p{font-size:1.3cqw;line-height:1.44}
.milestones h3{font-size:1.58cqw}
.goalsgrid .foot{font-size:1.25cqw}
@media(prefers-reduced-motion:reduce){.key button{display:none}}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}

@container(max-width:779px){
.paper{padding:24px 19px 28px;aspect-ratio:auto;min-height:595px;gap:0;font-size:16px;line-height:1.52}
.cap b{font-size:15px}.cap>span:first-child{flex:1}.cap .folio{white-space:nowrap}.cap{font-size:14px;padding-bottom:10px;margin-bottom:17px}.folio{font-size:13px}
h1,.tree h1{font-size:clamp(25px,6.7cqw,36px);line-height:1.24}h2,h3,.interpret h3{font-size:19px}p,p.deck,.foot,.bottom p{font-size:16px;line-height:1.55}
.deck{margin-bottom:16px}.bottom{flex-wrap:wrap;align-items:stretch;gap:18px;margin-top:20px;padding:0}
.arr{width:19px;height:19px}.forward,.ctas .forward,.textlink{font-size:16px;padding:12px 14px;min-height:46px;gap:14px}
.split,.steps,.interpret,.seasons,.teamBody,.goalsgrid{grid-template-columns:1fr;gap:22px;padding:0}
.split{display:flex;flex-direction:column;align-items:stretch;gap:15px;margin:12px 0}
.split>.arr{transform:rotate(90deg);width:25px;height:25px;align-self:center}
.from{display:grid;grid-template-columns:1fr auto;align-items:center}.from>b{font-size:33px;margin:0}
.dots,.after .dots{grid-template-columns:repeat(6,23px);gap:9px;margin:10px 0 0}
.split p,.dots{grid-column:1/-1}.split p,.steps p,.cases .interpret p,.milestones p,.interpret p{font-size:16px}
.after>div{padding:11px 15px}.after h2{font-size:18px}.after strong{font-size:23px}.key,.steps h3{font-size:16px}
.steps{gap:14px}.steps section{padding:10px 0 0}.start .bottom{justify-content:flex-start}
.treehead,.recruitHead{flex-direction:column;align-items:flex-start}

.cover,.tree{padding:22px 18px 15px}
.treehead{display:flex;align-items:stretch;flex-direction:column;gap:15px}
.edition{font-size:14px;gap:12px}.edition b{font-size:18px}.edition span{padding-left:12px}
.treehead h1{font-size:clamp(20px,5.72cqw,32px);white-space:nowrap;margin-top:7px;line-height:1.26}
.treehead h1 i{margin-inline:.02em}
.ranks{gap:0;justify-content:space-between;padding:0}
.ranks>div,.ranks>div:first-child,.ranks>div:last-child{flex:1;min-width:0;padding:0 0 0 4.4cqw}
.ranks>div:first-child{padding:0;flex:.82}
.ranks span{font-size:14px;margin:0 0 5px}.ranks b{font-size:26px}.ranks small{font-size:14px;margin-left:3px}
.subline{position:static;margin-top:16px;font-size:14px;flex-direction:column;align-items:stretch;gap:6px}
.subline>span{font-size:13px}
.tools{gap:12px;justify-content:space-between}
.tools button{min-height:42px;gap:8px;padding:8px 16px;font-size:15px}
.eventkey{gap:7px}.eventkey:before,.node:is(.joined,.raised) .pin:after{width:7px}
.stage{position:relative;inset:auto;display:flex;flex-direction:column;margin-top:0}
.plot{width:min(100%,490px);margin:74px auto 0;aspect-ratio:var(--ratio);container-type:inline-size}
.plot:before{position:absolute;left:2.286%;top:-38px;width:calc(50% - 106px);height:39px;border-left:1px solid #74859a;border-top:1px solid #74859a;border-top-left-radius:8px;content:''}
.wires{display:none}.wires.narrow{display:block}
.wires path{stroke-width:1.25}
.me{top:-38px;left:50%;font-size:19px;gap:10px;line-height:1.05}
.me small{font-size:13px;margin-top:4px}
.me .pin{width:43px;height:43px}
.node,.node.member,.node.lead{top:var(--v);left:var(--u);display:flex;transform:translate(-50%,-50%);flex-direction:row;gap:1.1cqw;letter-spacing:0;font-size:clamp(12px,4cqw,17px);min-width:18cqw;height:12cqw}
.node.lead{width:27cqw;min-width:27cqw;gap:1.75cqw;font-size:clamp(14px,4.5cqw,20px)}
.node.lead small{font-size:clamp(12px,3.8cqw,16px);margin-top:2px}
.lead .pin{width:8cqw;height:8cqw}.member .pin{width:6cqw;height:6cqw}
.node:is(.joined,.raised) .pin:after{right:-.65cqw;top:-.72cqw}
.call{position:relative;inset:auto;width:100%;margin:15px auto 12px;padding:3px 0 3px 14px}
.call h3{font-size:18px;margin-right:25px}.call h3 span{margin-right:10px}
.call p{font-size:15px;min-height:0;margin-top:6px}
.call .close{width:32px;height:32px;font-size:22px;top:0}
.quota{font-size:14px;gap:12px;margin-top:10px;flex-wrap:wrap}
.calendar{margin-top:16px}.quarters{grid-template-columns:1fr 1fr;gap:0}
.quarters button{display:grid;grid-template-columns:auto 1fr auto;gap:5px;padding:5px 6px;min-height:60px;font-size:13px;letter-spacing:-.03em;text-align:left}
.quarters button+button:before{height:30px}.quarters button:nth-child(odd):before{display:none}
.quarters b{font-size:18px}.quarters strong{white-space:nowrap}
.monthline{grid-template-columns:repeat(6,1fr)}
.monthline button{flex-direction:column;gap:0;min-height:62px;font-size:14px}
.monthline button b{font-size:18px}
.finish{padding:30px 24px 25px;background:#020e23;min-height:max(680px,114cqw)}
.closingArt{object-position:91% center;height:48%;top:auto;mask-image:linear-gradient(transparent,#000 21%,#000 80%,transparent)}
.closingText{gap:25px;flex:1}.plogo{width:82px}
.finish h1{font-size:clamp(31px,9cqw,49px);margin:15px 0 18px}
.finish p{font-size:18px}.finish .ranks{margin-top:19px}
.ctas{margin-top:auto;gap:24px}.ctas button.forward,.ctas button.textlink{font-size:16px;min-height:46px}

.growth{height:auto;display:grid;gap:0;grid-template-columns:1fr;margin:3px 0 0}
.growth button{display:grid;grid-template-columns:40px 1fr 46px;align-items:center;min-height:44px;border-bottom:1px solid var(--rule);font-size:15px;text-align:left}
.growth button i{height:14px!important;width:calc(var(--fill)*1%)}.growth button b{order:3;font-size:17px;text-align:right}.growth button span{order:-1}
.qrow{grid-template-columns:1fr 1fr;gap:14px 8px;margin:22px 0}.qrow button{padding:10px 4px}.qrow span{font-size:15px}.qrow b{font-size:17px}.math{padding:13px 15px;font-size:17px}
.seasons{margin-top:0}.seasontop{padding:10px 0;gap:9px}.seasontop h2{font-size:18px}.seasontop strong,.seasontop b{font-size:21px}
.weeklist button{padding:12px 0;min-height:73px;gap:8px}.weeklist h3{font-size:16px}.weeklist p{font-size:14px}.weeklist button>span{font-size:15px;min-width:35px}.weeklist button>b{font-size:16px}
.quarterplan{padding:11px 10px;font-size:14px;gap:10px;flex-wrap:wrap}.quarterplan span{font-size:15px}
.teamsList{grid-template-columns:repeat(2,1fr);gap:5px;margin-top:0}.teamsList button{font-size:15px;padding:12px 7px;gap:6px}.teamsList button i{width:10px;height:10px}
.teamsList button:last-child{grid-column:1/-1}.teamBody{margin:25px 0 3px}.teamBody h2{font-size:25px}
.teamBody .sumline,.teamBody .kicker{font-size:15px}.teamTable h3{font-size:19px}.squad{margin:22px 0 14px}
.teamTable button{font-size:14px;min-height:56px;height:auto;padding:8px 0;grid-template-columns:38px 50px 1fr 15px;gap:5px}.teamTable button b{font-size:16px}.teamTable .arr{width:15px;height:15px}
.picker{font-size:15px;flex-wrap:wrap}.picker button{min-height:44px;min-width:54px;padding:8px 11px}.picker>span{margin-right:13px}
.funnel{grid-template-columns:1fr 1fr;margin:6px 0 24px}.funnel>div{padding:16px 6px}.funnel h2{font-size:18px}.funnel strong{font-size:44px;margin:3px 0;line-height:1.2}.funnel strong small{font-size:21px}.funnel span{font-size:15px}
.funnel .arr{right:8px;top:42%;width:20px;height:20px}.funnel>div:nth-child(2) .arr{display:none}
.casesheet{margin:4px 0 20px}.casesheet table,.casesheet tbody{display:block}.casesheet thead{display:none}.casesheet tr{padding:15px 0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 6px;border-top:1.5px solid #708197}.casesheet td,.casesheet td:first-child,.casesheet td:last-child{white-space:normal;display:block;text-align:center;border:none;font-size:19px;padding:5px 0}
.casesheet td:before{content:attr(data-label);display:block;font-size:13px;color:var(--muted)}
.casesheet td:nth-child(4){grid-column:1/-1;color:var(--blue);background:#1b2e45}.casesheet td:nth-child(4) i{height:9px;margin-right:10px}
.cases .bottom p{font-size:14px}
.goalsgrid{margin:0 0 15px}.goalsgrid th,.goalsgrid td{font-size:15px;text-align:center;padding:12px 3px}.milestones>div{gap:12px;padding:14px 0}.milestones>div>b{font-size:19px;min-width:45px}
}

@container(max-width:779px){
  :is(.cover,.tree) .call:has(.route-line){width:100%;padding:0;bottom:auto}
  .route-line{padding:12px 0 10px}.route-line>span{font-size:clamp(11px,3.48cqw,15px)}.route-line b{font-size:25px;margin-top:4px}.route-line .arr{width:16px;height:18px;margin-bottom:6px}
  .call .route-note{font-size:15px;margin-top:9px}
  .after>div{padding:10px 14px}.key button{min-height:42px;margin-left:auto}
  .roadkey{align-self:stretch;font-size:14px;gap:16px;margin:1px 0 14px}
  .growth{height:auto;grid-template-columns:1fr;gap:0}.growth button{display:grid;min-height:45px;grid-template-columns:42px 1fr 48px;gap:6px}
  .growth button i{width:var(--fill);height:21px!important;flex-direction:row;justify-content:flex-start}
  .growth button strong{height:100%;width:var(--direct);font-size:13px}
  .growth button b{font-size:17px}.growth button span{padding:0;text-align:left}
  .growth button:nth-child(3n+1):not(:first-child){border-left:0;border-top:1px solid #7286a1}
  .road .qrow{margin:20px 0;gap:12px 8px}.qrow button{padding:10px 3px;gap:5px}.qrow b{font-size:clamp(14px,4.33cqw,17px)}.qrow span{font-size:14px}
  .stress,.succession{flex-direction:column;align-items:stretch;gap:13px;padding-top:14px}
  .road .math{font-size:17px;line-height:1.5}.stress .picker{font-size:14px}
  .stress .picker button{min-width:53px}.road .foot,.goals .foot{font-size:15px;margin-top:13px}
  .succession b{font-size:16px}.succession strong{font-size:clamp(17px,5cqw,22px)}
  .seasontop strong{font-size:21px}.weeklist button{gap:8px;min-height:83px;padding:10px 0}
  .weeklist button p{font-size:14px;margin-top:4px}.weeklist .arr{width:16px}
  .quarterplan{margin-top:10px;padding:10px 1px;gap:6px}
  .teams .bottom p{max-width:100%}.mode button{min-width:104px}
  .recruitHead{gap:15px}.recruiting .deck{margin-top:14px}
  .funnel{margin:6px 0 24px}.funnel>div,.funnel>div+div,.funnel>div:first-child{padding:15px 4px;border:0}
  .funnel>div:nth-child(2n){padding-left:13px;border-left:1px solid var(--rule)}
  .funnel>div:nth-child(n+3){border-top:1px solid var(--rule)}
  .funnel strong{font-size:41px}.funnel h2{font-size:17px}.funnel span{font-size:14px}
  .turnout{grid-template-columns:1fr;gap:16px}.turnout h3{font-size:19px}.turnout p{font-size:16px;margin-top:9px}
  .scenarios>div{gap:4px;padding:14px 0}.scenarios span{font-size:13px}.scenarios strong,.scenarios b{font-size:clamp(13px,4.3cqw,18px)}
  .casesheet td:nth-child(4){padding:11px 12px;text-align:left}.casesheet td:nth-child(4):before{margin-bottom:6px}
  .coach{grid-template-columns:1fr 1fr;gap:16px 11px;margin-top:4px}.coach div{padding-top:9px;gap:5px}.coach span{font-size:15px}
  .goalsgrid{grid-template-columns:1fr;gap:22px}.milestones h3{font-size:18px}.milestones p{font-size:16px}
}

/* The second split is a decision after December, never a new year-end target. */
.goalsgrid{grid-template-columns:46.75% 1fr;gap:4.5cqw;margin:2.04cqw 0 0}
.goalsgrid h2{font-size:1.74cqw;line-height:1.3;margin-bottom:1.23cqw}
.goalsgrid th,.goalsgrid td{font-size:1.38cqw;padding:.96cqw .85cqw}
.goalsgrid th{font-size:1.21cqw}
.independence{min-width:0}
.branch-axis{display:flex;gap:.36cqw}
.branch-axis span{display:block;text-align:center;background:#93aabe;font-weight:700;color:#0c192b;font-size:1.28cqw;line-height:3.78cqw;white-space:nowrap}
.branch-axis span:first-child{background:var(--blue)}
.branch-grid{margin-top:1.16cqw;border-top:1px solid #61768f}
.branch-grid button{display:grid;grid-template-columns:1.66fr 1fr .92fr 1fr;width:100%;padding:1.03cqw .72cqw;align-items:baseline;gap:.22cqw;border-bottom:1px solid #485f7b;white-space:nowrap;font-size:1.22cqw}
.branch-grid button[aria-pressed=true]{background:#1b2d43;box-shadow:inset .2cqw 0 0 var(--blue)}
.branch-grid button[aria-pressed=true] strong{color:var(--blue)}
.branch-grid button:hover{background:#24384f}
.branch-grid span+span,.branch-grid strong{text-align:right}
.branch-grid strong{font-size:1.41cqw}
.branch-take{font-size:1.31cqw;margin-top:1.06cqw;line-height:1.45;color:#e4ebf3}
.team-target span{font-size:1.25cqw}
@container(max-width:779px){
 .goalsgrid{grid-template-columns:1fr;gap:23px;margin-top:0}
 .goalsgrid h2{font-size:18px;margin:0 0 12px}
 .goalsgrid th,.goalsgrid td{font-size:clamp(13px,3.92cqw,16px);padding:10px 3px}
 .branch-axis{gap:3px}.branch-axis span{font-size:14px;line-height:41px}
 .branch-grid{margin-top:12px}
 .branch-grid button{grid-template-columns:1fr 1fr 1fr;row-gap:3px;font-size:15px;padding:11px 9px}
 .branch-grid button>span:first-child{grid-column:1/-1;color:var(--muted);font-size:14px}
 .branch-grid button>span:nth-child(2){text-align:left}.branch-grid strong{font-size:17px}
 .branch-grid button[aria-pressed=true]{box-shadow:inset 3px 0 0 var(--blue)}
 .branch-take{font-size:16px;line-height:1.5;margin:12px 0 0}
 .team-target span{font-size:clamp(12px,3.7cqw,16px)}
 .cap b{display:block;margin-bottom:4px}
 .cap>span:first-child{line-height:1.45}
 .cap .navsep{display:none}.cap{align-items:flex-start}
 .road .math{word-break:keep-all;text-wrap:balance}
}
@container(max-width:335px){.paper{padding:19px 12px}.casesheet td:before{font-size:12px}.funnel strong{font-size:39px}.teamsList button{font-size:14px}.treehead h1{font-size:19px}.picker button{padding-inline:9px}}
`;
const journeyStyles=`.paper.journey:not(.tree){--amber:#e9c78f;--cool:#adbed1;--white:#f8f6ef;background:#0c192b;isolation:isolate;padding:2.84cqw 4.38cqw 2.56cqw;contain:layout}
.journey:not(.tree) .cap {font-size:1.36cqw;letter-spacing:-.014em;border-bottom:1px solid var(--rule);margin:0 0 1.66cqw;padding-bottom:1.05cqw}
.journey:not(.tree) .cap b{font-size:1.5cqw}
.journey:not(.tree) .cap .folio{font:500 1.27cqw/1.1 Pretendard,sans-serif;letter-spacing:.01em}
.journey:not(.tree) h1{font-size:3.41cqw;letter-spacing:-.048em;line-height:1.18}
.journey:not(.tree) .deck{font-size:1.47cqw;margin-top:.86cqw}
.journey .bottom{border-top:1px solid var(--rule);padding-top:1.05cqw;min-height:3.8cqw;justify-content:space-between;gap:1.8cqw}
.journey .bottom p{font-size:1.4cqw;line-height:1.42}
.journey .bottom strong,.journey .deck strong{color:var(--ink)}
.journey .forward{font-size:1.37cqw;line-height:1.14;padding:.52cqw 0 .46cqw;gap:1cqw;flex:0 0 auto;border:0}
.journey .forward .arr{width:1.6cqw}
.journey .wm{color:var(--muted)}
.journey :where(.jmon,.jtabs) button{min-height:42px}
.journey .jorg{width:100%;position:relative;flex:1;margin-top:1.26cqw;margin-bottom:1.2cqw}
.journey .jorg svg{position:absolute;inset:0;width:100%;height:100%;stroke:#8295ad;stroke-width:1.42;fill:none}
.journey .jorg .place{position:absolute;display:flex;align-items:center;gap:.92cqw;transform:translate(-50%,-50%);white-space:nowrap}
.journey .jorg .place .pin{height:5.22cqw;width:5.22cqw;display:grid;place-items:center}
.journey .jorg .place .pin img,.journey .jrack .pin img{display:block;width:100%;height:auto}
.journey .jorg .place strong{font-size:1.94cqw;line-height:1.19}
.journey .jorg .place small{font-size:1.37cqw;display:block;color:var(--muted);font-weight:500;margin-top:.24cqw}
.journey .jorg .place.jfounder .pin{width:6.15cqw;height:6.15cqw}
.journey .jfounder b{color:var(--blue);font:500 2.24cqw Georgia,serif}
.journey .jorg .stepdown{align-items:center;flex-direction:column;gap:0;min-width:3.6cqw}
.journey .jorg .stepdown strong{font-size:1.46cqw;color:#c7d4e2}
.journey .jorg .place.jdirect strong{font-size:1.6cqw}
.journey .jorg .stepdown strong b{font-size:1.06cqw;color:#aabbd0;font-weight:600}
.journey .jorg .stepdown strong em{font-style:normal;color:#f5f5f3;font-weight:650}
.journey .smalltree .kids span{white-space:nowrap}
.journey .smalltree .kids{flex-wrap:wrap}
.journey .jorg .stepdown .pin{width:4.02cqw;height:4.02cqw;filter:grayscale(1) sepia(.22) hue-rotate(176deg)}
.journey .jorg .firstsub .pin{filter:saturate(.42)}
.journey .jcall{position:absolute;width:41%;left:58%;top:79%;border-top:1px solid #597088;display:flex;justify-content:space-between;padding:.78cqw .52cqw 0 0;color:var(--muted);font-size:1.24cqw}
.journey .jcall b{font-size:2cqw;display:block;color:var(--ink);letter-spacing:-.035em}
.journey .jcall span:last-child b{color:var(--blue)}
.journey .smalltree{display:none}
.paper.journey.cover,.paper.journey.finish{padding:4.1cqw 5.72cqw;background:#020d23}
.journey.cover .plogo,.journey.finish .plogo{width:7.7cqw}
.journey .jhero{position:absolute;left:5.75cqw;top:15.05cqw;width:49%;color:#ffe3ab}
.journey.cover .jhero h1{font-size:6.16cqw;line-height:1.14;margin:0;letter-spacing:-.049em}
.journey .jhero p{font-size:2.09cqw;line-height:1.42;color:var(--ink);margin-top:4.4cqw;letter-spacing:-.037em;font-weight:650}
.journey .jhero small{display:block;color:#c1d1e1;font-size:1.56cqw;margin-top:.98cqw}
.journey .jhero .forward{margin-top:2cqw}
.journey.finish .closingText{height:100%}
.journey.finish .closingText h1{font-size:4.42cqw}
.journey.finish .closingText p{font-size:1.94cqw}
.journey .jramp{display:grid;grid-template-columns:1fr auto 1fr auto 1fr;align-items:center;gap:1.4cqw;margin:3cqw 0 0}
.journey .jramp>div{padding-right:1cqw}
.journey .jramp>.arr{width:3.3cqw;height:3.3cqw;stroke:#758ba3}
.journey .jramp small{display:block;font-size:1.55cqw;font-weight:600;color:var(--muted)}
.journey .jramp b{font-size:5.35cqw;letter-spacing:-.048em;line-height:1.28}
.journey .jramp b i{font-size:2.1cqw;font-style:normal;letter-spacing:0;margin-left:.16em}
.journey .jramp>div:last-child b{color:var(--blue)}
.journey .jrack{display:grid;grid-template-columns:repeat(6,1fr);gap:.4cqw;margin:1cqw 0 1.12cqw;height:8.75cqw;align-content:start}
.journey .jrack .pin{width:3.8cqw;height:3.8cqw;display:block;margin:auto}
.journey .jrack i:not(.direct){filter:grayscale(1) sepia(.2) hue-rotate(176deg)}
.journey .jramp p{font-size:1.5cqw;border-top:1px solid var(--rule);padding-top:.88cqw}
.journey .jramp>div:last-child p{color:var(--blue)}
.journey .jflat{display:flex;align-items:center;justify-content:space-between;margin-top:auto;padding:1.1cqw 0 0;border-top:1px solid var(--rule)}
.journey .jflat p{font-size:1.46cqw}
.journey .jflat button{color:var(--blue);font-size:1.35cqw}
.journey .jmatrix{display:grid;margin:2.5cqw 0 .98cqw}
.journey .jrow{display:grid;grid-template-columns:13.1cqw 29cqw 1fr;align-items:center;gap:2cqw;min-height:8.7cqw;border-top:1px solid var(--rule);padding:.8cqw 0}
.journey .jrow:first-child{border-color:#627487}
.journey .jrow em{font-size:1.48cqw;line-height:1.38;font-weight:650;letter-spacing:-.016em}
.journey .jrow b{font-size:1.88cqw;line-height:1.3;letter-spacing:-.031em}
.journey .jrow p{font-size:1.51cqw;line-height:1.46;letter-spacing:-.017em}
.journey .jrow p small{display:block;color:#f4f2ee;font-size:1.54cqw;font-weight:620;margin-bottom:.35cqw}
.journey.icplan .jrow{grid-template-columns:14.15cqw 22cqw 1fr}
.journey.school .jrow{grid-template-columns:12.36cqw 27cqw 1fr;min-height:8.24cqw}
.journey.school .jrow p{font-size:1.45cqw}
.journey .jrow .num{font:400 2.2cqw Georgia,serif;margin-right:.5cqw}
.journey .jcols{display:grid;grid-template-columns:repeat(4,1fr);gap:2.28cqw;margin-top:2.3cqw}
.journey .jcols>div{border-top:1px solid #576d82;padding:.92cqw 0}
.journey .jcols>div h2{font-size:1.65cqw;color:var(--muted)}
.journey .jcols>div strong{font-size:4.33cqw;line-height:1.31;letter-spacing:-.04em}
.journey .jcols>div small{font-size:1.7cqw;font-weight:650;margin-left:.38cqw}
.journey .jcols>div:last-child strong,.journey .jcols>div:last-child small{color:var(--blue)}
.journey .jcols>div p{font-size:1.31cqw;margin-top:.4cqw}
.journey .jpair{display:grid;grid-template-columns:1fr 1fr;gap:4.3cqw;margin-top:2.45cqw}
.journey .jpair article{border-top:1px solid var(--rule);padding:1.28cqw 0 0}
.journey .jpair h2{font-size:1.56cqw;color:var(--blue);margin-bottom:.63cqw}
.journey .jpair h3{font-size:2.14cqw;line-height:1.35}
.journey .jpair p{font-size:1.4cqw;line-height:1.53;margin-top:.64cqw;color:var(--muted)}
.journey .jtab{margin:1.75cqw 0 .96cqw;width:100%;border-collapse:collapse;table-layout:fixed;font-size:1.55cqw;letter-spacing:-.02em;font-variant-numeric:tabular-nums;text-align:right}
.journey .jtab :is(th,td){padding:.72cqw 1.2cqw;border:0;border-bottom:1px solid var(--rule);font-size:inherit;text-align:inherit;line-height:1.46}
.journey .jtab th{font-size:1.27cqw;color:#bdcad9;font-weight:550}
.journey .jtab td{color:var(--ink);font-weight:570}
.journey .jtab td:last-child,.journey .jtab th:last-child{color:var(--blue);font-weight:700}
.journey .jtab thead tr{background:#15283d}
.journey .jtab tfoot tr{background:#182c43}
.journey .jtab tfoot td{font-weight:750;padding-block:.95cqw}
.journey .jtab :is(th,td):first-child{text-align:left;white-space:nowrap}
.journey .jtab tbody tr>*:first-child{color:var(--blue);font-weight:600}
.journey .jtab tbody tr:hover{background:#14283f}
.journey .jtab tbody button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:1cqw}
.journey .jbreak{font-size:1.39cqw;color:var(--muted);margin-top:.6cqw}
.journey .jbreak b{color:var(--ink)}
.journey.goals .jtab,.journey.rewards .jtab{text-align:left;margin-top:2.33cqw;font-size:1.56cqw}
.journey.goals .jtab td,.journey.rewards .jtab td{height:5.95cqw;line-height:1.34}
.journey.goals .jtab td:nth-child(2),.journey.rewards .jtab td:nth-child(2){font-weight:650;color:#ead2a7}
.journey .jtab td small{font-size:1.22cqw;color:var(--muted);margin-top:.35cqw;display:block}
.journey .jtab .jbig{font-size:1.76cqw;color:var(--blue);font-weight:700}
.journey .jtab.jnum td:last-child{color:var(--blue)}
.journey .qwork{display:grid;grid-template-columns:repeat(4,1fr);gap:1.82cqw;margin-top:1.34cqw}
.journey .qwork b{font-size:2.13cqw;color:var(--ink)}
.journey .qwork p{font-size:1.42cqw;line-height:1.48;margin-top:.44cqw}
.journey .qwork h2{font-size:1.56cqw;color:var(--blue);margin-bottom:.25cqw}
.journey .qwork>div{border-top:1px solid var(--rule);padding-top:1.45cqw}
.journey .jactions{margin-top:1.45cqw}
.journey .jactions .jrow{min-height:6cqw;grid-template-columns:13.5cqw 28cqw 1fr;gap:1.4cqw}
.journey .jactions .jrow:last-child{border-top:1px solid #d4b279}
.journey .jactions b{font-size:1.77cqw}
.journey .jactions em{font-size:1.62cqw}
.journey .jactions p{font-size:1.46cqw}
.journey .jtabs{display:flex;align-items:center;gap:1.72cqw;margin:1.76cqw 0 .2cqw}
.journey .jtabs button{font-size:1.42cqw;color:#a5b9d0;font-weight:560;border-bottom:2px solid transparent;text-align:center;min-width:4.36cqw}
.journey .jtabs .selected{color:var(--blue);border-color:var(--blue)}
.journey .jtabs small{color:var(--muted);margin-left:auto;font-size:1.32cqw}
.journey .jquote{color:var(--ink);font-size:1.6cqw}
.journey button:hover{color:#fff4d9}
@media(prefers-reduced-motion:no-preference){
 .journey .jorg .place,.journey .jramp>div,.journey .jrow,.journey .jcols>div,.journey .jtab tbody tr,.journey .jhero,.journey .closingText>div{animation:surface .48s cubic-bezier(.21,.67,.28,1) both;animation-delay:var(--delay,0ms)}
 @keyframes surface{from{opacity:0;translate:0 5px}to{opacity:1;translate:0 0}}
}
@container(max-width:1079px) and (min-width:780px){
 .journey .forward,.journey .jflat button,.journey .jtabs button{min-height:44px}
 .journey .jtabs{margin-top:.48cqw}.journey .jactions{margin-top:.9cqw}
 .journey .jtabs button{min-width:48px}
 .journey .jtab.jnum :is(td,th){padding-block:.49cqw}
 .journey .jtab.jnum td button {min-height:35px}
}
@container(max-width:779px){
 .paper.journey:not(.tree){padding:24px 20px 25px;min-height:550px}
 .journey:not(.tree) .cap{font-size:14px;margin:0 0 19px;padding-bottom:13px}
 .journey:not(.tree) .cap b{font-size:14px;letter-spacing:0}
 .journey:not(.tree) .cap .folio{font-size:12px}
 .journey:not(.tree) h1{font-size:clamp(25px,6.42cqw,38px);line-height:1.27;letter-spacing:-.04em}
 .journey:not(.tree) .deck{font-size:16px;margin-top:11px}
 .journey .bottom{flex-wrap:wrap;padding-top:14px;gap:10px;margin-top:22px;min-height:44px}
 .journey .bottom p,.journey .jflat p,.journey .jflat button,.journey .jquote,.journey .jbreak,.journey .jbreak b{font-size:15px}
 .journey .forward,.journey .jflat button{min-height:44px;font-size:16px;gap:12px}
 .journey .forward .arr{width:19px;height:19px}
 .journey .jflat{flex-wrap:wrap;margin-top:18px;padding-top:15px;gap:12px}
 .journey .jorg{display:none}
 .journey .smalltree{display:flex;flex-direction:column;align-items:flex-start;margin-top:22px}
 .journey .smalltree .pin{display:inline-block;width:33px;height:33px;flex:none}
 .journey .smalltree .pin img{width:100%;height:100%;object-fit:contain}
 .journey .smalltree b{font-size:17px}
 .journey .smalltree .parent{display:flex;align-items:center;gap:10px;color:var(--blue)}
 .journey .smalltree .side{position:relative;width:calc(100% - 18px);margin-left:16px;padding:15px 0 4px 21px;border-left:1px solid #69819b}
 .journey .smalltree .side:before{position:absolute;top:32px;left:0;content:"";width:19px;border-bottom:1px solid #69819b}
 .journey .smalltree .side:last-child{border-color:transparent}
 .journey .smalltree .side:last-child:before{height:32px;top:0;left:-1px;border-left:1px solid #69819b}
 .journey .smalltree .line{display:flex;align-items:center;gap:9px}
 .journey .smalltree .line strong{font-size:18px}
 .journey .smalltree .line small{margin-left:auto;color:var(--muted);font-size:14px}
 .journey .smalltree .kids{margin:9px 0 0 13px;padding:7px 0 0 10px;border-left:1px solid #465d77;display:flex;align-items:start;gap:10px}
 .journey .smalltree .kids span{display:flex;align-items:center;flex-direction:column;font-size:13px;color:var(--muted)}
 .journey .smalltree .kids .pin{filter:grayscale(1);width:30px;height:30px}
 .journey .smalltree .kids i{display:block;border-left:1px solid #7c96b3;height:12px;margin:3px 0}
 .journey .smalltree .kids .siblings{display:flex;flex-direction:row;align-items:flex-start;justify-content:center;position:relative;width:126px;gap:6px}
 .journey .smalltree .kids .siblings .pin{width:26px;height:26px}
 .journey .smalltree .kids:has(.siblings)>span:has(.siblings){order:1;flex-basis:100%;flex-direction:row;justify-content:flex-start;font-weight:700;color:#f6e5c7;gap:4px}
 .journey .smalltree .kids:has(.siblings)>span:has(.siblings)>.pin{filter:saturate(.5)}
 .journey .smalltree .kids span:has(.siblings)>i{border:0;border-top:1px solid #7c96b3;height:0;flex:1;max-width:36px;margin-right:-4px}
 .journey .smalltree .kids .siblings>span{font-weight:500;min-width:48px}
 .journey .smalltree .kids span:has(.siblings)>.siblings:after{content:'';width:5px;height:5px;transform:rotate(45deg);position:absolute;top:calc(50% - 3px);left:-4px;border-right:1px solid #7c96b3;border-top:1px solid #7c96b3}
 .journey .smalltree .kids:has(.siblings)>span:not(:has(.siblings)){flex:0 0 max(54px,24%)}
 .journey .smalltree .kids:has(.siblings){gap:13px 8px}
 .paper.journey.cover,.paper.journey.finish{padding:31px 24px;min-height:max(590px,120cqw);background:#030f25}
 .journey .closingArt{top:auto;bottom:0;height:56%;object-fit:cover;object-position:88% center;mask-image:linear-gradient(transparent,#000 20%)}
 .journey.cover .plogo,.journey.finish .plogo{width:80px}
 .journey .jhero{position:relative;left:auto;top:auto;width:100%;margin:28px 0 58cqw}
 .journey.cover .jhero h1{font-size:clamp(43px,11.5cqw,70px);line-height:1.1}
 .journey .jhero p{font-size:19px;margin-top:25px}.journey .jhero small{font-size:15px;margin-top:7px}
 .journey .jhero .forward{margin-top:7px}.journey.finish .closingText{height:auto;gap:25px;justify-content:flex-start}
 .journey.finish .closingText h1{font-size:clamp(30px,8.6cqw,47px);margin:15px 0}.journey.finish .closingText p{font-size:17px}
 .journey.finish .ctas{margin-top:auto;gap:12px}.journey.finish .closingArt{height:48%}
 .journey .jramp{display:flex;flex-direction:column;gap:19px;margin:22px 0 0;align-items:stretch}
 .journey .jramp>.arr{display:none}.journey .jramp>div{display:grid;grid-template-columns:95px 1fr;gap:5px 12px;padding:12px 0 0;border-top:1px solid #485c73}
 .journey .jramp small{font-size:15px}.journey .jramp b{font-size:34px;grid-column:1}.journey .jramp b i{font-size:17px}
 .journey .jrack{grid-column:2;grid-row:1/3;gap:2px;align-content:center;margin:0;height:auto}
 .journey .jrack .pin{width:min(8cqw,43px);height:min(8cqw,43px)}.journey .jramp p{grid-column:1/-1;border:0;font-size:15px}
 .journey .jmatrix,.journey .jactions{margin:23px 0 0}
 .journey .jmatrix .jrow,.journey .jactions .jrow{display:flex;flex-direction:column;align-items:flex-start;gap:7px;padding:17px 0}
 .journey .jrow em,.journey .jactions em{font-size:15px}
 .journey .jmatrix .jrow b,.journey .jactions b{font-size:21px}
 .journey .jmatrix .jrow p,.journey .jactions p{font-size:16px}
 .journey .jrow p small{font-size:16px;margin:1px 0 5px}
 .journey .jcols{grid-template-columns:1fr 1fr;gap:16px;margin-top:24px}
 .journey .jcols>div{padding:12px 0}.journey .jcols>div h2,.journey .jcols>div small{font-size:16px}
 .journey .jcols>div strong{font-size:33px}.journey .jcols>div p{font-size:14px}
 .journey .jpair{display:block;margin-top:19px}.journey .jpair article{padding:18px 0 9px}
 .journey .jpair p,.journey .jpair h2{font-size:16px}.journey .jpair h3{font-size:20px}.journey .jpair h2{margin-bottom:7px}
 .journey table.jtab,.journey.goals table.jtab,.journey.rewards table.jtab{display:block;font-size:16px;margin:20px 0 12px;width:100%}
 .journey .jtab :is(tbody,tfoot){display:block}.journey .jtab thead,.journey .jtab colgroup{display:none}
 .journey .jtab tr{display:grid;grid-template-columns:1fr 1fr;gap:9px 12px;padding:15px 0 18px;border-top:1px solid var(--rule)}
 .journey.goals .jtab tr,.journey.rewards .jtab tr{display:flex;flex-direction:column;gap:10px}
 .journey .jtab tr td,.journey.goals .jtab tr td,.journey.rewards .jtab tr td,.journey .jtab.jnum tr td{display:flex;align-items:first baseline;justify-content:space-between;gap:6px;border:0;height:auto;padding:0;font-size:16px;line-height:1.4;color:#fff}
 .journey .jtab td:first-child{grid-column:1/-1;text-align:left!important;color:var(--blue)!important;font-size:19px!important}
 .journey .jtab td:not(:first-child):before{content:attr(data-label);font-size:13px;flex:none;color:var(--muted);font-weight:500}
 .journey .jtab td button{min-height:44px}.journey .jtab tbody button .arr{width:20px;height:20px}
 .journey .jtab tfoot tr{padding-inline:9px}.journey .jtab td strong{font-size:18px}.journey .jtab td small{font-size:14px}
 .journey .jtab.jnum td:last-child{color:var(--blue)}
 .journey .jtab tr td:not(:first-child){white-space:normal;text-align:right}
 .journey .jtab:not(.jnum) tr td{display:grid;grid-template-columns:67px 1fr;text-align:left;gap:12px}.journey .jtab:not(.jnum) tr td:first-child{display:flex}
 .journey .jtab .jbig{font-size:18px}
 .journey .jtab span{min-width:0;overflow-wrap:anywhere}
 .journey .jtabs{gap:8px;flex-wrap:wrap;margin-top:18px}.journey .jtabs button{min-width:49px;min-height:44px;font-size:17px}
 .journey .jtabs small{width:100%;font-size:15px;padding-top:9px}
}
@container(max-width:374px){
 .paper.journey:not(.tree){padding-inline:14px}.journey .jtab.jnum tr td{font-size:14px;letter-spacing:-.045em}
 .journey .jtab td:not(:first-child):before{font-size:12px}
 .journey .jorg+.smalltree .side{padding-left:15px}
 .journey .jorg+.smalltree .line{gap:5px}
 .journey .jorg+.smalltree .line small{font-size:13px}
 .journey:not(.tree) .cap .navsep{display:none}.journey:not(.tree) .cap b{display:none}
}

.journey:not(.tree) .jtab :is(td,th){white-space:normal;overflow-wrap:anywhere;word-break:keep-all}
.journey.goals .jtab tbody td:last-child{font-size:1.47cqw;color:#e0e8f2;font-weight:500}
.journey .jorg .place .pin img,.journey .smalltree .pin img,.journey .jrack .pin img{filter:none}
.journey .jorg .stepdown .pin img{filter:brightness(1.15)}
.journey .jrack i:not(.direct) img{filter:brightness(1.14)}
@container(max-width:779px){.journey.goals .jtab tbody td:last-child{font-size:16px}}

.journey .jtab tbody .jdetail,.journey .jminibar button{font:inherit;color:var(--blue);padding:0;min-width:48px;min-height:42px;border:none;background:none;cursor:pointer;}
.journey .jtab tbody .jdetail:hover,.journey .jminibar button:hover{color:var(--ink)}
.journey .jnum tbody tr td:first-child:has(.jdetail){padding-block:.08cqw}
.journey .jminibar{display:flex;align-items:center;gap:2cqw;color:var(--muted);font-size:1.31cqw}
.journey .jminibar p{margin:0}
@container(min-width:780px) and (max-width:1190px){.journey .jtab tbody .jdetail{min-height:2.8cqw}}
@container(max-width:779px){
.journey .jtab.jnum tbody .jdetail{width:100%;min-height:44px;text-align:left}
.journey .jminibar{font-size:15px;gap:10px;flex-wrap:wrap}
.journey .jminibar button{min-height:44px}
}

@container(max-width:779px){.journey .jtab.jnum tr{padding-inline:9px}.journey .jtab.jnum thead tr{padding:0}.journey .jtab.jnum tfoot tr{padding-inline:9px}.journey .jtab.jnum tr td:last-child{grid-column:1/-1}}
.paper.journey.axes,.paper.journey.personal{padding:0;overflow:hidden;aspect-ratio:16/9;min-height:0}
.paper.journey.axes{background:#050f27;display:block}
.journey .goal-frame{position:absolute;inset:0;width:100%;height:100%;color:#fffaf0;text-align:left;cursor:pointer;overflow:hidden;outline-offset:-4px}
.goal-frame:first-child{clip-path:polygon(0 0,56.6% 0,41.95% 100%,0 100%);--entry:-2.1%}
.goal-frame:last-child{clip-path:polygon(56.55% 0,100% 0,100% 100%,41.9% 100%);--entry:2.1%}
.goal-frame img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.frame-caption{position:absolute;left:4.35%;bottom:6.6%;display:flex;flex-direction:column;align-items:flex-start;gap:1.12cqw}
.goal-frame:last-child .frame-caption{left:51.3%}
.frame-caption strong{font:700 4.25cqw/1.10 Georgia,'Times New Roman',serif;letter-spacing:-.043em;white-space:nowrap}
.frame-caption i{font:italic 2.02cqw/1 Georgia,serif;color:#f4cd87;vertical-align:.45em;letter-spacing:-.04em;margin-right:1.03cqw}
.frame-caption>span{font:600 1.81cqw/1.25 Pretendard,'Apple SD Gothic Neo',sans-serif;letter-spacing:-.025em;color:#e5eaf1}
.goal-frame:focus-visible strong,.goal-frame:hover strong{color:#f8d699}
.goal-frame:focus-visible .frame-caption{outline:2px solid #f8d699;outline-offset:7px}
.journey.personal .personal-strip{position:absolute;inset:0 auto 0 0;width:37.5%;height:100%;object-fit:cover}
.journey.personal .personal-copy{margin-left:37.5%;height:100%;flex:1;display:flex;flex-direction:column;padding:3.2cqw 4.4cqw 1.98cqw 4.4cqw}
.personal-heading,.personal-links{display:flex;align-items:center;justify-content:space-between}
.journey.personal .personal-heading h1{font:700 4.04cqw/1.15 Georgia,'Times New Roman',serif;letter-spacing:-.04em;color:#fffaf0}
.journey.personal .personal-heading em{font:italic 2.17cqw/1 Georgia,serif;vertical-align:.39em;margin-right:.48cqw;color:#edca8b}
.personal-heading .folio{color:#b8c6d9;font-size:1.25cqw}
.personal-list{display:grid;flex:1;grid-template-rows:repeat(3,1fr);margin-top:2.38cqw;border-bottom:1px solid var(--rule)}
.personal-list section{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;border-top:1px solid var(--rule)}
.journey.personal .personal-list h2{font:italic 2.04cqw/1.18 Georgia,serif;color:#edca8b;letter-spacing:-.022em;margin:0 0 .88cqw}
.personal-list b{font-size:2.1cqw;line-height:1.32;letter-spacing:-.033em}
.personal-list p{color:#cbd6e4;font-size:1.57cqw;margin:.47cqw 0 0;line-height:1.39;letter-spacing:-.02em}
.personal-links{padding-top:.89cqw;gap:1.3cqw}
.personal-links button{min-height:44px}
@container(min-width:780px){.personal-links button{min-height:max(44px,6.15cqw)}.journey.personal .personal-copy{padding-bottom:.65cqw}.personal-links{padding-top:.18cqw}}
.personal-links .textlink{font:600 1.33cqw/1.3 Pretendard,sans-serif;color:var(--muted)}
@media(prefers-reduced-motion:no-preference){
 .goal-frame{animation:spread-enter .52s cubic-bezier(.19,.8,.3,1) both}
 .frame-caption{animation:caption-enter .42s .24s cubic-bezier(.22,.74,.25,1) both}
 .frame-caption strong{transition:color .22s}
 .personal-list section{animation:caption-enter .42s var(--delay,0ms) ease-out both}
}
@keyframes spread-enter{from{transform:translateX(var(--entry));opacity:.38}to{transform:translateX(0);opacity:1}}
@keyframes caption-enter{from{transform:translateY(.55cqw);opacity:0}to{transform:none;opacity:1}}
@container(max-width:779px){
 .paper.journey.axes{aspect-ratio:1/1.01;background:#050f27;display:flex;flex-direction:row;gap:8px}
 .journey.axes .goal-frame{position:relative;flex:1;min-width:0;inset:auto;height:auto;clip-path:none;display:flex;flex-direction:column;justify-content:flex-start;border-radius:0;background:transparent;padding:53cqw 0 0;overflow:visible}
 .goal-frame img{width:100cqw;max-width:none;height:auto;object-fit:contain;mask-image:linear-gradient(#000 80%,transparent 97%)}
 .goal-frame:first-child img{clip-path:polygon(0 0,56.6% 0,41.95% 100%,0 100%)}
 .goal-frame:last-child img{left:auto;right:0;clip-path:polygon(56.55% 0,100% 0,100% 100%,41.9% 100%)}
 .goal-frame .frame-caption,.goal-frame:last-child .frame-caption{position:static;padding-inline:4.3cqw 1.8cqw;gap:2.7cqw}
 .goal-frame:last-child .frame-caption{padding-inline:2.9cqw 3.5cqw}
 .frame-caption strong{font-size:6.85cqw;white-space:normal;line-height:1.02;max-width:5em}
 .frame-caption i{display:block;font-size:4.5cqw;margin:0 0 1.7cqw}
 .frame-caption .frame-break{display:block}.frame-caption .mid-dot{display:none}
 .frame-caption>span{font-size:clamp(14px,3.87cqw,22px);line-height:1.52;text-wrap:balance}
 .paper.journey.personal{aspect-ratio:auto;min-height:0}
 .journey.personal .personal-copy{margin:0;padding:23px 20px 16px}
 .journey.personal .personal-heading h1{font-size:clamp(26px,7.8cqw,46px)}
 .journey.personal .personal-heading em{font-size:4.4cqw}
 .personal-heading .folio{font-size:12px;white-space:nowrap}
 .journey.personal .personal-strip{display:none}
 .personal-list{margin-top:17px;display:block}
 .personal-list section{position:relative;display:block;padding:17px 0 19px 32%;min-height:32cqw}
 .personal-list section:before{content:'';position:absolute;inset:17px auto 17px 0;width:28%;background:var(--life) 32% top / auto 300% no-repeat}
 .personal-list section:nth-child(2):before{background-position:3% center}
 .personal-list section:nth-child(3):before{background-position:26% bottom}
 .journey.personal .personal-list h2{font-size:clamp(18px,5cqw,26px);margin-bottom:7px}
 .personal-list b{font-size:clamp(17px,4.6cqw,24px);line-height:1.38;display:block}
 .personal-list p{font-size:clamp(15px,4cqw,20px);margin-top:5px}
 .personal-links{padding-top:10px;gap:12px}
 .personal-links .textlink{font-size:15px}
}
@container(max-width:355px){.personal-heading .folio{display:none}.paper.journey.axes{aspect-ratio:1/1.11}.frame-caption>span{font-size:13px}}
.journey .power-list{display:grid;grid-template-rows:repeat(5,1fr);flex:1;margin:1.55cqw 0 1.05cqw}
.journey .power-list section{display:grid;grid-template-columns:6% 28% 1fr;align-items:center;gap:.55cqw;border-top:1px solid var(--rule)}
.journey .power-list i{font:italic 3.6cqw/1 Georgia,'Times New Roman',serif;color:var(--gold,#edca8b)}
.journey .power-list h2{font:normal 2.2cqw/1.15 Georgia,'Times New Roman',serif;color:#fffaf0;letter-spacing:-.04em}
.journey .power-list p{font:580 1.72cqw/1.44 Pretendard,'Apple SD Gothic Neo',sans-serif;letter-spacing:-.025em;word-break:keep-all;color:#dce6f1}
.journey .power-list h2 small{display:block;font:580 1.22cqw/1.25 Pretendard,'Apple SD Gothic Neo',sans-serif;color:var(--muted);margin-top:.34cqw;letter-spacing:-.024em}
.goal-frame .frame-caption .goal-code{font:600 1.87cqw/1.1 Georgia,'Times New Roman',serif;color:#f4cd87;letter-spacing:.1em;margin-right:.85cqw}
.journey.personal .personal-heading em.abbr{font-style:normal;letter-spacing:.12em;vertical-align:.32em}
@media(prefers-reduced-motion:no-preference){.journey .power-list section{animation:caption-enter .45s var(--delay,0ms) both}}
@container(max-width:779px){
 .journey .power-list{display:flex;flex-direction:column;margin:18px 0 0}
 .journey .power-list section{grid-template-columns:34px 1fr;gap:6px 10px;padding:16px 0}
 .journey .power-list i{font-size:30px;align-self:start}
 .journey .power-list h2{font-size:clamp(21px,5.8cqw,29px)}
 .journey .power-list h2 small{font-size:14px;margin-top:4px}
 .journey .power-list p{grid-column:2;font-size:16px}
 .goal-frame .frame-caption .goal-code{display:block;font-size:clamp(16px,4.52cqw,22px);margin:0 0 1.35cqw}
 .paper.journey.axes.twins{min-height:max(398px,105cqw)}
 .journey.personal .personal-heading em.abbr{font-size:3.7cqw;letter-spacing:.055em}
}
`;

export function mountAnnual(host, model, kind, onNavigate, opts={}) {
  const root=host.attachShadow({mode:'open'}), d=model, hist=d.history;
  const fmt=n=>n.toLocaleString('ko-KR');
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tag=(key,label,cls='')=>'<button class="'+cls+'" data-to="'+key+'">'+label+'</button>';
  const right='<svg viewBox="0 0 24 24" aria-hidden="true" class="arr"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
  const title=i=>e(d.labels[i-1]);
  const revised=d.ownerPath?.edition===2, personalPlan=goalSheetFor(d,d.goalSheet);
  const order=personalPlan?planChapters(personalPlan,opts.standalone):revised?annualSections:legacySections;
  const ix=order.findIndex(p=>p[0]===kind);
  const withPower=order.some(([code])=>code==='power');
  const business=personalPlan && ['power','tree','start','results','recruiting','icplan','school','goals','road'].includes(kind);
  const capTitle=business?'01　Business Goals':d.year+' Master Plan';
  const upper=(topic)=>'<div class="cap"><span><b>'+capTitle+'</b><span class="navsep"> &nbsp; / &nbsp; </span>'+topic+'</span><span class="folio">'+String(ix+1).padStart(2,'0')+' &nbsp; / &nbsp; '+order.length+'</span></div>';
  const head=(topic,name,sub='')=>upper(topic)+'<h1>'+name+'</h1>'+(sub?'<p class="deck">'+sub+'</p>':'');
  const rows=d.plan, group=i=>rows.filter(p=>Number(p.id[0])===i);
  const rank=(p,m=12)=>{let r='LR',date=p.start;for(const [k,v] of Object.entries(p.changes||{}))if(+k<=m){r=v;date=+k}return [r,date]};
  const lead=(i)=>rows.find(p=>p.id===String(i));
  const span=(id,m)=>[rows.filter(p=>p.start<=m&&p.parent===id).length,rows.filter(p=>p.start<=m&&p.id!==id&&p.id.startsWith(id)).length];
  const roleCounts=(a,m)=>['OP','AOP','TL','LR'].map(k=>[k,a.filter(p=>rank(p,m)[0]===k).length]);
  const all=d.months.at(-1), me=e(d.owner),n=planNumbers(d);
  let quarter=1,losses=n.reserve;
  let month=Number.isInteger(opts.month)&&opts.month>=1&&opts.month<=12?opts.month:(kind==='tree'&&!revised?1:12),focus=rows.some(p=>p.id===opts.focus)?opts.focus:'',timer=null,paused=false,team=opts.team>=1&&opts.team<=5?Number(opts.team):1;
  const q=s=>root.querySelector(s);
  // Reuse the nodes, connectors and keyboard focus between months. Only
  // new relationships and rank changes move. The overview opens fully drawn.
  let lastMonth=null;
  const style=document.createElement('style'),paper=document.createElement('div');
  style.textContent=annualStyles+(revised?journeyStyles:'');paper.className='paper '+kind+(revised?' journey':'')+(withPower?' twins':'');root.append(style,paper);
  if(kind==='personal')paper.style.setProperty('--life','url("'+(opts.strip||'assets/recap-keynote/annual-life-pdf.jpg')+'")');
  const copyAttrs=(cur,next)=>{
    for(const attr of cur.getAttributeNames())if(!next.hasAttribute(attr))cur.removeAttribute(attr);
    for(const attr of next.attributes)if(cur.getAttribute(attr.name)!==attr.value)cur.setAttribute(attr.name,attr.value);
  };
  function sync(cur,next){
    if(cur.nodeType===3){if(cur.nodeValue!==next.nodeValue)cur.nodeValue=next.nodeValue;return}
    copyAttrs(cur,next);
    const key=n=>n.nodeType===1?(n.hasAttribute('data-node')?'node:'+n.dataset.node:n.hasAttribute('data-line')?'line:'+n.dataset.line:null):null;
    const oldKeys=new Map(Array.from(cur.childNodes,c=>[key(c),c]).filter(([k])=>k!==null));
    let cursor=cur.firstChild;
    for(const item of Array.from(next.childNodes)){
      const k=key(item);
      const match=k===null&&cursor&&!key(cursor)&&cursor.nodeName===item.nodeName?cursor:oldKeys.get(k);
      if(match){
        if(match!==cursor)cur.insertBefore(match,cursor);
        sync(match,item);cursor=match.nextSibling;
      }else cur.insertBefore(item,cursor);
    }
    while(cursor){const n=cursor.nextSibling;cursor.remove();cursor=n}
  }
  const draw=()=>{
    const isTree=(!revised&&kind==='cover')||kind==='tree', markup=routes[kind]();
    if(!isTree||lastMonth===null)paper.innerHTML=markup;
    else{
      const next=document.createElement('div');next.className=paper.className;next.innerHTML=markup;
      sync(paper,next);
    }
    if(isTree){
      q('.monthline .selected')?.setAttribute('aria-current','date');
      const animated=lastMonth!==null&&lastMonth!==month&&!matchMedia('(prefers-reduced-motion:reduce)').matches&&typeof paper.animate==='function';
      if(animated){
        const curve='cubic-bezier(.24,.72,.22,1)';
        const animate=(item,frames,delay=0,duration=390)=>item?.animate(frames,{duration,delay,easing:curve,fill:'backwards'});
        let n=0;
        for(const p of rows){
          if(p.start>month)continue;
          const entering=p.start>lastMonth,node=q('.node[data-node="'+p.id+'"]');
          if(entering){
            const offset=Math.min(n++*62,350);
            for(const wire of root.querySelectorAll('[data-line="'+p.id+'"]'))animate(wire,[{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],offset,360);
            animate(node.querySelector('.pin'),[{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],offset+150);
            animate(node.querySelector('.role'),[{opacity:0},{opacity:1}],offset+190);
          }else if(rank(p,month)[0]!==rank(p,lastMonth)[0]){
            animate(node.querySelector('.role'),[{color:'#f4d29c',transform:'translateY(-3px)'},{transform:'none'}],50,660);
            animate(node.querySelector('.pin'),[{opacity:.45},{opacity:1}],40,610);
          }
        }
        animate(q('.call'),[{opacity:.28,transform:'translateX(-5px)'},{opacity:1,transform:'none'}],0,340);
      }
    }
    lastMonth=month;
    opts.onRender?.({kind,month,team,focus});
  };
  const link=(key,t)=>tag(key,t+' '+right,'forward');
  const toMonth=(m,label,cls='')=>'<button class="'+cls+'" data-month="'+m+'">'+label+'</button>';
  const trail=p=>[(p.start===1?'1월 출발':p.start+'월 합류')+' · '+rank(p,p.start)[0],...Object.entries(p.changes||{}).filter(([k])=>+k>p.start).map(([k,v])=>k+'월 '+v+' 도전')].join(' → ');
  function start(){
    const old=d.actual.count,first=d.actual.first,keep=d.months[0].first,before=first+1;
    const roster=(n,f,stage)=>'<div class="dots '+stage+'" aria-label="직속 '+f+'명, 하위 '+(n-f)+'명">'+Array.from({length:n},(_,i)=>'<i class="'+(i<f?'direct':'')+'">'+portrait()+'</i>').join('')+'</div>';
    const after=[[n.carry,keep,'내 팀'],[n.leave,before-keep,'또 한 팀의 출발']];
    return head('1월 새 출발','리더 '+n.pre+'명 중 <em>'+n.carry+'명과 다시 출발</em>','직속 한 명과 그 아래 한 명을 더 키운 뒤, 분리 조건을 확인합니다.')+
      '<div class="split"><div class="from"><h2>'+hist.year+'년 12월 말</h2><b>'+old+'명</b>'+roster(old,first,'old')+'<p>직속 '+first+'명 · 하위 '+(old-first)+'명</p></div>'+right+
      '<div class="from"><h2>1월 분리 전 목표</h2><b>'+n.pre+'명</b>'+roster(n.pre,before,'new')+'<p>직속 '+before+'명 · 하위 '+(n.pre-before)+'명</p></div>'+right+
      '<div class="after">'+after.map(([count,f,name])=>'<div><h2>'+name+' <strong>'+count+'명</strong></h2>'+roster(count,f,'out')+'<p>직속 '+f+'명 · 하위 '+(count-f)+'명</p></div>').join('')+'</div></div>'+
      '<div class="key"><span class="direct"></span>내 직속<span></span>하위 리더 <button data-replay>분리 다시 보기</button></div>'+
      '<div class="steps">'+[['OP 기준 확인','직속 '+d.thresholds.OP[0]+'명, 전체 '+d.thresholds.OP[1]+'명 및 개인 요건을 확인해요.'],['새 리더 두 명','직속 후보와 하위 후보에게 각각 첫 교육을 맡겨 봐요.'],['이동 인원 협의','팀원들의 의사를 듣고 이동할 팀과 남을 팀의 담당을 정해요.'],['분리 시점 결정','본인 실적을 뺀 2주 연속 생산성이 부족하면 분리를 미뤄요.']].map(([h,t],i)=>'<section><h3><em>'+(i+1)+'주</em> '+h+'</h3><p>'+t+'</p></section>').join('')+'</div>'+
      '<div class="bottom"><p>분리 후 직속 '+keep+'명에서 2월과 3월에 한 명씩 더 키웁니다.</p>'+toMonth(1,'1월 조직도 '+right,'forward')+'</div>';
  }
  function splitMotion(){
    if(matchMedia('(prefers-reduced-motion:reduce)').matches||typeof paper.animate!=='function')return;
    const source=Array.from(root.querySelectorAll('.new i')),end=Array.from(root.querySelectorAll('.out i'));
    if(!source.length||!end.length||source.length<end.length)return;
    for(const el of end)el.getAnimations().forEach(a=>a.cancel());
    const ratio=paper.getBoundingClientRect().width/paper.offsetWidth||1;
    const positions=source.map(el=>({direct:el.classList.contains('direct'),r:el.getBoundingClientRect()}));
    const narrow=q('.wires.narrow')?.clientWidth||paper.offsetWidth<780;
    end.forEach((el,i)=>{
      const at=positions.findIndex(p=>p.direct===el.classList.contains('direct'));
      if(at<0)return;
      const {r}=positions.splice(at,1)[0],target=el.getBoundingClientRect();
      const dx=narrow?0:(r.x-target.x+(r.width-target.width)/2)/ratio;
      const dy=narrow?-12:(r.y-target.y+(r.height-target.height)/2)/ratio;
      el.animate([{transform:'translate('+dx+'px,'+dy+'px)',opacity:0},{opacity:1,offset:.34},{transform:'none',opacity:1}],
        {duration:narrow?380:800,delay:(i%6)*65+Math.floor(i/6)*230+170,fill:'backwards',easing:'cubic-bezier(.21,.68,.22,1)'});
    });
  }

  // Final seats are stable throughout the year. Keep the same person on the
  // same branch even when another team gets its first direct leader.
  const coords={
    '':672,1:293,2:751,3:976,4:1132,5:1284,
    11:156,12:334,13:416,14:498,21:660,22:751,23:840,31:937,32:1015,41:1093,42:1171,51:1284,
    111:78,112:156,113:234,121:334,211:614,212:706,1111:39,1112:117
  };
  const depthY=[43,161,268,376,481];
  const portrait=()=>'<span class="pin"><img src="'+e(opts.pin||'assets/recap-keynote/annual-person.png')+'" alt="" draggable="false"></span>';
  const brand=()=>opts.logo?'<img class="plogo" alt="Presence" src="'+e(opts.logo)+'">':'<b>Presence</b>';
  const ranks=(list,m)=>'<div class="ranks">'+roleCounts(list,m).map(([r,n])=>'<div><span>'+r+'</span><b>'+n+'</b><small>명</small></div>').join('')+'</div>';
  function describe(id,m){
    const now=d.months[m-1];
    if(!id&&(kind==='cover'||revised)&&m===12)return '<div class="route-line">'+[
      ['오늘',d.actual.count],['1월 첫 목표',n.pre],['함께 출발',n.carry],['12월 목표',all.count]
    ].map(([label,count])=>'<span>'+label+'<b>'+count+'<small>명</small></b></span>').join(right)+'</div>'+
      '<p class="route-note">직속 다섯 명이 각자 다음 리더를 키우는 한 해입니다.</p>';
    if(!id)return '<h3><span>'+m+'월</span>'+e(now.title)+'</h3><p>'+e(now.action)+'</p>'+
      '<div class="quota"><span>팀 부킹 <b>'+now.b+'건</b></span><span>쇼업 <b>'+now.s+'건</b></span>'+(revised?'<span>스타터 <b>'+now.starters+'명</b></span>':'')+'<span>첫 필드 <b>'+now.t+'명</b></span></div>';
    const p=rows.find(x=>x.id===id),[f,size]=span(id,m),r=rank(p,m)[0];
    const who=p.parent?title(+id[0])+' 팀의 '+r:'내 직속 '+r+' · 팀 '+(size+1)+'명';
    return '<button data-node="" class="close" aria-label="선택 해제">×</button><h3><span>'+m+'월</span>'+who+'</h3><p>'+trail(p)+'</p><div class="quota"><span>직속 <b>'+f+'명</b></span><span>그 아래 <b>'+(size-f)+'명</b></span><span>본인 포함 <b>'+(size+1)+'명</b></span></div>';
  }
  // Narrow screens read down the page. Each branch keeps a dedicated lane.
  function mobileLayout(list){
    let y=24;const points={};
    function place(p){
      const kids=list.filter(n=>n.parent===p.id);
      const yy=kids.length?kids.map(place):[y];
      if(!kids.length)y+=43;
      const depth=p.id.length;
      points[p.id]=[depth===1?73:157+76*(depth-2),(yy[0]+yy.at(-1))/2];
      return points[p.id][1];
    }
    for(const p of list.filter(p=>!p.parent)){place(p);y+=13}
    return {points,height:y-20};
  }
  function elbow(x,y,u,v,across=false){
    if(across)return 'M'+x+' '+y+'H'+u;
    if(Math.abs(x-u)<1)return 'M'+x+' '+y+'V'+v;
    const sign=Math.sign(u-x),mid=Math.round((y+v)/2),r=6;
    return 'M'+x+' '+y+' V'+(mid-r)+' Q'+x+' '+mid+' '+(x+r*sign)+' '+mid+' H'+(u-r*sign)+' Q'+u+' '+mid+' '+u+' '+(mid+r)+' V'+v;
  }
  function drawTree(m,sel){
    const list=rows.filter(x=>x.start<=m),mob=mobileLayout(list);
    const active=k=>!sel||k.startsWith(sel)||sel.startsWith(k);
    const sty=k=>sel?(active(k)?' chosen':' faint'):'';
    const owner=me+' <em>Owner</em>';
    const cap='<button class="me" data-to="goals" aria-label="'+me+' Owner 승급 기준">'+portrait()+'<span>'+owner+'<small>12월 승급 목표</small></span></button>';
    let line='',small='',nodes='';
    const path=(id,d)=>'<path data-line="'+id+'" class="'+sty(id)+'" pathLength="1" d="'+d+'"/>';
    for(const p of list){
      const {id,parent}=p,lead=!parent,z=id.length,x=coords[id],y=depthY[z];
      const [role,date]=rank(p,m), count=span(id,m)[1]+1, [u,v]=mob.points[id], selected=id===sel;
      const info=date>p.start?date+'월 승급 목표':p.start===1?'1월 출발':p.start+'월 합류';
      const newly=m>1&&p.start===m,up=m>1&&date===m&&date>p.start;
      line+=path(id,elbow(coords[parent],depthY[z-1]+[38,31,40,40][z-1],x,y-(lead?32:23)));
      if(lead)small+=path(id,'M8 0V'+(v-7)+'Q8 '+v+' 15 '+v+'H23');
      else{
        const [px,py]=mob.points[parent],from=px+(z===2?44:28),to=u-28,bend=(from+to)/2;
        small+=path(id,py===v?elbow(from,py,to,v,true):'M'+from+' '+py+' H'+bend+' V'+v+' H'+to);
      }
      const label=(lead?'내 직속 '+role+' · 팀 '+count+'명':title(+id[0])+' 팀 · '+role)+' · '+info;
      const state=(newly?' joined':'')+(up?' raised':'');
      nodes+='<button data-node="'+id+'" data-rank="'+role+'" class="node '+(lead?'lead':'member')+' r'+role+sty(id)+state+(selected?' selected':'')+'" style="--x:'+x/1344*100+'%;--y:'+y/530*100+'%;--u:'+u/350*100+'%;--v:'+v/mob.height*100+'%" aria-pressed="'+selected+'" aria-label="'+label+'" title="'+label+'">'+portrait()+'<span class="role">'+role+(lead?'<small>팀 <b>'+count+'명</b></small>':'')+'</span></button>';
    }
    return '<div class="plot" style="--ratio:350/'+mob.height+'">'+cap+
      '<svg viewBox="0 0 1344 530" class="wires" aria-hidden="true">'+line+'</svg>'+
      '<svg class="wires narrow" viewBox="0 0 350 '+mob.height+'" aria-hidden="true">'+small+'</svg>'+nodes+'</div>';
  }
  function tree(){
    const a=d.months[month-1],list=rows.filter(p=>p.start<=month),playing=timer!==null;
    const state=playing?'일시정지':paused?'이어 재생':'1년 재생';
    return '<div class="treehead"><div><div class="edition"><b>'+capTitle+'</b><span>'+month+'월 목표</span></div>'+
      '<h1>내 직속 <b>'+a.first+'명</b> <i>+</i> 그 아래 <b>'+(a.count-a.first)+'명</b> <i>=</i> <em>'+a.count+'명</em></h1></div>'+ranks(list,month)+'</div>'+
      '<div class="subline"><span>팀별 인원은 직속 리더 포함 · '+me+' 제외</span>'+
      '<div class="tools"><span class="eventkey" '+(month===1?'style="display:none"':'')+'>이달 합류·승급 목표</span><button data-play aria-label="'+state+'"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(playing?'M6 3v14M14 3v14':'M5 3L16 10L5 17Z')+'"/></svg>'+state+'</button></div></div>'+
      '<div class="stage">'+drawTree(month,focus)+'<aside class="call" aria-live="polite">'+describe(focus,month)+'</aside></div>'+
      '<div class="calendar"><div class="quarters">'+d.qs.map(v=>toMonth(v.to,'<b>Q'+v.idx+'</b> <span>'+e(v.title)+'</span><strong>총 '+v.count+'명</strong>',a.q===v.idx?'selected':'')).join('')+'</div><div class="monthline">'+d.months.map(v=>toMonth(v.m,'<span>'+v.m+'월</span><b>'+v.count+'<small>명</small></b>',month===v.m?'selected':'')).join('')+'</div></div>';
  }
  function finish(){
    return '<img class="closingArt" src="'+e(opts.art||'assets/recap-keynote/annual-closing.jpg')+'" alt=""><div class="closingText">'+brand()+
      '<div><div class="edition"><b>'+d.year+' Master Plan</b><span>12월 목표</span></div><h1>'+me+' <em>Owner</em><br>다섯 팀, 리더 '+all.count+'명</h1><p>다음 신입이 오는 날,<br>첫 시범은 누구에게 맡기시겠어요?</p>'+ranks(rows,12)+'</div>'+
      '<div class="ctas">'+link('cover','연말 조직도')+tag('road','연간 계획','textlink')+'</div></div>';
  }
  function road(){
    const current=n.carry+n.promoted-losses;
    const cols=d.months.map(v=>toMonth(v.m,
      '<b>'+v.count+'<small>명</small></b><i style="--fill:'+v.count*100/all.count+'%;--direct:'+v.first*100/v.count+'%"><strong>'+v.first+'</strong></i><span>'+v.m+'월</span>',
      v.m%3===0?'milestone':'')).join('');
    return head('연간 계획　/　월말 리더 수','1월 '+n.carry+'명에서 <em>12월 '+all.count+'명</em>까지','한 달에 처음 LR이 되는 사람 '+hist.goal+'명, 1년 동안 '+n.year.r+'명이 목표입니다.')+
      '<div class="roadkey"><span>내 직속</span><span>하위 리더</span></div>'+
      '<div class="growth" role="group" aria-label="월말 목표 인원">'+cols+'</div>'+
      '<div class="qrow">'+d.qs.map((v,i)=>'<button data-to="'+(v.idx<=2?'first':'second')+'"><span>Q'+v.idx+'　'+v.from+'–'+v.to+'월</span><b>'+['직속 5명 확보','첫 AOP 도전','두 번째 AOP 도전','Owner와 첫 OP'][i]+right+'</b></button>').join('')+'</div>'+
      '<div class="stress"><div class="math"><b>1월 출발 '+n.carry+'명</b> + 2~12월 첫 승급 '+n.promoted+'명 − 추가 이동·이탈 '+losses+'명 = <strong>연말 '+current+'명</strong></div>'+
      '<div class="picker"><span>이동·이탈 가정</span>'+[n.reserve,n.reserve+2,n.reserve+4].map(v=>'<button data-loss="'+v+'" aria-pressed="'+(losses===v)+'">'+v+'명</button>').join('')+'</div></div>'+
      '<p class="foot" aria-live="polite">'+(losses===n.reserve?'분리 후 '+(all.count-n.carry)+'명이 더 필요합니다. 1월에 승급할 '+hist.goal+'명은 분리 전 '+n.pre+'명에 이미 포함됩니다.':'같은 월별 승급 목표를 유지하면 연말에 '+current+'명이 남아요. 목표까지 '+(all.count-current)+'명을 더 키우거나 함께할 방법을 찾아야 해요.')+'</p>';
  }
  function half(second=false){
    const part=second?d.months.slice(6):d.months.slice(0,6), qs=second?d.qs.slice(2):d.qs.slice(0,2),sum=n.halves[+second];
    const tasks=[
      '남을 여섯 명과 각자 맡을 신입을 정해요.',
      '네 번째 직속에게 첫 교육을 맡겨요.',
      '다섯 번째 직속과 첫 동행 일정을 잡아요.',
      '두 팀이 각자 첫 신입을 현장에 데려가요.',
      'TL 후보가 두 명의 피치를 직접 코칭해요.',
      '두 팀에서 교육과 첫 필드를 직접 이끌어요.',
      '2월에 시작한 리더가 두 명을 직접 키워요.',
      '두 번째 AOP 후보가 직속 세 명을 맡아요.',
      '세 팀이 첫 교육부터 30일 면담까지 맡아요.',
      'OP 팀에서 교육을 이어받을 후임을 정해요.',
      '직속 네 명과 분리 뒤 맡을 팀을 맞춰 봐요.',
      '승급 요건과 남을 다섯 팀의 담당을 확인해요.'
    ];
    return head(second?'하반기　/　7–12월':'상반기　/　1–6월',second?'9월에 두 번째 AOP, <em>12월에 첫 OP</em>':'6월까지 직속 5명 포함 <em>리더 15명</em>',
      (second?'하반기':'상반기')+' 팀 합계　부킹 '+fmt(sum.b)+'건　·　쇼업 '+sum.s+'건　·　첫 필드 '+sum.t+'명　·　첫 LR 승급 '+sum.r+'명')+
      '<div class="seasons">'+qs.map(qr=>'<section><div class="seasontop"><b>Q'+qr.idx+'</b><h2>'+['직속 3명에서 5명으로','첫 AOP와 새 TL','두 번째 AOP','Owner와 첫 OP'][qr.idx-1]+'</h2><strong>'+qr.count+'명</strong></div><div class="weeklist">'+part.filter(v=>v.q===qr.idx).map(v=>toMonth(v.m,'<span>'+v.m+'월</span><div><h3>'+e(v.short)+'</h3><p>'+tasks[v.m-1]+'</p></div><b>'+v.count+'명</b>'+right)).join('')+'</div><div class="quarterplan"><b>Q'+qr.idx+' 합계</b><span>부킹 '+qr.b+'건　쇼업 '+qr.s+'건　첫 필드 '+qr.t+'명</span></div></section>').join('')+'</div>'+
      '<div class="bottom"><p>월말 리더 수는 내 직속과 하위 리더를 합친 수입니다.</p>'+link(second?'teams':'second',second?'다섯 팀의 성장 경로':'하반기 계획')+'</div>';
  }
  function teamDiagram(members){
    const cells={},height=218;
    let leaves=0;
    function measure(p){
      const kids=members.filter(k=>k.parent===p.id);
      const xs=kids.length?kids.map(measure):[leaves++];
      cells[p.id]={x:(xs[0]+xs.at(-1))/2,y:19+(p.id.length-1)*60};return cells[p.id].x;
    }
    measure(members[0]);
    let wires='',buttons='';
    for(const p of members){
      const at=i=>[(cells[i].x+.5)*600/leaves,cells[i].y];
      const [x,y]=at(p.id),r=rank(p)[0];
      if(p.parent){const [u,v]=at(p.parent);wires+='<path d="'+elbow(u,v+15,x,y-15)+'"/>'}
      buttons+='<button data-piece="'+p.id+'" class="'+(p.parent?'':'boss')+'" style="left:'+x/6+'%;top:'+100*y/height+'%" title="'+trail(p)+'">'+portrait()+'<span>'+r+'</span></button>';
    }
    return '<div class="squad"><svg viewBox="0 0 600 '+height+'" aria-hidden="true">'+wires+'</svg>'+buttons+'</div>';
  }
  function teams(){
    const selected=lead(team),members=group(team),[f,size]=span(selected.id,12);
    const snapshot=m=>members.filter(p=>p.start<=m);
    const coaching=[
      'OP 분리 전, 후임 리더가 첫 교육부터 현장 동행까지 이끌어 봐요.',
      '직속 세 명이 각자 신입에게 피치를 가르쳐 보고 다음 동행까지 잡아요.',
      '두 명 중 한 명에게 첫 시범을 맡기고 다른 한 명과 피드백해요.',
      '두 명이 번갈아 신입과 동행하고 그날 막힌 대화를 같이 풀어요.',
      '첫 직속과 상담 한 번을 끝까지 해보고 다음 신입에게 함께 시범을 보여요.'
    ];
    return head('팀별 성장 경로','다섯 팀이 <em>다음 리더</em>를 키우는 방법','큰 두 팀에 '+(n.teams[0]+n.teams[1])+'명('+n.topShare+'%)이 있어요. 다른 세 팀에도 첫 교육을 맡을 리더가 필요해요.')+
      '<div class="teamsList">'+[1,2,3,4,5].map(i=>'<button data-team="'+i+'" aria-pressed="'+(team===i)+'"><span>'+title(i)+'</span><b>'+group(i).length+'명</b></button>').join('')+'</div>'+
      '<div class="teamBody"><div><h2>'+title(team)+(team===5?'':' 도전')+'</h2><p class="kicker">'+trail(selected)+'</p>'+teamDiagram(members)+'<p class="sumline">팀 리더 1명　·　직속 '+f+'명　·　그 아래 '+(size-f)+'명</p></div><div class="teamTable"><h3>분기 말 인원과 직급</h3>'+d.qs.map(qr=>{
        const s=snapshot(qr.to);
        return toMonth(qr.to,'<span>'+qr.to+'월</span><b>'+(s.length?s.length+'명':'준비 중')+'</b><span>'+roleCounts(s,qr.to).filter(x=>x[1]).map(([r,n])=>r+' '+n+'명').join(' · ')+'</span>'+right);
      }).join('')+'</div></div>'+
      '<div class="bottom"><p aria-live="polite">'+coaching[team-1]+'</p>'+link('recruiting','리쿠르팅 목표')+'</div>';
  }
  function recruiting(){
    const h=d.months[(quarter-1)*3],t=d.training;
    const figures=[['면접 부킹',h.b,'건','주 평균 약 '+Math.round(h.b*3/13)+'건'],['쇼업',h.s,'건','면접 참석 목표 '+Math.round(h.s/h.b*100)+'%'],['첫 필드',h.t,'명','첫 현장 동행'],['첫 LR 승급',h.r,'명','기존 팀원 포함']];
    const stats=t?.total&&t.fields>0&&t.fields<=t.total;
    const turnout=stats?Math.ceil(h.t*t.total/t.fields):null;
    const rows=stats?'<div class="scenarios"><div><span>12월 PR 실적</span><b>첫 교육 '+t.total+'명</b>'+right+'<strong>첫 필드 '+t.fields+'명</strong></div>'+
          '<div><span>같은 비율 가정</span><b>첫 교육 '+turnout+'명</b>'+right+'<strong>첫 필드 '+h.t+'명</strong></div></div>':
          '<div><h3>첫 필드가 끝난 날</h3><p>신입이 혼자 해낸 일과 다음에 함께 연습할 장면을 정합니다.</p></div>';
    return head('리쿠르팅　/　팀 월간 목표','Q'+quarter+'　매달 <em>첫 필드 '+h.t+'명</em>을 목표로 합니다',
      '면접이 끝나면 첫 교육까지 연락을 이어갈 담당 리더를 정합니다.')+
      '<div class="funnel team-target">'+figures.map(([label,v,unit,detail])=>'<div><h2>'+label+'</h2><strong>'+fmt(v)+'<small>'+unit+'</small></strong><span>'+detail+'</span></div>').join('')+'</div>'+
      '<div class="turnout"><div><h3>첫 교육을 마친 날, 오후 6시 전</h3><p>담당 리더가 직접 전화해 첫 피치를 같이 연습하고, 다음에 만날 시간과 장소를 정합니다.</p></div>'+rows+'</div>'+
      '<div class="bottom"><div class="picker period"><span>분기</span>'+d.qs.map(v=>'<button data-qt="'+v.idx+'" aria-pressed="'+(quarter===v.idx)+'">Q'+v.idx+'</button>').join('')+'</div>'+link('cases','리더 육성')+'</div>';
  }
  function cases(){
    const milestones=[[1,'첫 동행','제가 첫 상담을 보여 주고 다음 상담은 리더에게 맡깁니다.'],[4,'첫 직속 육성','이제 그 리더가 새로 온 동료의 피치를 보고 피드백합니다.'],[5,'TL 도전','직속 두 명과 함께 목표를 정하고 팀 실적을 점검합니다.']];
    return head('리더 육성　/　5월 TL 도전 팀','혼자 출발한 리더가 <em>세 명의 팀</em>을 이끌기까지',
      '월 '+hist.goal+'명은 팀 전체의 첫 LR 승급 목표입니다. 이번 달에 처음 나온 분과 지금 함께 뛰는 분을 모두 봅니다.')+
      '<div class="coach-path">'+milestones.map(([m,title,text],i)=>{
        const count=group(3).filter(p=>p.start<=m).length;
        return '<button data-month="'+m+'"><span>'+m+'월 목표</span><div class="mentor-people" aria-hidden="true">'+Array.from({length:count},(_,j)=>'<span class="'+(j?'':'first')+'">'+portrait()+'</span>').join('')+'</div><b>'+title+'　팀 '+count+'명</b><p>'+text+'</p></button>';
      }).join('')+'</div>'+
      '<div class="bottom"><p>이번 주, 혼자 해낸 일은 무엇이었나요? 다음에는 누구와 같이 해 볼까요?</p>'+link('goals','Owner 승급 기준')+'</div>';
  }
  function goals(){
    const [direct,minimum]=d.thresholds.Owner;
    const table='<div class="goal-table"><h2>승급에 필요한 리더 수</h2><table><thead><tr><th>직급</th><th>직속</th><th>직속 포함 전체</th><th>연말 목표</th></tr></thead><tbody>'+['TL','AOP','OP','Owner'].map((r,i)=>'<tr><td><b>'+r+'</b></td><td>'+d.thresholds[r][0]+'명</td><td>'+d.thresholds[r][1]+'명</td><td>'+(i===3?me:rows.filter(p=>rank(p)[0]===r).length+'명')+'</td></tr>').join('')+'</tbody></table><p class="foot">승급 당사자는 제외해요. Owner의 생산성과 개인 요건은 확인해요.</p></div>';
    const ops=group(1),first=ops.filter(p=>p.parent==='1').length;
    return head('승급 기준　/　12월 도전','<em>6월</em>에 인원을 채우고 <em>12월</em>에 오너에 도전합니다',
      '6월 목표는 직속 '+direct+'명을 포함해 총 '+minimum+'명입니다. 연말에는 다섯 팀에서 '+all.count+'명의 리더를 키웁니다.')+
      '<div class="goalsgrid">'+table+'<div class="independence"><h2>첫 OP를 키울 팀</h2>'+
      '<div class="branch-axis" aria-label="OP 후보를 포함한 팀 구성"><span style="flex:2">후보 1명</span><span style="flex:3">직속 '+first+'명</span><span style="flex:4">그 아래 '+(ops.length-first-1)+'명</span></div>'+
      '<div class="mentor-check"><b>누가 교육을 맡고, 누가 현장에 같이 나갈까요?</b><p>OP 후보가 자리를 비워도 AOP와 TL이 직접 첫 교육과 현장 동행을 이어갑니다.</p></div></div></div>'+
      '<div class="bottom"><p>후보 본인을 뺀 팀 생산성과 후보의 개인 승급 요건을 확인합니다.</p>'+toMonth(12,'연말 조직도 보기','textlink')+'</div>';
  }
  const pathData=d.ownerPath;
  const rowTime=i=>' style="--delay:'+(95*i)+'ms"';
  const unit=(n,u='명')=>fmt(n)+u;
  const endbar=(phrase,key,label)=>'<div class="bottom"><p>'+phrase+'</p>'+link(key,label)+'</div>';
  const jtab=(titles,body,cols,foot=[],cls='')=>{
    const tr=(r,i)=>'<tr'+rowTime(i)+'>'+r.map((v,j)=>'<td data-label="'+e(titles[j])+'">'+v+'</td>').join('')+'</tr>';
    return '<table class="jtab '+cls+'"><colgroup>'+cols.map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup><thead><tr>'+titles.map(t=>'<th scope="col">'+e(t)+'</th>').join('')+'</tr></thead><tbody>'+body.map(tr).join('')+'</tbody>'+(foot.length?'<tfoot>'+tr(foot,0)+'</tfoot>':'')+'</table>';
  };
  function current(){
    const a=pathData.current;
    const loc=a.nodes.map(({x,y,parent,role,total,name},i)=>{
      const p=a.nodes[parent],lead=parent===0,first=i===0;
      const up=p?p.y+(p.parent==null?38:p.parent===0?33:36):0,down=y-(lead?36:34);
      const edge=p?'M'+p.x+' '+up+' V'+((up+down)/2)+' H'+x+' V'+down:'';
      const label=first?me+' <b>'+e(role)+'</b>':lead?(name?e(name)+' ':'')+e(role)+'<small>리더 '+total+'명</small>':name?'<em>'+e(name)+'</em> <b>'+e(role)+'</b>':e(role);
      const pos='<div data-slot="'+i+'" class="place '+(first?'jfounder':lead?'jdirect':'stepdown')+(total>1&&!lead&&!first?' firstsub':'')+'" style="left:'+x/10+'%;top:'+y/3.7+'%;--delay:'+(i===0?0:lead?160:parent===1||parent===2?340:530)+'ms">'+portrait()+'<strong>'+label+'</strong></div>';
      return {edge,pos}
    });
    const childList=id=>a.nodes.map((r,j)=>({...r,j})).filter(r=>r.parent===id);
    const subordinates=id=>{
      const kids=childList(id);
      if(!kids.length)return '';
      const entries=kids.map(s=>'<span>'+portrait()+(s.name?e(s.name)+' ':'')+e(s.role)+'</span>').join('');
      return '<i></i>'+(kids.length===1?entries:'<span class="siblings" role="group">'+entries+'</span>');
    };
    const mini='<div class="smalltree"><div class="parent">'+portrait()+'<b>'+me+' '+e(a.nodes[0].role)+'</b></div>'+childList(0).map(r=>'<div class="side"><div class="line">'+portrait()+'<strong>'+(r.name?e(r.name)+' ':'')+e(r.role)+' · 리더 '+r.total+'명</strong></div>'+(r.total>1?'<div class="kids">'+childList(r.j).map(k=>'<span>'+portrait()+(k.name?e(k.name)+' ':'')+e(k.role)+subordinates(k.j)+'</span>').join('')+'</div>':'')+'</div>').join('')+'</div>';
    return head('현재 조직도　'+e(pathData.asOf),'지금 우리 팀에는 <em>리더 '+d.actual.count+'명</em>이 있습니다')+
      '<div class="jorg"><svg viewBox="0 0 1000 370" preserveAspectRatio="none" aria-hidden="true">'+loc.filter(x=>x.edge).map(x=>'<path d="'+x.edge+'"/>').join('')+'</svg>'+loc.map(x=>x.pos).join('')+
      '<div class="jcall">'+[['내 직속',d.actual.first],['그 아래',d.actual.count-d.actual.first],['리더 합계',d.actual.count]].map(([k,x])=>'<span>'+k+'<b>'+x+'명</b></span>').join('')+'</div></div>'+mini+
      endbar('<strong>TL '+a.tl+'명 · LR '+a.lr+'명</strong>　'+(a.ic?.length?'IC '+a.ic.length+'명　'+a.ic.map(e).join(' · '):'각 팀의 직속 리더 포함 · '+me+' 제외'),opts.standalone?(withPower?'power':'tree'):'cover',opts.standalone?(withPower?'POWER':'1년 팀 트리'):'마스터플랜');
  }
  function jcover(){
    return '<img class="closingArt" src="'+e(opts.opening||'assets/recap-keynote/annual-opening.jpg')+'" alt="">'+brand()+
      '<div class="jhero"><h1>'+d.year+'<br>Master Plan</h1><p>'+(personalPlan?'Business Goals　/　Personal Goals':'다섯 팀에서 리더 '+all.count+'명을 키웁니다')+'</p><small>'+me+'　/　12월 Owner 도전</small></div>';
  }
  function axes(){
    const spread=e(opts.axes||'assets/recap-keynote/annual-axes-incheon.jpg');
    const panel=(key,num,title,brief)=>'<button type="button" class="goal-frame" data-to="'+key+'"><img alt="" src="'+spread+'"><span class="frame-caption"><strong><i>'+num+'</i>'+title+'</strong><span>'+brief+'</span></span></button>';
    if(withPower)return panel(opts.standalone?'current':'power','01','Business Goals','<b class="goal-code">POWER</b>다섯 팀, 리더 '+all.count+'명과<span class="frame-break"> Owner 도전</span>')+
      panel('personal','02','Personal Goals','<b class="goal-code">PDF</b>성장 · 건강 관리<span class="frame-break"><span class="mid-dot"> · </span>가족과의 시간</span>');
    return panel('tree','01','Business Goals','다섯 팀, 리더 '+all.count+'명과<span class="frame-break"> 함께 Owner 도전</span>')+
      panel('personal','02','Personal Goals',e(personalPlan.summary?.[0]||'건강 · 자기계발')+'<span class="frame-break"><span class="mid-dot"> · </span>'+e(personalPlan.summary?.[1]||'가족')+'</span>');
  }
  function power(){
    return head('POWER','오너가 되기 전부터 <em>오너답게 일하겠습니다</em>')+
      '<div class="power-list">'+personalPlan.power.map(({name,title,detail},i)=>'<section'+rowTime(i)+'><i aria-hidden="true">'+e(name[0])+'</i><h2>'+e(name)+'<small>'+e(title)+'</small></h2><p>'+e(detail)+'</p></section>').join('')+'</div>'+
      endbar('12월 목표　<strong>직속 '+all.first+'명과 함께 리더 '+all.count+'명</strong>','tree','1년 팀 트리');
  }
  function personal(){
    return '<img class="personal-strip" src="'+e(opts.strip||'assets/recap-keynote/annual-life-pdf.jpg')+'" alt="">'+
      '<div class="personal-copy"><div class="personal-heading"><h1>'+(withPower?'<em class="abbr">PDF</em>':'<em>02</em>')+' Personal Goals</h1><span class="folio">'+String(ix+1).padStart(2,'0')+'　/　'+order.length+'</span></div>'+
      '<div class="personal-list">'+personalPlan.areas.map(({name,title,detail},i)=>'<section'+rowTime(i)+'><h2>'+e(name)+'</h2><b>'+e(title)+'</b><p>'+e(detail)+'</p></section>').join('')+'</div>'+
      '<div class="personal-links">'+tag('axes','두 목표 다시 보기','textlink')+link('rewards','분기별 보상')+'</div></div>';
  }
  function fresh(){
    const roster=(n,f,stage)=>'<div class="jrack '+stage+'" aria-label="직속 '+f+'명, 그 아래 '+(n-f)+'명">'+Array.from({length:n},(_,i)=>'<i class="'+(i<f?'direct':'')+'">'+portrait()+'</i>').join('')+'</div>';
    const a=[['오늘',d.actual.count,d.actual.first,'old'],['1월 첫 목표',n.pre,d.actual.first+1,'new'],['다시 함께할 리더',n.carry,d.months[0].first,'out']];
    return head('1월의 출발','열두 명 중 <em>여섯 명과 다시 시작합니다</em>','이 중 절반과 함께 팀을 다시 키우며, 제가 오너가 될 자질을 증명하겠습니다.')+
      '<div class="jramp">'+a.map(([k,total,f,key],i)=>'<div'+rowTime(i)+'><small>'+k+'</small><b>'+total+'<i>명</i></b>'+roster(total,f,key)+'<p>직속 '+f+'명　·　그 아래 '+(total-f)+'명</p></div>').join(right)+'</div>'+
      '<div class="jflat"><p><strong>3명 팀 · 2명 팀 · 1명 팀</strong>　혼자 출발한 리더와 제가 먼저 면접에 들어갑니다.</p><button data-replay>다시 보기　↻</button></div>';
  }
  function evidence(){
    const m=pathData.facts;
    return head('리쿠르팅 실적',e(m.title),e(m.subtitle))+
     '<div class="jcols">'+m.columns.map(([k,v,u,w],i)=>'<div'+rowTime(i)+'><h2>'+e(k)+'</h2><strong>'+fmt(v)+'</strong><small>'+e(u)+'</small><p>'+e(w)+'</p></div>').join('')+'</div>'+
     '<div class="jpair">'+m.pairs.map(([k,h,s])=>'<article><h2>'+e(k)+'</h2><h3>'+e(h)+'</h3><p>'+e(s)+'</p></article>').join('')+'</div>'+
     endbar(e(m.note),'recruiting','리더 20명 역산');
  }
  let drill=0;
  function reqPlan(){
    const x=pathData.math,f=drill-1,monthly=drill>0;
    const units=row=>row.map((v,j)=>unit(v,j<2?'건':'명'));
    const control=(val,label,act,extra='')=>'<button class="jdetail" data-drill="'+val+'" aria-label="'+act+'"><span>'+label+'</span><span aria-hidden="true">'+extra+'</span></button>';
    const body=monthly?pathData.monthNumbers.slice(f*3,f*3+3).map((r,i)=>{const row=units(r);if(!f&&!i&&!r[4])row[4]='2월부터';return [(f*3+i+1)+'월',...row]}):
       x.byQuarter.map((r,i)=>[control(i+1,'Q'+(i+1),'Q'+(i+1)+' 월별 목표 보기','›'),...units(r)]);
    const foot=monthly?['Q'+drill+' 합계',...units(x.byQuarter[f])]:['1년 합계',...units(x.totals)];
    const aside=monthly?'<div class="jminibar">'+control(0,'‹　분기 전체','분기 전체 보기')+'<p>'+e(drill===1?'첫 승급 합계에는 새로 출발한 뒤의 목표만 담았습니다.':'월별 승급 목표에는 앞서 교육받은 IC도 포함합니다.')+'</p></div>':'<p class="jbreak">'+e(x.basis)+'</p>';
    return head('리쿠르팅 계획',monthly?'Q'+drill+'　'+(f*3+1)+'월부터 '+(f*3+3)+'월까지':e(x.title),monthly?e(drill===1?'1월에 먼저 '+d.months[0].r+'명을 키워 12명이 됩니다. 6명과 다시 출발한 뒤 3월까지 4명을 더 키웁니다.':pathData.quarters[f][1]):e(x.line))+
      jtab(['팀 목표','부킹','쇼업','스타터','첫 필드','첫 승급'],body,[15,17,17,17,17,17],foot,'jnum')+
      aside+endbar(e(x.note),'icplan','IC 성장 플랜');
  }
  function icplan(){
    return head('IC 성장 플랜','리더가 되기 전, <em>오피스에서 최소 세 번</em>', '담당 리더와 함께 식사하고, 그날 필요했던 한 가지를 연습합니다.')+
      '<div class="jmatrix">'+pathData.office.map(([when,what,ask,step],i)=>'<section class="jrow"'+rowTime(i)+'><em>'+(i+1)+'회　'+e(when)+'</em><b>'+e(what)+'</b><p><small>“'+e(ask)+'”</small>'+e(step)+'</p></section>').join('')+'</div>'+
      endbar('매번 헤어지기 전에 <strong>다음 만남과 동행자</strong>를 정합니다.','school','누가 곁에서 도울까');
  }
  function school(){
    return head('섹터리더 스쿨　/　운영안','첫 삼각필드에선 관찰하고, <em>다음엔 직접 맡습니다</em>','1기 3–6월 · 2기 7–9월　/　LR 이상 지원자 두 명이 입학 평가를 통과하면 한 기수를 엽니다.')+
      '<div class="jmatrix">'+pathData.school.map(([when,what,step],i)=>'<section class="jrow"'+rowTime(i)+'><em>'+e(when)+'</em><b>'+e(what)+'</b><p>'+e(step)+'</p></section>').join('')+'</div>'+
      endbar('<strong>COD 강의 통과 → 교육자 실습</strong>　케어 3항목 통과 → 섹터리더 추천 · 다음 기수 동행','goals','분기 목표');
  }
  function milestones(){
    const items=pathData.quarters.map(([label,task,school],i)=>{
      const z=d.qs[i],r=d.months.slice(3*i,3*i+3);
      return ['Q'+(i+1),'<span>'+r.map(m=>m.count).join(' → ')+'명</span>','<span>'+e(label)+'<small>'+e(school)+'</small></span>','<span>'+e(task)+'</span>'];
    });
    return head('승급과 교육','상반기 <em>'+d.qs[1].count+'명</em>, 하반기 <em>'+all.count+'명</em>','6월까지 직속 '+all.first+'명을 포함해 리더 '+d.qs[1].count+'명을 키우고, 12월에는 Owner에 도전합니다.')+
      jtab(['분기','월말 리더 수','리더 육성','내가 확인할 일'],items,[10,20,25,45])+
      endbar('<strong>내 실적을 뺀 팀 생산성</strong>을 2주 연속 점검하고, 개인 승급 요건도 확인합니다.','road','내 실행 계획');
  }
  function work(){
    const w=pathData.todo[quarter-1];
    return head('내 실행 계획','오늘 내가 할 일은 <em>세 가지입니다</em>')+
      '<div class="jtabs">'+[1,2,3,4].map(i=>'<button data-qt="'+i+'" class="'+(i===quarter?'selected':'')+'" aria-pressed="'+(i===quarter)+'">Q'+i+'</button>').join('')+'<small>'+e(w.caption)+'</small></div>'+
      '<div class="jactions">'+w.rows.map(([when,v,what],i)=>'<div class="jrow"'+rowTime(i)+'><em>'+e(when)+'</em><b>'+e(v)+'</b><p>'+e(what)+'</p></div>').join('')+'</div>'+
      (personalPlan?endbar(e(w.note),'personal','Personal Goals'):endbar(e(w.note),'rewards','나에게 주는 보상'));
  }
  function rewards(){
    if(personalPlan)return head('분기별 보상','목표를 이룬 나에게 <em>어떤 선물을 할까?</em>','분기마다 팀의 성장과 내가 해낸 일을 함께 확인합니다.')+
      jtab(['분기','팀 목표','내가 이룰 목표','나에게 줄 선물'],pathData.perks.map(([a,b],i)=>['Q'+(i+1),'<span>리더 '+d.qs[i].count+'명</span>','<span>'+e(a)+'</span>','<span>'+e(b)+'</span>']),[10,19,46,25])+
      endbar('분기 말에는 <strong>내 건강과 배움, 가족과 보낸 시간</strong>도 돌아봅니다.','finish','12월의 약속');
    return head('퍼스널 골　/　나에게 주는 보상안','분기마다 <em>나와의 약속</em>도 지킵니다','팀 목표와 개인 목표를 함께 달성한 분기에 하나씩 선물합니다.')+
      jtab(['분기','팀 목표','내가 이룰 목표','나에게 줄 선물'],pathData.perks.map(([a,b],i)=>['Q'+(i+1),'<span>리더 '+d.qs[i].count+'명</span>','<span>'+e(a)+'</span>','<span>'+e(b)+'</span>']),[10,19,46,25])+
      endbar('분기 마지막 날, <strong>내가 직접 해낸 일과 동료에게 맡길 수 있게 된 일</strong>을 돌아봅니다.','finish','12월의 약속');
  }
  function ending(){
    return '<img class="closingArt" src="'+e(opts.art||'assets/recap-keynote/annual-closing.jpg')+'" alt=""><div class="closingText">'+brand()+
      '<div><div class="edition"><b>'+d.year+' Master Plan</b><span>12월 목표</span></div><h1>'+me+' <em>Owner</em><br>다섯 팀, 리더 '+all.count+'명</h1><p>내일 신입 한 분이 오신다면,<br>누가 그분과 점심을 먹을까요?</p></div>'+
      '<div class="ctas">'+link('tree','연말 조직도')+tag('road','내 실행 계획','textlink')+'</div></div>';
  }
  const chapterViews={current,cover:jcover,axes,power,tree,start:fresh,results:evidence,recruiting:reqPlan,icplan,school,goals:milestones,road:work,personal,rewards,finish:ending};
  const routes=revised?chapterViews:{cover:tree,start,tree,road,first:()=>half(false),second:()=>half(true),teams,recruiting,cases,goals,finish};
  function stop(){if(timer!==null)clearInterval(timer);timer=null}
  function play(){
    if(timer!==null){stop();paused=true;draw();return}
    focus='';if(!paused||month===12)month=1;paused=false;
    timer=setInterval(()=>{if(!host.isConnected){stop();return}if(document.hidden)return;month++;if(month>=12){month=12;stop()}draw()},2700);draw();
  }
  function interact(el,keyboard){
    const o=el.dataset;let restore='';
    if('replay' in o){splitMotion();return}
    if('play' in o){play();restore='[data-play]'}
    else{
      stop();paused=false;
      if(o.to){onNavigate(o.to,{});return}
      if(o.piece){onNavigate('tree',{month:12,focus:o.piece});return}
      if(o.month&&kind!=='tree'&&(revised||kind!=='cover')){onNavigate('tree',{month:+o.month});return}
      if(o.month){month=+o.month;focus='';restore='.monthline [data-month="'+o.month+'"]'}
      if('node' in o){focus=focus===o.node?'':o.node;restore='[data-node="'+o.node+'"]'}
      if(o.team){team=+o.team;restore='[data-team="'+o.team+'"]'}
      if('drill' in o){const oldDrill=drill;drill=+o.drill;restore='[data-drill="'+(drill?0:oldDrill)+'"]'}
      if(o.qt){quarter=+o.qt;restore='[data-qt="'+quarter+'"]'}
      if(o.loss){losses=+o.loss;restore='[data-loss="'+losses+'"]'}
      draw();
    }
    if(keyboard&&restore)q(restore)?.focus({preventScroll:true});
    if('node' in o&&q('.wires.narrow')?.clientWidth)q('.call')?.scrollIntoView({block:'nearest'});
  }
  root.addEventListener('click',ev=>{const el=ev.target.closest('button,[data-piece]');if(!el)return;ev.stopPropagation();interact(el,ev.detail===0)});
  root.addEventListener('keydown',ev=>{
    const el=ev.target.closest('button,[data-piece]');
    if(el&&['Enter',' '].includes(ev.key)){ev.stopPropagation();if(el.hasAttribute('data-piece')&&el.tagName!=='BUTTON'){ev.preventDefault();interact(el,true)}}
    if(ev.key==='Escape'&&focus){ev.preventDefault();ev.stopPropagation();focus='';draw()}
  });
  draw();
  if(kind==='start')splitMotion();
  return {destroy:stop,play,month(v){stop();paused=false;month=Math.min(12,Math.max(1,v));focus='';draw()},get monthNumber(){return month}};
}

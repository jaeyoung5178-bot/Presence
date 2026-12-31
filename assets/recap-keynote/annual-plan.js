// An annual plan is an optional, private continuation of a December recap.
// This module contains no saved team data. The viewer supplies the selected draft.
export const annualSections = [
  ['cover','마스터플랜'], ['start','브랜치아웃'], ['tree','월별 팀 트리'],
  ['road','연간 계획'], ['first','상반기'], ['second','하반기'], ['teams','팀별 성장'],
  ['recruiting','리쿠르팅 역산'], ['cases','승급 사례'], ['goals','승급 기준'], ['finish','연말 목표']
];

export function readAnnualPlan(draft) {
  const model=draft?.sourceNotes?.annualPlan, history=draft?.sourceNotes?.recruitingPlan;
  if(!model || !history || draft.month!==history.year+'-12' || model.year!==history.year+1) return null;
  const array=(x,n)=>Array.isArray(x)&&(!n||x.length===n);
  if(!array(model.plan)||!array(model.months,12)||!array(model.qs,4)||!array(model.labels,5)||
    !array(history.cases)||!array(history.earlier,4)||!array(history.rates,12)||!model.actual||!model.thresholds) return null;
  const digits=n=>Number.isSafeInteger(n)&&n>=0, positive=n=>digits(n)&&n>0;
  if(![model.year,history.year,history.bookings,history.shows,history.fields,history.leaders,history.goal,history.peak,...history.earlier].every(positive)||
    history.leaders!==history.cases.length || !history.cases.every(c=>c&&[c.interview,c.first,c.hit].every(s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s))&&[c.days,c.booked,c.atInterview,c.shows,c.range].every(digits)))return null;
  if(!history.rates.every(row=>array(row,3)&&row.every(digits)) ||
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
  return {...model,history};
}

const annualStyles=`:host{display:block;container-type:inline-size;width:100%;min-width:0;color-scheme:light;--ink:#10243c;--muted:#475d72;--blue:#154ac7;--rule:#c8d4df;--ground:#f9fbfc;--accent:#086c67}
*{box-sizing:border-box}
h1,h2,h3,figure,p,ul{margin:0}
button{cursor:pointer;background:none;border:0;font:inherit;color:inherit;letter-spacing:inherit;padding:0;touch-action:manipulation;text-align:inherit}
button:focus-visible,[role=button]:focus-visible,summary:focus-visible{outline:0.20833cqw solid #ee7532;outline-offset:0.20833cqw;z-index:4}
button:hover{color:var(--blue)}
button:active{transform:translateY(1px)}
b,strong,h1,h2,h3{font-weight:700}
.paper{position:relative;display:flex;flex-direction:column;aspect-ratio:16/9;width:100%;padding:3.19444cqw 4.72222cqw 3.05556cqw;background:var(--ground);color:var(--ink);font-family:Pretendard,'Pretendard Variable','Apple SD Gothic Neo',sans-serif;font-weight:500;font-size:1.45833cqw;line-height:1.48;font-variant-numeric:tabular-nums;letter-spacing:-.025em;word-break:keep-all;overflow-wrap:anywhere}
.col1{--tile:#2459cd;--type:white;--stripe:#2459cd}.col2{--tile:#73d8c8;--type:#0c3444;--stripe:#007568}.col3{--tile:#c6d9f9;--type:#143360;--stripe:#4a719f}.col4{--tile:#f2c67b;--type:#472b13;--stripe:#a45605}.col5{--tile:#f4f8fa;--type:#173047;--stripe:#52566d}
.cap,.bottom,.treehead,.subline,.recruitHead,.puzzle figcaption,.wordmark,.seasontop,.quarterplan{display:flex;align-items:center;justify-content:space-between;gap:0.97222cqw}
.cap{font-size:1.31944cqw;line-height:1.2;font-weight:700;color:var(--blue);padding-bottom:1.11111cqw;border-bottom:1.5px solid var(--ink);margin-bottom:1.59722cqw}
.folio{font-size:1.18056cqw;letter-spacing:.045em;color:var(--muted)}
h1{font-size:3.68056cqw;letter-spacing:-.052em;line-height:1.2;text-wrap:balance}h2{font-size:1.875cqw;line-height:1.24;letter-spacing:-.034em}h3{font-size:1.66667cqw;letter-spacing:-.03em;line-height:1.35}
em{color:var(--blue);font-style:normal}p{color:var(--muted);text-wrap:pretty}p.deck{margin-top:0.76389cqw;font-size:1.59722cqw}
.arr{width:1.59722cqw;height:1.59722cqw;vertical-align:-.21em;stroke:currentColor;stroke-width:1.65;fill:none;flex-shrink:0}
.bottom{margin-top:auto;padding-top:1.04167cqw} .bottom p,.foot{font-size:1.31944cqw;line-height:1.5;color:var(--muted)}.foot{margin-top:0.97222cqw}
.forward{display:inline-flex;align-items:center;justify-content:space-between;gap:1.73611cqw;padding:1.04167cqw 1.45833cqw;font-size:1.38889cqw;font-weight:700;background:var(--ink);color:white;border-radius:0.20833cqw}
.forward:hover{background:var(--blue);color:#fff}
.cover,.finish{padding:3.61111cqw 5.625cqw 3.61111cqw 5.97222cqw;background:#081e36;color:#fff}
.covergrid{display:grid;grid-template-columns:1fr 48%;align-items:center;gap:2.77778cqw;height:100%;flex:1}
.covertext{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;height:100%;padding:1.04167cqw 0 2.15278cqw}
.wordmark{width:100%;justify-content:flex-start;font-size:1.38889cqw;color:#d2e1f0;gap:2.08333cqw}
.plogo{width:7.22222cqw;height:auto;object-fit:contain;display:block}
.cover h1,.finish h1{font-weight:900;font-size:7.08333cqw;letter-spacing:-.057em;line-height:1.04;white-space:nowrap}
.cover h1 span{display:inline-block;line-height:1.09;color:#80e3cd;font-size:9.79167cqw;letter-spacing:-.05em;font-variant-numeric:normal}
.finish h1{font-size:4.79167cqw;line-height:1.22}.finish h1 span{font-size:5.625cqw;color:#80e3cd}
.covertext p{font-size:2.08333cqw;color:#d7e5f2;line-height:1.5;letter-spacing:-.035em}.covertext p b{color:white}
.ctas{display:flex;align-items:center;gap:1.94444cqw}
.ctas .forward{background:#f3f8ff;color:#0e2842;font-size:1.52778cqw;padding:1.25cqw 1.73611cqw}.ctas .forward:hover{background:#80e3cd}
.textlink{color:#e2edf7;font-size:1.38889cqw;min-height:3.19444cqw;text-decoration:underline;text-underline-offset:0.41667cqw;text-decoration-color:#70889f}.textlink:hover{color:#80e3cd}
.puzzle>svg{width:100%;max-height:41.94444cqw;display:block;overflow:visible}
.puzzle figcaption{font-size:1.18056cqw;color:#c8d8e9;margin:0.90278cqw 0.41667cqw 0}
.tile{cursor:pointer;outline:none;transition:opacity .18s ease}.tile path{fill:var(--tile);stroke:#081e36;stroke-width:2.3;stroke-linejoin:round}
.tile text{font-size:1.52778cqw;fill:var(--type);text-anchor:middle;font-weight:700;pointer-events:none;letter-spacing:-.03em}.tile .tmonth{font-size:0.90278cqw;font-weight:500}.tile circle{fill:var(--type)}
.tile:focus-visible path,.tile:hover path{stroke:white;stroke-width:3}.tile:focus-visible text,.tile:hover text{text-decoration:underline}
@media(hover:hover){.puzzle svg:has(.tile:hover) .tile:not(:hover){opacity:.62}}
.split{display:grid;grid-template-columns:1fr auto 1fr auto 1.05fr;align-items:center;gap:2.29167cqw;padding:2.43056cqw 0 0.41667cqw}
.split>.arr{width:3.125cqw;height:3.125cqw;color:#638097}
.from>b{font-size:4.86111cqw;letter-spacing:-.045em;line-height:1.2;display:block;color:var(--blue);margin:0.34722cqw 0}
.split p{font-size:1.31944cqw;margin-top:0.41667cqw}.dots{display:grid;grid-template-columns:repeat(6,2.43056cqw);gap:0.76389cqw;margin:0.97222cqw 0}
.dots i,.key span{display:block;aspect-ratio:1;border-radius:100%;background:#b8c8dc}
.dots .direct,.key .direct{background:var(--blue)}
.after>div{padding:0.83333cqw 1.31944cqw;border-left:0.20833cqw solid #9eb1c8}
.after>div:first-child{background:#e5eeff;border-color:var(--blue);margin-bottom:0.69444cqw}
.after .dots{grid-template-columns:repeat(6,2.01389cqw);margin:0.625cqw 0 0}
.after h2{font-size:1.59722cqw;display:flex;align-items:baseline;justify-content:space-between}
.after strong{font-size:2.08333cqw}.after>div:first-child strong{color:var(--blue)}
.key{font-size:1.18056cqw;color:var(--muted);display:flex;align-items:center;gap:0.69444cqw}
.key span{width:0.90278cqw}.key span:nth-child(2){margin-left:1.04167cqw}
.steps{display:grid;grid-template-columns:repeat(4,1fr);gap:2.22222cqw;margin-top:1.59722cqw}.steps section{border-top:1.5px solid #8098b1;padding-top:0.97222cqw}.steps h3{font-size:1.59722cqw;margin-bottom:0.41667cqw}.steps p{font-size:1.31944cqw}
.start .bottom{justify-content:flex-end;padding-top:0.27778cqw}
.tree{padding:1.875cqw 2.77778cqw 2.08333cqw}
.tree .cap{padding-bottom:0.625cqw;margin-bottom:0.83333cqw}
.tree h1{font-size:3.05556cqw}.roles{display:flex;align-items:baseline;gap:1.80556cqw;color:var(--muted);font-size:1.31944cqw}.roles b{color:var(--ink);font-size:2.22222cqw}.finish .roles,.finish .roles b{color:#e0ecfa}
.subline{margin-top:2px;font-size:1.25cqw;color:var(--muted)}.subline button{min-height:2.70833cqw;color:var(--blue);font-size:1.31944cqw;font-weight:700;padding:0 0.69444cqw}
.plot{position:relative;width:100%;height:29.86111cqw;margin:0.48611cqw 0}
.plot svg{position:absolute;inset:0;display:block;width:100%;height:100%;pointer-events:none}
.plot path{fill:none;stroke:#7e93aa;stroke-width:1.65;stroke-linejoin:round}
.plot .pale{stroke:#d2dce5}.plot .picked{stroke:var(--blue);stroke-width:2.8}
.plot .me,.plot .node{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;gap:0.20833cqw;align-items:center;justify-content:center;line-height:1.1;white-space:nowrap;border-radius:0.27778cqw;background:#fff;border:1.5px solid #a4b5c9;font-size:1.45833cqw}
.plot .node small,.plot .me small{font-size:1.04167cqw;color:var(--muted);letter-spacing:-.03em}
.plot .me{left:50%;color:white;background:#0d233e;font-size:1.45833cqw;font-weight:700;border:0;width:16.11111cqw;height:4.02778cqw}
.plot .me small{color:#ccdced;font-size:1.11111cqw;font-weight:500}
.plot .lead{background:var(--tile);color:var(--type);border:1.5px solid var(--stripe);font-size:1.59722cqw}.plot .lead small{color:inherit;font-size:1.18056cqw}
.plot .node:is(:hover,:focus-visible,.selected){outline:0.20833cqw solid var(--blue);outline-offset:2px}
.plot .faint{opacity:.47}.plot .faint:hover{opacity:1}
.call{position:absolute;bottom:0.625cqw;right:0;width:47%;padding:0.97222cqw 1.66667cqw 0.90278cqw;background:#e9f0fa;border-left:0.27778cqw solid var(--blue);min-height:7.56944cqw;display:flex;flex-direction:column;justify-content:center}
.call.wide{bottom:-2px;width:82%;right:9%;min-height:6.11111cqw;padding-block:0.625cqw}
.call p{font-size:1.31944cqw;line-height:1.38;margin-top:0.20833cqw}.call h3{font-size:1.59722cqw;margin-right:1.38889cqw}
.call .close{position:absolute;right:0.20833cqw;top:0;width:2.84722cqw;height:2.84722cqw;font-size:2.22222cqw;text-align:center;line-height:1}
.calendar{margin-top:auto}.quarters,.monthline{display:grid;grid-template-columns:repeat(4,1fr);gap:0.41667cqw}.quarters button{font-size:1.25cqw;line-height:1.25;padding:0.83333cqw 0.97222cqw;color:var(--muted);background:#e7edf5;white-space:nowrap;text-align:center}
.quarters b{margin-right:0.83333cqw}.quarters button.selected,.quarters button:hover{color:var(--ink);background:#ccdcfc}
.monthline{grid-template-columns:repeat(12,1fr);margin-top:0.41667cqw}
.monthline button{display:flex;gap:2px;flex-direction:column;align-items:center;font-size:1.18056cqw;line-height:1.24;padding:0.55556cqw 0 0.625cqw;border-bottom:2px solid #9dadc1}
.monthline b{font-size:1.52778cqw}
.monthline button:hover,.monthline button.selected{color:#fff;background:var(--blue);border-color:var(--blue)}
.mobilechart{display:none}
.growth{display:flex;height:18.47222cqw;align-items:stretch;gap:1.59722cqw;margin-top:0.83333cqw}
.growth button{flex:1;font-size:1.38889cqw;display:flex;flex-direction:column;gap:0.55556cqw;justify-content:flex-end;align-items:center}
.growth button b{font-size:1.59722cqw;font-weight:700}
.growth button i{width:78%;display:block;background:#98b4e8}.growth button span{color:var(--muted)}
.growth .milestone i{background:var(--blue)}.growth button:hover i{background:#0e8174}
.qrow{display:grid;grid-template-columns:repeat(4,1fr);margin:0.83333cqw 0;gap:1.52778cqw}
.qrow button{padding:0.90278cqw 1.04167cqw 0.55556cqw;border-top:2px solid #7d90a6;display:flex;flex-direction:column;gap:0.34722cqw}
.qrow button:hover{background:#edf3fa}.qrow span{font-size:1.25cqw;color:var(--muted)}.qrow b{font-size:1.66667cqw}.qrow .arr{margin-left:0.69444cqw}
.math{margin-top:auto;padding:1.25cqw 1.66667cqw;background:#e6effe;color:#123869;font-size:1.66667cqw;line-height:1.38}.math strong{color:#103fae}
.seasons{display:grid;grid-template-columns:1fr 1fr;gap:3.81944cqw;margin-top:1.45833cqw}
.seasontop{padding:0.90278cqw 0 1.31944cqw;border-bottom:2px solid var(--ink);justify-content:flex-start}.seasontop b{font-size:1.94444cqw;color:var(--blue)}.seasontop h2{font-size:1.80556cqw}.seasontop strong{font-size:2.36111cqw;margin-left:auto}
.weeklist button{width:100%;display:flex;align-items:center;gap:1.31944cqw;padding:0.97222cqw 0.20833cqw;border-bottom:1px solid var(--rule);min-height:6.31944cqw}.weeklist button:hover{background:#edf4fe}
.weeklist button>span{font-size:1.52778cqw;min-width:3.81944cqw;color:var(--blue)}.weeklist h3{font-size:1.59722cqw}.weeklist p{margin-top:0.20833cqw;font-size:1.31944cqw}
.weeklist button>b{margin-left:auto;font-size:1.80556cqw;white-space:nowrap}.weeklist .arr{color:#657d94}
.quarterplan{background:#e8f0f6;padding:1.18056cqw;font-size:1.31944cqw;margin-top:0.97222cqw}.quarterplan span{color:#274665}
.teamsList{margin-top:1.73611cqw;display:grid;grid-template-columns:repeat(5,1fr);gap:0.97222cqw}
.teamsList button{padding:1.11111cqw 0.83333cqw;position:relative;border-block:1px solid var(--rule);display:flex;align-items:center;gap:0.83333cqw;font-size:1.52778cqw}
.teamsList button i{display:block;width:0.90278cqw;height:0.90278cqw;background:var(--tile);border:1px solid var(--stripe)}
.teamsList button b{margin-left:auto}
.teamsList button[aria-pressed=true],.teamsList button:hover{color:white;background:var(--ink)}
.teamBody{display:grid;grid-template-columns:1fr 1fr;gap:4.02778cqw;margin:1.80556cqw 0 0.69444cqw}
.teamBody h2{font-size:2.63889cqw;letter-spacing:-.04em;margin-bottom:0.48611cqw}
.squad{display:grid;grid-template-columns:repeat(6,1fr);gap:0.55556cqw;margin:2.08333cqw 0 1.52778cqw}
.squad button{background:var(--tile);color:var(--type);display:flex;height:5.55556cqw;line-height:1.2;justify-content:center;align-items:center;flex-direction:column;gap:0.27778cqw;border:1px solid var(--stripe)}
.squad button small{font-size:1.18056cqw}.squad .boss{background:#102845;color:white;border-color:var(--ink)}
.squad button:hover{outline:0.20833cqw solid #4770af;outline-offset:2px}
.teamTable h3{font-size:1.73611cqw;border-bottom:2px solid var(--ink);padding-bottom:0.76389cqw}
.teamTable button{display:grid;grid-template-columns:3.81944cqw 5.13889cqw 1fr 1.66667cqw;align-items:center;gap:0.69444cqw;height:4.79167cqw;width:100%;border-bottom:1px solid var(--rule);font-size:1.31944cqw}
.teamTable button b{font-size:1.59722cqw}.teamTable button:hover{background:#eaf1f9}
.picker{display:flex;align-items:center;font-size:1.38889cqw;letter-spacing:-.02em}.picker>span{font-weight:700;margin-right:1.38889cqw}
.picker button{border:1px solid #9eb1c3;min-width:5.41667cqw;padding:0.69444cqw 1.11111cqw;text-align:center;font-weight:700;background:#fff;margin-left:-1px}
.picker button:is([aria-pressed=true],:hover){background:var(--ink);color:white;border-color:var(--ink)}
.funnel{display:grid;grid-template-columns:repeat(4,1fr);margin:2.91667cqw 0 2.22222cqw;border-top:2px solid var(--ink);border-bottom:1px solid #a6b8ca}
.funnel>div{position:relative;padding:2.01389cqw 0 2.36111cqw 1.38889cqw}
.funnel h2{font-size:1.66667cqw}
.funnel strong{display:block;line-height:1.23;font-size:5.83333cqw;letter-spacing:-.039em;color:var(--blue);margin:0.625cqw 0 0.76389cqw}
.funnel strong small{font-size:2.5cqw;letter-spacing:-.05em;margin-left:0.34722cqw}.funnel>div:last-child strong{color:var(--accent)}
.funnel span{font-size:1.45833cqw;color:var(--muted)}
.funnel .arr{position:absolute;right:2.63889cqw;top:43%;height:2.36111cqw;width:2.36111cqw;color:#758da4}
.interpret{display:grid;grid-template-columns:1fr 1fr;gap:4.44444cqw}.interpret p{font-size:1.45833cqw;line-height:1.55;margin-top:0.625cqw}.interpret h3{font-size:1.73611cqw}
table{width:100%;text-align:right;border-collapse:collapse;font-size:1.59722cqw}
th,td{white-space:nowrap;padding:1.25cqw 0.83333cqw;border-bottom:1px solid var(--rule)}
th{background:var(--ink);color:white;font-size:1.38889cqw}
th:first-child,td:first-child{text-align:left;padding-left:1.45833cqw}th:last-child,td:last-child{padding-right:1.45833cqw}
td b{font-weight:700;color:var(--blue)}
.casesheet{margin:2.29167cqw 0 1.80556cqw}.casesheet td{font-size:1.73611cqw;position:relative}
.casesheet td i{display:inline-block;height:0.83333cqw;background:#88ade6;width:calc(var(--ratio) * 53%);margin-right:1.11111cqw;vertical-align:middle}
.casesheet th:nth-child(4){width:25%}.casesheet td:nth-child(6){background:#e5efff}
.cases .interpret p{font-size:1.38889cqw}.cases .bottom p{font-size:1.18056cqw}
.goalsgrid{display:grid;grid-template-columns:56% 1fr;gap:3.81944cqw;margin:2.01389cqw 0 0.90278cqw}
.goalsgrid .foot{margin-top:1.04167cqw}.milestones>div{display:flex;gap:1.38889cqw;padding:0.97222cqw 0;border-top:1px solid var(--rule)}
.milestones>div:first-child{border-top:2px solid var(--ink)}.milestones>div>b{color:var(--blue);font-size:1.66667cqw;min-width:4.16667cqw}
.milestones p{font-size:1.38889cqw;margin-top:0.34722cqw}
@media(prefers-reduced-motion:reduce){*{transition:none!important;animation:none!important}}

@container(max-width:779px){
.paper{padding:24px 19px 28px;aspect-ratio:auto;min-height:595px;gap:0;font-size:16px;line-height:1.52}
.cap{font-size:14px;padding-bottom:10px;margin-bottom:17px}.folio{font-size:13px}
h1,.tree h1{font-size:clamp(25px,6.7cqw,36px);line-height:1.24}h2,h3,.interpret h3{font-size:19px}p,p.deck,.foot,.bottom p{font-size:16px;line-height:1.55}
.deck{margin-bottom:16px}.bottom{flex-wrap:wrap;align-items:stretch;gap:18px;margin-top:20px;padding:0}
.arr{width:19px;height:19px}.forward,.ctas .forward,.textlink{font-size:16px;padding:12px 14px;min-height:46px;gap:14px}
.covergrid{display:flex;flex-direction:column;align-items:flex-start;gap:20px}.wordmark{font-size:15px;gap:20px}
.plogo{width:78px}.covertext{gap:20px;padding:0;width:100%}
.cover h1 span{font-size:85px}.cover h1{font-size:61px}.finish h1 span{font-size:46px}.finish h1{font-size:38px}
.covertext p{font-size:20px}.ctas{gap:6px;flex-wrap:wrap}.ctas .textlink{padding-inline:8px}
.puzzle>svg{max-height:none;width:100%}.puzzle{align-self:center;width:100%;max-width:440px}.puzzle figcaption{font-size:13px;flex-wrap:wrap;gap:5px;margin:8px 0}
.tile text{font-size:25px}.tile .tmonth{font-size:17px}
.split,.steps,.interpret,.seasons,.teamBody,.goalsgrid{grid-template-columns:1fr;gap:22px;padding:0}
.split{display:flex;flex-direction:column;align-items:stretch;gap:15px;margin:12px 0}
.split>.arr{transform:rotate(90deg);width:25px;height:25px;align-self:center}
.from{display:grid;grid-template-columns:1fr auto;align-items:center}.from>b{font-size:33px;margin:0}
.dots,.after .dots{grid-template-columns:repeat(6,23px);gap:9px;margin:10px 0 0}
.split p,.dots{grid-column:1/-1}.split p,.steps p,.cases .interpret p,.milestones p,.interpret p{font-size:16px}
.after>div{padding:11px 15px}.after h2{font-size:18px}.after strong{font-size:23px}.key,.steps h3{font-size:16px}
.steps{gap:14px}.steps section{padding:10px 0 0}.start .bottom{justify-content:flex-start}
.treehead,.recruitHead{flex-direction:column;align-items:flex-start}
.treehead h1{font-size:clamp(23px,6.1cqw,31px)}.roles{gap:10px;font-size:14px;flex-wrap:wrap}.roles b{font-size:19px}
.subline{font-size:14px;margin-top:8px;line-height:1.35}.subline span{max-width:70%}.subline button{white-space:nowrap;min-height:45px;font-size:14px;padding-inline:2px}
.plot{display:none}.calendar{order:3;margin-top:15px}.tree .mobilechart{order:4;display:block}
.quarters,.monthline{gap:4px}.quarters button{white-space:normal;font-size:14px;padding:8px 2px}.quarters button span{display:none}.quarters b{display:block;margin-right:0}
.monthline{grid-template-columns:repeat(6,1fr);margin-top:6px}.monthline button{font-size:14px}.monthline b{font-size:16px}
.rootLabel{background:var(--ink);font-size:17px;color:#fff;padding:12px 13px;margin:18px 0 0;text-align:center}
.call,.call.wide{position:relative;width:100%;padding:13px;inset:auto;min-height:auto;margin-bottom:12px}
.call h3{font-size:18px;margin-right:24px}.call p{font-size:16px}.call .close{width:42px;height:42px;font-size:24px}
.family summary{font-size:17px;font-weight:700;padding:13px 8px;cursor:pointer;border-bottom:1px solid var(--rule)}
.family ul{list-style:none;margin:0 0 0 10px;padding:0 0 0 10px;border-left:1px solid #92acc7}
.family button{width:100%;font-size:15px;min-height:45px;display:flex;align-items:center;gap:10px;padding:8px}
.family button b{min-width:35px;color:var(--blue)}.family .cur{background:#e7effc}
.growth{height:auto;display:grid;gap:0;grid-template-columns:1fr;margin:3px 0 0}
.growth button{display:grid;grid-template-columns:40px 1fr 46px;align-items:center;min-height:44px;border-bottom:1px solid var(--rule);font-size:15px;text-align:left}
.growth button i{height:14px!important;width:calc(var(--fill)*1%)}.growth button b{order:3;font-size:17px;text-align:right}.growth button span{order:-1}
.qrow{grid-template-columns:1fr 1fr;gap:14px 8px;margin:22px 0}.qrow button{padding:10px 4px}.qrow span{font-size:15px}.qrow b{font-size:17px}.math{padding:13px 15px;font-size:17px}
.seasons{margin-top:0}.seasontop{padding:10px 0;gap:9px}.seasontop h2{font-size:18px}.seasontop strong,.seasontop b{font-size:21px}
.weeklist button{padding:12px 0;min-height:73px;gap:8px}.weeklist h3{font-size:16px}.weeklist p{font-size:14px}.weeklist button>span{font-size:15px;min-width:35px}.weeklist button>b{font-size:16px}
.quarterplan{padding:11px 10px;font-size:14px;gap:10px;flex-wrap:wrap}.quarterplan span{font-size:15px}
.teamsList{grid-template-columns:repeat(2,1fr);gap:5px;margin-top:0}.teamsList button{font-size:15px;padding:12px 7px;gap:6px}.teamsList button i{width:10px;height:10px}
.teamsList button:last-child{grid-column:1/-1}.teamBody{margin:25px 0 3px}.teamBody h2{font-size:25px}.squad{margin:17px 0;gap:4px;grid-template-columns:repeat(4,1fr)}
.squad button{height:66px}.squad button small{font-size:14px}.teamTable h3{font-size:19px}
.teamTable button{font-size:14px;min-height:56px;height:auto;padding:8px 0;grid-template-columns:38px 50px 1fr 15px;gap:5px}.teamTable button b{font-size:16px}.teamTable .arr{width:15px;height:15px}
.picker{font-size:15px;flex-wrap:wrap}.picker button{min-height:44px;min-width:54px;padding:8px 11px}.picker>span{margin-right:13px}
.funnel{grid-template-columns:1fr 1fr;margin:6px 0 24px}.funnel>div{padding:16px 6px}.funnel h2{font-size:18px}.funnel strong{font-size:44px;margin:3px 0;line-height:1.2}.funnel strong small{font-size:21px}.funnel span{font-size:15px}
.funnel .arr{right:8px;top:42%;width:20px;height:20px}.funnel>div:nth-child(2) .arr{display:none}
.casesheet{margin:4px 0 20px}.casesheet table,.casesheet tbody{display:block}.casesheet thead{display:none}.casesheet tr{padding:15px 0;display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px 6px;border-top:2px solid var(--ink)}.casesheet td,.casesheet td:first-child,.casesheet td:last-child{white-space:normal;display:block;text-align:center;border:none;font-size:19px;padding:5px 0}
.casesheet td:before{content:attr(data-label);display:block;font-size:13px;color:var(--muted)}
.casesheet td:nth-child(4){grid-column:1/-1;color:var(--blue);background:#ebf3fa}.casesheet td:nth-child(4) i{height:9px;margin-right:10px}
.cases .bottom p{font-size:14px}
.goalsgrid{margin:0 0 15px}.goalsgrid th,.goalsgrid td{font-size:15px;text-align:center;padding:12px 3px}.milestones>div{gap:12px;padding:14px 0}.milestones>div>b{font-size:19px;min-width:45px}
}
@container(max-width:335px){.paper{padding:19px 12px}.cover h1{font-size:50px}.casesheet td:before{font-size:12px}.roles{gap:7px}.funnel strong{font-size:39px}.teamsList button{font-size:14px}.treehead h1{font-size:22px}.picker button{padding-inline:9px}}
`;
export function mountAnnual(host, model, kind, onNavigate, opts={}) {
  const root=host.attachShadow({mode:'open'}), d=model, hist=d.history;
  const fmt=n=>n.toLocaleString('ko-KR');
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tag=(key,label,cls='')=>'<button class="'+cls+'" data-to="'+key+'">'+label+'</button>';
  const right='<svg viewBox="0 0 24 24" aria-hidden="true" class="arr"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
  const title=i=>e(d.labels[i-1]);
  const ix=annualSections.findIndex(p=>p[0]===kind);
  const upper=(topic)=>'<div class="cap"><span>'+d.year+' &nbsp; / &nbsp; '+topic+'</span><span class="folio">'+String(ix+1).padStart(2,'0')+' &nbsp; / &nbsp; '+annualSections.length+'</span></div>';
  const head=(topic,name,sub='')=>upper(topic)+'<h1>'+name+'</h1>'+(sub?'<p class="deck">'+sub+'</p>':'');
  const md=t=>t.slice(5).split('-').map(Number).join('/');
  const rows=d.plan, group=i=>rows.filter(p=>Number(p.id[0])===i);
  const rank=(p,m=12)=>{let r='LR',date=p.start;for(const [k,v] of Object.entries(p.changes||{}))if(+k<=m){r=v;date=+k}return [r,date]};
  const lead=(i)=>rows.find(p=>p.id===String(i));
  const span=(id,m)=>[rows.filter(p=>p.start<=m&&p.parent===id).length,rows.filter(p=>p.start<=m&&p.id!==id&&p.id.startsWith(id)).length];
  const roleCounts=(a,m)=>['OP','AOP','TL','LR'].map(k=>[k,a.filter(p=>rank(p,m)[0]===k).length]);
  const all=d.months.at(-1), me=e(d.owner);
  let month=Number.isInteger(opts.month)&&opts.month>=1&&opts.month<=12?opts.month:12,focus=rows.some(p=>p.id===opts.focus)?opts.focus:'',timer=null,paused=false,goal=hist.goal,early=false,team=opts.team>=1&&opts.team<=5?Number(opts.team):1;
  const q=s=>root.querySelector(s);
  const draw=()=>{root.innerHTML='<style>'+annualStyles+'</style><div class="paper '+kind+'">'+routes[kind]()+'</div>';if(opts.onRender)opts.onRender({kind,month,team,focus})};
  const link=(key,t)=>tag(key,t+' '+right,'forward');
  const toMonth=(m,label,cls='')=>'<button class="'+cls+'" data-month="'+m+'">'+label+'</button>';
  const stageNumbers=(a,m)=>'<div class="roles">'+roleCounts(a,m).map(([r,n])=>'<span>'+r+' <b>'+n+'</b>명</span>').join('')+'</div>';
  const trail=p=>[(p.start===1?'1월 잔류':p.start+'월 합류')+' · '+rank(p,p.start)[0],...Object.entries(p.changes||{}).filter(([k])=>+k>p.start).map(([k,v])=>k+'월 '+v+' 도전')].join(' → ');

  // Adjacent sides reuse the same profile in reverse, so every joint fits.
  function puzzle(){
    const grid=['11122','11222','11233','11443','11455'], used=[0,0,0,0,0];
    const side=(x,y,dx,dy,f)=>{
      const pt=(u,v)=>[x+dx*u-dy*v*f,y+dy*u+dx*v*f].join(' ');
      if(!f)return ' L'+pt(100,0);
      return ' L'+pt(37,0)+' C'+pt(45,0)+' '+pt(36,14)+' '+pt(50,14)+' C'+pt(64,14)+' '+pt(55,0)+' '+pt(63,0)+' L'+pt(100,0)
    };
    const sign=(x,y)=>((x+y)%2===0?1:-1);
    let svg='';
    grid.forEach((line,y)=>[...line].forEach((value,x)=>{
      const i=+value,p=group(i)[used[i-1]++], [role,mo]=rank(p);
      const path='M0 0'+side(0,0,1,0,y?sign(x,y):0)+side(100,0,0,1,x<4?sign(x,y+1):0)+side(100,100,-1,0,y<4?-sign(x,y+1):0)+side(0,100,0,-1,x?-sign(x-1,y+1):0)+'Z';
      const desc=title(i)+' 팀 · '+(p.parent?'하위 리더':'내 직속')+' · '+mo+'월 '+role;
      svg+='<g class="tile col'+i+'" data-piece="'+p.id+'" transform="translate('+(x*100)+' '+(y*100)+')" role="button" tabindex="0" aria-label="'+desc+' 상세 보기"><title>'+desc+'</title><path d="'+path+'"/><text x="50" y="51">'+role+'</text><text class="tmonth" x="50" y="69">'+mo+'월</text>'+(!p.parent?'<circle cx="15" cy="15" r="4.5"/>':'')+'</g>';
    }));
    return '<figure class="puzzle"><svg viewBox="-4 -4 508 508" role="group" aria-label="퍼즐 한 조각이 리더 한 명입니다">'+svg+'</svg><figcaption><span>● 내 직속 리더</span><span>조각을 누르면 성장 경로가 열려요</span></figcaption></figure>';
  }
  function cover(finish=false){
    const brand=opts.onRender?'':opts.logo?'<img class="plogo" alt="Presence" src="'+e(opts.logo)+'">':'<b>Presence</b>';
    return '<div class="covergrid"><div class="covertext"><div class="wordmark">'+brand+'<span>'+me+' &nbsp; / &nbsp; '+(finish?'12월 목표':'연간 팀 계획')+'</span></div>'+
      (finish?'<h1><span>'+me+' Owner</span><br>다섯 팀, 리더 '+all.count+'명</h1><p>내 직속 '+all.first+'명이 각자 팀을 이끌고,<br>그중 한 명이 첫 OP에 도전합니다.</p>'+stageNumbers(rows,12):
       '<h1><span>'+d.year+'</span><br>마스터플랜</h1><p>1월에 '+d.months[0].count+'명과 다시 출발해<br>12월에는 리더 <b>'+all.count+'명</b>과 Owner에 도전합니다.</p>')+
      '<div class="ctas">'+(finish?link('tree','연말 조직도')+tag('cover','마스터플랜 처음으로','textlink'):link('start','1월 브랜치아웃')+tag('tree','연말 조직도 보기','textlink'))+'</div></div>'+puzzle()+'</div>';
  }
  function start(){
    const old=d.actual.count,first=d.actual.first,minus=d.months[0].count,added=d.months[0].r,total=old+added;
    const roster=(n,f,stage)=>'<div class="dots '+stage+'" aria-label="직속 '+f+'명, 하위 '+(n-f)+'명">'+Array.from({length:n},(_,i)=>'<i class="'+(i<f?'direct':'')+'"></i>').join('')+'</div>';
    return head('1월 브랜치아웃','리더 '+total+'명 중 <em>'+minus+'명과 다시 출발</em>','직속 리더 한 명과 그 아래 리더 한 명을 더 키운 뒤, 상위 오너 팀과 절반씩 나누는 계획입니다.')+
      '<div class="split"><div class="from"><h2>'+hist.year+'년 12월 말</h2><b>'+old+'명</b>'+roster(old,first,'old')+'<p>내 직속 '+first+'명과 그 아래 '+(old-first)+'명</p></div>'+right+
      '<div class="from"><h2>1월 분리 직전</h2><b>'+total+'명</b>'+roster(total,first+1,'new')+'<p>내 직속 '+(first+1)+'명과 그 아래 '+(total-first-1)+'명</p></div>'+right+
      '<div class="after">'+[[minus,d.months[0].first,'내 팀에 잔류'],[total-minus,first+1-d.months[0].first,'상위 오너 팀으로 이동']].map(([n,f,name])=>'<div><h2>'+name+' <strong>'+n+'명</strong></h2>'+roster(n,f,'out')+'<p>직속 '+f+'명과 그 아래 '+(n-f)+'명</p></div>').join('')+'</div></div>'+
      '<div class="key"><span class="direct"></span>내 직속 리더<span></span>그 아래 리더</div>'+
      '<div class="steps">'+[['OP 조건 확인','내 직속 4명과 전체 10명, 본인 제외 2주 연속 생산성과 개인 조건을 확인해요.'],['리더 두 명 육성','직속 한 명과 하위 리더 한 명을 키워 분리 전 인원을 채워요.'],['이동 인원 협의','어떤 직속 리더가 자기 팀과 함께 이동할지 상위 오너와 정해요.'],['분리 후 인원 확인','승급 조건을 채우면 분리하고 남은 직속 인원에 맞춰 2월 계획을 조정해요.']].map(([h,t],i)=>'<section><h3><em>'+(i+1)+'주</em> '+h+'</h3><p>'+t+'</p></section>').join('')+'</div><div class="bottom">'+toMonth(1,'1월 조직도로 연결 '+right,'forward')+'</div>';
  }

  function drawTree(m, sel){
    const list=rows.filter(x=>x.start<=m);
    const kids=id=>list.filter(p=>p.parent===id);
    const size=p=>Math.max(p.parent?1:2,kids(p.id).reduce((s,k)=>s+size(k),0));
    const total=kids('').reduce((s,k)=>s+size(k),0);
    const gap=1360/total,visible=new Map(),maxDepth=Math.max(...list.map(p=>p.id.length));
    const ys=maxDepth<3?[39,169,286]:maxDepth===3?[37,142,239,326]:[33,119,211,298,384];
    function place(p,left){
      const len=size(p),x=(left+len/2)*gap,depth=p.id.length;
      visible.set(p.id,{x,y:ys[depth],w:Math.min(p.parent?86:201,gap*len-(p.parent?9:13),p.parent?gap-8:201),h:p.parent?58:68,depth});
      const children=kids(p.id);
      let off=left+(len-children.reduce((s,v)=>s+size(v),0))/2;
      for(const k of children){place(k,off);off+=size(k)}
    }
    let offset=0;for(const p of kids('')){place(p,offset);offset+=size(p)}
    visible.set('',{x:680,y:ys[0],w:232,h:58,depth:0});
    let paths='',nodes='<div class="me" style="top:'+ys[0]/430*100+'%">'+me+'<small>'+ (m===12?'Owner 도전':'12월 Owner 목표')+'</small></div>';
    const active=k=>!sel||k.startsWith(sel)||sel.startsWith(k);
    for(const [id,c] of visible){
      if(!id)continue;
      const p=list.find(x=>x.id===id),lead=!p.parent, top=visible.get(p.parent),py=top.y+top.h/2,cy=c.y-c.h/2,mid=(py+cy)/2;
      const [role,date]=rank(p,m),count=span(id,m)[1]+1, selected=id===sel,grey=!active(id);
      const info=date>p.start?date+'월 승급':p.start===1?'1월 잔류':p.start+'월 합류';
      const line='<path class="'+(grey?'pale':sel?'picked':'')+'" d="M'+top.x+' '+py+' V'+mid+' H'+c.x+' V'+cy+'"/>';
      paths=sel&&grey?line+paths:paths+line;
      const label=title(+p.id[0]);
      const main=lead?'<strong>'+role+' · '+count+'명</strong><small>'+(p.id==='5'?(m===12?'첫 직속 육성':'12월 첫 직속'):label+' 목표')+'</small>':'<strong>'+role+'</strong><small>'+info+'</small>';
      nodes+='<button class="node '+(lead?'lead col'+p.id:'')+(grey?' faint':'')+(selected?' selected':'')+'" data-node="'+p.id+'" aria-pressed="'+selected+'" aria-label="'+label+' 팀, '+(lead?me+' 직속, 총 '+count+'명, ':'')+role+', '+info+'" style="width:'+c.w/1360*100+'%;height:'+c.h/430*100+'%;left:'+c.x/1360*100+'%;top:'+c.y/430*100+'%">'+main+'</button>';
    }
    const note=describe(sel,m);
    const mobile=kids('').map(p=>{
      const team=group(+p.id).filter(x=>x.start<=m);
      const branch=(a)=>'<li><button data-node="'+a.id+'" class="'+(a.id===sel?'cur':'')+'"><b>'+rank(a,m)[0]+'</b><span>'+trail(a)+'</span></button>'+(kids(a.id).length?'<ul>'+kids(a.id).map(branch).join('')+'</ul>':'')+'</li>';
      return '<details class="family" '+(sel.startsWith(p.id)||(!sel&&p.id==='1')?'open':'')+'><summary>'+title(+p.id)+' · 총 '+team.length+'명</summary><ul>'+branch(p)+'</ul></details>'
    }).join('');
    return '<div class="plot"><svg viewBox="0 0 1360 430" preserveAspectRatio="none" aria-hidden="true">'+paths+'</svg>'+nodes+'<section class="call '+(maxDepth<3?'wide':'')+'">'+note+'</section></div><div class="mobilechart"><div class="rootLabel">'+me+' · 12월 Owner 목표</div><section class="call">'+note+'</section>'+mobile+'</div>';
  }
  function describe(id,m){
    const now=d.months[m-1];
    if(!id)return '<h3>'+m+'월　'+e(now.title)+'</h3><p>'+e(now.action)+'</p>';
    const p=rows.find(x=>x.id===id),[f,n]=span(id,m),who=!p.parent?'내 직속':rank(lead(+id[0]),m)[0]+' 팀의 하위 리더';
    return '<button data-node="" class="close" aria-label="선택 해제">×</button><h3>'+title(+id[0])+' · '+who+'</h3><p>'+trail(p)+'</p><p>'+m+'월 기준 '+(n?'직속 '+f+'명 포함 '+n+'명을 키워요.':'아직 직속 리더가 없어요.')+'</p>';
  }
  function tree(){
    const a=d.months[month-1];
    return upper(month+'월 팀 트리　/　Q'+a.q+'　'+(month<=6?'상반기':'하반기'))+
      '<div class="treehead"><h1>직속 '+a.first+'명과 그 아래 '+(a.count-a.first)+'명, <em>총 '+a.count+'명</em></h1>'+stageNumbers(rows.filter(p=>p.start<=month),month)+'</div>'+
      '<div class="subline"><span>한 칸에 리더 한 명 · 직속 리더 칸의 인원은 본인 포함 · '+me+' 제외</span><button data-play>'+(timer?'Ⅱ　일시정지':paused?'▶　이어 재생':'▶　1년 재생')+'</button></div>'+
      drawTree(month,focus)+
      '<div class="calendar"><div class="quarters">'+d.qs.map(v=>toMonth(v.to,'<b>Q'+v.idx+'</b> <span>'+e(v.title)+'</span>　'+v.count+'명',a.q===v.idx?'selected':'')).join('')+'</div><div class="monthline">'+d.months.map(v=>toMonth(v.m,'<span>'+v.m+'월</span><b>'+v.count+'명</b>',month===v.m?'selected':'')).join('')+'</div></div>';
  }
  function road(){
    const split=d.months[0], end=d.months.at(-1);
    return head('연간 계획　/　두 번의 인원 점검','1월 '+split.count+'명에서 12월 <em>'+end.count+'명으로</em>','한 달에 새 리더 '+hist.goal+'명씩 키우는 계획입니다. 1월의 두 명은 분리 전 인원에 이미 포함돼요.')+
      '<div class="growth">'+d.months.map(v=>toMonth(v.m,'<b>'+v.count+'명</b><i style="--fill:'+(v.count*4)+';height:'+(v.count/25*75)+'%"></i><span>'+v.m+'월</span>',v.m%3===0?'milestone':'')).join('')+'</div>'+
      '<div class="qrow">'+d.qs.map(v=>'<button data-to="'+(v.idx<=2?'first':'second')+'"><span>Q'+v.idx+'　'+v.from+'–'+v.to+'월</span><b>'+e(v.title)+'</b><span>월말 '+v.count+'명 '+right+'</span></button>').join('')+'</div>'+
      '<div class="math"><b>1월 잔류 '+split.count+'명</b> + 2~12월 신규 '+(11*hist.goal)+'명 − 이동 예상 '+d.months.reduce((s,v)=>s+v.move,0)+'명 = <strong>연말 '+end.count+'명</strong></div><p class="foot">2월, 7월, 10월에 각 한 명이 이동한다고 가정했습니다. 월별 막대를 누르면 그달의 조직도가 열려요.</p>';
  }
  function half(second=false){
    const part=second?d.months.slice(6):d.months.slice(0,6), qs=second?d.qs.slice(2):d.qs.slice(0,2);
    return head(second?'하반기　/　7–12월':'상반기　/　1–6월',second?'9월에 두 번째 AOP, <em>12월에 첫 OP</em>':'6월까지 직속 5명 포함 <em>리더 15명</em>',second?'7월과 10월에 각 한 명이 이동해도 12월에 스물다섯 명이 남도록 키웁니다.':'분리 후 2월과 3월에 직속을 한 명씩 더 키워 다섯 팀을 만듭니다.')+
      '<div class="seasons">'+qs.map(qr=>'<section><div class="seasontop"><b>Q'+qr.idx+'</b><h2>'+e(qr.title)+'</h2><strong>'+qr.count+'명</strong></div><div class="weeklist">'+part.filter(v=>v.q===qr.idx).map(v=>toMonth(v.m,'<span>'+v.m+'월</span><div><h3>'+e(v.short)+'</h3><p>직속 '+v.first+'명 · 하위 '+(v.count-v.first)+'명'+(v.move?' · 1명 이동 예상':'')+'</p></div><b>'+v.count+'명</b>'+right)).join('')+'</div><div class="quarterplan"><b>기존 팀 계획</b><span>부킹 '+qr.b+'건　쇼업 '+qr.s+'건　첫 필드 '+qr.t+'명</span></div></section>').join('')+'</div>'+
      '<div class="bottom"><p>각 월을 누르면 팀별 인원과 승급 목표를 볼 수 있어요.</p>'+link(second?'teams':'second',second?'다섯 팀의 성장 경로':'하반기 계획')+'</div>';
  }

  function teams(){
    const selected=lead(team),members=group(team),end=rank(selected)[0],tot=members.length,[f,n]=span(selected.id,12);
    const snapshot=m=>members.filter(p=>p.start<=m);
    return head('팀별 성장 경로','직속 다섯 명은 <em>어디까지 성장할까?</em>','각 팀은 목표 직급과 도전하는 달로 구분합니다. 총인원에는 그 팀을 이끄는 직속 리더 한 명이 포함돼요.')+
      '<div class="teamsList">'+[1,2,3,4,5].map(i=>'<button data-team="'+i+'" aria-pressed="'+(team===i)+'" class="col'+i+'"><i></i><span>'+title(i)+'</span><b>'+group(i).length+'명</b></button>').join('')+'</div>'+
      '<div class="teamBody"><div><h2>'+title(team)+(team===5?'':' 도전')+'</h2><p class="kicker">'+trail(selected)+'</p><div class="squad">'+members.map(p=>'<button data-piece="'+p.id+'" class="col'+team+' '+(p.parent?'':'boss')+'"><b>'+rank(p)[0]+'</b><small>'+(p.parent?rank(p)[1]+'월':'내 직속')+'</small></button>').join('')+'</div><p class="sumline">'+end+' 한 명이 이끄는 팀입니다. 그 아래 '+n+'명 중 '+f+'명이 직속입니다.</p></div><div class="teamTable"><h3>분기 말 인원과 직급</h3>'+d.qs.map(qr=>{
      const s=snapshot(qr.to);
      return toMonth(qr.to,'<span>'+qr.to+'월</span><b>'+(s.length?s.length+'명':'준비 중')+'</b><span>'+roleCounts(s,qr.to).filter(x=>x[1]).map(([r,n])=>r+' '+n+'명').join(' · ')+'</span>'+right);
    }).join('')+'</div></div>'+
    '<div class="bottom"><p>직급을 누르면 연말 조직도에서 해당 리더의 위치를 볼 수 있어요.</p>'+link('recruiting','월 '+hist.goal+'명 리쿠르팅 역산')+'</div>';
  }
  function recruiting(){
    const raw=early?hist.earlier:[hist.bookings,hist.shows,hist.fields,hist.leaders],target=raw.map(x=>Math.ceil(x*goal/raw[3])),weekly=Math.ceil(raw[0]*goal*12/(52*raw[3])),pct=(raw[1]*100/raw[0]).toFixed(1);
    const unit=['건','건','명','명'];
    return upper('개인 리쿠르팅　/　'+me+' 직접 부킹')+
    '<div class="recruitHead"><h1>한 달에 리더 <em>'+goal+'명</em>을 키우려면?</h1><div class="picker"><span>목표</span>'+[1,2,3].map(v=>'<button data-target="'+v+'" aria-pressed="'+(goal===v)+'">'+v+'명</button>').join('')+'</div></div>'+
    '<p class="deck">'+hist.year+'년 '+(early?'상반기':'전체')+' 면접에서 승급일이 확인된 '+raw[3]+'명이 기준입니다. 각 단계의 기록에 '+goal+'/'+raw[3]+'을 곱한 뒤 올림했어요.</p>'+
    '<div class="funnel">'+['직접 부킹','쇼업','첫 필드','신규 리더'].map((label,i)=>'<div><h2>'+label+(i===2?' *':'')+'</h2><strong>'+fmt(target[i])+'<small>'+unit[i]+'</small></strong><span>'+(early?'상반기':'연간')+' '+fmt(raw[i])+unit[i]+(i===2?' 이상':'')+'</span>'+(i===3?'':right)+'</div>').join('')+'</div>'+
    '<div class="interpret"><div><h3>주당 부킹 약 '+weekly+'건 · 쇼업 약 '+Math.ceil(raw[1]*goal*12/(52*raw[3]))+'건</h3><p>쇼업률은 '+pct+'%예요. '+hist.year+'년 개인 월 최대 부킹은 '+hist.peak+'건으로, 목표보다 '+Math.abs(target[0]-hist.peak)+'건 '+(target[0]>hist.peak?'적어요.':'많아요.')+' '+(early?'상반기 면접자는 모두 연말까지 6개월 이상 지났어요.':'최근 면접자는 승급까지 시간이 더 필요할 수 있어요.')+'</p></div><div><h3>첫 필드는 확인된 최소 인원입니다</h3><p>담당자와 출근이 확인된 기록만 셌어요. 승급까지는 몇 달이 걸릴 수 있습니다. 이 수치는 꾸준히 모집할 때의 개인 기준으로 팀 목표와 따로 봐요.</p></div></div>'+
    '<div class="bottom"><div class="picker period"><span>면접 기간</span><button data-base="all" aria-pressed="'+(!early)+'">연간 전체</button><button data-base="early" aria-pressed="'+early+'">상반기만</button></div>'+link('cases','실제 승급 경로 보기')+'</div>';
  }
  function cases(){
    const h=hist.cases,lag=h.map(c=>c.days).sort((a,b)=>a-b);
    return head('개인 리쿠르팅　/　'+hist.year+'년 승급 기록','첫 필드에서 승급까지 <em>'+lag[0]+'일에서 '+lag.at(-1)+'일</em>',me+'이 직접 부킹하고 실제 면접에 참석한 뒤 첫 필드와 리더 승급일이 모두 확인된 사례입니다.')+
      '<div class="casesheet"><table><thead><tr>'+['면접 참석','첫 필드','리더 승급','첫 필드 → 승급','면접일 누적','승급일 누적','면접~승급 기간'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+h.map(c=>'<tr>'+[md(c.interview),md(c.first),md(c.hit),'<i style="--ratio:'+c.days/lag.at(-1)+'"></i>'+c.days+'일',c.atInterview+'건','<b>'+c.booked+'건</b>',c.range+'건'].map((x,i)=>'<td data-label="'+['면접 참석','첫 필드','리더 승급','첫 필드 → 승급','면접일 누적','승급일 누적','면접~승급 기간'][i]+'">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<div class="interpret"><div><h3>누적 부킹은 1월 1일부터 셌어요</h3><p>면접 예정일을 기준으로 그날까지 직접 잡은 면접 수예요. 마지막 열은 해당 면접일부터 승급일까지 양 끝 날짜를 포함한 부킹입니다. 각 기간은 겹칩니다.</p></div><div><h3>전체 부킹 '+(hist.bookings/hist.leaders).toFixed(0)+'건당 리더 한 명 확인</h3><p>인터뷰로그, 출근 기록, 승급 설문을 대조했어요. 면접일과 승급일이 확인되는 경로를 추적했어요. 첫 필드 담당자가 불명확하면 면접까지만 셌습니다.</p></div></div>'+
    '<div class="bottom"><p>'+hist.year+'년 인터뷰로그 · 워크북 현장 기록 · IC와 LR 설문</p>'+link('goals','승급 기준 보기')+'</div>';
  }
  function goals(){
    return head('승급 기준　/　12월 목표','Owner 인원 기준은 <em>직속 5명 포함 15명</em>','기준을 확인할 때 승급 당사자는 빼고, 직속 리더는 전체 인원에 한 번만 셉니다.')+
    '<div class="goalsgrid"><div><table><thead><tr><th>목표 직급</th><th>직속 최소</th><th>전체 최소</th><th>연말 목표</th></tr></thead><tbody>'+['TL','AOP','OP','Owner'].map((r,i)=>'<tr><td><b>'+r+'</b></td><td>'+d.thresholds[r][0]+'명</td><td>'+d.thresholds[r][1]+'명</td><td>'+(i===3?me:rows.filter(p=>rank(p)[0]===r).length+'명')+'</td></tr>').join('')+'</tbody></table><p class="foot">12월 전체 25명 중 LR 18명은 표에 포함되지 않아요. 승급 전에는 생산성과 개인 조건도 확인합니다.</p></div>'+
      '<div class="milestones">'+[['6월','Owner 인원 기준','내 직속 5명과 하위 리더 10명을 키웁니다.'],['9월','두 번째 AOP','직속 3명을 포함해 다섯 명을 키운 리더가 AOP에 도전합니다.'],['12월','Owner와 첫 OP','OP 후보가 직속 4명을 포함해 10명을 키우면 그 팀은 11명이 됩니다.']].map(([m,r,t])=>'<div><b>'+m+'</b><div><h3>'+r+'</h3><p>'+t+'</p></div></div>').join('')+'</div></div>'+
      '<div class="math"><b>연말 이후 첫 OP가 독립하면</b>　내 팀 19명 + 독립팀 6명</div><p class="foot">OP와 하위 5명이 함께 이동하는 경우입니다. 남은 직속 리더 수가 5명 이상인지 다시 확인해요.</p>';
  }
  const routes={cover:()=>cover(false),start,tree,road,first:()=>half(false),second:()=>half(true),teams,recruiting,cases,goals,finish:()=>cover(true)};
  function stop(){if(timer!==null)clearInterval(timer);timer=null}
  function play(){
    if(timer!==null){stop();paused=true;draw();return}
    focus='';if(!paused||month===12)month=1;paused=false;
    timer=setInterval(()=>{if(!host.isConnected){stop();return}month++;if(month>=12){month=12;stop()}draw()},2700);draw();
  }
  function interact(el,keyboard){
    const o=el.dataset;let restore='';
    if('play' in o){play();restore='[data-play]'}
    else{
      stop();paused=false;
      if(o.to){onNavigate(o.to,{});return}
      if(o.piece){onNavigate('tree',{month:12,focus:o.piece});return}
      if(o.month&&kind!=='tree'){onNavigate('tree',{month:+o.month});return}
      if(o.month){month=+o.month;focus='';restore='.monthline [data-month="'+o.month+'"]'}
      if('node' in o){focus=focus===o.node?'':o.node;restore='[data-node="'+o.node+'"]'}
      if(o.team){team=+o.team;restore='[data-team="'+o.team+'"]'}
      if(o.target){goal=+o.target;restore='[data-target="'+goal+'"]'}
      if(o.base){early=o.base==='early';restore='[data-base="'+o.base+'"]'}
      draw();
    }
    if(keyboard&&restore)q(restore)?.focus({preventScroll:true});
    if('node' in o&&q('.mobilechart')?.offsetWidth)q('.mobilechart .call')?.scrollIntoView({block:'nearest'});
  }
  root.addEventListener('click',ev=>{const el=ev.target.closest('button,[data-piece]');if(!el)return;ev.stopPropagation();interact(el,ev.detail===0)});
  root.addEventListener('keydown',ev=>{
    const el=ev.target.closest('button,[data-piece]');
    if(el&&['Enter',' '].includes(ev.key)){ev.stopPropagation();if(el.hasAttribute('data-piece')&&el.tagName!=='BUTTON'){ev.preventDefault();interact(el,true)}}
    if(ev.key==='Escape'&&focus){ev.preventDefault();ev.stopPropagation();focus='';draw()}
  });
  draw();
  return {destroy:stop,play,month(v){stop();month=Math.min(12,Math.max(1,v));focus='';draw()},get monthNumber(){return month}};
}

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

const annualStyles=`.calc{margin-top:1em;font-size:.85em;color:var(--muted)}.calc summary{cursor:pointer}.calc p{margin-top:.2em}:host{display:block;container-type:inline-size;width:100%;min-width:0;color-scheme:dark;--ink:#f6f5f0;--muted:#bdc9d7;--blue:#eac891;--rule:#3b4d61;--ground:#0e1b2e;--accent:#eac891}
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
.node .pin:before,.me .pin:before{position:absolute;inset:-8%;border:1px solid transparent;border-radius:50%;content:'';transition:border-color .23s,background .23s}
.node.faint{opacity:.4}
.node:is(:hover,:focus-visible,.selected),.me:hover,.me:focus-visible{color:var(--blue);opacity:1}
.node:is(:hover,:focus-visible,.selected) .pin:before,.me:is(:hover,:focus-visible) .pin:before{border-color:#dfbf8a;background:#b9915114}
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
@container(max-width:335px){.paper{padding:19px 12px}.casesheet td:before{font-size:12px}.funnel strong{font-size:39px}.teamsList button{font-size:14px}.treehead h1{font-size:19px}.picker button{padding-inline:9px}}
`;
export function mountAnnual(host, model, kind, onNavigate, opts={}) {
  const root=host.attachShadow({mode:'open'}), d=model, hist=d.history;
  const fmt=n=>n.toLocaleString('ko-KR');
  const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const tag=(key,label,cls='')=>'<button class="'+cls+'" data-to="'+key+'">'+label+'</button>';
  const right='<svg viewBox="0 0 24 24" aria-hidden="true" class="arr"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
  const title=i=>e(d.labels[i-1]);
  const ix=annualSections.findIndex(p=>p[0]===kind);
  const upper=(topic)=>'<div class="cap"><span><b>'+d.year+' Master Plan</b> &nbsp; / &nbsp; '+topic+'</span><span class="folio">'+String(ix+1).padStart(2,'0')+' &nbsp; / &nbsp; '+annualSections.length+'</span></div>';
  const head=(topic,name,sub='')=>upper(topic)+'<h1>'+name+'</h1>'+(sub?'<p class="deck">'+sub+'</p>':'');
  const md=t=>t.slice(5).split('-').map(Number).join('/');
  const rows=d.plan, group=i=>rows.filter(p=>Number(p.id[0])===i);
  const rank=(p,m=12)=>{let r='LR',date=p.start;for(const [k,v] of Object.entries(p.changes||{}))if(+k<=m){r=v;date=+k}return [r,date]};
  const lead=(i)=>rows.find(p=>p.id===String(i));
  const span=(id,m)=>[rows.filter(p=>p.start<=m&&p.parent===id).length,rows.filter(p=>p.start<=m&&p.id!==id&&p.id.startsWith(id)).length];
  const roleCounts=(a,m)=>['OP','AOP','TL','LR'].map(k=>[k,a.filter(p=>rank(p,m)[0]===k).length]);
  const all=d.months.at(-1), me=e(d.owner);
  let month=Number.isInteger(opts.month)&&opts.month>=1&&opts.month<=12?opts.month:(kind==='tree'?1:12),focus=rows.some(p=>p.id===opts.focus)?opts.focus:'',timer=null,paused=false,goal=hist.goal,early=false,team=opts.team>=1&&opts.team<=5?Number(opts.team):1;
  const q=s=>root.querySelector(s);
  // Reuse the nodes, connectors and keyboard focus between months. Only
  // new relationships and rank changes move. The overview opens fully drawn.
  let lastMonth=null;
  const style=document.createElement('style'),paper=document.createElement('div');
  style.textContent=annualStyles;paper.className='paper '+kind;root.append(style,paper);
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
    const isTree=kind==='cover'||kind==='tree', markup=routes[kind]();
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
  const trail=p=>[(p.start===1?'1월 잔류':p.start+'월 합류')+' · '+rank(p,p.start)[0],...Object.entries(p.changes||{}).filter(([k])=>+k>p.start).map(([k,v])=>k+'월 '+v+' 도전')].join(' → ');
  function start(){
    const old=d.actual.count,first=d.actual.first,minus=d.months[0].count,added=d.months[0].r,total=old+added;
    const roster=(n,f,stage)=>'<div class="dots '+stage+'" aria-label="직속 '+f+'명, 하위 '+(n-f)+'명">'+Array.from({length:n},(_,i)=>'<i class="'+(i<f?'direct':'')+'"></i>').join('')+'</div>';
    return head('1월 브랜치아웃','리더 '+total+'명 중 <em>'+minus+'명과 다시 출발</em>','직속 리더 한 명과 그 아래 리더 한 명을 더 키운 뒤, 상위 오너 팀과 6명씩 나눕니다.')+
      '<div class="split"><div class="from"><h2>'+hist.year+'년 12월 말</h2><b>'+old+'명</b>'+roster(old,first,'old')+'<p>내 직속 '+first+'명과 그 아래 '+(old-first)+'명</p></div>'+right+
      '<div class="from"><h2>1월 분리 직전</h2><b>'+total+'명</b>'+roster(total,first+1,'new')+'<p>내 직속 '+(first+1)+'명과 그 아래 '+(total-first-1)+'명</p></div>'+right+
      '<div class="after">'+[[minus,d.months[0].first,'내 팀에 잔류'],[total-minus,first+1-d.months[0].first,'상위 오너 팀으로 이동']].map(([n,f,name])=>'<div><h2>'+name+' <strong>'+n+'명</strong></h2>'+roster(n,f,'out')+'<p>직속 '+f+'명과 그 아래 '+(n-f)+'명</p></div>').join('')+'</div></div>'+
      '<div class="key"><span class="direct"></span>내 직속 리더<span></span>그 아래 리더</div>'+
      '<div class="steps">'+[['OP 조건 확인','내 직속 4명과 전체 10명, 본인 제외 2주 연속 생산성과 개인 조건 확인'],['리더 두 명 육성','직속 한 명과 하위 리더 한 명을 키워 분리 전 인원을 채워요.'],['이동 인원 협의','어떤 직속 리더가 자기 팀과 함께 이동할지 상위 오너와 정해요.'],['분리 후 인원 확인','승급 조건을 채우면 분리하고 남은 직속 인원에 맞춰 2월 계획을 조정해요.']].map(([h,t],i)=>'<section><h3><em>'+(i+1)+'주</em> '+h+'</h3><p>'+t+'</p></section>').join('')+'</div><div class="bottom">'+toMonth(1,'1월 조직도 '+right,'forward')+'</div>';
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
    if(!id)return '<h3><span>'+m+'월</span>'+e(now.title)+'</h3><p>'+e(now.action)+'</p>'+
      '<div class="quota"><span>팀 부킹 <b>'+now.b+'건</b></span><span>쇼업 <b>'+now.s+'건</b></span><span>첫 필드 <b>'+now.t+'명</b></span></div>';
    const p=rows.find(x=>x.id===id),[f,n]=span(id,m),r=rank(p,m)[0];
    const who=p.parent?title(+id[0])+' 팀의 '+r:'내 직속 '+r+' · 팀 '+(n+1)+'명';
    return '<button data-node="" class="close" aria-label="선택 해제">×</button><h3><span>'+m+'월</span>'+who+'</h3><p>'+trail(p)+'</p><div class="quota"><span>직속 <b>'+f+'명</b></span><span>그 아래 <b>'+(n-f)+'명</b></span><span>본인 포함 <b>'+(n+1)+'명</b></span></div>';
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
      const info=date>p.start?date+'월 승급 목표':p.start===1?'1월 잔류':p.start+'월 합류';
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
    return '<div class="treehead"><div><div class="edition"><b>'+d.year+' Master Plan</b><span>'+month+'월 목표</span></div>'+
      '<h1>내 직속 <b>'+a.first+'명</b> <i>+</i> 그 아래 <b>'+(a.count-a.first)+'명</b> <i>=</i> <em>'+a.count+'명</em></h1></div>'+ranks(list,month)+'</div>'+
      '<div class="subline"><span>팀별 인원은 직속 리더 포함 · '+me+' 제외</span>'+
      '<div class="tools"><span class="eventkey" '+(month===1?'style="display:none"':'')+'>이달 합류·승급 목표</span><button data-play aria-label="'+state+'"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="'+(playing?'M6 3v14M14 3v14':'M5 3L16 10L5 17Z')+'"/></svg>'+state+'</button></div></div>'+
      '<div class="stage">'+drawTree(month,focus)+'<aside class="call" aria-live="polite">'+describe(focus,month)+'</aside></div>'+
      '<div class="calendar"><div class="quarters">'+d.qs.map(v=>toMonth(v.to,'<b>Q'+v.idx+'</b> <span>'+e(v.title)+'</span><strong>총 '+v.count+'명</strong>',a.q===v.idx?'selected':'')).join('')+'</div><div class="monthline">'+d.months.map(v=>toMonth(v.m,'<span>'+v.m+'월</span><b>'+v.count+'<small>명</small></b>',month===v.m?'selected':'')).join('')+'</div></div>';
  }
  function finish(){
    return '<img class="closingArt" src="'+e(opts.art||'assets/recap-keynote/annual-closing.jpg')+'" alt=""><div class="closingText">'+brand()+
      '<div><div class="edition"><b>'+d.year+' Master Plan</b><span>12월 목표</span></div><h1>'+me+' <em>Owner</em><br>다섯 팀, 리더 '+all.count+'명</h1><p>직속 '+all.first+'명이 각자 팀을 이끌고<br>그중 한 명이 첫 OP에 도전합니다.</p>'+ranks(rows,12)+'</div>'+
      '<div class="ctas">'+link('cover','연말 조직도')+tag('road','연간 계획','textlink')+'</div></div>';
  }
  function road(){
    const split=d.months[0], end=d.months.at(-1);
    return head('연간 계획　/　월별 리더 목표','1월 '+split.count+'명에서 12월 <em>'+end.count+'명으로</em>','월 신규 리더 '+hist.goal+'명　·　1월 승급은 분리 전 인원에 포함')+
      '<div class="growth">'+d.months.map(v=>toMonth(v.m,'<b>'+v.count+'명</b><i style="--fill:'+(v.count*4)+';height:'+(v.count/25*75)+'%"></i><span>'+v.m+'월</span>',v.m%3===0?'milestone':'')).join('')+'</div>'+
      '<div class="qrow">'+d.qs.map(v=>'<button data-to="'+(v.idx<=2?'first':'second')+'"><span>Q'+v.idx+'　'+v.from+'–'+v.to+'월</span><b>'+e(v.title)+'</b><span>월말 '+v.count+'명 '+right+'</span></button>').join('')+'</div>'+
      '<div class="math"><b>1월 잔류 '+split.count+'명</b> + 2~12월 신규 '+(11*hist.goal)+'명 − 이동 예상 '+d.months.reduce((s,v)=>s+v.move,0)+'명 = <strong>연말 '+end.count+'명</strong></div><p class="foot">이동 예상　2월, 7월, 10월 각 1명</p>';
  }
  function half(second=false){
    const part=second?d.months.slice(6):d.months.slice(0,6), qs=second?d.qs.slice(2):d.qs.slice(0,2);
    return head(second?'하반기　/　7–12월':'상반기　/　1–6월',second?'9월에 두 번째 AOP, <em>12월에 첫 OP</em>':'6월까지 직속 5명 포함 <em>리더 15명</em>',second?'7월과 10월에 각 1명 이동 예상':'2월과 3월에 직속 1명씩 육성')+
      '<div class="seasons">'+qs.map(qr=>'<section><div class="seasontop"><b>Q'+qr.idx+'</b><h2>'+e(qr.title)+'</h2><strong>'+qr.count+'명</strong></div><div class="weeklist">'+part.filter(v=>v.q===qr.idx).map(v=>toMonth(v.m,'<span>'+v.m+'월</span><div><h3>'+e(v.short)+'</h3><p>직속 '+v.first+'명 · 하위 '+(v.count-v.first)+'명'+(v.move?' · 1명 이동 예상':'')+'</p></div><b>'+v.count+'명</b>'+right)).join('')+'</div><div class="quarterplan"><b>팀 목표</b><span>부킹 '+qr.b+'건　쇼업 '+qr.s+'건　첫 필드 '+qr.t+'명</span></div></section>').join('')+'</div>'+
      '<div class="bottom"><p>월말 리더 수　·　직속 포함</p>'+link(second?'teams':'second',second?'다섯 팀의 성장 경로':'하반기 계획')+'</div>';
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
    const selected=lead(team),members=group(team),[f,n]=span(selected.id,12);
    const snapshot=m=>members.filter(p=>p.start<=m);
    return head('팀별 성장 경로','다섯 팀에서 <em>리더 '+all.count+'명</em>을 키웁니다','12월 기준　·　팀별 인원은 직속 리더 포함')+
      '<div class="teamsList">'+[1,2,3,4,5].map(i=>'<button data-team="'+i+'" aria-pressed="'+(team===i)+'"><span>'+title(i)+'</span><b>'+group(i).length+'명</b></button>').join('')+'</div>'+
      '<div class="teamBody"><div><h2>'+title(team)+(team===5?'':' 도전')+'</h2><p class="kicker">'+trail(selected)+'</p>'+teamDiagram(members)+'<p class="sumline">팀 리더 1명　·　직속 '+f+'명　·　그 아래 '+(n-f)+'명</p></div><div class="teamTable"><h3>분기 말 인원과 직급</h3>'+d.qs.map(qr=>{
        const s=snapshot(qr.to);
        return toMonth(qr.to,'<span>'+qr.to+'월</span><b>'+(s.length?s.length+'명':'준비 중')+'</b><span>'+roleCounts(s,qr.to).filter(x=>x[1]).map(([r,n])=>r+' '+n+'명').join(' · ')+'</span>'+right);
      }).join('')+'</div></div>'+
      '<div class="bottom"><p></p>'+link('recruiting','월 '+hist.goal+'명 리쿠르팅 역산')+'</div>';
  }
  function recruiting(){
    const raw=early?hist.earlier:[hist.bookings,hist.shows,hist.fields,hist.leaders],target=raw.map(x=>Math.ceil(x*goal/raw[3])),weekly=Math.ceil(raw[0]*goal*12/(52*raw[3])),pct=(raw[1]*100/raw[0]).toFixed(1);
    const unit=['건','건','명','명'];
    return upper('개인 리쿠르팅　/　'+me+' 직접 부킹')+
    '<div class="recruitHead"><h1>한 달에 리더 <em>'+goal+'명</em>을 키우려면?</h1><div class="picker"><span>목표</span>'+[1,2,3].map(v=>'<button data-target="'+v+'" aria-pressed="'+(goal===v)+'">'+v+'명</button>').join('')+'</div></div>'+
    '<p class="deck">'+hist.year+'년 '+(early?'상반기':'전체')+'　·　직접 부킹 후 승급 확인 '+raw[3]+'명</p>'+
    '<div class="funnel">'+['직접 부킹','쇼업','첫 필드','신규 리더'].map((label,i)=>'<div><h2>'+label+(i===2?' *':'')+'</h2><strong>'+fmt(target[i])+'<small>'+unit[i]+'</small></strong><span>'+(early?'상반기':'연간')+' '+fmt(raw[i])+unit[i]+(i===2?' 이상':'')+'</span>'+(i===3?'':right)+'</div>').join('')+'</div>'+
    '<div class="interpret"><div><h3>주당 부킹 '+weekly+'건 · 쇼업 '+Math.ceil(raw[1]*goal*12/(52*raw[3]))+'건</h3><p>쇼업률 '+pct+'%　·　개인 월 최고 '+hist.peak+'건</p></div><div><h3>리더 한 명당 부킹 '+Math.round(raw[0]/raw[3])+'건</h3><p>* 첫 필드는 출근 확인분만 집계</p></div></div>'+
    '<details class="calc"><summary>계산 기준</summary><p>단계별 실적 × 목표 '+goal+'명 ÷ 승급 '+raw[3]+'명, 소수점 올림. 최근 면접자는 승급까지 시간이 더 걸릴 수 있습니다.</p></details>'+
    '<div class="bottom"><div class="picker period"><span>면접 기간</span><button data-base="all" aria-pressed="'+(!early)+'">연간 전체</button><button data-base="early" aria-pressed="'+early+'">상반기만</button></div>'+link('cases','실제 승급 경로 보기')+'</div>';
  }
  function cases(){
    const h=hist.cases,lag=h.map(c=>c.days).sort((a,b)=>a-b);
    return head('개인 리쿠르팅　/　'+hist.year+'년 승급 기록','첫 필드에서 승급까지 <em>'+lag[0]+'일에서 '+lag.at(-1)+'일</em>',me+' 직접 부킹　·　면접, 첫 필드, 승급일 확인분')+
      '<div class="casesheet"><table><thead><tr>'+['면접 참석','첫 필드','리더 승급','첫 필드 → 승급','면접일 누적','승급일 누적','면접~승급 기간'].map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+h.map(c=>'<tr>'+[md(c.interview),md(c.first),md(c.hit),'<i style="--ratio:'+c.days/lag.at(-1)+'"></i>'+c.days+'일',c.atInterview+'건','<b>'+c.booked+'건</b>',c.range+'건'].map((x,i)=>'<td data-label="'+['면접 참석','첫 필드','리더 승급','첫 필드 → 승급','면접일 누적','승급일 누적','면접~승급 기간'][i]+'">'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
    '<div class="interpret"><div><h3>연초 누적 부킹</h3><p>1월 1일부터 각 승급일까지</p></div><div><h3>기간 부킹</h3><p>해당 면접일부터 승급일까지 · 중복 기간 포함</p></div></div>'+
    '<div class="bottom"><p>'+hist.year+'년 인터뷰로그 · 워크북 현장 기록 · IC와 LR 설문</p>'+link('goals','승급 기준 보기')+'</div>';
  }
  function goals(){
    return head('승급 기준　/　12월 목표','Owner 인원 기준은 <em>직속 5명 포함 15명</em>','전체 인원 기준　·　직속 포함, 승급 당사자 제외')+
    '<div class="goalsgrid"><div><table><thead><tr><th>목표 직급</th><th>직속 최소</th><th>전체 최소</th><th>연말 목표</th></tr></thead><tbody>'+['TL','AOP','OP','Owner'].map((r,i)=>'<tr><td><b>'+r+'</b></td><td>'+d.thresholds[r][0]+'명</td><td>'+d.thresholds[r][1]+'명</td><td>'+(i===3?me:rows.filter(p=>rank(p)[0]===r).length+'명')+'</td></tr>').join('')+'</tbody></table><p class="foot">승급 전 확인　·　생산성, 개인 조건</p></div>'+
      '<div class="milestones">'+[['6월','Owner 인원 기준','내 직속 5명과 하위 리더 10명을 키웁니다.'],['9월','두 번째 AOP','직속 3명을 포함해 다섯 명을 키운 리더가 AOP에 도전합니다.'],['12월','Owner와 첫 OP','OP 후보가 직속 4명을 포함해 10명을 키우면 그 팀은 11명이 됩니다.']].map(([m,r,t])=>'<div><b>'+m+'</b><div><h3>'+r+'</h3><p>'+t+'</p></div></div>').join('')+'</div></div>'+
      '<div class="math"><b>연말 이후 첫 OP가 독립하면</b>　내 팀 19명 + 독립팀 6명</div><p class="foot">독립팀은 OP 1명과 하위 리더 5명. 분리 후 직속 5명 유지 여부 확인.</p>';
  }
  const routes={cover:tree,start,tree,road,first:()=>half(false),second:()=>half(true),teams,recruiting,cases,goals,finish};
  function stop(){if(timer!==null)clearInterval(timer);timer=null}
  function play(){
    if(timer!==null){stop();paused=true;draw();return}
    focus='';if(!paused||month===12)month=1;paused=false;
    timer=setInterval(()=>{if(!host.isConnected){stop();return}if(document.hidden)return;month++;if(month>=12){month=12;stop()}draw()},2700);draw();
  }
  function interact(el,keyboard){
    const o=el.dataset;let restore='';
    if('play' in o){play();restore='[data-play]'}
    else{
      stop();paused=false;
      if(o.to){onNavigate(o.to,{});return}
      if(o.piece){onNavigate('tree',{month:12,focus:o.piece});return}
      if(o.month&&kind!=='tree'&&kind!=='cover'){onNavigate('tree',{month:+o.month});return}
      if(o.month){month=+o.month;focus='';restore='.monthline [data-month="'+o.month+'"]'}
      if('node' in o){focus=focus===o.node?'':o.node;restore='[data-node="'+o.node+'"]'}
      if(o.team){team=+o.team;restore='[data-team="'+o.team+'"]'}
      if(o.target){goal=+o.target;restore='[data-target="'+goal+'"]'}
      if(o.base){early=o.base==='early';restore='[data-base="'+o.base+'"]'}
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
  return {destroy:stop,play,month(v){stop();paused=false;month=Math.min(12,Math.max(1,v));focus='';draw()},get monthNumber(){return month}};
}

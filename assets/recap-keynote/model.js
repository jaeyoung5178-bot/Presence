// Monthly drafts project workbook evidence; published copies stay frozen. Unknown is null.
export const chapters = [
  ['PERFORMANCE', '성과'], ['RECRUITING', '리쿠르팅'], ['TEAM QUALITY', '팀 퀄리티'],
  ['WINS', '잘한 점'], ['CHALLENGES', '개선 과제'], ['LEARNING PLAN', '러닝 플랜'],
  ['TEAM TREE', '팀 트리'], ['PROMOTION GOAL', '프로모션 골'], ['OVERVIEW', '전체 종합'],
];
export const views = [
  {id:'sales',c:0,title:'Sales & AVG'}, {id:'weekly',c:0,title:'Weekly Sales'},
  {id:'income',c:0,title:'Income & Reject'}, {id:'recruit',c:1,title:'Recruiting'},
  {id:'rank',c:1,title:'Recruiter Ranking'}, {id:'qc',c:2,title:'Quality Control'},
  {id:'wins',c:3,title:'Wins'}, {id:'challenges',c:4,title:'Challenges'},
  {id:'callback',c:5,title:'Callback'}, {id:'learning',c:5,title:'Learning'},
  {id:'ic',c:5,title:'IC Development'}, {id:'tree',c:6,title:'Team Tree'},
  {id:'promotion',c:7,title:'Promotion'}, {id:'overview',c:8,title:'Next Month'},
];

// Only label a rate as final after every eligible member has a count.
export function callbackFigures(summary) {
  const some=summary.filled>0,partial=some&&!summary.complete;
  return {
    label:partial?'입력 '+summary.filled+'/'+(summary.filled+summary.missing)+'명':'팀 합계',
    days:partial?summary.knownDays:summary.days,
    count:some?summary.knownSubmitted:null,
    rate:some?summary.knownRate:null,
    rateLabel:partial?'입력분 제출률':'전체 제출률'
  };
}

// Callback attendance follows the workbook calendar, independently of the payroll weeks.
// Registration can lag the first field. Only an actual, checked field record counts.
export function callbackFieldDates(state,month,people,sales=flatSales(state?.sales)) {
  if (!monthValid(month) || state?.sales==null) return null;
  const inMonth=sales.filter(row=>row.date.slice(0,7)===month && isField(row));
  return Object.fromEntries(people.map(person=>{
    const id=person.id||person.uid, uid=person.uid||id;
    const firstField=arr(state.users?.[uid]?.surveys).map(s=>dateOnly(s?.answers?.firstField)).find(Boolean);
    const since=firstField||dateOnly(person.join);
    const dates=new Set();
    for (const row of inMonth) {
      const who=row.uid||row.memberUid;
      if (who ? who!==uid : nk(row.name)!==nk(person.name)) continue;
      if (since && row.date<since) continue;
      dates.add(Number(row.date.slice(-2)));
    }
    return [id,[...dates].sort((a,b)=>a-b)];
  }));
}

export function callbackCalendarFor(state,month,roster,sales) {
  const dates=callbackFieldDates(state,month,roster,sales);
  const end=dateString(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)));
  return {month,start:month+'-01',end,available:dates!==null,
    days:Object.fromEntries(Object.entries(dates||{}).map(([id,list])=>[id,list.length]))};
}

// Walk the current reporting line, never the promotion plan. Keep LR subteams
// in the nearest TL-or-higher group and keep the original workbook data intact.
function callbackTeamFor(draft) {
  const source=arr(draft.currentTree).length?draft.currentTree:
    draft.treeSource?.status==='verified'?arr(draft.tree):[];
  const nodes=source.filter(n=>n.id&&!n.planned&&!n.removed&&!n.deleted);
  const byId=new Map(nodes.map(n=>[n.id,n]));
  const memberId=n=>n.sourceId||n.id;
  const byMember=new Map(nodes.map(n=>[memberId(n),n]));
  const members=new Map(arr(draft.members).map(m=>[m.id,m]));
  return r=>{
    let node=byMember.get(r.id)||byId.get(r.id);
    const seen=new Set();
    while(node&&!seen.has(node.id)){
      seen.add(node.id);
      if(/^(TL|AOP|OP|O|OWNER)$/i.test(String(node.role||'').trim())){
        const lead=members.get(memberId(node))||members.get(node.id);
        const name=String(lead?.team||'').trim()||node.name;
        return {key:'leader:'+node.id,name,leadId:lead?.id||memberId(node),leader:node.name};
      }
      node=byId.get(node.parent);
    }
    return {key:'team:'+r.team,name:r.team};
  };
}

// Keep the calendar-month denominator separate from payroll weeks. Missing
// submissions never count as zero. Only complete cohorts have a final rate.
export function callbackChecklist(draft) {
  const teamFor=callbackTeamFor(draft),groups=new Map();
  const rows=callbackGroups(draft).rows.filter(r=>r.days>0 || r.daySource==='manual' || r.submitted!=null);
  for (const row of rows) {
    const group=teamFor(row);
    if(!groups.has(group.key))groups.set(group.key,{...group,rows:[]});
    groups.get(group.key).rows.push(row);
    row.team=group.name;
  }
  const teams=[...groups.values()].map(({rows,...team})=>{
    const sameName=[...groups.values()].some(g=>g.key!==team.key&&g.name===team.name);
    if(sameName&&team.leader)team.name+=' · '+team.leader;
    rows.sort((a,b)=>Number(b.id===team.leadId)-Number(a.id===team.leadId));
    return {...team,...callbackAggregate(rows)};
  });
  const count=new Date(Date.UTC(Number(draft.month.slice(0,4)),Number(draft.month.slice(5)),0)).getUTCDate();
  return {...callbackAggregate(rows),teams,count,month:Number(draft.month.slice(5)),people:rows.filter(r=>r.days>0).length};
}

// November format: one table per column, up to three columns per slide.
// Distribute large teams evenly so the last table is never a lone eighth row.
export function callbackTeamPages({teams}) {
  const columns=[];
  for(const team of teams){
    const parts=Math.ceil(team.rows.length/7);
    for(let part=0;part<parts;part++){
      const at=i=>Math.ceil(team.rows.length*i/parts);
      const ids=team.rows.slice(at(part),at(part+1)).map(r=>r.id);
      columns.push([{key:team.key??team.name,name:team.name,part,parts,ids}]);
    }
  }
  const pages=[];
  for(let i=0;i<columns.length;i+=3)pages.push(columns.slice(i,i+3));
  return pages;
}

export function callbackTeamView(draft,part=0) {
  const summary=callbackChecklist(draft);
  const page=callbackTeamPages(summary)[part]||[];
  const teams=new Map(summary.teams.map(t=>[t.key,t]));
  const columns=page.map(col=>col.map(g=>{
    const team=teams.get(g.key);
    return {...team,part:g.part,parts:g.parts,rows:team.rows.filter(row=>g.ids.includes(row.id))};
  }));
  return {...summary,columns};
}
export const id = () => globalThis.crypto?.randomUUID?.() || `r${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
export const clone = value => value === undefined ? undefined : JSON.parse(JSON.stringify(value));
export function leaderLabel(draft){const leader=String(draft.leader||'임재영');return /\b(IC|LR|TL|AOP|OP|O|OWNER)$/.test(leader)?leader:leader+' '+((draft.members||[]).find(m=>m.name===leader)?.role||'AOP');}
export const nk = value => String(value ?? '').replace(/[.#$\/\[\]\s]/g, '_');
export function num(value) {
  if (value == null || typeof value === 'boolean' || (typeof value === 'string' && !value.trim())) return null;
  if (typeof value !== 'string' && typeof value !== 'number') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
export const sum = (values = [], mapper = x => x) => values.reduce((n, x, i) => n + (num(mapper(x, i)) ?? 0), 0);
export const fmt = value => num(value) == null ? '—' : num(value).toLocaleString('ko-KR', {maximumFractionDigits:2});
export const money = value => num(value) == null ? '—' : `₩${Math.round(num(value)).toLocaleString('ko-KR')}`;
export const pct = value => num(value) == null ? '—' : `${num(value).toFixed(1)}%`;
export const ratio = (a, b) => num(a) == null || !(num(b) > 0) ? null : num(a) / num(b) * 100;
const avg = (a, b) => num(a) == null || !(num(b) > 0) ? null : num(a) / num(b);
const arr = value => Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : [];
const dateString = d => d.toISOString().slice(0, 10);
const monthValid = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ''));
const dateOnly = value => {
  const s = String(value ?? '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  const d = new Date(`${s}T00:00:00Z`);
  return Number.isFinite(+d) && dateString(d) === s ? s : '';
};
const totalKnown = values => values.length && values.every(v => num(v) != null) ? sum(values) : null;
const rejectKeys = ['cl', 'sw', 'clResub', 'swResub'];
const rejectRow = row => {
  if (!row || typeof row !== 'object') return null;
  const blank=value=>value==null||typeof value==='string'&&!value.trim();
  const cl=num(row.cl ?? row.rejectCLCount ?? row.clReject ?? row.reject),sw=num(row.sw ?? row.rejectSWCount ?? row.swReject);
  const rawTotal=cl!=null&&sw!=null?cl+sw:num(row.rawTotal);
  // Canonical or normalized totals remain authoritative, including explicit zero.
  const single = num(row.resubmitCount),normalized=num(row.resubTotal);
  const authoritative=single!=null&&single>=0?single:normalized!=null&&normalized>=0?normalized:null;
  if(authoritative!=null)return {cl,sw,clResub:null,swResub:null,...(rawTotal!=null?{rawTotal}:{}),resubTotal:authoritative};
  const rawCL=row.clResub ?? row.resubmitCLCount ?? row.resub,rawSW=row.swResub ?? row.resubmitSWCount;
  const typedPresent=num(rawCL)!=null||num(rawSW)!=null;
  // Business rule: blank resub fields mean zero only on an existing raw-reject record.
  // A whole missing week or invalid nonblank input stays unknown.
  const allowBlank=rawTotal!=null&&rawTotal>=0&&(blank(row.resubmitCount)&&blank(row.resubTotal)||typedPresent);
  return {cl,sw,clResub:blank(rawCL)&&allowBlank?0:num(rawCL),swResub:blank(rawSW)&&allowBlank?0:num(rawSW),
    // Preserve the original shape of split records. rejectTotals derives the total from cl and sw.
    ...(num(row.rawTotal)!=null?{rawTotal}:{})};
};
const rejectTotals = source => {
  const row=rejectRow(source);
  return {raw:row && num(row.cl)!=null && num(row.sw)!=null ? num(row.cl)+num(row.sw) : num(row?.rawTotal),
    resub:row && num(row.clResub)!=null && num(row.swResub)!=null ? num(row.clResub)+num(row.swResub) : num(row?.resubTotal)};
};

export function monthShift(month, n) {
  if (!monthValid(month)) throw new Error('올바른 월을 선택해 주세요.');
  const [y, m] = month.split('-').map(Number);
  return dateString(new Date(Date.UTC(y, m - 1 + n, 1))).slice(0, 7);
}
export function schedule(month) {
  if (!monthValid(month)) throw new Error('올바른 월을 선택해 주세요.');
  const [y, m] = month.split('-').map(Number), weeks = [];
  for (let d = new Date(Date.UTC(y, m - 1, 1)); d.getUTCMonth() === m - 1; d.setUTCDate(d.getUTCDate() + 1)) {
    if (d.getUTCDay() !== 5) continue;
    const shift = n => dateString(new Date(+d + n * 86400000));
    weeks.push({pay:shift(0), we:shift(-5), start:shift(-11), end:shift(-5), label:`W${weeks.length + 1}`});
  }
  return weeks;
}

// Read-only source reconciliation. Saved monthly snapshots never pass through this helper.
export function mergeRecapFinancialSource(state, month, teams, scopedTeam = '') {
  const result = {...state,weeklyProfitRecaps:clone(state.weeklyProfitRecaps || {}),profitMonthlyBep:clone(state.profitMonthlyBep || {})};
  const pays = new Set(schedule(month).map(week => week.pay)), warnings = [], seen = new Map(), conflicts = new Set();
  for (const [teamKey,team] of Object.entries(teams || {})) {
    if (!['presence','fuse','youngwave'].includes(teamKey) || scopedTeam && scopedTeam !== teamKey) continue;
    for (const [pay,rows] of Object.entries(team?.weekly || {})) {
      if (!pays.has(pay)) continue;
      for (const [uid,record] of Object.entries(rows || {})) {
        const key = pay + '/' + uid;
        if (seen.has(key) && seen.get(key) !== teamKey || conflicts.has(key)) {
          conflicts.add(key);if (result.weeklyProfitRecaps[pay]) delete result.weeklyProfitRecaps[pay][uid];
          warnings.push(`${pay}: 한 계정의 canonical 리캡 팀이 중복되어 제외했습니다.`);continue;
        }
        if (!record || record.uid !== uid || record.payDate !== pay || record.teamKey !== teamKey) {
          warnings.push(`${pay}: canonical 리캡의 계정·급여일·팀이 일치하지 않아 제외했습니다.`);
          // An invalid canonical row must not expose an older legacy value as verified.
          if (result.weeklyProfitRecaps[pay]) delete result.weeklyProfitRecaps[pay][uid];
          continue;
        }
        result.weeklyProfitRecaps[pay] ||= {};
        seen.set(key,teamKey);
        result.weeklyProfitRecaps[pay][uid] = clone(record);
      }
    }
    for (const [uid,value] of Object.entries(team?.bep?.[month] || {})) {
      if (num(value) == null || num(value) < 0 || !team?.roster?.[uid]) continue;
      result.profitMonthlyBep[month] ||= {};
      result.profitMonthlyBep[month][uid] = num(value);
    }
  }
  return {state:result,warnings:[...new Set(warnings)]};
}

export function preserveDraftSourceSnapshot(draft, fresh) {
  const marker = draft?.sourceNotes?.salesSnapshot;
  if (!marker) return null;
  const ids = marker.memberUids, members = arr(draft.members), expected = schedule(draft.month).map(w => w.pay);
  const fail = () => {throw new Error('첨부 확정 집계의 월·명단·주차를 확인해 주세요. 기존 내용은 유지됩니다.');};
  if (marker.confirmed !== true || marker.month !== draft.month || !String(marker.sourceFile || '').trim() || !Array.isArray(ids) || !ids.length || new Set(ids).size !== ids.length) fail();
  const memberIds = members.map(m => m.uid || m.id);
  if (members.length !== ids.length || new Set(memberIds).size !== ids.length || ids.some(uid => !memberIds.includes(uid))) fail();
  for (const weeks of [draft.weeks,fresh?.weeks]) if (!Array.isArray(weeks) || JSON.stringify(weeks.map(w => w.pay)) !== JSON.stringify(expected)) fail();
  return {members:clone(members),roster:clone(draft.roster || []),weeks:clone(draft.weeks)};
}

function byName(source, name) {
  const key = nk(name);
  return source?.[key] ?? source?.[name] ?? Object.entries(source || {}).find(([k]) => nk(k) === key)?.[1] ?? {};
}
export function inheritTeams(people = [], tree = people) {
  const nodes = new Map(arr(tree).map(node => [node.id,node]));
  return arr(people).map(person => {
    if (String(person.team || '').trim() || person.teamManual) return {...person};
    const seen = new Set([person.id]);
    let parent = nodes.get(person.parent), team = '';
    while (parent && !seen.has(parent.id)) {
      seen.add(parent.id);
      if (String(parent.team || '').trim()) {team = parent.team;break;}
      if (parent.teamManual) break;
      parent = nodes.get(parent.parent);
    }
    return {...person,team};
  });
}
export function rosterFrom(state = {}) {
  const map = new Map();
  const testNames = new Set(['testbot1','testbot2','testbot3','test1','test2','test3','테스터','테스트','tester']);
  const testName = value => {const text=String(value || '').toLowerCase().replace(/\s/g,'');return testNames.has(text)||/^(?:테스트|테스터|testbot|testaccount)/.test(text);};
  for (const [key, user] of Object.entries(state.users || {})) {
    if (!user?.name || user.status === 'pending') continue;
    const memberId = String(user.uid || key);
    map.set(nk(user.name), {id:memberId, uid:memberId, name:user.name, role:user.role || 'IC', status:user.status || '',
      test:user.test === true || testName(user.name) || testName(user.id)});
  }
  for (const [key, info] of Object.entries(state.memberInfo || {})) {
    if (!info || typeof info !== 'object') continue;
    const name = info.name || key, nameKey = nk(name);
    if (!map.has(nameKey)) map.set(nameKey, {id:`name_${nameKey}`, uid:'', name, role:info.role || 'IC', status:''});
  }
  const removed = new Set(arr(state.removedMembers).map(n => nk(typeof n === 'string' ? n : n?.name)));
  const roster = [...map.values()].filter(m => m.name !== '관리자' && !m.test && !testName(m.name)).map(m => {
    const info = byName(state.memberInfo, m.name), dossier = byName(state.dossier, m.name);
    return {...m, team:dossier.teamName || '', upline:dossier.upline || '',
      join:dateOnly(info.join || Object.values(state.users?.[m.uid]?.surveys || {}).map(row=>row?.answers?.firstField).find(Boolean) || info.registeredAt), left:dateOnly(info.left || info.leftAt),
      removed:removed.has(nk(m.name)) || ['retired','removed','inactive'].includes(m.status)};
  });
  const ids = new Map(roster.map(m => [nk(m.name), m.id]));
  return inheritTeams(roster.map(m => ({...m, parent:ids.get(nk(m.upline)) || ''}))).sort((a,b) =>
    (a.join || '9999').localeCompare(b.join || '9999') || a.name.localeCompare(b.name, 'ko'));
}

export function flatSales(raw) {
  const rows = [];
  for (const [outer, value] of Object.entries(raw || {})) {
    if (!value || typeof value !== 'object') continue;
    if (value.date || (outer.includes('|') && ('count' in value || value.name))) {
      const [date, name] = outer.split('|');
      rows.push({...value, date:dateOnly(value.date || date), name:value.name || name || ''});
    } else if (dateOnly(outer)) {
      for (const [inner, record] of Object.entries(value)) {
        if (record && typeof record === 'object') rows.push({...record, date:dateOnly(record.date || outer), name:record.name || inner.replace(/_/g, ' ')});
      }
    }
  }
  // A workbook cell is one person's daily record, even when an import includes both formats.
  const cells = new Map(),identities=new Map();
  for(const row of rows){const key=nk(row.name),uid=row.uid||row.memberUid;if(uid){if(!identities.has(key))identities.set(key,new Set());identities.get(key).add(uid);}}
  for (const row of rows) {
    if (!row.date || !row.name) continue;
    const uids=identities.get(nk(row.name)),uid=row.uid||row.memberUid;
    if(!uid&&uids?.size>1)throw new Error('동명이인의 세일즈 계정 정보를 확인해 주세요. 기존 기록은 유지됩니다.');
    const identity=uid||(uids?.size===1?[...uids][0]:nk(row.name));
    const key = `${identity}|${row.date}`, previous = cells.get(key);
    if (!previous || (num(row.updatedAt ?? row.t) ?? 0) >= (num(previous.updatedAt ?? previous.t) ?? 0)) cells.set(key, row);
  }
  return [...cells.values()].sort((a,b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'));
}
const isField = row => !row.cleared && !row.beforeFirstField && !row.na && !row.rally && !row.excluded && num(row.count) != null && (num(row.count) > 0 || row.checked === true);

// IC evidence is independent of monthly financial membership and editable ratings.
export function icEvidenceFrom(state = {}, people = []) {
  const sourceAt = num(state.sourceAt) || Date.now();
  const throughDate = dateString(new Date(sourceAt + 9 * 60 * 60 * 1000));
  const records = flatSales(state.sales).filter(row => isField(row) && row.date <= throughDate);
  return Object.fromEntries(arr(people).filter(person => person.id && !person.planned).map(person => {
    const info = byName(state.memberInfo,person.name), join = dateOnly(info.join || person.join);
    const firstFive = join ? records.filter(row => nk(row.name) === nk(person.name) && row.date >= join).slice(0,5).map(row => ({date:row.date,sales:num(row.count)})) : [];
    return [person.id,{name:person.name,join,firstFive,sourceAt,throughDate}];
  }));
}

// The editor records a pay basis for this recap only. Zero cancellations never imply hourly pay.
export function isHourly(draft, member) {
  const id = member?.uid || member?.id;
  const basis = id && draft?.payBasisById?.[id];
  if (basis === 'hourly' || basis === 'performance') return basis === 'hourly';
  // Older October recaps predate the per-month setting.
  return draft?.month === '2026-10' && member?.name === '박성은';
}

export function memberMetric(member = {}, draft = {}) {
  const hourly = isHourly(draft,member);
  const scores = arr(member.scores), incomes = arr(member.incomeWeeks), rejects = hourly ? [] : arr(member.rejectWeeks);
  const join = hourly && dateOnly(member.join);
  // Ignore a blank slot only if the entire field week was before the start date.
  const due = join ? incomes.filter((value,i) => {
    const week = draft.weeks?.[i], end = dateOnly(week?.end || week?.we);
    return num(value) != null || num(scores[i]) > 0 || !end || end >= join;
  }) : incomes;
  const sales = totalKnown(scores), days = num(member.days), income = incomes.length === scores.length ? totalKnown(due) : null;
  const counted = rejects.map(rejectTotals);
  const rejectComplete = counted.length > 0 && counted.length === scores.length && counted.every(r => r.raw != null && r.resub != null);
  const rawReject = rejectComplete ? sum(counted, r => r.raw) : null;
  const resub = rejectComplete ? sum(counted, r => r.resub) : null;
  const reject = rejectComplete ? Math.max(0, rawReject - resub) : null, rejectRate = ratio(reject, sales);
  const bond = num(member.bond), bep = num(member.bep);
  return {sales, total:sales, days, avg:avg(sales,days), income, knownIncome:sum(incomes), hourly,
    incomeComplete:income != null,
    knownIncomeWeeks:incomes.filter(v => num(v) != null).length, rejectComplete, rawReject, resub,
    reject, rejectRate, rate:rejectRate, raw:rawReject, alert:rejectRate != null && rejectRate > 35,
    bond, bep, bepGap:income != null && bep != null ? income - bep : null,
    bepRate:ratio(income,bep), bepMet:income != null && bep > 0 ? income >= bep : null};
}

function callbackAggregate(rows) {
  const applicable = rows.filter(r => r.days > 0), missing = rows.filter(r => r.days == null || r.days > 0 && r.submitted == null).length;
  const days = sum(rows, r => r.days), knownSubmitted = sum(rows, r => r.submitted);
  const knownDays=sum(applicable.filter(r=>r.submitted!=null),r=>r.days);
  return {rows, members:rows, days, submitted:missing ? null : knownSubmitted, knownSubmitted,filled:applicable.filter(r=>r.submitted!=null).length,
    rate:missing ? null : ratio(knownSubmitted, days), missing, complete:missing === 0,
    knownDays,knownRate:ratio(knownSubmitted,knownDays)};
}
export function callbackDays(draft, member) {
  const manual=num(draft?.callbackDays?.[member.id]);
  if(manual!=null)return manual;
  return draft?.callbackCalendar?.available===true?num(draft.callbackCalendar.days?.[member.id]):null;
}
export function callbackMembers(draft = {}){
  const performanceIds=new Set(performanceMembers(draft).map(member=>member.id));
  const monthEnd=monthValid(draft.month)?dateString(new Date(Date.UTC(Number(draft.month.slice(0,4)),Number(draft.month.slice(5)),0))):'';
  return arr(draft.members).filter(member=>!isPresentationExcluded(draft,member)&&(!dateOnly(member.join)||!monthEnd||dateOnly(member.join)<=monthEnd)&&(performanceIds.has(member.id)||callbackDays(draft,member)>0||num(draft.callbackDays?.[member.id])!=null||num(draft.callbacks?.[member.id])!=null));
}
export function callbackDaySource(draft,member){
  return num(draft?.callbackDays?.[member.id])!=null?'manual':draft?.callbackCalendar?.available===true&&num(draft.callbackCalendar.days?.[member.id])!=null?'automatic':'unknown';
}
export function callbackCalendarRange(draft){
  if(!monthValid(draft?.month))return '';
  return draft.month+'-01 ~ '+dateString(new Date(Date.UTC(Number(draft.month.slice(0,4)),Number(draft.month.slice(5)),0)));
}

export function recruitingShowupRanks(rows) {
  const sorted=arr(rows).filter(r=>(r.booking??r.booked)>=5&&num(r.showup)!=null).sort((a,b)=>b.showup*(a.booking??a.booked)-a.showup*(b.booking??b.booked));
  return sorted.slice(0,5).map((row,i)=>({...row,rank:sorted.findIndex(other=>other.showup*(row.booking??row.booked)===row.showup*(other.booking??other.booked))+1}));
}
export function callbackGroups(draft = {}) {
  const people = callbackMembers(draft);
  const rows = people.map(m => {
    const submitted = num(draft.callbacks?.[m.id]), days = callbackDays(draft,m);
    return {id:m.id, name:m.name, team:m.team || '미지정', days, submitted,daySource:callbackDaySource(draft,m),
      rate:ratio(submitted,days), missing:days == null || days > 0 && submitted == null};
  });
  const names = [...new Set(rows.map(r => r.team))];
  return {...callbackAggregate(rows), teams:names.map(name => ({name,...callbackAggregate(rows.filter(r => r.team === name))}))};
}
// Presentation scope never deletes the underlying workbook or recruiting/In-Out evidence.
export function isPresentationExcluded(draft = {}, person = {}) {
  const uid=String(person.memberId||person.uid||person.id||''),name=nk(person.name||'');
  const scope=draft.sourceNotes?.presentation||{},knownPeople=[...arr(draft.lifecycle),...arr(draft.roster),...arr(draft.currentRoster),...arr(draft.members)];
  const knownIdentity=uid&&knownPeople.some(row=>String(row.memberId||row.uid||row.id||'')===uid);
  if(arr(scope.excludedMemberUids).some(value=>String(value)===uid)||(!knownIdentity||uid.startsWith('name_'))&&name&&arr(scope.excludedNames).some(value=>nk(value)===name))return true;
  const asOf=[dateOnly(scope.asOf),dateString(new Date((num(draft.sourceAt)||Date.now())+9*60*60*1000)),dateString(new Date(Date.now()+9*60*60*1000))].filter(Boolean).sort().at(-1);
  const people=[person,...knownPeople];
  return people.some(row=>{
    const identity=String(row.memberId||row.uid||row.id||'');
    if(!(uid&&identity===uid||(!knownIdentity||uid.startsWith('name_')||!identity||identity.startsWith('name_'))&&name&&nk(row.name)===name))return false;
    return row.removed===true||['retired','removed','inactive','left','quit'].includes(String(row.status||'').toLowerCase())||!!(dateOnly(row.left||row.leftAt)&&dateOnly(row.left||row.leftAt)<=asOf);
  });
}
export function performanceMembers(draft = {}) {
  return arr(draft.members).filter(member=>!isPresentationExcluded(draft,member)&&(num(member.days)>0||sum(arr(member.scores))>0||arr(member.incomeWeeks).some(value=>num(value)!=null)||arr(member.rejectWeeks).some(row=>rejectTotals(row).raw!=null||rejectTotals(row).resub!=null)));
}

export function reportEvents(draft = {}) {
  return arr(draft.events).filter(event=>{const date=dateOnly(event.date);if(date)return date.slice(0,7)===draft.month;const start=dateOnly(event.dateRange?.start),end=dateOnly(event.dateRange?.end);return !!(start&&end&&start.slice(0,7)===draft.month&&end.slice(0,7)===draft.month);});
}
// Remove presentation-only attribution clauses without changing source evidence or counts.
export function cleanRecruitingCaption(value){
  const attribution=/^(?:외부\s*리쿠르터\s*[\d,]+\s*명|귀속\s*(?:확인\s*중|미확정)\s*[\d,]+\s*명|담당\s*확인\s*[\d,]+\s*명|(?:담당\s*)?미확인\s*[\d,]+\s*명)$/;
  return String(value??'').split(/\s*·\s*/).map(part=>part.trim()).filter(part=>part&&!attribution.test(part)).map(part=>/^담당\s*확인\s*합계$/.test(part)?'기록 합계':part).join(' · ');
}

export function reportRecruiting(draft = {}) {
  const summary=recruitingSummary(draft.recruiting,draft.month),rows=summary.rows.filter(person=>!isPresentationExcluded(draft,person));
  // A monthly first-field cohort is historical evidence, including people who later left.
  // Current performance and recruiter rows continue to use the active presentation scope.
  const cohort=summary.firstFieldCohort?clone(summary.firstFieldCohort):null;
  return {...summary,rows,firstFieldCohort:cohort,knownStarter:sum(rows,row=>row.starter),individualScope:'재직 팀원'};
}

export function totals(draft = {}) {
  const members = performanceMembers(draft), metrics = members.map(m => memberMetric(m,draft));
  const eligible = metrics.filter(row => !row.hourly);
  const all = (key,rows = metrics) => totalKnown(rows.map(m => m[key]));
  const sales = all('sales'), days = all('days'), rawReject = all('rawReject',eligible), resub = all('resub',eligible);
  const rejectSales = all('sales',eligible);
  const reject = rawReject == null || resub == null ? null : Math.max(0, rawReject - resub);
  const rejectRate = ratio(reject, rejectSales), income = all('income'), bep = all('bep');
  return {count:members.length, sales, total:sales, days, avg:avg(sales, days), income, rejectSales, hourlyCount:metrics.length-eligible.length,
    knownIncome:sum(metrics,m => m.knownIncome), incomeComplete:metrics.length > 0 && metrics.every(m => m.incomeComplete),
    rawReject, raw:rawReject, resub, reject, rejectRate, rate:rejectRate, alert:rejectRate != null && rejectRate > 35,
    rejectComplete:eligible.length > 0 && eligible.every(m => m.rejectComplete), bond:all('bond'), bep,
    bepGap:income != null && bep != null ? income - bep : null, bepRate:ratio(income,bep),
    weekly:arr(draft.weeks).map((_,i) => totalKnown(members.map(m => m.scores?.[i]))),
    weeks:arr(draft.weeks).map((_,i) => totalKnown(members.map(m => m.scores?.[i]))),
    alerts:members.filter((_,i) => metrics[i].alert),
    recruiting:reportRecruiting(draft), callback:callbackGroups(draft)};
}

// Optional history is supplied by the private monthly snapshot. Current values
// always come from the same member totals used elsewhere in this recap.
export function financialMemberMetric(draft,member) {
  const strict = memberMetric(member,draft);
  if (strict.hourly) return {...strict, rejectComplete:null, rejectSales:null, partialReject:false, rejectCoverage:{entered:0,expected:0}};
  if (draft?.sourceNotes?.financialScope?.showKnown !== true) return strict;
  const entered = arr(member.rejectWeeks).map((row,i)=>({...rejectTotals(row),sales:num(member.scores?.[i])})).filter(row => row.raw != null && row.resub != null);
  const rejectSales = entered.length ? sum(entered,row=>row.sales) : null;
  const rawReject = strict.rawReject ?? (entered.length ? sum(entered,row => row.raw) : null);
  const resub = strict.resub ?? (entered.length ? sum(entered,row => row.resub) : null);
  const reject = rawReject == null || resub == null ? null : Math.max(0,rawReject-resub);
  return {...strict,income:strict.income ?? (strict.knownIncomeWeeks ? strict.knownIncome : null),
    rawReject,raw:rawReject,resub,reject,rejectSales,rejectRate:ratio(reject,rejectSales),rate:ratio(reject,rejectSales),alert:ratio(reject,rejectSales)>35,
    partialReject:!strict.rejectComplete,rejectCoverage:{entered:entered.length,expected:arr(member.scores).length}};
}

export function compactFinancialTables(draft) {
  return draft?.sourceNotes?.financialScope?.compactTables === true;
}

export function financialScopeNote(draft) {
  const scope = draft?.sourceNotes?.financialScope;
  if (!scope || num(scope.sourceAllSales) == null || num(scope.sourceAllDays) == null) return '';
  const current=Array.isArray(draft.members)?totals(draft):null;
  const excluded = (current?performanceMembers(draft).filter(member=>(num(member.days)>0||sum(arr(member.scores))>0)&&!arr(member.incomeWeeks).some(value=>num(value)!=null)&&!arr(member.rejectWeeks).some(row=>rejectTotals(row).raw!=null)).map(member=>({name:member.name,sales:sum(arr(member.scores)),days:member.days})):arr(scope.additionalFieldRecords || scope.excludedFieldRecords)).filter(row => row?.name && num(row.sales) != null && num(row.days) != null&&!isPresentationExcluded(draft,row));
  return `전체 필드 ${fmt(current?current.sales:scope.sourceAllSales)}건 / ${fmt(current?current.days:scope.sourceAllDays)}일` +
    (excluded.length ? ' · 정산 미확인 필드: ' + excluded.map(row => `${row.name} ${fmt(row.sales)}건/${fmt(row.days)}일`).join(' · ') : '');
}

export function financialTotals(draft = {}) {
  const strict = totals(draft);
  if (draft.sourceNotes?.financialScope?.showKnown !== true) return strict;
  const members=performanceMembers(draft),metrics = members.map(member => financialMemberMetric(draft,member));
  const known = key => metrics.some(row => num(row[key]) != null) ? sum(metrics,row => row[key]) : null;
  const rawReject = known('rawReject'),resub = known('resub'),rejectSales=known('rejectSales');
  const reject = rawReject == null || resub == null ? null : Math.max(0,rawReject-resub);
  const knownIds=new Set(draft.liveSource?[]:arr(draft.sourceNotes?.financialScope?.knownMemberUids));
  const coverageMetrics=metrics.filter((row,i)=>!row.hourly && (knownIds.size?knownIds.has(members[i].uid||members[i].id):row.rejectCoverage.entered>0));
  return {...strict,income:known('income'),rawReject,raw:rawReject,resub,reject,rejectSales,rejectRate:ratio(reject,rejectSales),rate:ratio(reject,rejectSales),
    partialReject:strict.hourlyCount < members.length && !strict.rejectComplete,rejectCoverage:{entered:sum(coverageMetrics,row => row.rejectCoverage.entered),expected:sum(coverageMetrics,row => row.rejectCoverage.expected)}};
}

// Tenure is measured at the selected recap's final field day, using calendar months.
const calendarDate = value => {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value||''))return null;
  const parsed=new Date(value+'T00:00:00Z');
  return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===value?value:null;
};
function calendarMonthsAfter(value,count){
  const date=new Date(value+'T00:00:00Z'),day=date.getUTCDate();
  date.setUTCDate(1);date.setUTCMonth(date.getUTCMonth()+count);
  const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();
  date.setUTCDate(Math.min(day,last));return date.toISOString().slice(0,10);
}
export function rejectionTrendGroups(draft,people=[]){
  const fieldEnds=arr(draft.weeks).map(week=>calendarDate(week.end)).filter(Boolean).sort();
  const asOf=fieldEnds.at(-1)||(monthValid(draft.month)?new Date(Date.UTC(Number(draft.month.slice(0,4)),Number(draft.month.slice(5)),0)).toISOString().slice(0,10):null);
  const definitions=[['experienced','4개월 이상'],['developing','4개월 미만'],['unknown','근무 시작일 확인 필요']];
  const groups=definitions.map(([id,label])=>({id,label,people:[]}));
  for(const person of people){
    const join=calendarDate(person.join),key=!join||!asOf||join>asOf?'unknown':calendarMonthsAfter(join,4)<=asOf?'experienced':'developing';
    groups.find(group=>group.id===key).people.push(person);
  }
  for(const group of groups){
    group.people.sort((a,b)=>(calendarDate(a.join)||'9999').localeCompare(calendarDate(b.join)||'9999')||a.name.localeCompare(b.name,'ko'));
    const eligible=group.people.filter(person=>num(person.combined?.rate)!=null);
    const extreme=which=>{if(!eligible.length)return [];const target=Math[which](...eligible.map(person=>person.combined.rate));return eligible.filter(person=>Math.abs(person.combined.rate-target)<1e-9);};
    group.highest=extreme('max');group.lowest=extreme('min');
  }
  return {asOf,groups:groups.filter(group=>group.id!=='unknown'||group.people.length),maximum:Math.max(120,Math.ceil(Math.max(0,...people.flatMap(person=>person.months.map(row=>row.rate??0)))/20)*20)};
}


// End labels use the last observed monthly point; badge extrema use period totals.
export function rejectionTrendEndLabels(people=[],maximum=120){
  const ends=people.flatMap(person=>{const index=person.months.findLastIndex(row=>num(row.rate)!=null);if(index<0)return [];const row=person.months[index];return [{person,row,index,point:1-row.rate/Math.max(1,maximum)}];}).sort((a,b)=>a.point-b.point||String(a.person.id).localeCompare(String(b.person.id)));
  const gap=Math.min(.14,1/Math.max(1,ends.length-1));
  ends.forEach((end,i)=>{end.label=Math.max(end.point,i?ends[i-1].label+gap:0);});
  if(ends.length&&ends.at(-1).label>1){ends.at(-1).label=1;for(let i=ends.length-2;i>=0;i--)ends[i].label=Math.min(ends[i].label,ends[i+1].label-gap);}
  return ends;
}

export function rejectionPersonColor(value){
  // A fixed seed and categorical slots keep identities stable when the cohort changes.
  const palette=['1F64B5','B85C0B','22833C','BF3434','8552AD','815B40','087C8C','BA4792','626B73','6B751E'];
  let hash=(2166136261^4750)>>>0;for(const char of String(value))hash=Math.imul(hash^char.charCodeAt(0),16777619);
  hash^=hash>>>16;hash=Math.imul(hash,2246822507);hash^=hash>>>13;hash=Math.imul(hash,3266489909);hash=(hash^(hash>>>16))>>>0;
  const base=palette[hash%palette.length],delta=((hash>>>8)%13)-6;
  return base.match(/../g).map(channel=>Math.max(0,Math.min(255,parseInt(channel,16)+delta)).toString(16).padStart(2,'0')).join('').toUpperCase();
}

export function rejectionTrend(draft = {}) {
  const history = draft.rejectionTrend?.history;
  if (!monthValid(draft.month) || !Array.isArray(history) || history.length !== 2) return null;
  const prior = [monthShift(draft.month,-2),monthShift(draft.month,-1)];
  const rows = [];
  for (const [i,entry] of history.entries()) {
    if (!entry || entry.month !== prior[i]) return null;
    const values = ['sales','rawReject','resub'].map(key => num(entry[key]));
    if (values.some(value => value == null || !Number.isInteger(value) || value < 0)) return null;
    let [sales,rawReject,resub] = values;
    if(Array.isArray(entry.members)&&entry.members.some(member=>isPresentationExcluded(draft,member))){const known=entry.members.filter(member=>!isPresentationExcluded(draft,member)&&['sales','rawReject','resub'].every(key=>num(member[key])!=null));sales=sum(known,row=>row.sales);rawReject=sum(known,row=>row.rawReject);resub=sum(known,row=>row.resub);}
    const netReject = Math.max(0,rawReject-resub);
    rows.push({month:entry.month,sales,rawReject,resub,netReject,rate:ratio(netReject,sales)});
  }
  const personal = history.some(entry => entry.members != null);
  if (personal && history.some(entry => !Array.isArray(entry.members) || entry.members.some((member,i,list) => {
    if (!member?.id || !member.name || list.findIndex(row => row.id === member.id) !== i) return true;
    const values = ['sales','rawReject','resub'].map(key => num(member[key]));
    return !values.every(value => value == null) && values.some(value => value == null || !Number.isInteger(value) || value < 0);
  }))) return null;
  const current = financialTotals(draft);
  rows.push({month:draft.month,sales:current.rejectSales,rawReject:current.rawReject,resub:current.resub,
    netReject:current.reject,rate:current.rejectRate,partial:current.partialReject === true});
  const combined = Object.fromEntries(['sales','rawReject','resub','netReject'].map(key => [key,totalKnown(rows.map(row => row[key]))]));
  combined.rate = ratio(combined.netReject,combined.sales);
  combined.partial = rows.some(row => row.partial);
  const colors = ['245AFF','C93232','237E63','B06A00','7849B8','008DA6','BB4D83','576478','A34E22','687C1B','2A6F97','A336A1'];
  const union = new Map();
  if (personal) for (const entry of history) for (const member of entry.members) union.set(member.id,{id:member.id,name:member.name});
  for (const member of arr(draft.members)) if(!personal || union.has(member.id) || financialMemberMetric(draft,member).reject != null) union.set(member.id,member);
  const colorById = new Map([...union.keys()].map(id=>[id,rejectionPersonColor(id)]));
  const people = personal ? [...union.values()].filter(member=>!isPresentationExcluded(draft,member)).sort((a,b) => String(a.id).localeCompare(String(b.id))).map(member => {
    const months = history.map(entry => {
      const saved = entry.members.find(row => row.id === member.id);
      if (!saved || num(saved.sales) == null) return {month:entry.month,sales:null,netReject:null,rate:null};
      const netReject = Math.max(0,num(saved.rawReject)-num(saved.resub));
      return {month:entry.month,sales:num(saved.sales),netReject,rate:ratio(netReject,num(saved.sales))};
    });
    const currentMember = arr(draft.members).find(row => row.id === member.id);
    const current = currentMember ? financialMemberMetric(draft,currentMember) : null;
    months.push({month:draft.month,sales:current?.hourly ? null : current?.rejectSales ?? current?.sales ?? null,netReject:current?.reject ?? null,rate:current?.rejectRate ?? null,partial:current?.partialReject === true});
    const known = months.filter(row => row.sales != null && row.netReject != null);
    const sales = known.length ? sum(known,row => row.sales) : null,netReject = known.length ? sum(known,row => row.netReject) : null;
    return {id:member.id,name:member.name,join:calendarDate(member.join)||calendarDate(arr(draft.roster).find(row=>(row.id||row.uid)===member.id)?.join)||null,color:colorById.get(member.id),months,combined:{sales,netReject,rate:ratio(netReject,sales),knownMonths:known.length,partial:months.some(row => row.partial || row.sales != null && row.netReject == null)}};
  }).filter(person=>person.months.some(row=>row.rate!=null)) : [];
  return {rows,combined,people,...rejectionTrendGroups(draft,people)};
}

// A PR start is a first training date. Interview bookings and first field
// attendance use their own dates and must never be inferred from this list.
const personName = /^[\p{L}·.'-]{1,30}$/u;
function validTrainingDay(month,date) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date.slice(0,7)!==month) return false;
  const d=new Date(date+'T00:00:00Z');
  return !isNaN(d.valueOf()) && d.toISOString().slice(0,10)===date;
}
export function parseTrainingList(draft, text) {
  const month=draft.month, rows=[], people=new Map();
  const leaders=new Set([...arr(draft.roster),...arr(draft.members)].filter(p=>p.role && p.role!=='IC').map(p=>p.name));
  for (const [i,line] of String(text).split(/\r?\n/).entries()) {
    if (!line.trim()) continue;
    const [day,name,leader,...rest]=line.trim().split(/\s+/);
    const mark=rest.at(-1)==='잔류' ? rest.pop() : '';
    const field=rest[0], firstField=field&&/^\d{1,2}$/.test(field)?month+'-'+field.padStart(2,'0'):field;
    const date=/^\d{1,2}$/.test(day) ? month+'-'+day.padStart(2,'0') : day;
    if (rest.length>1 || (field && (!validTrainingDay(month,firstField) || firstField<date)) || !name || !leader || !validTrainingDay(month,date) || !personName.test(name) || !personName.test(leader))
      throw new Error((i+1)+'번째 줄을 확인해 주세요. 교육일, 신입 이름, 상위리더, 첫 필드일 순으로 확인해 주세요.');
    if (!leaders.has(leader)) throw new Error((i+1)+'번째 줄의 상위리더를 이달 팀 명단에서 찾을 수 없어요.');
    const prior=people.get(name);
    if (prior && (prior.date!==date || prior.leader!==leader || (firstField && prior.firstField && prior.firstField!==firstField))) throw new Error((i+1)+'번째 줄에 같은 이름의 교육일이나 상위리더가 달라요.');
    if (prior && firstField) prior.firstField=firstField;
    if (prior && mark) prior.retained=true;
    if (!prior) {
      const existing=arr(draft.sourceNotes?.trainingStarters?.rows).find(r=>r?.name===name&&r.date===date&&r.leader===leader);
      const row={date,name,leader,kind:'PR',...(firstField?{firstField}:{}),...(mark?{retained:true}:existing?.retained===false?{retained:false}:{})};
      people.set(name,row);rows.push(row);
    }
  }
  if (!rows.length) throw new Error('확인된 PR 스타터를 한 명 이상 입력해 주세요.');
  const prior=(trainingReport(draft)?.priorFields||[]).filter(row=>!people.has(row.name));
  return {month,rows:rows.sort((a,b)=>a.date.localeCompare(b.date)),...(prior.length?{priorFields:clone(prior)}:{})};
}
export function trainingMovement(draft) {
  const events=reportEvents(draft);
  const start=num(draft.qc?.startCount);
  const ordered=[...events].sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  const person=e=>({name:e.name,date:e.date,detail:[e.reason,e.action,e.owner].filter(Boolean).join(' · ')});
  const ins=ordered.filter(e=>e.type==='In').map(person);
  const outs=ordered.filter(e=>!['In','Retain'].includes(e.type)).map(person);
  const report=trainingReport(draft);
  if(report?.closed){
    // Count the resolved starter cohort once, even when payroll already contains an In or Out.
    const enrolled=new Set(report.starters.map(row=>row.name));
    const separate=rows=>[...new Map(rows.filter(r=>!enrolled.has(r.name)).map(r=>[r.name,r])).values()];
    const prior=new Map(report.priorFields.map(f=>[f.name,f]));
    const otherIns=separate(ins).map(row=>prior.has(row.name)?{...row,firstField:prior.get(row.name).firstField}:row);
    const otherOuts=separate(outs);
    const joined=[...report.starters.map(({name,leader})=>({name,leader})),...otherIns];
    const exits=report.starters.filter(row=>!row.retained).map(({name,leader})=>({name,leader}));
    const stays=report.starters.filter(row=>row.retained).map(({name,leader})=>({name,leader}));
    const departed=[...exits,...otherOuts.map(({name})=>({name}))];
    const byLeader=report.leaders.map(g=>{
      const members=report.starters.filter(row=>row.leader===g.leader);
      const retained=members.filter(row=>row.retained).length;
      return {leader:g.leader,total:members.length,first:members.filter(row=>row.firstField).length,
        retained,left:members.length-retained};
    });
    return {start,ins:joined,outs:departed,otherIns,otherOuts,exits,stays,byLeader,closed:true,
      end:start==null?null:start+joined.length-departed.length};
  }
  return {start,ins,outs,end:start==null?null:start+ins.length-outs.length};
}


// December's imported recap predates structured comparison fields. Only use
// signed changes and rates when the note agrees with the current ledger.
// Unrecognised or revised notes stay verbatim in both viewers.
export function salesComparison(draft) {
  const parts=String(draft.notes?.sales||'').trim().split(/\n\s*\n/).map(s=>s.trim());
  if(![3,4].includes(parts.length) || !draft.month?.endsWith('-12'))return null;
  const t=financialTotals(draft),[period,monthly,weekly,ask=""]=parts;
  const m=monthly.match(/^(\d+)명이 필드 (\d+)일 동안 (\d+)건을 만들었어요\. 하루 평균은 ([\d.]+)건입니다\. 11월보다 (\d+)일 더 뛰었고 실적은 (\d+)건 줄었어요\.$/) ||
    monthly.match(/^(\d+)명이 필드 (\d+)일 동안 (\d+)건을 기록함\. 하루 평균 ([\d.]+)건\. 11월보다 필드 (\d+)일 증가, 세일즈 (\d+)건 감소\.$/);
  const w=weekly.match(/^주별 실적은 (\d+)건, (\d+)건, (\d+)건, (\d+)건이에요\. 마지막 주에 필드가 (\d+)일 줄었지만 하루 평균은 ([\d.]+)건에서 ([\d.]+)건으로 올랐어요\.$/) ||
    weekly.match(/^주별 실적은 (\d+)건, (\d+)건, (\d+)건, (\d+)건임\. 마지막 주 필드가 (\d+)일 줄었으나 하루 평균은 ([\d.]+)건에서 ([\d.]+)건으로 상승함\.$/);
  if(!m||!w||t.count!==+m[1]||t.days!==+m[2]||t.sales!==+m[3]||Number(t.avg?.toFixed(2))!==+m[4]||
     t.weekly?.length!==4||!t.weekly.every((v,i)=>v===+w[i+1]))return null;
  const days=t.days-Number(m[5]),sales=t.sales+Number(m[6]);
  if(days<=0||t.weekly[3]>=t.weekly[2]||!(+w[6]<+w[7]))return null;
  return {period,ask,prior:{days,sales,avg:sales/days},now:{days:t.days,sales:t.sales,avg:t.avg},
    weekly:t.weekly,dayDrop:+w[5],rates:[+w[6],+w[7]]};
}

// This function only operates on the private annual sequence, never on
// published snapshots, team exports or editable draft records.
// Evaluate productivity and losses with the workbook unit. Actual income is a separate paid amount.
export function closingProductivity(draft,t=financialTotals(draft)){
  const unit=num(draft?.sourceNotes?.presentation?.unitValue);
  if(!(unit>0)||!t.incomeComplete||!t.rejectComplete||!(t.rejectSales>0)||t.reject==null||t.reject<0||t.reject>t.rejectSales||t.sales<t.rejectSales||!(t.days>0))return null;
  return {unit,grossValue:t.sales*unit,performanceNet:t.rejectSales-t.reject,hourlySales:t.sales-t.rejectSales,
    loss:t.reject*unit,rate:ratio(t.reject,t.rejectSales),income:t.income};
}

// Older snapshots stored booking / show-up captions in the team field.
// Keep real team names and the unmodified source for recruiting and editing.
export function treeDisplayNodes(nodes) {
  return nodes.map(node=>/(?:부킹|쇼업|booking|show[ -]?up)/i.test(node.team||'')?{...node,team:''}:node);
}

function januaryTargets(draft) {
  const g=draft.goals||{}, p=draft.sourceNotes?.presentation;
  if(!p?.separateMaster||p.skipMonthlyGoals!==false||draft.month!=='2026-12'||!g.sales||!g.income||!g.headcount||g.reward)return null;
  const parts=t=>String(t||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
  const f=parts(g.focus),a=parts(g.actions),l=draft.learning||[];
  if(f.length!==3||a.length!==3||l.length!==2||!l[0].action||l[1].action||l.some(x=>x.result))return null;
  return [
    ['팀 생산성',fmt(g.income)+'원 초과',fmt(g.sales)+'건 이상  ·  '+f[0]],
    ['인원 목표',f[1],f[2]],
    ['리쿠르팅',a[0],a[1]],
    ['트레이닝',l[0].title,a[2]],
    ['현장 운영',l[0].action,l[1].title]
  ];
}
export function yearPresentation(draft,views){
  if(!views.some(v=>v.id==='annual')||!draft?.sourceNotes?.annualPlan)return views;
  const t=trainingReport(draft);
  if(!t)return views;
  const hasCallbacks=Object.values(draft.callbacks||{}).some(value=>num(value)!=null);
  const hasPlan=Object.values(draft.icPlans||{}).some(p=>p&&Object.values(p).some(value=>value!=null&&String(value).trim()));
  const g=draft.goals||{},hasGoals=['sales','income','avg','headcount','recruit'].some(key=>num(g[key])!=null);
  const januaryPlan=januaryTargets(draft);
  const hasLayout=v=>Object.keys(draft.layout?.[String(v.key||'').replace(/[.#$\/\[\]]/g,'_')]||{}).length>0;
  const review=salesComparison(draft);
  return views.flatMap(v=>{
    if(v.id==='learning'&&v.kind==='goals'&&draft.sourceNotes?.presentation?.skipMonthlyGoals)return [];
    if(hasLayout(v)&&!['wins','challenges','tree'].includes(v.id))return [v];
    if(v.id==='callback'&&!hasCallbacks&&!v.calendarCheck)return [];
    if(v.id==='ic'&&!hasPlan&&!v.items?.length)return [];
    if(v.id==='sales'&&v.kind==='note'&&review&&v.parts===1)return [{...v,comparison:review,noteTitle:'11월과 12월, 현장에서 달라진 점'}];
    if(v.id==='tree'&&v.kind==='current'&&v.parts===1&&Array.isArray(v.items)&&draft.currentTreeSource?.status==='reconciled'){
      const members=arr(draft.roster).filter(p=>p.status==='active'&&!p.removed&&!p.test);
      const count=v.items.filter(p=>p.role!=='IC').length-1,ic=(draft.currentTreeSource.privateNames?v.items:members).filter(p=>p.role==='IC').length;
      const roots=v.items.filter(p=>!p.parent),direct=roots.length===1?v.items.filter(p=>p.parent===roots[0].id&&p.role!=='IC').length:0;
      if(count>0&&direct>0&&members.length===count+1+ic&&members.length===trainingMovement(draft).end&&
        count===draft.sourceNotes.annualPlan.actual?.count&&direct===draft.sourceNotes.annualPlan.actual?.first)
        return [{...v,title:draft.layout?.[v.key]?.['1-0-1']?.t||Number(draft.month.slice(5))+'월 말 리더 '+count+'명 · 직속 '+direct+'명 포함',
          leaderScope:'리더 '+count+'명 + '+draft.sourceNotes.annualPlan.owner+' 1명 + IC '+ic+'명 = 전체 '+members.length+'명',
          items:treeDisplayNodes(v.items)}];
    }
    if(januaryPlan&&v.id==='learning'&&v.kind==='goals')return [{...v,title:'1월 목표 및 플랜',januaryPlan}];
    if(v.id==='overview'&&(!hasCallbacks||views.some(page=>page.calendarCheck))&&(januaryPlan||(!draft.learning?.length&&!hasGoals)))return [{...v,yearClose:true}];
    if(v.id==='learning'&&v.kind==='goals'&&!hasGoals&&!draft.learning?.length&&
       [g.focus,g.actions].every(text=>typeof text==='string'&&text.split(/\n+/).filter(s=>s.trim()).length===2))
      return [{...v,january:true,title:'1월에 먼저 할 일'}];
    if(v.id==='wins'||v.id==='challenges'){
      const win=v.id==='wins';
      const items=v.items.map(row=>{
        // Early interview matching covered two people. The larger, verified
        // PR cohort supersedes that count, while the November interview stands.
        if(!win||t.fields.length<=2||row.id!=='dec-win-1'||!/^이번 달 처음 필드에 나온 두 분 중 한 분은 /.test(row.win||''))return row;
        return {...row,win:row.win.replace(/^이번 달 처음 필드에 나온 두 분 중 한 분은 /,'12월 첫 필드에 함께한 한 분은 ')};
      });
      return [{...v,items,storyReview:true,title:win?Number(draft.month.slice(5))+'월, 우리가 잘한 일':draft.sourceNotes?.presentation?.separateMaster?'리더로서 마주한 세 가지':'다음에는 리더가 먼저'}];
    }
    return [v];
  });
}

export function trainingReport(draft) {
  const source=draft?.sourceNotes?.trainingStarters;
  if (!source || source.month!==draft.month) return null;
  const people=new Set(), groups=new Map(), days=new Map(), retained=[], fields=[];
  // The leader on the PR line is the starter's immediate leader. Never walk up another level.
  const starters=[];
  for (const row of arr(source.rows)) {
    if (row?.kind!=='PR' || !validTrainingDay(draft.month,row.date) ||
        typeof row.name!=='string' || typeof row.leader!=='string' ||
        !personName.test(row.name) || !personName.test(row.leader) || people.has(row.name)) continue;
    const {name,date,leader}=row;
    people.add(name);
    starters.push({name,leader,date,retained:row.retained,firstField:validTrainingDay(draft.month,row.firstField)&&row.firstField>=date?row.firstField:''});
    if (row.retained===true) retained.push(name);
    if (row.firstField && validTrainingDay(draft.month,row.firstField) && row.firstField>=date)
      fields.push({name,leader,trainingDate:date,date:row.firstField,elapsed:(Date.parse(row.firstField)-Date.parse(date))/86400000});
    if (!groups.has(leader)) groups.set(leader,{leader,count:0,byDay:{}});
    const group=groups.get(leader);
    group.count++;
    (group.byDay[date]??=[]).push(name);
    days.set(date,(days.get(date)||0)+1);
  }
  if (!people.size) return null;
  const leaders=[...groups.values()].sort((a,b)=>b.count-a.count);
  const dates=[...days.keys()].sort().map(date=>({
    date,label:Number(date.slice(5,7))+'월 '+Number(date.slice(8))+'일',count:days.get(date)
  }));
  starters.sort((a,b)=>a.date.localeCompare(b.date));
  const closed=starters.every(p=>typeof p.retained==='boolean');
  // Joining the field this month does not make a prior trainee a second PR starter.
  const seen=new Set(people),priorFields=[];
  for(const row of arr(source.priorFields)){
    if(!monthValid(row?.trainingMonth)||row.trainingMonth>=draft.month||
       !validTrainingDay(draft.month,row.firstField)||typeof row.name!=='string'||typeof row.leader!=='string'||
       !personName.test(row.name)||!personName.test(row.leader)||seen.has(row.name))continue;
    seen.add(row.name);
    priorFields.push({name:row.name,leader:row.leader,trainingMonth:row.trainingMonth,firstField:row.firstField});
  }
  return {total:people.size,leaders,dates,retained,starters,closed,priorFields,monthlyFieldCount:fields.length+priorFields.length,
    fields:fields.sort((a,b)=>a.date.localeCompare(b.date))};
}

// Rank each recruiter's own PRs only. Reporting lines are labels, not roll-ups.
export function trainingRanking(recruiting,report) {
  const byLeader=new Map(report.leaders.map(group=>[group.leader,group]));
  const source=new Map(arr(recruiting?.rows).map(row=>[row.name,row]));
  for (const name of byLeader.keys()) if (!source.has(name)) source.set(name,{name});
  const rows=[...source.values()].map(row=>{
    const group=byLeader.get(row.name);
    const starter=group?.count??0;
    return {...row,starter,starters:starter,
      fieldCount:report.fields.filter(f=>f.leader===row.name).length};
  }).sort((a,b)=>b.starter-a.starter || (b.showup??-1)-(a.showup??-1) || a.name.localeCompare(b.name,'ko'));
  for (const [i,row] of rows.entries()){
    const prev=rows[i-1];
    row.rank=prev?.starter===row.starter ? prev.rank : i+1;
    row.tied=row.rank!==i+1 || rows[i+1]?.starter===row.starter;
  }
  const awards=[];
  for (const [metric,title,key] of [['starter','스타터','recruitStarterTop'],['showup','쇼업','recruitTop']]){
    const value=Math.max(0,...rows.map(row=>row[metric]??0));
    if (!value) continue;
    const winners=rows.filter(row=>row[metric]===value);
    const badge=title+(winners.length>1?' 공동 1위':' 1위');
    awards.push({key,metric,badge,value,names:winners.map(row=>row.name)});
  }
  return {rows,awards};
}

export function recruitingSummary(input, month = '') {
  const rows = arr(Array.isArray(input) ? input : input?.rows).map(row => {
    const booking = num(row.booking ?? row.booked), showup = num(row.showup), starter = num(row.starter ?? row.starters);
    return {...row,booking,booked:booking,showup,starter,starters:starter,
      absent:booking != null && showup != null ? Math.max(0,booking - showup) : null,rate:ratio(showup,booking)};
  });
  const booking = totalKnown(rows.map(r => r.booking)), showup = totalKnown(rows.map(r => r.showup)), starter = totalKnown(rows.map(r => r.starter));
  const candidate = !Array.isArray(input) && input?.firstFieldCohort;
  const cohort = candidate && monthValid(candidate.month) && (!month || candidate.month === month) && Number.isInteger(candidate.count) && candidate.count >= 0 && candidate.conversion == null && (candidate.source == null || typeof candidate.source === 'string' && candidate.source.trim()) ? {...clone(candidate),conversion:null} : null;
  return {...(!Array.isArray(input) && input || {}),...(candidate ? {firstFieldCohort:cohort} : {}),...(cohort ? {knownStarter:sum(rows,r=>r.starter)} : {}),rows,booking,booked:booking,bookings:booking,showup,showups:showup,starter,starters:starter,
    absent:booking != null && showup != null ? Math.max(0,booking - showup) : null,rate:ratio(showup,booking),people:rows.length};
}

function recruitingFrom(state, month, roster) {
  const rows = roster.map(m => {
    const source = state.recruit?.[m.uid || m.id], record = source?.[month] || (source?.month === month ? source : null);
    if (!record) return null;
    const booking = num(record.bk_d), showup = num(record.su_d), starter = num(record.st_d);
    return {id:m.id,name:m.name,role:m.role,booking,booked:booking,showup,starter,starters:starter,bk_d:booking,su_d:showup,st_d:starter,
      absent:booking != null && showup != null ? Math.max(0, booking - showup) : null, rate:ratio(showup,booking)};
  }).filter(Boolean).sort((a,b) => (b.showup ?? -1) - (a.showup ?? -1) || (b.booking ?? -1) - (a.booking ?? -1));
  const booking = totalKnown(rows.map(r => r.booking)), showup = totalKnown(rows.map(r => r.showup)), starter = totalKnown(rows.map(r => r.starter));
  return {rows,booking,showup,starter,bookings:booking,showups:showup,starters:starter,
    absent:booking != null && showup != null ? Math.max(0,booking - showup) : null,
    rate:ratio(showup,booking),people:rows.length,missing:Math.max(0,roster.length - rows.length),source:'워크북 리쿠르팅 실적'};
}

export function buildLive(state = {}, month, saved = null) {
  const weeks = schedule(month), sourceRoster = rosterFrom(state), sales = flatSales(state.sales);
  const start = weeks[0].start, end = weeks.at(-1).end;
  const monthEnd = dateString(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)));
  const roster = saved?.version === 1 || Array.isArray(saved?.roster) ? clone(arr(saved.roster)) : sourceRoster.filter(m => {
    if (m.join && m.join > monthEnd) return false;
    const hasField = sales.some(r => (r.uid || r.memberUid ? (r.uid || r.memberUid) === (m.uid || m.id) : nk(r.name) === nk(m.name)) && r.date >= start && r.date <= end && (!m.join || r.date >= m.join) && isField(r));
    const joined = m.join && m.join >= `${month}-01` && m.join <= monthEnd;
    const departed = m.left && m.left >= `${month}-01` && m.left <= monthEnd;
    return hasField || joined || departed || ((!m.join || m.join <= end) && (!m.left || m.left >= start) && (!m.removed || !!m.left));
  });
  const members = roster.map(person => {
    const m = {...person,id:person.id || person.uid || `name_${nk(person.name)}`};
    const records = sales.filter(r => (r.uid || r.memberUid ? (r.uid || r.memberUid) === (m.uid || m.id) : nk(r.name) === nk(m.name)) && (!m.join || r.date >= m.join) && isField(r));
    const periodRows = records.filter(r => r.date >= start && r.date <= end);
    const financial = weeks.map(w => state.weeklyProfitRecaps?.[w.pay]?.[m.uid || m.id] || null);
    const latestBond = [...financial].reverse().find(r => num(r?.bondBalance) != null);
    const monthlyBep = num(state.profitMonthlyBep?.[month]?.[m.uid || m.id]);
    const latestBep = [...financial].reverse().find(r => num(r?.bep) != null);
    // First-ever field days require a known join anchor. Never relabel this month's first days as onboarding.
    const firstFive = m.join ? records.filter(r => r.date >= m.join && r.date <= monthEnd).slice(0,5).map(r => ({date:r.date,sales:num(r.count)})) : [];
    return {id:m.id,uid:m.uid || '',name:m.name,role:m.role || 'IC',team:m.team || '',parent:m.parent || '',
      join:m.join || '',left:m.left || '',days:new Set(periodRows.map(r => r.date)).size,
      scores:weeks.map(w => sum(periodRows.filter(r => r.date >= w.start && r.date <= w.end),r => r.count)),
      incomeWeeks:financial.map(r => num(r?.netPayment)),rejectWeeks:financial.map(rejectRow),
      bond:num(latestBond?.bondBalance),bep:monthlyBep ?? num(latestBep?.bep),firstFive};
  });
  const events = [];
  for (const m of sourceRoster) {
    if (m.join >= `${month}-01` && m.join <= monthEnd) events.push({id:`in_${m.id}_${m.join}`,memberId:m.id,name:m.name,date:m.join,type:'In',reason:'',action:'',owner:'',status:''});
    if (m.left >= `${month}-01` && m.left <= monthEnd) events.push({id:`out_${m.id}_${m.left}`,memberId:m.id,name:m.name,date:m.left,type:'Out · 확인 필요',reason:'',action:'',owner:'',status:''});
  }
  const callbackCalendar=callbackCalendarFor(state,month,roster,sales);

  return {weeks,members,roster,lifecycle:sourceRoster,events,recruiting:recruitingFrom(state,month,roster),callbackCalendar};
}

// The workbook Team Tree uses allMembers(), not its active user/field roster.
// Its Firebase name key preserves internal spaces; keep this separate from recap IDs.
const workbookKey = name => String(name || '').trim().replace(/[.#$\/\[\]]/g,'_');
const workbookIdentity = name => String(name || '').replace(/\s/g,'');
export const treeSourcePaths = ['privateConfig/allowedMembers','extraMembers','removedMembers','dossier','users','privateConfig/founder/name'];
export function workbookTreeAudit(state = {}, savedTree = []) {
  const warnings = [], errors = [], sourceAt = num(state.sourceAt) || 0;
  const lists = ['allowedMembers','extraMembers','removedMembers'];
  for (const key of lists) if (!Array.isArray(state[key])) errors.push(`${key}: 워크북 팀 트리 명단을 확인하지 못했습니다.`);
  for (const key of ['users','dossier']) if (!state[key] || typeof state[key] !== 'object' || Array.isArray(state[key])) errors.push(`${key}: 워크북 팀 트리 원본을 확인하지 못했습니다.`);
  if (typeof state.founderName !== 'string') errors.push('founderName: 워크북 관리자 이름을 확인하지 못했습니다.');
  const available = errors.length === 0;
  const base = {available,canApply:false,status:'unavailable',source:'workbook/orgBuildTree',sourceAt,sourcePaths:[...treeSourcePaths],
    nodes:[],roots:[],warnings,errors,changes:[]};
  if (!available) return base;
  const tests = new Set(['testbot1','testbot2','testbot3','test1','test2','test3','테스터','테스트','tester']);
  const removed = new Set(state.removedMembers.map(workbookIdentity)), seen = new Set(), names = [];
  for (const name of [...state.allowedMembers,...state.extraMembers]) {
    if (typeof name !== 'string') {errors.push('워크북 명단에 이름이 아닌 값이 있습니다.');continue;}
    const identity = workbookIdentity(name);
    if (!identity || seen.has(identity) || removed.has(identity)) continue;
    seen.add(identity);
    if (tests.has(identity.toLowerCase()) || ['관리자','테스터'].includes(workbookKey(name))) continue;
    names.push(name);
  }
  const byKey = new Map(), ids = new Set(), users = Object.entries(state.users);
  const savedByName = new Map(arr(savedTree).filter(node => !node.planned).map(node => [workbookKey(node.name),node]));
  for (const name of names) {
    const key = workbookKey(name);
    if (byKey.has(key)) errors.push(`${name}: 워크북 이름 키가 중복됩니다.`);
    const entry = users.find(([,user]) => user?.name === name);
    const sourceId = entry ? String(entry[1].uid || entry[0]) : `name_${key}`;
    const nodeId = savedByName.get(key)?.id || sourceId;
    if (ids.has(nodeId)) errors.push(`${name}: 계정 ID가 중복됩니다.`);
    ids.add(nodeId);
    const founder = workbookIdentity(state.founderName), identity = workbookIdentity(name);
    const role = (founder && identity === founder) || identity === '관리자' || identity.toLowerCase() === 'admin' ? 'AOP' : entry?.[1]?.role || 'IC';
    const dossier = state.dossier[key] || {};
    byKey.set(key,{id:nodeId,name,role,team:dossier.teamName || '',parent:'',planned:false,sourceId,sourceUpline:String(dossier.upline || '').trim()});
  }
  const nodes = [...byKey.values()];
  for (const node of nodes) {
    const parent = byKey.get(workbookKey(node.sourceUpline));
    if (node.sourceUpline && parent && parent.id !== node.id) node.parent = parent.id;
    else if (node.sourceUpline) warnings.push(`${node.name}: ${parent ? '자기 자신을 가리키는 리더' : `명단에 없는 리더 ${node.sourceUpline}`} — 워크북과 같이 최상위에 표시합니다.`);
  }
  const roles = ['IC','LR','TL','AOP','OP','O'];
  const compare = (a,b) => Math.max(0,roles.indexOf(b.role)) - Math.max(0,roles.indexOf(a.role)) || a.name.localeCompare(b.name,'ko');
  nodes.sort(compare);
  for (const node of nodes) if (!validParent(nodes,node.id,node.parent)) errors.push(`${node.name}: 원본 리더 연결이 순환합니다. 원본을 확인한 뒤 적용해 주세요.`);
  const describe = (node,tree) => node ? {name:node.name,role:node.role || 'IC',team:node.team || '',parent:tree.find(n => n.id === node.parent)?.name || ''} : null;
  const oldByName = new Map(arr(savedTree).map(n => [workbookKey(n.name),n]));
  const changes = [];
  for (const node of nodes) {
    const old = oldByName.get(workbookKey(node.name)), before = describe(old,arr(savedTree)), after = describe(node,nodes);
    if (!old) changes.push({type:'added',name:node.name,before:null,after});
    else if (JSON.stringify(before) !== JSON.stringify(after)) changes.push({type:'changed',name:node.name,before,after});
    oldByName.delete(workbookKey(node.name));
  }
  for (const node of oldByName.values()) changes.push({type:'removed',name:node.name,before:describe(node,arr(savedTree)),after:null});
  return {...base,canApply:errors.length === 0,status:errors.length ? 'invalid' : 'verified',nodes,
    roots:nodes.filter(n => !n.parent).map(n => n.id),changes};
}
export function workbookTree(state = {}, savedTree = []) {
  const audit = workbookTreeAudit(state,savedTree);
  // Never invent canonical membership from users, sales, join dates, or saved monthly roster.
  return audit.canApply ? clone(audit.nodes) : clone(arr(savedTree));
}
function normalizeMember(member, weeks, roster) {
  const source = roster.find(r => r.id === member.id || nk(r.name) === nk(member.name)) || {};
  return {...source,...member,id:member.id || source.id || `name_${nk(member.name)}`,team:member.team ?? source.team ?? '',
    scores:weeks.map((_,i) => num(member.scores?.[i])), incomeWeeks:weeks.map((_,i) => num(member.incomeWeeks?.[i])),
    rejectWeeks:weeks.map((_,i) => rejectRow(member.rejectWeeks?.[i])), bond:num(member.bond),bep:num(member.bep),
    days:num(member.days) ?? 0,firstFive:arr(member.firstFive).map(r => ({date:dateOnly(r.date),sales:num(r.sales)})).filter(r => r.date)};
}
export function currentReportMonth(at = new Date()) {
  const day = dateString(new Date(+at + 9*60*60*1000));
  const month = day.slice(0,7);
  for (const candidate of [monthShift(month,-1),month,monthShift(month,1)]) {
    const weeks=schedule(candidate);
    if(day>=weeks[0].start && day<=weeks.at(-1).end)return candidate;
  }
  return month;
}

export function sourceSignature(draft,sourceOwned = {}) {
  const stable = value => Array.isArray(value) ? value.map(stable) : value && typeof value==='object' ? Object.fromEntries(Object.keys(value).sort().map(key=>[key,stable(value[key])])) : value;
  const value = stable({sourceOwned,month:draft.month,weeks:draft.weeks,callbackCalendar:draft.callbackCalendar,members:draft.members,roster:draft.roster,lifecycle:draft.lifecycle,icEvidence:Object.fromEntries(Object.entries(draft.icEvidence||{}).map(([key,row])=>{const copy={...row};delete copy.sourceAt;return[key,copy];}))});
  let hash=2166136261;for(const c of JSON.stringify(value)){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}
  return 'workbook-v2:'+ (hash>>>0).toString(16);
}

// Overlay only source-owned values. Editorial content and explicit manual settings survive.
export function hydrateLiveDraft(state,month,saved = null) {
  const fresh=makeDraft(state,month);
  const prior=saved?.draft || saved?.keynote || saved;
  if(!prior || prior.version!==1 || prior.month!==month){
    fresh.sourceNotes={financialScope:{showKnown:true}};
    fresh.liveSource={version:2,signature:sourceSignature(fresh,{events:fresh.events,recruiting:fresh.recruiting}),generatedEventIds:fresh.events.map(row=>row.id),recruitingMode:'workbook'};
    return fresh;
  }
  const result=makeDraft({},month,prior),old=new Map(arr(result.members).map(row=>[row.id,row]));
  result.members=fresh.members.map(member=>{const previous=old.get(member.id);return previous?.teamManual?{...member,team:previous.team,teamManual:true}:member;});
  result.lifecycle=fresh.lifecycle;
  if(fresh.callbackCalendar?.available===true)result.callbackCalendar=fresh.callbackCalendar;
  result.roster=fresh.roster.map(person=>{const previous=old.get(person.id);return previous?.teamManual?{...person,team:previous.team,teamManual:true}:person;});
  result.weeks=fresh.weeks;result.sourceAt=fresh.sourceAt;result.icEvidence=icEvidenceFrom(state,result.currentTree||result.tree);
  result.sourceNotes={...(result.sourceNotes||{}),financialScope:{...(result.sourceNotes?.financialScope||{}),showKnown:true,label:performanceMembers(result).length+'명 재직 팀원'}};
  // A past attached snapshot remains provenance; it no longer freezes live monthly metrics.
  const overrides=result.sourceNotes?.manualOverrides;
  if(overrides && typeof overrides==='object')for(const member of result.members){const values=overrides[member.id];if(values&&typeof values==='object')for(const key of ['scores','days','incomeWeeks','rejectWeeks','bond','bep'])if(Object.hasOwn(values,key))member[key]=clone(values[key]);}
  if(prior.liveSource?.version===2){const seen=new Set(arr(prior.liveSource.generatedEventIds));for(const event of fresh.events)if(!seen.has(event.id)&&!result.events.some(row=>row.id===event.id))result.events.push(event);}
  const recruitingMode=prior.liveSource?.recruitingMode==='workbook'||prior.recruiting?.source==='워크북 리쿠르팅 실적'?'workbook':'editorial';
  if(recruitingMode==='workbook')result.recruiting=fresh.recruiting;
  result.liveSource={version:2,signature:sourceSignature(result,{events:fresh.events,recruiting:recruitingMode==='workbook'?fresh.recruiting:null}),generatedEventIds:fresh.events.map(row=>row.id),recruitingMode};
  return result;
}

export function rejectionCoverageNote(draft) {
  const t=financialTotals(draft);
  if(!t.partialReject)return '';
  return t.rejectSales == null ? '' : `집계 대상 ${fmt(t.rejectSales)}건`;
}

export function makeDraft(state = {}, month, legacy = null) {
  if (!monthValid(month)) throw new Error('올바른 월을 선택해 주세요.');
  const old = legacy?.keynote || legacy;
  const saved = old?.version === 1 && old.month === month ? old : null;
  const live = buildLive(state,month,saved);
  const treeAudit = workbookTreeAudit(state);
  const base = {version:1,month,teamName:'Presence',headline:'',leader:'',...live,
    callbacks:{},callbackDays:{},qc:{retentionWin:'',trainingHow:'',startCount:null},wins:[],challenges:[],learning:[],icPlans:{},
    tree:workbookTree(state),treeSource:{status:treeAudit.status,source:treeAudit.source,sourceAt:treeAudit.sourceAt,warnings:[...treeAudit.warnings,...treeAudit.errors]},promotions:[],goals:{sales:null,avg:null,recruit:null,callback:100,focus:'',actions:''},
    notes:{recruit:'',sales:''},revision:0,updatedAt:0,sourceAt:state.sourceAt || Date.now()};
  base.icEvidence = icEvidenceFrom(state,base.tree);
  if (saved) {
    const result = {...base,...clone(saved),month,version:1};
    // Roster and tree are independent snapshots: refreshing either never rebuilds the other.
    result.roster = clone(arr(saved.roster));
    result.weeks = schedule(month);
    result.members = arr(saved.members).map(m => normalizeMember(m,result.weeks,result.roster));
    for (const key of ['wins','challenges','learning','events','promotions','tree']) result[key] = arr(saved[key]);
    result.treeSource = clone(saved.treeSource || {status:'saved',source:'saved-snapshot',sourceAt:saved.sourceAt || 0});
    result.callbacks = saved.callbacks || {};
    result.callbackDays = clone(saved.callbackDays || {});
    if(live.callbackCalendar?.available===true)result.callbackCalendar=live.callbackCalendar;
    result.icPlans = saved.icPlans || {};
    result.icEvidence = clone(saved.icEvidence || {});
    result.qc = {...base.qc,...saved.qc}; result.goals = {...base.goals,...saved.goals}; result.notes = {...base.notes,...saved.notes};
    result.recruiting = recruitingSummary(saved.recruiting);
    return result;
  }
  if (!old || (old.month && old.month !== month)) return base;
  base.leader = old.leader || ''; base.teamName = old.teamName || base.teamName; base.headline = old.headline || old.goalTitle || '';
  base.notes.recruit = old.recruitNote || ''; base.notes.sales = old.salesNote || '';
  base.goals.focus = typeof old.goals === 'string' ? old.goals : old.goalTitle || '';
  base.goals.actions = old.actions || '';
  base.wins = arr(old.winsList).map(w => ({id:id(),title:w.title || '',win:w.win || '',how:w.how || '',next:w.next || ''}));
  if (!base.wins.length && old.wins) base.wins.push({id:id(),title:'',win:String(old.wins),how:'',next:''});
  base.challenges = arr(old.challengesList).map(c => ({id:id(),title:c.challenge || c.title || '',cause:c.cause || '',action:c.solution || c.action || '',result:c.result || '',owner:c.owner || '',due:c.due || '',status:c.status || ''}));
  if (!base.challenges.length && old.challenges) base.challenges.push({id:id(),title:String(old.challenges),cause:'',action:'',result:'',owner:'',due:'',status:''});
  if (typeof old.learning === 'string' && old.learning) base.learning.push({id:id(),track:'IC',period:'지난달 회고',title:old.learning,action:'',result:'',owner:'',due:'',status:''});
  base.promotions = arr(old.promotionPlans).map(p => ({id:id(),memberId:base.members.find(m => nk(m.name) === nk(p.name || p.parent))?.id || '',targetRole:p.role || 'LR',due:p.due || '',action:p.action || '',status:'',checks:[],legacyCount:num(p.count)}));
  if (arr(old.members).length) {
    base.members = arr(old.members).map(m => {
      const source = base.members.find(x => nk(x.name) === nk(m.name)) || {};
      return normalizeMember({...source,...m,id:source.id || m.id,
        // On the one-time migration, actual pay-date records beat stale legacy manual values.
        incomeWeeks:base.weeks.map((_,i) => source.incomeWeeks?.[i] ?? num(m.incomeWeeks?.[i]) ?? null),
        rejectWeeks:base.weeks.map((_,i) => source.rejectWeeks?.[i] || rejectRow(m.rejectWeeks?.[i]) || null),
        bond:source.bond ?? num(m.bond),bep:source.bep ?? num(m.bep)},base.weeks,base.roster);
    });
    base.roster = base.members.map(m => ({...base.roster.find(r => r.id === m.id),id:m.id,uid:m.uid || '',name:m.name,role:m.role,team:m.team,parent:m.parent || '',join:m.join || '',left:m.left || ''}));
    base.tree = workbookTree(state,arr(old.tree));
    if (!treeAudit.canApply && arr(old.tree).length) base.treeSource = {status:'saved',source:'legacy-snapshot',sourceAt:old.sourceAt || 0,warnings:[...treeAudit.warnings,...treeAudit.errors]};
  }
  base.migratedFrom = 'recaps/monthly';
  return base;
}

// Explicit file import only. This function contains no private data or inferred CL/SW allocation.
export function importLegacyConfirmed(data, state = {}, month) {
  if (!monthValid(month) || !Array.isArray(data?.members)) throw new Error('확정본 파일과 월을 확인해 주세요.');
  if (data.month && data.month !== month) throw new Error('확정본 월과 선택 월이 다릅니다.');
  const draft = makeDraft(state,month), liveByName = new Map(draft.members.map(m => [nk(m.name),m]));
  if (data.weeks && data.weeks.length !== draft.weeks.length) throw new Error('확정본 주차 수와 선택 월이 다릅니다.');
  if (data.weeks?.some((w,i) => w.pay && ![draft.weeks[i].pay,draft.weeks[i].pay.slice(5).replace('-','.')].includes(w.pay))) throw new Error('확정본 지급일과 선택 월이 다릅니다.');
  const imported = data.members.map(row => {
    const source = liveByName.get(nk(row.name)) || {}, memberId = source.id || `name_${nk(row.name)}`;
    return normalizeMember({...source,id:memberId,name:row.name,role:source.role || row.role || 'IC',team:source.team || '',
      days:num(row.days),scores:row.weeklySales,
      incomeWeeks:draft.weeks.map((_,i) => source.incomeWeeks?.[i] ?? num(row.weeklyIncome?.[i])),
      rejectWeeks:draft.weeks.map((_,i) => source.rejectWeeks?.[i] || {cl:null,sw:null,clResub:null,swResub:null,
        rawTotal:num(row.weeklyReject?.[i]),resubTotal:num(row.weeklyResub?.[i])}),
      bond:source.bond ?? num(row.bond),bep:source.bep ?? num(row.bep),firstFive:source.firstFive || []},draft.weeks,draft.roster);
  });
  draft.members = imported;
  const rosterNames = new Set(draft.roster.map(m => nk(m.name)));
  for (const member of imported) if (!rosterNames.has(nk(member.name))) draft.roster.push({id:member.id,name:member.name,role:member.role,team:member.team,parent:'',join:'',left:''});
  draft.tree = workbookTree(state);
  draft.recruiting = recruitingSummary({rows:arr(data.recruiting?.recruiters).map(row => ({...row,id:liveByName.get(nk(row.name))?.id || `name_${nk(row.name)}`,booking:num(row.booked),showup:num(row.showup),starter:num(row.starters ?? row.starter)})),source:'확정본 파일'});
  draft.qc.startCount = num(data.headcount?.monthStart);
  const eventDate = value => dateOnly(value) || dateOnly(`${month.slice(0,4)}-${String(value || '').replace('.', '-')}`);
  const eventMap = new Map(draft.events.map(e => [`${nk(e.name)}|${e.date}|${e.type === 'In' ? 'in' : 'out'}`,e]));
  for (const [key,type] of [['joins','In'],['exits','Out · 확인 필요']]) for (const row of arr(data.headcount?.[key])) {
    const date = eventDate(row.date), event = {id:id(),name:row.name,date,type,reason:'',action:'',owner:row.recruiter || '',status:''};
    eventMap.set(`${nk(row.name)}|${date}|${type === 'In' ? 'in' : 'out'}`,event);
  }
  draft.events = [...eventMap.values()];
  draft.importedFrom = 'confirmed-file';
  const errors = validate(draft);
  if (errors.length) throw new Error(errors.join('\n'));
  return draft;
}

export function validParent(tree, child, parent) {
  if (!parent) return true;
  const nodes = arr(tree), map = new Map(nodes.map(n => [n.id,n]));
  if (!map.has(parent) || child === parent) return false;
  const seen = new Set([child]);
  for (let node = map.get(parent); node; node = map.get(node.parent)) {
    if (seen.has(node.id)) return false;
    seen.add(node.id);
    if (node.parent && !map.has(node.parent)) return false;
  }
  return true;
}

export function validate(draft) {
  const errors = [];
  if (!draft || !monthValid(draft.month)) return ['올바른 월을 선택해 주세요.'];
  const weeks = schedule(draft.month), members = arr(draft.members), ids = new Set();
  if (draft.version !== 1) errors.push('지원하지 않는 리캡 형식입니다.');
  const basis = draft.payBasisById;
  if (basis != null && (typeof basis !== 'object' || Array.isArray(basis) ||
    Object.values(basis).some(value => !['hourly','performance'].includes(value)))) errors.push('월별 급여 방식을 확인해 주세요.');
  if (draft.rejectionTrend != null && !rejectionTrend(draft)) errors.push('리젝 추이는 직전 두 달의 세일즈·입력 리젝·리섭 건수를 확인해 주세요.');
  if (arr(draft.weeks).length !== weeks.length || weeks.some((w,i) => ['pay','we','start','end'].some(k => draft.weeks?.[i]?.[k] !== w[k]))) errors.push('월별 지급일과 필드 기간을 확인해 주세요.');
  for (const m of members) {
    if (!m.id || ids.has(m.id)) errors.push('팀원 ID가 누락되었거나 중복되었습니다.');
    ids.add(m.id);
    if (!m.name?.trim()) errors.push('팀원 이름을 입력해 주세요.');
    if (!Number.isInteger(num(m.days)) || num(m.days) < 0) errors.push(`${m.name}: 필드일을 확인해 주세요.`);
    const submitted = num(draft.callbacks?.[m.id]);
    if (draft.callbacks?.[m.id] != null && draft.callbacks[m.id] !== '' && submitted == null) errors.push(`${m.name}: 콜백 제출일은 숫자여야 합니다.`);
    if (submitted != null && (!Number.isInteger(submitted) || submitted < 0 || (callbackDays(draft,m)!=null && submitted > callbackDays(draft,m)))) errors.push(`${m.name}: 콜백 제출횟수는 0–${callbackDays(draft,m)} 사이의 정수여야 합니다.`);
    const fields = isHourly(draft,m) && !arr(m.rejectWeeks).length ? ['scores','incomeWeeks'] : ['scores','incomeWeeks','rejectWeeks'];
    for (const field of fields) if (arr(m[field]).length !== weeks.length) errors.push(`${m.name}: ${field} 주차 수가 맞지 않습니다.`);
    for (const value of [...arr(m.scores),...arr(m.incomeWeeks),m.bep]) if (value != null && (num(value) == null || num(value) < 0)) errors.push(`${m.name}: 음수 또는 유효하지 않은 숫자가 있습니다.`);
    if (m.bond != null && num(m.bond) == null) errors.push(`${m.name}: 본드 잔액을 확인해 주세요.`);
    for (const row of arr(m.rejectWeeks)) if (row) for (const k of [...rejectKeys,'rawTotal','resubTotal']) if (row[k] != null && (!Number.isInteger(num(row[k])) || num(row[k]) < 0)) errors.push(`${m.name}: Reject 건수는 0 이상의 정수여야 합니다.`);
  }
  if (draft.callbackDays != null && (typeof draft.callbackDays !== 'object' || Array.isArray(draft.callbackDays))) errors.push('콜백 기준일수 형식을 확인해 주세요.');
  for (const value of Object.values(draft.callbackDays || {})) if (value != null && value !== '' && (!Number.isInteger(num(value)) || num(value) < 0)) errors.push('콜백 기준일수는 0 이상의 정수여야 합니다.');
  for (const row of callbackGroups(draft).rows) if (row.submitted != null && (!Number.isInteger(row.submitted) || row.submitted < 0 || (row.days!=null && row.submitted > row.days))) errors.push(`${row.name}: 콜백 제출횟수는 콜백 기준일수 이하여야 합니다.`);
  const tree = arr(draft.tree), nodeIds = new Set();
  for (const node of tree) {
    if (!node.id || nodeIds.has(node.id)) errors.push('조직도 ID가 누락되었거나 중복되었습니다.');
    nodeIds.add(node.id);
    if (!node.name?.trim()) errors.push('조직도 이름을 입력해 주세요.');
    if (!validParent(tree,node.id,node.parent)) errors.push(`${node.name}: 조직도의 상위 리더 연결을 확인해 주세요.`);
  }
  for (const event of arr(draft.events)) if (!['In','OUT','Retain','Quit','Cut','Out · 확인 필요'].includes(event.type)) errors.push('입퇴사 유형을 확인해 주세요.');
  for (const row of recruitingSummary(draft.recruiting).rows) {
    for (const key of ['booking','showup','starter']) if (row[key] != null && (!Number.isInteger(row[key]) || row[key] < 0)) errors.push(`${row.name}: 리쿠르팅 실적은 0 이상의 정수여야 합니다.`);
    if (row.booking != null && row.showup != null && row.showup > row.booking) errors.push(`${row.name}: 쇼업이 부킹보다 큽니다.`);
    if (row.showup != null && row.starter != null && row.starter > row.showup) errors.push(`${row.name}: 스타터가 쇼업보다 큽니다.`);
  }
  for (const [key,value] of Object.entries(draft.goals || {})) if (['sales','avg','recruit','callback'].includes(key) && value != null && value !== '' && (num(value) == null || num(value) < 0 || (key === 'callback' && num(value) > 100))) errors.push('다음 달 목표 숫자를 확인해 주세요.');
  if (draft.qc?.startCount != null && (!Number.isInteger(num(draft.qc.startCount)) || num(draft.qc.startCount) < 0)) errors.push('월초 인원을 확인해 주세요.');
  for (const plan of Object.values(draft.icPlans || {})) for (const key of ['relate','booth','pitch','objection','agreement']) if (plan[key] != null && (num(plan[key]) == null || num(plan[key]) < 0 || num(plan[key]) > 5)) errors.push('IC 스킬 평가는 0–5 범위로 입력해 주세요.');
  if (draft.icEvidence != null) {
    if (typeof draft.icEvidence !== 'object' || Array.isArray(draft.icEvidence)) errors.push('IC 첫 필드 근거 형식을 확인해 주세요.');
    else for (const evidence of Object.values(draft.icEvidence)) {
      if (!evidence || typeof evidence !== 'object' || Array.isArray(evidence) || (evidence.firstFive != null && !Array.isArray(evidence.firstFive))) {errors.push('IC 첫 필드 근거 형식을 확인해 주세요.');continue;}
      const rows = arr(evidence.firstFive);
      if (rows.length > 5 || rows.some(row => !row || !dateOnly(row.date) || num(row.sales) == null || num(row.sales) < 0)) errors.push('IC 첫 5일의 실제 날짜와 실적을 확인해 주세요.');
    }
  }
  return [...new Set(errors)];
}


// Narrative descriptions are optional; saved empty layout text remains intentional.
export function storyContent(draft,view,row,index=0,includeHidden=false){
  const win=view.id==='wins',key=String(view.key||'').replace(/[.#$\/\[\]]/g,'_'),layout=draft.layout?.[key]||{},prefix='2-0-'+index+'-';
  const value=(slot,fallback)=>{const override=layout[prefix+slot];return !includeHidden&&override?.h?'':typeof override?.t==='string'?override.t:String(fallback??'');};
  const fields={title:value('0-1',row.title||'제목 없음'),cause:win?'':value('0-2',row.cause),meta:win?'':value('0-3',[row.owner,row.due,row.status].filter(Boolean).join(' · ')),leftLabel:value('1-0',win?'WIN':'Sol.'),left:value('1-1',row[win?'win':'action']),rightLabel:value('2-0',win?'HOW':'Res. 목표'),right:value('2-1',row[win?'how':'result']),nextLabel:win?value('2-2-0','NEXT'):'',next:win?value('2-2-1',row.next):''};
  fields.hasLeft=!!fields.left.trim();fields.hasRight=!!(fields.right.trim()||fields.next.trim());fields.titleOnly=![fields.cause,fields.meta,fields.left,fields.right,fields.next].some(text=>text.trim());
  return fields;
}

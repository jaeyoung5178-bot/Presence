import {range, hasInterviewSchedule, normalizeContactPhone, kakao} from './model.js?v=20261118-training1';
import {koreaDay, scheduledAt} from './reminder-model.js?v=20261130-reminders1';

const weekNames = ['이번 주', '다음 주'];
const compact = value => String(value ?? '').replace(/\s+/g,' ').trim();
function contact(person) {
  const phone = (normalizeContactPhone(person.mobile) || normalizeContactPhone(person.phone)).replace(/^\+82/, '0');
  return phone.replace(/^(01[016789]|050\d)(\d{3,4})(\d{4})$/, '$1-$2-$3');
}

// Input belongs to the active recruiter's private notebook. Never export internal notes.
export function prWeeks(candidates, now = Date.now()) {
  const today = koreaDay(now);
  const weeks = weekNames.map((label, index) => {
    const dates = range(koreaDay(now + index * 7 * 86400000), 'week');
    return {...dates, label, rows:new Map()};
  });
  const minute = Math.floor(now / 60000) * 60000;
  for (const c of candidates) {
    if (c.deleted || c.status !== 'booked' || !hasInterviewSchedule(c)) continue;
    if (c.interviewDate < today || c.interviewDate > weeks[1].end || scheduledAt(c.interviewDate,c.interviewTime) < minute) continue;
    const week = weeks[c.interviewDate <= weeks[0].end ? 0 : 1];
    const mobile = contact(c);
    const name = compact(c.name);
    const age = compact(c.age).replace(/^(\d{1,3})$/, '$1세');
    const gender = compact(c.gender);
    const key = [c.interviewDate, c.interviewTime, mobile || c.id || name].join('/');
    const prior = week.rows.get(key);
    if (prior && Number(!!prior.age) + Number(!!prior.gender) >= Number(!!age) + Number(!!gender)) continue;
    week.rows.set(key, {
      name, age, gender, mobile, interviewDate:c.interviewDate, interviewTime:c.interviewTime,
      createdAt:c.createdAt, status:'booked'
    });
  }
  return weeks.map(({start,end,label,rows}) => {
    const people = [...rows.values()];
    return {start,end,label,count:people.length, text:kakao(people),
      incomplete:people.filter(p=>!p.age || !p.gender || !p.mobile || !p.name).length};
  });
}

const short = day => Number(day.slice(5,7)) + '/' + Number(day.slice(8));
const period = week => short(week.start) + ' – ' + short(week.end);

export function createPRPanel({all, dialog, openDialog, copy, toast}) {
  let chosenStart = '';
  let currentMonday = '';
  function state() {
    const weeks = prWeeks(all());
    if (currentMonday !== weeks[0].start) {
      currentMonday = weeks[0].start;
      chosenStart = '';
    }
    const active = weeks.find(w=>w.start===chosenStart) || (weeks[0].count ? weeks[0] : weeks[1].count ? weeks[1] : weeks[0]);
    return {weeks,active};
  }

  function preview(week) {
    dialog.innerHTML = `<div class="dialog-head"><div><p class="eyebrow">PR · ${period(week)}</p>
      <h2 id="utility-title">${week.label} 면접 명단 · ${week.count}명</h2></div><button data-close>닫기</button></div>
      <div class="pr-preview"><p id="pr-help">필요한 내용은 이름 아래에 →로 덧붙이세요. 여기서 수정한 내용은 이번 복사에만 들어가요.</p>
      <textarea aria-label="피알방에 붙여넣을 내용" aria-describedby="pr-help" rows="9" spellcheck="false"></textarea>
      <p role="alert"></p><button type="button" class="pr-copy">이 내용 복사</button></div>`;
    const box = dialog.querySelector('textarea');
    const warning = dialog.querySelector('[role=alert]');
    const confirm = dialog.querySelector('.pr-copy');
    box.value = week.text;
    box.oninput = () => { confirm.disabled = !box.value.trim(); };
    confirm.onclick = async () => {
      const latest = prWeeks(all()).find(w=>w.start===week.start);
      if (latest?.text !== week.text) {
        warning.textContent = '면접 명단이 바뀌었어요. 닫고 최신 명단을 다시 확인해 주세요.';
        return;
      }
      const text = box.value.trim();
      if (!text) return;
      dialog.close();
      await copy(text, '피알방에 붙여넣을 내용을 복사했어요.');
    };
    dialog.addEventListener('close',()=>{box.value='';},{once:true});
    openDialog();
  }

  // Refresh only this strip when a time slot passes. Keep the calendar filters and drafts intact.
  function refresh() {
    const strip=document.querySelector('[data-pr-panel]');
    if (!strip) return;
    const {weeks,active}=state();
    const heading=strip.querySelector('strong');
    heading.textContent='피알방 면접 명단';
    strip.querySelector('.pr-range').textContent = period(active) + ' · 남은 면접 ' + active.count + '명';
    const hint=strip.querySelector('.pr-hint');
    hint.textContent=active.incomplete?'정보가 비어 있는 '+active.incomplete+'명은 입력된 항목만 복사해요.':'';
    hint.hidden=!hint.textContent;
    strip.querySelectorAll('[data-pr-week]').forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(active===weeks[i]));
      button.textContent=weeks[i].label+' '+weeks[i].count+'명';
      button.onclick=()=>{chosenStart=weeks[i].start;refresh();};
    });
    for(const action of strip.querySelectorAll('[data-pr-action]')) {
      action.disabled=!active.count;
      action.onclick=()=>{
        const latest=state().active;
        refresh();
        if(latest.start!==active.start || !latest.count) {
          toast('면접 일정이 바뀌었어요. 주간 날짜와 인원을 다시 확인해 주세요.');
          return;
        }
        if(action.dataset.prAction==='preview') preview(latest);
        else copy(latest.text, latest.label+' 면접자 '+latest.count+'명을 복사했어요. 피알방에 붙여넣어 주세요.');
      };
    }
  }
  function mount() {
    const header=document.querySelector('#content .page-head');
    if(!header)return;
    header.insertAdjacentHTML('afterend',`<section data-pr-panel class="card pr-panel" aria-label="피알방 면접 명단">
      <div class="pr-summary"><svg viewBox="0 0 44 44" aria-hidden="true" width="44" height="44">
        <rect x="1" y="1" width="42" height="42" rx="15" fill="#ffebaa"/>
        <path d="M12 19c0-8 21-8 21 1 0 6-6 9-12 8l-5 4 1-5c-3-1-5-4-5-8Z" fill="#fff9e6" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M18 20h.1m4.4 0h.1m4.4 0h.1" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>
        <div><strong></strong><span class="pr-range"></span></div></div>
      <div class="pr-tabs" role="group" aria-label="면접 주간 선택">
        <button type="button" data-pr-week="0"></button><button type="button" data-pr-week="1"></button>
      </div>
      <div class="pr-actions"><button type="button" class="quiet" data-pr-action="preview">미리보기</button>
        <button type="button" class="pr-copy" data-pr-action="copy"><svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="7" y="6" width="10" height="12" rx="2"/><path d="M5 14H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2"/></svg>피알방 명단 복사</button></div>
      <p class="pr-hint" hidden></p></section>`);
    refresh();
  }
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
  setInterval(()=>{if(!document.hidden)refresh();},30000);
  return {mount};
}

import {REMINDER_DEFAULTS, reminderSettings, reminderRows, reminderText, mobileRecipient, manualConfirmation, validateReminderSettings, koreaDay} from './reminder-model.js?v=20261130-reminders1';
import {smsHref} from './contact-calendar.js?v=20261118-training1';
import {createReminderApi} from './reminder-api.js?v=20261130-reminders1';

const bell = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10 21h4M12 2V1"/></svg>';
export const reminderIcon = bell;

export function createReminders({all, settings, saveSettings, saveCandidate, refresh, dialog, openDialog, toast, copy, esc, actor, edit, demo, getToken}) {
  let day = koreaDay(), busy = false, draft = null, account = null, service = {connected:false}, jobs = [];
  const api=createReminderApi({getToken});
  const current = () => reminderSettings(settings().reminders);
  const items = () => reminderRows(all(), day, current());
  const timeLabel = value => /^\d{2}:\d{2}$/.test(value || '') ? value : '시간 미정';
  const mask = phone => phone ? `${phone.slice(0,3)}-••••-${phone.slice(-4)}` : '실제 휴대폰 번호 필요';
  function row(item) {
    item=serverRow(item);
    const c = item.candidate, providerPending=['scheduled','preparing','submitted','unknown'].includes(item.state), disabled = !item.phone || item.manual || item.excluded || item.duplicate || providerPending || item.state==='delivered';
    return `<article class="reminder-person" data-reminder-state="${item.state}"><div class="reminder-identity"><span class="reminder-avatar" aria-hidden="true">${esc((c.name || '?').slice(0,1))}</span><div><button type="button" class="reminder-name" data-reminder-edit="${esc(c.id)}">${esc(c.name || '이름 미입력')} <span aria-hidden="true">↗</span></button><p>${esc(timeLabel(c.interviewTime))} 면접 <span aria-hidden="true">·</span> ${mask(item.phone)}</p></div><span class="reminder-status is-${item.state}">${item.label}</span></div><p class="reminder-detail">${item.manual ? '확인 '+esc(new Date(c.reminderManual[day].confirmedAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}))+' · '+item.detail : item.detail}</p><div class="reminder-person-actions">${disabled?`<button type="button" class="quiet" disabled>문자앱 열기</button>`:`<a class="quiet reminder-compose" href="${esc(smsHref({mobile:item.phone},item.body))}" data-reminder-compose="${esc(c.id)}">${bell}<span>문자앱 열기</span></a>`}<button type="button" class="quiet" data-reminder-copy="${esc(c.id)}">문구 복사</button>${!item.manual?`<button type="button" class="quiet" data-reminder-confirm="${esc(c.id)}" ${disabled || day > koreaDay()?'disabled':''}>직접 발송했어요</button><button type="button" class="text-button" data-reminder-exclude="${esc(c.id)}">${item.excluded?'대상에 다시 포함':'대상에서 제외'}</button>`:''}</div></article>`;
  }
  function html() {
    if(account!==actor()){account=actor();draft=null;day=koreaDay();service={connected:false};jobs=[];if(api.available&&!demo())queueMicrotask(loadServer);}
    const s = current(), rows = items(), eligible = rows.filter(r => !r.manual && !r.excluded && !r.duplicate && r.phone);
    const manual = rows.filter(r => r.manual).length, missing = rows.filter(r => r.state === 'phone').length;
    return `<div class="reminder-page"><div class="page-head"><div><p class="eyebrow">A SMALL HELLO, RIGHT ON TIME</p><h1>리마인드 문자관리</h1><p class="muted">면접 당일 아침, 잊지 않고 반갑게 인사해요.</p></div><span class="reminder-connection">${bell} 자동 발송 연결 필요</span></div><section class="reminder-overview" aria-label="리마인드 설정 요약"><div class="reminder-clock"><span class="eyebrow">INTERVIEW MORNING</span><strong>${esc(s.time)}<small>서울 시간</small></strong><p>면접 당일 아침에 한 번</p></div><div class="reminder-preview"><span class="reminder-preview-label">받는 분 이름이 자동으로 들어가요</span><p id="reminder-message-preview">${esc(reminderText({name:'OOO'},s))}</p></div></section><div class="reminder-notice" role="note"><div><b>아직 자동으로 발송되지는 않아요.</b><p>문자 서비스와 발신번호를 연결하면 앱을 닫아도 예약 발송할 수 있어요. 지금은 문자앱으로 직접 보내고 확인 기록을 남길 수 있어요.</p></div><button class="quiet" id="reminder-guide-open">연결 방법 보기</button></div><section class="card reminder-list" aria-labelledby="reminder-list-title"><div class="reminder-list-heading"><div><p class="eyebrow">YOUR INTERVIEW REMINDERS</p><h2 id="reminder-list-title">면접일별 리마인드</h2></div><div class="reminder-date-controls"><label>면접 날짜<input id="reminder-day" type="date" value="${day}" required></label><button class="quiet" id="reminder-today">오늘</button></div></div><div class="reminder-counts" aria-label="선택일 리마인드 현황"><span>대상 <b>${eligible.length}명</b></span><span>직접 발송 확인 <b>${manual}명</b></span><span>번호 확인 <b>${missing}명</b></span></div><p class="reminder-list-help">취소·노쇼·삭제한 면접자는 대상에서 제외해요. 문자앱을 여는 것만으로 발송 완료가 되지는 않아요.</p><div id="reminder-rows">${rows.length ? rows.map(row).join('') : `<div class="reminder-empty">${bell}<h3>이날은 리마인드할 면접자가 없어요.</h3><p>다른 날짜를 선택하거나 일정 달력에서 면접을 등록해 주세요.</p><button class="quiet" data-go="calendar">일정 달력 열기</button></div>`}</div></section><details class="card reminder-settings" id="reminder-settings"><summary><span>${bell} 발송 문구와 시간 설정</span><span class="reminder-summary-value">${esc(s.time)} · 설정 초안</span></summary><form id="reminder-settings-form"><p class="hint">서비스 연결 전에 문구와 시간을 준비해 둘 수 있어요. 초안 저장만으로 문자 예약이 걸리지는 않아요.</p><div class="reminder-setting-grid"><label>면접 당일 발송 시각<input id="reminder-time" type="time" name="time" value="${esc(s.time)}" required><small>Asia/Seoul · 서울 시간 기준</small></label><label>인증할 발신번호<input id="reminder-sender" type="tel" name="sender" inputmode="tel" value="${esc(s.sender)}" maxlength="20" required><small>서비스에서 소유 확인을 마친 번호로 발송해요.</small></label></div><label>리마인드 문구<textarea id="reminder-template" name="template" rows="4" maxlength="1000" required>${esc(s.template)}</textarea><small>{name} 부분이 각 면접자의 이름으로 바뀝니다.</small></label><div class="reminder-setting-actions"><button class="primary" type="submit">설정 초안 저장</button><button class="quiet" type="button" id="reminder-template-reset">기본 문구로</button></div><p id="reminder-settings-status" role="status" class="hint"></p><div class="reminder-auto-state"><span><b>자동 발송</b><small>문자 서비스 연결 후 켤 수 있어요.</small></span><button type="button" class="reminder-off" disabled aria-label="자동 발송 꺼짐, 서비스 연결 필요">꺼짐</button></div></form></details><details class="card reminder-guide" id="reminder-guide"><summary><span>자동 발송 연결 안내</span><span aria-hidden="true">＋</span></summary><ol><li><b>문자 서비스 가입</b><p>SOLAPI 계정을 만들고 발송에 사용할 서비스를 준비해 주세요.</p><a class="reminder-guide-link" href="https://console.solapi.com/" target="_blank" rel="noopener noreferrer">SOLAPI 콘솔 열기 ↗</a></li><li><b>발신번호 인증</b><p>사용할 발신번호의 소유 확인을 진행해 주세요. 발송 요금은 문자 서비스에서 별도로 결제해요.</p></li><li><b>연결 후 예약 확인</b><p>관리자가 서비스 연결을 마친 뒤 자동 발송을 활성화해요. 예약 내역이 실제로 확인된 건만 예약 완료로 표시합니다.</p></li></ol><p class="hint">일반 문자에서는 😊 같은 이모지가 깨질 수 있어요. 자동 발송 연결 시 호환되는 문구를 먼저 확인합니다.</p><p class="hint">인증키와 비밀번호는 이 페이지나 후보자 메모에 입력하지 마세요.</p></details></div>`;
  }
  function bind() {
    bindServer();
    document.querySelector('#reminder-day')?.addEventListener('change', event => {if(/^\d{4}-\d{2}-\d{2}$/.test(event.target.value)){day=event.target.value;refresh();}});
    document.querySelector('#reminder-today')?.addEventListener('click',()=>{day=koreaDay();refresh();});
    document.querySelector('#reminder-guide-open')?.addEventListener('click',()=>{const guide=document.querySelector('#reminder-guide');guide.open=true;guide.scrollIntoView({block:'start',behavior:'smooth'});guide.querySelector('summary').focus({preventScroll:true});});
    document.querySelectorAll('[data-reminder-copy]').forEach(b=>b.onclick=()=>{const item=items().find(r=>r.candidate.id===b.dataset.reminderCopy);if(item)copy(item.body);});
    document.querySelectorAll('[data-reminder-edit]').forEach(b=>b.onclick=()=>edit(b.dataset.reminderEdit));
    document.querySelectorAll('[data-reminder-confirm]').forEach(b=>b.onclick=()=>confirmManual(b.dataset.reminderConfirm));
    document.querySelectorAll('[data-reminder-exclude]').forEach(b=>b.onclick=()=>exclude(b.dataset.reminderExclude,b));
    document.querySelector('#reminder-settings-form')?.addEventListener('submit',save);
    document.querySelector('#reminder-settings-form')?.addEventListener('input',event=>{const fd=new FormData(event.currentTarget);draft={time:String(fd.get('time')),sender:String(fd.get('sender')),template:String(fd.get('template'))};});
    document.querySelector('#reminder-template-reset')?.addEventListener('click',()=>{const input=document.querySelector('#reminder-template');input.value=REMINDER_DEFAULTS.template;input.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#reminder-settings-status').textContent='기본 문구를 채웠어요. 저장하면 반영됩니다.';});
    if(draft){const form=document.querySelector('#reminder-settings-form');if(form){form.elements.time.value=draft.time;form.elements.sender.value=draft.sender;form.elements.template.value=draft.template;document.querySelector('#reminder-settings').open=true;}}
  }
  async function save(event) {
    event.preventDefault();if(busy)return;
    const form=event.currentTarget, fd=new FormData(form), value={enabled:false,time:String(fd.get('time')),timezone:'Asia/Seoul',sender:String(fd.get('sender')).replace(/\D/g,''),template:String(fd.get('template')).trim()};
    const error=validateReminderSettings(value), status=document.querySelector('#reminder-settings-status');if(error){status.textContent=error;return;}
    draft=value;busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);status.textContent='설정 초안 저장 중…';
    try{await saveSettings(value);if(api.available&&service.connected&&service.authorized){await reconcileServer();await loadServer();}draft=null;refresh();document.querySelector('#reminder-settings').open=true;document.querySelector('#reminder-settings-status').textContent=demo()?'체험 모드에서만 저장했어요. 실제 예약·발송은 하지 않아요.':'설정 초안을 저장했어요. 문자 서비스 연결 후 예약할 수 있어요.';}catch(error){const visible=document.querySelector('#reminder-settings-status')||status;visible.textContent=error.message;}finally{busy=false;form.querySelectorAll('button').forEach(b=>b.disabled=false);}
  }
  function confirmManual(id) {
    const item=items().find(r=>r.candidate.id===id);if(!item||item.manual||item.excluded||item.duplicate||!item.phone||day>koreaDay())return;
    dialog.innerHTML=`<div class="dialog-head"><div><p class="eyebrow">MANUAL SEND CHECK</p><h2 id="utility-title">문자앱에서 발송하셨나요?</h2></div><button type="button" data-close aria-label="발송 확인 닫기">✕</button></div><div class="reminder-confirm-person"><b>${esc(item.candidate.name)}님</b><span>${mask(item.phone)} · ${esc(day)}</span></div><p class="reminder-confirm-copy">${esc(item.body)}</p><p>이 버튼은 문자를 전송하지 않아요. 실제 발송을 마쳤을 때만 확인해 주세요.</p><div class="reminder-confirm-actions"><button class="quiet" type="button" data-close>아직 안 보냈어요</button><button class="primary" type="button" id="reminder-manual-confirm">발송 완료를 확인합니다</button></div><p class="error" id="reminder-confirm-error" role="alert"></p>`;
    openDialog();dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());
    dialog.querySelector('#reminder-manual-confirm').onclick=async()=>{
      if(busy)return;busy=true;const controls=dialog.querySelectorAll('button');controls.forEach(b=>b.disabled=true);
      try{const latest=all().find(c=>c.id===id);if(latest?.revision!==item.candidate.revision)throw Error('기록이 바뀌었어요. 최신 내용을 확인한 뒤 다시 시도해 주세요.');const value=manualConfirmation(latest,day,actor());await saveCandidate(value,Number(latest.revision||0));dialog.close();refresh();toast('직접 발송 확인을 남겼어요. 자동 발송 기록과 구분해 보관합니다.');}catch(error){dialog.querySelector('#reminder-confirm-error').textContent=error.message;}finally{busy=false;controls.forEach(b=>b.disabled=false);}
    };
  }
  async function exclude(id,button) {
    if(busy)return;const c=all().find(c=>c.id===id);if(!c||c.reminderManual?.[day]?.confirmedAt)return;
    const excluded=c.reminderExcludedDates?.[day]===true;busy=true;button.disabled=true;
    try{await saveCandidate({...c,reminderExcludedDates:{...c.reminderExcludedDates,[day]:!excluded}},Number(c.revision||0));if(api.available&&service.connected&&service.authorized){await reconcileServer();await loadServer();}refresh();toast(excluded?'리마인드 대상에 다시 포함했어요.':'이 면접일의 리마인드 대상에서 제외했어요.');}catch(error){toast(error.message);}finally{busy=false;button.disabled=false;}
  }
  function serverRow(item) {
    const job=jobs.find(j=>j.candidateId===item.candidate.id&&j.interviewDate===item.day);
    if(!job||!service.authorized)return item;
    const labels={scheduled:'예약 확정',preparing:'예약 확인 중',submitted:'발송 접수',delivered:'전달 완료',failed:'발송 실패',cancelled:'예약 취소',unknown:'발송 상태 확인 필요',blocked:'예약 보류'};
    let state=job.status;
    if(state==='scheduled'&&!(job.providerStatus==='SCHEDULED'&&Number.isFinite(job.scheduledAt)))state='unknown';
    if(!labels[state])return item;
    if(item.manual&&!['scheduled','preparing','submitted','unknown'].includes(state))return item;
    const details={scheduled:new Date(job.scheduledAt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · 서울 시간 예약',preparing:'예약 접수 결과를 확인하고 있어요. 중복으로 보내지 마세요.',submitted:'문자 서비스가 발송을 접수했어요. 전달 결과는 따로 확인합니다.',delivered:'문자 서비스에서 전달 완료를 확인했어요.',failed:'문자가 전달되지 않았어요. 번호와 발송 결과를 확인해 주세요.',cancelled:'문자 서비스의 예약 취소를 확인했어요.',unknown:'발송 여부를 확인하기 전에는 다시 보내지 마세요.',blocked:'번호·중복·문구 또는 서비스 설정을 먼저 확인해 주세요.'};
    return {...item,state,label:labels[state],detail:details[state],providerJob:job};
  }
  async function loadServer() {
    if(!api.available||demo()||service.loading)return;
    const owner=actor();service={...service,loading:true,error:''};refresh();
    try{const status=await api.request('status');const list=status.authorized?await api.request('list'):{jobs:[]};if(actor()!==owner)return;service={...status,loading:false,error:''};jobs=Array.isArray(list.jobs)?list.jobs:[];}catch(error){if(actor()===owner){service={connected:false,loading:false,error:error.message};jobs=[];}}finally{if(actor()===owner)refresh();}
  }
  function bindServer() {
    if(!api.available||demo())return;
    const root=document.querySelector('.reminder-page');if(!root)return;
    const panel=document.createElement('section');panel.className='reminder-server-panel';panel.setAttribute('aria-label','자동 문자 서비스 연결 상태');
    const canUse=service.connected===true&&service.authorized===true;
    const reason=service.loading?'문자 서비스 연결을 확인하고 있어요.':service.error||({owner_not_allowed:'이 계정에서는 자동 발송을 관리할 수 없어요. 직접 문자앱은 이용할 수 있어요.',template_requires_review:'문자에 사용할 수 없는 이모지가 있어요. 호환되는 문구를 확인해 주세요.',disabled:'자동 발송 서비스가 아직 활성화되지 않았어요.',not_configured:'문자 서비스 연결을 먼저 완료해 주세요.'}[service.reason])||(canUse?'문자 서비스가 연결됐어요.':'자동 발송을 사용하려면 연결 설정을 먼저 확인해 주세요.');
    panel.innerHTML=`<div><b>${service.loading?'연결 확인 중':canUse?'문자 서비스 연결됨':service.error?'연결 확인 실패':'자동 발송 준비'}</b><p role="status">${esc(reason)}</p></div><div class="reminder-server-actions"><button class="quiet" type="button" id="reminder-service-refresh" ${service.loading?'disabled':''}>연결 상태 확인</button>${canUse?'<button class="quiet" type="button" id="reminder-reconcile">예약 목록 새로 반영</button><button class="quiet" type="button" id="reminder-poll">발송 결과 확인</button>':''}</div>`;
    root.querySelector('.reminder-list').before(panel);
    root.querySelector('#reminder-service-refresh').onclick=loadServer;
    root.querySelector('#reminder-reconcile')?.addEventListener('click',()=>serverAction('reconcile'));
    root.querySelector('#reminder-poll')?.addEventListener('click',()=>serverAction('poll'));
    const badge=root.querySelector('.reminder-connection');if(canUse){badge.innerHTML=bell+' '+(service.autoEnabled?'자동 발송 켜짐':'서비스 연결됨');root.querySelector('.reminder-notice b').textContent=service.autoEnabled?'자동 발송이 켜져 있어요.':'발송 설정을 확인한 뒤 자동 발송을 켜 주세요.';root.querySelector('.reminder-notice p').textContent='예약 확정은 문자 서비스에서 확인된 내역만 표시해요. 시각이 지난 면접은 자동으로 뒤늦게 보내지 않아요.';}
    const toggle=root.querySelector('.reminder-off');if(toggle&&canUse){toggle.disabled=false;toggle.textContent=service.autoEnabled?'켜짐':'꺼짐';toggle.setAttribute('aria-label','자동 발송 '+(service.autoEnabled?'끄기':'켜기'));toggle.onclick=toggleAuto;root.querySelector('.reminder-auto-state small').textContent='실제 예약 결과를 목록에서 확인해 주세요.';}
    for(const row of root.querySelectorAll('.reminder-person')){const id=row.querySelector('[data-reminder-edit]')?.dataset.reminderEdit,item=items().find(r=>r.candidate.id===id);if(!item)continue;const state=serverRow(item);if(!state.providerJob||!['scheduled','preparing','unknown'].includes(state.state))continue;const button=document.createElement('button');button.type='button';button.className='quiet';button.textContent=state.state==='scheduled'?'서버 예약 취소':'서버 상태 확인';button.onclick=()=>serverAction(state.state==='scheduled'?'cancel':'poll',{candidateId:id,interviewDate:day});row.querySelector('.reminder-person-actions').append(button);}
  }
  async function reconcileServer() {
    let cursor='', result;
    const seen=new Set();
    do{if(seen.has(cursor))throw Error('예약 목록을 이어서 확인하지 못했어요. 연결 상태를 다시 확인해 주세요.');seen.add(cursor);result=await api.request('reconcile',cursor?{cursor}:{});cursor=result.nextCursor||'';}while(cursor);
    return result;
  }
  async function serverAction(action,value={}) {
    if(busy)return;busy=true;const owner=actor();
    try{let result;if(action==='reconcile')result=await reconcileServer();else if(action==='poll'&&!value.candidateId){const pending=jobs.filter(job=>['scheduled','preparing','submitted','delivered','unknown'].includes(job.status));if(!pending.length){toast('발송 결과를 확인할 예약이 없어요.');return;}for(const job of pending){if(actor()!==owner)return;result=await api.request('poll',{candidateId:job.candidateId,interviewDate:job.interviewDate});}}else result=await api.request(action,value);if(actor()!==owner)return;if(result?.reason==='template_requires_review')toast('문자에서 지원하지 않는 이모지가 있어요. 발송 문구를 먼저 확인해 주세요.');else if(action==='cancel')toast(result?.job?.status==='cancelled'?'서버에서 예약 취소를 확인했어요.':'예약 취소 상태를 다시 확인해 주세요.');else toast('문자 서비스에서 최신 상태를 확인했어요.');await loadServer();}catch(error){if(actor()===owner){toast(error.message);await loadServer();}}finally{busy=false;}
  }
  function toggleAuto() {
    if(!service.connected||!service.authorized||busy)return;
    const enabled=!service.autoEnabled;
    dialog.innerHTML=`<div class="dialog-head"><h2 id="utility-title">자동 발송을 ${enabled?'켤까요?':'끌까요?'}</h2><button type="button" data-close aria-label="자동 발송 설정 닫기">✕</button></div><p>${enabled?'면접 당일 '+esc(current().time)+'에 실제 휴대폰 번호로 리마인드 문자를 예약해요. 문자 서비스의 발송 요금이 발생합니다.':'새로운 문자는 예약하지 않고, 아직 보내지 않은 예약의 취소 결과를 확인합니다.'}</p><div class="reminder-confirm-actions"><button type="button" class="quiet" data-close>닫기</button><button type="button" class="primary" id="reminder-auto-confirm">자동 발송 ${enabled?'켜기':'끄기'}</button></div><p class="error" id="reminder-auto-error" role="alert"></p>`;
    openDialog();dialog.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dialog.close());dialog.querySelector('#reminder-auto-confirm').onclick=async()=>{if(busy)return;busy=true;const b=dialog.querySelector('#reminder-auto-confirm');b.disabled=true;try{await saveSettings({...current(),enabled});await reconcileServer();dialog.close();await loadServer();}catch(error){dialog.querySelector('#reminder-auto-error').textContent=error.message;}finally{busy=false;b.disabled=false;}};
  }
  function navigation(active, navigate) {
    const nav=document.querySelector('.sidebar nav');if(!nav)return;
    const accountName=document.querySelector('.sidebar .account b');if(accountName)accountName.title=accountName.textContent;
    const accountSubtitle=document.querySelector('.sidebar .account small');if(accountSubtitle)accountSubtitle.title=accountSubtitle.textContent;
    let button=nav.querySelector('[data-tab="reminders"]');
    if(!button){button=document.createElement('button');button.type='button';button.dataset.tab='reminders';button.innerHTML=`<i>${bell}</i><span>리마인드 문자관리<small>면접 당일, 잊지 않도록</small></span>`;nav.querySelector('[data-tab="calendar"]')?.after(button);}
    button.onclick=()=>{history.replaceState(null,'',location.pathname+location.search+'#reminders');navigate('reminders');};
    for(const item of nav.querySelectorAll('[data-tab]')){if(item.dataset.tab===active)item.setAttribute('aria-current','page');else item.removeAttribute('aria-current');}
    if(active!=='reminders'&&location.hash==='#reminders')history.replaceState(null,'',location.pathname+location.search);
  }
  return {html, bind, navigation};
}

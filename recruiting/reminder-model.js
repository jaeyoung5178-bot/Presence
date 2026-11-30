import {validDate, normalizeContactPhone} from './model.js?v=20261118-training1';

export const REMINDER_DEFAULTS = Object.freeze({
  enabled: false,
  time: '09:00',
  timezone: 'Asia/Seoul',
  sender: '01051781713',
  template: '{name}님 안녕하세요~ 오늘 면접 리마인드 연락 남깁니다 곧 뵈어요 😊'
});

export function reminderSettings(value = {}) {
  return {...REMINDER_DEFAULTS, ...value, enabled: false, timezone: 'Asia/Seoul'};
}
export const mobileRecipient = candidate => {
  const phone = normalizeContactPhone(candidate?.mobile);
  return /^01[016789]\d{7,8}$/.test(phone) ? phone : '';
};
export const reminderKey = (candidateId, day) => `${day}_${String(candidateId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
export function reminderText(candidate, settings = REMINDER_DEFAULTS) {
  return String(settings.template || REMINDER_DEFAULTS.template).replaceAll('{name}', String(candidate?.name || 'OOO').trim());
}
export function koreaDay(now = Date.now()) {
  const d = new Date(Number(now) + 9 * 60 * 60 * 1000);
  return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : '';
}
export function scheduledAt(day, time = '09:00') {
  if (!validDate(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return NaN;
  return Date.parse(`${day}T${time}:00+09:00`);
}
export function validateReminderSettings(value) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value.time || '')) return '발송 시각을 확인해 주세요.';
  if (!/^0\d{8,10}$/.test(normalizeContactPhone(value.sender))) return '발신번호를 확인해 주세요.';
  if (!String(value.template || '').includes('{name}')) return '문구에 {name}을 넣으면 면접자 이름으로 바뀌어요.';
  if (String(value.template).length > 1000) return '문구는 1,000자 이내로 입력해 주세요.';
  return '';
}

// No client settings or candidate field can assert a provider reservation or delivery.
// A manual confirmation is intentionally a distinct, user-reported state.
export function reminderRows(candidates, day, settings = REMINDER_DEFAULTS, now = Date.now()) {
  if (!validDate(day)) return [];
  const candidatesForDay = candidates.filter(c => c && !c.deleted && c.interviewDate === day &&
    (c.status === 'booked' || (c.reminderManual?.[day] && ['showed', 'starter'].includes(c.status))))
    .sort((a, b) => String(a.interviewTime || '99:99').localeCompare(String(b.interviewTime || '99:99')) || String(a.id).localeCompare(String(b.id)));
  const phones = new Set();
  return candidatesForDay.map(candidate => {
    const confirmation = candidate.reminderManual?.[day];
    const phone = confirmation?.confirmedAt && /^01[016789]\d{7,8}$/.test(confirmation.recipient || '') ? confirmation.recipient : mobileRecipient(candidate);
    const manual = Boolean(confirmation?.confirmedAt), excluded = candidate.reminderExcludedDates?.[day] === true;
    const duplicate = Boolean(phone && phones.has(phone));
    if (phone && !excluded) phones.add(phone);
    const past = scheduledAt(day, settings.time) <= now;
    let state = 'connection', label = '서비스 연결 필요', detail = `면접 당일 ${settings.time} 발송 설정`;
    if (past) { state = 'past'; label = '예약 시각 지남'; detail = '자동으로 뒤늦게 발송하지 않아요. 직접 문자를 보낼 수 있어요.'; }
    if (!phone) { state = 'phone'; label = '번호 확인 필요'; detail = '안심번호 대신 실제 휴대폰 번호를 입력해 주세요.'; }
    if (duplicate) { state = 'duplicate'; label = '같은 번호 중복'; detail = '같은 날 같은 번호로 중복 발송하지 않도록 확인해 주세요.'; }
    if (excluded) { state = 'excluded'; label = '대상에서 제외'; detail = '이 면접일의 리마인드 대상에서 제외했어요.'; }
    if (manual) { state = 'manual'; label = '직접 발송 확인'; detail = '담당자가 문자앱에서 발송했다고 확인한 기록이에요.'; }
    return {candidate, phone, key: reminderKey(candidate.id, day), day, body: reminderText(candidate, settings), scheduledAt: scheduledAt(day, settings.time), state, label, detail, manual, excluded, duplicate};
  });
}

export function manualConfirmation(candidate, day, actor, now = Date.now()) {
  if (!candidate?.id || !validDate(day) || candidate.interviewDate !== day || candidate.deleted || candidate.status !== 'booked') throw Error('면접 일정이 바뀌었어요. 최신 일정을 확인해 주세요.');
  if (day > koreaDay(now)) throw Error('미래 면접일은 발송 완료로 확인할 수 없어요.');
  if (!mobileRecipient(candidate)) throw Error('실제 휴대폰 번호를 먼저 입력해 주세요.');
  if (candidate.reminderManual?.[day]?.confirmedAt) throw Error('이미 직접 발송을 확인한 기록이에요.');
  return {...candidate, reminderManual: {...candidate.reminderManual, [day]: {confirmedAt: now, actor, source: 'manual-confirmation', recipient: mobileRecipient(candidate)}}};
}

// A support/admin leaf correction may not change the candidate's revision.
// Preserve newer confirmations when a previously opened editor saves other fields.
export function preserveReminderManual(current, next) {
  const manual={...next?.reminderManual};
  for(const [day,confirmation] of Object.entries(current?.reminderManual||{})) {
    if(!validDate(day)||!confirmation||typeof confirmation!=='object')continue;
    const incoming=manual[day];
    manual[day]=Number(incoming?.confirmedAt||0)>Number(confirmation.confirmedAt||0)?{...confirmation,...incoming}:{...incoming,...confirmation};
  }
  return Object.keys(manual).length?{...next,reminderManual:manual}:next;
}

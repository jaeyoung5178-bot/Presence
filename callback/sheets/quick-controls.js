import { METRICS, MAX_ROWS, createRow, getPaperNotes, getDonorSummary, setPaperNoteDonor, validateSheet } from './sheet-model.js?v=20261122-font-rehash1';

const minutes = value => /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '') ? Number(value.slice(0, 2)) * 60 + Number(value.slice(3)) : null;
const clock = value => `${String(Math.floor((value % 1440) / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const recorded = row => METRICS.some(key => row[key] !== null && row[key] !== undefined) || !!row.donorCases?.length;
const rangeError = message => { throw new Error(message); };

/** Plan before mutating: recorded rows retain their ID, times, values and cases. */
export function planFieldTimeRange(sheet, startTime, endTime) {
  const start = minutes(startTime), rawEnd = minutes(endTime);
  if (start === null || rawEnd === null) rangeError('몇 시부터 몇 시까지인지 골라 주세요.');
  if (start === rawEnd) rangeError('시작과 종료 시간을 다르게 골라 주세요. 하루 안의 필드 시간을 만들 수 있어요.');
  const end = rawEnd < start ? rawEnd + 1440 : rawEnd;
  const protectedRows = sheet.rows.filter(recorded), reusable = sheet.rows.filter(row => !recorded(row));
  let previousEnd = start;
  const occupied = protectedRows.map(row => {
    const rowStart = minutes(row.time), rowEnd = minutes(row.endTime);
    if (rowStart === null || rowEnd === null || rowStart === rowEnd) rangeError('숫자나 메모가 있는 행의 시작·종료 시간을 먼저 확인해 주세요. 기존 기록은 그대로예요.');
    const from = start + (rowStart - start + 1440) % 1440, to = from + (rowEnd - rowStart + 1440) % 1440;
    if (from < start || to > end) rangeError('선택한 시간 밖에 기존 기록이 있어요. 그 기록을 포함하도록 시작·종료 시간을 골라 주세요.');
    if (from < previousEnd) rangeError('기존 기록의 시간이 겹치거나 순서가 달라요. 해당 행의 시간을 먼저 확인해 주세요.');
    previousEnd = to;
    return { row, from, to };
  });
  const rows = []; let cursor = start, reused = 0;
  const fill = until => {
    while (cursor < until) {
      const to = Math.min(until, Math.floor(cursor / 60) * 60 + 60);
      const source = reusable[reused++];
      rows.push({ ...(source || createRow()), time: clock(cursor), endTime: clock(to) });
      cursor = to;
    }
  };
  for (const { row, from, to } of occupied) { fill(from); rows.push(row); cursor = to; }
  fill(end);
  if (rows.length > MAX_ROWS) rangeError(`시간표는 ${MAX_ROWS}행까지 만들 수 있어요. 기존 기록의 시간을 확인해 주세요.`);
  const validation = validateSheet({ ...sheet, rows });
  if (!validation.valid) rangeError(validation.errors[0].message);
  return { rows, startTime, endTime, overnight: rawEnd < start, minutes: end - start, kept: protectedRows.length };
}

// A draft can contain counts before any hours, or the whole shift in row one.
// Never infer a new time for an already timed row without an explicit choice.
export function planMissingHours(sheet, startTime, endTime) {
  const rows = sheet.rows;
  if (!rows.some(r => recorded(r) && (!r.time || !r.endTime))) return null;
  const plan = planFieldTimeRange({ ...sheet, rows: [] }, startTime, endTime);
  const wholeShift = rows[0]?.time === startTime && rows[0].endTime &&
    plan.rows.slice(1).some(r => r.endTime === rows[0].endTime) &&
    rows.slice(1).every(r => !r.time && !r.endTime) && plan.rows.length > 1;
  const last = rows.findLastIndex(recorded);
  // One extra recorded row may start exactly at the chosen boundary.
  // Its end is unknown, so offer this only as an explicit, labelled action.
  const openLast = last === plan.rows.length && !rows[last].endTime;
  if (openLast) {
    if (rows[last].time === endTime && rows.slice(0,last).every((r,i) => r.time === plan.rows[i].time && r.endTime === plan.rows[i].endTime)) return null;
    plan.rows.push({ time: endTime, endTime: '' });
  }
  if (last >= plan.rows.length) return null;
  for (const [i, row] of rows.entries()) {
    const slot = plan.rows[i];
    if (row.time && row.time !== slot?.time) return null;
    if (row.endTime && row.endTime !== slot?.endTime && !(wholeShift && i === 0)) return null;
    if (slot) plan.rows[i] = { ...row, time: slot.time, endTime: slot.endTime };
  }
  if (!validateSheet({ ...sheet, rows: plan.rows }).valid) return null;
  return { ...plan, kept: rows.filter(recorded).length, wholeShift, openLast };
}

function donorTargets(sheet) {
  const seen = new Set();
  return getPaperNotes(sheet).filter(note => {
    const key = note.kind === 'case' ? `case:${note.rowId}:${note.caseId}` : note.virtual ? `virtual:${note.slot}` : `objection:${note.blockIndex}`;
    if (seen.has(key)) return false;
    seen.add(key); note.key = key; return true;
  });
}

export function mountQuickControls({ getRecords = () => [], getSheet, isReady, onChange, onError }) {
  const timeHost = document.createElement('section');
  timeHost.className = 'quick-field-time'; timeHost.setAttribute('aria-labelledby', 'quick-field-time-title');
  timeHost.innerHTML = `
    <div class="quick-control-heading"><h3 id="quick-field-time-title">필드 시간</h3><span class="quick-time-badge" hidden>다음 날 종료</span></div>
    <button type="button" class="reuse-hours" hidden></button>
    <div class="range-pair">
      <button type="button" data-bound="start">시작 <strong></strong></button><span aria-hidden="true">→</span>
      <button type="button" data-bound="end">종료 <strong></strong></button>
    </div>
    <div class="hour-prompt"><span aria-live="polite"></span><button type="button" class="half-hour" aria-pressed="false">30분 단위</button></div>
    <div class="hour-grid"></div>
    <button type="button" class="fill-missing" hidden></button>
    <div class="hour-actions"><button type="button" data-extra="30">＋ 30분</button><button type="button" data-extra="60">＋ 1시간</button></div>
    <details class="manual-hours"><summary>분 단위로 직접 입력</summary>
      <div class="quick-time-fields"><label class="field">시작<input id="field-time-start" type="time" step="60" aria-label="필드 시작 시간"></label><label class="field">종료<input id="field-time-end" type="time" step="60" aria-label="필드 종료 시간"></label></div>
      <button id="apply-field-time" type="button" class="button secondary">시간표 만들기</button>
    </details>
    <p id="field-time-status" class="quick-control-status" role="status" aria-live="polite"></p>`;
  document.querySelector('#time-rows').before(timeHost);
  const donorHost = document.createElement('section');
  donorHost.className = 'quick-donors'; donorHost.setAttribute('aria-labelledby', 'quick-donors-title');
  donorHost.innerHTML = '<div class="quick-control-heading"><div><h3 id="quick-donors-title">Rehash · 실제 후원자</h3><p>메모에 체크하면 빨간색 표시와 Rehash 결과에 함께 반영돼요.</p></div><output id="quick-donor-count" aria-label="오늘의 후원자 수" aria-live="polite">미확인</output></div><details class="quick-donor-details"><summary>메모별 후원자 선택 <span id="quick-note-count"></span></summary><div id="quick-donor-notes" class="quick-donor-notes"></div></details>';
  document.querySelector('#preview-panel .paper-tools').before(donorHost);
  const startInput = timeHost.querySelector('#field-time-start'), endInput = timeHost.querySelector('#field-time-end'), applyButton = timeHost.querySelector('#apply-field-time'), timeStatus = timeHost.querySelector('#field-time-status'), noteList = donorHost.querySelector('#quick-donor-notes');
  let sheetId = null, timesSignature = '', notesSignature = '', noteTargets = [];
  const timeMessage = (text, error = false) => { timeStatus.textContent = text; timeStatus.classList.toggle('is-error', error); };
  const fillMissing = timeHost.querySelector('.fill-missing');
  const rangePreview = () => {
    fillMissing.hidden = true;
    if (!startInput.value || !endInput.value) { applyButton.disabled = true; timeHost.querySelector('.quick-time-badge').hidden = true; return null; }
    try {
      const plan = planFieldTimeRange(getSheet(), startInput.value, endInput.value);
      applyButton.disabled = !isReady(); timeHost.querySelector('.quick-time-badge').hidden = !plan.overnight;
      return plan;
    } catch (error) {
      applyButton.disabled = true;
      const sheet = getSheet();
      let repair;
      try { repair = planMissingHours(sheet, startInput.value, endInput.value); }
      catch { timeMessage(error.message, true); return null; }
      if (repair) {
        fillMissing.hidden = false;
        fillMissing.textContent = repair.openLast ? repair.endTime + ' 시작 행까지 채우기' : repair.wholeShift ? '첫 행을 시간별로 나누기' : '빈 시간 채우기';
        timeMessage(repair.openLast ? '마지막 행은 시작 시간만 넣어요. 종료까지 넣으려면 시간을 늘려 주세요.' : '기록 순서대로 ' + repair.rows.length + '행에 시간을 넣어요. 숫자와 메모는 유지돼요.');
      } else if (sheet.rows.at(-1)?.time === endInput.value && !sheet.rows.at(-1).endTime && sheet.rows.slice(0,-1).every(r => r.time && r.endTime)) {
        timeMessage('마지막 행의 종료 시간은 비어 있어요. +30분 또는 +1시간으로 마칠 수 있어요.');
      } else if (sheet.rows.some(r => recorded(r) && (!r.time || !r.endTime))) {
        const count = sheet.rows.findLastIndex(recorded) + 1;
        timeMessage(count + '행까지 기록이 있어요. 종료 시간을 늘리거나 각 행의 시간을 확인해 주세요.', true);
      } else timeMessage(error.message, true);
      return null;
    }
  };
  const applyRange = () => {
    if (!isReady()) return;
    const plan = rangePreview(); if (!plan) return;
    getSheet().rows = plan.rows;
    onChange();
    timeMessage(`${plan.startTime}부터 ${plan.overnight ? '다음 날 ' : ''}${plan.endTime}까지 · ${plan.rows.length}행${plan.kept ? ` · 기존 기록 ${plan.kept}행 보존` : ''}`);
  };
  const grid = timeHost.querySelector('.hour-grid'), reuse = timeHost.querySelector('.reuse-hours');
  const halfButton = timeHost.querySelector('.half-hour'), manual = timeHost.querySelector('.manual-hours');
  let bound = 'start', half = false, recent = null, recentSource = null;
  function drawHours() {
    const start = minutes(startInput.value), end = minutes(endInput.value);
    const choosingEnd = bound === 'end' && start !== null;
    const selected = choosingEnd ? end : start;
    const first = choosingEnd ? Math.floor(start / 60) + (half && start % 60 < 30 ? 0 : 1) : 9;
    timeHost.querySelector('.hour-prompt span').textContent = choosingEnd && end !== null ? '종료 시간 변경' : (choosingEnd ? '종료' : '시작') + ' 시간을 누르세요';
    halfButton.textContent = half ? '정각 보기' : '30분 보기';
    halfButton.setAttribute('aria-pressed', String(half));
    for (const b of timeHost.querySelectorAll('[data-bound]')) {
      b.setAttribute('aria-pressed', String(b.dataset.bound === bound));
      b.querySelector('strong').textContent = (b.dataset.bound === 'start' ? startInput : endInput).value || '--:--';
    }
    const hours = Array.from({ length: 12 }, (_, i) => {
      const value = (first + i) * 60 + (half ? 30 : 0);
      const time = clock(value);
      return '<button type="button" data-hour="' + time + '" aria-pressed="' + (value % 1440 === selected) + '">' + (value >= 1440 ? '<small>다음 날</small>' : '') + time + '</button>';
    }).join('');
    if (grid.innerHTML !== hours) grid.innerHTML = hours;
    timeHost.querySelector('.hour-actions').hidden = start === null || end === null;
    for (const b of timeHost.querySelectorAll('button:not(#apply-field-time)')) b.disabled = !isReady();
    timeHost.querySelector('[data-bound="end"]').disabled = !isReady() || start === null;
    reuse.hidden = !recent;
    if (recent) reuse.textContent = '지난 시간표 쓰기　' + recent.join(' – ');
  }
  function changeRange() {
    bound = startInput.value ? 'end' : 'start';
    half = endInput.value.endsWith(':30');
    timeMessage('');
    if (rangePreview()) applyRange();
    drawHours();
  }
  timeHost.addEventListener('click', event => {
    const b = event.target.closest('button');
    if (!b || b === applyButton || !isReady()) return;
    if (b === fillMissing) {
      const plan = planMissingHours(getSheet(), startInput.value, endInput.value);
      if (!plan) return;
      getSheet().rows = plan.rows;
      onChange();
      timeMessage('기존 기록을 유지하고 ' + plan.rows.length + '행의 시간을 채웠어요.');
      return;
    }
    if (b === halfButton) half = !half;
    else if (b.dataset.bound) { bound = b.dataset.bound; half = false; }
    else if (b.dataset.hour && bound === 'start') {
      startInput.value = b.dataset.hour;
      endInput.value = '';
      bound = 'end'; half = false;
      timeMessage(''); rangePreview();
    } else {
      if (b === reuse && recent) [startInput.value, endInput.value] = recent;
      else if (b.dataset.extra) {
        const start = minutes(startInput.value), end = minutes(endInput.value);
        const duration = (end - start + 1440) % 1440 + Number(b.dataset.extra);
        if (duration >= 1440) return timeMessage('하루 미만으로 설정해 주세요.', true);
        endInput.value = clock(start + duration);
      } else if (b.dataset.hour) endInput.value = b.dataset.hour;
      changeRange(); return;
    }
    drawHours();
  });
  startInput.addEventListener('change', changeRange); endInput.addEventListener('change', changeRange); applyButton.addEventListener('click', applyRange);
  const changeDonor = event => {
    const input = event.target.closest('[data-quick-note]'); if (!input || !isReady()) return;
    const target = noteTargets[Number(input.dataset.quickNote)]; if (!target) return;
    try { setPaperNoteDonor(getSheet(), target, input.checked); onChange(); sync(); }
    catch (error) { sync(); onError(error.message); }
  };
  noteList.addEventListener('change', changeDonor);
  function sync() {
    const sheet = getSheet(), changedSheet = sheetId !== sheet.id;
    if (changedSheet) {
      sheetId = sheet.id; timesSignature = ''; notesSignature = ''; timeMessage('');
      half = false; manual.open = false;
    }
    const records = getRecords();
    if (changedSheet || records !== recentSource) {
      recentSource = records; recent = null;
      for (const record of records) {
        if (record.id === sheet.id || !record.rows) continue;
        const timed = record.rows.filter(row => row.time || row.endTime);
        const from = timed[0]?.time, to = timed.at(-1)?.endTime;
        if (minutes(from) !== null && minutes(to) !== null && from !== to) { recent = [from, to]; break; }
      }
    }
    const nextTimes = JSON.stringify(sheet.rows.map(row => [row.id, row.time, row.endTime]));
    if (nextTimes !== timesSignature) {
      const timed = sheet.rows.filter(row => row.time || row.endTime);
      startInput.value = timed[0]?.time || '';
      endInput.value = timed.at(-1)?.endTime || (timed.length > 1 && timed.at(-2).endTime === timed.at(-1).time ? timed.at(-1).time : '');
      timesSignature = nextTimes;
    }
    startInput.disabled = endInput.disabled = !isReady();
    if (changedSheet) {
      bound = startInput.value ? 'end' : 'start';
      half = endInput.value.endsWith(':30');
    }
    rangePreview(); drawHours();
    noteTargets = donorTargets(sheet);
    const summary = getDonorSummary(sheet), nextNotes = JSON.stringify(noteTargets.map(note => [note.key, note.text]));
    donorHost.querySelector('#quick-donor-count').textContent = summary.count === null ? '미확인' : `${summary.count}명`;
    donorHost.querySelector('#quick-note-count').textContent = noteTargets.length ? `${noteTargets.length}개` : '';
    if (notesSignature !== nextNotes) {
      notesSignature = nextNotes; noteList.replaceChildren();
      if (!noteTargets.length) { const empty = document.createElement('p'); empty.className = 'quick-donor-empty'; empty.textContent = 'Close를 기록하면 메모 번호가 생겨요. 오른쪽 메모를 눌러 내용과 후원자를 바로 기록할 수 있어요.'; noteList.append(empty); }
      noteTargets.forEach((note, index) => {
        const label = document.createElement('label'); label.className = 'quick-donor-note';
        const input = document.createElement('input'); input.type = 'checkbox'; input.dataset.quickNote = index; input.setAttribute('aria-label', `${index + 1}번째 메모 후원자`);
        const copy = document.createElement('span'), title = document.createElement('strong'), body = document.createElement('span');
        title.textContent = '후원자'; body.textContent = note.text; body.title = note.text; copy.append(title, body); label.append(input, copy); noteList.append(label);
      });
    }
    noteList.querySelectorAll('[data-quick-note]').forEach((input, index) => {
      const note = noteTargets[index]; input.indeterminate = !!note?.donorShared; input.checked = !input.indeterminate && !!note?.donor; input.disabled = !isReady();
      input.setAttribute('aria-checked', input.indeterminate ? 'mixed' : String(input.checked));
      input.closest('label').classList.toggle('is-donor', !!note?.donor);
      input.closest('label').querySelector('strong').textContent = input.indeterminate ? '후원자 · 기존 공유 표시' : '후원자';
    });
    if (changedSheet) donorHost.querySelector('details').open = noteTargets.length > 0 && noteTargets.length <= 4;
  }
  function reset() { sheetId = null; sync(); }
  sync();
  return { sync, reset, destroy() { startInput.removeEventListener('change', changeRange); endInput.removeEventListener('change', changeRange); applyButton.removeEventListener('click', applyRange); noteList.removeEventListener('change', changeDonor); timeHost.remove(); donorHost.remove(); } };
}

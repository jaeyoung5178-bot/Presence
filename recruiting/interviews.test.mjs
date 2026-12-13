import assert from 'node:assert/strict';import {parseInterviews,importedCandidate,interviewKey} from './interviews.js';import {metrics,kakao} from './model.js';
const text='26.10.25 (월) 오전 11시\n테스트가 24세 여 010-0000-0001\n\n26.10.26 (화) 오전 11시\n테스트나 20대 남 010-0000-0002\n\n26.10.30 (금) 오전 11시\n테스트다 27세 남 010-0000-0003\n테스트라 30세 여 010-0000-0004\n테스트마 26세 남 010-0000-0005';
const parsed=parseInterviews(text);assert.equal(parsed.warnings.length,0);assert.equal(parsed.records.length,5);assert.equal(parsed.records[0].interviewDate,'2026-10-25');assert.equal(parsed.records[1].age,'20대');const cs=parsed.records.map(r=>importedCandidate(r,'검증담당자'));assert.equal(metrics(cs,'2026-10-25').opens,0);assert.equal(metrics(cs,'2026-10-25').booked,0);assert.equal(new Set(cs.map(interviewKey)).size,5);const msg=kakao(cs);assert(msg.includes('26.10.25 (일) 오전 11시'));assert(msg.includes('26.10.26 (월) 오전 11시'));assert.equal(msg.match(/26.10.30/g).length,1);assert(parseInterviews('26.02.31 오전 11시\n테스트 24세 남 010-0000-0000').warnings.length>0);assert.equal(parseInterviews('26.10.26 오후 12시 30분\n테스트 24세 남 010-0000-0000').records[0].interviewTime,'12:30');console.log('Interview import: 12 assertions passed');

const mixed = parseInterviews('2026-12-14 오전 11시\n검증가 010-0000-0001\n검증나 20대 남 010 0000 0002\n검증다 01000000003');
assert.deepEqual(mixed.warnings, []);
assert.equal(mixed.records.length, 3);
assert.deepEqual(mixed.records[0], {
  name:'검증가', mobile:'010-0000-0001', age:'', gender:'',
  interviewDate:'2026-12-14', interviewTime:'11:00'
});
assert.equal(mixed.records[1].gender, '남');
assert.equal(mixed.records[2].mobile, '01000000003');
const imported=mixed.records.map(r=>importedCandidate(r,'검증담당자','2026-12-12'));
assert(imported.every(c=>!c.contactOpened));
assert.equal(metrics(imported,'2026-12-12').booked,3);
assert.equal(metrics(imported,'2026-12-12').opens,0);
assert.equal(interviewKey(imported[0]),interviewKey({...imported[0],mobile:'01000000001',age:'20대',gender:'남'}));
for(const bad of ['검증가 010-0000-000','검증가 24세 010-0000-0000','검증가 남 01000000000','010-0000-0001']){
  const result=parseInterviews('26.12.14 오전 11시\n'+bad);
  assert.equal(result.records.length,0);
  assert.equal(result.warnings.length,1);
}
assert.equal(parseInterviews('검증가 01000000001').records.length,0);
console.log('Short and mixed interview formats, duplicate keys and booking metrics passed');

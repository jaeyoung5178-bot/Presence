import test from 'node:test';
import assert from 'node:assert/strict';
import {prWeeks} from './pr-week.js';

const korea = s => Date.parse(s + '+09:00');
const monday = korea('2026-12-14T08:30');
const row = (name, mobile, data = {}) => ({
  name, mobile, age:'25세', gender:'여', status:'booked',
  interviewDate:'2026-12-14', interviewTime:'11:00', note:'내부 전용',
  rejectionReason:'비공개', career:'개인 기록', bookedDate:'2026-11-25', ...data
});

test('group time slots, retain all booking days, normalize mobiles and only share intended fields',()=>{
  const rows = [
    row('다온','01000000003',{interviewDate:'2026-12-15',interviewTime:'12:30',age:'20대'}),
    row('가온','010-0000-0001',{age:'', gender:''}),
    row('가온','+82 10 0000 0001',{age:25}),
    row('나래','01000000002',{gender:'남',bookedDate:'2026-12-14'}),
    row('라온','010 0000 0004',{interviewTime:'14:05',age:'',gender:''}),
    row('라온','010 0000 0004',{interviewTime:'14:05',age:'',gender:''})
  ];
  const [w]=prWeeks(rows,monday);
  assert.deepEqual([w.start,w.end,w.count,w.incomplete],['2026-12-14','2026-12-20',4,1]);
  assert.equal(w.text,[
    '26.12.14 (월) 오전 11시','가온 25세 여 010-0000-0001','나래 25세 남 010-0000-0002','',
    '26.12.14 (월) 오후 2시 5분','라온 010-0000-0004','',
    '26.12.15 (화) 오후 12시 30분','다온 20대 여 010-0000-0003'
  ].join('\n'));
  assert.equal(rows[0].mobile,'01000000003');
});

test('current and next Seoul week across year and midnight',()=>{
  const days = ['2026-12-27','2026-12-28','2027-01-03','2027-01-04'];
  const rows=days.map(interviewDate=>row('가온','01000000000',{interviewDate}));
  const weeks=prWeeks(rows,korea('2026-12-27T23:59'));
  assert.deepEqual(weeks.map(w=>w.count),[0,2]);
  assert.equal(weeks[0].text,'');
  assert.deepEqual(prWeeks(rows,korea('2026-12-28T00:00')).map(w=>w.count),[2,1]);
  assert.deepEqual(prWeeks(rows,korea('2027-01-03T11:01')).map(w=>w.count),[0,1]);
});

test('skip past slots, non-bookings and invalid dates, allow different times with same name',()=>{
  const rows = ['cancelled','rejected','noShow','showed','starter','new','absent'].map((status,i)=>row('제외','0100000000'+i,{status}));
  rows.push(...[{deleted:true},{interviewDate:'2026-12-13'},{interviewTime:'08:29'},{interviewTime:'99:99'},{interviewDate:'2026-12-32'},{interviewDate:'2026-12-28'}].map(opts=>row('제외','01000000007',opts)));
  rows.push(row('가온','01000000000',{interviewTime:'08:30'}),row('가온','01000000001',{interviewTime:'09:00'}));
  const [w,next]=prWeeks(rows,monday);
  assert.equal(w.count,2);
  assert.equal(next.count,0);
  assert.doesNotMatch(w.text,/제외/);
  assert.equal(prWeeks(rows,korea('2026-12-14T08:31'))[0].count,1);
  assert.doesNotMatch(prWeeks([row('테스트','',{age:null,gender:'',phone:'050700000001'})],monday)[0].text,/null|undefined/);
});

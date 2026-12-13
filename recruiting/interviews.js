import {validDate,uid,TODAY} from './model.js?v=20261025-1';
function parsePerson(line){
  const full=line.match(/^(.+?)\s+(\d{1,3}\s*(?:세|대))\s+(남|여)\s+(01[016789][-\s]?\d{3,4}[-\s]?\d{4})\s*$/);
  if(full)return {name:full[1].trim(),age:full[2].replace(/\s/g,''),gender:full[3],mobile:full[4].replace(/\s/g,'')};
  // Keep the short format strict so partial demographics don't become part of the name.
  const short=line.match(/^(\p{L}[\p{L}\p{M}·.'-]{0,79})\s+(01[016789][-\s]?\d{3,4}[-\s]?\d{4})$/u);
  return short?{name:short[1],age:'',gender:'',mobile:short[2].replace(/\s/g,'')}:null;
}
export function parseInterviews(text){let schedule=null;const records=[],warnings=[];for(const raw of String(text).split(/\r?\n/)){const line=raw.trim();if(!line)continue;const date=line.match(/^(\d{2}|\d{4})[.\-/]\s*(\d{1,2})[.\-/]\s*(\d{1,2})\.?\s*(?:\([일월화수목금토]\))?\s*(오전|오후)?\s*(\d{1,2})(?::(\d{2})|시(?:\s*(\d{1,2})분)?)?/);if(date){const year=date[1].length===2?'20'+date[1]:date[1],day=`${year}-${date[2].padStart(2,'0')}-${date[3].padStart(2,'0')}`;let hour=Number(date[5]),minute=Number(date[6]||date[7]||0);if(date[4]==='오후'&&hour<12)hour+=12;if(date[4]==='오전'&&hour===12)hour=0;if(!validDate(day)||hour>23||minute>59){warnings.push('날짜·시간을 확인해 주세요: '+line);schedule=null;}else schedule={interviewDate:day,interviewTime:`${String(hour).padStart(2,'0')}:${String(minute).padStart(2,'0')}`};continue;}const person=parsePerson(line);if(!person||!schedule){warnings.push('해석하지 못한 줄: '+line);continue;}records.push({...schedule,...person});}return {records,warnings};}
export function importedCandidate(record,recruiter,bookedDate=''){const id=uid(),eventId=uid(),known=validDate(bookedDate);return {id,createdAt:Date.now(),...record,phone:'',url:'',education:'',career:'',wish:'',note:'인터뷰 로그에서 등록',relate:'',recruiter,status:'booked',bookedDate:known?bookedDate:'',contactOpened:false,nextDate:'',events:{[eventId]:{id:eventId,type:known?'booked':'imported',day:known?bookedDate:TODAY(),at:Date.now()}},revision:0};}
export function interviewKey(c){return `${String(c.mobile||'').replace(/\D/g,'')}/${c.interviewDate}/${c.interviewTime}`;}

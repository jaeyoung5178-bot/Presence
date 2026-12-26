// Owner-only page, deployed at /recruiting/office/. Never return authentication data.
export {hubTask,owner,checkRequest}
async function owner(){
 if(window!==top||location.origin!=='https://hub.presence.co.kr'||location.pathname!=='/recruiting/office/'||location.search)return false
 const {auth}=await import('../store.js?v=20261130-reminders1')
 const user=await auth.restore()
 return user?.uid==='admin'&&user.status==='active'
}
const allowed={
 hubLead:['id','name','source','sourceUrl','phone','age','motivation'],
 hubBooking:['id','name','source','sourceUrl','phone','age','appointment','callDate','recruiter','gender'],
 sheet:['id','name','source','phone','age','gender','appointment','callDate','recruiter'],
 showupCheck:['id','phone','name','appointment']
}
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(v)
function checkRequest(m){
 if(m?.op!=='review'||!uuid(m.id)||!Number.isFinite(m.approvedAt)||m.approvedAt>Date.now()+30000||Date.now()-m.approvedAt>900000||!Object.hasOwn(allowed,m.type))return false
 const fields=allowed[m.type],p=m.payload
 if(!p||typeof p!=='object'||Object.keys(p).length!==fields.length||!uuid(p.id))return false
 if(!fields.every(k=>Object.hasOwn(p,k)&&typeof p[k]==='string'&&p[k].length<=1200&&!/[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(p[k])&&(k==='motivation'||!p[k].includes('\n'))))return false
 if(!p.name.trim()||p.name.length>80||p.phone&&!/^0\d{8,11}$/.test(p.phone)||p.gender&&!['남','여'].includes(p.gender))return false
 return true
}


async function hubTask({type,payload:p,approvedAt}){
 let cloud,wrote=false
 const fail=message=>({ok:false,message})
 if(window!==top||location.href.split('#')[0]!=='https://hub.presence.co.kr/recruiting/office/'||document.hidden||!navigator.onLine)return fail('Hub 기본 화면을 열고 온라인 상태를 확인하세요.')
 const sheet=type==='sheet'||type==='showupCheck'
 const read=type==='showupCheck'
 const lead=type==='hubLead'
 const fresh=()=>Date.now()-approvedAt<900000&&!document.hidden&&!document.querySelector('dialog[open]')
 const digits=x=>String(x||'').replace(/\D/g,'')
 try{
   const {auth,createCloud}=await import('../store.js?v=20261130-reminders1')
   const user=await auth.restore()
   if(user?.uid!=='admin'||user.status!=='active')return fail('리쿠르팅 Hub에 활성 대표 계정으로 로그인하세요.')
   let data
   cloud=await createCloud(user,x=>{data=x},()=>{})
   for(let i=0;!data&&i<100;i++)await new Promise(resolve=>setTimeout(resolve,100))
   if(!data)return fail('저장소를 불러오지 못했습니다. 온라인 상태를 확인하세요.')
   const list=()=>Object.values(data.candidates||{})
   if(type==='panel'){
     const rows=list().filter(x=>!x.deleted&&x.contactOpened===false&&x.status==='new'&&/^office-[a-f0-9-]{36}$/.test(x.id)&&!Object.values(x.events||{}).some(e=>e.type==='opened')).map(x=>({id:x.id,name:x.name,source:x.channel||''}))
     if(!await owner())return fail('활성 대표 계정을 확인하세요.')
     return {ok:true,rows}
   }
   if(!fresh())return fail('Hub에서 편집 창을 닫고 승인 시간을 확인하세요.')
   const model=await import('../model.js?v=20261118-training1')
   const {normalizeResumeURL}=await import('../resume-sources.js?v=20261101-alba-applicants1')
   const source=p.sourceUrl?normalizeResumeURL(p.sourceUrl):null
   if(p.sourceUrl&&!source||source&&p.source&&source.channel!==p.source)return fail('지원 경로와 이력서 원본 상세 주소를 확인하세요. Hub가 인식하는 이력서 링크만 연결합니다.')
   if(!p.phone&&!source)return fail('같은 지원자인지 확인할 번호 또는 이력서 상세 주소가 필요해요.')
   const id='office-'+p.id
   const [day,clock]=(p.appointment||'').split('T')
   if(!lead&&(!model.validDate(day)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)||!/^01[016789]\d{7,8}$/.test(p.phone)))return fail('실제 휴대폰 번호와 면접 일정을 확인해 주세요.')
   if(p.callDate&&(!model.validDate(p.callDate)||p.callDate>model.TODAY()||p.callDate>day))return fail('실제로 부킹한 날짜를 확인하세요. 모르면 비워 두세요.')
   const name=p.name.trim()
   const matches=()=>list().filter(x=>x.id===id||(p.phone&&[x.phone,x.mobile].some(n=>digits(n)===p.phone))||source&&model.sameSource(x,{url:source.url})||x.name===name&&!x.mobile&&!x.phone)
   const existing=matches()
   if(existing.some(x=>x.deleted))return fail('같은 정보가 휴지통에 있습니다. 원본을 먼저 확인하세요.')
   if(existing.length>1)return fail('후보자가 여러 명입니다. Hub에서 중복 기록을 확인하세요.')
   const old=existing[0]
   if(old&&(!Number.isInteger(old.revision)||old.revision<1))return fail('기존 기록의 버전을 확인할 수 없습니다. Hub에서 직접 확인하세요.')
   if(old&&(old.name!==name||p.phone&&old.mobile&&digits(old.mobile)!==p.phone||source&&old.url&&!model.sameSource(old,{url:source.url})))return fail('기존 지원자 정보와 일치하지 않습니다.')
   if(sheet){
     if(old&&(old.interviewDate&&old.interviewDate!==day||old.interviewTime&&old.interviewDate&&old.interviewTime!==clock||old.status==='cancelled'))return fail('Hub의 기존 일정이나 취소 기록을 확인하세요.')
     const c={id,name,mobile:p.phone,interviewDate:day,interviewTime:clock,status:'booked'}
     const target=day.slice(2,4)+'년 '+Number(day.slice(5,7))+'월'
     if(!confirm(`Presence Office · 인터뷰로그 조회\n${target} · ${name} · ${p.phone}\n${day} ${clock} 한국 시간\n\n등록 여부와 참석 표시만 확인할까요?`))return fail('조회하지 않았습니다.')
     if(!fresh()||!await owner())return fail('계정과 승인 시간을 확인하세요.')
     const {createSheetSync}=await import('../sheet-sync.js?v=20261118-training1')
     let observed=null
     // Reuse the official capability-checked pull. Capture only the temporary
     // candidate's receipt. No save against the signed-in Hub or the sheet.
     const sync=createSheetSync({all:()=>[c],settings:()=>data.settings||{},save:async next=>{observed=next.sheetState},onStatus:()=>{},canPull:()=>true,demo:()=>false})
     await sync.run()
     sync.stop()
     if(observed&&observed.sheet===target&&Number.isInteger(observed.row)&&observed.row>=2&&typeof observed.showed==='boolean'){
       const evidence=`${target} ${observed.row}행 · ${observed.showed?'참석 O':'O 표시 없음'}`
       return {ok:true,showed:observed.showed,message:'일치하는 한 건을 확인했어요. '+evidence+' · 쓰기 없음',evidence}
     }
     if(read)return fail('일치하는 단일 행을 확인하지 못했습니다. 중복이나 연결 상태를 확인하세요. 미참석으로 간주하지 않습니다.')
     const manual={ok:true,manualRow:true,message:'일치하는 단일 행이 없습니다. 중복 여부와 연결 상태를 직접 확인하세요. 기존 행이 없을 때만 14열을 복사해 새 행에 붙여넣으세요.'}
     return manual
   }
   if(old&&(lead||old.id!==id||old.status!=='new'||old.interviewDate||old.contactOpened!==false||Object.values(old.events||{}).some(e=>e.type==='booked')))return fail('기존 기록이 있습니다. 중복 생성하지 않았어요. Hub에서 직접 확인하세요.')
   const c=old?structuredClone(old):{id,createdAt:Date.now(),name,events:{},status:'new',contactOpened:false,interviewDate:'',interviewTime:'',phone:'',mobile:'',url:'',channel:'',age:'',gender:'',note:'',recruiter:''}
   if(p.phone)c[/^01[016789]\d{7,8}$/.test(p.phone)?'mobile':'phone']=p.phone
   if(source)c.url=source.url
   c.channel=p.source||c.channel||''
   c.age=p.age||c.age||''
   if(lead)c.note=p.motivation||''
   else{
     c.gender=p.gender||''
     c.recruiter=p.recruiter||''
     c.interviewDate=day
     c.interviewTime=clock
     c.reminderExcludedDates={...c.reminderExcludedDates,[day]:true}
     if(p.callDate)Object.assign(c,model.transition(c,'booked',p.callDate))
     else c.status='booked'
   }
   if(model.validate(c,old))return fail('Hub의 필수 항목 검증을 통과하지 못했어요. 원본을 확인하세요.')
   const summary=[lead?'열람 대기 · 열람 횟수 변경 없음':old?'열람 대기 → 면접 부킹':'면접 부킹',name,c.mobile,c.phone,c.channel,c.url,c.age,lead?c.note:c.gender,c.recruiter,!lead?day+' '+clock+' 한국 시간':'',!lead?'부킹일 · '+(p.callDate||'비움 (실적 집계 제외)'):'',!lead?'Hub 당일 자동 문자 제외':''].filter(Boolean).join('\n')
   if(!confirm(`Presence Office · 본인 Hub에 한 건 저장\n\n${summary}\n\n이대로 저장할까요?`))return fail('저장하지 않았습니다.')
   if(!fresh()||!await owner()||matches().length!==existing.length||matches()[0]?.id!==old?.id||matches()[0]?.revision!==old?.revision||matches()[0]?.deleted)return fail('계정이나 지원자 기록이 변경됐습니다. 최신 상태를 확인하세요.')
   wrote=true
   const receipt=await cloud.save(id,c,old?.revision||0)
   if(receipt?.id!==id||receipt.name!==name||receipt.status!==c.status||receipt.revision!==(old?.revision||0)+1||!lead&&(receipt.interviewDate!==day||receipt.interviewTime!==clock||receipt.reminderExcludedDates?.[day]!==true))return fail('저장 응답이 일치하지 않아요. Hub 기록을 직접 확인하세요.')
   const evidence=`Hub ${lead?'열람 대기':'면접 부킹'} · ${id} · 버전 ${receipt.revision}`
   return {ok:true,message:'Hub에서 저장을 확인했습니다.',evidence}
 }catch{return fail(wrote?'저장 결과가 불확실합니다. 재요청하지 말고 원본을 확인하세요.':'Hub 로그인과 연결 도구 버전을 확인하세요.')}
 finally{cloud?.close()}
}


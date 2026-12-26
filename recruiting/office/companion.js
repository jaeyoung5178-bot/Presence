import {owner,checkRequest,hubTask} from './office-action.js'

const $=s=>document.getElementById(s)
const parentTab=window.opener
const origin=location.hash==='#local'?'http://127.0.0.1:4317':location.hash==='#hosted'?'https://presence-office.jaeyoung5178.chatgpt.site':''
const canLink=!!(parentTab&&origin&&window===top)
const fields={name:'이름',source:'지원 경로',sourceUrl:'원본',phone:'연락처',age:'나이',gender:'성별',appointment:'면접 · KST',callDate:'부킹일',recruiter:'담당자',motivation:'지원 동기'}
const title={hubLead:'열람 대기 등록',hubBooking:'면접 부킹',sheet:'인터뷰로그 중복 확인',showupCheck:'참석 여부 확인'}
let nonce='',used=false,started=false,timer,expire
function text(tag,label,container){
 const node=document.createElement(tag)
 node.textContent=label;container.append(node)
 return node
}
function button(label,fn,strong=false){
 const el=text('button',label,$('actions'));el.onclick=fn
 if(strong)el.className='strong'
}
function view(heading,info){
 $('title').textContent=heading
 $('state').textContent=info
 for(const id of ['summary','actions','leads'])$(id).replaceChildren()
 $('summary').hidden=$('waiting').hidden=true
}
function closeButton(){
 button('Office로 돌아가기',()=>{
   if(canLink)window.close()
   $('state').textContent='이 탭을 닫고 이전 Office 탭으로 돌아가세요.'
 })
}
function login(){
 view('대표 계정 로그인이 필요해요','기존 리쿠르팅 Hub에 로그인한 뒤 이 탭으로 돌아와 다시 확인하세요. 이 화면에서는 비밀번호를 입력받지 않습니다.')
 const a=text('a','리쿠르팅 Hub 열기',$('actions'))
 a.href='../';a.target='_blank';a.rel='noopener noreferrer'
 button('로그인 다시 확인',init,true)
 if(canLink)closeButton()
}
function notify(op,extra={}){
 if(canLink&&!parentTab.closed)parentTab.postMessage({service:'presence-office-hub',nonce,op,...extra},origin)
}
function finish(result){
 clearTimeout(expire)
 view(result.ok?'검토 결과':'확인 필요',result.message)
 notify('result',{result:{ok:result.ok===true,message:result.message,evidence:result.evidence||'',showed:result.showed===true,manualRow:result.manualRow===true}})
 closeButton()
}
function stop(){finish({ok:false,message:'요청을 취소했습니다. 반영한 내용이 없습니다.'})}
async function execute(m){
 if(started)return
 started=true;clearTimeout(expire)
 view('원본 확인 중','계정과 기존 기록을 대조하고 있습니다. 결과가 나올 때까지 이 탭을 닫지 마세요.')
 try{
   if(!await owner()||!checkRequest(m)||parentTab.closed)return finish({ok:false,message:'로그인 또는 승인 시간을 확인하세요. Office에서 다시 시작해 주세요.'})
   const run=()=>hubTask(m)
   const result=navigator.locks?await navigator.locks.request('presence-recruiting-office',{ifAvailable:true},lock=>lock?run():{ok:false,message:'다른 창에서 검토 중입니다.'}):await run()
   finish(result)
 }catch{finish({ok:false,message:'처리 결과를 확인할 수 없습니다. 다시 요청하기 전에 원본을 확인하세요.'})}
}
async function receive(event){
 if(!canLink||!nonce||used||event.origin!==origin||event.source!==parentTab||event.data?.service!=='presence-office-hub'||event.data.nonce!==nonce||event.data.op!=='review')return
 used=true;clearTimeout(timer)
 const m=event.data
 if(!checkRequest(m))return finish({ok:false,message:'승인 시간이 지났거나 입력 정보가 맞지 않습니다.'})
 try{if(!await owner())return login()}catch{return login()}
 const reading=m.type==='sheet'||m.type==='showupCheck'
 view(title[m.type],reading?'일치하는 한 건의 행과 O 표시만 조회합니다. 시트와 Hub를 수정하지 않습니다.':m.type==='hubLead'?'열람 전 상태로 저장합니다. 열람 횟수는 늘어나지 않습니다.':'Hub의 당일 자동 문자는 제외합니다. 실제 부킹일이 없으면 실적에 집계하지 않습니다.')
 $('summary').hidden=false
 for(const [k,label] of Object.entries(fields))if(Object.hasOwn(m.payload,k)){
   text('dt',label,$('summary'))
   text('dd',k==='appointment'?m.payload[k].replace('T',' '):m.payload[k]||'미입력',$('summary'))
 }
 button(reading?'이 한 건 조회':'이 한 건 저장 검토',()=>execute(m),true)
 button('취소',stop)
 expire=setTimeout(()=>finish({ok:false,message:'검토 기한이 지나 입력한 내용을 지웠습니다.'}),Math.max(0,Math.min(5*60e3,m.approvedAt+900000-Date.now())))
}
async function leads(){
 view('열람 대기 확인','열람 전 지원자를 불러오는 중입니다.')
 try{
   const result=await hubTask({type:'panel'})
   if(!result.ok)return login()
   view('대표 계정 연결됨','Office에서 한 건을 승인하면 이 화면에서 검토할 수 있습니다.')
   $('waiting').hidden=false
   if(!result.rows.length)text('p','아직 열람 대기 중인 지원자가 없어요.',$('leads'))
   for(const r of result.rows){
     const a=text('a',[r.name,r.source].filter(Boolean).join(' · '),$('leads'))
     a.href='../#candidate/'+encodeURIComponent(r.id)
   }
   button('목록 새로고침',leads)
   button('목록 숨기기',init)
 }catch{login()}
}
function disconnected(){
 view('Office 연결을 확인하세요','Office와 같은 브라우저에서 새 탭을 허용한 뒤 Office로 돌아가 다시 여세요. 연결이 어렵다면 직접 처리와 복사 기능을 사용하세요.')
 closeButton()
}
async function init(){
 clearTimeout(timer)
 view('로그인 확인 중','기존 리쿠르팅 Hub 계정을 확인합니다.')
 try{if(!await owner())return login()}catch{return login()}
 if(!origin){
   view('대표 계정 연결됨','Office에서 대기 상태로 저장한 지원자만 확인할 수 있어요.')
   button('열람 대기 목록 보기',leads,true)
   return
 }
 if(!canLink||parentTab.closed||used)return disconnected()
 view('Office 연결 중','승인한 한 건만 기다리고 있어요.')
 nonce=crypto.randomUUID()
 notify('ready')
 timer=setTimeout(()=>{used=true;disconnected()},30000)
}
addEventListener('message',receive)
addEventListener('pagehide',()=>{used=true;nonce='';clearTimeout(timer);clearTimeout(expire);view('검토 종료','필요한 경우 Office에서 다시 열어 주세요.')})
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
init()


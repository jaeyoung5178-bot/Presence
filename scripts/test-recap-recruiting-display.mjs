import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const modelURL='data:text/javascript;base64,'+Buffer.from(read('assets/recap-keynote/model.js')).toString('base64'),M=await import(modelURL);
const raw='유효 부킹 3·쇼업 2 · 실제 첫 필드 5명 · 외부 리쿠르터 2명 · 귀속 확인 중 2명 · 담당 확인 3명·미확인 2명 · 등록 4 중 취소 1 제외';
assert.equal(M.cleanRecruitingCaption(raw),'유효 부킹 3 · 쇼업 2 · 실제 첫 필드 5명 · 등록 4 중 취소 1 제외');
for(const keep of ['급여 미확인 원본 확인','정산 미확인 필드: 예시 2건/3일','담당 확인 후 전화하기','귀속을 논의한 회의 원고','리젝 입력 확인분 기준'])assert.equal(M.cleanRecruitingCaption(keep),keep);
assert.equal(M.cleanRecruitingCaption('담당 미확인 0명 · 외부리쿠르터 0명 · 11월 첫필드 5명'),'11월 첫필드 5명');
assert.equal(M.cleanRecruitingCaption('담당 확인 합계'),'기록 합계');assert.equal(M.cleanRecruitingCaption(''),'');
class Slide{constructor(){this.calls=[];}addText(...a){this.calls.push(['text',...a]);}addShape(...a){this.calls.push(['shape',...a]);}addTable(...a){this.calls.push(['table',...a]);}addChart(...a){this.calls.push(['chart',...a]);}addNotes(){}}
class Pptx{constructor(){this._slides=[];this.ChartType={line:'line'};}addSlide(){const s=new Slide();this._slides.push(s);return s;}}
const pptxSource=read('assets/recap-keynote/pptx-export.js').replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`),P=await import('data:text/javascript;base64,'+Buffer.from(pptxSource).toString('base64'));
const draft={version:1,month:'2031-03',weeks:M.schedule('2031-03'),members:[{id:'example',name:'예시',role:'LR',days:2,scores:[3,0,0,0],incomeWeeks:[0,0,0,0],rejectWeeks:M.schedule('2031-03').map(()=>({cl:0,sw:0,clResub:0,swResub:0}))}],roster:[],tree:[],events:[],wins:[],challenges:[],learning:[],promotions:[],callbacks:{},callbackDays:{},qc:{},icPlans:{},goals:{},notes:{},recruiting:{rows:[{id:'example',name:'예시',booking:3,showup:2,starter:1}],firstFieldCohort:{month:'2031-03',count:5,externalVerified:2,unattributed:2}},sourceNotes:{financialScope:{compactTables:true},recruitingCaption:raw}};
const before=JSON.stringify(draft),summary=M.reportRecruiting(draft),pptx=P.buildPptx({draft,views:[{id:'recruit',key:'recruit:main:0',c:1}]},Pptx);
assert.equal(summary.firstFieldCohort.count,5);assert.equal(summary.firstFieldCohort.externalVerified,2);assert.equal(summary.firstFieldCohort.unattributed,2);assert.equal(JSON.stringify(draft),before);
const visible=JSON.stringify(pptx._slides[0].calls);assert(!/외부.?리쿠르터|귀속 확인 중|담당 확인 \d|미확인 \d/.test(visible));assert(visible.includes('실제 첫 필드 5명'));assert(visible.includes('기록 합계'));
const withOverride=structuredClone(draft);withOverride.layout={'recruit:main:0':{'2-2':{t:'사용자 설명 · 외부 리쿠르터 2명 · 첫 필드 5명'}}};
const overridePptx=P.buildPptx({draft:withOverride,views:[{id:'recruit',key:'recruit:main:0',c:1}]},Pptx),texts=overridePptx._slides[0].calls.filter(c=>c[0]==='text').map(c=>c[1]);assert(texts.includes('사용자 설명 · 첫 필드 5명'));assert.equal(withOverride.layout['recruit:main:0']['2-2'].t,'사용자 설명 · 외부 리쿠르터 2명 · 첫 필드 5명');
const app=read('assets/recap-keynote/app.js');assert(app.includes("el.hasAttribute('data-recruiting-caption')?M.cleanRecruitingCaption(o.t):o.t"));assert(app.includes("title==='첫필드 인원'?' data-recruiting-caption':''"));
console.log('PASS display-only recruiting attribution cleanup, preserved first-field totals/source metadata/manuscript, unrelated missing-data notices retained, native layout text cleanup');

const context={M,draft:{},getComputedStyle:()=>({fontSize:'16px'}),view:()=>({id:'recruit'}),directEditing:()=>false,unitPx:()=>1};vm.createContext(context);vm.runInContext(app.slice(app.indexOf('function applyOne('),app.indexOf('function leListHtml(')),context);
const leaf=()=>({children:[],style:{},attributes:new Set(['data-recruiting-caption']),hasAttribute(k){return this.attributes.has(k);},toggleAttribute(k,on){if(on)this.attributes.add(k);else this.attributes.delete(k);}});
const captionLeaf=leaf(),layout={t:'첫 필드 5명 · 외부 리쿠르터 2명 · 귀속 확인 중 2명'};context.applyOne(captionLeaf,layout);assert.equal(captionLeaf.textContent,'첫 필드 5명');assert.equal(layout.t,'첫 필드 5명 · 외부 리쿠르터 2명 · 귀속 확인 중 2명');
const footerLeaf=leaf();context.applyOne(footerLeaf,{t:'담당 확인 합계'});assert.equal(footerLeaf.textContent,'기록 합계');
console.log('PASS existing display overrides cleaned without mutating saved layout text');

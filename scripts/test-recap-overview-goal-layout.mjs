import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const modelURL='data:text/javascript;base64,'+Buffer.from(read('assets/recap-keynote/model.js')).toString('base64'),M=await import(modelURL);
const source=read('assets/recap-keynote/pptx-export.js').replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`),P=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
class Slide{constructor(){this.calls=[];}addText(...a){this.calls.push(['text',...a]);}addShape(...a){this.calls.push(['shape',...a]);}addTable(...a){this.calls.push(['table',...a]);}addChart(...a){this.calls.push(['chart',...a]);}addNotes(){}}
class Pptx{constructor(){this._slides=[];this.ChartType={line:'line'};}addSlide(){const s=new Slide();this._slides.push(s);return s;}}
const draft={version:1,month:'2031-03',weeks:M.schedule('2031-03'),members:[{id:'example',name:'예시',role:'LR',days:2,scores:[3,0,0,0],incomeWeeks:[0,0,0,0],rejectWeeks:M.schedule('2031-03').map(()=>({cl:0,sw:0,clResub:0,swResub:0}))}],roster:[],tree:[],events:[],wins:[],challenges:[],learning:[],promotions:[],callbacks:{},callbackDays:{},qc:{},icPlans:{},goals:{sales:30,income:500000,headcount:6},notes:{},recruiting:{rows:[]}};
const view={id:'overview',key:'overview:main:0',c:8,title:'전체 종합'};
const goal=(d,v=view)=>P.buildPptx({draft:d,views:[v]},Pptx)._slides[0].calls.find(c=>c[0]==='text'&&c[2].x===2.72&&c[2].y===5.82)?.[1];
assert.equal(goal(draft),'세일즈 30+ · 인컴 500,000원');
const userText='첫 번째 팀 목표\n두 번째 팀 목표\n세 번째 팀 목표',edited=structuredClone(draft);edited.layout={'overview:main:0':{'2-2-1-0':{t:userText,s:1.1,c:'#237e63'}},'wins:main:0':{'2-0-0-1-1':{t:'다른 페이지 원고 보존'}}};
const before=JSON.stringify(edited);assert.equal(goal(edited),userText);assert.equal(JSON.stringify(edited),before);
const blank=structuredClone(edited);blank.layout['overview:main:0']['2-2-1-0'].t='';assert.equal(goal(blank),'');assert.equal(blank.goals.sales,30);assert.equal(blank.goals.income,500000);assert.equal(blank.goals.headcount,6);
const untouched=structuredClone(edited);delete untouched.layout['overview:main:0'];assert.equal(goal(untouched),'세일즈 30+ · 인컴 500,000원');
// Exercise the same leaf override used by the web renderer and compare exact text.
const app=read('assets/recap-keynote/app.js'),context={M,draft:{},getComputedStyle:()=>({fontSize:'16px'}),view:()=>view,directEditing:()=>false,unitPx:()=>1};vm.createContext(context);vm.runInContext(app.slice(app.indexOf('function applyOne('),app.indexOf('function leListHtml(')),context);
const el={children:[],style:{},hasAttribute:()=>false,toggleAttribute(){}};context.applyOne(el,{t:userText});assert.equal(el.textContent,goal(edited));
console.log('PASS overview NEXT GOAL inline text web/native parity, multiline and intentional blank, unchanged numeric targets and unrelated manuscript');

const promotion=structuredClone(draft);promotion.layout={'promotion:tree:0':{'1-0-1':{t:'다음 달 성장 목표'}}};const promotionView={id:'promotion',kind:'tree',key:'promotion:tree:0',c:7,title:'프로모션 플랜',items:[]};
const promotionPptx=P.buildPptx({draft:promotion,views:[promotionView]},Pptx);assert(promotionPptx._slides[0].calls.some(c=>c[0]==='text'&&c[1]==='다음 달 성장 목표'));promotion.layout['promotion:tree:0']['1-0-1'].t='';assert(P.buildPptx({draft:promotion,views:[promotionView]},Pptx)._slides[0].calls.some(c=>c[0]==='text'&&c[1]===''&&c[2].y===.7));
console.log('PASS directly edited promotion-tree title and intentional blank without changing other page headers');

const labels=d=>P.buildPptx({draft:d,views:[view]},Pptx)._slides[0].calls.filter(c=>c[0]==='text').map(c=>c[1]);assert(labels(draft).includes('2031년 4월\nNEXT GOAL'));const yearEnd=structuredClone(draft);yearEnd.month='2031-12';yearEnd.weeks=M.schedule(yearEnd.month);yearEnd.members=[];assert(labels(yearEnd).includes('2032년 1월\nNEXT GOAL'));
console.log('PASS next-goal month context and year rollover');

import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const repo=fileURLToPath(new URL('../',import.meta.url));
const source=fs.readFileSync(repo+'/assets/recap-keynote/model.js','utf8');
const modelURL='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const M=await import(modelURL);
assert.equal(typeof M.performanceMembers,'function');
assert.equal(typeof M.isPresentationExcluded,'function');
const weeks=M.schedule('2031-03');
const member=(id,name,sales)=>({id,name,role:'IC',team:'Example',days:4,scores:weeks.map((_,i)=>i?0:sales),incomeWeeks:weeks.map(()=>0),rejectWeeks:weeks.map(()=>({cl:0,sw:0,clResub:0,swResub:0})),bep:0,bond:0});
const active=member('active','Active fixture',8),departed={...member('departed','Departed fixture',4),left:'2031-03-01'};
const d={version:1,month:'2031-03',sourceAt:Date.parse('2031-03-31T00:00:00Z'),weeks,members:[active,departed],roster:[active,departed],tree:[{id:active.id,name:active.name,role:'IC',parent:''},{id:departed.id,name:departed.name,role:'IC',parent:active.id,left:departed.left}],events:[{id:'departure',name:departed.name,date:'2031-03-01',type:'OUT',reason:'Fixture'}],wins:[],challenges:[],learning:[],promotions:[{memberId:active.id,targetRole:'LR',action:'Active plan',checks:[]},{memberId:departed.id,targetRole:'LR',action:'Departed plan',checks:[]}],callbacks:{active:4,departed:4},callbackDays:{active:4,departed:4},qc:{},icPlans:{},goals:{},notes:{},recruiting:{rows:[{id:departed.id,name:departed.name,booking:2,showup:1,starter:0}]}};
assert.equal(M.isPresentationExcluded(d,departed),true);
assert.deepEqual(M.performanceMembers(d).map(row=>row.id),['active']);
const views=[{id:'sales',c:0,items:d.members},{id:'weekly',c:0,items:d.members},{id:'income',c:0,items:d.members},{id:'callback',c:5,items:[{name:'Example',rows:d.members.map(row=>({...row,days:4,submitted:4})),all:d.members.map(row=>({...row,days:4,submitted:4}))}]},{id:'ic',c:5,key:'ic:departed',items:[departed]},{id:'ic',c:5,key:'ic-note:departed:0',kind:'note',items:'Departed private plan'},{id:'tree',c:6,items:d.tree},{id:'promotion',c:7,items:d.promotions},{id:'overview',c:8},{id:'rank',c:1,items:d.recruiting.rows},{id:'qc',c:2,items:d.events}];
class Slide {constructor(){this.calls=[];}addText(...args){this.calls.push(['text',...args]);}addShape(...args){this.calls.push(['shape',...args]);}addTable(...args){this.calls.push(['table',...args]);}addChart(...args){this.calls.push(['chart',...args]);}addNotes(){} }
class Pptx {constructor(){this._slides=[];this.ChartType={line:'line',bar:'bar'};}addSlide(){const slide=new Slide();this._slides.push(slide);return slide;}}
const pptxSource=fs.readFileSync(repo+'/assets/recap-keynote/pptx-export.js','utf8').replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`);
const P=await import('data:text/javascript;base64,'+Buffer.from(pptxSource).toString('base64'));
const before=JSON.stringify(d),pptx=P.buildPptx({draft:d,views},Pptx);
assert.equal(JSON.stringify(d),before);
assert.equal(pptx._slides.length,views.length-2);
for (const slide of pptx._slides.slice(0,-2)) assert(!JSON.stringify(slide.calls).includes(departed.name));
assert(!JSON.stringify(pptx._slides).includes('Departed private plan'));
assert(JSON.stringify(pptx._slides.at(-2).calls).includes(departed.name));
assert(JSON.stringify(pptx._slides.at(-1).calls).includes(departed.name));
const weeklyChart=pptx._slides[1].calls.find(call=>call[0]==='chart');assert.deepEqual(weeklyChart[2][0].values,active.scores);
console.log('PASS: departed rows and IC notes excluded from performance/personnel slides; recruiting/QC retained; weekly totals filtered; raw snapshot unchanged.');

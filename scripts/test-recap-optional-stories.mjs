import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root),'utf8');
const M=await import('data:text/javascript;base64,'+Buffer.from(read('assets/recap-keynote/model.js')).toString('base64'));
const app=read('assets/recap-keynote/app.js'),ppt=read('assets/recap-keynote/pptx-export.js');
const view={id:'challenges',key:'challenges:main:0',part:0,items:[]},row={id:'example',title:'개선 과제',cause:'',action:'',result:'',owner:'',due:'',status:''},draft={layout:{},challenges:[row]};
assert.equal(M.storyContent(draft,view,row).titleOnly,true);
const actual={...row,cause:'원인 원문',action:'액션 원문',result:'결과 원문'};
const blank={layout:{[view.key]:Object.fromEntries(['0-2','1-1','2-1'].map(path=>['2-0-0-'+path,{t:''}]))}};
const snapshot=JSON.stringify({blank,actual});assert.equal(M.storyContent(blank,view,actual).titleOnly,true);assert.equal(JSON.stringify({blank,actual}),snapshot);
assert.equal(M.storyContent({layout:{}},view,{...row,action:'한 가지 실행'}).hasLeft,true);
assert.equal(M.storyContent({layout:{}},view,{...row,result:'한 가지 결과'}).hasRight,true);
const winView={id:'wins',key:'wins:main:0',part:0},win={id:'win',title:'성과',win:'숨긴 원문',how:'방법 원문',next:'다음 실행'};
const hidden={layout:{[winView.key]:{'2-0-0-1-1':{h:true},'2-0-0-2-1':{t:''}}}};
assert.equal(M.storyContent(hidden,winView,win).left,'');assert.equal(M.storyContent(hidden,winView,win,0,true).left,'숨긴 원문');assert.equal(M.storyContent(hidden,winView,win).next,'다음 실행');
assert.equal(M.storyContent(hidden,winView,win).hasRight,true);
function html(d,v,r){const context={M,draft:d,view:()=>({...v,items:[r]}),esc:v=>String(v??''),empty:()=>''};vm.createContext(context);vm.runInContext(app.slice(app.indexOf('function renderStories('),app.indexOf('\nfunction renderCallback',app.indexOf('function renderStories(')))+';globalThis.result=renderStories(view().id);',context);return context.result;}
const titleHtml=html(blank,view,actual);assert(titleHtml.includes('story-title-only'));assert.equal((titleHtml.match(/<section/g)||[]).length,3,'Preserve three legacy positional slots');assert.equal((titleHtml.match(/story-copy" hidden/g)||[]).length,0,'Keep solution and result cards even when their descriptions are empty');assert(titleHtml.includes('<h4>Sol.</h4>'));assert(titleHtml.includes('<h4>Res. 목표</h4>'));assert(!titleHtml.includes('아직 기록하지 않았습니다.'));
const nextHtml=html(hidden,winView,win);assert(nextHtml.includes('다음 실행'));assert(!nextHtml.includes('방법 원문'));assert(!nextHtml.includes('숨긴 원문'));
function native(d,v,r){const output={texts:[],shapes:[]},context={M,C:{paper:'FFFFFF',muted:'64748B'},box:(s,t,...opts)=>output.texts.push({text:String(t),opts}),rect:()=>{},empty:()=>{}};vm.createContext(context);vm.runInContext(ppt.slice(ppt.indexOf('function stories('),ppt.indexOf('\nfunction callback',ppt.indexOf('function stories(')))+';globalThis.render=stories;',context);context.render({addShape:(type,opts)=>output.shapes.push({type,opts})},d,{...v,items:[r]});return output;}
const titleNative=native(blank,view,actual);assert.equal(titleNative.shapes.length,3);assert(titleNative.texts.some(x=>x.text==='개선 과제'));assert(titleNative.texts.some(x=>x.text==='Sol.'));assert(titleNative.texts.some(x=>x.text==='Res. 목표'));assert(!titleNative.texts.some(x=>/원문|아직 기록/.test(x.text)));
assert.equal(native({layout:{}},view,{...row,action:'한 가지 실행'}).shapes.length,3);
const nextNative=native(hidden,winView,win);assert.equal(nextNative.shapes.length,3);assert(nextNative.texts.some(x=>x.text.includes('다음 실행')));assert(nextNative.texts.some(x=>x.text==='WIN'));assert(nextNative.texts.some(x=>x.text==='HOW'));assert(!nextNative.texts.some(x=>/숨긴 원문|방법 원문/.test(x.text)));
const bodyOnly={...row,cause:'',action:'실행은 그대로',result:'결과도 그대로'};const bodySnapshot=JSON.stringify(bodyOnly);const bodyHtml=html({layout:{}},view,bodyOnly);assert(bodyHtml.includes('<p class="story-cause" data-le-empty></p>'));assert(!bodyHtml.includes('story-cause" hidden'));assert(bodyHtml.includes('실행은 그대로'));assert(bodyHtml.includes('결과도 그대로'));assert.equal(JSON.stringify(bodyOnly),bodySnapshot);
console.log('PASS optional title-column description, persistent solution/result cards and labels, intentional empty layout, stable positional slots, hidden source preservation and native parity');

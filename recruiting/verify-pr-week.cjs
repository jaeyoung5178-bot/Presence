const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const {fixture,geometry} = require('./verify.cjs');
const {installNetworkGuard} = require('./reminder-qa-network.cjs');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = process.env.CREW_QA_URL || 'http://127.0.0.1:4189';
const output = process.env.CREW_QA_OUTPUT || '/tmp/crew-pr-'+(base.startsWith('https')?'deployed':'local');
async function check(browser,role,width,height){
  const ctx = await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
  const page = await ctx.newPage();
  page.setDefaultTimeout(8500);
  const blocked = await installNetworkGuard(ctx,base), uid = await fixture(page,role);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url());});
  await page.addInitScript(uid=>{
    Date.now=()=>Date.parse('2026-12-13T19:00:00+09:00');
    const rows={};
    for(let i=0;i<13;i++){
      rows[i]={id:String(i),name:'검증'+String.fromCharCode(44032+i),mobile:'0100000'+String(8000+i),
        age:i===7?'':'23세', gender:'여', interviewDate:i<6?'2026-12-14':'2026-12-15',
        interviewTime:'11:00', status:i===12?'cancelled':'booked',note:'비공개 메모',bookedDate:'2026-12-10',events:{},revision:1};
    }
    rows.dup={...rows[0],id:'dup'};
    window.fixtureDB.userPreferences[uid].recruitingCamp.candidates=rows;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
      if(window.failClipboard)throw Error('Denied');
      window.qaText=value;
    }}});
  },uid);
  await page.goto(base+'/recruiting/index.html?prWeekQA='+Date.now());
  const panel=page.locator('[data-pr-panel]'), copy=panel.locator('[data-pr-action=copy]');
  const screenshot=name=>page.screenshot({path:output+'/'+role+width+'-'+name+'.png'});
  await panel.waitFor();
  await page.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
  await page.evaluate(()=>document.fonts.ready);
  async function checkStrip(){
    await geometry(page,role+width);
    const issues = await panel.evaluate(el=>{
      const issues=[],boxes=[...el.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      if(el.scrollWidth>el.clientWidth+1)issues.push('strip overflow');
      for(const [i,r] of boxes.entries()){
        if(r.width<44||r.height<44)issues.push('size');
        for(const s of boxes.slice(i+1)) if(Math.max(r.left-s.right,s.left-r.right,r.top-s.bottom,s.top-r.bottom)<7.8)issues.push('gap');
      }
      if([...el.querySelectorAll('button,strong')].some(b=>b.scrollWidth>b.clientWidth+1))issues.push('clip');
      return issues;
    });
    assert.deepEqual(issues,[]);
  }
  await checkStrip();
  assert.match(await panel.locator('[aria-pressed=true]').innerText(),/다음 주 12명/);
  await screenshot('home');
  await copy.click();
  const result=await page.evaluate(()=>window.qaText);
  assert(result.startsWith('26.12.14 (월) 오전 11시\n검증가 23세 여 010-0000-8000'));
  assert.equal((result.match(/오전 11시/g)||[]).length,2);
  assert.equal((result.match(/010-/g)||[]).length,12);
  assert(!result.includes('비공개'));
  await panel.locator('[data-pr-week="0"]').click();
  assert(await copy.isDisabled());
  await panel.locator('[data-pr-week="1"]').click();
  await panel.locator('[data-pr-action=preview]').click();
  const dialog=page.locator('#utility'), text=dialog.locator('textarea');
  assert.equal(await text.inputValue(),result);
  await geometry(page,'preview');
  await screenshot('preview');
  await text.fill(result+'\n→ 추가 메모');
  await dialog.locator('.pr-copy').click();
  assert.equal(await page.evaluate(()=>window.qaText),result+'\n→ 추가 메모');
  for(const tab of ['calendar','tools']){
    await page.locator('[data-tab='+tab+']').click();
    await checkStrip();
    await copy.click();
    assert.equal(await page.evaluate(()=>window.qaText),result);
  }
  await page.evaluate(()=>{window.failClipboard=true;});
  await copy.click();
  assert.equal(await dialog.locator('textarea').inputValue(),result);
  await page.keyboard.press('Escape');
  await dialog.waitFor({state:'hidden'});
  for(const tab of ['people','records']){
    await page.locator('[data-tab='+tab+']').click();
    assert.equal(await panel.count(),0);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  await ctx.close();
  console.log(role,width,'passed');
}
(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  try {
    for(const role of ['member','leader','admin']){
      await Promise.all([[390,844],[1024,768],[1440,900]].map(([w,h])=>check(browser,role,w,h)));
    }
  } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

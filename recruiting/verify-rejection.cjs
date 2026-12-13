const assert = require('node:assert/strict');
const {chromium} = require('/Users/jaeyoung5178/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const {fixture, geometry} = require('./verify.cjs');
const base = process.env.CREW_QA_URL || 'http://127.0.0.1:4189';
const tag = base.startsWith('https:') ? 'deployed' : 'local';

async function check(browser, role, width, height) {
  const p = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.on('console', m => { if (m.type()==='error') errors.push(m.text()); });
  const uid = await fixture(p,role);
  await p.addInitScript(uid => {
    const day=new Date(Date.now()+32400000).toISOString().slice(0,10);
    const row = {id:'qa', name:'가온', url:'https://www.alba.co.kr/resume/Detail?adid=12345',
      revision:1, status:'absent', events:{opened:{type:'opened',day,at:1},absent:{type:'absent',day,at:2}},
      phone:'0507-0000-0000', note:'통화 메모 보존', nextDate:'2027-01-07'};
    window.fixtureDB.userPreferences[uid].recruitingCamp.candidates = {
      qa:row, other:{...row,id:'other',name:'다른 후보자',url:'',status:'new',events:{}}
    };
  },uid);
  const row = () => p.evaluate(uid => window.fixtureDB.userPreferences[uid].recruitingCamp.candidates.qa,uid);
  await p.goto(base+'/recruiting/index.html?rejectQA='+Date.now());
  await p.locator('.hero').waitFor();
  await p.locator('[data-tab="people"]').click();
  await p.addStyleTag({content:'*{transition:none!important;animation:none!important}'});
  await p.evaluate(()=>document.fonts.ready);
  const open = p.locator('[data-reject="qa"]'), form=p.locator('#quick-rejection');
  const submit=form.locator('[type=submit]'), detail=form.locator('textarea');
  await open.click();
  await geometry(p,role+' '+width+' quick rejection');
  assert(await submit.isDisabled());
  await form.locator('[value=기타]').check();
  await detail.fill('   ');
  assert(await submit.isDisabled());
  await p.keyboard.press('Escape');
  assert.equal((await row()).revision,1);
  const options=['이미 구직 완료','자기와 맞지 않아서','거리가 멀어서','단기만 가능'];
  for (const reason of options) {
    await open.click();
    await form.getByRole('radio',{name:reason}).check();
    assert(await detail.isHidden());
    if(reason===options[0]) await p.screenshot({path:'/tmp/reject-'+tag+'-'+role+width+'.png'});
    await submit.click();
    await p.locator('#utility').waitFor({state:'hidden'});
    const saved=await row();
    assert.equal(saved.status,'rejected');
    assert.equal(saved.rejectionReason,reason);
    assert.equal(saved.note,'통화 메모 보존');
    assert.equal(Object.values(saved.events).filter(e=>e.type==='rejected').length,1);
    assert((await p.locator('[data-edit="qa"]').innerText()).includes(reason));
  }
  await open.click();
  await form.locator('[value=기타]').check();
  await detail.fill('  평일 일정이 맞지 않음  ');
  await geometry(p,role+' custom reason');
  await submit.click();
  await p.locator('#utility').waitFor({state:'hidden'});
  assert.equal((await row()).rejectionReason,'평일 일정이 맞지 않음');
  await p.locator('#search').fill('평일 일정');
  assert.equal(await p.locator('.notebook-row').count(),1);
  await open.click();
  assert.equal(await detail.inputValue(),'평일 일정이 맞지 않음');
  await p.evaluate(uid=>window.fixtureDB.userPreferences[uid].recruitingCamp.candidates.qa.revision++,uid);
  await detail.fill('다른 창과 충돌');
  await submit.click();
  await form.locator('[role=alert]').waitFor();
  assert.equal((await row()).rejectionReason,'평일 일정이 맞지 않음');
  await form.locator('[data-close]').click();
  await p.locator('[data-tab=camp]').click();
  assert.match(await p.locator('.kpi').nth(0).innerText(),/1건/);
  assert.match(await p.locator('.kpi').nth(2).innerText(),/0명/);
  assert.match(await p.locator('.kpi').nth(3).innerText(),/1명/);
  assert.deepEqual(errors,[]);
  await p.close();
  console.log(tag,role,width,'passed');
}
(async()=>{
  const b=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
  try {
    for (const role of ['member','leader','admin']) {
      for (const [width,height] of [[390,844],[1024,768],[1440,900]]) await check(b,role,width,height);
    }
  } finally { await b.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});

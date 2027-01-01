import fs from 'node:fs';
import assert from 'node:assert/strict';
import {deflateRawSync} from 'node:zlib';

const modelSource = fs.readFileSync(new URL('../assets/recap-keynote/model.js',import.meta.url),'utf8');
const modelURL = 'data:text/javascript;base64,' + Buffer.from(modelSource).toString('base64');
let profile = {uid:'admin',status:'active',role:'AOP'}, access = null, deny = '';
let reads = [], watches = [], releases = 0, writes = 0;
const values = {
  users:{example:{uid:'example',name:'합성 예시',role:'TL',status:'active'}}, sales:{},
  'privateConfig/allowedMembers':['합성 예시'], 'privateConfig/founder/name':'합성 관리자',
  recapStudioTeams:{}, 'recapStudioTeams/fuse':{},
  'recaps/keynote/2031-12':{month:'2031-12',sourceNotes:{annualPlan:{year:2032,ownerPath:{edition:2}}}},
  'userPreferences/admin/keynoteGoals/2032':{year:2032,marker:'PRIVATE_SECOND_AXIS'},
  'recaps/keynote/2031-04':{month:'2031-04',revision:3,sourceNotes:{
    annualPlan:{ownerPath:{bonus:'PRIVATE_REWARD'}},recruitingPlan:{cases:['PRIVATE_HISTORY']},
    label:'fixture',trainingStarters:{month:'2031-04',rows:[{kind:'PR',name:'Sample',date:'2031-04-01',leader:'Lead'}],note:'private note'},
  }},
  'recaps/published/2031-04':{month:'2031-04',keynote:{month:'2031-04',revision:2}},
};
const standalonePlan={annualPlan:{ownerPath:{bonus:'PRIVATE_REWARD'}},recruitingPlan:{cases:['PRIVATE_HISTORY']},label:'historical'};
const legacyShared={month:'2031-04',sourceNotes:standalonePlan};
values['recaps/monthly/2031-04']={draft:legacyShared};
values['recaps/published/2031-04'].keynote.sourceNotes=standalonePlan;
values['recapShares/legacy-token-2031']={month:'2031-04',keynote:legacyShared};
values['recaps/keynote']={'2031-04':values['recaps/keynote/2031-04']};
values['recaps/published']={'2031-04':values['recaps/published/2031-04']};
const originalFixtures=JSON.stringify(values);
globalThis.__recapLiveCloudFixture = {
  session:{currentUser:{uid:'anon'},authStateReady:async()=>{}}, database:{}, auth:{},
  db:{
    ref:(_,path)=>path,
    get:async path => {
      reads.push(path);
      if (path === deny) throw Error('permission-denied');
      if (path === 'authSessions/anon') return {val:()=>({userUid:profile.uid})};
      if (path === 'users/'+profile.uid) return {val:()=>profile};
      if (path === 'recapStudioAccess/viewers/'+profile.uid) return {val:()=>access};
      return {val:()=>values[path] ?? null};
    },
    onValue:(path,callback,onError) => {
      const watcher = {path,callback,onError,active:true};
      watches.push(watcher);
      queueMicrotask(()=>{if(watcher.active)callback({val:()=>values[path]??null});});
      return ()=>{if(watcher.active){watcher.active=false;releases++;}};
    },
    set:()=>{writes++;throw Error('Unexpected write');},
    runTransaction:()=>{writes++;throw Error('Unexpected write');},
  },
};
const cloudSource = fs.readFileSync(new URL('../assets/recap-keynote/cloud.js',import.meta.url),'utf8')
  .replace(/from '\.\/model\.js\?[^']+';/,`from '${modelURL}';`)
  .replace('let runtime;','let runtime=Promise.resolve(globalThis.__recapLiveCloudFixture);');
const M=await import(modelURL);
const C = await import('data:text/javascript;base64,'+Buffer.from(cloudSource).toString('base64'));
const flush = () => new Promise(resolve=>setTimeout(resolve,0));
let api = C.gateway();
await api.restore(); reads = [];
const live = await api.read('2031-04');
assert.equal(live.goalSheet,null);
assert(!reads.some(path=>path.startsWith('userPreferences/')));
const ownerDec = await api.read('2031-12');
assert.equal(ownerDec.goalSheet.marker,'PRIVATE_SECOND_AXIS');
assert(!JSON.stringify([ownerDec.state,ownerDec.saved,ownerDec.published]).includes('PRIVATE_SECOND_AXIS'));
reads = [];
await api.read('2031-12',true);
assert(!reads.some(path=>path.startsWith('userPreferences/')));
await api.read('2031-04');
assert(reads.includes('sales') && reads.includes('recapStudioTeams'));
assert.equal(live.saved.revision,3);
assert.equal(live.saved.sourceNotes.trainingStarters.rows.length,1);
assert.equal(live.saved.sourceNotes.annualPlan.ownerPath.bonus,'PRIVATE_REWARD');
assert.equal(live.legacy.draft.sourceNotes.annualPlan.ownerPath.bonus,'PRIVATE_REWARD');
assert.deepEqual(live.published.keynote.sourceNotes,{label:'historical'});
const oldLink='z.'+deflateRawSync(JSON.stringify(legacyShared)).toString('base64url');
for(const token of ['legacy-token-2031',oldLink]){
  const data=await C.shareReader().read(token);
  assert.deepEqual(data.keynote.sourceNotes,{label:'historical'});
  assert(!JSON.stringify(data).includes('PRIVATE_'));
}
const ownerDraft = M.makeDraft({users:values.users,sales:{}},'2031-04');
ownerDraft.sourceNotes = structuredClone(live.saved.sourceNotes);
const db = globalThis.__recapLiveCloudFixture.db, savedSet = db.set;
let share;
try {
  db.set = async (path,value)=>{assert.equal(path,'recapShares/synthetic-token-2031');share=value;};
  await api.createShare(ownerDraft,'synthetic-token-2031');
} finally {
  db.set = savedSet;
}
assert.deepEqual(share.keynote.sourceNotes,{label:'fixture'});
assert.equal(ownerDraft.sourceNotes.trainingStarters.note,'private note');
assert.equal(ownerDraft.sourceNotes.annualPlan.ownerPath.bonus,'PRIVATE_REWARD');
assert(!JSON.stringify(share).includes('PRIVATE_'));
// An existing publication can contain a legacy snapshot as well as keynote.
// Re-publication must retain historical archive fields but drop private plan data.
{
  const originalTransaction=db.runTransaction,before=JSON.stringify(ownerDraft);
  try {
    db.runTransaction=async (path,transaction)=>{
      assert.equal(path,'recaps/published/2031-04');
      const record=transaction({...values[path],snapshot:{draft:legacyShared},archiveId:'legacy'});
      return {committed:true,snapshot:{val:()=>record}};
    };
    const clean=await api.publish({...ownerDraft,revision:live.saved.revision});
    assert.equal(clean.archiveId,'legacy');
    assert.deepEqual(clean.keynote.sourceNotes,{label:'fixture'});
    assert.deepEqual(clean.snapshot.draft.sourceNotes,{label:'historical'});
    assert(!JSON.stringify(clean).includes('PRIVATE_'));
    assert.equal(JSON.stringify(ownerDraft),before);
    assert.equal(JSON.stringify(values),originalFixtures);
  } finally {
    db.runTransaction=originalTransaction;
    assert(watches.every(w=>!w.active));watches=[];
  }
}
assert.equal(live.sourceComplete,true);
assert.equal(live.state.sourceComplete,true);
reads = [];
const published = await api.read('2031-04',true);
assert.equal(published.published.keynote.revision,2);
assert.deepEqual(published.published.keynote.sourceNotes,{label:'historical'});
assert(!reads.includes('sales') && !reads.includes('recapStudioTeams'));
deny = 'weeklyProfitRecaps';
assert.equal((await api.load('2031-04')).sourceComplete,false);
deny = 'memberInfo';
assert.equal((await api.load('2031-04')).sourceComplete,false);
deny = 'recapStudioTeams';
await assert.rejects(api.load('2031-04'),/canonical/);
deny = '';
let events = [], errors = [];
const stop = api.watchSources(event=>events.push(event.path),cause=>errors.push(cause));
assert.equal(typeof stop,'function');
await flush();
assert(watches.some(w=>w.path==='recapStudioTeams'));
assert(!watches.some(w=>w.path.startsWith('recaps/') || w.path.startsWith('recapShares/')));
assert(events.includes('sales') && events.includes('recapStudioTeams'));
stop();
const count = events.length;
for(const watcher of watches)watcher.callback({});
assert.equal(events.length,count);
assert(watches.every(w=>!w.active));
assert.equal(errors.length,0);

profile = {uid:'lead',status:'active',role:'TL'};
access = {scope:'team',teamKey:'fuse',active:true};
api = C.gateway(); await api.restore(); reads = [];
const leaderResult=await api.read('2031-04');
const leadDec = await api.read('2031-12');
assert.equal(leadDec.goalSheet,null);
assert(!reads.some(path=>path.startsWith('userPreferences/')));
assert(!JSON.stringify(leadDec).includes('PRIVATE_SECOND_AXIS'));
assert.equal(leaderResult.sourceComplete,true);
assert.deepEqual(leaderResult.saved.sourceNotes,{label:'fixture'});
assert.deepEqual(leaderResult.legacy.draft.sourceNotes,{label:'historical'});
assert.deepEqual(leaderResult.published.keynote.sourceNotes,{label:'historical'});
assert(!JSON.stringify(leaderResult).includes('PRIVATE_'));
const archives=await api.list();
assert.deepEqual(archives.saved['2031-04'].sourceNotes,{label:'fixture'});
assert.deepEqual(archives.published['2031-04'].keynote.sourceNotes,{label:'historical'});
assert.equal(JSON.stringify(values),originalFixtures);
assert(reads.includes('recapStudioTeams/fuse'));
assert(!reads.includes('recapStudioTeams'));
const sharedDraft=M.makeDraft({users:values.users,sales:{}},'2031-04');
await assert.rejects(api.save(sharedDraft),error=>error.code==='recap/forbidden');
await assert.rejects(api.publish(sharedDraft),error=>error.code==='recap/forbidden');
await assert.rejects(api.createShare(sharedDraft,'synthetic-token-2031'),error=>error.code==='recap/forbidden');
assert.equal(writes,0);
watches = []; events = [];
const stopLead = api.watchSources(event=>events.push(event.path),cause=>errors.push(cause));
await flush();
assert(watches.some(w=>w.path==='recapStudioTeams/fuse'));
assert(!watches.some(w=>w.path==='recapStudioTeams' || w.path==='recapStudioTeams/youngwave'));
stopLead();
access = {...access,revokedAt:1};
watches = []; errors = [];
assert.equal((await api.load('2031-04')).sourceComplete,false);
api.watchSources(()=>assert.fail('Revoked source callback'),cause=>errors.push(cause));
await flush();
assert.equal(watches.length,0);
assert.equal(errors.length,1);
access = {scope:'team',teamKey:'fuse',active:true};
watches = [];
const cancelPending = api.watchSources(()=>assert.fail('Cancelled source callback'));
cancelPending(); await flush();
assert.equal(watches.length,0);
const reader = C.gateway({readerOnly:true}); await reader.restore();
await assert.rejects(reader.read('2031-04'),/게시된/);
watches = []; errors = [];
reader.watchSources(()=>assert.fail('Published reader source callback'),cause=>errors.push(cause));
await flush();
assert.equal(watches.length,0);
assert.equal(errors.length,1);
assert.equal(writes,0);
console.log('PASS live draft read, frozen published read, incomplete-source guard, exact team watcher scope, revocation/cancellation/unsubscribe, reader isolation, zero writes (synthetic 2031 fixtures)');

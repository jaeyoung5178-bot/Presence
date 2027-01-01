import fs from 'node:fs';
import assert from 'node:assert/strict';

const modelSource = fs.readFileSync(new URL('../assets/recap-keynote/model.js',import.meta.url),'utf8');
const modelURL = 'data:text/javascript;base64,' + Buffer.from(modelSource).toString('base64');
let profile = {uid:'admin',status:'active',role:'AOP'}, access = null, deny = '';
let reads = [], watches = [], releases = 0, writes = 0;
const values = {
  users:{example:{uid:'example',name:'합성 예시',role:'TL',status:'active'}}, sales:{},
  'privateConfig/allowedMembers':['합성 예시'], 'privateConfig/founder/name':'합성 관리자',
  recapStudioTeams:{}, 'recapStudioTeams/fuse':{},
  'recaps/keynote/2031-04':{month:'2031-04',revision:3,sourceNotes:{
    label:'fixture',trainingStarters:{month:'2031-04',rows:[{kind:'PR',name:'Sample',date:'2031-04-01',leader:'Lead'}],note:'private note'},
  }},
  'recaps/published/2031-04':{month:'2031-04',keynote:{month:'2031-04',revision:2}},
};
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
assert(reads.includes('sales') && reads.includes('recapStudioTeams'));
assert.equal(live.saved.revision,3);
assert.equal(live.saved.sourceNotes.trainingStarters.rows.length,1);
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
assert.equal(live.sourceComplete,true);
assert.equal(live.state.sourceComplete,true);
reads = [];
const published = await api.read('2031-04',true);
assert.equal(published.published.keynote.revision,2);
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
assert.equal(leaderResult.sourceComplete,true);
assert.deepEqual(leaderResult.saved.sourceNotes,{label:'fixture'});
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

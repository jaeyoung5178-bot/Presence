import {clone, validate, recruitingSummary, workbookTreeAudit, mergeRecapFinancialSource} from './model.js?v=20270102-cbteams';

const CFG = {
  apiKey:'AIzaSyCYKKnK8myrSM-eip9HEJxYRq_hzpfPUY0',
  authDomain:'presence-team.firebaseapp.com',
  databaseURL:'https://presence-team-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId:'presence-team',
  appId:'1:1056684483470:web:1f50113d410b53458d3adf',
};
const VERSION = '10.12.0';
const treeFields = {users:'users',dossier:'dossier',removedMembers:'removedMembers',extraMembers:'extraMembers',
  allowedMembers:'privateConfig/allowedMembers',founderName:'privateConfig/founder/name'};
const sourceValue = (key,value) => {
  // Match the workbook DB listeners, including Firebase's sparse-array object form.
  if (['extraMembers','removedMembers'].includes(key)) return Array.isArray(value) ? value : value ? Object.values(value) : [];
  return value ?? (key === 'allowedMembers' ? null : key === 'founderName' ? '' : {});
};
const validMonth = month => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(month || ''));
const error = (code,message) => Object.assign(new Error(message),{code});
const proofOf = password => {
  let h = 5381;
  for (const c of String(password || '')) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return h.toString(36);
};
export function allowed(user) {
  return !!user && user.status === 'active' && (user.uid === 'admin' || ['TL','AOP','OP','OWNER'].includes(String(user.role || '').toUpperCase()));
}
export function allowedReader(user) {
  return !!user && user.status === 'active' && typeof user.uid === 'string' && !!user.uid;
}
let runtime;
async function firebase() {
  if (!runtime) runtime = (async () => {
    const [app,db,auth] = await Promise.all([
      import(`https://www.gstatic.com/firebasejs/${VERSION}/firebase-app.js`),
      import(`https://www.gstatic.com/firebasejs/${VERSION}/firebase-database.js`),
      import(`https://www.gstatic.com/firebasejs/${VERSION}/firebase-auth.js`),
    ]);
    const instance = app.getApps().find(a => a.name === 'recapStudio') || app.initializeApp(CFG,'recapStudio');
    return {db,auth,database:db.getDatabase(instance),session:auth.getAuth(instance)};
  })().catch(cause => {runtime = null; throw cause;});
  return runtime;
}
function readWithin(promise, label, ms = 18000) {
  let timer;
  return Promise.race([promise,new Promise((_,reject) => {
    timer = setTimeout(() => reject(error('recap/timeout',`${label} 연결 시간이 초과되었습니다. 다시 시도해 주세요.`)),ms);
  })]).finally(() => clearTimeout(timer));
}

// Only this gateway touches Firebase. Workbook source paths are read-only here.
// Keep the named PR register, recruiting evidence and personal plan in the
// owner's draft only. Older shares may wrap the same draft under different keys.
function withoutTraining(record) {
  if (!record || typeof record!=='object' || Array.isArray(record)) return record;
  let result=record;
  const notes=record.sourceNotes;
  if (notes && ['trainingStarters','annualPlan','recruitingPlan','teamTreeRoles'].some(key=>Object.hasOwn(notes,key))) {
    const {trainingStarters,annualPlan,recruitingPlan,teamTreeRoles,...sourceNotes}=notes;
    result={...record,sourceNotes};
  }
  if(record.currentTreeSource?.privateNames&&Array.isArray(record.currentTree)){
    const ids=new Map(record.currentTree.map((p,i)=>[p.id,'position-'+i]));
    result={...result,currentTree:record.currentTree.map((p,i)=>({
      id:ids.get(p.id),name:i?'팀원 '+i:'팀 리더',role:p.role||'',parent:ids.get(p.parent)||'',planned:false,team:''
    }))};
  }
  for (const key of ['draft','keynote','snapshot']) {
    const nested=withoutTraining(record[key]);
    if (nested!==record[key]) result={...result,[key]:nested};
  }
  return result;
}

export function gateway(options = {}) {
  const readerOnly = options.readerOnly === true;
  const loginAllowed = readerOnly ? allowedReader : allowed;
  let current = null;
  let generation = 0;
  const sourceWatches = new Set();
  const stopSourceWatches = () => {for (const stop of [...sourceWatches]) stop();};
  const rawGet = async path => {
    const f = await firebase();
    return readWithin(f.db.get(f.db.ref(f.database,path)).then(s => s.val()),path);
  };
  const ensureAnon = async () => {
    const f = await firebase();
    if (f.session.authStateReady) await readWithin(f.session.authStateReady(),'인증');
    if (f.session.currentUser) return f.session.currentUser;
    return (await readWithin(f.auth.signInAnonymously(f.session),'인증')).user;
  };
  const readProfile = async uid => {
    const profile = await rawGet(`users/${uid}`);
    // The database key is the authenticated identity; never trust a mismatching profile uid.
    return profile ? {...profile,uid} : null;
  };
  const requireAllowed = async (publishedRead = false) => {
    if (readerOnly && publishedRead !== true) throw error('recap/forbidden','게시된 리캡 열람만 허용됩니다.');
    const access = readerOnly && publishedRead === true ? allowedReader : allowed;
    if (!access(current)) throw error('recap/forbidden','리캡은 활성 관리자·TL·AOP·OP 계정만 사용할 수 있습니다.');
    const uid = current.uid, token = generation, f = await firebase();
    const anonymous = f.session.currentUser;
    if (!anonymous) {current = null; throw error('recap/forbidden','다시 로그인해 주세요.');}
    const [session,fresh] = await Promise.all([rawGet(`authSessions/${anonymous.uid}`),readProfile(uid)]);
    if (token !== generation || session?.userUid !== uid || !access(fresh)) {
      current = null;
      throw error('recap/forbidden','계정의 리캡 접근 권한을 확인해 주세요.');
    }
    current = fresh;
    return fresh;
  };
  const requireEditor = async () => {const user=await requireAllowed();if(user.uid!=='admin')throw error('recap/forbidden','공용 월별 리캡 저장·발행은 관리자만 할 수 있습니다. 팀 리캡 열람과 PPT 다운로드는 계속 사용할 수 있습니다.');return user;};
  const checkMonth = month => {
    if (!validMonth(month)) throw error('recap/validation','올바른 월을 선택해 주세요.');
  };
  const checkDraft = draft => {
    const errors = validate(draft);
    if (errors.length) throw Object.assign(error('recap/validation',errors.join('\n')),{errors});
  };
  const pinSnapshot = async (reference,label) => {
    const f = await firebase();
    let unsubscribe = () => {};
    try {
      const snapshot = await readWithin(new Promise((resolve,reject) => {
        // Keep an active view for the whole transaction. get() alone does not retain
        // an RTDB transaction cache; a fresh page may otherwise start with null.
        unsubscribe = f.db.onValue(reference,resolve,reject);
      }),label);
      return {snapshot,release:() => unsubscribe()};
    } catch (cause) {unsubscribe();throw cause;}
  };

  const api = {
    async restore() {
      stopSourceWatches();
      const token = ++generation, anonymous = await ensureAnon();
      const saved = await rawGet(`authSessions/${anonymous.uid}`);
      if (!saved?.userUid) {current = null; return null;}
      const user = await readProfile(saved.userUid);
      if (token !== generation) return null;
      if (!loginAllowed(user)) {current = null; return null;}
      current = user;
      return clone(user);
    },
    async login(loginId,password) {
      const name = String(loginId || '').trim();
      if (!name || !password) throw error('recap/credentials','아이디와 비밀번호를 입력해 주세요.');
      stopSourceWatches();
      const token = ++generation;
      current = null;
      const anonymous = await ensureAnon();
      const key = name.toLowerCase().replace(/[.#$\/\[\]]/g,'_');
      const uid = await rawGet(`loginIndex/${key}`);
      if (typeof uid !== 'string' || !uid) throw error('recap/credentials','아이디 또는 비밀번호를 확인해 주세요.');
      const f = await firebase();
      try {
        await f.db.set(f.db.ref(f.database,`authSessions/${anonymous.uid}`),{idKey:key,userUid:uid,proof:proofOf(password),createdAt:Date.now()});
      } catch (cause) {
        if (/permission|denied/i.test(`${cause.code} ${cause.message}`)) throw error('recap/credentials','아이디 또는 비밀번호를 확인해 주세요.');
        throw cause;
      }
      const user = await readProfile(uid);
      if (token !== generation) throw error('recap/superseded','새 로그인 요청으로 변경되었습니다.');
      if (!loginAllowed(user)) throw error('recap/forbidden','활성 계정의 리캡 접근 권한을 확인해 주세요.');
      current = user;
      return clone(user);
    },
    async read(month,published = false) {
      checkMonth(month);
      if (readerOnly && published !== true) throw error('recap/forbidden','게시된 리캡 열람만 허용됩니다.');
      // Authenticated draft viewers use the same live source reconciliation as editors.
      // Published and shared snapshots remain deliberately frozen.
      if (published !== true) return api.load(month);
      await requireAllowed(published === true);
      const token = generation, path = `recaps/${published ? 'published' : 'keynote'}/${month}`;
      const snapshot = await rawGet(path);
      if (token !== generation || !(readerOnly ? allowedReader(current) : allowed(current))) throw error('recap/superseded','세션이 변경되어 열람을 취소했습니다.');
      // A saved reader never fetches the workbook or reconciles live source values.
      return {state:{},saved:null,published:withoutTraining(snapshot),legacy:null,warnings:[]};
    },
    async list() {
      await requireAllowed();
      const token = generation;
      const paths = ['recaps/keynote','recaps/published'];
      const results = await Promise.allSettled(paths.map(rawGet));
      if (token !== generation || !allowed(current)) throw error('recap/superseded','세션이 변경되어 목록 불러오기를 취소했습니다.');
      const values = [], warnings = [];
      results.forEach((result,i) => {
        if (result.status === 'fulfilled') values[i] = result.value || {};
        else {values[i] = null;warnings.push(`${paths[i]} 목록을 불러오지 못했습니다. 다시 시도해 주세요.`);}
      });
      if (values.every(v => v === null)) throw error('recap/load',warnings.join('\n'));
      const clean=rows=>rows && Object.fromEntries(Object.entries(rows).map(([key,row])=>[key,withoutTraining(row)]));
      return {saved:current.uid==='admin'?values[0]:clean(values[0]),published:clean(values[1]),warnings};
    },
    async auditTree() {
      await requireAllowed();
      const token = generation, entries = Object.entries(treeFields);
      const results = await Promise.allSettled(entries.map(([,path]) => rawGet(path)));
      if (token !== generation || !allowed(current)) throw error('recap/superseded','세션이 변경되어 팀 트리 대조를 취소했습니다.');
      const state = {sourceAt:Date.now()}, warnings = [];
      results.forEach((result,i) => {
        const [key,path] = entries[i];
        if (result.status === 'fulfilled') state[key] = sourceValue(key,result.value);
        else {state[key] = null;warnings.push(`${path}: 팀 트리 원본을 불러오지 못했습니다. 저장된 트리는 유지됩니다.`);}
      });
      const audit = workbookTreeAudit(state);
      warnings.push(...audit.errors,...audit.warnings);
      state.sourceWarnings = [...new Set(warnings)];
      return {state,warnings:state.sourceWarnings};
    },
    async load(month) {
      checkMonth(month);
      const actor = await requireAllowed();
      const token = generation;
      // Never read all recaps: each month stays independent and sensitive sources are least-scope.
      const fields = {...treeFields,sales:'sales',memberInfo:'memberInfo',weeklyProfitRecaps:'weeklyProfitRecaps',profitMonthlyBep:'profitMonthlyBep',recruit:'recruit'};
      const sourceKeys = new Map(Object.entries(fields).map(([key,path]) => [path,key]));
      const tasks = [...sourceKeys.keys(),`recaps/keynote/${month}`,`recaps/monthly/${month}`,`recaps/published/${month}`];
      const settled = await Promise.allSettled(tasks.map(rawGet));
      if (token !== generation || !allowed(current)) throw error('recap/superseded','세션이 변경되어 불러오기를 취소했습니다.');
      const warnings = [], state = {}, documents = {};
      let sourceComplete = true;
      for (let i = 0; i < tasks.length; i++) {
        const path = tasks[i], result = settled[i];
        if (result.status === 'rejected') {
          if (sourceKeys.has(path)) sourceComplete = false;
          if (['users','sales',`recaps/keynote/${month}`].includes(path)) {
            throw error('recap/load',`${path} 데이터를 불러오지 못했습니다. 빈 데이터로 덮어쓰지 않도록 작업을 중단했습니다.`);
          }
          const message = path === 'weeklyProfitRecaps' || path === 'profitMonthlyBep'
            ? `${path}: 급여 리캡 읽기 권한 또는 연결을 확인해 주세요. 미확인 수치는 —로 표시됩니다.`
            : `${path}: 원본을 불러오지 못했습니다. 해당 항목을 확인해 주세요.`;
          warnings.push(message);
          if (sourceKeys.has(path)) state[sourceKeys.get(path)] = null;
          else documents[path] = null;
        } else if (sourceKeys.has(path)) state[sourceKeys.get(path)] = sourceValue(sourceKeys.get(path),result.value);
        else documents[path] = result.value;
      }
      let canonicalTeams = null, scopedTeam = '', goalSheet = null;
      if (actor.uid === 'admin') {
        try {canonicalTeams = await rawGet('recapStudioTeams');}
        catch {throw error('recap/load','canonical 리캡 원본을 불러오지 못했습니다. 기존 기록을 보호하기 위해 새로 불러오기를 중단했습니다.');}
        // Keep the owner's second chapter outside recaps, workbook state and shared snapshots.
        const saved = documents[`recaps/keynote/${month}`];
        const annual = (saved?.draft || saved)?.sourceNotes?.annualPlan;
        if (annual?.ownerPath?.edition === 2 && month === (annual.year - 1) + '-12' && Number.isSafeInteger(annual.year)) {
          try {goalSheet = await rawGet(`userPreferences/admin/keynoteGoals/${annual.year}`);}
          catch {warnings.push('개인 목표를 불러오지 못했습니다. 연결을 확인하고 다시 열어 주세요.');}
        }
      } else {
        let access;
        try {access = await rawGet(`recapStudioAccess/viewers/${actor.uid}`);}
        catch {sourceComplete = false;warnings.push('canonical 리캡 접근 범위를 확인하지 못했습니다. 급여 수치를 확인해 주세요.');state.weeklyProfitRecaps = null;state.profitMonthlyBep = null;}
        if (access?.active !== false && access?.scope === 'team' && !access.revokedAt && ['presence','fuse','youngwave'].includes(access.teamKey)) {
          scopedTeam = access.teamKey;
          try {canonicalTeams = {[scopedTeam]:await rawGet(`recapStudioTeams/${scopedTeam}`)};}
          catch {throw error('recap/load','승인된 팀의 canonical 리캡을 불러오지 못했습니다. 기존 기록을 보호하기 위해 새로 불러오기를 중단했습니다.');}
        } else sourceComplete = false;
      }
      if (token !== generation || current?.uid !== actor.uid || !allowed(current)) throw error('recap/superseded','세션이 변경되어 불러오기를 취소했습니다.');
      if (canonicalTeams) {
        const merged = mergeRecapFinancialSource(state,month,canonicalTeams,scopedTeam);
        state.weeklyProfitRecaps = merged.state.weeklyProfitRecaps;state.profitMonthlyBep = merged.state.profitMonthlyBep;
        warnings.push(...merged.warnings);
        if (merged.warnings.length) sourceComplete = false;
      }
      state.sourceAt = Date.now();
      const treeAudit = workbookTreeAudit(state);
      warnings.push(...treeAudit.errors,...treeAudit.warnings);
      state.sourceWarnings = [...new Set(warnings)];
      state.sourceComplete = sourceComplete;
      state.current = clone(current);
      const saved=documents[`recaps/keynote/${month}`] || null,legacy=documents[`recaps/monthly/${month}`] || null;
      return {state,goalSheet,saved:actor.uid==='admin'?saved:withoutTraining(saved),
        legacy:actor.uid==='admin'?legacy:withoutTraining(legacy),
        published:withoutTraining(documents[`recaps/published/${month}`]) || null,warnings:state.sourceWarnings,sourceComplete};
    },
    watchSources(callback,onError = () => {}) {
      let stopped = false;
      const releases = [];
      const stop = () => {
        if (stopped) return;
        stopped = true;
        for (const release of releases.splice(0)) release();
        sourceWatches.delete(stop);
      };
      sourceWatches.add(stop);
      const fail = cause => {if (!stopped) {stop();onError(cause);}};
      // Returning immediately lets navigation cancel even while authorization is pending.
      void (async () => {
        const actor = await requireAllowed(), token = generation;
        let canonicalPath = 'recapStudioTeams';
        if (actor.uid !== 'admin') {
          const access = await rawGet(`recapStudioAccess/viewers/${actor.uid}`);
          if (!(access?.active !== false && access?.scope === 'team' && !access.revokedAt && ['presence','fuse','youngwave'].includes(access.teamKey))) {
            throw error('recap/forbidden','승인된 팀의 실시간 리캡 접근 권한을 확인해 주세요.');
          }
          canonicalPath += `/${access.teamKey}`;
        }
        if (stopped) return;
        if (token !== generation || current?.uid !== actor.uid || !allowed(current)) throw error('recap/superseded','세션이 변경되어 실시간 연결을 취소했습니다.');
        const f = await firebase();
        if (stopped) return;
        const paths = [...Object.values(treeFields),'sales','memberInfo','weeklyProfitRecaps','profitMonthlyBep','recruit',canonicalPath];
        // Watch only existing read-authorized workbook paths, never saved drafts or shares.
        for (const path of paths) {
          if (stopped) break;
          const release = f.db.onValue(f.db.ref(f.database,path),() => {
            if (stopped) return;
            if (token !== generation || current?.uid !== actor.uid || !allowed(current)) {stop();return;}
            callback({path});
          },fail);
          releases.push(release);
          if (stopped) release();
        }
      })().catch(fail);
      return stop;
    },
    async save(draft,revision = draft?.revision ?? 0) {
      checkDraft(draft);
      const user = await requireEditor(), token = generation;
      const expected = Number(revision);
      if (!Number.isInteger(expected) || expected < 0) throw error('recap/validation','저장 버전을 확인해 주세요.');
      const f = await firebase(), reference = f.db.ref(f.database,`recaps/keynote/${draft.month}`);
      const pinned = await pinSnapshot(reference,'리캡 버전');
      try {
        if (Number(pinned.snapshot.val()?.revision || 0) !== expected) throw error('recap/conflict','다른 창에서 이 달의 리캡이 변경되었습니다. 현재 내용을 복사한 뒤 다시 불러와 주세요.');
        const next = {...clone(draft),version:1,revision:expected + 1,updatedAt:Date.now(),updatedBy:user.uid};
        const result = await f.db.runTransaction(reference,remote => {
          if (generation !== token || !allowed(current) || Number(remote?.revision || 0) !== expected) return undefined;
          return next;
        },{applyLocally:false});
        if (!result.committed) throw error('recap/conflict','저장 중 다른 변경이 감지되었습니다. 다시 불러온 뒤 저장해 주세요.');
        // Return the full submitted shape; Firebase omits null object fields and empty arrays.
        return clone(next);
      } finally {pinned.release();}
    },
    async publish(draft) {
      checkDraft(draft);
      const user = await requireEditor(), token = generation;
      const f = await firebase();
      const live = await rawGet(`recaps/keynote/${draft.month}`);
      if (!live || Number(live.revision || 0) !== Number(draft.revision || 0)) throw error('recap/conflict','현재 버전을 먼저 저장한 뒤 발행해 주세요.');
      const reference = f.db.ref(f.database,`recaps/published/${draft.month}`);
      const pinned = await pinSnapshot(reference,'발행 리캡');
      try {
        const snapshot = withoutTraining(clone(draft)), publishedAt = Date.now(), recruiting = recruitingSummary(draft.recruiting);
        const result = await f.db.runTransaction(reference,previous => {
          if (generation !== token || !allowed(current)) return undefined;
          // Preserve old monthly archive fields while attaching the new frozen keynote snapshot.
          return {...(withoutTraining(previous) || {}),month:draft.month,teamName:draft.teamName || 'Presence',leader:draft.leader || '',
            headline:draft.headline || '',weeks:draft.weeks,members:draft.members,
            interviews:recruiting.booking,showups:recruiting.showup,starters:recruiting.starter,
            updatedAt:publishedAt,publishedAt,publishedBy:user.uid,keynote:snapshot};
        },{applyLocally:false});
        if (!result.committed) throw error('recap/conflict','세션이 변경되어 발행을 취소했습니다.');
        return result.snapshot.val();
      } finally {pinned.release();}
    },
    async createShare(draft,token) {
      checkDraft(draft);
      if (!/^[A-Za-z0-9_-]{10,64}$/.test(String(token || ''))) throw error('recap/validation','공유 링크 형식을 확인해 주세요.');
      const user = await requireEditor(), f = await firebase();
      await f.db.set(f.db.ref(f.database,`recapShares/${token}`),{month:draft.month,teamName:draft.teamName || 'Presence',
        createdAt:Date.now(),createdBy:user.uid,keynote:withoutTraining(clone(draft))});
      return token;
    },
    async removeShare(token) {
      if (!/^[A-Za-z0-9_-]{10,64}$/.test(String(token || ''))) return;
      await requireEditor();
      const f = await firebase();
      await f.db.set(f.db.ref(f.database,`recapShares/${token}`),null);
    },
    async logout() {
      stopSourceWatches();
      current = null; generation++;
      const f = await firebase(), anonymous = f.session.currentUser;
      // Signing out always happens, even if clearing the server session fails.
      try {if (anonymous) await readWithin(f.db.set(f.db.ref(f.database,`authSessions/${anonymous.uid}`),null),'로그아웃 세션',3000);}
      catch (_) { /* Local sign-out must complete even when the network cannot remove the old anonymous session. */ }
      finally {await f.auth.signOut(f.session);}
    },
  };
  return api;
}

// Public, login-free reader for one shared recap snapshot. It never touches workbook sources.
export function shareReader() {
  return {
    async read(token) {
      if (String(token || '').startsWith('z.')) {
        try {
          const b64 = token.slice(2).replace(/-/g,'+').replace(/_/g,'/'), bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
          const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          const keynote = JSON.parse(await new Response(stream).text());
          if (!keynote || !validMonth(keynote.month)) throw new Error('invalid');
          return {month:keynote.month,teamName:keynote.teamName || 'Presence',keynote:withoutTraining(keynote)};
        } catch (cause) { throw error('recap/share','공유 링크가 잘렸거나 올바르지 않습니다. 받은 링크 전체를 다시 열어 주세요.'); }
      }
      if (!/^[A-Za-z0-9_-]{10,64}$/.test(String(token || ''))) throw error('recap/share','공유 링크가 올바르지 않습니다. 링크 전체를 다시 확인해 주세요.');
      const f = await firebase();
      if (f.session.authStateReady) await readWithin(f.session.authStateReady(),'인증');
      if (!f.session.currentUser) await readWithin(f.auth.signInAnonymously(f.session),'인증');
      let value;
      try { value = await readWithin(f.db.get(f.db.ref(f.database,`recapShares/${token}`)).then(s => s.val()),'공유 리캡'); }
      catch (cause) { throw error('recap/share','공유 리캡을 열 수 없습니다. 링크가 해제되었거나 아직 공유 설정이 되지 않았습니다.'); }
      if (!value?.keynote || !validMonth(value.month)) throw error('recap/share','공유가 해제되었거나 없는 링크입니다.');
      return withoutTraining(value);
    },
  };
}

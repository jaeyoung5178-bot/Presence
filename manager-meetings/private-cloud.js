(function(){
  'use strict';
  // Public Firebase project configuration; private meeting content is never bundled here.
  const CONFIG={apiKey:'AIzaSyCYKKnK8myrSM-eip9HEJxYRq_hzpfPUY0',authDomain:'presence-team.firebaseapp.com',databaseURL:'https://presence-team-default-rtdb.asia-southeast1.firebasedatabase.app',projectId:'presence-team',appId:'1:1056684483470:web:1f50113d410b53458d3adf'};
  const PRIVATE_PATH='managerMeetingPrivate/first-team-swot';
  let sdkPromise;
  function sdk(){
    if(!sdkPromise)sdkPromise=Promise.all([
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js'),
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js'),
      import('https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js')
    ]).then(([app,auth,database])=>({app,auth,database})).catch(error=>{sdkPromise=null;throw error;});
    return sdkPromise;
  }
  function bounded(promise){let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('connection timeout')),15000);})]).finally(()=>clearTimeout(timer));}
  const uidValid=value=>typeof value==='string'&&value.length>0&&value.length<=180&&!/[.#$\/\[\]]/.test(value);
  const denied=error=>/permission.denied|permission_denied|unauthorized/i.test(String(error?.code||''));
  function proofOf(value){let hash=5381;for(const c of value)hash=((hash<<5)+hash+c.charCodeAt(0))>>>0;return hash.toString(36);}
  function create({onState}={}){
    if(typeof onState!=='function')throw new Error('state handler required');
    let api=null,auth=null,db=null,started=false,disposed=false,suspended=false,loginPending=false,canonical='',sessionWrite=null;
    let operation=0,authEpoch=0,sessionEpoch=0,profileEpoch=0,privateReadEpoch=0;
    let authStop=null,sessionStop=null,profileStop=null,privateStop=null;
    const emit=(status,payload)=>{if(!disposed)onState(payload===undefined?{status}:{status,payload});};
    function stopPrivate(){profileEpoch++;privateReadEpoch++;privateStop?.();privateStop=null;}
    function stopProfile(){sessionEpoch++;canonical='';stopPrivate();profileStop?.();profileStop=null;}
    function stopSession(){authEpoch++;stopProfile();sessionStop?.();sessionStop=null;}
    function listen(path,callback,onError){
      let active=true,stop=null;
      const timer=setTimeout(()=>{if(active){active=false;stop?.();onError({code:'connection-timeout'});}},15000);
      try{stop=api.database.onValue(api.database.ref(db,path),snapshot=>{
        if(!active)return;clearTimeout(timer);callback(snapshot.val());
      },error=>{if(!active)return;active=false;clearTimeout(timer);onError(error);});}
      catch(error){active=false;clearTimeout(timer);onError(error);}
      return()=>{active=false;clearTimeout(timer);stop?.();};
    }
    function observeUser(user){
      stopSession();
      const authRun=authEpoch;
      if(disposed)return;
      if(!user||suspended){emit('signedout');return;}
      emit('loading');
      sessionStop=listen('authSessions/'+user.uid,session=>{
        if(disposed||authRun!==authEpoch||auth.currentUser?.uid!==user.uid||suspended)return;
        stopProfile();const sessionRun=sessionEpoch;
        emit('loading');
        const canonicalUid=session?.userUid;
        if(!uidValid(canonicalUid)){emit(loginPending?'loading':'signedout');return;}
        profileStop=listen('users/'+canonicalUid,profile=>{
          if(disposed||authRun!==authEpoch||sessionRun!==sessionEpoch||suspended)return;
          stopPrivate();const profileRun=profileEpoch;
          emit('loading');
          if(!profile||profile.status!=='active'){emit('forbidden');return;}
          canonical=canonicalUid;
          privateStop=listen(PRIVATE_PATH,()=>{
            if(disposed||authRun!==authEpoch||sessionRun!==sessionEpoch||profileRun!==profileEpoch||suspended)return;
            const readRun=++privateReadEpoch;
            const current=()=>!disposed&&!suspended&&authRun===authEpoch&&sessionRun===sessionEpoch&&profileRun===profileEpoch&&readRun===privateReadEpoch;
            // Listener snapshots may come from SDK memory. Only fresh server reads can reveal content.
            emit('loading');
            readForDownload().then(payload=>{
              if(!current())return;
              if(!payload){emit('error');return;}
              emit('ready',payload);
            }).catch(()=>{if(current())emit('error');});
          },error=>{
            if(disposed||authRun!==authEpoch||sessionRun!==sessionEpoch||profileRun!==profileEpoch)return;
            emit(denied(error)?'forbidden':'error');
          });
        },error=>{
          if(disposed||authRun!==authEpoch||sessionRun!==sessionEpoch)return;
          stopPrivate();emit(denied(error)?'forbidden':'error');
        });
      },error=>{
        if(disposed||authRun!==authEpoch)return;
        stopProfile();emit(denied(error)?'signedout':'error');
      });
    }
    async function start(){
      if(disposed)return;
      if(started){observeUser(auth?.currentUser);return;}
      const run=++operation;emit('loading');
      try{
        const loaded=await bounded(sdk());
        if(disposed||run!==operation)return;
        api=loaded;
        const app=api.app.getApps().find(app=>app.name==='recapStudio')||api.app.initializeApp(CONFIG,'recapStudio');
        auth=api.auth.getAuth(app);db=api.database.getDatabase(app);
        if(auth.authStateReady)await bounded(auth.authStateReady());
        if(disposed||run!==operation)return;
        started=true;
        authStop=api.auth.onAuthStateChanged(auth,observeUser,()=>{stopSession();emit('error');});
      }catch{if(!disposed&&run===operation){started=false;emit('error');}}
    }
    async function login(id,password){
      if(disposed)throw new Error('closed');
      if(!started){await start();if(!started)throw new Error('connection unavailable');}
      const run=++operation;
      const valid=()=>!disposed&&run===operation;
      const wasSuspended=suspended;
      suspended=false;loginPending=true;stopSession();emit('loading');
      try{
        if(wasSuspended&&auth.currentUser){await bounded(api.auth.signOut(auth));if(!valid())return;}
        let user=auth.currentUser;
        if(!user)user=(await bounded(api.auth.signInAnonymously(auth))).user;
        if(!valid())return;
        const key=String(id||'').trim().toLowerCase().replace(/[.#$\/\[\]]/g,'_');
        if(!key||key.length>180||typeof password!=='string'||!password)throw new Error('invalid login');
        const snapshot=await bounded(api.database.get(api.database.ref(db,'loginIndex/'+key)));
        if(!valid())return;
        const canonicalUid=snapshot.val();
        if(!uidValid(canonicalUid))throw new Error('invalid login');
        if(auth.currentUser?.uid!==user.uid)throw new Error('identity changed');
        const proof=proofOf(password);password='';
        // Only the existing workbook authentication session is written. Meeting data is read-only.
        sessionWrite=api.database.set(api.database.ref(db,'authSessions/'+user.uid),{idKey:key,userUid:canonicalUid,proof,createdAt:Date.now()});
        await bounded(sessionWrite);sessionWrite=null;
        if(!valid())return;
        loginPending=false;observeUser(auth.currentUser);
      }catch{
        password='';
        if(valid()){loginPending=false;suspended=true;stopSession();emit('signedout');throw new Error('login failed');}
      }
    }
    async function logout(){
      operation++;loginPending=false;suspended=true;stopSession();emit('signedout');
      if(!auth)return;
      const user=auth.currentUser;let failed=false;
      try{
        if(sessionWrite)await bounded(sessionWrite.catch(()=>{}));
        if(user)await bounded(api.database.set(api.database.ref(db,'authSessions/'+user.uid),null));
      }catch{failed=true;}
      finally{sessionWrite=null;try{await api.auth.signOut(auth);}catch{failed=true;}}
      if(failed)throw Object.assign(new Error('session close failed'),{code:'session-close-failed'});
    }
    async function readForDownload(){
      const user=auth?.currentUser,owner=canonical;
      const stamp=[authEpoch,sessionEpoch,profileEpoch];
      const valid=()=>!disposed&&!suspended&&auth?.currentUser?.uid===user?.uid&&canonical===owner&&stamp[0]===authEpoch&&stamp[1]===sessionEpoch&&stamp[2]===profileEpoch;
      if(!user||!uidValid(owner)||!valid())throw new Error('identity changed');
      const token=await bounded(user.getIdToken());
      if(!valid())throw new Error('identity changed');
      async function fresh(path){
        const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
        try{
          const response=await fetch(CONFIG.databaseURL+'/'+path+'.json?auth='+encodeURIComponent(token),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
          if(!valid())throw new Error('identity changed');
          if(!response.ok){
            if(response.status===401||response.status===403){stopPrivate();emit('forbidden');}
            throw new Error('download permission unavailable');
          }
          const value=await response.json();if(!valid())throw new Error('identity changed');return value;
        }finally{clearTimeout(timer);}
      }
      const session=await fresh('authSessions/'+user.uid);
      if(session?.userUid!==owner){observeUser(auth.currentUser);throw new Error('identity changed');}
      const profile=await fresh('users/'+owner);
      if(profile?.status!=='active'){stopPrivate();emit('forbidden');throw new Error('inactive account');}
      return fresh(PRIVATE_PATH);
    }
    function retry(){
      if(disposed)return;
      operation++;loginPending=false;suspended=false;stopSession();emit('loading');
      if(started)observeUser(auth.currentUser);else return start();
    }
    function dispose(){
      if(disposed)return;
      operation++;disposed=true;stopSession();authStop?.();authStop=null;
      auth=null;db=null;api=null;
    }
    return {start,login,logout,retry,readForDownload,dispose};
  }
  window.PresenceManagerPrivate=Object.freeze({create});
})();

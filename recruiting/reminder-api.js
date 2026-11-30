// Set only after the authenticated backend has been deployed and verified.
// No provider credential is ever sent to or stored by this browser module.
export const REMINDER_API_URL = '';

export function createReminderApi({endpoint = REMINDER_API_URL, getToken, fetcher = globalThis.fetch} = {}) {
  const available = Boolean(endpoint);
  async function request(action, value = {}) {
    if (!available) return {connected:false, serverConnected:false, authorized:false, autoEnabled:false, reason:'not_configured', jobs:[]};
    const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),15000);
    try {
      const token=await getToken();if(!token)throw Error('로그인 상태를 확인한 뒤 다시 시도해 주세요.');
      const response=await fetcher(endpoint,{method:'POST',mode:'cors',credentials:'omit',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({action,...value}),signal:controller.signal});
      const body=await response.json().catch(()=>null);
      if(!response.ok){if(response.status===401)throw Error('로그인 시간이 만료됐어요. 다시 로그인해 주세요.');if(response.status===403)throw Error('이 계정은 자동 문자 발송 권한이 없어요.');throw Error(body?.message||'문자 서비스 연결 상태를 확인하지 못했어요. 다시 시도해 주세요.');}
      if(!body||typeof body!=='object')throw Error('문자 서비스의 응답을 확인하지 못했어요.');
      return body;
    } catch(error) {
      if(error.name==='AbortError')throw Error('문자 서비스 응답이 늦어요. 잠시 후 다시 확인해 주세요.');
      throw error;
    } finally {clearTimeout(timeout);}
  }
  return {available,request};
}

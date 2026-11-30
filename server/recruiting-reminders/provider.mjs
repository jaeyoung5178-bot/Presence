import {createHmac,randomBytes} from 'node:crypto';

export class ProviderError extends Error {constructor(code,uncertain=true){super(code);this.code=code;this.uncertain=uncertain;}}
export function authorization(apiKey,secret,date=new Date().toISOString(),salt=randomBytes(16).toString('hex')) {
  const signature=createHmac('sha256',secret).update(date+salt).digest('hex');
  return `HMAC-SHA256 apiKey=${apiKey}, date=${date}, salt=${salt}, signature=${signature}`;
}
export function createSolapi({apiKey,secret,fetchImpl=fetch}) {
  if(!apiKey||!secret)throw new ProviderError('missing_credentials',false);
  const groupPath=id=>{if(!/^G4V[A-Za-z0-9]{10,80}$/.test(id))throw new ProviderError('invalid_group_id',false);return `/messages/v4/groups/${id}`;};
  async function request(method,path,body) {
    let response;
    try {response=await fetchImpl(`https://api.solapi.com${path}`,{method,headers:{Authorization:authorization(apiKey,secret),'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(10000),redirect:'error'});}
    catch {throw new ProviderError('provider_network_unknown');}
    if(!response.ok)throw new ProviderError('provider_request_failed',response.status>=500||response.status===408||response.status===429);
    try{return await response.json();}catch{throw new ProviderError('provider_response_unknown');}
  }
  return {
    createGroup:job=>request('POST','/messages/v4/groups',{strict:true,allowDuplicates:false,customFields:{presenceJob:job}}),
    addMessage:(id,message)=>request('PUT',`${groupPath(id)}/messages`,{messages:[message]}),
    schedule:(id,date)=>request('POST',`${groupPath(id)}/schedule`,{scheduledDate:date}),
    cancel:id=>request('DELETE',`${groupPath(id)}/schedule`),
    send:id=>request('POST',`${groupPath(id)}/send`,{}),
    getGroup:id=>request('GET',groupPath(id))
  };
}

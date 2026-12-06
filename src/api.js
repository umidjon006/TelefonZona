// Thin client for the TelefonZona server. It is only used when the page itself
// was served by that server (it adds <meta name="telefonzona-server">). On static
// hosting the app keeps working locally exactly as before.
export class ApiError extends Error{
  constructor(message,status=0,code=undefined){super(message);this.status=status;this.code=code;}
}

export const isServerPage=()=>typeof document!=='undefined'&&!!document.querySelector('meta[name="telefonzona-server"]');

const TIMEOUT_MS=20000;

async function request(method,path,body,{text=false}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),TIMEOUT_MS);
  let response;
  try{
    response=await fetch(path,{
      method,credentials:'same-origin',cache:'no-store',signal:controller.signal,
      headers:{'X-TZ-Client':'web',...(body!==undefined?{'Content-Type':'application/json'}:{})},
      body:body===undefined?undefined:JSON.stringify(body),
    });
  }catch{
    throw new ApiError('Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.',0);
  }finally{clearTimeout(timer);}
  if(text&&response.ok)return response.text();
  let json=null;
  try{json=await response.json();}catch{}
  if(!response.ok)throw new ApiError(json?.error||`Server xatosi (${response.status}).`,response.status,json?.code);
  return json;
}

export const api={
  login:(username,password)=>request('POST','/api/login',{username,password}),
  logout:()=>request('POST','/api/logout',{}),
  me:()=>request('GET','/api/me'),
  // Without `since` the full snapshot is returned; with it, {unchanged:true} if nothing changed,
  // or only the records that changed since that version ({delta}) when the server still knows them.
  state:since=>request('GET','/api/state'+(since===undefined?'':'?since='+encodeURIComponent(since))),
  command:(command,args,opId,since)=>request('POST','/api/commands',{command,args,opId,...(since>=0?{since}:{})}),
  receipt:id=>request('GET','/api/receipts/'+encodeURIComponent(id)),
  changePassword:(current,next)=>request('POST','/api/password',{current,next}),
  accounts:()=>request('GET','/api/accounts'),
  saveAccount:body=>request('POST','/api/accounts/save',body),
  securityEvents:()=>request('GET','/api/security/events'),
  logoutAll:()=>request('POST','/api/logout-all',{}),
  backupStatus:()=>request('GET','/api/backup/status'),
  backupNow:()=>request('POST','/api/backup/offsite',{}),
  connectors:()=>request('GET','/api/connectors'),
  revokeConnector:id=>request('POST','/api/connectors/revoke',{id}),
  exportBackup:()=>request('GET','/api/export',undefined,{text:true}),
};

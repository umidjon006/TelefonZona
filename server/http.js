import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import {DEFAULT_PEOPLE,people,isAdmin,can} from '../src/access.js';
import {remindersFor} from '../src/reminders.js';
import {localDate} from '../src/business.js';
import {Auth,AuthError} from './auth.js';
import {CommandError,assertPlain} from './commands.js';
import {viewFor,receiptFor} from './view.js';
import {OAuth,OAuthError,SCOPE,SCOPE_READ,SCOPE_WRITE,SCOPES} from './oauth.js';
import {handleMcp} from './mcp.js';
import {isFrontendPath,CONTENT_TYPES} from '../scripts/frontend-files.mjs';

const COOKIE='tz_session';
const MAX_BODY=1024*1024;
// Bodies above this are gzipped when the client accepts it (shop state is mostly repeated JSON).
const GZIP_FROM=1024;
// The Claude sign-in page runs no other script: this one only adds the show/hide eye to the
// password field, and the page's CSP allows exactly this text by its hash.
const EYE_SCRIPT="document.querySelectorAll('input[type=password]').forEach(function(i){var w=document.createElement('span');w.className='pw';i.parentNode.insertBefore(w,i);w.appendChild(i);var b=document.createElement('button');b.type='button';b.className='eye';b.textContent='Ko\u2018rsatish';b.setAttribute('aria-pressed','false');b.onclick=function(){var s=i.type==='password';i.type=s?'text':'password';b.textContent=s?'Yashirish':'Ko\u2018rsatish';b.setAttribute('aria-pressed',String(s));i.focus();};i.form.addEventListener('submit',function(){i.type='password';});w.appendChild(b);});";
const EYE_HASH="'sha256-"+createHash('sha256').update(EYE_SCRIPT).digest('base64')+"'";
// Otabek is warned when the saved shop state grows near the server check limit (64 MB).
const STATE_WARN_BYTES=48*1024*1024;
function encode(req,body,headers){
  const buffer=Buffer.isBuffer(body)?body:Buffer.from(body);
  if(buffer.length<GZIP_FROM||!/\bgzip\b/i.test(String(req?.headers['accept-encoding']||'')))return {buffer,headers:{...headers,'Content-Length':buffer.length}};
  const zipped=gzipSync(buffer,{level:6});
  return {buffer:zipped,headers:{...headers,'Content-Encoding':'gzip','Vary':'Accept-Encoding','Content-Length':zipped.length}};
}

class HttpError extends Error{constructor(message,status,code){super(message);this.status=status;this.code=code;}}

function parseCookies(header=''){
  const out={};
  for(const part of header.split(';')){const i=part.indexOf('=');if(i>0)out[part.slice(0,i).trim()]=part.slice(i+1).trim();}
  return out;
}

async function readJson(req,{allowArray=false}={}){
  const type=String(req.headers['content-type']||'');
  if(!type.toLowerCase().startsWith('application/json'))throw new HttpError('JSON yuboring.',415);
  const chunks=[];let size=0;
  for await(const chunk of req){
    size+=chunk.length;
    if(size>MAX_BODY)throw new HttpError('So‘rov juda katta.',413);
    chunks.push(chunk);
  }
  try{
    const body=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
    if(!body||typeof body!=='object'||(Array.isArray(body)&&!allowArray))throw 0;
    assertPlain(body);
    return body;
  }catch(error){
    if(error instanceof CommandError)throw error;
    throw new HttpError('JSON noto‘g‘ri.',400);
  }
}

// Hash of the one inline script in index.html so CSP can stay strict.
async function pageSecurity(staticDir){
  try{
    const html=await readFile(path.join(staticDir,'index.html'),'utf8');
    const hashes=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>`'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`);
    return `default-src 'self'; script-src 'self' ${hashes.join(' ')}; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
  }catch{return "default-src 'self'";}
}

export async function createApp({store,auth,config,log=()=>{},oauth=new OAuth(store.db,auth),offsite=null}){
  let lastManualOffsite=0;
  const csp=await pageSecurity(config.staticDir);

  const baseHeaders=extra=>({
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY',
    'Cross-Origin-Opener-Policy':'same-origin',
    // Once the site is served over HTTPS, browsers must keep using HTTPS.
    ...(config.secureCookies?{'Strict-Transport-Security':'max-age=31536000; includeSubDomains'}:{}),
    ...extra,
  });
  const send=(res,status,body,extra={})=>{
    const {buffer,headers}=encode(res.req,JSON.stringify(body),{'Content-Type':'application/json; charset=utf-8',...extra});
    res.writeHead(status,baseHeaders(headers));
    res.end(buffer);
  };
  const clientIp=req=>{
    // Behind a trusted proxy (Railway puts the client's address in X-Real-IP).
    if(config.trustProxy){
      const real=String(req.headers['x-real-ip']||'').trim();if(real)return real.slice(0,64);
      // The proxy appends the address it saw; earlier entries are whatever the client claimed.
      const forwarded=String(req.headers['x-forwarded-for']||'').split(',').map(x=>x.trim()).filter(Boolean).at(-1);if(forwarded)return forwarded.slice(0,64);
    }
    return req.socket.remoteAddress||'';
  };
  const secure=req=>config.secureCookies||(config.trustProxy&&req.headers['x-forwarded-proto']==='https');
  const sessionCookie=(req,token,maxAgeMs)=>`${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(maxAgeMs/1000)}${secure(req)?'; Secure':''}`;
  const clearCookie=req=>`${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure(req)?'; Secure':''}`;

  // Cookies alone must never authorise a write coming from another site.
  function assertSameSite(req){
    if(req.headers['x-tz-client']!=='web')throw new HttpError('So‘rov rad etildi. Sahifani yangilab, qayta urinib ko‘ring.',403);
    const origin=req.headers.origin;
    if(origin&&origin!=='null'){
      let host;try{host=new URL(origin).host;}catch{throw new HttpError('So‘rov rad etildi. Sahifani yangilab, qayta urinib ko‘ring.',403);}
      if(host!==req.headers.host&&!config.allowedOrigins.includes(origin))throw new HttpError('So‘rov rad etildi. Sahifani yangilab, qayta urinib ko‘ring.',403);
    }
  }

  const bossOnly=actor=>{if(!isAdmin(actor))throw new HttpError('Bu amal faqat Otabek uchun.',403);};

  function identify(req){
    const token=parseCookies(req.headers.cookie)[COOKIE];
    const actor=auth.authenticate(token);
    if(!actor)throw new HttpError('Tizimga kiring.',401);
    // A switched-off account is signed out on its very next request.
    const account=auth.account(actor);
    if(!account||account.disabled){auth.logout(token);throw new HttpError('Tizimga kiring.',401);}
    return {actor,token,mustChange:account.mustChange};
  }

  const isKeyed=value=>Array.isArray(value)&&value.every(item=>item&&typeof item==='object'&&typeof item.id==='string');
  // What changed since the phone's version, filtered exactly like a full view (viewFor on just the
  // touched records). Null when only a full snapshot is safe: unknown history, or settings changed
  // (permissions decide what a person may see at all).
  const changesFor=(actor,since)=>{
    const steps=store.changesSince(since);
    if(!steps||steps.some(step=>step.delta.settings))return null;
    const {version,state}=store.read();
    const touched={},replaced=new Set();
    for(const {delta} of steps)for(const [key,change] of Object.entries(delta)){
      if(change.replace){replaced.add(key);continue;}
      touched[key]||=new Set();for(const id of [...change.a,...change.c])touched[key].add(id);
    }
    const slim={...state};
    for(const [key,value] of Object.entries(state))if(isKeyed(value))slim[key]=touched[key]?value.filter(item=>touched[key].has(item.id)):[];
    const view=viewFor(slim,actor,version),records={};
    for(const key of Object.keys(touched))if(Array.isArray(view[key]))records[key]=view[key];
    const values={};
    if(replaced.size){const full=viewFor(state,actor,version);for(const key of replaced)values[key]=full[key];}
    return {version,since,delta:{steps:steps.map(step=>step.delta),records,values},reminders:[...storageReminders(actor),...remindersFor(state,actor)]};
  };
  const snapshot=(actor,since)=>{
    if(since!==undefined){const changes=changesFor(actor,since);if(changes)return changes;}
    const {version,state}=store.read();
    return {version,view:viewFor(state,actor,version),reminders:[...storageReminders(actor),...remindersFor(state,actor)]};
  };
  const stateBytes=()=>store.db.prepare('SELECT length(json) AS n FROM app_state WHERE id=1').get()?.n||0;
  const storageReminders=actor=>{
    if(!isAdmin(actor))return [];
    const bytes=stateBytes();
    const out=bytes>=STATE_WARN_BYTES?[{kind:'system',level:'danger',text:`Do‘kon ma’lumotlari ${Math.round(bytes/1048576)} MB ga yetdi (chegara 64 MB). Dasturchiga ayting: eski yillarni arxivlash kerak.`}]:[];
    // Setup still missing on a live shop: staff who cannot sign in yet, and no copy outside the server.
    const noAccount=DEFAULT_PEOPLE.filter(p=>!isAdmin(p.id)&&!auth.account(p.id)).map(p=>people(store.read().state).find(x=>x.id===p.id)?.name||p.id);
    if(noAccount.length)out.push({kind:'setup',level:'today',action:'accounts',text:`${noAccount.join(' va ')}: hali hisob ochilmagan, tizimga kira olmaydi.`});
    if(config.secureCookies&&!offsite?.status().configured)out.push({kind:'setup',level:'today',action:'offsite',text:'Tashqi zaxira (Google Drive) yoqilmagan: ma’lumot faqat serverda turibdi.'});
    for(const lock of auth.recentLockouts())out.push({kind:'system',level:'warn',text:`Oxirgi sutkada «${lock.username}» logini bilan ${lock.n} marta ko‘p xato parol kiritilib, urinish to‘xtatildi. Siz bo‘lmasangiz, Xavfsizlik tarixini ko‘ring.`});
    return out;
  };
  const profile=(actor,state)=>{
    const person=people(state).find(p=>p.id===actor);
    const account=auth.account(actor);
    return {id:actor,username:account?.username,mustChange:!!account?.mustChange,name:person.name,role:person.role,admin:isAdmin(actor),permissions:Object.fromEntries(['sell','credit','priceException','inventory','products','services','stock','prices','cash','debts','returns','defects','reverse'].map(id=>[id,can(state,actor,id)]))};
  };

  // Otabek opens or changes a person's account: login name, temporary password, on/off.
  // A temporary password has to be replaced by the person at the first sign-in.
  async function saveAccount(actor,body,req){
    if(!DEFAULT_PEOPLE.some(p=>p.id===body.person))throw new HttpError('Xodimni tanlang.',422);
    const by=actor,ip=clientIp(req);
    if(body.disabled!==undefined&&typeof body.disabled!=='boolean')throw new HttpError('Holat noto‘g‘ri.',422);
    if(body.disabled===true&&body.person===actor)throw new HttpError('O‘zingizning hisobingizni o‘chira olmaysiz.',422);
    if(body.password!==undefined){
      if(body.person===actor)throw new HttpError('O‘z parolingizni «Hisob» menyusidan almashtiring.',422);
      await auth.setPassword(body.person,body.password,{temporary:true,username:body.username,by,ip});
    }else if(body.username!==undefined)auth.setUsername(body.person,body.username,{by,ip});
    if(body.disabled!==undefined)auth.setDisabled(body.person,body.disabled,{by,ip});
  }

  async function api(req,res,url){
    const route=`${req.method} ${url.pathname}`;
    if(route==='GET /api/health')return send(res,200,{ok:true,version:store.version()});
    if(req.method!=='GET')assertSameSite(req);

    if(route==='POST /api/login'){
      const body=await readJson(req);
      const result=await auth.login(String(body.username??''),body.password,{ip:clientIp(req),userAgent:req.headers['user-agent']});
      const {state,version}=store.read();
      return send(res,200,{ok:true,user:profile(result.personId,state),mustChange:result.mustChange,version},{'Set-Cookie':sessionCookie(req,result.token,result.expiresAt-Date.now())});
    }
    if(route==='POST /api/logout'){
      auth.logout(parseCookies(req.headers.cookie)[COOKIE]);
      return send(res,200,{ok:true},{'Set-Cookie':clearCookie(req)});
    }

    const {actor,token,mustChange}=identify(req);
    // A temporary password is only good for choosing a real one.
    if(mustChange&&!['GET /api/me','POST /api/password'].includes(route))throw new HttpError('Avval vaqtinchalik parolni o‘zingizniki bilan almashtiring.',403,'password_change_required');
    if(route==='GET /api/me'){
      const {state,version}=store.read();
      return send(res,200,{user:profile(actor,state),version});
    }
    if(route==='GET /api/state'){
      const since=url.searchParams.get('since');
      if(since!==null&&Number(since)===store.version())return send(res,200,{unchanged:true,version:store.version()});
      return send(res,200,snapshot(actor,since===null?undefined:Number(since)));
    }
    if(req.method==='GET'&&url.pathname.startsWith('/api/receipts/')){
      let id;try{id=decodeURIComponent(url.pathname.slice('/api/receipts/'.length));}catch{throw new HttpError('Chek raqami noto‘g‘ri.',400);}
      const {state}=store.read();
      const sale=receiptFor(state,actor,id.trim().replace(/^#/,'').toUpperCase());
      if(!sale)throw new HttpError('Bu raqamdagi chek topilmadi.',404);
      return send(res,200,{sale});
    }
    if(route==='GET /api/reminders'){
      const {state}=store.read();
      return send(res,200,{reminders:[...storageReminders(actor),...remindersFor(state,actor)]});
    }
    if(route==='POST /api/commands'){
      const body=await readJson(req);
      if(typeof body.command!=='string')throw new HttpError('Amal nomi kerak.',400);
      const outcome=store.execute({actor,command:body.command,args:body.args??{},opId:body.opId});
      return send(res,200,{ok:true,result:outcome.result,replayed:outcome.replayed,...snapshot(actor,Number.isSafeInteger(body.since)?body.since:undefined)});
    }
    if(route==='POST /api/password'){
      const body=await readJson(req);
      const fresh=await auth.changePassword(actor,body.current,body.next,{ip:clientIp(req),agent:req.headers['user-agent']});
      return send(res,200,{ok:true},{'Set-Cookie':sessionCookie(req,fresh.token,fresh.expiresAt-Date.now())});
    }
    if(route==='POST /api/logout-all'){
      auth.revokeSessions(actor);auth.record('logout_all',{personId:actor,ip:clientIp(req)});
      return send(res,200,{ok:true},{'Set-Cookie':clearCookie(req)});
    }
    if(route==='GET /api/accounts'){
      bossOnly(actor);
      const {state}=store.read();
      return send(res,200,{accounts:auth.accounts().map(a=>({person:a.personId,name:people(state).find(p=>p.id===a.personId).name,username:a.username,hasPassword:a.hasPassword,mustChange:a.mustChange,disabled:a.disabled,lastLogin:a.lastLogin,devices:auth.sessionCount(a.personId)}))});
    }
    if(route==='POST /api/accounts/save'){
      bossOnly(actor);
      await saveAccount(actor,await readJson(req),req);
      return send(res,200,{ok:true});
    }
    if(route==='GET /api/backup/status'){
      bossOnly(actor);
      return send(res,200,{...(offsite?offsite.status():{configured:false,problems:[]}),stateBytes:stateBytes(),stateLimitBytes:64*1024*1024});
    }
    if(route==='POST /api/backup/offsite'){
      bossOnly(actor);
      if(!offsite?.config.enabled)throw new HttpError('Tashqi zaxira sozlanmagan (docs/BACKUP-GOOGLE-DRIVE.md).',409);
      if(Date.now()-lastManualOffsite<120000)throw new HttpError('Hozirgina yuborildi. 2 daqiqadan keyin qayta urinib ko‘ring.',429);
      lastManualOffsite=Date.now();
      return send(res,200,await offsite.runOnce());
    }
    if(route==='GET /api/security/events'){
      bossOnly(actor);
      const {state}=store.read();
      return send(res,200,{events:auth.events(80).map(e=>({at:e.at,person:e.person_id,personName:people(state).find(p=>p.id===e.person_id)?.name||null,username:e.username,event:e.event,ip:e.ip,agent:e.agent,detail:e.detail}))});
    }
    if(route==='POST /api/admin/password'){
      // Older name of "give someone a temporary password".
      bossOnly(actor);
      const body=await readJson(req);
      await saveAccount(actor,{person:body.person,password:body.password},req);
      return send(res,200,{ok:true});
    }
    if(route==='GET /api/connectors'){
      const {state}=store.read();
      return send(res,200,{connectors:oauth.connections(isAdmin(actor)?null:actor).map(c=>({...c,personName:people(state).find(p=>p.id===c.person)?.name||c.person}))});
    }
    if(route==='POST /api/connectors/revoke'){
      const body=await readJson(req);
      if(!oauth.revokeConnection(body.id,isAdmin(actor)?null:actor))throw new HttpError('Ulanish topilmadi.',404);
      return send(res,200,{ok:true});
    }
    if(route==='GET /api/export'){
      bossOnly(actor);
      const {state}=store.fullState();
      const stamp=localDate();
      const {buffer,headers}=encode(req,JSON.stringify(state,null,2),{'Content-Type':'application/json; charset=utf-8','Content-Disposition':`attachment; filename="telefonzona-nusxa-${stamp}.json"`});
      res.writeHead(200,baseHeaders(headers));
      return void res.end(buffer);
    }
    throw new HttpError('Topilmadi.',404);
  }

  const staticCache=new Map();
  async function serveStatic(req,res,url){
    if(!['GET','HEAD'].includes(req.method)){res.writeHead(405,baseHeaders({Allow:'GET, HEAD'}));return void res.end();}
    let pathname=url.pathname==='/'?'/index.html':url.pathname;
    if(!isFrontendPath(pathname)){res.writeHead(404,baseHeaders({'Content-Type':'text/plain; charset=utf-8'}));return void res.end('Topilmadi');}
    try{
      let content=await readFile(path.join(config.staticDir,pathname));
      const headers={'Content-Type':CONTENT_TYPES[path.extname(pathname)]||'application/octet-stream'};
      if(pathname==='/index.html'){
        headers['Content-Security-Policy']=csp;
        // Tells the app it is served by this server, so it signs in and saves here instead of locally.
        content=Buffer.from(content.toString('utf8').replace('<head>','<head><meta name="telefonzona-server" content="1">'));
      }
      // Files are revalidated (not re-downloaded) on each visit: same content, same ETag.
      const etag='"'+createHash('sha1').update(content).digest('base64url')+'"';
      headers['Cache-Control']='no-cache';headers.ETag=etag;
      if(String(req.headers['if-none-match']||'').split(/\s*,\s*/).includes(etag)){res.writeHead(304,baseHeaders({'Cache-Control':'no-cache',ETag:etag}));return void res.end();}
      // Files only change on deploy: compress each version once.
      const cacheKey=etag+(/\bgzip\b/i.test(String(req.headers['accept-encoding']||''))?'z':'');
      let encoded=staticCache.get(cacheKey);
      if(!encoded){encoded=encode(req,content,headers);if(staticCache.size>200)staticCache.clear();staticCache.set(cacheKey,encoded);}
      res.writeHead(200,baseHeaders(encoded.headers));
      res.end(req.method==='HEAD'?undefined:encoded.buffer);
    }catch(error){
      res.writeHead(error.code==='ENOENT'?404:500,baseHeaders({'Content-Type':'text/plain; charset=utf-8'}));
      res.end(error.code==='ENOENT'?'Topilmadi':'Faylni ochib bo‘lmadi.');
    }
  }

  // ---- Claude connector: OAuth endpoints and the MCP endpoint ----
  const publicBase=req=>{
    if(config.publicUrl)return config.publicUrl;
    const proto=(config.trustProxy&&req.headers['x-forwarded-proto'])||'http';
    return `${proto}://${req.headers.host}`;
  };
  const oauthError=(res,error,status=400)=>send(res,status,{error:error.code||'invalid_request',error_description:error.message},{'Cache-Control':'no-store'});
  async function readForm(req){
    const type=String(req.headers['content-type']||'').toLowerCase();
    if(!type.startsWith('application/x-www-form-urlencoded'))throw new OAuthError('invalid_request','Forma ma’lumoti kerak.');
    const chunks=[];let size=0;
    for await(const chunk of req){size+=chunk.length;if(size>16384)throw new OAuthError('invalid_request','So‘rov juda katta.',413);chunks.push(chunk);}
    return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
  }
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const PAGE_CSP="default-src 'none'; script-src "+EYE_HASH+"; style-src 'unsafe-inline'; form-action 'self' https://claude.ai https://claude.com http://localhost:* http://127.0.0.1:*; frame-ancestors 'none'; base-uri 'none'";
  const html=(res,status,body)=>{
    res.writeHead(status,baseHeaders({'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':PAGE_CSP}));
    res.end(`<!doctype html><html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>TelefonZona — ruxsat berish</title><style>
:root{color-scheme:light dark;--bg:#f5f7f3;--panel:#fff;--ink:#20382c;--muted:#6b7a70;--line:#dbe4d8;--accent:#285b3e;--danger:#b75a40}
@media(prefers-color-scheme:dark){:root{--bg:#0f1f1b;--panel:#163832;--ink:#e6f2e9;--muted:#9db8a8;--line:#235347;--accent:#8eb69b}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,sans-serif;min-height:100vh;display:grid;place-items:center;padding:20px}
main{width:min(440px,100%);background:var(--panel);border:1px solid var(--line);border-radius:16px;padding:24px}
h1{margin:0 0 8px;font-size:24px}p{margin:8px 0;color:var(--muted)}b{color:var(--ink)}
label.p{display:flex;gap:12px;align-items:center;padding:12px 14px;border:1px solid var(--line);border-radius:12px;margin:8px 0;cursor:pointer;min-height:52px}
label.p:has(input:checked){border-color:var(--accent);box-shadow:0 0 0 2px var(--accent)}
input[type=password],input[type=text]{width:100%;box-sizing:border-box;padding:14px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--ink);font-size:16px;margin:6px 0 12px}
button{width:100%;min-height:50px;border-radius:12px;border:1px solid var(--accent);font:inherit;font-weight:600;cursor:pointer;margin-top:8px}
.go{background:var(--accent);color:var(--bg)}.no{background:transparent;color:var(--ink);border-color:var(--line)}
.err{color:var(--danger);min-height:1.4em}
.pw{position:relative;display:block}.pw input{padding-right:104px}.eye{position:absolute;right:6px;top:6px;width:auto;min-height:40px;margin:0;padding:0 12px;border:0;background:transparent;color:var(--accent);font-size:14px}</style></head><body><main>${body}</main><script>${EYE_SCRIPT}</script></body></html>`);
  };
  const authorizeFields=params=>['response_type','client_id','redirect_uri','code_challenge','code_challenge_method','state','scope','resource']
    .map(key=>`<input type="hidden" name="${key}" value="${esc(params[key]??'')}">`).join('');
  function authorizePage(res,params,client,message=''){
    const {state}=store.read();
    let host='';try{host=new URL(params.redirect_uri).host;}catch{}
    html(res,message?401:200,`<h1>TelefonZona</h1><p><b>${esc(client.name)}</b> sizning nomingizdan TelefonZona bilan ishlashni so‘rayapti. Ruxsat darajasini <b>o‘zingiz</b> tanlaysiz; u hech qachon sizning ruxsatlaringizdan oshib keta olmaydi.</p><p>Qaytish manzili: <b>${esc(host)}</b></p>
<form method="post" action="/authorize">${authorizeFields(params)}<label>Login<input type="text" name="username" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required></label>
<label>Parol<input type="password" name="password" autocomplete="current-password" required></label><div class="err" role="alert">${esc(message)}</div>
<button class="go" type="submit" name="decision" value="allow_read">Faqat o‘qish uchun ruxsat</button><p>Savol-javob: savdo, qoldiq, qarz. Hech narsa o‘zgarmaydi.</p>
<button class="go" type="submit" name="decision" value="allow_write">O‘qish va yozish uchun ruxsat</button><p>Claude kirim, sotuv, qarz to‘lovi kabi yozuvlarni kiritishi mumkin. Har bir o‘zgarish avval aniq ko‘rsatiladi va faqat sizning tasdig‘ingizdan keyin yoziladi.</p>
<button class="no" type="submit" name="decision" value="deny" formnovalidate>Rad etish</button></form>`);
  }
  const redirectBack=(res,params,extra)=>{
    const target=new URL(params.redirect_uri);
    for(const [key,value] of Object.entries(extra))target.searchParams.set(key,value);
    if(params.state)target.searchParams.set('state',params.state);
    res.writeHead(302,baseHeaders({Location:target.toString()}));res.end();
  };
  const originAllowed=(req,base)=>{
    const origin=req.headers.origin;
    if(!origin)return true;
    return origin===base||config.allowedOrigins.includes(origin)||origin==='https://claude.ai'||origin==='https://claude.com';
  };

  async function connector(req,res,url){
    const path=url.pathname,base=publicBase(req);
    if(['/.well-known/oauth-protected-resource','/.well-known/oauth-protected-resource/mcp'].includes(path)&&req.method==='GET'){
      send(res,200,{resource:base+'/mcp',authorization_servers:[base],bearer_methods_supported:['header'],scopes_supported:SCOPES,resource_name:'TelefonZona'});return true;
    }
    if(path==='/.well-known/oauth-authorization-server'&&req.method==='GET'){
      send(res,200,{issuer:base,authorization_endpoint:base+'/authorize',token_endpoint:base+'/token',registration_endpoint:base+'/register',
        response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],
        token_endpoint_auth_methods_supported:['none'],scopes_supported:SCOPES});return true;
    }
    if(path==='/register'&&req.method==='POST'){
      try{send(res,201,oauth.registerClient(await readJson(req),clientIp(req)));}catch(error){
        if(error instanceof OAuthError)oauthError(res,error,error.status);
        else if(error instanceof HttpError||error instanceof CommandError)oauthError(res,new OAuthError('invalid_client_metadata','So‘rov noto‘g‘ri.'));
        else throw error;
      }
      return true;
    }
    if(path==='/authorize'&&(req.method==='GET'||req.method==='POST')){
      try{
        const params=req.method==='GET'?Object.fromEntries(url.searchParams):await readForm(req);
        const client=oauth.validateRequest(params);
        if(req.method==='GET'){authorizePage(res,params,client);return true;}
        if(params.decision==='deny'){redirectBack(res,params,{error:'access_denied'});return true;}
        if(!['allow','allow_read','allow_write'].includes(params.decision)){authorizePage(res,params,client,'Ruxsat darajasini tanlang.');return true;}
        let who;
        try{who=await auth.checkCredentials(String(params.username??''),params.password,{ip:clientIp(req),agent:req.headers['user-agent']});}
        catch(error){if(error instanceof AuthError){authorizePage(res,params,client,error.message);return true;}throw error;}
        if(who.mustChange){authorizePage(res,params,client,'Avval TelefonZona ilovasida vaqtinchalik parolni o‘zingizniki bilan almashtiring.');return true;}
        const scope=params.decision==='allow_write'?`${SCOPE_READ} ${SCOPE_WRITE}`:SCOPE_READ;
        redirectBack(res,params,{code:oauth.issueCode({client,personId:who.personId,redirectUri:params.redirect_uri,challenge:params.code_challenge,scope})});
      }catch(error){
        if(!(error instanceof OAuthError))throw error;
        // Never redirect to an address that was not validated: show the problem here instead.
        html(res,error.status||400,`<h1>TelefonZona</h1><p class="err">${esc(error.message)}</p>`);
      }
      return true;
    }
    if(path==='/token'&&req.method==='POST'){
      try{
        const form=await readForm(req);
        if(form.grant_type==='authorization_code')send(res,200,oauth.exchangeCode({code:form.code,clientId:form.client_id,redirectUri:form.redirect_uri,verifier:form.code_verifier}),{'Cache-Control':'no-store',Pragma:'no-cache'});
        else if(form.grant_type==='refresh_token')send(res,200,oauth.refresh({refreshToken:form.refresh_token,clientId:form.client_id}),{'Cache-Control':'no-store',Pragma:'no-cache'});
        else throw new OAuthError('unsupported_grant_type','Qo‘llanmaydigan grant turi.');
      }catch(error){if(error instanceof OAuthError)oauthError(res,error,error.status);else throw error;}
      return true;
    }
    if(path==='/mcp'){
      if(req.method!=='POST'){res.writeHead(405,baseHeaders({Allow:'POST'}));res.end();return true;}
      if(!originAllowed(req,base)){send(res,403,{error:'forbidden_origin'});return true;}
      const bearer=/^Bearer ([A-Za-z0-9_-]+)$/.exec(String(req.headers.authorization||''))?.[1];
      const grant=oauth.authenticate(bearer);
      if(!grant){
        send(res,401,{error:'invalid_token',error_description:'Kirish talab qilinadi.'},{'WWW-Authenticate':`Bearer resource_metadata="${base}/.well-known/oauth-protected-resource", scope="${SCOPE}"`});
        return true;
      }
      const message=await readJson(req,{allowArray:true});
      const reply=handleMcp({store,actor:grant.personId,canWrite:grant.canWrite,message});
      if(reply===null){res.writeHead(202,baseHeaders());res.end();}
      else send(res,200,reply);
      return true;
    }
    return false;
  }

  return http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname.startsWith('/api/'))return await api(req,res,url);
      if(await connector(req,res,url))return;
      return await serveStatic(req,res,url);
    }catch(error){
      if(error instanceof HttpError||error instanceof AuthError||error instanceof CommandError)
        return send(res,error.status,{ok:false,error:error.message,...(error.code?{code:error.code}:{})});
      // Business rules throw plain Error with a readable Uzbek message; anything else is a bug.
      if(error&&error.constructor===Error)return send(res,422,{ok:false,error:error.message});
      log('Kutilmagan xato: '+(error?.stack||error),'error');
      return send(res,500,{ok:false,error:'Server xatosi. Amal bajarilmadi.'});
    }
  });
}

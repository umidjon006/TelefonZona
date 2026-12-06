// API + security audit against an isolated local server. Prints PASS/FAIL lines as evidence.
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
const ROOT='/home/umidjon/TelefonZona',DATA=mkdtempSync(path.join(tmpdir(),'tz-audit-')),PORT=4300+Math.floor(Math.random()*500);
const BOOT='Audit-Temp-Boss-77';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:DATA,TZ_BOOTSTRAP_PASSWORD:BOOT,TZ_PUBLIC_URL:''},stdio:['ignore','pipe','pipe']});
let serverLog='';srv.stdout.on('data',d=>serverLog+=d);srv.stderr.on('data',d=>serverLog+=d);
const B=`http://127.0.0.1:${PORT}`;
const results=[];const R=(id,ok,what,detail='')=>{results.push({id,ok,what,detail});console.log(`${ok===true?'PASS':ok===false?'FAIL':'INFO'} ${id} ${what}${detail?' — '+detail:''}`);};
async function req(method,p,{body,cookie,headers={},raw}={}){
  const h={...headers};if(cookie)h.cookie=cookie;
  if((body!==undefined||raw!==undefined)&&!h['content-type'])h['content-type']='application/json';
  if(method!=='GET'&&h['x-tz-client']===undefined)h['x-tz-client']='web';
  for(const k of Object.keys(h))if(h[k]==='')delete h[k];
  const t=performance.now();
  const r=await fetch(B+p,{method,headers:h,body:raw??(body!==undefined?JSON.stringify(body):undefined),redirect:'manual'});
  const text=await r.text();let json=null;try{json=JSON.parse(text);}catch{}
  return {status:r.status,headers:r.headers,text,json,ms:+(performance.now()-t).toFixed(1),cookie:(r.headers.get('set-cookie')||'').split(';')[0]};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
const stateOf=j=>j?.view||j?.state||j;
try{
// ---------- static + headers ----------
const home=await req('GET','/');
R('SEC-H1',!!home.headers.get('content-security-policy'),'CSP on /');
R('SEC-H2',home.headers.get('x-frame-options')==='DENY','X-Frame-Options DENY');
R('SEC-H3',home.headers.get('strict-transport-security')===null,'HSTS absent without TZ_COOKIE_SECURE (expected locally)');
R('SEC-H4',home.text.includes('telefonzona-server'),'server-mode meta injected');
for(const p of ['/server/auth.js','/src/../server/auth.js','/%2e%2e/server/auth.js','/src/%2e%2e/package.json','/package.json','/.env','/tests/commands.test.mjs','/telefonzona.db','/docs/MCP.md','/.git/config','/data/telefonzona.db','//etc/passwd'])
  {const r=await req('GET',p);R('SEC-PT',r.status===404&&!/import |"name"|\[core\]|root:/.test(r.text),'path traversal/private file '+p,String(r.status));}
const head=await req('HEAD','/src/app.js');R('STATIC-HEAD',head.status===200,'HEAD static',String(head.status));
const post=await req('POST','/src/app.js',{body:{}});R('STATIC-405',post.status===405,'POST to static -> 405',String(post.status));
const sw=await req('GET','/sw.js');R('PWA-SW',sw.status===200,'service worker served',sw.headers.get('cache-control'));
R('PERF-CACHE',null,'static assets cache-control',head.headers.get('cache-control'));
// ---------- auth ----------
const noHeader=await req('POST','/api/login',{body:{username:'otabek',password:BOOT},headers:{'x-tz-client':''}});
R('SEC-CSRF1',noHeader.status===403,'login without X-TZ-Client refused',String(noHeader.status));
const evil=await req('POST','/api/login',{body:{username:'otabek',password:BOOT},headers:{origin:'https://evil.example'}});
R('SEC-CSRF2',evil.status===403,'cross-origin POST refused',String(evil.status));
const ct=await req('POST','/api/login',{raw:'username=otabek',headers:{'content-type':'application/x-www-form-urlencoded'}});
R('API-415',ct.status===415,'non-JSON body -> 415',String(ct.status));
const bad=await req('POST','/api/login',{raw:'{bad'});
R('API-400',bad.status===400,'malformed JSON -> 400',String(bad.status));
const big=await req('POST','/api/login',{raw:JSON.stringify({x:'a'.repeat(1100000)})}).catch(e=>({status:'ERR '+e.message}));
R('API-413',big.status===413,'1.1MB body -> 413',String(big.status));
const proto=await req('POST','/api/login',{raw:'{"__proto__":{"admin":true},"username":"x","password":"y"}'});
R('SEC-PROTO',proto.status!==200,'__proto__ payload rejected',`${proto.status} ${proto.json?.error||''}`);
const unauth=await req('GET','/api/state');R('AUTH-401',unauth.status===401,'state without session -> 401',String(unauth.status));
const wrong=await req('POST','/api/login',{body:{username:'otabek',password:'nope-nope-nope'}});
R('AUTH-WRONG',wrong.status===401&&!/otabek/i.test(wrong.json?.error||''),'wrong password generic message',`${wrong.status} ${wrong.json?.error}`);
const nouser=await req('POST','/api/login',{body:{username:'nobody',password:'nope-nope-nope'}});
R('SEC-ENUM',nouser.json?.error===wrong.json?.error,'same message for unknown user (no enumeration)',nouser.json?.error);
const tNo=[];for(let i=0;i<3;i++){tNo.push((await req('POST','/api/login',{body:{username:'zz'+i,password:'nope-nope-nope'}})).ms);}
R('SEC-TIMING',null,'login response ms for unknown users (compare with wrong-password '+wrong.ms+'ms)',tNo.join(','));
// IP limiter after many failures from same IP
let boss=await req('POST','/api/login',{body:{username:'Otabek',password:BOOT}});
R('AUTH-CASE',boss.status===200,'login name is case-insensitive (after 5 failed attempts on other names from same IP)',`${boss.status} ${boss.json?.error||''}`);
if(boss.status!==200){await sleep(500);boss=await req('POST','/api/login',{body:{username:'otabek',password:BOOT}});}
R('AUTH-COOKIE',/HttpOnly/i.test(boss.headers.get('set-cookie')||'')&&/SameSite=Strict/i.test(boss.headers.get('set-cookie')||''),'cookie HttpOnly+SameSite=Strict',(boss.headers.get('set-cookie')||'').replace(/tz_session=[^;]+/,'tz_session=<redacted>'));
R('AUTH-MUST',boss.json?.mustChange===true,'bootstrap account must change password');
let bc=boss.cookie;
const gated=await req('GET','/api/state',{cookie:bc});R('AUTH-GATE',gated.status===403&&gated.json?.code==='password_change_required','must-change gate blocks state',String(gated.status));
for(const pw of ['short','otabek-otabek-1','telefonzona123','1234567890','qwertyuiop'])
  {const r=await req('POST','/api/password',{cookie:bc,body:{current:'',next:pw}});R('AUTH-POLICY',r.status!==200,'weak password refused (#'+pw.length+' chars)',`${r.status} ${r.json?.error||''}`);}
const same=await req('POST','/api/password',{cookie:bc,body:{current:'',next:BOOT}});R('AUTH-REUSE',same.status!==200,'new password equal to temp refused',`${same.status} ${same.json?.error||''}`);
const ch=await req('POST','/api/password',{cookie:bc,body:{current:'',next:'Audit boss real pass 2026'}});R('AUTH-CHANGE',ch.status===200,'temp password changed',`${ch.status} ${ch.json?.error||''}`);
const after=await req('GET','/api/state',{cookie:bc});R('AUTH-SESSION-AFTER-CHANGE',null,'same session after own password change',String(after.status));
boss=await req('POST','/api/login',{body:{username:'otabek',password:'Audit boss real pass 2026'}});bc=boss.cookie;
R('AUTH-LOGIN2',boss.status===200,'login with new password',`${boss.status} ${boss.json?.error||''}`);
for(const [person,username] of [['sardor','boybek'],['jasur','asilbek']]){
  const r=await req('POST','/api/accounts/save',{cookie:bc,body:{person,username,password:'Temp staff pass 2026 '+person}});R('ACC-CREATE',r.status===200,'boss opens account '+username,`${r.status} ${r.json?.error||''}`);}
const dupe=await req('POST','/api/accounts/save',{cookie:bc,body:{person:'jasur',username:'boybek'}});R('ACC-DUPE',dupe.status!==200,'duplicate login name refused',`${dupe.status} ${dupe.json?.error||''}`);
const selfOff=await req('POST','/api/accounts/save',{cookie:bc,body:{person:'aziz',disabled:true}});R('ACC-SELF',selfOff.status===422,'boss cannot disable self',String(selfOff.status));
async function staffLogin(u,person){const own='Kassa qalam daftar '+person.length+'7';let r=await req('POST','/api/login',{body:{username:u,password:'Temp staff pass 2026 '+person}});const c=r.cookie;const p=await req('POST','/api/password',{cookie:c,body:{current:'',next:own}});r=await req('POST','/api/login',{body:{username:u,password:own}});return {cookie:r.cookie,status:p.status+'/'+r.status+' '+(p.json?.error||'')+(r.json?.error||'')};}
const s1=await staffLogin('boybek','sardor'),s2=await staffLogin('asilbek','jasur');const sc=s1.cookie,jc=s2.cookie;
R('ACC-STAFF',!!sc&&!!jc,'staff signed in after forced change',s1.status+' | '+s2.status);
// ---------- authorization ----------
for(const [m,p] of [['GET','/api/accounts'],['GET','/api/export'],['GET','/api/security/events'],['GET','/api/backup/status'],['POST','/api/backup/offsite'],['POST','/api/accounts/save'],['POST','/api/admin/password']])
  {const r=await req(m,p,{cookie:sc,body:m==='POST'?{person:'aziz',password:'Hacked pass 2026 x',id:'x'}:undefined});R('AUTHZ',r.status===403,`seller ${m} ${p} -> 403`,String(r.status));}
// A seller lists and revokes only their own Claude connections (by design): an unknown id is 404.
{const own=await req('GET','/api/connectors',{cookie:sc});R('AUTHZ-OWN-CONNECTORS',own.status===200&&Array.isArray(own.json?.connectors),'seller sees only own Claude connections',String(own.status));
 const other=await req('POST','/api/connectors/revoke',{cookie:sc,body:{id:'someone-else'}});R('AUTHZ-REVOKE-OTHER',other.status===404,'seller cannot revoke someone else’s connection',String(other.status));}
let opn=0;const cmd=(cookie,command,args)=>req('POST','/api/commands',{cookie,body:{command,args,opId:'audit-op-'+String(++opn).padStart(4,'0')}});
for(const c of ['opening.set','closing.close','staff.permissions','settings.update','product.archive','intake.create','catalog.remove'])
  {const r=await cmd(sc,c,{});R('AUTHZ-CMD',r.status===403,'seller boss command '+c,String(r.status));}
const unknownCmd=await cmd(bc,'drop.tables',{});R('API-UNKNOWN-CMD',unknownCmd.status>=400&&unknownCmd.status<500,'unknown command refused',String(unknownCmd.status));
// ---------- data, XSS payloads, validation ----------
const XSS='<img src=x onerror="window.__xss=1">';
const prod=await cmd(bc,'product.register',{data:{name:XSS,variant:'"><svg onload=window.__xss=2>',note:'audit',account:'cash',owner:'aziz',category:'Kabellar',brand:'other',qty:5,cost:20000,price:30000,minPrice:25000,min:1}});
R('DATA-PRODUCT',prod.status===200,'boss registers product (with XSS text)',`${prod.status} ${prod.json?.error||''}`);
const s0=await req('GET','/api/state',{cookie:bc});const P=stateOf(s0.json)?.products?.[0];
const pid=P?.id;R('DATA-READBACK',P?.name===XSS,'stored text kept verbatim (must be escaped on render)');
const cases=[['negative qty',{cart:[{productId:pid,qty:-1,price:30000}],received:0}],['zero qty',{cart:[{productId:pid,qty:0,price:30000}],received:0}],['float qty',{cart:[{productId:pid,qty:1.5,price:30000}],received:45000}],['string qty',{cart:[{productId:pid,qty:'1',price:30000}],received:30000}],['float price',{cart:[{productId:pid,qty:1,price:30000.5}],received:30001}],['negative price',{cart:[{productId:pid,qty:1,price:-5}],received:0}],['huge price',{cart:[{productId:pid,qty:1,price:1e20}],received:1e20}],['qty > stock',{cart:[{productId:pid,qty:999,price:30000}],received:29970000}],['unknown product',{cart:[{productId:'nope',qty:1,price:30000}],received:30000}],['empty cart',{cart:[],received:0}]];
for(const [n,a] of cases){const r=await cmd(sc,'sale.record',{...a,data:{payment:'Naqd'}});R('VAL-SALE',r.status>=400&&r.status<500,'sale refused: '+n,`${r.status} ${r.json?.error||''}`);}
const pcases=[['negative cost',{cost:-1}],['zero cost',{cost:0}],['float cost',{cost:1.5}],['min>max price',{minPrice:50000,price:30000}],['empty name',{name:'   '}],['name 500 chars',{name:'x'.repeat(500)}],['emoji name',{name:'Kabel 🔌 ўзбек 中文'}],['qty 0',{qty:0}],['qty 10^9',{qty:1e9}]];
for(const [n,over] of pcases){const r=await cmd(bc,'product.register',{data:{name:'Val '+n,variant:'v',note:'audit',account:'cash',owner:'aziz',category:'Kabellar',brand:'other',qty:2,cost:1000,price:3000,minPrice:2000,min:0,...over}});R('VAL-PRODUCT',null,'product with '+n,`${r.status} ${r.json?.error||'accepted'}`);}
const low=await cmd(sc,'sale.record',{cart:[{productId:pid,qty:1,price:1000}],received:1000,data:{payment:'Naqd'}});R('LOGIC-RANGE',low.status>=400,'sale below min price without reason refused',`${low.status} ${low.json?.error||''}`);
const once={command:'sale.record',args:{cart:[{productId:pid,qty:1,price:30000}],received:30000,data:{payment:'Naqd'}},opId:'audit-idem-1'};
const i1=await req('POST','/api/commands',{cookie:sc,body:once}),i2=await req('POST','/api/commands',{cookie:sc,body:once});
const salesNow=stateOf((await req('GET','/api/state',{cookie:bc})).json);const saleCount=salesNow.sales.length;
R('API-IDEMPOTENT',i1.status===200&&i2.status===200&&saleCount===1,'same opId twice -> one sale',`${i1.status}/${i2.status} ${i1.json?.error||''}, sales=${saleCount}`);
const par=await Promise.all(Array.from({length:12},(_,k)=>cmd(k%2?sc:jc,'sale.record',{cart:[{productId:pid,qty:1,price:30000}],received:30000,data:{payment:'Naqd'}})));
const okN=par.filter(r=>r.status===200).length;const st=stateOf((await req('GET','/api/state',{cookie:bc})).json);const left=st.products.find(p=>p.id===pid).lots.reduce((a,l)=>a+l.qty,0);
R('CONC-OVERSELL',okN===4&&left===0,'12 parallel sales on stock 4 -> exactly 4 succeed, no negative stock',`ok=${okN}, stock=${left}, statuses=${[...new Set(par.map(r=>r.status))]}`);
const svj=(await req('GET','/api/state',{cookie:sc})).json;const svText=JSON.stringify(svj);
R('AUTHZ-VIEW',!/"cost"\s*:\s*[1-9]/.test(svText)&&!/"profit"/i.test(svText),'seller state has no cost/profit',`cost present: ${/"cost"\s*:\s*[1-9]/.test(svText)}`);
R('AUTHZ-VIEW-SECRETS',!/password|hash|token/i.test(svText),'seller state has no secrets');
const other=st.sales.find(s=>s.seller==='jasur');
if(other){const r=await req('GET','/api/receipts/'+other.id,{cookie:sc});R('AUTHZ-RECEIPT',null,'seller reads another seller receipt',`${r.status} ${/cost/.test(r.text)?'(contains cost)':''}`);}
const ver=(await req('GET','/api/me',{cookie:bc})).json;const fullState=await req('GET','/api/state',{cookie:bc});
const delta=await req('GET','/api/state?since='+fullState.json?.version,{cookie:bc});R('API-DELTA',delta.status===200,'state?since=current version',`${delta.status} ${delta.text.length} bytes vs full ${fullState.text.length}`);
const badSince=await req('GET','/api/state?since=abc',{cookie:bc});R('API-SINCE-BAD',badSince.status<500,'state?since=abc no 5xx',String(badSince.status));
await req('POST','/api/logout',{cookie:jc});const afterLo=await req('GET','/api/me',{cookie:jc});R('AUTH-LOGOUT',afterLo.status===401,'session invalid after logout',String(afterLo.status));
const forged=await req('GET','/api/me',{cookie:'tz_session=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'});R('AUTH-FORGED',forged.status===401,'forged token -> 401',String(forged.status));
await req('POST','/api/accounts/save',{cookie:bc,body:{person:'sardor',disabled:true}});const kicked=await req('GET','/api/me',{cookie:sc});R('AUTH-DISABLE',kicked.status===401,'disabled account signed out on next request',String(kicked.status));
await req('POST','/api/accounts/save',{cookie:bc,body:{person:'sardor',disabled:false}});
const codes=[];for(let i=0;i<7;i++)codes.push((await req('POST','/api/login',{body:{username:'asilbek',password:'wrong-wrong-'+i}})).status);
const right=await req('POST','/api/login',{body:{username:'asilbek',password:'Kassa qalam daftar 57'}});
R('SEC-LOCKOUT',right.status!==200,'account locked after repeated failures (right password refused)',`codes=${codes.join(',')} then ${right.status} ${right.json?.error||''}`);
const spoof=await req('POST','/api/login',{body:{username:'asilbek',password:'Kassa qalam daftar 57'},headers:{'x-real-ip':'1.2.3.4','x-forwarded-for':'5.6.7.8'}});
R('SEC-XFF',spoof.status!==200,'X-Real-IP spoof ignored when TZ_TRUST_PROXY off',String(spoof.status));
const ex=await req('GET','/api/export',{cookie:bc});R('API-EXPORT',ex.status===200&&!/password_hash|scrypt/i.test(ex.text),'boss export without password hashes',`${ex.status} ${ex.text.length} bytes`);
const mcp=await req('POST','/mcp',{body:{jsonrpc:'2.0',id:1,method:'tools/list'}});R('MCP-401',mcp.status===401,'MCP without token -> 401',`${mcp.status} ${mcp.headers.get('www-authenticate')||''}`);
const reg=await req('POST','/register',{body:{client_name:'Evil',redirect_uris:['https://evil.example/cb']}});R('OAUTH-REDIRECT',reg.status>=400,'register with foreign redirect refused',`${reg.status} ${reg.json?.error||''}`);
const reg2=await req('POST','/register',{body:{client_name:'Claude',redirect_uris:['https://claude.ai/api/mcp/auth_callback']}});R('OAUTH-REG',reg2.status===201||reg2.status===200,'register claude.ai client',String(reg2.status));
const az=await req('GET',`/authorize?response_type=code&client_id=${reg2.json?.client_id}&redirect_uri=https://claude.ai/api/mcp/auth_callback&code_challenge_method=plain&code_challenge=abc&state=s`);
R('OAUTH-PKCE',az.status>=400,'plain PKCE refused',String(az.status));
const tok=await req('POST','/token',{raw:'grant_type=authorization_code&code=bogus&client_id=x',headers:{'content-type':'application/x-www-form-urlencoded'}});R('OAUTH-TOKEN',tok.status===400||tok.status===401,'bogus code refused',String(tok.status));
const tt=[];for(let i=0;i<10;i++)tt.push((await req('GET','/api/state',{cookie:bc})).ms);R('PERF-STATE',null,'/api/state ms (10 calls, small data)',tt.join(','));
R('LOG-SECRETS',!serverLog.includes(BOOT)&&!serverLog.includes('Temp staff pass')&&!serverLog.includes('Kassa qalam'),'server log has no passwords');
R('LOG-LEVEL',null,'routine messages go to stderr (first lines)',serverLog.split('\n').filter(Boolean).slice(0,3).join(' | '));
}catch(e){console.log('ERROR',e.stack);}
finally{srv.kill();console.log(`\nSUMMARY pass=${results.filter(r=>r.ok===true).length} fail=${results.filter(r=>r.ok===false).length} info=${results.filter(r=>r.ok===null).length}`);}

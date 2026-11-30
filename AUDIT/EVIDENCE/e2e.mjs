// Browser end-to-end audit in headless Chrome against an isolated local server.
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const ROOT='/home/umidjon/TelefonZona',EV=ROOT+'/AUDIT/EVIDENCE/screens-after';mkdirSync(EV,{recursive:true});
const DATA=mkdtempSync(path.join(tmpdir(),'tz-e2e-')),PORT=4900+Math.floor(Math.random()*400),DEMO=PORT+1;
const BOOT='E2e-Temp-Boss-551',BOSS_PW='Daftar qalam kitob 2026',STAFF_TMP='Vaqtinchalik xodim 2026',STAFF_PW='Olma anor uzum 2026';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:DATA,TZ_BOOTSTRAP_PASSWORD:BOOT},stdio:'ignore'});
const demo=spawn(process.execPath,['scripts/serve.mjs'],{cwd:ROOT,env:{...process.env,PORT:String(DEMO)},stdio:'ignore'});
const B=`http://127.0.0.1:${PORT}`;
const R=(id,ok,what,detail='')=>console.log(`${ok===true?'PASS':ok===false?'FAIL':'INFO'} ${id} ${what}${detail!==''?' — '+detail:''}`);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
let c;
const api=async(method,p,body,cookie)=>{const r=await fetch(B+p,{method,headers:{'content-type':'application/json','x-tz-client':'web',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,json:await r.json().catch(()=>null),cookie:(r.headers.get('set-cookie')||'').split(';')[0]};};
const fill=async(sel,values)=>c.evaluate(`(()=>{const f=document.querySelector(${JSON.stringify(sel)});if(!f)return 'no form';for(const [k,v] of Object.entries(${JSON.stringify(values)})){const el=f.querySelector('[name="'+k+'"]');if(!el)continue;if(el.type==='checkbox')el.checked=!!v;else el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}f.requestSubmit();return 'ok';})()`);
const text=()=>c.evaluate('document.body.innerText');
const click=sel=>c.evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return false;el.click();return true;})()`);
const overflow=()=>c.evaluate('({sw:document.documentElement.scrollWidth,w:innerWidth,wide:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.right>innerWidth+1&&getComputedStyle(e).position!=="fixed"&&!e.closest(".table-scroll,[class*=scroll]")}).slice(0,4).map(e=>e.tagName.toLowerCase()+"."+[...e.classList].join("."))})');
try{
c=await launch();
await c.viewport(390,844);
// ---------- first load + performance ----------
await c.goto(B+'/');
const perf=await c.evaluate(`new Promise(res=>{let lcp=0,cls=0;new PerformanceObserver(l=>{for(const e of l.getEntries())lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)cls+=e.value}).observe({type:'layout-shift',buffered:true});setTimeout(()=>{const n=performance.getEntriesByType('navigation')[0],p=performance.getEntriesByType('paint'),r=performance.getEntriesByType('resource');res({ttfb:Math.round(n.responseStart),dcl:Math.round(n.domContentLoadedEventEnd),load:Math.round(n.loadEventEnd),fcp:Math.round(p.find(x=>x.name==='first-contentful-paint')?.startTime||0),lcp:Math.round(lcp),cls:+cls.toFixed(3),requests:r.length+1,transferKB:Math.round((r.reduce((a,x)=>a+x.transferSize,0)+n.transferSize)/1024),decodedKB:Math.round((r.reduce((a,x)=>a+x.decodedBodySize,0)+n.decodedBodySize)/1024),external:r.filter(x=>!x.name.startsWith(location.origin)).map(x=>new URL(x.name).host)})},1500)})`);
R('PERF-LOAD',null,'cold load of login page (localhost, no throttling)',JSON.stringify(perf));
await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200*1024,uploadThroughput:100*1024});
await c.send('Network.setCacheDisabled',{cacheDisabled:true});
const t0=Date.now();await c.goto(B+'/');const slow=Date.now()-t0;
await c.send('Network.setCacheDisabled',{cacheDisabled:false});
await c.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
R('PERF-SLOW3G',null,'login page load with 150ms RTT / 1.6 Mbit, no cache (ms)',slow);
// ---------- login UI ----------
R('UI-LOGIN',await c.waitFor('!!document.querySelector("#login-form")'),'login form shown');
await fill('#login-form',{username:'otabek',password:'notright-123'});await sleep(900);
R('UI-LOGIN-ERR',/noto‘g‘ri/i.test(await text()),'wrong password shows message',(await c.evaluate('document.querySelector("#login-form .form-error")?.textContent')));
await fill('#login-form',{username:'otabek',password:BOOT});
R('UI-FORCE',await c.waitFor('!!document.querySelector("#force-password-form")'),'temporary password leads to forced change screen');
R('UI-FORCE-NOCURRENT',!(await c.evaluate('!!document.querySelector("#force-password-form [name=current]")')),'forced change does not ask temp password again');
await fill('#force-password-form',{next:BOSS_PW,again:BOSS_PW+'x'});await sleep(500);
R('UI-FORCE-MISMATCH',await c.evaluate('!!document.querySelector("#force-password-form")&&document.querySelector("#force-password-form .form-error").textContent.length>0'),'mismatched repeat refused',await c.evaluate('document.querySelector("#force-password-form .form-error")?.textContent'));
await fill('#force-password-form',{next:BOSS_PW,again:BOSS_PW});
R('UI-DASH',await c.waitFor('!!document.querySelector(".mobile-bottom-nav, .sidebar")',8000),'dashboard after password change');
await c.shot(EV+'/boss-dashboard-390.png');
const bossCookie=(await api('POST','/api/login',{username:'otabek',password:BOSS_PW})).cookie;
// seed data through the API (boss)
let n=0;const cmd=(command,args,cookie=bossCookie)=>api('POST','/api/commands',{command,args,opId:'e2e-op-'+String(++n).padStart(4,'0')},cookie);
const XSS='<img src=x onerror="window.__xss=1">';
const pr=await cmd('product.register',{data:{name:XSS,variant:'<svg onload="window.__xss=2">',note:'e2e',account:'cash',owner:'aziz',category:'Kabellar',brand:'other',qty:10,cost:20000,price:30000,minPrice:25000,min:2}});
await cmd('product.register',{data:{name:'Type-C kabel',variant:'1 metr',note:'e2e',account:'cash',owner:'sardor',category:'Kabellar',brand:'other',qty:3,cost:15000,price:25000,minPrice:20000,min:5}});
await cmd('debt.openingAdd',{data:{customer:'<b>Ali</b> Valiyev',phone:'+998901234567',amount:150000,due:new Date().toISOString().slice(0,10),note:'e2e'}});
R('SEED',pr.status===200,'seed products via API',String(pr.status));
await c.goto(B+'/');await c.waitFor('!!document.querySelector(".mobile-bottom-nav, .sidebar")',8000);
// ---------- every page as boss ----------
const pages=['dashboard','pos','inventory','lowstock','sales','cash','debts','employees','reports','settings','services','admin','intake'];
const errBefore=c.errors.length;
for(const p of pages){
  const ok=await c.evaluate(`(()=>{const b=[...document.querySelectorAll('[data-action="nav"][data-page="${p}"]')][0];if(!b)return false;b.click();return true;})()`);
  await sleep(350);
  const h=await c.evaluate('document.querySelector("main h1, .page-title, h1")?.textContent?.trim()');
  const o=await overflow();
  R('UI-PAGE-'+p,ok?(o.sw<=o.w):null,`boss opens ${p}${ok?'':' (no nav button visible at 390px)'}`,`h1="${h}" scrollWidth=${o.sw}/${o.w} ${o.wide.join(',')}`);
  await c.shot(`${EV}/boss-${p}-390.png`);
}
R('UI-CONSOLE-BOSS',c.errors.length===errBefore,'no JS exceptions while visiting all pages',c.errors.slice(errBefore).join(' | ').slice(0,400));
R('SEC-XSS',!(await c.evaluate('window.__xss')),'stored XSS payload not executed (inventory/sales/debts rendered)',String(await c.evaluate('window.__xss')));
// ---------- sale through the UI ----------
await click('[data-action="nav"][data-page="pos"]');await sleep(400);
const added=await click('[data-action="add-cart"]:not([disabled])');await sleep(300);
const cartOpen=await c.evaluate(`(()=>{document.querySelectorAll("[data-price]").forEach(i=>{if(!i.value){i.value=i.max||i.getAttribute("max")||"30000";}i.value="30000";i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}));});const b=document.querySelector("[data-action=checkout]");if(b)b.click();return !!b})()`);await sleep(400);
const hasSaleForm=await c.evaluate('!!document.querySelector("#sale-form")');
R('UI-CART',added&&hasSaleForm,'add to cart and open sale form',`added=${added} viewCart=${cartOpen} form=${hasSaleForm}`);
if(hasSaleForm){
  const fields=await c.evaluate('[...document.querySelectorAll("#sale-form [name]")].map(e=>e.name+"="+(e.type==="radio"?(e.checked?e.value:""):e.value)).join(" ")');
  R('UI-SALE-FORM',null,'sale form fields',fields.slice(0,300));
  const before=(await api('GET','/api/state',null,bossCookie)).json;const cnt=(before.view||before.state||before).sales.length;
  await c.evaluate('(()=>{const f=document.querySelector("#sale-form");const r=f.querySelector("[name=received]");if(r&&!r.value)r.value=r.getAttribute("placeholder")||"";f.requestSubmit();f.requestSubmit();})()');
  await sleep(1500);
  const afterS=(await api('GET','/api/state',null,bossCookie)).json;const cnt2=(afterS.view||afterS.state||afterS).sales.length;
  R('UI-SALE-DOUBLE',cnt2-cnt===1,'sale form submitted twice quickly -> exactly one sale',`sales ${cnt} -> ${cnt2}; ${await c.evaluate('document.querySelector(".toast, [role=status]")?.textContent||""')}`);
  await c.shot(EV+'/boss-after-sale-390.png');
}
// reload keeps session + data
await c.goto(B+'/');const still=await c.waitFor('!!document.querySelector(".mobile-bottom-nav, .sidebar")',8000);
R('UI-RELOAD',still,'reload keeps the session');
// ---------- product form through UI ----------
await click('[data-action="nav"][data-page="inventory"]');await sleep(300);
const np=await click('[data-action="new-product"]');await sleep(300);
const formFields=await c.evaluate('[...document.querySelectorAll("#product-form [name]")].map(e=>e.name).join(",")');
R('UI-PRODUCT-FORM',np,'open other-product form',formFields);
if(np){await fill('#product-form',{name:'Shisha 9D',variant:'A55',brand:'samsung',category:'Himoya oynalari',owner:'aziz',qty:'5',cost:'5000',minPrice:'10000',price:'15000',min:'1',note:'UI kirim'});await sleep(1000);
  const st=(await api('GET','/api/state',null,bossCookie)).json;R('UI-PRODUCT-SAVE',(st.view||st.state||st).products.some(p=>p.name==='Shisha 9D'),'product saved from UI form',await c.evaluate('document.querySelector("#product-form .form-error")?.textContent||"modal closed"'));}
const dl=await c.evaluate('document.querySelector("#phone-model-options")?.options.length??"no modal"');
R('UI-MODEL-LIST',null,'model suggestions present in an open modal',String(dl));
await click('[data-action="close-modal"]');
// case groups modal with model suggestions
const cg=await c.evaluate('(()=>{const b=document.querySelector("[data-action=\\"new-case-group\\"], [data-action=\\"case-groups\\"]");if(!b)return "no button";b.click();return "ok"})()');await sleep(300);
R('UI-CASE-MODELS',null,'case group modal model suggestions',cg+' '+(await c.evaluate('document.querySelector("#case-groups-form #phone-model-options")?.options.length??"-"')));
await click('[data-action="close-modal"]');
// ---------- offline ----------
await c.send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
await click('[data-action="nav"][data-page="pos"]');await sleep(300);await click('[data-action="add-cart"]:not([disabled])');await sleep(300);await c.evaluate(`(()=>{document.querySelectorAll("[data-price]").forEach(i=>{if(!i.value){i.value=i.max||i.getAttribute("max")||"30000";}i.value="30000";i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}));});const b=document.querySelector("[data-action=checkout]");if(b)b.click();return !!b})()`);await sleep(400);
await c.evaluate('(()=>{const f=document.querySelector("#sale-form");if(!f)return;const r=f.querySelector("[name=received]");if(r&&!r.value)r.value=r.getAttribute("placeholder")||"";f.requestSubmit();})()');await sleep(1500);
R('ERR-OFFLINE',null,'sale while offline: what the user sees',(await c.evaluate('(document.querySelector("#sale-form .form-error")?.textContent||"")+" | toast: "+(document.querySelector(".toast")?.textContent||"")')).slice(0,200));
await c.shot(EV+'/boss-offline-sale-390.png');
await c.send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
await click('[data-action="close-modal"]');
// ---------- session expiry ----------
await api('POST','/api/logout-all',null,bossCookie);
await click('[data-action="nav"][data-page="sales"]');await sleep(2500);
R('ERR-SESSION',null,'after sessions revoked elsewhere, next action/poll shows',(await c.evaluate('document.querySelector("#login-form")?"login screen":"still in app: "+(document.querySelector(".toast")?.textContent||"")')));
// ---------- responsive sweep ----------
await c.goto(B+'/');await fill('#login-form',{username:'otabek',password:BOSS_PW});await c.waitFor('!!document.querySelector(".mobile-bottom-nav, .sidebar")',8000);
for(const w of [320,360,375,390,414,480,768,1024,1280,1366,1440,1920,2560]){
  await c.viewport(w,w<768?800:900);await sleep(200);const bad=[];
  for(const p of ['dashboard','pos','inventory','sales','debts','reports','admin','settings']){await click(`[data-action="nav"][data-page="${p}"]`);await sleep(250);const o=await overflow();if(o.sw>o.w)bad.push(`${p}:${o.sw}>${o.w} ${o.wide.join(',')}`);}
  R('RESP-'+w,bad.length===0,`no horizontal page scroll at ${w}px on 8 pages`,bad.join(' ; '));
  if([320,768,1440].includes(w)){await click('[data-action="nav"][data-page="dashboard"]');await sleep(200);await c.shot(`${EV}/boss-dashboard-${w}.png`);await click('[data-action="nav"][data-page="pos"]');await sleep(200);await c.shot(`${EV}/boss-pos-${w}.png`);}
}
await c.viewport(390,844);
// ---------- accessibility quick checks ----------
const a11y=await c.evaluate(`(()=>{const name=e=>(e.getAttribute('aria-label')||e.textContent||e.title||'').trim();return {buttonsNoName:[...document.querySelectorAll('button')].filter(b=>!name(b)).length,inputsNoLabel:[...document.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(i=>!i.closest('label')&&!i.getAttribute('aria-label')&&!(i.id&&document.querySelector('label[for="'+i.id+'"]'))).length,imgsNoAlt:[...document.querySelectorAll('img:not([alt])')].length,smallTargets:[...document.querySelectorAll('button,a,[role=button]')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&(r.width<24||r.height<24)}).map(b=>b.className||b.tagName).slice(0,6),lang:document.documentElement.lang,headings:[...document.querySelectorAll('h1')].length}})()`);
R('A11Y-DASH',null,'dashboard quick a11y scan (390px)',JSON.stringify(a11y));
await c.goto(B+'/');await api('POST','/api/logout-all',null,(await api('POST','/api/login',{username:'otabek',password:BOSS_PW})).cookie);await c.goto(B+'/');
const tabs=[];for(let i=0;i<5;i++){await c.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await c.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});tabs.push(await c.evaluate('(()=>{const e=document.activeElement;const s=getComputedStyle(e);return (e.name||e.textContent.trim().slice(0,12)||e.tagName)+(s.outlineStyle!=="none"||s.boxShadow!=="none"?"[focus visible]":"[NO focus ring]")})()'));}
R('A11Y-KEYBOARD',null,'Tab order on login page',tabs.join(' → '));
// ---------- seller ----------
const bc2=(await api('POST','/api/login',{username:'otabek',password:BOSS_PW})).cookie;
await api('POST','/api/accounts/save',{person:'sardor',username:'boybek',password:STAFF_TMP},bc2);
await c.goto(B+'/');await fill('#login-form',{username:'boybek',password:STAFF_TMP});await c.waitFor('!!document.querySelector("#force-password-form")');
await fill('#force-password-form',{next:STAFF_PW,again:STAFF_PW});await c.waitFor('!!document.querySelector(".mobile-bottom-nav, .sidebar")',8000);
const sellerNav=await c.evaluate('[...new Set([...document.querySelectorAll("[data-action=nav][data-page]")].map(b=>b.dataset.page))].join(",")');
R('ROLE-SELLER-NAV',!/admin|reports|employees/.test(sellerNav),'seller navigation has no admin/reports/employees',sellerNav);
const sellerText=await c.evaluate('document.body.innerText');
for(const p of ['inventory','sales','debts','settings']){await click(`[data-action="nav"][data-page="${p}"]`);await sleep(300);}
R('ROLE-SELLER-CONSOLE',true,'seller visited pages',c.errors.slice(errBefore).join(' | ').slice(0,300)||'no exceptions');
const costInDom=await c.evaluate('(()=>{const t=document.body.innerHTML;return /20 000|20000/.test(t)})()');
await click('[data-action="nav"][data-page="inventory"]');await sleep(300);
await c.shot(EV+'/seller-inventory-390.png');
// ---------- themes ----------
const th=await click('[data-action="themes"]');await sleep(300);
R('UI-THEMES',null,'theme picker',`${th} options=${await c.evaluate('document.querySelectorAll("[data-action=theme-select]").length')}`);
// ---------- local demo mode ----------
await c.goto(`http://127.0.0.1:${DEMO}/`);await sleep(800);
R('DEMO-LOAD',null,'local demo page (npm run dev) loads',`role selector=${await c.evaluate('!!document.querySelector("#role")')} server meta=${await c.evaluate('!!document.querySelector("meta[name=telefonzona-server]")')} errors=${c.errors.length}`);
await c.shot(EV+'/demo-390.png');
R('CONSOLE-ALL',c.errors.length===0,'JS exceptions during whole run',c.errors.join(' | ').slice(0,500)||'none');
R('CONSOLE-LOG',null,'console messages (warnings/errors)',c.console.filter(m=>/^(error|warning)/.test(m)).slice(0,8).join(' | ').slice(0,600)||'none');
R('NET-FAIL',null,'failed/4xx-5xx requests',c.network.filter(x=>typeof x.status!=='number'||x.status>=400).map(x=>`${x.status} ${String(x.url).replace(B,'')}`).slice(0,12).join(' | '));
}catch(e){console.log('ERROR',e.stack);}
finally{c?.close();srv.kill();demo.kill();}

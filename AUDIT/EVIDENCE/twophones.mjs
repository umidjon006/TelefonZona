// Two phones: Otabek watches the product list while Boybek sells from another device.
// Otabek's screen must show the new stock within one poll, through a delta, without reload.
import {spawn} from 'node:child_process';
import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const ROOT=path.resolve(import.meta.dirname,'../..');
const PORT=8200+Math.floor(Math.random()*500),B=`http://127.0.0.1:${PORT}`,BOOT='Two-Temp-Boss-551',PW='Daftar qalam kitob 2026';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:mkdtempSync(path.join(tmpdir(),'tz-two-')),TZ_BOOTSTRAP_PASSWORD:BOOT},stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
const api=async(method,p,body,cookie)=>{const r=await fetch(B+p,{method,headers:{'content-type':'application/json','x-tz-client':'web',...(cookie?{cookie}:{})},body:body?JSON.stringify(body):undefined});return {status:r.status,json:await r.json().catch(()=>null),cookie:(r.headers.get('set-cookie')||'').split(';')[0]};};
const c=await launch();let ok=true;const say=(pass,what,detail='')=>{if(!pass)ok=false;console.log(`${pass?'PASS':'FAIL'} ${what}${detail?' — '+detail:''}`);};
try{
  await c.send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']});
  await c.viewport(390,844);await c.goto(B+'/');await c.waitFor('!!document.querySelector("#login-form")');
  const fill=(sel,values)=>c.evaluate(`(()=>{const f=document.querySelector(${JSON.stringify(sel)});for(const [k,v] of Object.entries(${JSON.stringify(values)}))f.querySelector('[name="'+k+'"]').value=v;f.requestSubmit();})()`);
  await fill('#login-form',{username:'otabek',password:BOOT});await c.waitFor('!!document.querySelector("#force-password-form")');
  await fill('#force-password-form',{next:PW,again:PW});await c.waitFor('!!document.querySelector(".mobile-bottom-nav")',10000);
  const bc=(await api('POST','/api/login',{username:'otabek',password:PW})).cookie;
  const p=(await api('POST','/api/commands',{command:'product.register',args:{data:{name:'Kuzatuv kabeli',variant:'1 metr',note:'kirim',account:'cash',owner:'aziz',category:'Kabellar',brand:'other',qty:7,cost:10000,price:25000,minPrice:18000,min:2}},opId:'two-op-0001'},bc)).json.result;
  await api('POST','/api/accounts/save',{person:'sardor',username:'boybek',password:'Vaqtinchalik xodim 2026'},bc);
  let sc=(await api('POST','/api/login',{username:'boybek',password:'Vaqtinchalik xodim 2026'})).cookie;
  await api('POST','/api/password',{current:'',next:'Olma anor uzum 2026'},sc);sc=(await api('POST','/api/login',{username:'boybek',password:'Olma anor uzum 2026'})).cookie;
  await sleep(6000);
  await c.evaluate(`document.querySelector('[data-action="nav"][data-page="inventory"]').click()`);await sleep(300);
  const stockText=()=>c.evaluate(`[...document.querySelectorAll('tr')].find(r=>r.textContent.includes('Kuzatuv kabeli'))?.textContent.match(/(\\d+)\\s*dona/)?.[1]`);
  say(await stockText()==='7','Otabek sees the new product (7 in stock)',await stockText());
  const requests=[];c.network.length=0;
  const sold=await api('POST','/api/commands',{command:'sale.record',args:{cart:[{productId:p.id,qty:2,price:25000}],received:50000,data:{payment:'Naqd'}},opId:'two-op-0002'},sc);
  say(sold.status===200,'Boybek sells 2 from his phone');
  let seen=null;const t=Date.now();while(Date.now()-t<12000){if(await stockText()==='5'){seen=Date.now()-t;break;}await sleep(250);}
  say(seen!==null,'Otabek’s open screen shows 5 without reload',seen!==null?`after ${seen} ms`:'never');
  const sizes=await c.evaluate(`performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/state?since')).slice(-3).map(e=>e.decodedBodySize)`);
  say(sizes.some(n=>n>0&&n<20000),'that update came as a small delta, not the whole shop',`last poll bodies: ${sizes.join(', ')} bytes`);
  say(c.errors.length===0,'no JS errors',c.errors.join(' | '));
}finally{c.close();srv.kill();}
process.exitCode=ok?0:1;

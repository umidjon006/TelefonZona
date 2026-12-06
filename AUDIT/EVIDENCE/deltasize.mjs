// How much a phone downloads per sale once the shop is running (seeded year of data).
import {spawn} from 'node:child_process';
import {mkdtempSync,copyFileSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
const ROOT=path.resolve(import.meta.dirname,'../..'),SEED=path.join(tmpdir(),'tz-seed-year.db');
const DATA=mkdtempSync(path.join(tmpdir(),'tz-ds-'));copyFileSync(SEED,path.join(DATA,'telefonzona.db'));
const PORT=7700+Math.floor(Math.random()*500),B=`http://127.0.0.1:${PORT}`,BOOT='Size-Temp-Boss-551',PW='Daftar qalam kitob 2026';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:DATA,TZ_BOOTSTRAP_PASSWORD:BOOT},stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
let cookie='';
const call=async(method,p,body,zip=false)=>{const r=await fetch(B+p,{method,headers:{'content-type':'application/json','x-tz-client':'web',cookie,...(zip?{'accept-encoding':'gzip'}:{})},body:body?JSON.stringify(body):undefined});const set=r.headers.get('set-cookie');if(set)cookie=set.split(';')[0];const text=await r.text();return {text,json:JSON.parse(text)};};
try{
  await call('POST','/api/login',{username:'otabek',password:BOOT});await call('POST','/api/password',{current:'',next:PW});
  const full=await call('GET','/api/state');let version=full.json.version;const p=full.json.view.products[0];
  for(let i=1;i<=4;i++){
    const r=await call('POST','/api/commands',{command:'sale.record',args:{cart:[{productId:p.id,qty:1,price:p.minPrice}],received:p.minPrice,data:{payment:'Naqd'}},opId:'size-op-000'+i,since:version});
    version=r.json.version;
    const kinds=r.json.delta?Object.entries(r.json.delta.steps[0]).map(([k,d])=>`${k}:${d.replace?'REPLACE':`+${d.a.length}~${d.c.length}-${d.r.length}`}`).join(' '):'FULL';
    console.log(`sale ${i}: ${(r.text.length/1024).toFixed(1)} KB (full state ${(full.text.length/1024).toFixed(0)} KB) ${kinds}`);
  }
}finally{srv.kill();}

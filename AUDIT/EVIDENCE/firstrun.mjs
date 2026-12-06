// What Otabek sees on day one: an empty shop on a fresh server. Saves screenshots and text.
import {spawn} from 'node:child_process';
import {mkdtempSync,mkdirSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const ROOT=path.resolve(import.meta.dirname,'../..'),OUT=process.argv[2]||path.join(tmpdir(),'tz-firstrun');mkdirSync(OUT,{recursive:true});
const PORT=8800+Math.floor(Math.random()*500),B=`http://127.0.0.1:${PORT}`,BOOT='First-Temp-Boss-551',PW='Daftar qalam kitob 2026';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:mkdtempSync(path.join(tmpdir(),'tz-first-')),TZ_BOOTSTRAP_PASSWORD:BOOT},stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
const c=await launch();const text={};
try{
  await c.send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']});
  await c.viewport(390,844);await c.goto(B+'/');await c.waitFor('!!document.querySelector("#login-form")');
  const fill=(sel,values)=>c.evaluate(`(()=>{const f=document.querySelector(${JSON.stringify(sel)});for(const [k,v] of Object.entries(${JSON.stringify(values)}))f.querySelector('[name="'+k+'"]').value=v;f.requestSubmit();})()`);
  await c.shot(OUT+'/0-login.png');
  await fill('#login-form',{username:'otabek',password:BOOT});await c.waitFor('!!document.querySelector("#force-password-form")');
  await fill('#force-password-form',{next:PW,again:PW});await c.waitFor('!!document.querySelector(".mobile-bottom-nav")',10000);await sleep(400);
  for(const p of ['dashboard','pos','inventory','debts','cash','reports','admin','settings']){
    await c.evaluate(`document.querySelector('[data-action="nav"][data-page="${p}"]').click()`);await sleep(350);
    await c.shot(`${OUT}/${p}.png`);text[p]=await c.evaluate('document.querySelector("main")?.innerText||document.body.innerText');
  }
  text.errors=c.errors;
}finally{c.close();srv.kill();}
writeFileSync(OUT+'/text.json',JSON.stringify(text,null,1));console.log(OUT);

import {spawn} from 'node:child_process';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const PORT=5300+Math.floor(Math.random()*300);const srv=spawn(process.execPath,['server/index.js'],{cwd:'/home/umidjon/TelefonZona',env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:mkdtempSync(path.join(tmpdir(),'tz-f-'))},stdio:'ignore'});
await new Promise(r=>setTimeout(r,1200));const c=await launch();
try{await c.viewport(390,844);await c.goto(`http://127.0.0.1:${PORT}/`);await c.waitFor('!!document.querySelector("#login-form")');
for(let i=0;i<5;i++){await c.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});await c.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
console.log(await c.evaluate('(()=>{const e=document.activeElement;const s=getComputedStyle(e);return e.outerHTML.slice(0,160)+" || outline="+s.outlineStyle+" "+s.outlineWidth+" shadow="+s.boxShadow.slice(0,40)})()'));}}
finally{c.close();srv.kill();}

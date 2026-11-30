import {spawn} from 'node:child_process';import {mkdtempSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const root=process.argv[2],PORT=5600+Math.floor(Math.random()*300);
const srv=spawn(process.execPath,['server/index.js'],{cwd:root,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:mkdtempSync(path.join(tmpdir(),'tz-lp-'))},stdio:'ignore'});
await new Promise(r=>setTimeout(r,1200));const c=await launch();
try{await c.viewport(390,844);await c.send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']});await c.send('Network.setCacheDisabled',{cacheDisabled:true});
const rows=[];for(let i=0;i<6;i++){await c.send('Storage.clearDataForOrigin',{origin:`http://127.0.0.1:${PORT}`,storageTypes:'all'});await c.goto(`http://127.0.0.1:${PORT}/?r=${i}`);await new Promise(r=>setTimeout(r,600));
rows.push(await c.evaluate(`(()=>{const n=performance.getEntriesByType('navigation')[0],p=performance.getEntriesByType('paint').find(x=>x.name==='first-contentful-paint');const r=performance.getEntriesByType('resource');return {fcp:Math.round(p?.startTime||0),dcl:Math.round(n.domContentLoadedEventEnd),kb:Math.round((r.reduce((a,x)=>a+x.transferSize,0)+n.transferSize)/1024)}})()`));}
const med=k=>rows.map(r=>r[k]).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
console.log(root.includes('old')?'OLD':'NEW',JSON.stringify({fcp_median:med('fcp'),dcl_median:med('dcl'),transferKB:med('kb'),runs:rows.map(r=>r.fcp).join('/')}));
}finally{c.close();srv.kill();}

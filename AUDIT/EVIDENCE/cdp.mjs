// Minimal Chrome DevTools Protocol driver (no npm packages).
import {spawn} from 'node:child_process';
import {mkdtempSync,readFileSync,existsSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export async function launch(){
  const dir=mkdtempSync(path.join(tmpdir(),'tz-chrome-'));
  const proc=spawn('/usr/bin/google-chrome',['--headless=new','--no-sandbox','--no-first-run','--no-default-browser-check','--disable-gpu','--disable-extensions','--remote-debugging-port=0',`--user-data-dir=${dir}`,'--window-size=390,844','about:blank'],{stdio:['ignore','ignore','pipe'],env:{...process.env,HOME:dir}});
  let err='';proc.stderr.on('data',d=>err+=d);
  const file=path.join(dir,'DevToolsActivePort');
  for(let i=0;i<150&&!existsSync(file);i++)await sleep(100);
  if(!existsSync(file))throw Error('chrome did not start: '+err.slice(0,500));
  const [port]=readFileSync(file,'utf8').split('\n');
  const list=await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page=list.find(t=>t.type==='page');
  const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let id=0;const pending=new Map(),listeners=[];
  ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const {res,rej}=pending.get(m.id);pending.delete(m.id);m.error?rej(Error(m.error.message)):res(m.result);}else listeners.forEach(l=>l(m));};
  const send=(method,params={})=>new Promise((res,rej)=>{const i=++id;pending.set(i,{res,rej});ws.send(JSON.stringify({id:i,method,params}));});
  const console_=[],errors=[],network=[];
  listeners.push(m=>{
    if(m.method==='Runtime.consoleAPICalled')console_.push(`${m.params.type}: ${m.params.args.map(a=>a.value??a.description).join(' ')}`);
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Log.entryAdded')console_.push(`${m.params.entry.level}: ${m.params.entry.text}`);
    if(m.method==='Network.responseReceived')network.push({url:m.params.response.url,status:m.params.response.status});
    if(m.method==='Network.loadingFailed')network.push({url:m.params.requestId,status:'failed '+m.params.errorText});
  });
  await send('Runtime.enable');await send('Log.enable');await send('Network.enable');await send('Page.enable');
  const evaluate=async(expr)=>{const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
  const goto=async url=>{await send('Page.navigate',{url});for(let i=0;i<100;i++){await sleep(100);try{if(await evaluate('document.readyState')==='complete')break;}catch{}}await sleep(300);};
  const viewport=(width,height,mobile=width<768)=>send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  const shot=async file=>{const {data}=await send('Page.captureScreenshot',{format:'png'});(await import('node:fs')).writeFileSync(file,Buffer.from(data,'base64'));};
  const waitFor=async(expr,ms=5000)=>{for(let i=0;i<ms/100;i++){try{if(await evaluate(expr))return true;}catch{}await sleep(100);}return false;};
  const close=()=>{try{ws.close();}catch{}proc.kill('SIGKILL');};
  return {send,evaluate,goto,viewport,shot,waitFor,close,console:console_,errors,network,sleep};
}

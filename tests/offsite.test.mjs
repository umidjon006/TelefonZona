import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,writeFileSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {encryptBackup,decryptBackup,offsiteConfig,Offsite,backupName} from '../server/offsite.js';
import {openDatabase} from '../server/db.js';
import {Store} from '../server/store.js';
import {boot,PRODUCT} from './server-helpers.mjs';

const KEY='qogozdagi-shifr-kaliti-2026',TOKEN='t'.repeat(10)+'-drive-token-1234567890';

// A stand-in for the Google Apps Script web app, including Google's redirect after a POST.
async function fakeDrive(){
  const files=[];let calls=0;
  const server=http.createServer(async(req,res)=>{
    calls++;
    if(req.method==='GET'&&req.url.startsWith('/echo')){res.writeHead(200,{'content-type':'application/json'});return res.end(server.next);}
    let body='';for await(const c of req)body+=c;
    const data=JSON.parse(body);
    server.next=data.token!==TOKEN?JSON.stringify({ok:false,error:'unauthorized'}):(files.push({name:data.filename,content:Buffer.from(data.content,'base64').toString()}),JSON.stringify({ok:true,id:'f'+files.length}));
    res.writeHead(302,{location:'/echo?user_content_key=1'});res.end();
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const url=`http://127.0.0.1:${server.address().port}/exec`;
  return {files,url,calls:()=>calls,close:()=>new Promise(r=>server.close(r))};
}
const shop=()=>{const db=openDatabase(':memory:'),store=new Store(db);store.execute({actor:'aziz',command:'product.register',args:{data:PRODUCT}});return {db,store};};

test('a backup is unreadable without the key, and any change to it is detected',async()=>{
  const plain=JSON.stringify({debts:[{customer:'Ali Valiyev',phone:'+998901234567'}]});
  const sealed=await encryptBackup(plain,KEY);
  assert.equal(sealed.includes('Ali')||sealed.includes('998901234567'),false,'no customer data in clear text');
  assert.equal(await decryptBackup(sealed,KEY),plain);
  await assert.rejects(decryptBackup(sealed,'boshqa-kalit-1234567'),/Kalit noto‘g‘ri/);
  const box=JSON.parse(sealed);box.data=Buffer.from(Buffer.from(box.data,'base64').map((b,i)=>i===0?b^1:b)).toString('base64');
  await assert.rejects(decryptBackup(JSON.stringify(box),KEY),/o‘zgartirilgan/);
  await assert.rejects(decryptBackup('{"a":1}',KEY),/zaxira fayli emas/);
  assert.notEqual(JSON.parse(await encryptBackup(plain,KEY)).iv,box.iv,'every backup gets a fresh nonce');
  assert.match(backupName(new Date('2026-11-30T07:00:05Z')),/^telefonzona-20261130-070005\.tzbackup$/);
});

test('settings are checked: only a Google Apps Script https address, a long token and a long key switch it on',()=>{
  assert.equal(offsiteConfig({}).enabled,false);
  const ok=offsiteConfig({TZ_OFFSITE_URL:'https://script.google.com/macros/s/abc/exec',TZ_OFFSITE_TOKEN:TOKEN,TZ_OFFSITE_KEY:KEY});
  assert.equal(ok.enabled,true);assert.equal(ok.hours,24);
  const bad=offsiteConfig({TZ_OFFSITE_URL:'http://evil.example/upload',TZ_OFFSITE_TOKEN:'qisqa',TZ_OFFSITE_KEY:'qisqa'});
  assert.equal(bad.enabled,false);assert.equal(bad.problems.length,3);
});

test('the daily copy reaches Drive encrypted, holds the shop records and never a password hash',async()=>{
  const drive=await fakeDrive(),{db,store}=shop(),logs=[];
  try{
    const offsite=new Offsite(store,{enabled:true,url:drive.url,token:TOKEN,key:KEY,hours:24},{log:m=>logs.push(m)});
    const status=await offsite.runOnce();
    assert.equal(status.lastError,null);assert.ok(status.lastSuccessAt);
    assert.equal(drive.files.length,1);assert.match(drive.files[0].name,/^telefonzona-\d{8}-\d{6}\.tzbackup$/);
    const restored=JSON.parse(await decryptBackup(drive.files[0].content,KEY));
    assert.equal(restored.products[0].name,PRODUCT.name);
    assert.equal(drive.files[0].content.includes('password_hash')||drive.files[0].content.includes(PRODUCT.name),false);
    assert.equal(logs.join(' ').includes(TOKEN)||logs.join(' ').includes(KEY),false,'no secret in the log');
  }finally{db.close();await drive.close();}
});

test('a refused or unreachable Drive is reported, never crashes the server, and keeps the last good time',async()=>{
  const drive=await fakeDrive(),{db,store}=shop(),logs=[];
  try{
    const good=new Offsite(store,{enabled:true,url:drive.url,token:TOKEN,key:KEY,hours:24},{log:m=>logs.push(m)});
    const first=await good.runOnce();
    good.config.token='noto‘g‘ri-token-'.padEnd(30,'x');
    const refused=await good.runOnce();
    assert.match(refused.lastError,/unauthorized/);assert.equal(refused.lastSuccessAt,first.lastSuccessAt);
    const down=new Offsite(store,{enabled:true,url:'http://127.0.0.1:1/exec',token:TOKEN,key:KEY,hours:24},{log:m=>logs.push(m),fetchImpl:()=>Promise.reject(Object.assign(new Error('connect ECONNREFUSED'),{code:'ECONNREFUSED'}))});
    assert.match((await down.runOnce()).lastError,/ECONNREFUSED/);
    const slow=new Offsite(store,{enabled:true,url:drive.url,token:TOKEN,key:KEY,hours:24},{log:()=>{},timeoutMs:1,fetchImpl:(u,o)=>new Promise((_,rej)=>{const stop=()=>rej(Object.assign(Error('a'),{name:'AbortError'}));o.signal.aborted?stop():o.signal.addEventListener('abort',stop);})});
    assert.match((await slow.runOnce()).lastError,/vaqtida javob bermadi/);
    const off=new Offsite(store,{enabled:false,problems:['x']},{log:()=>{}});
    assert.equal((await off.runOnce()).configured,false);
  }finally{db.close();await drive.close();}
});

test('only Otabek sees the backup status and can send one now (at most every two minutes)',async()=>{
  const drive=await fakeDrive();
  const ctx=await boot({offsite:store=>new Offsite(store,{enabled:true,url:drive.url,token:TOKEN,key:KEY,hours:24},{log:()=>{}})});
  try{
    const boss=await ctx.signIn('aziz'),seller=await ctx.signIn('sardor');
    assert.equal((await seller.get('/api/backup/status')).status,403);
    assert.equal((await seller.post('/api/backup/offsite',{})).status,403);
    assert.equal((await boss.get('/api/backup/status')).json.configured,true);
    const sent=await boss.post('/api/backup/offsite',{});
    assert.equal(sent.status,200,sent.text);assert.ok(sent.json.lastSuccessAt);assert.equal(drive.files.length,1);
    assert.equal(JSON.stringify(sent.json).includes(TOKEN)||JSON.stringify(sent.json).includes(KEY),false,'the status never shows secrets');
    assert.equal((await boss.post('/api/backup/offsite',{})).status,429);
  }finally{await ctx.close();await drive.close();}
  const plain=await boot();
  try{
    const boss=await plain.signIn('aziz');
    assert.equal((await boss.get('/api/backup/status')).json.configured,false);
    assert.equal((await boss.post('/api/backup/offsite',{})).status,409);
  }finally{await plain.close();}
});

test('restore from an encrypted Drive copy: checked, the current database saved first, then replaced',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'tz-restore-')),{db,store}=shop();
  const file=path.join(dir,'telefonzona-20261130-070000.tzbackup');
  writeFileSync(file,await encryptBackup(JSON.stringify(store.read().state),KEY));db.close();
  const run=(args,input)=>execFileSync(process.execPath,['server/cli.js',...args],{cwd:new URL('..',import.meta.url).pathname,env:{...process.env,TZ_DATA_DIR:dir},input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
  try{
    assert.throws(()=>run(['restore',file],'notogri-kalit-123456\n'),e=>/Kalit noto‘g‘ri/.test(String(e.stderr)));
    assert.match(run(['restore',file],KEY+'\n'),/Tiklandi: 1 mahsulot, 0 chek\. Oldingi baza nusxasi:/);
    const check=openDatabase(path.join(dir,'telefonzona.db'));
    assert.equal(new Store(check).read().state.products[0].name,PRODUCT.name);check.close();
    assert.equal(readdirSync(path.join(dir,'backups')).length,1,'the database before the restore was kept');
    const out=path.join(dir,'ochiq.json');
    assert.match(run(['decrypt',file,'--out',out],KEY+'\n'),/Ochildi/);
    writeFileSync(path.join(dir,'buzuq.json'),'{"version":1}');
    assert.throws(()=>run(['restore',path.join(dir,'buzuq.json')]),e=>/noto‘g‘ri yoki yetishmaydi/.test(String(e.stderr)));
  }finally{rmSync(dir,{recursive:true,force:true});}
});

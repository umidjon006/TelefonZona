import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {boot,PASSWORDS} from './server-helpers.mjs';
import {connectAs,rpc} from './mcp-helpers.mjs';
import {checkPasswordPolicy,checkTemporaryPassword,normalizeUsername,AuthError} from '../server/auth.js';

const withServer=async(fn,options)=>{const ctx=await boot(options);try{await fn(ctx);}finally{await ctx.close();}};
const TEMP='Vaqtincha-7';
async function openAccount(ctx,boss,person='sardor',username='boybek',password=TEMP){
  const res=await boss.post('/api/accounts/save',{person,username,password});
  assert.equal(res.status,200,res.text);
}

test('people sign in with a login name (any letter case); the staff list is no longer public',async()=>withServer(async ctx=>{
  const c=ctx.client();
  assert.equal((await c.login('AZIZ',PASSWORDS.aziz)).status,200);
  assert.equal((await ctx.client().get('/api/people')).status,401,'no names before signing in');
  const wrong=await ctx.client().post('/api/login',{username:'aziz',password:'xato-parol-999'}),unknown=await ctx.client().post('/api/login',{username:'nobody',password:'xato-parol-999'});
  assert.equal(wrong.status,401);assert.equal(unknown.status,401);
  assert.equal(wrong.json.error,unknown.json.error,'a wrong login and a wrong password look the same');
  assert.equal((await ctx.client().post('/api/login',{person:'aziz',password:PASSWORDS.aziz})).status,401,'the old "pick a person" form is gone');
  for(const bad of ['',null,'a b','x'.repeat(200),{},['aziz']])assert.equal((await ctx.client().post('/api/login',{username:bad,password:'x'})).status,401);
}));

test('Otabek opens a worker’s account with a temporary password; the worker must choose their own before anything else',async()=>withServer(async ctx=>{
  const boss=await ctx.signIn('aziz');
  await openAccount(ctx,boss);
  const worker=ctx.client();
  const login=await worker.login('Boybek',TEMP);
  assert.equal(login.status,200);assert.equal(login.json.mustChange,true);assert.equal(login.json.user.username,'boybek');
  assert.equal((await worker.get('/api/me')).json.user.mustChange,true);
  for(const [method,path] of [['get','/api/state'],['get','/api/reminders'],['get','/api/export']]){
    const r=await worker[method](path);assert.equal(r.status,403,path);assert.equal(r.json.code,'password_change_required');
  }
  assert.equal((await worker.command('product.register',{data:{}})).status,403,'no change of records with a temporary password');
  assert.equal((await worker.get('/api/receipts/S-1001')).status,403);
  for(const [next,why] of [['kalta1','too short'],[TEMP,'same as current'],['boybek-parol-1','contains the login'],['telefonzona-2026','contains the shop name'],['aaaaaaaaaaaa','one repeated letter'],['1234567890','a common sequence'],['parol123','common and short']]){
    const r=await worker.post('/api/password',{current:TEMP,next});assert.equal(r.status,422,why);
  }
  // right after signing in with the temporary password it is not asked for again
  assert.equal((await worker.post('/api/password',{next:'yangi-kuchli-parol-5'})).status,200);
  assert.equal((await worker.get('/api/state')).status,200,'everything works after the change');
  assert.equal((await worker.get('/api/me')).json.user.mustChange,false);
  assert.equal((await ctx.client().login('boybek',TEMP)).status,401,'the temporary password is dead');
  assert.equal((await ctx.client().login('boybek','yangi-kuchli-parol-5')).json.mustChange,false);
  // a normal change (not on a temporary password) still needs the right current password
  assert.equal((await worker.post('/api/password',{next:'yana-bir-kuchli-parol'})).status,403);
  assert.equal((await worker.post('/api/password',{current:'boshqa-parol-1',next:'yana-bir-kuchli-parol'})).status,403);
}));

test('the account list and every account change are for Otabek only; logins are unique and well-formed',async()=>withServer(async ctx=>{
  const boss=await ctx.signIn('aziz'),seller=await ctx.signIn('sardor');
  assert.equal((await seller.get('/api/accounts')).status,403);
  assert.equal((await seller.post('/api/accounts/save',{person:'jasur',username:'x-hujum',password:'Hujum-parol-1'})).status,403);
  assert.equal((await seller.get('/api/security/events')).status,403);
  const list=(await boss.get('/api/accounts')).json.accounts;
  assert.deepEqual(list.map(a=>[a.person,a.username,a.hasPassword]),[['aziz','aziz',true],['sardor','sardor',true],['jasur','jasur',true]]);
  assert.equal((await boss.post('/api/accounts/save',{person:'jasur',username:'sardor'})).status,409,'a login is taken once');
  for(const bad of ['ab','A B','бойбек','x'.repeat(31),'-boy','boy!']){
    assert.equal((await boss.post('/api/accounts/save',{person:'jasur',username:bad})).status,422,bad);
  }
  assert.equal((await boss.post('/api/accounts/save',{person:'jasur',username:'Asilbek.J'})).status,200);
  assert.equal((await ctx.client().login('asilbek.j',PASSWORDS.jasur)).status,200,'renaming a login keeps the password');
  assert.equal((await ctx.client().login('jasur',PASSWORDS.jasur)).status,401);
  assert.equal((await boss.post('/api/accounts/save',{person:'nobody',username:'abc'})).status,422);
  assert.equal((await boss.post('/api/accounts/save',{person:'aziz',password:TEMP})).status,422,'Otabek changes his own password from the account menu, not here');
}));

test('switching an account off signs that person out at once, blocks sign-in and cuts Claude; switching on restores it',async()=>withServer(async ctx=>{
  const boss=await ctx.signIn('aziz'),worker=await ctx.signIn('sardor');
  const connector=(await connectAs(ctx,'sardor')).token;
  assert.equal((await rpc(ctx,connector,{jsonrpc:'2.0',id:1,method:'ping'})).status,200);
  assert.equal((await boss.post('/api/accounts/save',{person:'sardor',disabled:true})).status,200);
  assert.equal((await worker.get('/api/me')).status,401);
  assert.equal((await rpc(ctx,connector,{jsonrpc:'2.0',id:1,method:'ping'})).status,401);
  const refused=await ctx.client().login('sardor',PASSWORDS.sardor);
  assert.equal(refused.status,401);assert.equal(refused.json.error,(await ctx.client().login('nobody','x')).json.error);
  assert.equal((await boss.post('/api/accounts/save',{person:'aziz',disabled:true})).status,422,'Otabek cannot lock himself out');
  assert.equal((await boss.post('/api/accounts/save',{person:'sardor',disabled:'ha'})).status,422);
  assert.equal((await boss.get('/api/accounts')).json.accounts.find(a=>a.person==='sardor').disabled,true);
  assert.equal((await boss.post('/api/accounts/save',{person:'sardor',disabled:false})).status,200);
  assert.equal((await ctx.client().login('sardor',PASSWORDS.sardor)).status,200);
}));

test('a person on a temporary password cannot connect Claude until they choose their own',async()=>withServer(async ctx=>{
  const boss=await ctx.signIn('aziz');
  await openAccount(ctx,boss,'jasur','asilbek',TEMP);
  const {createHash,randomBytes}=await import('node:crypto');
  const CB='https://claude.ai/api/mcp/auth_callback';
  const reg=await (await fetch(ctx.base+'/register',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({client_name:'Claude',redirect_uris:[CB]})})).json();
  const challenge=createHash('sha256').update(randomBytes(48).toString('base64url')).digest('base64url');
  const params={response_type:'code',client_id:reg.client_id,redirect_uri:CB,code_challenge:challenge,code_challenge_method:'S256',decision:'allow_read'};
  const post=values=>fetch(ctx.base+'/authorize',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams(values).toString()});
  const temp=await post({...params,username:'asilbek',password:TEMP});
  assert.equal(temp.status,401);assert.match(await temp.text(),/vaqtinchalik parolni/);assert.equal(temp.headers.get('location'),null);
  const asilbek=ctx.client();await asilbek.login('asilbek',TEMP);
  assert.equal((await asilbek.post('/api/password',{current:TEMP,next:'yangi-kuchli-parol-5'})).status,200);
  assert.equal((await post({...params,username:'asilbek',password:'yangi-kuchli-parol-5'})).status,302);
}));

test('sign-in activity is recorded for Otabek without ever storing a password',async()=>withServer(async ctx=>{
  const boss=await ctx.signIn('aziz');
  await ctx.client().login('sardor','birinchi-xato-parol');
  await ctx.client().login('nobody','ikkinchi-xato-parol');
  await ctx.client().login('sardor',PASSWORDS.sardor);
  await openAccount(ctx,boss,'jasur','asilbek',TEMP);
  const text=(await boss.get('/api/security/events')).text,events=JSON.parse(text).events;
  const kinds=events.map(e=>e.event);
  for(const k of ['login_ok','login_failed','login_unknown','password_reset'])assert.ok(kinds.includes(k),k);
  assert.ok(events.some(e=>e.event==='login_failed'&&e.username==='sardor'&&e.personName==='Boybek'));
  for(const secret of ['birinchi-xato-parol','ikkinchi-xato-parol',PASSWORDS.sardor,TEMP])assert.equal(text.includes(secret),false,'no password text in the history');
  assert.equal(JSON.stringify(ctx.db.prepare('SELECT detail,agent,username FROM auth_events').all()).includes(TEMP),false);
}));

test('"sign out everywhere" ends every device of that person, not other people’s',async()=>withServer(async ctx=>{
  const phone=await ctx.signIn('sardor'),laptop=await ctx.signIn('sardor'),other=await ctx.signIn('jasur');
  assert.equal((await phone.post('/api/logout-all',{})).status,200);
  assert.equal((await phone.get('/api/me')).status,401);assert.equal((await laptop.get('/api/me')).status,401);
  assert.equal((await other.get('/api/me')).status,200);
}));

test('over HTTPS the browser is told to keep using HTTPS and the cookie is Secure; plain HTTP gets neither',async()=>{
  await withServer(async ctx=>{
    const res=await ctx.client().login('aziz',PASSWORDS.aziz);
    assert.match(res.setCookie[0],/; Secure/);assert.match(res.headers.get('strict-transport-security'),/max-age=31536000/);
  },{secureCookies:true});
  await withServer(async ctx=>{assert.equal((await ctx.client().get('/api/health')).headers.get('strict-transport-security'),null);});
});

test('password rules: a chosen password is strong, a temporary one only has to be usable once',()=>{
  const bad=(fn,message)=>assert.throws(fn,e=>e instanceof AuthError&&e.status===422,message);
  checkTemporaryPassword('Sinov-pw4');checkPasswordPolicy('Qizil-olma-7-qadam',{username:'otabek',personId:'aziz'});
  for(const p of ['',null,'qisqa','1234567890','password123','aaaaaaaaaaaa','otabek-yangi-1','Telefonzona2026!','abcdefghij']){
    bad(()=>checkPasswordPolicy(p,{username:'otabek',personId:'aziz'}),String(p));
  }
  bad(()=>checkTemporaryPassword('short'),'temp too short');bad(()=>checkTemporaryPassword('aaaaaaaa'),'temp too plain');bad(()=>checkTemporaryPassword('x'.repeat(200)),'temp too long');
  assert.equal(normalizeUsername('  Otabek '),'otabek');
  for(const u of ['ab','a b','Ötabek','','x'.repeat(31)])bad(()=>normalizeUsername(u),u);
});

test('the command-line tool opens an account with a temporary password read from stdin, never from arguments',async()=>{
  const dir=mkdtempSync(path.join(tmpdir(),'tz-cli-'));
  const run=(args,input)=>execFileSync(process.execPath,['server/cli.js',...args],{cwd:new URL('..',import.meta.url).pathname,env:{...process.env,TZ_DATA_DIR:dir},input,encoding:'utf8',stdio:['pipe','pipe','pipe']});
  try{
    assert.match(run(['passwd','aziz','--temp','--login','Otabek'],'Vaqtincha-9\n'),/Login: otabek\. Parol vaqtinchalik/);
    assert.match(run(['people']),/aziz\s+Otabek\s+login: otabek\s+vaqtinchalik parol/);
    assert.match(run(['people']),/sardor\s+Boybek\s+login: —\s+hisob YO‘Q/);
    assert.match(run(['account','aziz','boshliq']),/boshliq/);
    assert.throws(()=>run(['passwd','aziz'],'qisqa\n'),e=>/Parol 10 dan/.test(String(e.stderr)));
    const {openDatabase}=await import('../server/db.js');const {Auth}=await import('../server/auth.js');
    const db=openDatabase(path.join(dir,'telefonzona.db')),auth=new Auth(db);
    const login=await auth.login('BOSHLIQ','Vaqtincha-9');
    assert.equal(login.mustChange,true);db.close();
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('a fresh hosted server creates Otabek’s first account from a one-time variable, as a temporary password, and never overwrites it',async()=>{
  const {openDatabase}=await import('../server/db.js'),{Auth}=await import('../server/auth.js'),{bootstrapAdmin}=await import('../server/bootstrap.js');
  const db=openDatabase(':memory:'),auth=new Auth(db),logs=[],log=m=>logs.push(m);
  try{
    assert.equal(await bootstrapAdmin(auth,{},log),'skipped');
    assert.equal(auth.hasAccount('aziz'),false,'no variable, no account');
    assert.equal(await bootstrapAdmin(auth,{TZ_BOOTSTRAP_PASSWORD:'Boshlanish-1'},log),'created');
    const first=await auth.login('otabek','Boshlanish-1');
    assert.equal(first.mustChange,true,'the bootstrap password is temporary');
    await auth.changePassword('aziz','','Ozimning-kuchli-parolim');
    assert.equal(await bootstrapAdmin(auth,{TZ_BOOTSTRAP_PASSWORD:'Boshqa-parol-2',TZ_BOOTSTRAP_LOGIN:'boshqa'},log),'exists');
    assert.equal((await auth.login('otabek','Ozimning-kuchli-parolim')).mustChange,false,'an existing account is never reset');
    await assert.rejects(auth.login('boshqa','Boshqa-parol-2'));
    assert.equal(logs.join(' ').includes('Boshlanish-1')||logs.join(' ').includes('Boshqa-parol-2'),false,'passwords never reach the log');
    assert.match(logs.join(' '),/o‘chirib qo‘ying/);
    const custom=new Auth(openDatabase(':memory:'));
    await bootstrapAdmin(custom,{TZ_BOOTSTRAP_PASSWORD:'Boshlanish-1',TZ_BOOTSTRAP_LOGIN:'Rahbar'},()=>{});
    assert.equal((await custom.login('rahbar','Boshlanish-1')).personId,'aziz');
    await assert.rejects(bootstrapAdmin(new Auth(openDatabase(':memory:')),{TZ_BOOTSTRAP_PASSWORD:'kalta'},()=>{}),/8 dan/);
  }finally{db.close();}
});

test('behind a trusted proxy the client address comes from X-Real-IP; without trust the header is ignored',async()=>{
  for(const trustProxy of [true,false]){
    const ctx=await boot({trustProxy});
    try{
      await fetch(ctx.base+'/api/login',{method:'POST',headers:{'content-type':'application/json','x-tz-client':'web','x-real-ip':'203.0.113.7','x-forwarded-for':'198.51.100.1'},body:JSON.stringify({username:'aziz',password:'xato-parol-1'})});
      const ip=ctx.db.prepare("SELECT ip FROM auth_events WHERE event='login_failed'").get().ip;
      if(trustProxy)assert.equal(ip,'203.0.113.7');else assert.notEqual(ip,'203.0.113.7');
    }finally{await ctx.close();}
  }
});

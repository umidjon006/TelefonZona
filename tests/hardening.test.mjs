// Fixes from the 2026-11-30 audit (AUDIT/03_BUG_LIST.md): growth limits, history archive,
// lockouts, client address, cost privacy, compression and clear error messages.
import test from 'node:test';
import assert from 'node:assert/strict';
import {gunzipSync} from 'node:zlib';
import {createEmptyState} from '../src/model.js';
import {prepareState,localDate as localDateNow} from '../src/business.js';
import {runCommand} from '../src/commands.js';
import {readBackup,SERVER_LIMITS} from '../src/backup.js';
import {openDatabase} from '../server/db.js';
import {Store,AUDIT_KEEP} from '../server/store.js';
import {boot,PRODUCT} from './server-helpers.mjs';

const fresh=()=>prepareState(createEmptyState());
const entry=i=>({id:'a'+i,at:new Date(Date.UTC(2026,0,1,0,0,i%60)).toISOString(),date:'2026-01-01',time:'05:00',actor:'aziz',text:'Tarix yozuvi '+i});

test('BUG-001: a shop bigger than 8 MB can still be checked and restored on the server',()=>{
  const s=fresh();s.audit=Array.from({length:70000},(_,i)=>entry(i));
  const raw=JSON.stringify(s);
  assert.ok(raw.length>8*1024*1024,'the test state is over the browser limit');
  assert.throws(()=>readBackup(raw),/8 MB/,'a file picked in the browser keeps the small limit');
  assert.equal(readBackup(raw,SERVER_LIMITS).audit.length,70000,'the server limit accepts the whole shop');
  assert.throws(()=>readBackup('x'.repeat(SERVER_LIMITS.maxBytes+1),SERVER_LIMITS),/64 MB/);
});

test('BUG-002/010: old history moves to the archive, backups still carry all of it, old retries are forgotten',()=>{
  const db=openDatabase(':memory:');let now=new Date('2026-01-01T08:00:00Z');
  const store=new Store(db,{now:()=>now});
  const product=store.execute({actor:'aziz',command:'product.register',args:{data:{...PRODUCT,account:'cash'}},opId:'op-archive-0001'}).result;
  db.prepare('UPDATE app_state SET json=? WHERE id=1').run(JSON.stringify({...store.read().state,audit:[...store.read().state.audit,...Array.from({length:AUDIT_KEEP+200},(_,i)=>entry(i))]}));
  store.execute({actor:'aziz',command:'product.limit',args:{id:product.id,min:3}});
  const live=store.read().state;
  assert.equal(live.audit.length,AUDIT_KEEP,'the saved state keeps only the newest history');
  const archived=db.prepare('SELECT COUNT(*) AS n FROM audit_archive').get().n;
  assert.ok(archived>=200,'older entries are archived, not lost');
  const full=store.fullState().state;
  assert.equal(full.audit.length,AUDIT_KEEP+archived);
  assert.equal(new Set(full.audit.map(a=>a.id)).size,full.audit.length,'no entry twice');
  assert.equal(full.audit[0].id,live.audit[0].id,'newest first');
  readBackup(JSON.stringify(full),SERVER_LIMITS);
  now=new Date('2026-06-01T08:00:00Z');
  new Store(db,{now:()=>now});
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM operations').get().n,0,'retry records older than 90 days are removed');
  db.close();
});

test('BUG-004/012: wrong passwords lock the guessing device only; Otabek still gets in and is told',async()=>{
  const ctx=await boot({trustProxy:true});
  try{
    const from=ip=>({headers:{'x-real-ip':ip}});
    const a=ctx.client(),b=ctx.client();
    const codes=[];for(let i=0;i<6;i++)codes.push((await a.post('/api/login',{username:'aziz',password:'notogri-parol-'+i},from('203.0.113.9'))).status);
    assert.deepEqual(codes,[401,401,401,401,401,429],'the guessing device is stopped');
    assert.equal((await a.post('/api/login',{username:'aziz',password:'otabek-sinov-1'},from('203.0.113.9'))).status,429,'…even with the right password');
    const owner=await b.post('/api/login',{username:'aziz',password:'otabek-sinov-1'},from('198.51.100.20'));
    assert.equal(owner.status,200,'Otabek on his own phone is not locked out');
    const reminders=(await b.get('/api/reminders')).json.reminders;
    assert.ok(reminders.some(r=>/ko‘p xato parol/.test(r.text)),'and he is told someone tried');
    const ghost=[];for(let i=0;i<6;i++)ghost.push((await a.post('/api/login',{username:'yoq-login',password:'notogri-parol-'+i},from('203.0.113.10'))).status);
    assert.equal(ghost.at(-1),429,'an unknown login is locked the same way, so lockouts do not reveal who exists');
  }finally{await ctx.close();}
});

test('BUG-005: behind the proxy the address the proxy added is used, not one the client wrote',async()=>{
  const ctx=await boot({trustProxy:true});
  try{
    await fetch(ctx.base+'/api/login',{method:'POST',headers:{'content-type':'application/json','x-tz-client':'web','x-forwarded-for':'6.6.6.6, 198.51.100.77'},body:JSON.stringify({username:'aziz',password:'xato-parol-1'})});
    assert.equal(ctx.db.prepare("SELECT ip FROM auth_events WHERE event='login_failed'").get().ip,'198.51.100.77');
  }finally{await ctx.close();}
});

test('BUG-003: a seller receives the cost of their own goods only',async()=>{
  const ctx=await boot();
  try{
    const boss=await ctx.signIn('aziz'),seller=await ctx.signIn('sardor');
    await boss.command('product.register',{data:{...PRODUCT,account:'cash',name:'Otabek kabeli'}});
    await seller.command('product.register',{data:{...PRODUCT,account:'cash',owner:'sardor',name:'Boybek kabeli'}});
    const products=(await seller.get('/api/state')).json.view.products;
    const mine=products.find(p=>p.owner==='sardor'),others=products.find(p=>p.owner==='aziz');
    assert.equal(mine.lots[0].cost,PRODUCT.cost,'own goods keep their cost');
    assert.equal(others.lots[0].cost,undefined,'another owner’s cost is not sent');
    assert.equal(others.lots[0].qty,PRODUCT.qty,'but the stock count is');
    assert.equal((await boss.get('/api/state')).json.view.products.every(p=>p.lots[0].cost===PRODUCT.cost),true,'Otabek sees every cost');
  }finally{await ctx.close();}
});

test('BUG-006: big answers are gzipped when the browser accepts it',async()=>{
  const ctx=await boot();
  try{
    const boss=await ctx.signIn('aziz');
    for(let i=0;i<5;i++)await boss.command('product.register',{data:{...PRODUCT,account:'cash',name:'Kabel '+i}});
    const res=await fetch(ctx.base+'/api/state',{headers:{cookie:boss.cookie,'accept-encoding':'gzip'}});
    assert.equal(res.headers.get('content-encoding'),'gzip');
    assert.equal(res.headers.get('cache-control'),'no-store','shop data is still never cached');
    assert.ok(JSON.parse(await res.text()).view.products.length>=5);
    const raw=await new Promise((resolve,reject)=>{import('node:http').then(http=>http.get(ctx.base+'/api/state',{headers:{cookie:boss.cookie,'accept-encoding':'gzip'}},r=>{const chunks=[];r.on('data',c=>chunks.push(c));r.on('end',()=>resolve({size:Buffer.concat(chunks).length,plain:gunzipSync(Buffer.concat(chunks)).length}));}).on('error',reject));});
    assert.ok(raw.size<raw.plain/2,`compressed ${raw.size} of ${raw.plain} bytes`);
  }finally{await ctx.close();}
});

test('BUG-008: errors name the field that is wrong',()=>{
  const s=fresh();
  const p=runCommand(s,'product.register',{data:{...PRODUCT,account:'cash'}},'aziz');
  const sale=row=>()=>runCommand(s,'sale.record',{cart:[{productId:p.id,qty:1,price:30000,...row}],received:30000,data:{payment:'Naqd'}},'sardor');
  assert.throws(sale({qty:-1}),/sonini butun musbat/);
  assert.throws(sale({qty:99}),/faqat 10 dona qolgan/);
  assert.throws(sale({price:-5}),/narxini butun so‘mda/);
  const add=over=>()=>runCommand(s,'product.register',{data:{...PRODUCT,account:'cash',name:'Boshqa kabel',...over}},'aziz');
  assert.throws(add({minPrice:40000}),/Eng kam narx yuqori narxdan/);
  assert.throws(add({cost:0}),/tannarxini/);
  assert.throws(add({name:'  '}),/nomini/);
  assert.throws(add({qty:0}),/sonini/);
  runCommand(s,'staff.permissions',{person:'sardor',name:'Boybek',permissions:{credit:false}},'aziz');
  assert.throws(()=>runCommand(s,'sale.record',{cart:[{productId:p.id,qty:1,price:30000}],received:0,data:{payment:'Naqd',customer:'Ali',phone:'+998901234567',due:'2031-01-01',note:'Nasiya'}},'sardor'),/«Nasiya savdo qilish» uchun Otabek ruxsati kerak/,'the message names the missing permission');
  assert.throws(()=>runCommand(s,'sale.record',{cart:[{productId:p.id,qty:1,price:30000},{productId:p.id,qty:1,price:30000}],received:60000,data:{payment:'Naqd'}},'aziz'),/bitta qatorga/);
});

test('fuzz finds: a rent payment can be corrected; an opening debt below what was repaid is refused clearly',()=>{
  const s=fresh();
  const month=localDateNow().slice(0,7);
  runCommand(s,'rent.set',{month,amount:1000000,note:'ijara'},'aziz');
  runCommand(s,'rent.pay',{id:s.rents[0].id,amount:300000,account:'cash',note:'birinchi'},'aziz');
  const pay=s.movements.find(m=>m.kind==='rent-payment');
  runCommand(s,'movement.correct',{id:pay.id,data:{amount:250000,account:'cash',note:'aslida kam'}},'aziz');
  assert.equal(s.rents[0].paid,250000,'the corrected payment replaces the old one');
  runCommand(s,'opening.set',{accounts:{cash:0},payables:{jasur:50000,sardor:0},note:'boshlang‘ich'},'aziz');
  runCommand(s,'flow.record',{data:{kind:'reimbursement',account:'cash',amount:40000,person:'jasur',note:'qaytarildi'}},'aziz');
  assert.throws(()=>runCommand(s,'opening.set',{accounts:{cash:0},payables:{jasur:10000,sardor:0},note:'xato'},'aziz'),/kamida 40000 so‘m bo‘lsin/);
  runCommand(s,'opening.set',{accounts:{cash:0},payables:{jasur:40000,sardor:0},note:'to‘g‘ri'},'aziz');
});

test('a fresh live shop tells Otabek what is still missing: staff accounts and the outside backup',async()=>{
  const ctx=await boot({passwords:false,secureCookies:true});
  try{
    await ctx.auth.setPassword('aziz','otabek-sinov-1');
    const boss=await ctx.signIn('aziz');
    let reminders=(await boss.get('/api/reminders')).json.reminders;
    assert.ok(reminders.some(r=>r.action==='accounts'&&/Boybek va Asilbek: hali hisob ochilmagan/.test(r.text)),JSON.stringify(reminders));
    assert.ok(reminders.some(r=>r.action==='offsite'));
    await ctx.auth.setPassword('sardor','boybek-sinov-1');await ctx.auth.setPassword('jasur','asilbek-sinov-1');
    reminders=(await boss.get('/api/reminders')).json.reminders;
    assert.equal(reminders.some(r=>r.action==='accounts'),false,'gone once both can sign in');
    const seller=await ctx.signIn('sardor');
    assert.equal((await seller.get('/api/reminders')).json.reminders.some(r=>r.kind==='setup'),false,'sellers never see setup notes');
  }finally{await ctx.close();}
});

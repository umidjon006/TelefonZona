// UI speed with a year of data: seeds a database through the real commands, starts the
// server on it, and times what Otabek does in the browser (navigation, search, cart, sale).
// Usage: node AUDIT/EVIDENCE/uiperf.mjs [project root] [--profile]   (needs Chrome; see cdp.mjs)
import {spawn} from 'node:child_process';
import {mkdtempSync,existsSync,copyFileSync,mkdirSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';
import {launch} from './cdp.mjs';
const ROOT=process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:path.resolve(import.meta.dirname,'../..');
const SEED=path.join(tmpdir(),'tz-seed-year.db');
const {createEmptyState}=await import(ROOT+'/src/model.js');
const {prepareState}=await import(ROOT+'/src/business.js');
const {runCommand}=await import(ROOT+'/src/commands.js');
const {openDatabase}=await import(ROOT+'/server/db.js');
const {Store}=await import(ROOT+'/server/store.js');
if(!existsSync(SEED)){
  const s=prepareState(createEmptyState());const owners=['aziz','sardor','jasur'];
  const models=['S21','S22','S23 Ultra','S24','A15','A25','A35','A55','iPhone 13','iPhone 14 Pro','iPhone 15','iPhone 15 Pro Max','Redmi Note 13','POCO X6'];
  for(let i=0;i<300;i++)runCommand(s,'product.register',{data:{name:['Kabel','Adapter','Shisha 9D','Quloqchin','Powerbank'][i%5]+' '+i,variant:models[i%models.length],note:'kirim',account:'cash',owner:owners[i%3],category:['Kabellar','Quvvatlagichlar','Himoya oynalari','Quloqchinlar','Quvvatlagichlar'][i%5],brand:['other','other','samsung','other','other'][i%5],qty:50,cost:10000+i*10,price:25000,minPrice:18000,min:3}},'aziz');
  for(let i=0;i<100;i++)runCommand(s,'product.groups',{data:{brand:i%2?'samsung':'apple',model:models[i%models.length]+' v'+i,audience:i%2?'men':'women',material:'Karbon',owner:owners[i%3],min:3,note:'kirim',account:'cash',rows:[{quality:'standard',qty:30,cost:20000,minPrice:30000,price:45000}]}},'aziz');
  for(let i=0;i<3000;i++){const p=s.products[i%s.products.length];runCommand(s,'sale.record',{cart:[{productId:p.id,qty:1,price:p.minPrice}],received:p.minPrice,data:{payment:'Naqd'}},owners[i%3]);}
  for(let i=0;i<40;i++)runCommand(s,'debt.openingAdd',{data:{customer:'Mijoz '+i,phone:'+99890123'+String(4000+i),amount:50000+i*1000,due:'2027-0'+(1+i%9)+'-15',note:'eski'}},'aziz');
  mkdirSync(path.dirname(SEED),{recursive:true});
  const db=openDatabase(SEED);new Store(db);db.prepare('UPDATE app_state SET json=?,version=1').run(JSON.stringify(s));db.close();
  console.log('seeded',s.products.length,'products',s.sales.length,'sales');
}
const DATA=mkdtempSync(path.join(tmpdir(),'tz-uip-'));copyFileSync(SEED,path.join(DATA,'telefonzona.db'));
const PORT=7100+Math.floor(Math.random()*500),B=`http://127.0.0.1:${PORT}`,BOOT='Perf-Temp-Boss-551',PW='Daftar qalam kitob 2026';
const srv=spawn(process.execPath,['server/index.js'],{cwd:ROOT,env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',TZ_DATA_DIR:DATA,TZ_BOOTSTRAP_PASSWORD:BOOT},stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(let i=0;i<100;i++){try{await fetch(B+'/api/health');break;}catch{await sleep(100);}}
const c=await launch();const out={};
try{
  await c.send('Network.setBlockedURLs',{urls:['*fonts.googleapis.com*','*fonts.gstatic.com*']});
  await c.viewport(390,844);await c.goto(B+'/');await c.waitFor('!!document.querySelector("#login-form")');
  const fill=(sel,values)=>c.evaluate(`(()=>{const f=document.querySelector(${JSON.stringify(sel)});for(const [k,v] of Object.entries(${JSON.stringify(values)})){f.querySelector('[name="'+k+'"]').value=v;}f.requestSubmit();})()`);
  await fill('#login-form',{username:'otabek',password:BOOT});await c.waitFor('!!document.querySelector("#force-password-form")');
  let t=Date.now();await fill('#force-password-form',{next:PW,again:PW});await c.waitFor('!!document.querySelector(".mobile-bottom-nav")',30000);out.first_open_ms=Date.now()-t;
  const time=js=>c.evaluate(`(async()=>{const t=performance.now();${js};await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return Math.round(performance.now()-t)})()`);
  for(const p of ['dashboard','pos','inventory','lowstock','sales','cash','debts','employees','reports','settings','services','admin','intake'])
    out['nav_'+p]=await time(`document.querySelector('[data-action="nav"][data-page="${p}"]').click()`);
  await time(`document.querySelector('[data-action="nav"][data-page="pos"]').click()`);
  const keys=[];for(const ch of 'S23')keys.push(await time(`(()=>{const i=document.querySelector('#search');i.value+=${JSON.stringify(ch)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`));
  out.search_keystrokes_ms=keys.join('/');
  out.add_to_cart=await time(`document.querySelector('[data-action="add-cart"]:not([disabled])').click()`);
  out.open_checkout=await time(`document.querySelector('[data-action="checkout"]').click()`);
  t=Date.now();await c.evaluate(`document.querySelector('#sale-form').requestSubmit()`);await c.waitFor('!document.querySelector("#sale-form")',15000);out.sale_saved_ms=Date.now()-t;
  out.sale_answer_kb=await c.evaluate(`Math.round((performance.getEntriesByType('resource').filter(e=>e.name.includes('/api/commands')).at(-1)?.decodedBodySize||0)/1024)`);
  out.full_state_kb=await c.evaluate(`fetch('/api/state',{headers:{'x-tz-client':'web'}}).then(r=>r.text()).then(t=>Math.round(t.length/1024))`);
  out.dom_nodes_inventory=await (async()=>{await time(`document.querySelector('[data-action="nav"][data-page="inventory"]').click()`);return c.evaluate('document.querySelectorAll("*").length');})();
  out.js_errors=c.errors.length;
  if(process.argv.includes('--profile')){
    await c.send('Profiler.enable');await c.send('Profiler.start');
    for(const p of ['inventory','sales','reports','dashboard','pos','cash','employees'])await time(`document.querySelector('[data-action="nav"][data-page="${p}"]').click()`);
    const {profile}=await c.send('Profiler.stop');
    const self=new Map(),byId=new Map(profile.nodes.map(n=>[n.id,n]));profile.samples.forEach((id,i)=>{const n=byId.get(id);const k=`${n.callFrame.functionName||'(anon)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber+1}`;self.set(k,(self.get(k)||0)+(profile.timeDeltas[i]||0));});
    out.profile_top=[...self].sort((a,b)=>b[1]-a[1]).slice(0,10).map(([k,v])=>`${(v/1000).toFixed(0)}ms ${k}`);
  }
}finally{c.close();srv.kill();}
console.log(JSON.stringify(out,null,1));

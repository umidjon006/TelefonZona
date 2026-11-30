// Scale test: one year of a small shop, built through the real commands, then timed.
import {createEmptyState} from '/home/umidjon/TelefonZona/src/model.js';
import {prepareState,businessReport,accountBalances} from '/home/umidjon/TelefonZona/src/business.js';
import {runCommand} from '/home/umidjon/TelefonZona/src/commands.js';
import {openDatabase} from '/home/umidjon/TelefonZona/server/db.js';
import {Store} from '/home/umidjon/TelefonZona/server/store.js';
import {viewFor} from '/home/umidjon/TelefonZona/server/view.js';
import {readBackup,SERVER_LIMITS} from '/home/umidjon/TelefonZona/src/backup.js';
const PRODUCTS=+process.argv[2]||600,SALES=+process.argv[3]||15000;
const t=()=>performance.now();const out=(k,v)=>console.log(k.padEnd(48),v);
let s=prepareState(createEmptyState());let a=t();
const ids=[];
for(let i=0;i<PRODUCTS;i++){const p=runCommand(s,'product.register',{data:{name:'Mahsulot '+i,variant:'Variant '+i,note:'kirim',account:'cash',owner:['aziz','sardor','jasur'][i%3],category:'Kabellar',brand:'other',qty:100000,cost:10000,price:20000,minPrice:15000,min:2}},'aziz');ids.push(p.id);}
out('build products (ms)',(t()-a).toFixed(0));a=t();
const step=[];
for(let i=0;i<SALES;i++){const b=t();runCommand(s,'sale.record',{cart:[{productId:ids[i%ids.length],qty:1,price:18000}],received:18000,data:{payment:'Naqd'}},['aziz','sardor','jasur'][i%3]);if(i%3000===0)step.push(`${i}:${(t()-b).toFixed(2)}ms`);}
out('build sales in memory (ms)',(t()-a).toFixed(0));out('in-memory sale.record cost as data grows',step.join(' '));
const json=JSON.stringify(s);(await import('node:fs')).writeFileSync('/tmp/claude-1000/audit/state.json',json);out('state JSON size (MB)',(json.length/1048576).toFixed(2));
a=t();readBackup(json,SERVER_LIMITS);out('readBackup validation of whole state (ms)',(t()-a).toFixed(0));
a=t();businessReport(structuredClone(s),{period:'all'});out('businessReport all-time (ms)',(t()-a).toFixed(0));
a=t();accountBalances(structuredClone(s));out('accountBalances (ms)',(t()-a).toFixed(0));
const db=openDatabase(':memory:');const store=new Store(db);
db.prepare('UPDATE app_state SET json=?,version=1').run(json);
const lat=[];for(let i=0;i<5;i++){const b=t();store.execute({actor:'sardor',command:'sale.record',args:{cart:[{productId:ids[0],qty:1,price:18000}],received:18000,data:{payment:'Naqd'}},opId:'perf-op-'+String(i).padStart(4,'0')});lat.push((t()-b).toFixed(0));}
out('Store.execute one sale at this size (ms x5)',lat.join(', '));out('saved state after first write (MB)',(db.prepare('SELECT length(json) n FROM app_state').get().n/1048576).toFixed(2));
a=t();const {state}=store.read();out('store.read parse (ms)',(t()-a).toFixed(0));
a=t();const boss=JSON.stringify(viewFor(state,'aziz',1));out('boss /api/state body (MB) / build ms',(boss.length/1048576).toFixed(2)+' / '+(t()-a).toFixed(0));out('boss /api/state gzipped (MB)',((await import('node:zlib')).gzipSync(boss).length/1048576).toFixed(2));
a=t();const staff=JSON.stringify(viewFor(state,'sardor',1));out('seller /api/state body (MB) / build ms',(staff.length/1048576).toFixed(2)+' / '+(t()-a).toFixed(0));
out('heap used (MB)',(process.memoryUsage().heapUsed/1048576).toFixed(0));

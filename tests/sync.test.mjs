// Phones receive only the records that changed. This proves that, after every kind of action,
// a phone that applies those changes holds exactly what a full download would give it.
import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareState} from '../src/business.js';
import {applyDelta} from '../src/sync.js';
import {indexState,diffState} from '../server/delta.js';
import {boot,PRODUCT} from './server-helpers.mjs';

const tidy=view=>{const s=prepareState(structuredClone(view));delete s.serverVersion;return s;};

test('delta: appends, prepends, edits and removals are recognised; anything else is sent whole',()=>{
  const base={items:[{id:'a',n:1},{id:'b',n:2}],log:[{id:'x'}],name:'Do‘kon'};
  const step=next=>diffState(indexState(base),next).delta;
  assert.deepEqual(step({...base,items:[...base.items,{id:'c',n:3}]}).items,{a:['c'],c:[],r:[],w:'end'});
  assert.deepEqual(step({...base,log:[{id:'y'},{id:'x'}]}).log,{a:['y'],c:[],r:[],w:'start'});
  assert.deepEqual(step({...base,items:[{id:'a',n:9},{id:'b',n:2}]}).items,{a:[],c:['a'],r:[],w:'end'});
  assert.deepEqual(step({...base,items:[{id:'b',n:2}]}).items,{a:[],c:[],r:['a'],w:'end'});
  assert.deepEqual(step({...base,items:[{id:'b',n:2},{id:'a',n:1}]}).items,{replace:true},'a reorder is sent whole');
  assert.deepEqual(step({...base,items:[{id:'a',n:1},{id:'c',n:3},{id:'b',n:2}]}).items,{replace:true},'an insert in the middle is sent whole');
  assert.deepEqual(step({...base,name:'Yangi'}).name,{replace:true});
  assert.deepEqual(step(base),{});
  // applying the same delta to the old copy gives the new one
  const next={...base,items:[{id:'a',n:9},{id:'c',n:3}],log:[{id:'y'},{id:'x'}]};
  const delta=step(next);
  assert.deepEqual(applyDelta(base,{steps:[delta],records:{items:[{id:'a',n:9},{id:'c',n:3}],log:[{id:'y'}]}}),{...next});
  assert.equal(applyDelta(base,{steps:[{items:{replace:true}}]}),null,'a replace without its value is refused');
});

test('after every kind of action, each phone’s copy equals a full download (boss and seller)',async()=>{
  const ctx=await boot();
  try{
    const boss=await ctx.signIn('aziz'),seller=await ctx.signIn('sardor'),other=await ctx.signIn('jasur');
    const phones=[{name:'Otabek',client:boss},{name:'Boybek',client:seller},{name:'Asilbek',client:other}];
    for(const phone of phones){const r=(await phone.client.get('/api/state')).json;phone.version=r.version;phone.state=tidy(r.view);}
    let deltas=0,fulls=0;
    const sync=async label=>{
      for(const phone of phones){
        const r=(await phone.client.get('/api/state?since='+phone.version)).json;
        if(r.unchanged)continue;
        if(r.delta){
          assert.equal(r.since,phone.version,label);
          const next=applyDelta(phone.state,r.delta);
          if(next){phone.state=tidy(next);deltas++;}
          else{phone.state=tidy((await phone.client.get('/api/state')).json.view);fulls++;}
        }else{phone.state=tidy(r.view);fulls++;}
        phone.version=r.version;
        const full=(await phone.client.get('/api/state')).json;
        assert.equal(full.version,phone.version,label);
        assert.deepEqual(phone.state,tidy(full.view),`${phone.name} after ${label}`);
      }
    };
    const run=async(client,command,args,label=command)=>{const r=await client.command(command,args);assert.equal(r.status,200,`${label}: ${r.text}`);await sync(label);return r.json.result;};
    const p1=await run(boss,'product.register',{data:{...PRODUCT,account:'cash'}});
    const p2=await run(seller,'product.register',{data:{...PRODUCT,account:'cash',name:'Boybek kabeli',owner:'sardor'}});
    await run(boss,'product.groups',{data:{brand:'apple',model:'iPhone 15 Pro',audience:'men',material:'Karbon',owner:'jasur',min:3,note:'kirim',account:'cash',rows:[{quality:'standard',qty:8,cost:25000,minPrice:35000,price:45000}]}});
    const sale=await run(seller,'sale.record',{cart:[{productId:p1.id,qty:2,price:28000}],received:56000,data:{payment:'Naqd'}});
    await run(other,'sale.record',{cart:[{productId:p2.id,qty:1,price:26000}],received:10000,data:{payment:'Naqd',customer:'Ali',phone:'+998901234567',due:'2031-01-01',note:'Nasiya'}},'credit sale');
    const debtId=(await boss.get('/api/state')).json.view.debts[0].id;
    await run(seller,'debt.repay',{id:debtId,amount:6000,note:'qisman'});
    await run(boss,'sale.return',{id:sale.id,note:'Mijoz qaytardi'});
    await run(seller,'flow.record',{data:{kind:'expense',category:'Transport',account:'cash',amount:15000,note:'Yetkazish'}});
    await run(boss,'stock.purchase',{id:p1.id,qty:3,cost:21000});
    await run(boss,'product.price',{id:p1.id,price:32000,minPrice:26000});
    await run(boss,'service.save',{data:{title:'Ekran almashtirish',worker:'jasur',profit:120000,note:'Sof foyda'}});
    const intake=await run(boss,'intake.create',{data:{worker:'jasur',note:'Yuk',lines:[{productId:p1.id,label:'Sinov kabel',qty:5}]}});
    await run(boss,'intake.reassign',{id:intake.id,worker:'sardor'},'task handed to another worker');
    await run(seller,'intake.receive',{intakeId:intake.id,lineId:intake.lines[0].id,mode:'purchase',data:{qty:2,cost:20000}});
    await run(boss,'catalog.add',{kind:'brands',name:'Baseus'},'settings change');
    await run(boss,'product.archive',{id:p2.id,note:'Sotilmaydi'});
    await run(boss,'closing.close',{data:{actual:100000,float:50000,handover:false,note:'Kun yakuni'}});
    // several saves before a phone looks again
    for(let i=0;i<3;i++)await boss.command('sale.record',{cart:[{productId:p1.id,qty:1,price:30000}],received:30000,data:{payment:'Naqd'}});
    await sync('three sales between two polls');
    assert.ok(deltas>=30,`most catch-ups were deltas (${deltas} deltas, ${fulls} full)`);
    // the answer to a command carries the change for the person who made it
    const before=(await seller.get('/api/state')).json;
    const r=await seller.post('/api/commands',{command:'sale.record',args:{cart:[{productId:p1.id,qty:1,price:30000}],received:30000,data:{payment:'Naqd'}},opId:'sync-test-0001',since:before.version});
    assert.ok(r.json.delta,'a command answer is a delta');
    assert.ok(r.text.length<before.text?.length||r.text.length<20000,'and much smaller than the whole shop');
    assert.deepEqual(tidy(applyDelta(tidy(before.view),r.json.delta)),tidy((await seller.get('/api/state')).json.view));
  }finally{await ctx.close();}
});

test('after a restart (or a restore) phones get the whole state, never a partial one',async()=>{
  const ctx=await boot();
  try{
    const boss=await ctx.signIn('aziz');
    const v=(await boss.get('/api/state')).json.version;
    await boss.command('product.register',{data:{...PRODUCT,account:'cash'}});
    ctx.store.changes=[];   // what a restart leaves behind
    const r=(await boss.get('/api/state?since='+v)).json;
    assert.ok(r.view&&!r.delta);
  }finally{await ctx.close();}
});

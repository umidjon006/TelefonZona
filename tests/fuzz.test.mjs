// Thousands of random but realistic actions by all three people, through the same Store the
// server uses. Any action the rules accept must leave consistent books (the store's own backup
// check), and no action may crash with a programming error. Seeds make every failure repeatable.
import test from 'node:test';
import assert from 'node:assert/strict';
import {openDatabase} from '../server/db.js';
import {Store} from '../server/store.js';
import {CommandError} from '../server/commands.js';
import {stock} from '../src/model.js';
import {localDate} from '../src/business.js';

const PEOPLE=['aziz','sardor','jasur'];
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

function generators(r){
  const pick=list=>list[Math.floor(r()*list.length)];
  const int=(a,b)=>a+Math.floor(r()*(b-a+1));
  const today=localDate(),future=`${Number(today.slice(0,4))+1}${today.slice(4)}`;
  const live=s=>s.products.filter(p=>!p.archivedAt);
  const inStock=s=>live(s).filter(p=>stock(p)>0);
  const priceOf=p=>r()<0.85?int(p.minPrice??p.price,p.price):int(1,p.price*2);
  const credit=()=>({customer:pick(['Ali','Vali','Karim']),phone:'+99890'+int(1000000,9999999),due:r()<0.8?future:today,note:'Nasiya'});
  return {
    'product.register':s=>({data:{name:pick(['Kabel','Adapter','Shisha','Quloqchin'])+' '+int(1,40),variant:pick(['1 metr','A55','S24','iPhone 15']),note:'kirim',owner:pick(PEOPLE),category:pick(['Kabellar','Quvvatlagichlar','Himoya oynalari']),brand:pick(['other','samsung','apple']),qty:int(1,20),cost:int(1000,30000),price:int(30000,60000),minPrice:int(20000,30000),min:int(0,5)}}),
    'product.groups':s=>({data:{brand:pick(['samsung','apple']),model:pick(['S23 Ultra','A55','iPhone 15 Pro']),audience:pick(['men','women']),material:pick(['Karbon','Silikon']),owner:pick(PEOPLE),min:int(0,5),note:'kirim',rows:[{quality:pick(['standard','premium']),qty:int(1,10),cost:int(10000,30000),minPrice:int(30000,40000),price:int(40000,60000)}]}}),
    'sale.record':s=>{const ps=inStock(s);if(!ps.length)return null;const p=pick(ps),qty=int(1,Math.min(3,stock(p))),price=priceOf(p),total=qty*price,full=r()<0.75;
      return {cart:[{productId:p.id,qty,price}],received:full?total:int(0,total),data:{payment:pick(['Naqd','Karta','O‘tkazma']),...(full?{note:r()<0.5?'':'Chegirma'}:credit())}};},
    'sale.return':s=>{const sale=pick(s.sales.filter(x=>!x.returned));return sale?{id:sale.id,note:'Qaytdi'}:null;},
    'sale.delete':s=>{const sale=pick(s.sales.filter(x=>!x.returned));return sale?{id:sale.id,note:'Xato'}:null;},
    'sale.correct':s=>{const sale=pick(s.sales.filter(x=>!x.returned));if(!sale)return null;const p=s.products.find(x=>x.id===sale.items[0].productId);if(!p)return null;const qty=int(1,Math.max(1,sale.items[0].qty)),price=priceOf(p),total=qty*price,full=r()<0.7;
      return {id:sale.id,data:{items:[{productId:p.id,qty,price}],received:full?total:int(0,total),payment:'Naqd',note:'Tuzatish',...(full?{}:credit())}};},
    'debt.repay':s=>{const d=pick(s.debts.filter(x=>x.balance>0));return d?{id:d.id,amount:r()<0.8?int(1,d.balance):d.balance+int(1,1000),note:'tolov'}:null;},
    'debt.openingAdd':s=>({data:{customer:'Eski '+int(1,9),phone:'+99891'+int(1000000,9999999),amount:int(1000,200000),due:future,note:'eski qarz'}}),
    'debt.update':s=>{const d=pick(s.debts);return d?{id:d.id,data:{customer:d.customer,phone:d.phone,due:future,note:'yangilandi',...(r()<0.5?{amount:int(1000,300000)}:{})}}:null;},
    'debt.openingDelete':s=>{const d=pick(s.debts.filter(x=>x.opening));return d?{id:d.id,note:'xato'}:null;},
    'flow.record':s=>{const kind=pick(['expense','income','contribution','withdrawal','reimbursement']);return {data:{kind,account:'cash',amount:int(1000,90000),note:'harakat',...(kind==='expense'?{category:pick(['Transport','Elektr','Boshqa'])}:{}),...(kind==='reimbursement'?{person:pick(['sardor','jasur'])}:{})}};},
    'movement.reverse':s=>{const m=pick(s.movements.filter(x=>!x.voidedBy&&x.kind!=='reversal'));return m?{id:m.id,note:'xato'}:null;},
    'movement.correct':s=>{const m=pick(s.movements.filter(x=>!x.voidedBy&&x.kind!=='reversal'));return m?{id:m.id,data:{amount:int(1,90000),account:'cash',note:'tuzatildi'}}:null;},
    'opening.set':s=>({accounts:{cash:int(0,2000000)},payables:{jasur:int(0,50000),sardor:int(0,50000)},note:'boshlangich'}),
    'closing.close':s=>{const a=int(0,500000);return {data:{actual:a,float:int(0,a),handover:r()<0.5,note:'kun'}};},
    'closing.update':s=>{const c=pick(s.closings.filter(x=>!x.cancelledAt));if(!c)return null;const a=int(0,500000);return {id:c.id,data:{actual:a,float:int(0,a),handover:r()<0.5,note:'tuzatildi'},remove:r()<0.3};},
    'rent.set':s=>({month:localDate().slice(0,7),amount:int(100000,3000000),note:'ijara'}),
    'rent.pay':s=>{const x=pick(s.rents.filter(y=>!y.cancelledAt&&y.amount>(y.paid||0)));return x?{id:x.id,amount:int(1,x.amount-(x.paid||0)),account:pick(['cash','personal']),note:'tolov'}:null;},
    'rent.delete':s=>{const x=pick(s.rents.filter(y=>!y.cancelledAt));return x?{id:x.id,note:'xato'}:null;},
    'product.update':s=>{const p=pick(live(s));return p?{id:p.id,data:{name:p.name,variant:p.variant||'v',brand:p.brand,category:p.category,quality:p.quality||'',owner:pick(PEOPLE),min:int(0,9),minPrice:p.minPrice??p.price,price:p.price,...(p.grouped?{model:p.model,audience:p.audience,material:p.material}:{})}}:null;},
    'product.archive':s=>{const p=pick(s.products);return p?{id:p.id,archive:!p.archivedAt,note:'arxiv'}:null;},
    'product.price':s=>{const p=pick(live(s));if(!p)return null;const price=int(20000,80000);return {id:p.id,price,minPrice:int(1,price)};},
    'product.limit':s=>{const p=pick(live(s));return p?{id:p.id,min:int(0,20)}:null;},
    'stock.purchase':s=>{const p=pick(live(s));return p?{id:p.id,qty:int(1,10),cost:int(1000,40000)}:null;},
    'stock.updatePurchase':s=>{const x=pick(s.purchases.filter(y=>!y.deletedAt));return x?{id:x.id,data:{qty:int(1,20),cost:int(1000,40000),note:'tuzatish'},remove:r()<0.3}:null;},
    'stock.dispose':s=>{const p=pick(inStock(s));return p?{id:p.id,qty:int(1,stock(p)),note:'singan'}:null;},
    'defect.update':s=>{const d=pick(s.defects.filter(x=>!x.cancelledAt));return d?{id:d.id,data:{qty:int(1,3),note:'tuzatish'},remove:r()<0.4}:null;},
    'service.save':s=>({data:{title:'Xizmat',worker:pick(PEOPLE),profit:int(1000,90000),note:'sof foyda'}}),
    'service.delete':s=>{const x=pick(s.services.filter(y=>!y.cancelledAt));return x?{id:x.id,note:'xato'}:null;},
    'intake.create':s=>{const p=pick(live(s));return {data:{worker:pick(['sardor','jasur']),note:'yuk',lines:[p&&r()<0.6?{productId:p.id,label:p.name,qty:int(1,6)}:{label:'Yangi tovar',qty:int(1,6)}]}};},
    'intake.receive':s=>{const i=pick(s.intakes.filter(x=>x.status==='open'));if(!i)return null;const line=i.lines.find(l=>(l.doneQty||0)<l.qty);if(!line)return null;
      return line.productId?{intakeId:i.id,lineId:line.id,mode:'purchase',data:{qty:int(1,line.qty-(line.doneQty||0)),cost:int(1000,30000)}}:{intakeId:i.id,lineId:line.id,mode:'product',data:{name:'Yangi '+int(1,99),variant:'v',note:'qabul',owner:pick(PEOPLE),category:'Kabellar',brand:'other',qty:int(1,line.qty-(line.doneQty||0)),cost:int(1000,20000),price:40000,minPrice:30000,min:1}};},
    'intake.reassign':s=>{const i=pick(s.intakes.filter(x=>x.status==='open'));return i?{id:i.id,worker:i.worker==='sardor'?'jasur':'sardor'}:null;},
    'intake.cancel':s=>{const i=pick(s.intakes.filter(x=>x.status==='open'));return i?{id:i.id,note:'kelmadi'}:null;},
    'staff.permissions':s=>({person:pick(['sardor','jasur']),name:pick(['Boybek','Asilbek']),permissions:{credit:r()<0.8,priceException:r()<0.8,returns:r()<0.9}}),
  };
}
const actorsFor=command=>['debt.openingAdd','debt.openingDelete','opening.set','closing.close','closing.update','rent.set','rent.delete','product.archive','stock.updatePurchase','defect.update','intake.create','intake.reassign','intake.cancel','staff.permissions'].includes(command)?['aziz']:PEOPLE;

// npm test runs a short pass; FUZZ_SEEDS=20 FUZZ_OPS=3000 npm test digs deeper.
const SEEDS=Number(process.env.FUZZ_SEEDS||3),OPS=Number(process.env.FUZZ_OPS||500),FIRST=Number(process.env.FUZZ_FIRST||1);
for(let seed=FIRST;seed<FIRST+SEEDS;seed++){
  test(`fuzz seed ${seed}: ${OPS} random actions keep the books consistent and never crash`,()=>{
    const r=rng(seed),gen=generators(r),names=Object.keys(gen);
    let warning='';const db=openDatabase(':memory:'),store=new Store(db,{onWarning:message=>{warning=message;}});
    const bugs=[],done={},refused={};
    for(let i=0;i<OPS;i++){
      const name=i<20?(i%2?'product.groups':'product.register'):names[Math.floor(r()*names.length)];
      const {state}=store.read();const args=gen[name](state);if(!args)continue;
      const actors=actorsFor(name),actor=actors[Math.floor(r()*actors.length)];
      try{store.execute({actor,command:name,args});done[name]=(done[name]||0)+1;}
      catch(error){
        const programming=error instanceof TypeError||error instanceof ReferenceError||error instanceof RangeError||error instanceof SyntaxError;
        if(programming||(error instanceof CommandError&&error.status===409))bugs.push(`#${i} ${actor} ${name} ${JSON.stringify(args).slice(0,300)} => ${error.constructor.name}: ${error.message} ${error.status===409?'['+warning+']':''}${name.startsWith('movement.')?' | movement '+JSON.stringify(state.movements.find(m=>m.id===args.id)).slice(0,300):''}`);
        else refused[name]=(refused[name]||0)+1;
      }
      const s=store.read().state;
      const badLot=s.products.flatMap(p=>p.lots).find(l=>!Number.isSafeInteger(l.qty)||l.qty<0);
      if(badLot){bugs.push(`#${i} after ${name}: bad lot ${JSON.stringify(badLot)}`);break;}
    }
    assert.deepEqual(bugs,[],bugs.join('\n'));
    // the mix really exercised the shop
    for(const name of ['sale.record','sale.return','debt.repay','flow.record','stock.purchase','intake.receive'])assert.ok(done[name]>0,`${name} ran (done ${JSON.stringify(done)})`);
    db.close();
  });
}

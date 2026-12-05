// The first, simple money formulas of the app. The app itself now uses businessReport and
// accountBalances (src/business.js); these stay only as an independent check in tests.
import {saleTotal} from '../src/model.js';
export function saleDiscount(s){return s.items.reduce((sum,item)=>sum+Math.max(0,(item.listPrice??item.price)-item.price)*item.qty,0)}
export function metrics(s,{from='2000-01-01',to='9999-12-31',owner='all',seller='all'}={}){
const sales=s.sales.filter(x=>!x.returned&&x.date>=from&&x.date<=to&&(seller==='all'||x.seller===seller));
const lines=sales.flatMap(x=>x.items.filter(i=>owner==='all'||i.owner===owner));
// Pay is agreed outside the app. Legacy demo commissions are not deducted.
const revenue=lines.reduce((a,i)=>a+i.qty*i.price,0),cogs=lines.reduce((a,i)=>a+i.cost,0),commission=0;
const expenses=s.expenses.filter(x=>x.date>=from&&x.date<=to&&(owner==='all'||x.owner===owner)).reduce((a,e)=>a+e.amount,0);
return {revenue,cogs,gross:revenue-cogs,commission,expenses,net:revenue-cogs-commission-expenses,units:lines.reduce((a,i)=>a+i.qty,0),count:sales.filter(x=>x.items.some(i=>owner==='all'||i.owner===owner)).length};
}
export function expectedCash(s){return s.settings.openingCash+s.sales.filter(x=>!x.returned&&x.payment==='Naqd').reduce((a,x)=>a+saleTotal(x),0)-s.expenses.filter(x=>x.payment==='Naqd').reduce((a,x)=>a+x.amount,0)-s.purchases.filter(x=>x.payment==='Naqd').reduce((a,x)=>a+x.qty*x.cost,0)-s.payouts.filter(x=>x.payment==='Naqd').reduce((a,x)=>a+x.amount,0);}

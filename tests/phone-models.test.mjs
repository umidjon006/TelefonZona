import test from 'node:test';
import assert from 'node:assert/strict';
import {PHONE_MODELS,modelsFor} from '../src/phone-models.js';
import {BRANDS,normalizeSearch} from '../src/catalog.js';
import {boot} from './server-helpers.mjs';
import {connectAs,tool} from './mcp-helpers.mjs';

test('the ready list covers Samsung S10 to S26 Ultra and the other brands, without repeats',()=>{
  const samsung=PHONE_MODELS.samsung;
  for(const m of ['S10','S10+','S20 Ultra','S21 FE','S22 Ultra','S23U'.replace('U',' Ultra'),'S24 FE','S25 Edge','S26 Ultra','Note 20 Ultra','Z Fold7','A55','A17'])assert.ok(samsung.includes(m),m);
  for(const m of ['iPhone 12 mini','iPhone 15 Pro Max','iPhone 16e','iPhone Air','iPhone 17 Pro Max'])assert.ok(PHONE_MODELS.apple.includes(m),m);
  for(const m of ['Redmi Note 13 Pro','POCO X6 Pro','Xiaomi 14T'])assert.ok(PHONE_MODELS.xiaomi.includes(m),m);
  const ids=BRANDS.map(b=>b.id);
  for(const [brand,list] of Object.entries(PHONE_MODELS)){
    assert.ok(ids.includes(brand),'brand exists in the catalog: '+brand);
    assert.ok(list.length>10,brand);
    const keys=list.map(normalizeSearch);
    assert.equal(new Set(keys).size,keys.length,'no two names of '+brand+' fall into the same group');
    assert.ok(list.every(m=>m===m.trim()&&!/\s{2}/.test(m)&&m.length<=60),brand);
  }
  assert.deepEqual(modelsFor('samsung'),samsung);
  assert.ok(modelsFor('jbl').includes('S26 Ultra'),'a brand without its own list still gets suggestions');
});

test('a picked name and the shop’s short form land in the same group',()=>{
  for(const [full,short] of [['S23 Ultra','S23U'],['S24+','S24 Plus'],['iPhone 15 Pro Max','iPhone 15PM'],['Redmi Note 13 Pro','Redmi Note 13P']])
    assert.equal(normalizeSearch(full),normalizeSearch(short),full);
});

test('the module is served to phones and Claude can read the list (read-only, filtered)',async()=>{
  const ctx=await boot();
  try{
    const js=await fetch(ctx.base+'/src/phone-models.js');
    assert.equal(js.status,200);assert.match(await js.text(),/S26 Ultra/);
    const token=(await connectAs(ctx,'sardor')).token;
    const s23=(await tool(ctx,token,'list_phone_models',{brand:'samsung',query:'s23u'})).data;
    assert.deepEqual(s23.models,[{brand:'samsung',model:'S23 Ultra'}]);
    const all=(await tool(ctx,token,'list_phone_models',{})).data;
    assert.ok(all.count>300&&all.models.length===200&&all.note);
    assert.equal((await tool(ctx,token,'list_phone_models',{brand:'nokia'})).isError,true);
  }finally{await ctx.close();}
});

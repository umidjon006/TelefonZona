import test from 'node:test';
import assert from 'node:assert/strict';
import {createEmptyState} from '../src/model.js';
import {prepareState} from '../src/business.js';
import {runCommand} from '../src/commands.js';
import {catalog} from '../src/admin.js';
import {can} from '../src/access.js';
import {boot} from './server-helpers.mjs';
import {connectAs,tool} from './mcp-helpers.mjs';

const fresh=()=>prepareState(createEmptyState());
const allow=(s,person,on=true)=>runCommand(s,'staff.permissions',{person,name:person==='sardor'?'Boybek':'Asilbek',permissions:{catalog:on}},'aziz');

test('a seller adds brands and types only after Otabek allows it, and never renames or removes',()=>{
  const s=fresh();
  assert.equal(can(s,'sardor','catalog'),false,'off until Otabek switches it on');
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'brands',name:'Baseus'},'sardor'),/Otabek ruxsati kerak/);
  allow(s,'sardor');
  const brand=runCommand(s,'catalog.add',{kind:'brands',name:'Baseus'},'sardor');
  runCommand(s,'catalog.add',{kind:'categories',name:'Powerbanklar'},'sardor');
  runCommand(s,'catalog.add',{kind:'materials',name:'Magnitli'},'sardor');
  assert.ok(catalog(s).brands.some(b=>b.id===brand.id&&b.name==='Baseus'));
  assert.ok(catalog(s).categories.includes('Powerbanklar')&&catalog(s).materials.includes('Magnitli'));
  assert.equal(s.audit.find(e=>/Magnitli/.test(e.text)).actor,'sardor','the history shows who added it');
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'qualities',name:'Original'},'sardor'),/faqat Otabek/);
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'brands',name:'  baseus '},'sardor'),/allaqachon bor/);
  assert.throws(()=>runCommand(s,'catalog.change',{kind:'brands',value:brand.id,name:'Baseus Pro'},'sardor'),/faqat Otabek/);
  assert.throws(()=>runCommand(s,'catalog.remove',{kind:'categories',value:'Powerbanklar',replacement:'Kabellar'},'sardor'),/faqat Otabek/);
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'brands',name:'Ugreen'},'jasur'),/Otabek ruxsati kerak/,'only the allowed seller');
  runCommand(s,'catalog.remove',{kind:'brands',value:brand.id,replacement:'other'},'aziz');
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'brands',name:'Baseus'},'sardor'),/olib tashlanganlar/,'a removed brand is not quietly duplicated');
  allow(s,'sardor',false);
  assert.throws(()=>runCommand(s,'catalog.add',{kind:'brands',name:'Hoco'},'sardor'),/Otabek ruxsati kerak/);
  runCommand(s,'catalog.add',{kind:'qualities',name:'Original'},'aziz');
});

test('through Claude an allowed seller can add, but not rename or remove',async()=>{
  const ctx=await boot();
  try{
    const seller=(await connectAs(ctx,'sardor',{write:true})).token;
    const first=await tool(ctx,seller,'prepare_catalog_change',{kind:'brands',action:'add',name:'Baseus'});
    assert.equal(first.isError,true);assert.match(first.text,/Otabek ruxsati kerak/);
    ctx.store.execute({actor:'aziz',command:'staff.permissions',args:{person:'sardor',name:'Boybek',permissions:{catalog:true}}});
    const prepared=await tool(ctx,seller,'prepare_catalog_change',{kind:'brands',action:'add',name:'Baseus'});
    assert.equal(prepared.isError,false,prepared.text);
    const done=await tool(ctx,seller,'commit_change',{proposal_id:prepared.data.proposal_id,user_confirmed:true});
    assert.equal(done.isError,false,done.text);
    assert.ok(catalog(ctx.store.read().state).brands.some(b=>b.name==='Baseus'));
    const boss=(await connectAs(ctx,'aziz',{write:true})).token,q=await tool(ctx,boss,'prepare_catalog_change',{kind:'qualities',action:'add',name:'Original'});
    assert.equal((await tool(ctx,boss,'commit_change',{proposal_id:q.data.proposal_id,user_confirmed:true})).isError,false,'a new quality group is saved through Claude too');
    const rename=await tool(ctx,seller,'prepare_catalog_change',{kind:'categories',action:'rename',value:'Kabellar',new_name:'Kabel'});
    assert.equal(rename.isError,true);
  }finally{await ctx.close();}
});

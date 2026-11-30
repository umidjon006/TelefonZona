import {requirePermission} from './access.js';
import {catalog} from './admin.js';
import { CASH_ACCOUNT, OWNERS, uid, purchase, log, stockLimit } from './model.js';
import { normalizeSearch, qualityName } from './catalog.js';
import { AUDIENCES } from './business.js';


function validInteger(value, max) {
  return Number.isSafeInteger(value) && value > 0 && value <= max;
}

// The same product must never exist twice: these two finders define "the same" for plain
// products and for case groups, and are shared by every way of entering stock.
const plainIdentity=item=>[item.brand,item.category,item.owner,normalizeSearch(item.name+' '+item.variant)].join('|');
export function findPlainTwin(products,{brand,category,owner,name,variant}){
  const key=plainIdentity({brand,category,owner,name:String(name).trim(),variant:String(variant).trim()});
  return products.find(item=>!item.archivedAt&&!item.grouped&&plainIdentity(item)===key)||null;
}
export function caseGroupMatches(state,products,{brand,model,quality,owner,audience='',material=''}){
  const brandKey=normalizeSearch(catalog(state).brands.find(item=>item.id===brand)?.name||'');
  const modelKey=value=>{
    const key=normalizeSearch(value);
    return key.startsWith(brandKey)?key.slice(brandKey.length):key;
  };
  return products.filter(product=>!product.archivedAt && product.grouped===true && product.brand===brand
    && modelKey(product.model)===modelKey(model) && product.quality===quality
    && product.owner===owner && (product.audience||'')===(audience||'')
    && (product.material||'')===(material||'') && product.category===(state.settings.caseCategory||'G‘iloflar'));
}

export function registerProduct(state,data,actor){
  requirePermission(state,actor,'products');requirePermission(state,actor,'stock');
  const name=String(data.name||'').trim(),variant=String(data.variant||'').trim(),note=String(data.note||'').trim(),config=catalog(state);
  // One clear message per field, in the order the form shows them.
  const checks=[
    [!name||name.length>60,'Mahsulot nomini 1–60 belgida yozing.'],
    [!variant||variant.length>90,'Model / xususiyatini 1–90 belgida yozing.'],
    [!config.brands.some(b=>b.id===data.brand),'Brendni ro‘yxatdan tanlang.'],
    [!config.categories.includes(data.category),'Kategoriyani ro‘yxatdan tanlang.'],
    [data.quality&&!config.qualities.some(q=>q.id===data.quality),'Sifatni ro‘yxatdan tanlang.'],
    [!OWNERS.some(o=>o.id===data.owner),'Mahsulot egasini tanlang.'],
    [!validInteger(data.qty,100000),'Boshlang‘ich sonini 1 dan 100 000 gacha butun son bilan kiriting.'],
    [!validInteger(data.cost,1e9),'Bir dona tannarxini butun so‘mda (1 so‘mdan) kiriting.'],
    [!validInteger(data.price,1e9),'Yuqori narxni butun so‘mda (1 so‘mdan) kiriting.'],
    [!Number.isSafeInteger(data.minPrice)||data.minPrice<0,'Eng kam narxni butun so‘mda kiriting.'],
    [data.minPrice>data.price,'Eng kam narx yuqori narxdan katta bo‘lmasin.'],
    [!Number.isSafeInteger(data.min)||data.min<0||data.min>100000,'Kam qoldiq eslatmasini 0 dan 100 000 gacha kiriting.'],
    [!note||note.length>500,'Kirim izohini yozing (500 belgigacha).'],
    [data.account!==CASH_ACCOUNT,'Pul hisobi noto‘g‘ri.'],
  ];
  const problem=checks.find(([bad])=>bad);
  if(problem)throw Error(problem[1]);
  const draft=structuredClone(state);let suffix=1001+draft.products.length;
  const twin=findPlainTwin(draft.products,{brand:data.brand,category:data.category,owner:data.owner,name,variant});
  if(twin)throw Error(`Bu mahsulot ro‘yxatda bor (${twin.sku}). Qayta yaratmang, mavjud mahsulotga kirim qo‘shing.`);
  while(draft.products.some(p=>p.sku==='TZ-'+suffix))suffix++;
  const product={id:uid(),sku:'TZ-'+suffix,name,variant,brand:data.brand,category:data.category,quality:data.quality||'',qualityLabel:qualityName(data.quality,state),
    owner:data.owner,price:data.price,minPrice:data.minPrice,min:data.min,lots:[],createdBy:actor,createdAt:new Date().toISOString()};
  draft.products.push(product);purchase(draft,product.id,data.qty,data.cost,'Naqd',actor);
  Object.assign(draft.purchases.at(-1),{account:data.account,note});
  Object.assign(state,{products:draft.products,purchases:draft.purchases,audit:draft.audit});return product;
}

export function setCatalogPrice(state, productId, price, actor, minPrice=price) {
  requirePermission(state,actor,'prices');
  const product = state.products.find(product=>product.id===productId);
  if (!product || !validInteger(price, 1e9) || !Number.isSafeInteger(minPrice) || minPrice<0 || minPrice>price) throw Error('Narx oralig‘ini tekshiring: eng kam narx yuqori narxdan oshmasin.');
  const previous = product.price;
  product.price=price;
  product.minPrice=minPrice;
  log(state,actor,`${product.sku} · tavsiya narxi ${previous} → ${price} so‘m`);
}

export function setLowStockLimit(state, productId, limit, actor) {
  requirePermission(state, actor, 'products');
  const product = state.products.find(item => item.id === productId);
  if (!product || !Number.isSafeInteger(limit) || limit < 0 || limit > 100000) {
    throw Error('Eslatma chegarasini 0 dan 100 000 gacha butun son bilan kiriting.');
  }
  const previous = stockLimit(product);
  product.min = limit;
  log(state, actor, `${product.sku} · kam qoldiq chegarasi ${previous} → ${limit} dona`);
}

// Each model, quality tier and owner has its own stock group. Designs and colors
// are pooled only when the shop owner explicitly uses this grouped-entry form.
export function registerCaseGroups(state, data, actor) {
  requirePermission(state,actor,'products');
  requirePermission(state,actor,'stock');
  if (data.min !== undefined && (!Number.isSafeInteger(data.min) || data.min < 0 || data.min > 100000)) {
    throw Error('Eslatma chegarasini 0 dan 100 000 gacha butun son bilan kiriting.');
  }
  // Blank values keep older grouped stock separate from explicitly classified stock.
  const audience=data.audience||'',material=data.material||'';
  if(audience&&!AUDIENCES.some(([id])=>id===audience)||material&&!catalog(state).materials.includes(material))throw Error('Kim uchun va g‘ilof turini tanlang.');
  const model = String(data.model || '').trim().replace(/\s+/g,' ');
  if (!model || model.length > 60 || !catalog(state).brands.some(brand=>brand.id===data.brand)
    || !OWNERS.some(owner=>owner.id===data.owner)
    || !['Naqd','Karta','O‘tkazma'].includes(data.payment)) {
    throw Error('Brend, model, mahsulot egasi va to‘lov turini tekshiring.');
  }
  if (!Array.isArray(data.rows) || !data.rows.length || data.rows.length > catalog(state).qualities.length) throw Error('Kamida bitta sifat guruhini kiriting.');
  const tiers = new Set();
  for (const row of data.rows) {
    if (!qualityName(row.quality,state) || tiers.has(row.quality) || !validInteger(row.qty,100000)
      || !validInteger(row.cost,1e9) || !validInteger(row.price,1e9)
      || row.minPrice!==undefined&&(!Number.isSafeInteger(row.minPrice)||row.minPrice<0||row.minPrice>row.price)) {
      throw Error('Har bir tanlangan guruh uchun soni, tannarxi va tavsiya narxi musbat butun son bo‘lsin.');
    }
    tiers.add(row.quality);
  }

  // Validate and apply all rows to a draft so an invalid row cannot leave a partial receipt.
  const draft = structuredClone(state);
  const result=[];
  for (const row of data.rows) {
    const matches=caseGroupMatches(state,draft.products,{brand:data.brand,model,quality:row.quality,owner:data.owner,audience,material});
    if (matches.length > 1) throw Error('Bu model va sifat guruhida takrorlangan yozuv bor. Avval ularni tekshiring.');
    let product=matches[0];
    if (!product) {
      let suffix=1001+draft.products.length;
      while (draft.products.some(item=>item.sku==='TZ-'+suffix)) suffix++;
      product={id:uid(),sku:'TZ-'+suffix,brand:data.brand,model,name:material?material+' g‘ilof':'G‘ilof',quality:row.quality,qualityLabel:qualityName(row.quality,state),audience,material,
        grouped:true,variant:model+' · turli rang va naqshlar',category:state.settings.caseCategory||'G‘iloflar',owner:data.owner,
        price:row.price,minPrice:row.minPrice??row.price,min:data.min??5,lots:[],createdBy:actor,createdAt:new Date().toISOString()};
      draft.products.push(product);
    } else if (product.price !== row.price || product.minPrice !== (row.minPrice??row.price)) {
      setCatalogPrice(draft,product.id,row.price,actor,row.minPrice??row.price);
    }
    purchase(draft,product.id,row.qty,row.cost,data.payment,actor);
    if(data.account) {
      if(data.account!==CASH_ACCOUNT)throw Error('Pul hisobini tanlang.');
      draft.purchases.at(-1).account=data.account;
    }
    result.push({id:product.id,quality:row.quality,qty:row.qty});
  }
  log(draft,actor,`${model} · ${data.rows.length} ta sifat guruhida g‘iloflar kiritildi`);
  state.products=draft.products;
  state.purchases=draft.purchases;
  state.audit=draft.audit;
  return result;
}

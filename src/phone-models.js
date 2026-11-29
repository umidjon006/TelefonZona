// Ready-made phone model names, offered as suggestions in the model field so staff pick
// instead of typing. Only a suggestion list: any other model can still be typed by hand,
// and nothing here changes saved products. Names follow the shop's own style (no "Galaxy"
// prefix); grouping compares names through normalizeSearch, so "S23 Ultra" and "S23U" match.
// Scope agreed with the shop: Samsung from S10 up to S26 Ultra, other brands from 2020 on.

const list=(prefix,items)=>items.map(item=>`${prefix}${item}`);
const tiers=(prefix,numbers,suffixes)=>numbers.flatMap(n=>suffixes.map(s=>`${prefix}${n}${s}`));

const SAMSUNG=[
  'S10e','S10','S10+','S10 5G','S10 Lite',
  ...tiers('S',[20,21],['','+',' Ultra',' FE']),
  ...tiers('S',[22],['','+',' Ultra']),
  ...tiers('S',[23,24],['','+',' Ultra',' FE']),
  'S25','S25+','S25 Ultra','S25 Edge','S25 FE',
  'S26','S26+','S26 Ultra',
  'Note 10','Note 10+','Note 10 Lite','Note 20','Note 20 Ultra',
  'Z Flip','Z Flip 5G','Z Flip3','Z Flip4','Z Flip5','Z Flip6','Z Flip7','Z Flip7 FE',
  'Z Fold2','Z Fold3','Z Fold4','Z Fold5','Z Fold6','Z Fold7',
  'A01','A11','A21','A21s','A31','A41','A51','A71',
  'A02','A02s','A12','A22','A32','A42','A52','A52s','A72',
  'A03','A03s','A03 Core','A13','A23','A33','A53','A73',
  'A04','A04s','A04e','A14','A24','A34','A54',
  'A05','A05s','A15','A25','A35','A55',
  'A06','A16','A26','A36','A56',
  'A07','A17',
  'M11','M21','M31','M31s','M51','M12','M22','M32','M52',
  'M13','M23','M33','M53','M14','M34','M54','M15','M35','M55',
];

const APPLE=[
  'iPhone 11','iPhone 11 Pro','iPhone 11 Pro Max','iPhone SE 2020',
  ...tiers('iPhone ',[12,13],[' mini','',' Pro',' Pro Max']),
  'iPhone SE 2022',
  ...tiers('iPhone ',[14,15,16],['',' Plus',' Pro',' Pro Max']),
  'iPhone 16e','iPhone 17','iPhone Air','iPhone 17 Pro','iPhone 17 Pro Max','iPhone 17e',
];

const XIAOMI=[
  ...list('Redmi Note ',['9','9S','9 Pro','10','10S','10 Pro','10 5G','11','11S','11 Pro','11 Pro+',
    '12','12S','12 Pro','12 Pro+','13','13 Pro','13 Pro+','14','14S','14 Pro','14 Pro+','15','15 Pro','15 Pro+']),
  ...list('Redmi ',['9','9A','9C','9T','10','10A','10C','12','12C','13','13C','14C','15','15C','A1','A2','A3','A5']),
  ...list('POCO ',['X3 NFC','X3 Pro','X4 Pro','X5','X5 Pro','X6','X6 Pro','X7','X7 Pro',
    'F3','F4','F5','F5 Pro','F6','F6 Pro','F7','F7 Pro','F7 Ultra','M3','M4 Pro','M5','M6 Pro','C65','C75']),
  ...list('Xiaomi ',['10T','10T Pro','11','11 Lite','11T','11T Pro','12','12T','13','13T','13T Pro',
    '14','14T','14T Pro','14 Ultra','15','15 Ultra','15T','15T Pro','17','17 Ultra']),
];

const HONOR=[
  'X5','X5 Plus','X6','X6a','X6b','X7','X7a','X7b','X7c','X8','X8a','X8b','X8c','X9a','X9b','X9c',
  '50','70','90','200','200 Pro','400','400 Pro','Magic5 Pro','Magic6 Pro','Magic7 Pro',
];

const HUAWEI=[
  'P40','P40 Pro','P40 lite','P50','P50 Pro','P60 Pro','Pura 70','Pura 70 Pro','Pura 70 Ultra','Pura 80',
  'Mate 40 Pro','Mate 50 Pro','Mate 60 Pro','Mate 70 Pro',
  'nova 7','nova 8','nova 9','nova 9 SE','nova 10','nova 10 SE','nova 11','nova 11i','nova 12','nova 12s','nova 13',
  'nova Y61','nova Y70','nova Y72','nova Y90',
];

const REALME=[
  ...list('C',['11','15','21','25','30','31','33','35','51','53','55','61','63','65','67','71','75']),
  'Note 50','Note 60',
  ...tiers('',[7,8],['',' Pro']),
  ...tiers('',[9,10,11,12,13],['',' Pro',' Pro+']),
  '14 Pro','GT Master','GT 2','GT 6','GT 7','GT 7 Pro',
];

const INFINIX=[
  ...list('Hot ',['10','11','12','20','30','30i','40','40i','40 Pro','50','50i','50 Pro','60','60i','60 Pro']),
  ...list('Smart ',['5','6','7','8','9','10']),
  ...list('Note ',['10','11','12','30','40','40 Pro','50','50 Pro']),
  'Zero 30','Zero 40','GT 20 Pro','GT 30 Pro',
];

const TECNO=[
  ...list('Spark ',['6','7','8','9','10','10 Pro','20','20C','20 Pro','30','30C','30 Pro','40','40 Pro','Go 2024','Go 2025']),
  ...list('Camon ',['17','18','19','19 Pro','20','20 Pro','30','30 Pro','40','40 Pro']),
  ...list('Pova ',['4','5','6','6 Pro','7']),
  ...list('Pop ',['7','8','9']),
];

const OTHER=[
  ...list('Google Pixel ',['5','6','6 Pro','6a','7','7 Pro','7a','8','8 Pro','8a','9','9 Pro','9 Pro XL','9a','10','10 Pro','10 Pro XL']),
];

export const PHONE_MODELS=Object.freeze({
  samsung:SAMSUNG,apple:APPLE,xiaomi:XIAOMI,honor:HONOR,huawei:HUAWEI,
  realme:REALME,infinix:INFINIX,tecno:TECNO,other:OTHER,
});

// Models for one brand; an unknown or custom brand gets every model so typing still helps.
export function modelsFor(brand){
  return PHONE_MODELS[brand] || Object.values(PHONE_MODELS).flat();
}

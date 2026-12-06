# TelefonZona backend va frontend ulanishi (laptopda sinash uchun)

Holat sanasi: 2026-11-23. Server tayyor va **ilova unga ulangan**: server bergan
sahifada kirish ekrani, serverda saqlash, bir necha qurilmada bir xil ma’lumot,
eslatmalar va kirim topshiriqlari ishlaydi. Statik hostingdagi demo (va `npm run dev`)
esa avvalgidek mahalliy rejimda qoladi. Serverga joylashdan oldin pastdagi
«Hali yo‘q» bo‘limini o‘qing.

## Nima uchun shunday qurilgan

- Tashqi paket yo‘q: Node.js `http`, `crypto` va o‘rnatilgan `node:sqlite`. Node 22.13+ talab qilinadi; faqat Node 24.22 bilan sinalgan, serverda ham shu versiyani qo‘ying.
- Serverda **frontend bilan bir xil domen modullari** ishlaydi (`src/business.js`,
  `src/management.js`, ...). FIFO, nasiya, qaytarish, ijara va boshqa qoidalar ikki
  joyda alohida yozilmagan; server ularni qayta ishlatadi va ruxsatlarni o‘zi tekshiradi.
- Har o‘zgarish bitta nomli **buyruq** (`POST /api/commands`). Kim bajarayotganini
  so‘rov emas, **kirgan sessiya** belgilaydi. Soxta `actor` yuborib bo‘lmaydi.
- Buyruq bitta tranzaksiyada, eng oxirgi saqlangan holatga qo‘llanadi. Xato bo‘lsa
  hech narsa saqlanmaydi. Natija zaxira fayli tekshiruvidan (`readBackup`) ham
  o‘tmasa, buyruq rad etiladi (hisob mosligi buzilmaydi).
- Ikki qurilma bir vaqtda oxirgi tovarni sotsa, birinchisi o‘tadi, ikkinchisi
  «qoldiq yetarli emas» xatosini oladi. Jim ustiga yozish yo‘q.
- `opId` (UUID) bilan qayta yuborilgan buyruq ikki marta bajarilmaydi, birinchi
  javob qaytariladi. Internet uzilib qayta urinish uchun tayyorlangan.

## Ikki rejim

| | Server rejimi | Mahalliy rejim |
| --- | --- | --- |
| Qachon | Sahifani `npm run server` bergan (unda `<meta name="telefonzona-server">` bor) | Statik hosting, `npm run dev`, demo sayt |
| Kirish | Xodim + parol, sessiya cookie | Demo rol tanlagichi (login emas) |
| Ma’lumot | Serverda (SQLite); `telefonzona-v2` kaliti o‘qilmaydi va yozilmaydi | Brauzerda `telefonzona-v2` |
| Amallar | Hammasi `src/commands.js` buyruqlari orqali serverga | Shu buyruqlar brauzer nusxasida |

Rejim sahifa belgisidan sinovsiz aniqlanadi, shuning uchun server rejimidagi ilova
internetsiz ochilsa ham jimgina mahalliy rejimga o‘tib ketmaydi (aloqa yo‘q ekrani chiqadi).
Bir qurilmada kiritilgan yozuv boshqasida 5 soniya ichida ko‘rinadi (so‘rov orqali; ish
yozuvga tegmaydi: kiritish yoki oyna ochiq bo‘lsa, yangilanish kutadi).
Internet yo‘q paytda yangi amallar bajarilmaydi (oflayn navbat yo‘q). Forma har bosilganda
bitta so‘rov ketadi, javob yo‘qolsa qayta yuborish ikki marta yozmaydi (`opId`).

## Ishga tushirish (laptopda)

```sh
# Otabekning hisobi (birinchi marta): login va VAQTINCHALIK parol, yashirin kiritiladi
npm run server:passwd -- aziz --temp --login otabek
npm run server                     # http://127.0.0.1:4180
```

Xodimlarning hisobini (login va vaqtinchalik parol) Otabek **ilovaning o‘zida** ochadi:
Boshqaruv → xodim kartasidagi «Hisob: login va parol». CLI faqat birinchi hisob va yo‘qolgan holat uchun.

- Standart parol yo‘q. Hisobi ochilmagan shaxs kira olmaydi.
- Kirish **login + parol** bilan (login: 3–30 belgi, kichik/katta harf farqi yo‘q). Ismlar ro‘yxati kirishdan oldin ko‘rinmaydi.
- **Vaqtinchalik parol** (`--temp` yoki ilovada berilgan) kamida 8 belgi, bir marta yaroqli: egasi birinchi
  kirishda **o‘zinikini tanlashi shart**, shundan keyingina ilova ochiladi. O‘zi tanlagan parol kamida 10 belgi,
  login/ism/«telefonzona»ni o‘z ichiga olmaydi, oddiy ketma-ketliklar (12345…, parol123) qabul qilinmaydi.
- Parol buyruq argumentiga yozilmaydi; yashirin kiritiladi yoki stdin orqali beriladi.
- Parolni suhbatda, xabarda yoki faylda yubormang. Bunday bo‘lib qolgan bo‘lsa, parol vaqtinchalik qilib
  berilgan va birinchi kirishda almashtiriladi.
- Telefondan shu Wi-Fi orqali sinash: `HOST=0.0.0.0 npm run server`. HTTPS bo‘lmasa
  bu faqat uy/do‘kon tarmog‘ida, vaqtincha.
- Server sahifaning o‘zini ham beradi (`TZ_STATIC=dist` bo‘lsa `dist/` dan).

Foydali buyruqlar: `npm run server:people` (kimda parol bor), `npm run server:backup`
(zaxira), `npm run server:check` (baza butunligi).

## Sozlamalar (muhit o‘zgaruvchilari)

| O‘zgaruvchi | Standart | Ma’nosi |
| --- | --- | --- |
| `PORT` | 4180 | Server porti |
| `HOST` | 127.0.0.1 | Tinglash manzili |
| `TZ_DATA_DIR` | `data/private` | Baza va zaxiralar papkasi (git e’tiborsiz qoldiradi) |
| `TZ_DB` | `<data>/telefonzona.db` | Baza fayli |
| `TZ_BACKUP_HOURS` | 24 | Avtomatik zaxira oralig‘i (0 = o‘chiq) |
| `TZ_BACKUP_KEEP` | 14 | Nechta zaxira saqlanadi |
| `TZ_STATIC` | (manba) | `dist` bo‘lsa qurilgan frontend beriladi |
| `TZ_COOKIE_SECURE` | 0 | HTTPS orqasida `1` qiling |
| `TZ_TRUST_PROXY` | 0 | Reverse proxy ortida `1` (IP va `X-Forwarded-Proto` uchun) |
| `TZ_ALLOWED_ORIGINS` | bo‘sh | Boshqa origin (masalan, o‘rnatilgan ilova) uchun vergul bilan |
| `TZ_PUBLIC_URL` | bo‘sh | Serverning ommaviy `https://` manzili (Claude connector uchun, [MCP.md](MCP.md)) |

## Xavfsizlik

- Parollar `scrypt` bilan (tuz bilan) saqlanadi. 5 ta xato urinishdan keyin shu
  hisob 15 daqiqaga bloklanadi; IP bo‘yicha ham chegara bor. Noma’lum login, noto‘g‘ri parol,
  parolsiz va o‘chirilgan hisob bir xil vaqt va bir xil xato oladi (login topib bo‘lmaydi).
- **Kirish tarixi:** har kirish, xato urinish, bloklanish, parol almashtirish va hisob o‘zgarishi yoziladi
  (parol hech qachon yozilmaydi); Otabek Sozlamalar → «Kirish tarixi»da ko‘radi (oxirgi 2000 ta saqlanadi).
- **Hisobni o‘chirish:** Otabek xodim hisobini o‘chirsa, u keyingi so‘rovdayoq tizimdan chiqadi, Claude
  ulanishlari ham uziladi; Otabek o‘zini o‘chira olmaydi.
- **Hamma qurilmalardan chiqish** tugmasi (Sozlamalar) shaxsning barcha qurilmalarini yopadi.
- Vaqtinchalik parolda turgan hisob faqat parol almashtirishga ruxsat oladi: qolgan hamma so‘rov va Claude
  ulanishi rad etiladi.
- HTTPS rejimida (`TZ_COOKIE_SECURE=1`) cookie `Secure` va `Strict-Transport-Security` yuboriladi.
- Sessiya: tasodifiy 256 bit token, bazada faqat hash. Cookie `HttpOnly`,
  `SameSite=Strict` (HTTPS bo‘lsa `Secure`). 30 kun, har soat uzayadi, har shaxsga 10 qurilma.
- Parol almashtirilsa yoki Otabek tiklasa, boshqa qurilmalar chiqib ketadi.
- Yozuvchi so‘rovlar `X-TZ-Client: web` sarlavhasini va mos `Origin`ni talab qiladi.
- Buyruq nomlari ro‘yxati qat’iy. `__proto__`, `constructor`, `prototype` kalitlari
  va haddan katta so‘rovlar rad etiladi. Tanani 1 MB bilan cheklaydi.
- Brauzerga faqat frontend fayllari beriladi (`scripts/frontend-files.mjs`). Server
  kodi, testlar, baza, `.git` 404. Sahifada qat’iy CSP.
- **Xodimga faqat o‘ziga tegishli ma’lumot yuboriladi.** Boshqa odamning cheklari, xarajat,
  ijara, kassa sanog‘i, audit, boshlang‘ich qoldiq, boshliq xabarlari va chek tannarxi
  `GET /api/state` javobida bo‘lmaydi (`server/view.js`, testlangan).

## API

Hammasi `application/json`. Kirishdan tashqari barcha yo‘llar sessiya cookie talab qiladi.

| Yo‘l | Vazifasi |
| --- | --- |
| `GET /api/health` | Server tirikligi, hisob versiyasi |
| `POST /api/logout-all` | Shaxsning hamma qurilmalaridan chiqish |
| `GET /api/accounts`, `POST /api/accounts/save` | Otabek: hisoblar holati; login, vaqtinchalik parol, yoqish/o‘chirish |
| `GET /api/security/events` | Otabek: kirish tarixi |
| `POST /api/login` / `logout` | Kirish / chiqish |
| `GET /api/me` | Kim kirgan, ruxsatlari |
| `GET /api/state?since=V` | O‘z ko‘rinishidagi ma’lumot va eslatmalar; versiya o‘zgarmagan bo‘lsa `{unchanged:true}` |
| `GET /api/reminders` | Eslatmalar |
| `POST /api/commands` | `{opId, command, args}` — o‘zgartirish |
| `POST /api/password` | O‘z parolini almashtirish |
| `POST /api/admin/password` | Eski nom: xodimga vaqtinchalik parol berish (`/api/accounts/save` bilan bir xil) |
| `GET /api/export` | Otabek: to‘liq JSON nusxa |

Buyruqlar ro‘yxati `server/commands.js`da (savdo, qarz, kassa, mahsulot, kirim,
xizmat, boshqaruv va `intake.*`). Har biri `boss:true` belgisi va domen ichidagi
tekshiruv bilan himoyalangan.

## Eslatmalar (SMS kerak emas)

Qarz muddati kelganda eslatma **har so‘rovda hisoblanadi** (rejalovchi kerak emas) va
Otabek hamda ikkala xodimga ham chiqadi:

- «Bugun Ali qarzini berishi kerak · 50 000 so‘m» (muddat bugun)
- «Ali qarzini 3 kun kechiktirdi · 50 000 so‘m» (muddat o‘tgan)

Telefon raqami va «to‘lov olish» tugmasi faqat qarz ruxsati borlarga. To‘langach
eslatma o‘zi yo‘qoladi. SMS uchun operator shlyuzi (pullik) kerak bo‘lardi; hozir yo‘q.
Ilova yopiq bo‘lganda telefonga xabar (push) hali **yo‘q**; pastga qarang.

## Kirim topshiriqlari (ikki xodim bir mahsulotni kiritmasin)

Otabek yangi kelgan tovarni xodimga topshiradi: `intake.create` (xodim, qatorlar:
nima, necha dona, ixtiyoriy mavjud mahsulot). Xodim `intake.receive` bilan haqiqiy
kirimni yozadi (mavjud mahsulotga partiya, yangi mahsulot yoki g‘ilof guruhlari).

- Topshirilgan mahsulotga boshqa xodim kirim qila olmaydi (Otabek mumkin).
- Har kirimda kim kiritgani saqlanadi (`purchase.actor`, `intakeId`);
  mahsulotda `createdBy`. `entriesByWorker` xodimlar kesimidagi ro‘yxatni beradi.
- Aynan bir xil oddiy mahsulotni ikkinchi marta yaratish rad etiladi («ro‘yxatda bor»);
  g‘iloflar esa avvalgidek mavjud guruhga qo‘shiladi.
- Topshiriq qayta tayinlanadi (`intake.reassign`) yoki bekor qilinadi (`intake.cancel`);
  qabul qilingan tovar omborda qoladi. Pul qoidasi qo‘shilmagan: kirim avvalgi
  kirim funksiyalari orqali o‘tadi.
- Xodim ekranida: o‘z topshiriqlari va shaxsiy xabarlar (`inbox`).

**Qaror (2026-11-23):** xodim topshiriqsiz ham tovar kirita oladi. Faqat Otabek
topshirgan mahsulot qulflanadi. Ekranda: Kirim topshiriqlari bo‘limi (Otabek topshiradi,
qayta tayinlaydi, bekor qiladi; xodim qatordagi «Qabul qilish» ni bosadi; yangi mahsulot
uchun mavjud mahsulot va g‘ilof guruhlari formasi topshiriqqa bog‘lanadi), «Kim nimani kiritgan»
ro‘yxati va bosh sahifadagi eslatmalar.

## Telefonda sinash

**APK shart emas.** Ilova o‘rnatiladigan veb-ilova (PWA): Android Chrome’da «O‘rnatish»,
iPhone Safari’da «Bosh ekranga». APK/App Store faqat do‘konlarga chiqarish uchun kerak (keyinroq).

| Usul | Nima ishlaydi | Cheklov |
| --- | --- | --- |
| 1. Bir Wi-Fi: `HOST=0.0.0.0 npm run server`, telefonda `http://<laptop IP>:4180` | Sahifa to‘liq ishlaydi (kirish, sotuv, topshiriqlar) | **O‘rnatib bo‘lmaydi** va offlayn keshi yo‘q: o‘rnatish uchun HTTPS shart. Laptop xavfsizlik devori 4180 ni ochishi kerak. Faqat ishonchli tarmoqda |
| 2. HTTPS tunnel (Cloudflare Tunnel, ngrok) laptopga | PWA o‘rnatiladi, Claude connector ham ulanadi | Trafik uchinchi tomon orqali o‘tadi va kirish sahifasi internetga ochiladi: faqat **sinov ma’lumoti** bilan, kuchli parollar bilan. Ishga tushirish: `TZ_PUBLIC_URL=https://… TZ_COOKIE_SECURE=1 TZ_TRUST_PROXY=1 npm run server` |
| 3. Haqiqiy hosting + HTTPS | Hammasi | Keyingi bosqich |

Telefonda tekshiring: kirish, bosh ekranga qo‘shish, internetni o‘chirib ochish («Server bilan aloqa yo‘q»
chiqishi kerak), sotuv, qarz eslatmasi, boshqa qurilmada o‘zgarish.

## Android va iOS

Hozir ilova o‘rnatiladigan **PWA**: `manifest.webmanifest`, ikonkalar (`icons/`,
paketsiz `scripts/make-icons.mjs` bilan chiziladi), iOS meta teglari, service worker.

- Android (Chrome): «Ekranga qo‘shish / O‘rnatish». iOS (Safari): «Bosh ekranga».
- Do‘kon do‘konlariga (Google Play / App Store) chiqarish alohida bosqich: iOS uchun
  Mac, Xcode va pullik Apple Developer hisobi kerak. 3 kishilik do‘kon uchun PWA yetarli bo‘lishi mumkin.
- PWA uchun HTTPS shart (localhost bundan mustasno), shuning uchun real o‘rnatish serverga
  joylangandan keyin sinaladi.

## Hali yo‘q (serverga joylashdan oldin shu qoladi)

1. ~~Frontend serverga ulanmagan~~ — ulandi (yuqoriga qarang). Qolgani: haqiqiy telefon va
   HTTPS orqali sinov; sahifa birinchi marta ochilganda sekin internetda holat.
2. Eski `localStorage` ma’lumotlarini serverga ko‘chirish yo‘li (agar Otabek brauzerida
   haqiqiy yozuvlar bo‘lsa) kelishilishi kerak. Avtomatik ko‘chirilmaydi.
3. **HTTPS** serverning o‘zida yo‘q. Joylashda reverse proxy (Caddy/nginx) kerak,
   `TZ_TRUST_PROXY=1`, `TZ_COOKIE_SECURE=1`.
4. Telefon **push** (Web Push) yo‘q. iOS 16.4+ da faqat bosh ekranga qo‘shilgan PWAga.
5. Oflayn navbat yo‘q (server tomoni `opId` bilan tayyor).
6. Zaxira shu diskda. Boshqa joyga (boshqa qurilma / bulut) nusxalash kerak; fayllarda
   parol hashlari ham bor. Tiklash: serverni to‘xtating, `telefonzona.db-wal` va `telefonzona.db-shm` fayllarini o‘chirib, zaxira faylini `telefonzona.db` o‘rniga qo‘ying (tiklash hali sinalmagan, birinchi marta nusxada sinab ko‘ring).
7. Bitta jarayon, bitta SQLite fayl. Bir nechta nusxa ishga tushirmang. Holat bitta
   JSON hujjat sifatida saqlanadi; do‘kon hajmida yetarli, juda katta tarixda
   jadvallarga bo‘lish kerak bo‘ladi.
8. Mustaqil xavfsizlik auditi o‘tkazilmagan; ikki faktorli kirish va qurilmalar ro‘yxati yo‘q.

## Testlar

Brauzer interfeysi haqiqiy (headless) Chrome orqali qo‘lda ishga tushirilgan senariylar bilan
ikkala rejimda tekshirilgan: kirish, har bir forma, kirim topshirig‘i, qulf, eslatma,
boshqa qurilma o‘zgarishining ko‘rinishi, xodim sahifalari va ma’lumot sizmasligi. Bu
senariylar repoda yo‘q (Chrome va sandboxsiz ishga tushirish kerak); ularni doimiy
testga aylantirish alohida ish.

`npm test` — 100+ test, ularning ichida haqiqiy HTTP orqali kirish, bloklash,
ruxsat, ma’lumot yashirinligi, qayta yuborish, kirim qulfi, qarz eslatmasi,
zaxira va butun kunlik oqim. Testlar xotiradagi baza va sun’iy yozuvlarni ishlatadi.

## Audit tuzatishlari (2026-11-30)

To‘liq audit va tuzatish hisoboti: [AUDIT/](../AUDIT/00_EXECUTIVE_SUMMARY.md), natijalar
[AUDIT/13_FIX_REPORT.md](../AUDIT/13_FIX_REPORT.md) da. Shu bilan backend’da quyidagilar o‘zgardi:

- **O‘sish chegarasi:** server holatni `SERVER_LIMITS` bilan tekshiradi va tiklaydi (64 MB, 8 mln
  tugun, 1 mln yozuv). Brauzerda tanlangan fayl uchun 8 MB chegara qoladi. Holat 48 MB dan
  oshsa, Otabekka eslatma chiqadi.
- **Tarix arxivi:** holatda eng yangi 1 000 ta tarix yozuvi turadi, eskilari `audit_archive`
  jadvaliga ko‘chadi. Export, Google Drive zaxirasi va tiklash butun tarixni olib yuradi
  (`Store.fullState()`). Tiklash arxivni tozalab, tarixni fayldan oladi.
- **Takroriy yuborish yozuvlari** (`operations`) 90 kundan keyin o‘chiriladi.
- **Tezlik:**
  - holat bir marta JSON qilinadi va o‘sha matn ham tekshiriladi, ham yoziladi;
  - tekshiruv reviver’siz ishlaydi (taqiqlangan kalitlar baribir rad etiladi);
  - 1 KB dan katta javoblar gzip bilan siqiladi;
  - statik fayllar `no-cache` + ETag bilan qaytariladi (o‘zgarmasa 304);
  - web shriftlar birinchi chizishdan keyin ulanadi.
- **Kirish qulfi:** 5 ta xato faqat shu qurilmani (login + IP) 15 daqiqaga to‘xtatadi, hisobni emas.
  Bir hisobga ko‘p manzildan jami 50 ta xato bo‘lsa, hisob 15 daqiqaga qulflanadi. Mavjud va
  mavjud bo‘lmagan loginlar bir xil javob oladi. Otabekka sutkadagi to‘xtatilgan urinishlar
  eslatma bo‘lib chiqadi.
- **Mijoz manzili:** proksi ortida `X-Real-IP`, u bo‘lmasa `X-Forwarded-For` ning oxirgi
  (proksi qo‘shgan) qiymati olinadi.
- **Tannarx:** sotuvchiga faqat o‘zi egasi bo‘lgan mahsulot partiyalarining tannarxi yuboriladi.
  Claude connector’da ham shunday (`costOf`). Otabek hammasini ko‘radi.
- **Loglar:** oddiy xabarlar stdout’ga, xatolar stderr’ga yoziladi.

## Tezlik: faqat o‘zgarishlar yuboriladi (2026-12-06)

- `Store` har saqlashda qaysi yozuvlar qo‘shilgani, o‘zgargani yoki o‘chirilganini
  (`server/delta.js`) xotirada oxirgi 500 versiya uchun saqlaydi.
- `GET /api/state?since=N` va `POST /api/commands` (`since` bilan) butun holat o‘rniga
  `{since, delta:{steps, records, values}}` qaytaradi. Yozuvlar `viewFor` orqali o‘tadi, ya’ni
  xodim faqat o‘ziga ruxsat etilganini oladi.
- Brauzer ularni `src/sync.js` bilan o‘z nusxasiga qo‘shadi. Aniq qo‘shib bo‘lmasa
  (ruxsat/sozlama o‘zgarsa, server qayta ishga tushsa, CLI bilan tiklansa, yozuv ko‘rinishi
  o‘zgarsa) to‘liq holat olinadi.
- `tests/sync.test.mjs` har xil amallardan keyin uchala telefon nusxasi to‘liq yuklash bilan
  aynan bir xil ekanini tekshiradi.
- O‘lchov (3 000 savdo, 400 mahsulot): bitta sotuvdan keyin telefon 2,9 KB oladi, avval 4,4 MB edi.
- Uzun ro‘yxatlar (Mahsulotlar, Kirim va chiqim, Xodimlar jadvali) avval 60 tadan ko‘rsatiladi,
  «Yana ko‘rsatish» bilan ko‘payadi. Qidiruv va filtrlar butun ro‘yxat bo‘yicha ishlaydi.
- `staff.permissions` buyrug‘ida ko‘rsatilmagan ruxsat endi avvalgi qiymatida qoladi
  (ilova formasi baribir hammasini yuboradi).
- Rad etilgan amaldan keyin (409/422) ekran darhol yangilanadi, ruxsat xabari esa qaysi
  ruxsat yetishmayotganini aytadi.

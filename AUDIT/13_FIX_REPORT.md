# 13 — Tuzatish hisoboti

**Sana:** 2026-11-30. Foydalanuvchi topshirig‘i: "Hammasini tuzatishni boshla ruxsat so‘ramasdan".

Har bir tuzatish testlar bilan qoplangan:
- yangi fayl `tests/hardening.test.mjs` (7 ta test);
- moslangan `tests/server-api.test.mjs`.

**Dalillar:**
- `EVIDENCE/test-after.txt`: 181/181 test o‘tdi;
- `EVIDENCE/api-security-after.txt`;
- `EVIDENCE/e2e-after.txt`;
- `EVIDENCE/perf-3k-after.txt`;
- `EVIDENCE/load-ab.txt`;
- `EVIDENCE/screens-after/`.

## Holat bo‘yicha jadval

| ID | Muammo | Holat | Nima qilindi |
|---|---|---|---|
| BUG-001 | 8 MB dan keyin tiklash va tekshiruv ishlamaydi | **Tuzatildi** | Server uchun `SERVER_LIMITS` (64 MB). Tekshiruv endi hech qachon o‘tkazib yuborilmaydi. 48 MB da Otabekka eslatma. Brauzer import chegarasi 8 MB qoldi (localStorage) |
| BUG-002 | Bitta JSON: yozish va yuklash sekinlashadi | **Qisman tuzatildi** | Tarix arxivi, bitta stringify, tekshiruv 4× tez, gzip. Natijalar pastda. Jadvallarga to‘liq bo‘lish qilinmadi (sababi pastda) |
| BUG-003 | Sotuvchiga barcha tannarxlar yuboriladi | **Tuzatildi** | Faqat o‘z mahsuloti tannarxi (`server/view.js`, MCP `costOf`). Boshqa egalar mahsulotida kirim formasi tannarxni bo‘sh qoldiradi |
| BUG-004 | Qulf orqali Otabekni chetlatish | **Tuzatildi** | Qulf login + IP juftligiga; hisob qulfi faqat 50 ta xatodan keyin; Otabekka eslatma |
| BUG-005 | Proksi IP spoof | **Tuzatildi** | `X-Forwarded-For` ning oxirgi qiymati olinadi. `X-Real-IP` ni Railway qo‘yadi; uni production’da sinash xavfli bo‘lgani uchun tekshirilmadi |
| BUG-006 | Siqish va kesh yo‘q | **Tuzatildi** | gzip (1 KB dan katta javoblar), statik fayllarda ETag + `no-cache` + 304, siqilgan nusxa keshi; shriftlar render’ni to‘smaydi |
| BUG-007 | Oddiy loglar "error" darajasida | **Tuzatildi** | info → stdout, xato → stderr |
| BUG-008 | Noaniq xato xabarlari | **Tuzatildi** | Sotuv va mahsulot uchun maydon bo‘yicha xabarlar |
| BUG-009 | Mahsulot nomi o‘rniga faqat model | **Tuzatildi** | "Shisha 9D · A55" (`screens-after/boss-dashboard-1440.png`) |
| BUG-010 | `operations` va `audit` cheksiz o‘sadi | **Tuzatildi** | 90 kunlik tozalash; audit arxivi |
| BUG-011 | Export nomi UTC sanada | **Tuzatildi** | `localDate()` (Asia/Tashkent) |
| BUG-012 | Qulf hisob borligini bildiradi | **Tuzatildi** | Har qanday login bir xil qulflanadi (test bilan) |
| BUG-013 | Production’da tashqi zaxira yo‘q | **Ochiq: foydalanuvchi qadami** | Otabekning Google hisobida Apps Script va Railway’da sirlarni qo‘yish kerak ([docs/BACKUP-GOOGLE-DRIVE.md](../docs/BACKUP-GOOGLE-DRIVE.md)) |
| BUG-014 | Fokus halqasi | **Xato emas** | Qayta tekshiruvda fokus brauzer paneliga chiqayotgan `<body>` ekani aniqlandi |
| BUG-015 | `app.js` katta fayl | **Qoldirildi (ataylab)** | CLAUDE.md frontend’ni ruxsatsiz qayta yozishni taqiqlaydi; ishlayotgan UI’ni bo‘lish regressiya xavfi yuqori |
| BUG-016 | O‘lik kod | **Qisman** | `CATEGORIES`, `MATERIALS` va ortiqcha import olib tashlandi. `metrics`, `expectedCash`, `saleDiscount` va `TODAY` CLAUDE.md’da eski hisob sifatida hujjatlangan va testlarda ishlatiladi, shuning uchun qoldi |

## Oldin va keyin (o‘lchangan)

| Ko‘rsatkich | Oldin | Keyin |
|---|---|---|
| Bitta savdo yozish (3 000 savdo) | 157–179 ms | **53–80 ms** |
| Holatni tekshirish (`readBackup`, 4 MB) | 102 ms | **20–41 ms** |
| Saqlangan holat (3 000 savdo) | 4,10 MB | **3,25 MB** |
| Otabekning to‘liq yuklashi (3 000 savdo) | 4,11 MB | **0,54 MB** (gzip) |
| Kirish sahifasi transfer | 379 KB | **120 KB** |
| FCP / LCP (haqiqiy Google Fonts bilan) | 800 ms | **80 ms** |
| Sahifa `load` hodisasi | 1 109 ms | **345 ms** |
| Sekin tarmoq (150 ms RTT, 1,6 Mbit) | 1 123 ms | **816 ms** |
| Server tekshiruvi to‘xtaydigan hajm | 8 MB (~6 000 savdo) | **64 MB** (taxminan 45 000 savdo, hisoblangan) |
| Avtomatik testlar | 174 | **181** (hammasi o‘tdi) |
| API audit | 90 PASS / 3 FAIL | **91 PASS / 2 FAIL** |
| Brauzer audit | 43 PASS | **43 PASS**, JS xatosi 0 |

**API audit haqida:** qolgan 2 ta FAIL — xodim o‘z Claude ulanishlarini ko‘radi. Bu dizayn bo‘yicha to‘g‘ri.

**FCP haqida:** Google Fonts bloklangan A/B o‘lchovda ikkala versiya ham 40–70 ms. Demak, avvalgi 800 ms ning sababi shriftning render’ni to‘sishi edi.

## Nima uchun BUG-002 to‘liq yopilmadi

Savdo, kirim va kassa harakatlarini alohida SQLite jadvallariga bo‘lish:
- butun domen mantiqini (`src/business.js`, `src/commands.js`, mahalliy demo rejimi, backup formati, MCP effektlari) qayta yozishni talab qiladi;
- CLAUDE.md ga ko‘ra brauzer va server bir xil buyruqlarni ishlatadi, ma’lumotni almashtirish yoki yo‘qotish mumkin emas.

Bunday migratsiya alohida, puxta rejalangan ish bo‘lishi kerak.

**Hozirgi o‘zgarishlarning ta’siri:**
- yozish 3 baravar tezlashdi;
- yuklash 7,6 baravar kichraydi;
- chegara 8 dan 64 MB ga ko‘tarildi.

Kuniga 30 ta savdoda bu taxminan 4 yillik zaxira degani. Bu hisoblangan qiymat, 45 000 savdo bilan sinalmagan.

## Foydalanuvchi qiladigan ishlar

1. **Tashqi zaxirani yoqish (BUG-013).** Yo‘riqnoma: [docs/BACKUP-GOOGLE-DRIVE.md](../docs/BACKUP-GOOGLE-DRIVE.md).
2. **Railway muddati.** 30 kunlik sinov tugashidan oldin Contabo’ga ko‘chish yoki tarifni uzaytirish.
3. **Haqiqiy telefonlarda tekshirish.** Ilova yangilangach, sahifani bir marta yangilash kerak (service worker `v16`).

# 03 — Topilgan muammolar ro‘yxati

> **Yangilanish (2026-11-30):** muammolar tuzatildi. Holati va oldin/keyin o‘lchovlari: [13_FIX_REPORT.md](13_FIX_REPORT.md). Bu fayl audit paytidagi holatni saqlaydi.

Audit sanasi: 2026-11-30. Kod holati: commit `5143dc0`. Hech narsa tuzatilmagan.

**Muhitlar:**
- **L-API:** mahalliy izolyatsiyalangan server. Vaqtinchalik SQLite, `TZ_BOOTSTRAP_PASSWORD` test qiymati bilan ishlatildi.
- **L-UI:** headless Chrome (CDP), shu serverga ulangan.
- **L-PERF:** buyruqlar orqali xotirada qurilgan katta ma’lumot.
- **PROD-RO:** Railway’dagi production. Unda faqat ma’lumot o‘zgartirmaydigan GET so‘rovlar va sarlavhalar tekshirildi.

Dalillar `AUDIT/EVIDENCE/` papkasida.

**Belgilar:**
- **Confirmed:** amalda qayta hosil qilindi.
- **Static Finding:** koddan aniqlandi.
- **Suspected:** taxmin, isbot yetarli emas.

---

### BUG-001 — Holat 8 MB dan oshgach zaxiradan tiklash ishlamaydi va yaxlitlik tekshiruvi jimgina o‘chadi

- **Severity:** High
- **Priority:** P1
- **Category:** Database / Data safety
- **Status:** Confirmed (mexanizm amalda, qolgani kod bilan)
- **Confidence:** High
- **Page:** Sozlamalar → Zaxira; CLI `server:restore`; Google Drive zaxirasi
- **Route:** `GET /api/export`, `npm run server:restore`
- **Component:** `readBackup`, `Store.check`
- **File / Line:**
  - `src/backup.js:6` (`MAX_BACKUP_BYTES=8 MB`), `src/backup.js:29`
  - `server/store.js:62`
  - `server/cli.js:87`
  - `src/app.js:624`
- **Environment:** L-PERF
- **User role:** Otabek
- **Description:** Butun do‘kon holati bitta JSON. Zaxirani tekshiruvchi `readBackup` 8 MB dan katta matnni har doim rad etadi. Holat 8 MB dan oshganda:
  - `Store.check` tekshiruvni "o‘tkazib yuborildi" ogohlantirishi bilan to‘xtatadi. Shundan keyin hisob mosligi umuman tekshirilmaydi.
  - Ilovadagi import, `server:restore` va Drive’dan tiklash bir xil `readBackup` orqali o‘tadi va faylni rad etadi.
- **Steps to reproduce:**
  1. `node AUDIT/EVIDENCE/perf.mjs 300 9000` ni ishga tushiring: 300 ta mahsulot va 9 000 ta savdo haqiqiy `runCommand` bilan yoziladi.
  2. Hosil bo‘lgan holat (11,81 MB) `readBackup` ga beriladi.
- **Expected behavior:** Do‘kon o‘sgani sari zaxira tiklanaveradi va tekshiruv ishlashda davom etadi.
- **Actual behavior:** `Error: Zaxira JSON fayli 8 MB dan oshmasin.` (`EVIDENCE/perf-9k.txt`)
- **Root cause:** Import fayliga qo‘yilgan cheklov butun ishchi holatga ham qo‘llanadi. Holat esa cheksiz o‘sadi (BUG-002, BUG-010).
- **Evidence:**
  - `perf-9k.txt`: 9 000 savdoda holat 11,81 MB, `readBackup` exception.
  - `perf-3k.txt`: 3 000 savdoda 4,10 MB.
  - Bundan o‘sish taxminan 1,3 KB/savdo chiqadi. Demak 8 MB chegarasi taxminan 6 000 savdoda keladi. Bu hisoblangan qiymat: aniq 6 000 savdo bilan alohida o‘lchanmagan.
- **Impact:** Kuniga 30 ta savdo bo‘lsa, chegaraga taxminan 6–7 oyda yetiladi. Shundan keyin har qanday zaxirani tiklab bo‘lmaydi va hisob yaxlitligi tekshirilmay qoladi. Server yoki disk ishdan chiqsa, ma’lumot yo‘qolish xavfi bor.
- **Affected areas:** Google Drive zaxirasi (shifrlangan fayl tiklanmaydi), JSON export/import, Claude MCP yozish tekshiruvi.
- **Recommended solution:**
  1. Tiklash va jonli tekshiruvni import cheklovidan ajratish.
  2. Uzoq muddatda holatni jadvallarga bo‘lish yoki eski yillarni arxivlash.
  3. Chegaraga yaqinlashganda Otabekka ogohlantirish berish.
- **Estimated complexity:** Medium (chegarani ajratish) / Hard (sxemani bo‘lish)
- **Regression risk:** Medium
- **Verification plan:** 15 000 savdoli sintetik holat yaratib, export → restore → `readBackup` → savdo yozishni sinash.

### BUG-002 — Bitta JSON qatorli arxitektura: yozish va yuklash ma’lumot bilan chiziqli sekinlashadi

- **Severity:** High
- **Priority:** P1
- **Category:** Performance / Architecture
- **Status:** Confirmed (o‘lchangan)
- **Confidence:** High
- **Page:** Barcha yozish amallari; ilovaning birinchi yuklanishi
- **Route:** `POST /api/commands`, `GET /api/state`
- **Component:** `Store.transact`, `atomic()` (`structuredClone`), `viewFor`
- **File / Line:**
  - `server/store.js:35-56`
  - `src/business.js` (`atomic`)
  - `server/view.js:16-40`
- **Environment:** L-PERF, L-API
- **User role:** Hammasi
- **Description:** Har bir buyruq quyidagilarni bajaradi:
  - butun holatni nusxalaydi;
  - butun JSON’ni qayta yozadi;
  - 8 MB gacha butun holatni `readBackup` bilan tekshiradi.

  Otabek ilovani ochganda butun holatni yuklab oladi.
- **Steps to reproduce:** `node AUDIT/EVIDENCE/perf.mjs 300 3000`
- **Expected behavior:** Savdo yozish ma’lumot hajmidan deyarli mustaqil bo‘lishi, birinchi yuklash esa telefon uchun yengil bo‘lishi kerak.
- **Actual behavior (o‘lchangan):**

| Ko‘rsatkich | Kichik ma’lumot | 3 000 savdo | 6 000 / 9 000 savdo |
|---|---|---|---|
| `Store.execute` bitta savdo | — | 157–179 ms | o‘lchanmadi |
| Xotiradagi `sale.record` | 7,6 ms | 21,4 ms | 42,2 ms (6 000) |
| Boshliq `/api/state` hajmi | 10,6 KB | 4,11 MB | 11,8 MB holat (9 000) |
| Sotuvchi `/api/state` hajmi | — | 0,86 MB | — |
| `/api/state` javob vaqti | 1,2–2,1 ms | — | — |

  Qo‘shimcha: 9 000 savdoni xotirada qurish 312 s davom etdi, ya’ni o‘rtacha vaqt kvadratik o‘sadi.
- **Root cause:** Holat bitta `app_state` qatorida saqlanadi. `audit`, `sales` va `operations` cheksiz o‘sadi. Har buyruqda `structuredClone` bajariladi.
- **Evidence:** `EVIDENCE/perf-3k.txt`, `EVIDENCE/perf-9k.txt`
- **Impact:** Bir necha oydan keyin savdo tugmasi sezilarli kechikadi. Otabek telefonda 4–12 MB yuklab oladi, bu mobil internetda sekin va trafikni yeydi. Bir vaqtda bir nechta xodim yozsa, so‘rovlar ketma-ket turib qoladi.
- **Affected areas:** BUG-001, Claude MCP `prepare`/`commit` (ikkalasi ham butun holatni nusxalaydi), Drive zaxirasi hajmi.
- **Recommended solution:**
  1. Qisqa muddatda: `audit` ni alohida jadvalga ko‘chirish; boshliqqa ham faqat kerakli davrni yuborish.
  2. O‘rta muddatda: savdo, kirim, harakatlarni SQLite jadvallariga bo‘lish.
- **Estimated complexity:** Hard
- **Regression risk:** High
- **Verification plan:** 15 000 savdoda savdo yozish 50 ms dan, birinchi yuklash 1 MB dan kichik ekanini o‘lchash.

### BUG-003 — Sotuvchiga barcha mahsulotlarning tannarxi yuboriladi, boshqa egalarniki ham

- **Severity:** Medium
- **Priority:** P2
- **Category:** Security / Logic (ma’lumot ko‘rinishi)
- **Status:** Confirmed (xatti-harakat). Biznes siyosati aniq emas.
- **Confidence:** High
- **Page:** Barcha sahifalar (fon ma’lumoti)
- **Route:** `GET /api/state` (sotuvchi sessiyasi)
- **Component:** `viewFor`
- **File / Line:** `server/view.js:18` (`mayCost`), `server/view.js:26` (`lots`)
- **Environment:** L-API
- **User role:** Boybek, Asilbek (standart ruxsatlar)
- **Description:** "Mahsulot qo‘shish" yoki "Tovar kirimi" ruxsati standart holatda yoqilgan. Bu ruxsatlardan biri bor sotuvchiga **har bir** mahsulot partiyasi `cost` bilan yuboriladi. Ular orasida Otabekning va boshqa xodimning mahsulotlari ham bor. UI tannarxni ko‘rsatmaydi, lekin ma’lumot telefonga yetib boradi: DevTools yoki saqlangan javobdan o‘qish mumkin.
- **Steps to reproduce:** Xodim bilan kiring → `GET /api/state` → `products[].lots[].cost`.
- **Expected behavior:** Sotuvchi faqat o‘z mahsulotining tannarxini ko‘radi, yoki umuman ko‘rmaydi (siyosatga qarab).
- **Actual behavior:** `AUTHZ-VIEW … cost present: true` (`EVIDENCE/api-security-run.txt`)
- **Root cause:** `mayCost` mahsulot egasini hisobga olmaydi.
- **Impact:** Xodimlar bir-birining va boshliqning ustamasini bilib olishi mumkin. Bu uch egali do‘kon uchun nozik masala. Qoida 10 ga ko‘ra kelishilmagan taqsimot siyosatini o‘zimizcha belgilamaymiz, shuning uchun Otabekdan so‘rash kerak.
- **Affected areas:** MCP `search_products` (shu ruxsat bilan tannarx beradi).
- **Recommended solution:** `lots` dagi `cost` ni faqat `p.owner===actor` bo‘lganda qoldirish. Avval biznes qarorini olish.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** API testi: xodim boshqa egalar partiyasida `cost` olmasligi.

### BUG-004 — Hisobni qulflash orqali Otabekni tizimdan chetlatish mumkin (DoS)

- **Severity:** Medium
- **Priority:** P2
- **Category:** Security
- **Status:** Confirmed
- **Confidence:** High
- **Page:** Kirish sahifasi; Claude ulanish sahifasi (`/authorize`)
- **Route:** `POST /api/login`, `POST /authorize`
- **Component:** `Auth.checkCredentials`
- **File / Line:** `server/auth.js:8` (`MAX_FAILED=5`, `LOCK_MS=15 daqiqa`), `server/auth.js:164-175`
- **Environment:** L-API
- **User role:** Internetdagi istalgan odam
- **Description:** Login nomi oldindan taxmin qilinadi: `otabek`. 5 ta noto‘g‘ri urinish hisobni 15 daqiqaga qulflaydi, bu vaqtda to‘g‘ri parol ham rad etiladi. Hujumchi har 15 daqiqada 5 ta so‘rov yuborib, boshliqni doimiy chetda ushlab turishi mumkin. IP cheklovi buni faqat bitta IP uchun sekinlashtiradi.
- **Steps to reproduce:** `asilbek` loginiga 7 marta noto‘g‘ri parol yuboring, keyin to‘g‘ri parolni kiriting.
- **Expected behavior:** Hujum qiyinlashtiriladi, lekin egasi kira oladi: masalan, faqat shu IP qulflanadi yoki qo‘shimcha tasdiq so‘raladi.
- **Actual behavior:** Javoblar `401,401,401,401,401,429,429`, keyin to‘g‘ri parolga ham `429 Ko‘p marta noto‘g‘ri kiritildi. 15 daqiqa…` (`SEC-LOCKOUT`).
- **Root cause:** Qulf hisobga qo‘yiladi, IP + hisob juftligiga emas.
- **Impact:** Do‘kon ish vaqtida boshliq kira olmay qolishi mumkin. Xodimlarning ham, Claude connector’ining ham ishi to‘xtaydi.
- **Affected areas:** BUG-012
- **Recommended solution:** Qulfni IP + hisob juftligiga bog‘lash yoki kechikishni bosqichma-bosqich oshirish; Otabekka "kimdir urinyapti" eslatmasi.
- **Estimated complexity:** Medium
- **Regression risk:** Low
- **Verification plan:** Bir IP’dan hujum qilinganda boshqa IP’dan to‘g‘ri parol bilan kirish mumkinligini sinash.

### BUG-005 — `TZ_TRUST_PROXY=1` da mijoz bergan `X-Real-IP` / `X-Forwarded-For` ga ishonilishi mumkin

- **Severity:** Medium
- **Priority:** P2
- **Category:** Security
- **Status:** Suspected
- **Confidence:** Low
- **Route:** Barcha kirish va OAuth so‘rovlari
- **File / Line:** `server/http.js:70-76` (`clientIp`)
- **Environment:** Statik tahlil. Production’da ataylab sinalmadi: muvaffaqiyatsiz kirishlar hisobni qulflashi mumkin edi.
- **Description:** Proksi ortida IP avval `X-Real-IP` dan olinadi. U bo‘lmasa, `X-Forwarded-For` ning **birinchi** qiymati olinadi, uni esa mijoz o‘zi yozishi mumkin. Railway chekkasi mijoz yuborgan `X-Real-IP` ni har doim qayta yozadimi, tasdiqlanmagan.
- **Expected behavior:** IP faqat proksi tomonidan ishonchli qo‘yilgan qiymatdan olinadi.
- **Actual behavior:** Mahalliy testda (`TRUST_PROXY` o‘chiq) spoof hech narsaga ta’sir qilmadi (`SEC-XFF`). Production holati noma’lum.
- **Impact:** Agar spoof ishlasa, IP bo‘yicha kirish cheklovi chetlab o‘tiladi. Hisob qulfi esa baribir ishlaydi.
- **Recommended solution:** `X-Forwarded-For` uchun oxirgi (proksi qo‘shgan) qiymatni olish yoki faqat `X-Real-IP` ga tayanish; Railway hujjati yoki test bilan tasdiqlash.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Staging nusxada soxta `X-Real-IP` bilan 20 ta urinish yuborib, IP cheklovi ishlashini tekshirish.

### BUG-006 — Statik fayllar siqilmaydi va brauzer keshiga qo‘yilmaydi (`no-store`)

- **Severity:** Low
- **Priority:** P3
- **Category:** Performance
- **Status:** Confirmed
- **Confidence:** High
- **Route:** `/src/*.js`, `/src/*.css`
- **File / Line:** `server/http.js:57-64` (`baseHeaders` hamma javobga `Cache-Control: no-store` qo‘yadi), `server/http.js:231-246`
- **Environment:** PROD-RO, L-UI
- **Description:** Production’da `app.js` 154 717 bayt, `content-encoding` yo‘q, `cache-control: no-store`. Birinchi yuklash: 25 ta so‘rov, ~379 KB. Service worker takroriy ochilishlarni keshlaydi, lekin birinchi ochilish va har yangilanishda hammasi to‘liq yuklanadi. Google Fonts tashqi so‘rovi ham bor.
- **Evidence:**
  - `PERF-LOAD {"ttfb":4,"fcp":800,"lcp":800,"cls":0,"requests":25,"transferKB":379}`
  - PROD curl: `app.js` TTFB 0,45 s, jami 0,80 s.
- **Impact:** Sekin mobil internetda birinchi ochilish uzoqroq. Hozirgi hajmda katta muammo emas.
- **Recommended solution:**
  - gzip/brotli siqish;
  - statik fayllarga versiyali URL va `max-age` (API’da esa `no-store` qolsin);
  - shriftni mahalliy joylashtirish (ixtiyoriy).
- **Estimated complexity:** Easy
- **Regression risk:** Low (SW keshi bilan moslash kerak)
- **Verification plan:** `curl -H 'Accept-Encoding: br'` va Lighthouse.

### BUG-007 — Oddiy server xabarlari "error" darajasida yoziladi

- **Severity:** Low
- **Priority:** P3
- **Category:** DevOps / Logging
- **Status:** Confirmed
- **Confidence:** High
- **File / Line:** `server/index.js:12` (`const log=message=>console.error(...)`)
- **Environment:** Railway loglari (2026-11-29), L-API
- **Description:** Railway loglarida "Zaxira nusxa yaratildi" va "Boshliq hisobi yaratildi" kabi oddiy xabarlar `severity: error` bilan chiqdi.
- **Impact:** Haqiqiy xatolarni ajratib bo‘lmaydi, monitoring va alertlar shovqin bilan to‘ladi.
- **Recommended solution:** Info xabarlarni stdout’ga, xatolarni stderr’ga yozish.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Railway loglarida oddiy xabarlar `info` darajasida chiqishi.

### BUG-008 — Noaniq yoki noto‘g‘ri xato xabarlari

- **Severity:** Low
- **Priority:** P3
- **Category:** UI/UX
- **Status:** Confirmed
- **Confidence:** High
- **File / Line:** `src/business.js` (`amountOK` sotuv miqdori uchun), `src/inventory-entry.js:34-37`
- **Environment:** L-API
- **Description:**
  - Manfiy **miqdor** bilan sotuv `Summani butun so‘mda kiriting` deb rad etiladi. Bu miqdor emas, summa haqidagi xabar.
  - Yangi mahsulotdagi 9 xil xato (manfiy, nol yoki kasr tannarx, `min>max`, bo‘sh nom, 500 belgi, `qty 0`, `qty 10^9`…) hammasi bitta umumiy xabar beradi: `Mahsulot, egasi, tanlangan tur va narxlarni tekshiring.` Qaysi maydon xato ekani aytilmaydi.

  UI formalari ko‘p holatni HTML `min`/`max` bilan oldindan to‘sadi. Lekin Claude MCP va server javobi umumiy bo‘lib qoladi.
- **Evidence:** `VAL-SALE negative qty — 422 Summani butun so‘mda kiriting.`; `VAL-PRODUCT …` qatorlari.
- **Impact:** Foydalanuvchi va Claude xatoni topishga ko‘proq vaqt sarflaydi.
- **Recommended solution:** Maydon bo‘yicha aniq xabarlar.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Har bir noto‘g‘ri maydon o‘z nomini aytuvchi xabar qaytarishi.

### BUG-009 — Ba’zi mahsulotlarda asosiy nom o‘rniga faqat model ko‘rinadi

- **Severity:** Medium
- **Priority:** P2
- **Category:** UI/UX / Logic
- **Status:** Confirmed
- **Confidence:** High
- **Page:** Umumiy ko‘rinish ("Mahsulotlar va narxlar"), Yangi sotuv, Mahsulotlar
- **File / Line:** `src/app.js:55` (`title(p)` → `productIdentity(p).model||p.name`), `src/catalog.js:95-121`
- **Environment:** L-UI
- **User role:** Otabek
- **Description:** UI’dan `Shisha 9D` nomli, `A55` variantli, Samsung brendli himoya oynasi kiritildi. Dashboard ro‘yxatida u faqat **"A55"** deb ko‘rinadi, "Shisha 9D" so‘zi yo‘q. Telefon modelini aniqlovchi mantiq g‘ilof bo‘lmagan mahsulotlarda ham nomni model bilan almashtiradi.
- **Steps to reproduce:** Boshqa mahsulot: nom `Shisha 9D`, variant `A55`, brend Samsung → Umumiy ko‘rinish.
- **Expected behavior:** "Shisha 9D · A55".
- **Actual behavior:** "A55" (`EVIDENCE/screens/boss-dashboard-1440.png`)
- **Impact:** Bir modelga tegishli bir nechta mahsulot (shisha, g‘ilof, kabel) bir xil ko‘rinadi. Sotuvchi noto‘g‘ri mahsulotni savatga qo‘shishi mumkin.
- **Recommended solution:** G‘ilof bo‘lmagan mahsulotlarda nomni saqlab, modelni qo‘shimcha qilish.
- **Estimated complexity:** Easy
- **Regression risk:** Medium (qidiruv va guruhlash `productIdentity` ga bog‘liq)
- **Verification plan:** Shisha, g‘ilof va kabel uchun kartalar va ro‘yxatlarning skrinshotlari.

### BUG-010 — Cheksiz o‘suvchi yozuvlar: `operations` jadvali va `audit` massivi

- **Severity:** Low
- **Priority:** P3
- **Category:** Database
- **Status:** Static Finding
- **Confidence:** High
- **File / Line:**
  - `server/store.js:53` (`INSERT INTO operations`, o‘chirish yo‘q)
  - `src/model.js:41` (`audit.unshift`, qirqish yo‘q)
- **Description:**
  - `operations` jadvalida har buyruq uchun to‘liq javob JSON saqlanadi va hech qachon tozalanmaydi.
  - `audit` holat ichida cheksiz o‘sadi va BUG-001 hamda BUG-002 ga hissa qo‘shadi.

  Boshqa jadvallar (`sessions`, `oauth_*`, `auth_events`, `mcp_proposals`) tozalanadi.
- **Recommended solution:**
  - `operations` uchun 30–90 kunlik saqlash muddati.
  - `audit` ni alohida jadvalga ko‘chirish.
- **Estimated complexity:** Easy / Medium
- **Regression risk:** Low (idempotentlik oynasi qisqaradi)
- **Verification plan:** Uzoq ishlatishdan keyin jadval va holat hajmi barqaror qolishi.

### BUG-011 — Export fayli nomidagi sana UTC bo‘yicha

- **Severity:** Low
- **Priority:** P4
- **Category:** Logic (timezone)
- **Status:** Static Finding
- **Confidence:** High
- **File / Line:** `server/http.js:225` (`new Date().toISOString().slice(0,10)`)
- **Description:** Toshkent vaqti bilan 00:00–05:00 orasida olingan zaxira fayli kechagi sana bilan nomlanadi. Do‘kon vaqti `Asia/Tashkent` (qoida 7).
- **Impact:** Zaxiralar ro‘yxatida chalkashlik. Faylning mazmuniga ta’sir qilmaydi.
- **Recommended solution:** `localDate()` dan foydalanish.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Soat 01:00 (Toshkent) uchun soxta vaqt bilan export nomini tekshirish.

### BUG-012 — Qulf xabari hisob mavjudligini oshkor qiladi

- **Severity:** Low
- **Priority:** P3
- **Category:** Security
- **Status:** Confirmed
- **Confidence:** Medium
- **File / Line:** `server/auth.js:164-167`
- **Description:** Mavjud loginga 5 ta xato urinishdan keyin `429 Ko‘p marta…` javobi keladi. Mavjud bo‘lmagan login esa doim `401` qaytaradi. Shu farqdan qaysi login borligini bilib olish mumkin. Oddiy xato xabari esa bir xil (`SEC-ENUM` PASS), vaqt bo‘yicha himoya uchun decoy hash ham bor.
- **Impact:** BUG-004 hujumini osonlashtiradi. Loginlar taxmin qilinadigan bo‘lgani uchun ta’siri kichik.
- **Recommended solution:** BUG-004 bilan birga hal qilish.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Mavjud va mavjud bo‘lmagan login uchun 6-urinish javobi bir xil bo‘lishi.

### BUG-013 — Production’da tashqi zaxira yo‘q, yagona nusxa Railway diskida

- **Severity:** High
- **Priority:** P1
- **Category:** DevOps / Data safety
- **Status:** Confirmed (konfiguratsiya)
- **Confidence:** High
- **Environment:** Railway `captivating-mercy/production`
- **Description:** Servisda `TZ_OFFSITE_*` o‘zgaruvchilari yo‘q: 2026-11-29 dagi `describe-service` `variableNames` ro‘yxati bunga dalil. Kunlik zaxiralar baza bilan bir xil volume’da (`/data/backups`) turadi. Railway tarifi sinov rejimida: 30 kun yoki $5.
- **Impact:** Volume yo‘qolsa, hisob tugasa yoki loyiha o‘chsa, barcha ma’lumot yo‘qoladi. BUG-001 bilan birga tiklash yo‘li ham zaif.
- **Recommended solution:**
  - Google Drive Apps Script’ni o‘rnatib, `TZ_OFFSITE_*` ni qo‘yish va "Hozir yuborish" bilan sinash.
  - Railway muddati tugashidan oldin ko‘chish rejasini tuzish.
- **Estimated complexity:** Easy (sozlash)
- **Regression risk:** Low
- **Verification plan:** Drive’da `.tzbackup` fayli paydo bo‘lishi va `server:restore` bilan sinov bazaga tiklanishi.

### BUG-014 — Kirish sahifasida bitta element fokusda ko‘rinmaydi; Tab tartibi tugmadan boshlanadi

- **Severity:** Low
- **Priority:** P3
- **Category:** Accessibility
- **Status:** Confirmed (kuzatildi). Elementning aniq selektori aniqlanmagan.
- **Confidence:** Medium
- **Environment:** L-UI, 390 px
- **Description:** Tab ketma-ketligi: `Kirish[focus visible] → "t•TelefonZona"[NO focus ring] → username → password → Kirish`. Brend belgisi fokus oladi, lekin fokus halqasi ko‘rinmaydi.
- **Evidence:** `A11Y-KEYBOARD` (`EVIDENCE/e2e-run.txt`)
- **Recommended solution:** Ko‘rinadigan `:focus-visible` uslubi yoki elementni fokus tartibidan chiqarish.
- **Estimated complexity:** Easy
- **Regression risk:** Low
- **Verification plan:** Klaviatura bilan Tab bosib, har bir fokusli elementda halqa ko‘rinishini tekshirish.

### BUG-015 — `app.js` bitta katta fayl, juda uzun qatorlar

- **Severity:** Info
- **Priority:** P4
- **Category:** Architecture / Maintainability
- **Status:** Static Finding
- **Confidence:** High
- **File:** `src/app.js` (921 qator, 154 KB, 30 ta qator 1 000 belgidan uzun, eng uzuni 2 858 belgi)
- **Description:** Ilovaning butun UI qismi bitta faylda. HTML template satrlar ichida va siqilgan uslubda yozilgan. Kod review va diff o‘qish qiyin, regressiya xavfi yuqori.
- **Recommended solution:** Sahifalar bo‘yicha modullarga ajratish. Faqat foydalanuvchi ruxsati bilan: CLAUDE.md framework almashtirmaslikni talab qiladi.
- **Estimated complexity:** Medium
- **Regression risk:** Medium

### BUG-016 — Ishlatilmaydigan va takroriy kod

- **Severity:** Info
- **Priority:** P4
- **Category:** Duplicate Code
- **Status:** Static Finding
- **Confidence:** Medium
- **Description:** To‘liq ro‘yxat [09_DUPLICATE_AND_DEAD_CODE.md](09_DUPLICATE_AND_DEAD_CODE.md) da. Asosiylari:
  - `model.js` dagi `metrics`, `expectedCash`, `saleDiscount` faqat testlarda ishlatiladi (CLAUDE.md ularni eski hisob deb belgilagan).
  - `CATEGORIES` (`model.js:6`) va `DEFAULT_CATEGORIES` (`admin.js`) bir xil ro‘yxat.
  - `MATERIALS` (`business.js:8`) ishlatilmaydi.
  - `TODAY` (`model.js:3`) ishlatilmaydi va modul yuklanganda bir marta hisoblanadi.
- **Recommended solution:** Tozalash bosqichida, testlar bilan birga.
- **Estimated complexity:** Easy
- **Regression risk:** Low

---

## Muammo emas deb topilganlar (yolg‘on signal yoki ataylab qilingan dizayn)

| Kuzatuv | Xulosa |
|---|---|
| Xodim `/api/connectors` ga 200 oladi | Faqat **o‘z** Claude ulanishlari (`server/http.js:213-216`). To‘g‘ri. |
| Xodim boshqa xodimning chekini ID orqali ochadi (200) | Qaytarish va almashtirish uchun mo‘ljallangan. Tannarx olib tashlanadi (`receiptFor`). ID tasodifiy. Info sifatida qayd etildi. |
| O‘z parolini almashtirgach eski cookie 401 | Server javobda yangi cookie beradi (`server/http.js:174`). To‘g‘ri. |
| To‘liq to‘lovda `received=0` | UI to‘liq to‘lovda summani savatdan oladi (`src/app.js:833`). To‘g‘ri. |
| Sotuvchi bosh sahifasida "foyda" so‘zi | Bu "Xizmat foydasini yozish" tugmasi (qoida 8). To‘g‘ri. |
| Login vaqti farqi (197 ms va ~100 ms) | Decoy hash bor (`server/auth.js:169`). Birinchi so‘rovdagi farq isitish bilan izohlanadi, tasdiqlanmadi. |

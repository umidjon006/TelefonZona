# 10 — Tuzatish rejasi (Roadmap)

Hech narsa tuzatilmagan. Bu reja foydalanuvchi ruxsat bergandan keyin bajariladi.

## Phase 1 — Critical / zudlik bilan (kod o‘zgarmaydi)

- **Bug:** BUG-013.
- **Ishlar:**
  1. Otabekning Google hisobida Apps Script’ni o‘rnatish.
  2. Railway’da `TZ_OFFSITE_URL`, `TZ_OFFSITE_TOKEN`, `TZ_OFFSITE_KEY` ni qo‘yish.
  3. "Hozir yuborish" tugmasini bosish.
  4. Drive’dagi faylni sinov bazaga `server:restore` bilan tiklash.
  5. Railway muddati tugashidan oldin ko‘chish rejasini tuzish.
- **Fayllar:** yo‘q (faqat sozlama).
- **Murakkablik:** Easy. **Regressiya xavfi:** Low.
- **Qabul mezoni:** Drive’da kunlik `.tzbackup` paydo bo‘ladi va undan tiklash ishlaydi.

## Phase 2 — High priority

- **Bug’lar:** BUG-001, BUG-010, BUG-002 (birinchi qism).
- **Ishlar:**
  1. Tiklash va jonli tekshiruvni 8 MB import chegarasidan ajratish (import fayli uchun alohida, kattaroq yoki oqimli chegara).
  2. `audit` ni holatdan alohida SQLite jadvaliga ko‘chirish. Migratsiya mavjud yozuvlarni saqlashi shart.
  3. `operations` ni 90 kun bo‘yicha tozalash.
  4. Holat 6 MB ga yetganda Otabekka ogohlantirish berish.
- **Fayllar:** `src/backup.js`, `server/store.js`, `server/db.js`, `src/model.js` (`log`), `server/view.js`, `server/cli.js`, tegishli testlar.
- **Bog‘liqlik:** Phase 1 dan keyin, zaxira bilan himoyalangan holda.
- **Murakkablik:** Medium. **Regressiya xavfi:** Medium (audit tarixi ko‘rinishi, MCP effektlari).
- **Qabul mezoni:** 15 000 savdoli sintetik baza export va restore qilinadi, tekshiruv ishlaydi, savdo yozish 3 000 savdodagidan sekin emas.

## Phase 3 — Security

- **Bug’lar:** BUG-004, BUG-012, BUG-005, BUG-003 (biznes qarori bilan).
- **Ishlar:**
  - Hisob qulfini IP + hisob juftligiga bog‘lash va bosqichma-bosqich kechiktirish.
  - Barcha loginlar uchun bir xil javob.
  - Proksi IP manbasini aniqlashtirish.
  - Tannarxni faqat mahsulot egasiga yuborish (Otabek tasdiqlasa).
- **Fayllar:** `server/auth.js`, `server/http.js` (`clientIp`), `server/view.js`, `server/mcp.js` (`search_products`), testlar.
- **Murakkablik:** Easy–Medium. **Regressiya xavfi:** Low.
- **Qabul mezoni:** Bir IP’dan hujum qilinganda boshqa IP’dan kirish mumkin; xodim boshqa egalar partiyasida `cost` olmaydi.

## Phase 4 — Performance

- **Bug’lar:** BUG-002 (asosiy qism), BUG-006.
- **Ishlar:**
  1. Statik fayllarni gzip yoki brotli bilan siqish va versiyali keshlash.
  2. Savdo, kirim va harakatlarni jadvallarga bo‘lish.
  3. Boshliqqa davr bo‘yicha holat yuborish.
- **Fayllar:** `server/http.js`, `sw.js`, `server/store.js`, `server/view.js`, `src/api.js`, `src/app.js`.
- **Murakkablik:** Hard (2-band). **Regressiya xavfi:** High. To‘liq regressiya kerak.
- **Qabul mezoni:** Birinchi yuklash 1 MB dan kichik, yozish 15 000 savdoda 50 ms dan tez.

## Phase 5 — Logic va workflow

- **Bug’lar:** BUG-009, BUG-008, BUG-011.
- **Ishlar:**
  - G‘ilof bo‘lmagan mahsulotda nom + model ko‘rsatish.
  - Maydon bo‘yicha aniq xato xabarlari.
  - Export fayli nomida mahalliy sana.
- **Fayllar:** `src/catalog.js`, `src/app.js` (`title`), `src/business.js`, `src/inventory-entry.js`, `server/http.js:225`.
- **Murakkablik:** Easy. **Regressiya xavfi:** Medium (qidiruv va guruhlash).

## Phase 6 — UI/UX va accessibility

- **Bug’lar:** BUG-014, shuningdek rang kontrasti va screen reader tekshiruvi.
- **Ishlar:** fokus halqasi; kontrastni o‘lchash; modal fokus tutqichi.
- **Fayllar:** `src/style.css`, `src/responsive.css`, `src/themes.css`.
- **Murakkablik:** Easy. **Regressiya xavfi:** Low.

## Phase 7 — Kodni tozalash

- **Bug’lar:** BUG-016, BUG-015, BUG-007.
- **Ishlar:**
  - Ishlatilmaydigan eski funksiyalarni testlari bilan olib tashlash.
  - Takroriy ro‘yxatlarni birlashtirish.
  - Oddiy loglarni stdout’ga yozish.
  - `app.js` ni sahifa modullariga bo‘lish (ixtiyoriy, foydalanuvchi ruxsati bilan).
- **Murakkablik:** Easy / Medium. **Regressiya xavfi:** Low / Medium.

## Phase 8 — Regression testing

- `npm run check`, `npm test`, `AUDIT/EVIDENCE/api.mjs`, `e2e.mjs`, `perf.mjs` ni qayta ishga tushirish.
- E2E skriptini doimiy test to‘plamiga aylantirish (hozir u faqat audit vositasi).

## Phase 9 — Production readiness

- Tashqi zaxira va tiklash mashqi (oyiga bir marta).
- Doimiy hosting va domen (Contabo rejasi).
- Monitoring: `/api/health` uchun tashqi uptime tekshiruvi; loglar darajasi to‘g‘rilangan bo‘lishi (BUG-007).
- Haqiqiy telefonlarda (Android Chrome, iPhone Safari) qo‘lda sinov.

## Qaysi tuzatish boshqa muammolarni ham hal qiladi

`audit` ni holatdan chiqarish (Phase 2.2) bir vaqtda uchta muammoga yordam beradi:
- BUG-001: chegaraga kechroq yetiladi;
- BUG-002: yozish va yuklash yengillashadi;
- BUG-010: audit cheksiz o‘sishi to‘xtaydi.

Shuningdek, Drive zaxira fayli kichrayadi.

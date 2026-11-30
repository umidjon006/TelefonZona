# 12 — Tekshirilmagan qismlar va cheklovlar

| Nima | Sabab | Nima kerak |
|---|---|---|
| Haqiqiy iPhone Safari va Android Chrome | Audit muhitida qurilma yo‘q; faqat headless Chrome emulyatsiyasi ishlatildi | Otabek va xodimlar telefonida qo‘lda sinov ro‘yxati |
| Firefox, WebKit/Safari, Edge | Firefox o‘rnatilgan, lekin avtomatlashtirish (WebDriver BiDi) sozlanmadi; WebKit va Edge yo‘q | Playwright (tashqi paket — loyiha qoidasiga ko‘ra faqat audit muhitida) |
| Landscape, touch imo-ishoralari | Vaqt va vosita | Haqiqiy qurilma |
| 37 ta formadan 32 tasi brauzerda (qarz to‘lovi, qaytarish, tuzatish, kunni yopish, ijara, kirim topshirig‘i va boshqalar) | Hajm katta; bu formalar mantiqi 174 ta unit testda va API orqali qisman tekshirilgan | E2E to‘plamini kengaytirish |
| Claude ilovasi orqali haqiqiy connector | Claude ilovasini avtomatlashtirib bo‘lmaydi | Otabek ulab, "Do‘kon holatini ko‘rsat" bilan sinashi |
| Haqiqiy Google Drive zaxirasi | Apps Script hali o‘rnatilmagan, sirlar foydalanuvchida | Phase 1 |
| Production’da kirish, qulf, IP spoof, yuklama | Real foydalanuvchilarni qulflash va ma’lumotga zarar xavfi; ruxsat yo‘q | Staging nusxa |
| Rang kontrasti, screen reader, modal fokus tutqichi | Vosita (axe, NVDA/VoiceOver) ishlatilmadi | axe-core skani va qo‘lda VoiceOver |
| Uzoq muddatli xotira oqishi, ko‘p tab sinxronlash | Vaqt | Bir necha soatlik soak test |
| 15 000+ savdo bilan server yozish vaqti | 9 000 savdoni xotirada qurish 5 daqiqadan oshdi; 9 000 da `readBackup` to‘xtatdi | Tez generator (to‘g‘ridan-to‘g‘ri JSON) bilan alohida o‘lchov |
| `npm audit` | Tarmoq cheklovi (`registry.npmjs.org` bloklangan); tashqi paket yo‘q | Shart emas |
| Lint va type check | Loyihada sozlanmagan | ESLint yoki `tsc --checkJs` (ixtiyoriy) |
| Toshkentdan production kechikishi | Audit kompyuterining joylashuvi noma’lum | Telefondan o‘lchov |

## Audit davomida qilingan narsalar

- Loyiha kodiga **hech qanday o‘zgartirish kiritilmadi**. Faqat `AUDIT/` papkasi yaratildi.
- Production’da faqat GET so‘rovlar yuborildi: `/`, `/src/app.js`, `/api/health`.
- Mahalliy sinovlar vaqtinchalik papkalarda (`/tmp/claude-1000/tz-audit-*`, `tz-e2e-*`) bajarildi. Real ma’lumotga tegilmadi.
- Brauzer testi Chrome’ning Unix socket talabi tufayli buyruqlar sandbox’idan tashqarida ishga tushirildi. Test faqat localhost bilan ishladi.
- Hisobotlarda sir yo‘q. Test parollari to‘qima bo‘lib, faqat audit skriptlarida bor.

## Audit skriptlarini qayta ishga tushirish

```bash
node AUDIT/EVIDENCE/api.mjs
```

```bash
node AUDIT/EVIDENCE/e2e.mjs
```

```bash
node AUDIT/EVIDENCE/perf.mjs 300 3000
```

`e2e.mjs` va `perf.mjs` skriptlari `cdp.mjs` ni va mutlaq yo‘llarni (`/home/umidjon/TelefonZona`, `/tmp/claude-1000/audit`) ishlatadi. Boshqa kompyuterda bu yo‘llarni moslash kerak.

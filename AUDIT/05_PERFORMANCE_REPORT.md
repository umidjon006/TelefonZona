# 05 — Tezlik hisoboti

Barcha raqamlar o‘lchangan. Taxminiy qiymatlar alohida belgilangan.

## O‘lchangan ko‘rsatkichlar

| Ko‘rsatkich | Qiymat | Muhit | Dalil |
|---|---|---|---|
| TTFB (kirish sahifasi) | 4 ms | localhost | `e2e-run.txt` `PERF-LOAD` |
| FCP / LCP | 800 / 800 ms | localhost, headless Chrome | shu |
| CLS | 0 | shu | shu |
| So‘rovlar soni / hajm | 25 ta / 379 KB (siqilmagan, decoded 393 KB) | shu | shu |
| Tashqi so‘rovlar | `fonts.googleapis.com` | shu | shu |
| Sekin tarmoq (150 ms RTT, 1,6 Mbit, keshsiz) | 1 123 ms gacha `load` | headless Chrome emulyatsiyasi; service worker ta’sir qilgan bo‘lishi mumkin | `PERF-SLOW3G` |
| Production `app.js` | TTFB 0,45 s, jami 0,80 s, 154 717 B, siqilmagan | Railway (Amsterdam) | curl |
| Production `/api/health` | TTFB 0,49 s | Railway | curl |
| `/api/state` (kichik ma’lumot) | 1,2–2,1 ms | localhost | `PERF-STATE` |
| 3 000 savdo: savdo yozish | 157–179 ms | `:memory:` SQLite | `perf-3k.txt` |
| 3 000 savdo: holat hajmi | 4,10 MB | shu | shu |
| 3 000 savdo: `readBackup` | 102 ms | shu | shu |
| 3 000 savdo: `businessReport` (umumiy davr) | 25 ms | shu | shu |
| Boshliq / sotuvchi holati (3 000 savdo) | 4,11 MB / 0,86 MB | shu | shu |
| Xotiradagi `sale.record` | 7,6 → 21,4 → 42,2 ms (0 / 3 000 / 6 000 savdo) | shu | `perf-9k.txt` |
| 9 000 savdo: holat | 11,81 MB, tekshiruvdan o‘tmaydi | shu | shu |
| Node heap (3 000 savdo) | 94 MB | shu | `perf-3k.txt` |

**Production’dagi 0,45 s TTFB haqida:** bu asosan tarmoq (Toshkent–Amsterdam yo‘li va TLS). Server ishlash vaqti localhost’da 2 ms dan kam. Toshkent’dan o‘lchanmagan: audit kompyuterining joylashuvi noma’lum.

## Eng sekin joylar va sabablari

1. **Har bir yozish amali** (`POST /api/commands`, MCP `commit_change`). Har safar quyidagilar bajariladi:
   - `atomic()` → `structuredClone` (butun holat);
   - `JSON.stringify` + `UPDATE app_state`;
   - `readBackup` bilan butun holat tekshiruvi;
   - `operations` jadvaliga javob yoziladi.

   Vaqt holat hajmiga chiziqli bog‘liq (BUG-002).
2. **Boshliqning birinchi yuklanishi.** `viewFor` boshliqqa butun holatni beradi: 3 000 savdoda 4,11 MB. Keyingi so‘rovlar `since` delta bilan juda kichik (30 bayt), bu yaxshi.
3. **Claude `prepare_*`.** Har bir taklif nusxada sinab ko‘riladi, u ham butun holatni klonlaydi.

## Keraksiz so‘rovlar

- Polling: brauzer `state?since=` ni muntazam so‘raydi. Javobi kichik, katta muammo emas.
- Sessiya yopilganda polling bir necha marta `401` oladi, keyin kirish ekraniga o‘tadi (`NET-FAIL`: 7 ta `401`). Zararsiz, lekin konsolda qizil xatolar ko‘rinadi.

## Resurs sarfi

Kichik ma’lumotda resurs sarfi past. 3 000 savdoda 94 MB heap. Uzoq muddatli xotira oqishi o‘lchanmagan (12-fayl).

## Optimallashtirish imkoniyatlari

1. `audit` ni holatdan chiqarish: holat hajmini sezilarli kamaytiradi. Taxmin: har savdo bir nechta audit yozuvi qo‘shadi.
2. Savdo, harakat va kirimlarni SQLite jadvallariga bo‘lish (BUG-002).
3. Statik fayllarni siqish va keshlash (BUG-006).
4. `operations` ni muddat bo‘yicha tozalash (BUG-010).
5. Boshliqqa ham davr bo‘yicha qisman holat yuborish.

## Tekshirilmaganlar

- Haqiqiy telefon CPU’sida INP.
- 15 000 dan ortiq savdo bilan to‘liq server yuklamasi.
- Bir vaqtda 3 ta foydalanuvchining uzoq muddatli ishi.
- Production’da yuklama testi: ataylab qilinmadi.

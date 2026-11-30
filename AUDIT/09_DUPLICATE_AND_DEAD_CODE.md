# 09 — Takroriy va ishlatilmaydigan kod

**Usul:** har bir `export` qilingan nom production fayllarida (`src`, `server`, `scripts`, `sw.js`) va testlarda qidirildi. Natija: `EVIDENCE/unused-exports.txt`.

Ko‘p nomlar faqat o‘z faylida ishlatiladi, ya‘ni keraksiz `export` qilingan. Bu xato emas, lekin kod tozaligiga ta’sir qiladi.

## Haqiqatan ishlatilmaydigan yoki faqat testda ishlatiladigan kod

| Joy | Nom | Holat |
|---|---|---|
| `src/model.js:33` | `metrics` | Faqat testlarda. CLAUDE.md: yangi UI uchun `businessReport` ishlatiladi (eski hisob) |
| `src/model.js:54` | `expectedCash` | Faqat `tests/accounting.test.mjs`. Eski hisob |
| `src/model.js:31` | `saleDiscount` | Faqat `tests/negotiated-prices.test.mjs` |
| `src/model.js:3` | `TODAY` | Hech qayerda ishlatilmaydi; modul yuklanganda bir marta hisoblanadi. `app.js` o‘zining `TODAY` sini ishlatadi |
| `src/model.js:6` | `CATEGORIES` | Ishlatilmaydi; `src/admin.js` dagi `DEFAULT_CATEGORIES` bilan bir xil ro‘yxat (takror) |
| `src/business.js:8` | `MATERIALS` | Ishlatilmaydi (`DEFAULT_MATERIALS` ning taxallusi) |
| `src/catalog.js` | `productsByCode` | Faqat testda. Skaner talab qilinmagan (qoida 6) |

## Takroriy yordamchilar

| Yordamchi | Joylar | Izoh |
|---|---|---|
| `esc` (HTML escape) | `src/app.js:38`, `server/http.js:267` | Ikki muhit uchun alohida, mantiqi bir xil. Kichik takror |
| `money` (formatlash) | `src/app.js:39`, `server/mcp-write.js:206` | Shu kabi |
| Kategoriyalar ro‘yxati | `src/model.js:6`, `src/admin.js` | To‘liq takror |
| "Kun boshlanishi" sanasi | `model.currentDate`, `business.localDate` | Ikki xil funksiya bir maqsadda (ikkalasi ham `Asia/Tashkent`) |

## Faqat o‘z faylida ishlatiladigan export’lar

`STAFF_CATALOG_KINDS`, `ApiError`, `purchaseLot`, `DEFAULT_THEME`, `applyTheme`, `USERNAME_PATTERN`, `hashPassword`, `verifyPassword`, `productLabel`, `WRITE_TOOL_NAMES`, `SERVER_INFO`, `redirectAllowed`, `FRONTEND_FILES`, `ICON_PATTERN`.

Bular xato emas, o‘chirish ham shart emas. Kelajakda testlar uchun kerak bo‘lishi mumkin.

## Texnik qarz

- `src/app.js`: 921 qator, 154 KB, 30 ta qator 1 000 belgidan uzun (BUG-015).
- Holat modeli bitta JSON (BUG-002) — eng katta texnik qarz.
- `src/model.js` da eski `checkout`/`refund` hali `business.js` ichidan chaqiriladi (`business.js:77`, `business.js:113`). Ular ishlatiladi, demak o‘lik kod emas, lekin eski va yangi qatlam aralash.

## Debug izlari

`TODO`, `FIXME` va `debugger` topilmadi. `console.log` faqat CLI, server start va build xabarlarida (kerakli).

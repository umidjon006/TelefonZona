# 02 — To‘liq audit hisoboti

**Sana:** 2026-11-30. **Commit:** `5143dc0`. **Rejim:** AUDIT ONLY, hech narsa tuzatilmagan.

Bu fayl hisobotning umumiy tuzilmasi. Har bir bo‘limning to‘liq matni alohida faylda.

## A. Executive Summary

Qarang: [00_EXECUTIVE_SUMMARY.md](00_EXECUTIVE_SUMMARY.md).

## B. Audit statistikasi

| Ko‘rsatkich | Qiymat |
|---|---|
| Aniqlangan sahifalar va ekranlar | 16 (13 ta sahifa + kirish, parol almashtirish, `/authorize`) |
| Tekshirilgan sahifalar | 14 to‘liq + 2 qisman |
| Aniqlangan funksiyalar | 40 ta buyruq + 37 ta forma + 57 ta MCP vositasi |
| Brauzerda tekshirilgan formalar | 5 / 37 |
| API endpointlar | 23 (OAuth/MCP bilan); amalda 17, qisman 4 |
| Mavjud avtomatik testlar | 174 (174 PASS) |
| Audit API va xavfsizlik tekshiruvlari | 108: 90 PASS, 3 FAIL, 15 INFO |
| Audit brauzer tekshiruvlari | 56: 43 PASS, 0 FAIL, 13 INFO |
| Tezlik o‘lchovlari | 2 ta yuklama ssenariysi + yuklash va prod o‘lchovlari |
| Skrinshotlar | 23 |
| Umumiy qamrov (taxminiy) | ~60% (hisob 04-faylda) |
| Topilgan muammolar | 16 |

**API FAIL’lar haqida:** 3 ta FAIL’dan 2 tasi (`/api/connectors`) dizayn bo‘yicha to‘g‘ri deb topildi. 1 tasi BUG-003.

## C. Muammolar xulosasi

| Daraja | Soni | ID |
|---|---|---|
| Critical | 0 | — |
| High | 3 | BUG-001, BUG-002, BUG-013 |
| Medium | 4 | BUG-003, BUG-004, BUG-005 (Suspected), BUG-009 |
| Low | 7 | BUG-006, BUG-007, BUG-008, BUG-010, BUG-011, BUG-012, BUG-014 |
| Info | 2 | BUG-015, BUG-016 |
| Tasdiqlangan | 11 | |
| Statik topilma | 4 | BUG-010, BUG-011, BUG-015, BUG-016 |
| Shubha | 1 | BUG-005 |

## D. Barcha muammolar

Qarang: [03_BUG_LIST.md](03_BUG_LIST.md).

## E. Tezlik

Qarang: [05_PERFORMANCE_REPORT.md](05_PERFORMANCE_REPORT.md).

## F. Mantiq va jarayonlar

Qarang: [08_LOGIC_AND_WORKFLOW_REPORT.md](08_LOGIC_AND_WORKFLOW_REPORT.md).

## G. Takroriy va o‘lik kod

Qarang: [09_DUPLICATE_AND_DEAD_CODE.md](09_DUPLICATE_AND_DEAD_CODE.md).

## H. Xavfsizlik

Qarang: [06_SECURITY_REPORT.md](06_SECURITY_REPORT.md).

## I. UI/UX

Qarang: [07_UI_UX_REPORT.md](07_UI_UX_REPORT.md).

## J. Sog‘lik bahosi

Qarang: [11_PROJECT_HEALTH_SCORE.md](11_PROJECT_HEALTH_SCORE.md). Umumiy baho: ~69/100.

## K. Tekshirilmagan qismlar

Qarang: [12_TEST_LIMITATIONS.md](12_TEST_LIMITATIONS.md).

## Tuzatish rejasi

Qarang: [10_FIX_ROADMAP.md](10_FIX_ROADMAP.md).

---

## Yakuniy savollarga javoblar

**Loyiha hozir qanday holatda?**
Ishlaydi, barqaror va xavfsiz. Production’da ishlab turibdi. Asosiy xavf — o‘sish va zaxira.

**Qaysi funksiyalar ishlayapti?**
Amalda tekshirilganlari:
- kirish, majburiy parol almashtirish, hisob ochish va o‘chirish;
- 13 ta sahifa;
- savdo va mahsulot qo‘shish;
- offline xabari, sessiya tugashi;
- rol cheklovlari, CSRF, XSS va path traversal himoyasi;
- idempotentlik, parallel sotuvda qoldiq to‘g‘riligi;
- 13 ta ekran kengligi.

**Qaysi funksiyalar ishlamayapti yoki noto‘g‘ri ishlaydi?**
- Taxminan 6 000 savdodan keyin zaxirani tiklash (BUG-001).
- G‘ilof bo‘lmagan mahsulot nomi ko‘rsatilishi (BUG-009).
- Tannarx ko‘rinishi siyosati (BUG-003).

**Qayerda lag bor?**
Hozircha yo‘q. Ma’lumot o‘sgan sari har bir yozish (3 000 savdoda 160 ms) va boshliqning birinchi yuklanishi (4 MB) sekinlashadi. Sababi bitta JSON holat (BUG-002).

**Qayerda mantiqiy xato bor?**
BUG-009, BUG-003 (ruxsat nomi va haqiqiy ta’siri farqli), BUG-001, BUG-008, BUG-011.

**Qayerda takroriy ish bor?**
- Kategoriyalar ro‘yxati ikki joyda.
- `esc` va `money` frontend va serverda alohida.
- Eski `metrics`, `expectedCash`, `saleDiscount` faqat testlarda.

**Qayerda xavfsizlik muammosi bor?**
BUG-004 (qulf orqali DoS), BUG-003, BUG-005 (shubha), BUG-012.

**Birinchi nimani tuzatish kerak?**
1. Tashqi zaxirani yoqish (BUG-013).
2. Tiklash chegarasini ajratish va `audit` ni holatdan chiqarish (BUG-001, BUG-010).

**Qaysi tuzatish boshqa muammolarni ham hal qiladi?**
`audit` ni holatdan chiqarish BUG-001, BUG-002 va BUG-010 ga birdan yordam beradi.

**Production uchun tayyormi?**
Shartli ha. Hozirgi hajmda ishlatish mumkin, lekin tashqi zaxira darhol kerak. Taxminan 4–5 oy ichida esa saqlash tuzilishini yangilash kerak.

**Qancha qismi amalda tekshirildi?**
~60%.

**Qaysi qismlar hali tekshirilishi kerak?**
- Haqiqiy telefonlar va boshqa brauzerlar.
- Qolgan 32 ta forma brauzerda.
- Haqiqiy Claude connector va Google Drive.
- Accessibility: kontrast va screen reader.
- Uzoq muddatli sinov.

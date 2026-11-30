# 11 — Loyiha sog‘lig‘i bahosi

**Usul:** har bir toifa 0–100. Umumiy baho — baholangan toifalarning oddiy o‘rtachasi. "Yetarli tekshirilmagan" toifalar o‘rtachaga kiritilmadi.

| Toifa | Baho | Asos |
|---|---|---|
| Functionality | 85 | 13/13 sahifa, asosiy jarayonlar (kirish, hisob, sotuv, mahsulot, offline xabari) ishladi; BUG-009 |
| Stability | 85 | Butun audit davomida JS xatosi yo‘q, 5xx yo‘q; poyga holatida qoldiq to‘g‘ri |
| Performance | 55 | Hozir tez (2 ms API, LCP 0,8 s), lekin 3 000 savdoda 160 ms yozish va 4 MB yuklash; siqish yo‘q |
| Security | 80 | Kuchli asos; DoS qulfi, tannarx ko‘rinishi, proksi IP shubhasi |
| UI/UX | 80 | Izchil mobil dizayn, aniq xabarlar; BUG-009, BUG-008 |
| Responsive design | 92 | 13 ta kenglik, 8 ta sahifa, siljish yo‘q. Haqiqiy qurilmalarda sinalmagan |
| Accessibility | — | Yetarli tekshirilmagan (kontrast va screen reader yo‘q). Ko‘rilgan qismi yaxshi |
| Code quality | 65 | Testlar yaxshi (174 ta), lekin `app.js` juda zich; eski va yangi qatlam aralash |
| Architecture | 55 | Umumiy buyruqlar registri yaxshi; bitta JSON holat o‘sishga mos emas |
| Database quality | 55 | WAL, FULL sync, tranzaksiyalar, idempotentlik yaxshi; asosiy ma’lumot jadvallarga bo‘linmagan, `operations` cheksiz o‘sadi |
| Business logic | 85 | Kelishilgan qoidalarga deyarli to‘liq mos (FIFO, UZS, vaqt zonasi, sabab bilan istisno) |
| Maintainability | 60 | Hujjatlar juda yaxshi; `app.js` va bitta JSON qiyinlashtiradi |
| Scalability | 35 | 8 MB chegarasi va chiziqli o‘sish (BUG-001/002) |
| Error handling | 80 | Offline, sessiya tugashi va validatsiya xabarlari aniq; loglar darajasi noto‘g‘ri |
| Test coverage | 70 | 174 ta unit/integration test; E2E to‘plami yo‘q; audit qamrovi ~60% |
| Production readiness | 50 | Ishlaydi, HTTPS va xavfsizlik bor; tashqi zaxira yo‘q, sinov tarifida, o‘sish chegarasi |

## Umumiy baho

15 ta baholangan toifa yig‘indisi: 85+85+55+80+80+92+65+55+55+85+60+35+80+70+50 = **1 032**.

1 032 ÷ 15 = **68,8 → ~69 / 100**.

**Xulosa:** bugungi kichik do‘kon ishi uchun yaxshi va xavfsiz. Uzoq muddat va o‘sish uchun saqlash tuzilishini o‘zgartirish va zaxirani yoqish zarur.

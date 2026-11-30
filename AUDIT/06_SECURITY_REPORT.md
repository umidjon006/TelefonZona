# 06 — Xavfsizlik hisoboti

Testlar faqat mahalliy izolyatsiyalangan serverda bajarildi. Production’da faqat sarlavhalar o‘qildi. Dalil: `EVIDENCE/api-security-run.txt` (90 PASS, 3 FAIL; FAIL’lardan 2 tasi dizayn bo‘yicha to‘g‘ri chiqdi, 03-faylning oxiriga qarang).

## Umumiy baho

Kichik ichki tizim uchun himoya darajasi **yaxshi**. OWASP Top 10 bo‘yicha jiddiy ochiq teshik topilmadi. Asosiy kamchiliklar:
- hisob qulfi orqali xizmatni to‘xtatish (DoS);
- sotuvchilarga ortiqcha ma’lumot (tannarx) yuborilishi;
- zaxira va uzluksizlik (BUG-013).

## Tekshirilgan va ishonchli himoyalar

| Mavzu | Holat | Dalil |
|---|---|---|
| Parol saqlash | scrypt, decoy hash, kirish so‘rovida 256 belgi chegarasi | `server/auth.js:160-175` |
| Parol siyosati | ≥10 belgi; login, ism va do‘kon nomini o‘z ichiga olmaydi; oddiy parollar rad etiladi | `AUTH-POLICY` 5/5 |
| Majburiy almashtirish | Vaqtinchalik parol bilan hech qanday API ishlamaydi (403 `password_change_required`) | `AUTH-GATE` |
| Sessiya | Tasodifiy 32 bayt; bazada xesh holida; HttpOnly, SameSite=Strict, prod’da Secure va HSTS | `AUTH-COOKIE`, prod curl |
| CSRF | `X-TZ-Client: web` sarlavhasi + Origin tekshiruvi | `SEC-CSRF1/2` |
| XSS | Barcha chiqishlar `esc()` orqali; qat’iy CSP (`script-src 'self'` + hash) | `SEC-XSS` (payload ishlamadi) |
| SQL injection | Hamma joyda prepared statement | Kod ko‘rigi `server/*.js` |
| Path traversal | Statik fayllar allowlist orqali beriladi | `SEC-PT` 12/12 |
| Prototype pollution | `assertPlain` → 400 | `SEC-PROTO` |
| Kirishga ruxsat (access control) | Server tomonida tekshiriladi (`boss` bayrog‘i, `requirePermission`); 14/14 rad etildi | `AUTHZ*` |
| Idempotentlik va poyga holati | Bitta yozuvchi, `opId` | `API-IDEMPOTENT`, `CONC-OVERSELL` |
| OAuth | DCR redirect allowlist, PKCE S256, bir martalik kodlar, refresh tokenni qayta ishlatishni aniqlash | `OAUTH-*`, unit testlar |
| MCP | Sirlar va hisoblarni boshqaruvchi vositalar yo‘q; yozish ikki bosqichli | U `mcp-*.test` |
| Loglar | Parol va tokenlar logga tushmaydi | `LOG-SECRETS` |
| Export | Parol xeshlari kirmaydi | `API-EXPORT` |
| Drive zaxirasi | AES-256-GCM, scrypt KDF, token ≥24 belgi, faqat script.google.com | U `offsite.test` |

## Topilgan kamchiliklar

| ID | Daraja | Qisqacha |
|---|---|---|
| BUG-004 | Medium | 5 ta xato → hisob 15 daqiqaga qulflanadi (to‘g‘ri parol ham rad etiladi). Login taxmin qilinadi → boshliqqa qarshi DoS |
| BUG-003 | Medium | Standart ruxsatli sotuvchi barcha mahsulotlar partiyalarining tannarxini oladi |
| BUG-005 | Medium (Suspected) | Proksi IP: `X-Forwarded-For` ning birinchi qiymati mijoz nazoratida; prod’da tasdiqlanmagan |
| BUG-012 | Low | Qulf xabari hisob mavjudligini bildiradi |
| BUG-013 | High (uzluksizlik) | Tashqi zaxira yo‘q |
| — | Info | `/register` ochiq, lekin IP bo‘yicha cheklangan va 200 ta mijoz bilan chegaralangan. Ko‘p IP’dan hujum qilinsa, eski mijozlar o‘chib ketishi mumkin. Connector qayta ulanadi. Statik topilma. |
| — | Info | Sotuvchi boshqa sotuvchi chekini ID bo‘yicha o‘qiy oladi (tannarxsiz). Dizayn bo‘yicha. |
| — | Info | Google Fonts: har ochilishda Google’ga so‘rov ketadi (maxfiylik va tashqi bog‘liqlik). |

## Bog‘liqliklar

Tashqi npm paketlari yo‘q, shuning uchun bog‘liqlik zaifliklari xavfi deyarli nol. `npm audit` tarmoq cheklovi tufayli ishlamadi, lekin tekshiradigan narsa ham yo‘q. Node.js 24.22 ishlatiladi.

## Tavsiya etiladigan himoya choralari

1. Qulfni IP + hisob juftligiga bog‘lash va bosqichma-bosqich kechiktirish. Boshliqqa urinishlar haqida eslatma (BUG-004).
2. Tannarx ko‘rinishini mahsulot egasiga bog‘lash, biznes qaroridan keyin (BUG-003).
3. Proksi IP manbasini aniqlashtirish (BUG-005).
4. Tashqi zaxirani yoqish (BUG-013).
5. Ixtiyoriy: Otabek hisobi uchun ikki bosqichli tasdiq (masalan, TOTP).

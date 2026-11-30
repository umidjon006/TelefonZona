# 04 — Test qamrovi jadvali

**Natija belgilari:** PASS, FAIL, PARTIAL, BLOCKED, NOT TESTED, N/A.

**Dalil manbalari:**
- **U:** `EVIDENCE/test.txt` (174 ta unit/integration test).
- **A:** `EVIDENCE/api-security-run.txt`.
- **E:** `EVIDENCE/e2e-run.txt` va `screens/`.
- **P:** `perf-*.txt`.

## A. Avtomatik testlar va build

| ID | Funksiya | Ssenariy | Natija | Dalil |
|---|---|---|---|---|
| T-01 | Syntax check | `npm run check` (40 ta fayl) | PASS | `check.txt` |
| T-02 | Unit + integration | `npm test`: 174/174, 14,4 s | PASS | `test.txt` |
| T-03 | Build | `npm run build` → `dist/` 452 KB | PASS | `build.txt` |
| T-04 | Lint / type check | Loyihada sozlanmagan | N/A | — |
| T-05 | E2E test to‘plami | Loyihada yo‘q; audit uchun alohida skript yozildi | PARTIAL | E |

## B. Sahifalar (brauzer, 390 px, Otabek)

| ID | Sahifa | Ssenariy | Natija | Bug | Dalil |
|---|---|---|---|---|---|
| P-01 | Kirish | Forma, noto‘g‘ri parol xabari | PASS | — | E `UI-LOGIN*` |
| P-02 | Majburiy parol | Vaqtinchalik → yangi; joriy parol so‘ralmaydi; mos kelmaslik rad etiladi | PASS | — | E `UI-FORCE*` |
| P-03…P-15 | 13 ta sahifa | Menyudan ochish, sarlavha, gorizontal siljish, JS xatolari | PASS (13/13) | BUG-009 (dashboard) | E `UI-PAGE-*`, `screens/boss-*.png` |
| P-16 | Mahalliy demo (`npm run dev`) | Ochilishi, rol tanlagich, xatolar | PARTIAL (faqat ochilish) | — | E `DEMO-LOAD` |
| P-17 | `/authorize` | Plain PKCE rad etiladi | PARTIAL | — | A `OAUTH-PKCE` |

## C. Asosiy foydalanuvchi jarayonlari

| ID | Jarayon | Rol | Natija | Bug | Dalil |
|---|---|---|---|---|---|
| F-01 | Birinchi hisob → parol almashtirish → dashboard | Otabek | PASS | — | E |
| F-02 | Otabek xodimga hisob ochadi → xodim kiradi → parolini almashtiradi | Otabek, Boybek | PASS | — | A `ACC-*`, E `ROLE-SELLER-NAV` |
| F-03 | Savatga qo‘shish → narx → to‘lov → chek | Otabek | PASS | — | E `UI-CART`, `UI-SALE-DOUBLE` |
| F-04 | Sotuv formasini ikki marta tez yuborish | Otabek | PASS (1 ta sotuv) | — | E |
| F-05 | UI’dan yangi mahsulot ("Boshqa mahsulot") | Otabek | PASS | BUG-009 | E `UI-PRODUCT-SAVE` |
| F-06 | G‘ilof guruhi modali va model takliflari (31 ta Apple modeli) | Otabek | PARTIAL (ochildi, saqlanmadi) | — | E `UI-CASE-MODELS` |
| F-07 | Sahifani yangilash → sessiya saqlanadi | Otabek | PASS | — | E `UI-RELOAD` |
| F-08 | Offline holatda sotuv | Otabek | PASS (aniq xabar chiqdi, ma’lumot yo‘qolmadi) | — | E `ERR-OFFLINE` |
| F-09 | Sessiya boshqa joydan yopilganda | Otabek | PASS (kirish ekrani) | — | E `ERR-SESSION` |
| F-10 | Qarz → eslatma | Otabek | PASS (eslatma chiqdi) | — | `screens/boss-dashboard-1440.png` |
| F-11 | Qarz to‘lovi, qaytarish, tuzatish, bekor qilish (UI) | — | NOT TESTED (brauzerda) | — | Faqat U |
| F-12 | Kunni yopish, ijara, kirim topshirig‘i (UI) | — | NOT TESTED (brauzerda) | — | Faqat U |
| F-13 | Mavzu almashtirish | Otabek | PARTIAL (4 ta variant bor, almashtirish bosilmadi) | — | E `UI-THEMES` |
| F-14 | Zaxira export | Otabek | PASS (API) | BUG-001 | A `API-EXPORT` |
| F-15 | Zaxira import / restore | — | PARTIAL (U; >8 MB rad etiladi) | BUG-001 | P |
| F-16 | Google Drive zaxirasi | — | PARTIAL (U, soxta server bilan); haqiqiy Drive BLOCKED | BUG-013 | U `offsite.test` |
| F-17 | Claude connector: haqiqiy Claude ilovasi | — | BLOCKED | — | 12-fayl |
| F-18 | Claude connector: protokol | — | PASS (U: 4 ta fayl, ~60 test) | — | U |
| F-19 | Bir nechta tab va qurilmalararo sinxronlash | — | NOT TESTED | — | — |

## D. API va xavfsizlik

| ID | Guruh | Ssenariylar | Natija | Bug |
|---|---|---|---|---|
| S-01 | Xavfsizlik sarlavhalari | CSP, XFO, nosniff, Referrer, COOP, HSTS (prod) | PASS | — |
| S-02 | Path traversal va yashirin fayllar | 12 ta yo‘l | PASS (12/12) | — |
| S-03 | CSRF | `X-TZ-Client` bo‘lmasa yoki begona Origin → 403 | PASS | — |
| S-04 | Body tekshiruvi | 415, 400, 413, `__proto__` | PASS | — |
| S-05 | Kirish | Umumiy xato xabari, login katta-kichik harfga sezgir emas, cookie bayroqlari | PASS | — |
| S-06 | Parol siyosati | 5 ta zaif parol va qayta ishlatish rad etildi | PASS | — |
| S-07 | Qulf | 5 ta xatodan keyin to‘g‘ri parol ham rad etiladi | PASS (lekin DoS) | BUG-004, BUG-012 |
| S-08 | Sotuvchi → boshliq endpointlari | 7 ta endpoint 403 | PASS | — |
| S-09 | Sotuvchi → boshliq buyruqlari | 7 ta buyruq 403 | PASS | — |
| S-10 | Sotuvchi holatida maxfiy ma’lumot | Parol, xesh, token yo‘q | PASS | — |
| S-11 | Sotuvchi holatida tannarx | Barcha mahsulotlar tannarxi bor | FAIL | BUG-003 |
| S-12 | Sotuv validatsiyasi | 10 ta noto‘g‘ri holat rad etildi | PASS | BUG-008 (xabar) |
| S-13 | Mahsulot validatsiyasi | 8 ta noto‘g‘ri rad etildi, emoji qabul qilindi | PASS | BUG-008 |
| S-14 | Idempotentlik | Bir xil `opId` → 1 ta sotuv | PASS | — |
| S-15 | Parallel so‘rovlar | 12 ta sotuv, qoldiq 4 → aynan 4 ta muvaffaqiyatli | PASS | — |
| S-16 | Saqlangan XSS | Mahsulot, variant va mijoz nomida payload ishlamadi | PASS | — |
| S-17 | Sessiya | Logout, soxta token, o‘chirilgan hisob | PASS | — |
| S-18 | OAuth | Begona redirect rad etildi, plain PKCE rad etildi, soxta kod rad etildi | PASS | — |
| S-19 | Loglarda sir | Parollar logga tushmagan | PASS | BUG-007 |
| S-20 | Proksi IP | Mahalliyda spoof ta’sirsiz; prod sinalmadi | PARTIAL | BUG-005 |

## E. Responsive va qurilmalar

| ID | Kenglik | 8 ta sahifa (dashboard, pos, inventory, sales, debts, reports, admin, settings) | Natija |
|---|---|---|---|
| R-01…R-13 | 320, 360, 375, 390, 414, 480, 768, 1024, 1280, 1366, 1440, 1920, 2560 | Gorizontal siljish yo‘q | PASS (13/13) |
| R-14 | Landscape, touch | — | NOT TESTED |
| R-15 | Firefox, WebKit/Safari, Edge | — | NOT TESTED (12-fayl) |

## F. Tezlik

| ID | O‘lchov | Natija | Dalil |
|---|---|---|---|
| PF-01 | Kirish sahifasining birinchi yuklanishi (localhost) | TTFB 4 ms, FCP/LCP 800 ms, CLS 0, 25 ta so‘rov, 379 KB | E `PERF-LOAD` |
| PF-02 | `/api/state` (kichik ma’lumot) | 1,2–2,1 ms | A `PERF-STATE` |
| PF-03 | 3 000 savdo | Yozish 157–179 ms, boshliq holati 4,11 MB | P |
| PF-04 | 9 000 savdo | Holat 11,8 MB, `readBackup` rad etdi | P (FAIL → BUG-001/002) |
| PF-05 | Production statik fayllar | Siqish yo‘q, `no-store` | FAIL → BUG-006 |

## Umumiy qamrov hisobi

Inventarizatsiyadagi har bir element 1 ball. PASS va FAIL — amalda tekshirilgan (1), PARTIAL — 0,5, qolganlari — 0.

| Guruh | Jami | Tekshirilgan | Ball |
|---|---|---|---|
| Sahifalar va ekranlar | 16 | 14 to‘liq + 2 qisman | 15 |
| Formalar | 37 | 5 (login, force, product, sale, case-groups (qisman)) | 4,5 |
| API endpointlar (OAuth bilan) | 23 | 17 amalda + 4 qisman | 19 |
| Buyruqlar | 40 | API orqali 13; unit testda hammasi | 13 + 27 × 0,5 = 26,5 |
| Rollar | 3 (boshliq, sotuvchi, connector) | 2 to‘liq + connector qisman | 2,5 |
| Ekran kengliklari | 13 | 13 | 13 |
| Brauzerlar | 4 | 1 (Chrome) | 1 |
| **Jami** | **136** | | **≈ 81,5 → ~60%** |

**100% emas.** Tekshirilmagan qismlar [12_TEST_LIMITATIONS.md](12_TEST_LIMITATIONS.md) da sanab o‘tilgan.

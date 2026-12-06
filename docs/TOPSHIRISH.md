# Mijozga topshirish ro‘yxati

Umidjon uchun. Holat: 2026-12-06. Foydalanuvchi qo‘llanmasi: [QOLLANMA.md](QOLLANMA.md).

## Tayyor (kod)

- [x] Server rejimi:
  - login va parol, majburiy parol almashtirish;
  - xodim hisoblari, 14 ta ruxsat;
  - qurilma bo‘yicha qulf, kirish tarixi.
- [x] Sotuv, nasiya, qarz eslatmalari, qaytarish va tuzatish (tarix buzilmaydi).
- [x] Ombor:
  - FIFO tannarx;
  - kirim topshiriqlari;
  - g‘ilof guruhlari;
  - 2026-yilgacha telefon modellari ro‘yxati.
- [x] Pul: umumiy kassa, kun yakuni, ijara, xodimga qaytariladigan pul, hisobotlar (faqat Otabek).
- [x] Tezlik:
  - telefonlarga faqat o‘zgarishlar boradi: sotuvdan keyin ~3 KB;
  - uzun ro‘yxatlar 60 tadan ko‘rsatiladi;
  - gzip va kesh yoqilgan.
- [x] Claude connector (OAuth + MCP), ikki bosqichli yozish.
- [x] Kunlik mahalliy zaxira va shifrlangan Google Drive zaxirasi (kod tayyor).
- [x] Testlar:
  - 189 ta avtomatik test;
  - fuzz: 16 ta seed, 2 000 tagacha tasodifiy amal — xato yo‘q;
  - brauzer oqimi va ikki telefon sinovi.
- [x] Birinchi kun uchun «Ishni boshlash» paneli va sozlash eslatmalari.

## Topshirishdan oldin qilinadi (kod emas)

1. [ ] **Tashqi zaxira.** Otabekning Google hisobida Apps Script o‘rnatiladi, Railway’da `TZ_OFFSITE_URL`, `TZ_OFFSITE_TOKEN` va `TZ_OFFSITE_KEY` qo‘yiladi. Yo‘riqnoma: [BACKUP-GOOGLE-DRIVE.md](BACKUP-GOOGLE-DRIVE.md). Shifr kaliti qog‘ozda, ikki nusxada saqlanadi.
2. [ ] **Tiklash mashqi.** Drive’dagi nusxani `npm run server:restore` bilan sinov bazaga tiklab ko‘ring.
3. [ ] **Xodim hisoblari.** Otabek Boybek va Asilbekka hisob ochadi (ilovadagi eslatma yo‘qolguncha).
4. [ ] **Boshlang‘ich qoldiq va mahsulotlar** kiritiladi («Ishni boshlash» paneli yo‘qolguncha).
5. [ ] **Hosting.** Railway sinov tarifi (30 kun yoki $5) tugashidan oldin tarifni uzaytirish yoki Contabo’ga ko‘chish ([DEPLOY-RAILWAY.md](DEPLOY-RAILWAY.md)). Ko‘chishda `/data` diskidagi baza ko‘chiriladi.
6. [ ] **Domen** (ixtiyoriy). Olinsa, `TZ_PUBLIC_URL` yangilanadi va Claude connector qayta ulanadi.
7. [ ] **Haqiqiy telefonlarda sinov:** Otabek (iPhone yoki Android) va xodimlar bir kun ishlab ko‘radi:
   - sotuv, nasiya, qaytarish, kunni yopish;
   - ikki telefonda bir vaqtda ishlash.
8. [ ] **Qo‘llanma.** [QOLLANMA.md](QOLLANMA.md) ni Otabekka berish yoki birga o‘tish.

## Sirlar qayerda

| Nima | Kimda | Hech qachon |
|---|---|---|
| Otabek, xodimlar paroli | Har biri o‘zida | Chatga, GitHub’ga yozilmaydi |
| `TZ_OFFSITE_KEY` (shifr kaliti) | Qog‘ozda, Otabek va Umidjonda | Drive’ga, chatga, GitHub’ga |
| `TZ_OFFSITE_TOKEN` | Railway va Apps Script’da | — |
| Railway hisobi | Umidjon (yangi Gmail) | — |

`TZ_BOOTSTRAP_PASSWORD` birinchi kirishdan keyin Railway’dan o‘chirilgan bo‘lishi kerak.

## Ma’lum cheklovlar (kelishilgan)

- **Oflayn navbat yo‘q.** Internet uzilsa amal saqlanmaydi, ilova buni aniq aytadi.
- **SMS yoki push yo‘q.** Faqat ilova ichidagi eslatmalar ishlaydi.
- **Maosh foizi va egalar o‘rtasida pul taqsimoti** avtomatik hisoblanmaydi: bu qoida hali kelishilmagan.
- **Bitta server jarayoni** (SQLite). Bitta do‘kon uchun yetarli, replikalar soni 1 bo‘lishi shart.

## Qo‘llab-quvvatlash buyruqlari

```bash
npm test
```

```bash
FUZZ_SEEDS=20 FUZZ_OPS=3000 node --test tests/fuzz.test.mjs
```

```bash
node AUDIT/EVIDENCE/uiperf.mjs
```

```bash
npm run server:restore -- telefonzona-YYYYMMDD-HHMMSS.tzbackup
```

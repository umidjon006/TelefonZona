# Tashqi zaxira: Google Drive

Holat sanasi: 2026-11-29. Server har kuni do‘kon ma’lumotini **shifrlab** Otabekning Google Drive’idagi
«TelefonZona zaxira» papkasiga yuboradi. Oxirgi 30 ta nusxa saqlanadi, eskilari Drive savatiga tushadi.

- Yuboriladigan narsa: do‘kon yozuvlari (mahsulot, savdo, qarz, kassa…). **Parol hashlari kirmaydi.**
- Shifr: AES-256-GCM, kalit `TZ_OFFSITE_KEY` dan. Drive’ga kirgan odam ham faylni o‘qiy olmaydi.
- **Kalitni yo‘qotsangiz zaxirani ochib bo‘lmaydi.** Uni qog‘ozga yozib, xavfsiz joyda saqlang
  (masalan Otabek va Umidjonda bittadan). Kalitni Drive’ga, chatga yoki GitHub’ga yozmang.

## 1. Drive tomoni (bir marta, Otabekning Google hisobi bilan)

1. https://script.google.com → **Yangi loyiha**. Nomi: `TelefonZona zaxira`.
2. `Code.gs` ichidagi hammasini o‘chirib, [deploy/google-drive-backup.gs](../deploy/google-drive-backup.gs)
   faylining matnini to‘liq qo‘ying. Saqlang.
3. Chapda ⚙️ **Project Settings** → pastda **Script properties** → **Add script property**:
   - Property: `TZ_TOKEN`
   - Value: kamida 24 belgili tasodifiy matn (masalan, parol menejeri yaratgan 32 belgi). Bu **token**.
4. Yuqori o‘ngda **Deploy → New deployment** → turi **Web app**:
   - Execute as: **Me** (Otabekning hisobi)
   - Who has access: **Anyone** (server Google’ga kirmasdan yuboradi; token bilan himoyalangan)
5. **Deploy** → Google ruxsat so‘raydi (Drive’da fayl yaratish) → ruxsat bering.
   «Google hasn’t verified this app» chiqsa: Advanced → Go to … (bu sizning o‘z skriptingiz).
6. Chiqqan **Web app URL** ni nusxalang (`https://script.google.com/macros/s/…/exec`).
   Brauzerda ochsangiz `{"ok":true,"service":"telefonzona-backup"}` chiqishi kerak.

## 2. Server tomoni (Railway → servis → Variables)

| Nomi | Qiymat |
| --- | --- |
| `TZ_OFFSITE_URL` | 6-qadamdagi Web app URL |
| `TZ_OFFSITE_TOKEN` | 3-qadamdagi token (aynan bir xil) |
| `TZ_OFFSITE_KEY` | Shifr kaliti: kamida 16 belgi, tokendan **boshqa**. Qog‘ozga yozib qo‘ying |
| `TZ_OFFSITE_HOURS` | ixtiyoriy, standart `24` |

Servis qayta ishga tushadi; birinchi yuborish 1 daqiqadan keyin. Ilovada Otabek: **Sozlamalar →
Tashqi zaxira** — oxirgi muvaffaqiyatli yuborish vaqti, xato bo‘lsa sababi va **«Hozir yuborish»** tugmasi.

## 3. Tiklash (kerak bo‘lganda)

1. Drive’dan kerakli `telefonzona-….tzbackup` faylini yuklab oling.
2. Server joylashgan kompyuterda (yoki `railway ssh` ichida):

```sh
npm run server:restore -- telefonzona-20261130-070000.tzbackup
```

   Shifr kaliti yashirin so‘raladi. Fayl tekshiriladi (hisob mosligi), joriy baza avval zaxiralanadi,
   keyin almashtiriladi. Faqat ochib ko‘rish uchun: `node server/cli.js decrypt <fayl> --out nusxa.json`
   (bu fayl shifrlanmagan: ishingiz tugagach o‘chiring).

## Xavfsizlik eslatmalari

- Token yoki kalit chiqib ketsa: Apps Script’da `TZ_TOKEN` ni, Railway’da `TZ_OFFSITE_TOKEN` ni
  birga almashtiring; kalit almashsa yangi nusxalar yangi kalit bilan, eskilari eskisi bilan ochiladi.
- Web app URL ni bilgan odam token bo‘lmasa hech narsa yoza olmaydi va o‘qiy olmaydi (skript faylni
  qaytarib bermaydi).
- Google hisobiga ikki bosqichli kirishni (2FA) yoqing.

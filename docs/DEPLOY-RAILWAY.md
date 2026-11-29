# Railway’ga joylash (vaqtinchalik hosting)

Holat sanasi: 2026-11-29. Domen olinguncha va doimiy serverga (masalan Contabo VPS) ko‘chguncha
TelefonZona Railway’da turadi. Manzil Railway bergan `https://…up.railway.app`.

## Sozlama

| Narsa | Qiymat |
| --- | --- |
| Manba | GitHub `umidjon006/TelefonZona`, `main` (har push yangi deploy) |
| Start buyrug‘i | `node server/index.js` (`npm start` emas: u mahalliy demo server) |
| Healthcheck | `/api/health` |
| Disk (volume) | `/data` ga ulangan. Baza va kunlik zaxiralar shu yerda. Disksiz har deployda baza o‘chadi |
| Replika | **1 ta** (SQLite bitta jarayon bilan ishlaydi; ko‘paytirmang) |

O‘zgaruvchilar (Variables):

| Nomi | Qiymat |
| --- | --- |
| `HOST` | `0.0.0.0` |
| `TZ_DATA_DIR` | `/data` |
| `TZ_COOKIE_SECURE` | `1` |
| `TZ_TRUST_PROXY` | `1` (mijoz IP’si `X-Real-IP` dan olinadi) |
| `TZ_PUBLIC_URL` | `https://<railway domeni>` (oxirida `/` yo‘q) |
| `RAILPACK_NODE_VERSION` | `24` |
| `TZ_BOOTSTRAP_PASSWORD` | **faqat birinchi marta**, pastga qarang |
| `TZ_OFFSITE_URL`, `TZ_OFFSITE_TOKEN`, `TZ_OFFSITE_KEY` | Google Drive’ga shifrlangan kunlik zaxira: [BACKUP-GOOGLE-DRIVE.md](BACKUP-GOOGLE-DRIVE.md) |

`PORT` ni Railway o‘zi beradi.

## Birinchi hisob (Otabek)

Railway’dagi bazaga laptopdagi CLI yeta olmaydi. Shuning uchun:

1. Railway → servis → **Variables** → `TZ_BOOTSTRAP_PASSWORD` qo‘shing va vaqtinchalik parolni **o‘zingiz** yozing
   (kamida 8 belgi). Ixtiyoriy: `TZ_BOOTSTRAP_LOGIN` (standart `otabek`).
2. Servis qayta ishga tushadi va logda «Boshliq hisobi yaratildi» chiqadi.
3. Otabek saytga kirib, **o‘z parolini tanlaydi** (vaqtinchalik parol shu bilan o‘ladi).
4. `TZ_BOOTSTRAP_PASSWORD` ni **o‘chirib tashlang**. U qolib ketsa ham mavjud hisobni o‘zgartirmaydi, lekin
   Railway’da ko‘rinib turadi.

Xodimlar hisobini Otabek ilovada ochadi (Boshqaruv → «Hisob: login va parol»).

## Bilish kerak

- **Laptopdagi ma’lumot ko‘chmaydi.** Railway yangi, bo‘sh baza bilan boshlanadi.
- **Zaxira** har kuni `/data/backups` ga (o‘sha disk) va, sozlansa, shifrlangan holda Google Drive’ga
  ([BACKUP-GOOGLE-DRIVE.md](BACKUP-GOOGLE-DRIVE.md)). Holatini Otabek Sozlamalar → «Tashqi zaxira»da ko‘radi.
- **Narx:** servis + disk Railway tarifidan yechiladi. Disk hajmini kattalashtirish mumkin, kichraytirib bo‘lmaydi.
- **Ko‘chish (Contabo va b.):** «Zaxira nusxasini yuklash» bilan olingan JSON yoki `/data/telefonzona.db`
  fayli yangi serverga ko‘chiriladi.
- Claude connector manzili: `https://<railway domeni>/mcp`.

# 01 — Loyiha inventarizatsiyasi

Xom ro‘yxat: `EVIDENCE/inventory-raw.txt`.

## Texnologiyalar va tuzilma

| Qism | Texnologiya | Asosiy fayllar |
|---|---|---|
| Frontend | Vanilla JS ES modules, CSS, PWA (`sw.js`, `manifest.webmanifest`) | `src/app.js` (921 qator), `src/*.js` (17 ta modul), `src/*.css` (4 ta) |
| Umumiy domen mantiqi | Brauzer va server bir xil kodni ishlatadi | `src/commands.js`, `business.js`, `model.js`, `management.js`, `inventory-entry.js`, `intake.js`, `admin.js`, `access.js` |
| Backend | Node.js 24, `node:http` | `server/http.js`, `index.js`, `cli.js` |
| Baza | SQLite (`node:sqlite`, WAL, `synchronous=FULL`) | `server/db.js`, `store.js` |
| Auth | scrypt, sessiya cookie, qulf, audit hodisalari | `server/auth.js`, `bootstrap.js` |
| Claude connector | OAuth 2.1 (DCR, PKCE), MCP Streamable HTTP | `server/oauth.js`, `mcp*.js`, `effects.js` |
| Zaxira | Mahalliy kunlik `.db` nusxa, AES-256-GCM Drive | `server/backup.js`, `offsite.js`, `deploy/google-drive-backup.gs` |
| Build | Statik nusxa | `scripts/build.mjs`, `serve.mjs`, `frontend-files.mjs` |
| Deploy | Railway (Railpack, volume `/data`) | `docs/DEPLOY-RAILWAY.md` |
| Testlar | `node:test`, 174 ta test, 18 ta fayl | `tests/*.test.mjs` |

Tashqi npm paketlari yo‘q. `package.json` da `dependencies` ham yo‘q. Tashqi resurs: faqat Google Fonts.

## Rollar

| Rol | ID | Imkoniyat |
|---|---|---|
| Otabek (boshliq) | `aziz` | Hammasi: hisobotlar, boshqaruv, hisoblar, zaxira |
| Boybek (sotuvchi) | `sardor` | Otabek yoqqan ruxsatlar (13 ta) doirasida |
| Asilbek (sotuvchi) | `jasur` | Boybek bilan bir xil |
| Claude connector | — | Kirgan odamning ruxsati doirasida, `mcp:read` / `mcp:write` |
| Mahalliy demo | Rol tanlagich | `npm run dev`, `localStorage` (`telefonzona-v2`) |

Ruxsatlar (`src/access.js`): `sell`, `credit`, `priceException`, `inventory`, `products`, `services`, `stock`, `catalog`, `prices`, `cash`, `debts`, `returns`, `defects`, `reverse`.

## Sahifalar (13 ta)

`dashboard`, `pos`, `inventory`, `lowstock`, `sales`, `cash`, `debts`, `employees`, `reports`, `settings`, `services`, `admin`, `intake`.

Sotuvchi ochishi mumkin bo‘lgan sahifalar: `dashboard`, `settings`, `sales`, `intake`, ruxsatga qarab yana `pos`, `inventory`, `lowstock`, `cash`, `debts`, `services`. `employees`, `reports` va `admin` faqat Otabek uchun.

**Server rejimidagi alohida ekranlar:**
- kirish;
- majburiy parol almashtirish;
- `/authorize` (Claude ruxsat sahifasi).

## Formalar va modallar (37 ta)

`account`, `case-groups`, `closing`, `defect`, `delete`, `edit-catalog`, `edit-closing`, `edit-debt`, `edit-defect`, `edit-movement`, `edit-product`, `edit-purchase`, `edit-sale`, `find-receipt`, `flow`, `force-password`, `intake`, `intake-cancel`, `intake-reassign`, `intake-receive`, `login`, `opening-balances`, `opening-debt`, `password`, `price`, `product`, `purchase`, `rent`, `rent-payment`, `repay`, `return`, `reverse`, `sale`, `service`, `settings`, `stock-limit`, hamda `catalog-option` va `staff-permissions` (sinf bo‘yicha).

## HTTP API (server rejimi)

| Endpoint | Kim | Vazifa |
|---|---|---|
| `GET /api/health` | Ochiq | Holat va versiya |
| `POST /api/login`, `POST /api/logout` | Ochiq / sessiya | Kirish va chiqish |
| `GET /api/me` | Sessiya | Profil |
| `GET /api/state[?since=]` | Sessiya | Rolga mos holat, delta |
| `GET /api/reminders` | Sessiya | Eslatmalar |
| `POST /api/commands` | Sessiya | 40 ta buyruq |
| `GET /api/receipts/:id` | Sessiya | Chek |
| `POST /api/password`, `POST /api/logout-all` | Sessiya | O‘z paroli va sessiyalari |
| `GET /api/accounts`, `POST /api/accounts/save`, `POST /api/admin/password` | Otabek | Hisoblar |
| `GET /api/security/events` | Otabek | Xavfsizlik tarixi |
| `GET /api/connectors`, `POST /api/connectors/revoke` | Sessiya (o‘ziniki) / Otabek (hammasi) | Claude ulanishlari |
| `GET /api/export` | Otabek | JSON zaxira |
| `GET /api/backup/status`, `POST /api/backup/offsite` | Otabek | Drive zaxirasi |
| `/.well-known/oauth-*`, `/register`, `/authorize`, `/token` | Ochiq (OAuth) | Connector ulash |
| `POST /mcp` | Bearer token | MCP: 20 ta o‘qish va 37 ta yozish vositasi |

## Buyruqlar (40 ta, `src/commands.js`)

**Otabekka tegishli (18 ta):**
- `debt.openingAdd`, `debt.openingDelete`, `opening.set`;
- `closing.close`, `closing.update`, `rent.set`, `rent.delete`;
- `product.archive`, `stock.updatePurchase`, `defect.update`;
- `catalog.change`, `catalog.remove`, `staff.permissions`, `settings.update`, `notices.markRead`;
- `intake.create`, `intake.reassign`, `intake.cancel`.

**Ruxsatga qarab hamma uchun (22 ta):**
- sotuvlar: `sale.record`, `sale.correct`, `sale.return`, `sale.delete`;
- qarz va pul: `debt.repay`, `debt.update`, `flow.record`, `movement.reverse`, `movement.correct`, `rent.pay`;
- mahsulot: `product.register`, `product.groups`, `product.update`, `product.price`, `product.limit`;
- ombor: `stock.purchase`, `stock.dispose`;
- xizmatlar: `service.save`, `service.delete`;
- boshqalar: `catalog.add` (Otabek ruxsat bergan xodim), `intake.receive`, `inbox.markRead`.

## Fon jarayonlari

- Kunlik mahalliy zaxira (`server/index.js`).
- Google Drive zaxirasi: har `TZ_OFFSITE_HOURS` soatda, birinchisi 60 soniyadan keyin (`server/offsite.js`).
- Brauzer serverdan har bir necha soniyada `state?since` so‘raydi. WebSocket yo‘q.

## Muhit o‘zgaruvchilari

| Guruh | O‘zgaruvchilar |
|---|---|
| Asosiy | `PORT`, `HOST`, `TZ_DATA_DIR`, `TZ_DB`, `TZ_STATIC` |
| Xavfsizlik | `TZ_COOKIE_SECURE`, `TZ_TRUST_PROXY`, `TZ_ALLOWED_ORIGINS`, `TZ_PUBLIC_URL` |
| Zaxira | `TZ_BACKUP_*`, `TZ_OFFSITE_URL`, `TZ_OFFSITE_TOKEN`, `TZ_OFFSITE_KEY`, `TZ_OFFSITE_HOURS` |
| Birinchi hisob | `TZ_BOOTSTRAP_PASSWORD`, `TZ_BOOTSTRAP_LOGIN` |
| Build | `RAILPACK_NODE_VERSION` |

## Baza jadvallari

`meta`, `app_state` (butun holat bitta JSON qatorda), `accounts`, `sessions`, `oauth_clients`, `oauth_codes`, `oauth_tokens`, `mcp_proposals`, `auth_events`, `operations`.

**Indekslar:** `sessions_person`, `oauth_tokens_person`, `accounts_username` (unique, partial).

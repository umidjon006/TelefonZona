# 07 — UI/UX va accessibility hisoboti

Skrinshotlar: `EVIDENCE/screens/` (23 ta). Asosiy kenglik 390 px; 320, 768 va 1440 px uchun ham alohida skrinshotlar bor.

## Kuchli tomonlar (obyektiv)

- 13 ta sahifaning barchasi 320–2560 px orasida gorizontal siljishsiz ishladi. Keng filtr qatorlari o‘z konteyneri ichida suriladi (`screens/boss-pos-320.png`).
- Pastki menyu, katta tugmalar, kartali ro‘yxatlar, sarlavha va izoh bilan tushunarli sahifalar.
- Xato va holat xabarlari o‘zbekcha va aniq:
  - "Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring."
  - "Saqlandi. Hisoblar yangilandi."
  - "Yangi parollar bir xil emas."
- Ikki marta bosish himoyasi: sotuv bitta yozildi.
- Dashboard tez skan natijalari (390 px):
  - nomsiz tugma: 0;
  - label’siz input: 0;
  - `alt` siz rasm: 0;
  - 24 px dan kichik bosiladigan element: 0;
  - `lang="uz"`, bitta `h1`.
- 4 ta mavzu mavjud.

## Muammolar

| ID | Sahifa / element | Muammo | Turi |
|---|---|---|---|
| BUG-009 | Dashboard "Mahsulotlar va narxlar", Yangi sotuv kartalari | "Shisha 9D" nomli mahsulot faqat "A55" bo‘lib ko‘rinadi | Obyektiv UX / logika |
| BUG-008 | Server xabarlari (MCP va API) | Manfiy miqdor uchun "Summani…" xabari; mahsulot xatolari umumiy | Obyektiv |
| BUG-014 | Kirish sahifasi | Bitta fokusli element (brend belgisi) fokus halqasisiz; Tab "Kirish" tugmasidan boshlanadi | Accessibility |
| — | Polling va sessiya tugashi | Konsolda bir nechta qizil `401` | Mayda texnik (foydalanuvchi ko‘rmaydi) |
| — | Dashboard 1440 px, "Yangi sotuv" menyu bandi | Yonida mayda kvadrat belgi chiqyapti, savat soni bo‘lishi mumkin | Kuzatuv, aniqlanmagan (`screens/boss-dashboard-1440.png`) |
| — | Davr filtri "01.11.2026, 07:00 dan" | "07:00" foydalanuvchiga tushunarsiz bo‘lishi mumkin (ish kuni boshlanishi) | Subyektiv |

## Accessibility (WCAG 2.2 AA) — qisman

| Mezon | Natija |
|---|---|
| Klaviatura navigatsiyasi (kirish sahifasi) | Ishlaydi; bitta elementda fokus halqasi yo‘q (BUG-014) |
| Form label’lar, tugma nomlari, `alt` | Dashboard’da muammo topilmadi |
| Touch target ≥ 24 px | Dashboard’da buzilish yo‘q |
| Rang kontrasti | NOT TESTED (o‘lchov vositasi ishlatilmadi) |
| Screen reader | NOT TESTED |
| Reduced motion | Kodda `prefers-reduced-motion` hisobga olinadi (`src/app.js:691`); amalda sinalmadi |
| Modal fokus tutqichi | NOT TESTED |

## Foydalanuvchi nuqtai nazari

- **Yangi foydalanuvchi:** kirish, parol almashtirish va savdo yo‘riqnomasiz tushunarli.
- **Murakkabroq joylar:**
  - "Kirim topshiriqlari" va "Kirim va chiqim" nomlari bir-biriga yaqin: chalkashish ehtimoli bor (subyektiv);
  - Boshqaruv sahifasi uzun.
- **Vaqt oladigan jarayon:** g‘ilof guruhlarini kiritish jadvali katta. Model takliflari bu jarayonni yengillashtiradi.

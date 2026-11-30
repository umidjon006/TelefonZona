# 08 — Biznes mantiqi va jarayonlar

CLAUDE.md va CLAUDE_HANDOFF.md dagi kelishilgan qoidalar bilan solishtirildi.

## Kelishilgan qoidalarga moslik

| Qoida | Holat | Dalil |
|---|---|---|
| 1. ID’lar `aziz`/`sardor`/`jasur` | Mos | `src/access.js` |
| 3. Yangi hisob bo‘sh | Mos: yangi serverda holat bo‘sh (`version 0`) | E2E boot |
| 5. Tannarx, narx oralig‘i va sotilgan narx alohida; chegaradan tashqari savdo sabab bilan | Mos | `LOGIC-RANGE` (sababsiz rad etildi) |
| 6. G‘ilof guruhi = model + kim uchun + material + sifat + egasi | Mos | U `inventory-entry.test` |
| 7. Butun UZS, `Asia/Tashkent`, FIFO, qarz to‘lovi daromad emas | Mos; istisno: export fayli nomi UTC bo‘yicha (BUG-011) | `VAL-SALE` (kasr rad etildi), U `accounting.test` |
| 8. Xizmat foydasi kassaga yozilmaydi | Mos | U |
| 9. O‘chirish oqibati ko‘rsatiladi, moliyaviy yozuvlar tarixni buzmay bekor qilinadi | Kodda mos; UI’da amalda sinalmadi | U `management.test` |
| 10. Kelishilmagan taqsimot qoidalari yo‘q | Mos. BUG-003 (tannarx ko‘rinishi) — siyosat qarori kerak | — |
| 11. Mobil ko‘rinish | Mos | R-01…R-13 |

## Mantiqiy nomuvofiqliklar

| ID | Tavsif | Holat |
|---|---|---|
| BUG-009 | Telefon modelini aniqlash mantiqi g‘ilof bo‘lmagan mahsulot nomini ham yashiradi: "Shisha 9D" → "A55" | Confirmed |
| BUG-003 | Ruxsat nomi "Mahsulot qo‘shish va tahrirlash · tannarx kiritiladi". Amalda bu ruxsat **barcha egalarning** tannarxini ko‘rishni ham beradi. Nom bilan haqiqiy ta’sir farq qiladi | Confirmed |
| BUG-001 | Ish holatini tekshirish import chegarasiga bog‘langan: 8 MB dan keyin tekshiruv jimgina o‘chadi, tiklash esa rad etiladi | Confirmed |
| — | `sale.record` da manfiy miqdor uchun summa haqida xabar (BUG-008) | Confirmed |
| — | Frontend va backend validatsiyasi mos: kasr, manfiy va katta sonlar ikkala tomonda rad etiladi; UI’da `min`/`max`, serverda butun son tekshiruvi | PASS |

## Jarayonlar

- **Sotuv:** savatga qo‘shish → narxni yozish → "To‘lov va yakunlash" → saqlash. 3 qadam, mantiqan to‘g‘ri. To‘liq to‘lovda summa avtomatik olinadi, nasiyada ism, telefon va sana majburiy.
- **Kirish va parol:** vaqtinchalik parol → yangi parol (joriy parol qayta so‘ralmaydi) → ilova. To‘g‘ri.
- **Hisob ochish:** faqat Otabek; login band bo‘lsa rad etiladi; Otabek o‘zini o‘chira olmaydi. To‘g‘ri.
- **Tasniflar:** xodim faqat qo‘sha oladi, nomlash va o‘chirish Otabekda; olib tashlangan nomni qayta qo‘shib bo‘lmaydi. To‘g‘ri.
- **Takroriy jarayon:** mahsulot uch yo‘l bilan qo‘shiladi: g‘ilof guruhi, boshqa mahsulot, kirim topshirig‘i va Claude. Har biri o‘z vazifasiga ega, ziddiyat topilmadi. Hammasi bir xil domen funksiyalariga tayanadi (`registerProduct`, `registerCaseGroups`).

## Tasdiqlanmagan (taxminiy) masalalar

- "Kirim topshiriqlari" va "Kirim va chiqim" nomlari yaqin. Foydalanuvchi bilan tekshirish kerak.
- Polling davrida ikki qurilmada bir vaqtda tahrirlash: server bitta yozuvchi, shuning uchun ziddiyat bo‘lmaydi. UI’dagi eski ma’lumot keyingi so‘rovda yangilanadi. Amalda sinalmadi.

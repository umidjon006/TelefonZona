# TelefonZona

[![Tests](https://github.com/umidjon006/TelefonZona/actions/workflows/test.yml/badge.svg)](https://github.com/umidjon006/TelefonZona/actions/workflows/test.yml)

Sales, stock and debt tracking for a phone accessories shop, with an MCP server so the owner can run it by talking to Claude.

- **Safe AI writes:** Claude prepares a change and shows a preview. It is saved only after a person confirms.
- **Works like an app:** an installable web app in Uzbek, designed for phones first.
- **No runtime packages:** plain JavaScript, Node.js and its built-in SQLite.
- **Tested:** run `npm test` for the full suite.

The detailed guide below is in Uzbek.

---

# TelefonZona frontend

Telefon aksessuarlari do‘koni uchun o‘zbekcha savdo va ombor demosi. Node.js 22+ kerak;
qo‘shimcha paket o‘rnatilmaydi.

**Claude Code bilan davom ettirish:** avval [CLAUDE.md](CLAUDE.md), keyin
[to‘liq loyiha konteksti va topshirish hujjatini](docs/CLAUDE_HANDOFF.md) o‘qing.
Unda foydalanuvchi bilan kelishilgan qoidalar, amaldagi kod, cheklovlar va qolgan
ishlar 2026-11-23 holatiga yig‘ilgan.

```sh
npm run dev
```

Brauzerda `http://localhost:4173` manzilini oching. Port band bo‘lsa `PORT=4174 npm run dev`.

## Otabek, Boybek va Asilbek

Boshliq — **Otabek**, ikkita sotuvchi — **Boybek** va **Asilbek**. Uchalasining ham o‘z
mahsulotlari bor. Sotuvchi va mahsulot egasi chekda ko‘rsatiladi. Naqd, karta
va o‘tkazma to‘lovlari bitta umumiy kassaga yoziladi.

Avvalgi `aziz`, `sardor`, `jasur` ichki IDlari tarixiy yozuvlarni saqlash uchun o‘zgartirilmagan;
interfeysda ular mos ravishda Otabek, Boybek, Asilbek bo‘lib ko‘rinadi. Bu nomni to‘g‘rilash
eski mahsulotning egasini yoki miqdorini boshqa kishiga avtomatik o‘tkazmaydi.

**Boshqaruv** bo‘limida Otabek mahsulot turlari, g‘ilof materiallari, sifat guruhlari va brendlarni
qo‘shadi, tahrirlaydi va bog‘lanishlarni saqlab olib tashlaydi. To‘rt sifat guruhi bilan
cheklanmaydi. Yangi qiymat darhol tegishli shakl va filtrda chiqadi; «Boshqa mahsulot»
shaklida yangi kategoriya, brend va sifat bilan tovar kiritiladi.

Boybek va Asilbekning sotuv, nasiya, narxdan tashqari savdo, qoldiq ko‘rish, mahsulot qo‘shish,
kirim, narx, kirim-chiqim, qarz, qaytarish, nuqson va o‘z yozuvini tuzatish ruxsatlari alohida
sozlanadi. Mahsulot qo‘shish yoqilsa, kirim huquqi ham yoqiladi. Yangi hisobda xodimlar
mahsulot qo‘shishi/tahrirlashi va tovar kiritishi mumkin; mavjud katalog narxini o‘zgartirish
esa alohida ruxsat va standartda o‘chirilgan. Umumiy hisobotlar, xodimlar statistikasi, boshqaruv,
zaxira va kun yakuni delegatsiya qilinmaydi — faqat Otabekka tegishli. Sotuvchi o‘z cheklarini
va o‘z xizmat foydasini ko‘radi. Ruxsat tekshiruvi navigatsiyada ham, amal bajaruvchi
funksiyalarda ham qo‘llangan.
Bu hali frontend namoyishi; haqiqiy login va server tekshiruvlari ulanmaguncha ma’lumotni
begona foydalanuvchidan himoyalangan deb bo‘lmaydi.

Savdo katalogida **Mahsulot egasi** filtri bor. Savatda egani almashtirish aynan shu model,
tur va sifatdagi boshqa egaga tegishli mahsulot guruhiga o‘tadi. Mos guruh / qoldiq bo‘lmasa,
egani soxta almashtirishga ruxsat berilmaydi. Aralash savdoda har qatordagi egasi chekda
saqlanadi; bitta kassa butun to‘lovni oladi. Yakunlash oynasi egalarni yana ko‘rsatadi.

## Ishlatish tartibi

1. Boshliq **Sozlamalar → Boshlang‘ich qoldiqlar**da hisob boshlanishidan oldingi umumiy
   kassa qoldig‘i va xodimlarga qarzini yozadi. Avvaldan qolgan mijoz qarzlari **Qarzdorlar**da
   alohida kiritiladi; ular yangi savdo yoki daromad hisoblanmaydi.
2. **Mahsulotlar → G‘iloflarni tez kiritish**da brend, model, kim uchun, g‘ilof turi va egasi
   tanlanadi. Arzon / O‘rta / Pro / Premium qatorlariga soni, tannarx, eng kam va yuqori narx
   yoziladi. Bir guruhning rang-naqshlari birga sanaladi. Erkaklar / ayollar, Karbon / Silikon /
   Shaffof / Charm, turli sifatlar va egalarning qoldiqlari aralashtirilmaydi.
3. Sotuvchi **Yangi sotuv**da mahsulot guruhini topadi. Samsung S / A / Note / Boshqa seriyalari
   va qidiruv bir sahifada ishlaydi. `S23+` = `S23 Plus`, `S23U` = `S23 Ultra`, `iPhone 15PM` =
   `iPhone 15 Pro Max`. SKU ham qidiruvda topiladi. Rasm, yorliq va skaner talab qilinmaydi.
4. Savatda kelishilgan narx yoziladi. **To‘lov va yakunlash**da to‘lov turi belgilanadi.
   Pul umumiy kassaga tushadi. Narx oralig‘idan tashqaridagi savdoga izoh yoziladi va
   boshliqqa eslatma tushadi.
5. Nasiya bo‘lsa olingan summa, xaridor ismi, telefoni, muddati va izohi yoziladi. **Qarzdorlar**da
   istalgan sotuvchi bo‘lib-bo‘lib to‘lov oladi. Muddat kelgan qarz eslatmalarda ko‘rinadi.
6. **Kirim va chiqim** orqali xarajat, qo‘shimcha daromad, shaxsiy pul qo‘shish, topshirish,
   va xodimga qarzni qaytarish izoh bilan yoziladi. Maosh va soliqlar shu
   yerda qo‘lda xarajat sifatida kiritiladi. Maosh foizi avtomatik hisoblanmaydi.
7. **Oylik ijara**ga har oy kelishilgan summa yoziladi. Ijara shu oyning foydasidan bir marta
   ayriladi; amaldagi ijara to‘lovi umumiy kassadagi pul harakati. Kun va haftaga taqsimlanmaydi.
8. Kun oxirida boshliq umumiy kassadagi sanalgan summani va ertangi qaytimni yozadi.
   Jami, farq va topshiriladigan summa oldindan ko‘rinadi. Pul amalda berilgan bo‘lsa,
   «Pulni berdim» tanlanadi. Sanashdagi farq alohida yozuvda saqlanadi.

## Ruxsat va hisob qoidalari

Otabek mahsulot yaratish, kirim va narx oralig‘i ruxsatlarini boshqaradi. Yangi hisobda
mahsulot/kirim xodimlarga ochiq, mavjud katalog narxini tahrirlash alohida ruxsat.
Boshlang‘ich qoldiqlar faqat Otabek uchun.
Xodimga umumiy foyda hisoboti ko‘rsatilmaydi. Kirim / mahsulot qo‘shish ruxsati berilsa, shu shakllarda tannarx kiritiladi. Boshliq har sotuvchining dona, savdo summasi,
sotilgan tovar tannarxi va keltirgan yalpi foydasini, shuningdek mahsulot egalari hisobotini ko‘radi.
Sotuvchi va mahsulot egasi alohida saqlanadi. Uchala ega o‘rtasida pul taqsimlash qoidasi hali
kelishilmagan; avtomatik ulush yoki hisob-kitob kiritilmagan.

- FIFO: har partiyaning tannarxi saqlanadi; sotuvda avvalgi partiya ishlatiladi.
- Nasiya: to‘liq savdo summasi va tannarx sotuv vaqtida hisoblanadi. Keyingi qarz to‘lovi
  umumiy kassa qoldig‘ini oshiradi, qarzni kamaytiradi; daromadga qayta qo‘shilmaydi.
- Xodim o‘z pulidan xarajat qilsa, xarajat bir marta yoziladi va do‘konning unga qarzi paydo
  bo‘ladi. Qaytarib berish ikkinchi xarajat emas. Kassaga shaxsiy pul qo‘shish ham daromad emas.
- Chekni istalgan sotuvchi sabab bilan to‘liq qaytaradi. Olingan pul qaytariladi, ochiq nasiya
  bekor qilinadi, aynan sarflangan partiyalar tiklanadi. Qaytarish o‘z sanasida hisobotga tushadi.
  Almashtirish: avval chekni qaytarish, keyin yangi sotuv. Qisman chek qaytarish hali yo‘q.
- Nuqson: yaroqsiz tovar FIFO tannarxi bilan bir marta zararga chiqariladi. Tuzatiladigan
  mahsulotning ta’mir xarajati yoziladi; keyin savdoda arzonroq narx sabab bilan qo‘yiladi.
- Sof natija = savdo − sotilgan tovar tannarxi + qo‘shimcha daromad + xizmat sof foydasi −
  kiritilgan xarajatlar − yaroqsiz tovar zarari − tegishli oylik ijara.
  Kiritilmagan maosh / soliq hisobga olinmaydi.

Hisobot chegaralari **Asia/Tashkent**da: kun 07:00; hafta yakshanba 23:00; oy 1-sana 07:00;
yil 31-dekabr 23:00. Davr yangilanishi hech qanday yozuvni o‘chirmaydi. Umumiy hisob, ombor,
pul va qarz qoldiqlari davom etadi. Kunlik / haftalik natijada «ijara ayrilmagan» deb yoziladi.

## Xato pul yozuvini tuzatish

**Kirim va chiqim → Tafsilot → Tahrirlash / O‘chirish** orqali sabab yoziladi.
Xodim o‘z yozuvini, boshliq esa xodim yozuvini ham bekor qiladi. Asl yozuv tarixda qoladi;
qarama-qarshi ta’sirli tuzatish hozirgi sanada qayd etiladi. Oldingi kun hisoboti o‘zgarmaydi.
Keyin kerak bo‘lsa to‘g‘ri summa yoki hisob bilan yangi yozuv kiritiladi.

Tahrirlash amali eski yozuvni bekor qilib, to‘g‘risini birga saqlaydi. O‘chirishdan
oldin «O‘chirilsinmi?» oynasida nima o‘zgarishi tushuntiriladi va Ha/Yo‘q so‘raladi.
Chek, tovar kirimi, qarzdor, ijara, kassa sanog‘i va nuqsonlar uchun ham tegishli
tuzatish amallari bor. Bog‘langan tarixiy tannarx va to‘lovlarni buzadigan amallar
bloklanadi; mahsulotni katalogdan olib tashlash esa keyin tiklanadigan arxivdir.

Xarajat / daromad, eski o‘tkazma, topshirish, shaxsiy pul, xodimga qaytarish,
nasiya to‘lovi va ijara to‘lovi bekor qilinadi. Pul bilan tegishli qarz qoldig‘i
ham yangilanadi. Xodimga xarajati qaytarib bo‘lingan bo‘lsa, avval o‘sha to‘lovni
tekshirish kerak; unga qarz manfiyga aylanmaydi. Cheki qaytarilgan qarz to‘lovi
alohida bekor qilinmaydi. Tovar kirimini esa boshliq «Kirimlar tarixi» orqali,
sarflangan partiyalar va tarixiy tannarxni saqlash sharti bilan tuzatadi.

## Umumiy ish maydoni va xizmatlar

Bitta platformada umumiy ish maydoni va uchta profil bor. Asosiy sahifada kerakli
mahsulot/qarzdor ro‘yxatlari hamda tezkor sotuv, kirim va xizmat tugmalari chiqadi.
Ruxsatli xodim qarzdorning ismi, telefoni va qoldig‘ini ko‘rib, to‘lov oladi.

**Qo‘shimcha xizmatlar**da telefon ta’miri/oldi-sotdisidan hisoblab bo‘lingan sof
foyda, xizmat nomi, izoh va kim bajargani yoziladi. U umumiy va tegishli xodim
foydasiga qo‘shiladi; kassaga yana tushum yozmaydi. Shu summani «Qo‘shimcha daromad»ga
takror kiritmang. Xodim o‘z xizmatlarini, Otabek barchasini boshqaradi.

## Kam qoldiq eslatmasi

Har mahsulot guruhiga alohida chegara belgilanadi: masalan, quvvatlagichga 10,
aqlli soatga 2. Qoldiq shu songa teng yoki kam bo‘lsa **Kam qoldiqlar**da chiqadi.
0 — faqat tugaganda; eski belgilanmagan limit uchun 5 qo‘llanadi. Yangi partiya
qo‘shish ilgari tanlangan chegarani almashtirmaydi. Qoldiq to‘ldirilsa eslatma yo‘qoladi.

## Zaxiradan tiklash

Boshliq **Sozlamalar → Zaxiradan tiklash** orqali TelefonZona JSON faylini tanlaydi (8 MB gacha).
Fayl versiyasi, raqamlar, partiyalar, takrorlangan ID, qarz to‘lovlari va havolalar tekshiriladi.
Mahsulotlar, cheklar, qarz va pul qoldiqlari «Hozir / Faylda» jadvalida solishtiriladi.
Tiklash faqat shu oynadagi tasdiqlash tugmasi bosilganda amalga oshadi.

Tiklash fayldagi ma’lumotni ushbu brauzerdagi joriy ma’lumot o‘rniga qo‘yadi. Joriy nusxa avval
`telefonzona-v2-before-restore` kalitida saqlanadi va **Tiklashdan oldingi nusxani yuklash** tugmasi
bilan olinadi. Asosiy ma’lumot `telefonzona-v2` kalitida qoladi. Oldingi nusxa har tiklashda
almashtiriladi; uzoq muddatli zaxira sifatida JSON fayllarini alohida saqlang. Tekshiruv yoki
saqlash xatosida joriy hisob almashtirilmaydi. Fayl ko‘rib chiqilayotganda boshqa brauzer oynasi
hisobni o‘zgartirsa, tiklash to‘xtatiladi va qayta solishtirish talab qilinadi.

## Saqlash va hozirgi cheklovlar

Yangi hisob bo‘sh ombor va nol qoldiq bilan boshlanadi. Eski `telefonzona-v1` demo
va uning eski tiklash kaliti olib tashlangan. **Amaldagi `telefonzona-v2` yozuvlari
yangilanishda tozalanmaydi.** Keyingi yozuvlar shu brauzerda saqlanadi.

Sayt bir marta muvaffaqiyatli ochilgach, service worker interfeysni offline ochish uchun
keshlaydi. Yangi amallarda noyob ID va mahalliy saqlash holati bor. **Serverga yuborish,
ikki qurilma sinxronlashuvi, serverdagi takrorlarni aniqlash / konfliktlarni hal qilish,
haqiqiy login va telefonga push hali ulanmagan.** Rol almashtirish taqdimot uchun.
Brauzer xotirasi tozalansa ma’lumot yo‘qolishi mumkin; boshliq JSON zaxirasini yuklab oladi.
Kiritilmagan savdoni frontend o‘zi aniqlay olmaydi.

## Tekshirish va build

```sh
npm run check
npm test
npm run build
npm run preview
```

`dist/` statik hosting uchun fayllarni, jumladan offline interfeys keshini saqlaydi.

- `src/app.js`: sahifalar, shakllar va amallar.
- `src/access.js`: Otabek, Boybek, Asilbek profillari va amal / sahifa ruxsatlari.
- `src/admin.js`: boshliq sozlaydigan mahsulot tasniflari va xodim huquqlari.
- `src/ownership.js`: savatda haqiqiy mahsulot egasi va qoldig‘ini tanlash.
- `src/business.js`: nasiya, pul harakati, izohli tuzatish, ijara, kassa yakuni va hisobot.
- `src/management.js`: xizmat foydasi, mahsulot arxivi va bog‘langan yozuvlar CRUDi.
- `src/backup.js`: zaxira faylini tekshirish, eski formatni moslash va solishtirish raqamlari.
- `src/model.js`: bo‘sh boshlang‘ich hisob, FIFO sotuv / kirim / qaytarish.
- `src/inventory-entry.js`: guruhlab kirim va boshliqning narx boshqaruvi.
- `src/catalog.js`: brend, seriya va model qisqartmalari.
- `sw.js`: faqat frontend fayllarining offline keshi.
- `tests/`: hisoblash, ruxsatlar, atomarlik va davr chegaralari tekshiruvlari.

## Interfeys mavzulari

Yuqoridagi **Mavzu** tugmasi to‘rtta uslubni ochadi: **Sahro**, **O‘rmon**,
**Osmon** va macOS / iOS ruhidagi **Shisha**. Tanlov `telefonzona-theme`
kalitida shu brauzerda saqlanadi, savdo va ombor ma’lumotlariga tegmaydi.
Shisha mavzusida yarim shaffof panellar, fon xiralashuvi va sekin ko‘k
yorug‘lik harakati bor. Qurilmaning `prefers-reduced-motion` sozlamasida
animatsiyalar o‘chadi; blur mavjud bo‘lmasa o‘qiladigan yaxlit fon ishlaydi.

## Telefonda ishlatish

Telefon ko‘rinishida pastki menyudan **Asosiy**, **Ombor**, **Sotuv**, **Tarix**
va **Bo‘limlar** ochiladi. Faqat profilga ruxsat berilgan bo‘limlar ko‘rinadi.
Katalogda qidiruv birinchi turadi; brend, seriya, kategoriya va filtrlar
yon tomonga suriladi. Mahsulot qo‘shilgach, pastdagi savat tugmasi jami
summa va sonini ko‘rsatadi; bosilganda narx va egani tekshirish joyiga olib boradi.
Qidiruv klaviaturasidagi qidirish tugmasi klaviaturani yopadi.

320 px dan boshlab ro‘yxatlar kartochkalar, shakllar katta maydonlar,
modal oynalar esa pastdan ochiladigan panel sifatida chiqadi. G‘iloflarni
guruhlab kiritish jadvali ham telefonda har bir sifat uchun alohida karta
bo‘ladi. Raqam maydonlarida raqamli klaviatura so‘raladi. iPhone xavfsiz
chet oralig‘i va harakatni kamaytirish sozlamasi hisobga olingan.
Kompyuterda mavjud yon menyu va jadvallar saqlanadi.

Ochiq demo: https://telefonzona-demo-03c5ad5.umidjonanvarov230.chatgpt.site

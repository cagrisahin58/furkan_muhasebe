# 00 - Arastirma Ozeti

Tarih: 2026-05-14  
Kapsam: Turkiye odakli, web tabanli, self-host calisabilecek muhasebe uygulamasi.

## Arastirma Sorulari

1. Muhasebe uygulamasi musteri VPS/VDS/dedicated sunucusunda calistirilabilir mi?
2. Merkezi SaaS yerine self-host modelinin teknik ve ticari sonucu nedir?
3. Turkiye e-Belge/e-Defter/KVKK gereksinimleri urun planini nasil etkiler?
4. Mevcut muhasebe/ERP urunlerinden hangi dersler alinmalidir?
5. Guvenlik, test ve operasyon icin hangi standartlar baz alinmalidir?

## Stratejik Sonuc

Self-host model uygulanabilir ve bu is modeliyle dogrudan uyumludur. Ancak "her musteri kendi sunucusunda" yaklasimi olcekleme sorununu tamamen ortadan kaldirmaz; olcegi merkezi veritabanindan operasyon, destek, guncelleme ve guvenlik yonetimine tasir. Bu nedenle onerilen hedef mimari:

- her musteri icin tekil uygulama kurulumu,
- uygulama icinde birden fazla sirket/mukellef destegi,
- mali veriyi merkeziye tasimayan opsiyonel kontrol duzlemi,
- otomatik guncelleme, yedek, saglik kontrolu ve lisans yonetimi,
- GIB/e-Belge tarafinda ilk fazda ozel entegrator adaptoru,
- e-Defter icin uyumluluk onayi alinmadan "resmi e-Defter yazilimi" iddiasi kullanilmamasi.

## Regülasyon ve Teknik Bulgular

### GIB/e-Belge Yuzeyi

GIB e-Belge sayfalari e-Fatura, e-Arsiv, e-Irsaliye, e-SMM gibi uygulamalar icin portal/test portal baglantilari ve teknik paket/kilavuz duyurulari yayinlamaktadir. 2026 duyurularinda UBL-TR paketleri, kod listeleri ve ozel entegrator kontrolleri icin tarihli guncellemeler bulunmaktadir. Bu durum, e-Belge modulunun sabit bir XML ureticisi olarak degil, surumlu adapter ve mevzuat guncelleme sistemi olarak tasarlanmasi gerektigini gosterir.

e-Fatura tarafinda GIB, e-Fatura uygulamasinin standartlara uygun faturalarin guvenli dolasimini saglamak icin kuruldugunu ve kullanicilarin e-Fatura gonderip alabilecegini aciklar. GIB ayrica e-Fatura kullanimini portal veya entegrasyon yolu ile mumkun kilar. Ozel entegrator listesi de GIB tarafindan yayinlanmaktadir.

Sonuc: MVP'de GIB'e dogrudan entegrasyon yerine en az iki ozel entegrator icin adapter arayuzu tasarlanmalidir. Dogrudan entegrasyon veya ozel entegratorluk lisansi ayri bir faz ve uyumluluk/certification isi olarak ele alinmalidir.

### e-Defter

e-Defter basvurusu icin NES/mali muhur veya Dijital Vergi Dairesi uzerinden basvuru imkanlari bulunmaktadir. e-Defter SSS, elektronik defterlerin ve beratlarin vergi kanunlari/Turk Ticaret Kanunu kapsamindaki sureler boyunca elektronik ortamda muhafaza ve ibraz edilebilmesi gerektigini belirtir. Ayrica muhafaza yukumlulugu veri butunlugu, imza/mali muhur degerleri, veritabani dosyalari, saklama ortami, dogrulama ve goruntuleme araclarini kapsar.

Sonuc: Uygulama ilk fazda muhasebe kayitlarini, yevmiye/defteri kebir raporlarini ve disari aktarim paketlerini saglamali; "e-Defter uyumlu resmi yazilim" iddiasi ise GIB uyumluluk onayi ve test sureci tamamlanmadan kullanilmamalidir.

### KVKK ve Veri Sorumlulugu

KVKK Kisisel Veri Guvenligi Rehberi, veri sorumlusunun hukuka aykiri isleme ve erisimi onlemek, kisisel verilerin muhafazasini saglamak icin teknik ve idari tedbirler almasi gerektigini belirtir. Rehber risk belirleme, calisan farkindaligi, politika/prosedur, veri minimizasyonu, veri isleyen iliskileri, siber guvenlik, yedekleme ve bulut depolama gibi basliklari kapsar.

Sonuc: Self-host modelde musteri cogu durumda veri sorumlusu, yazilim/hizmet saglayici ise destek, uzaktan bakim, yedek veya kontrol duzlemi hizmeti verdigi olcude veri isleyen olabilir. Sozlesmelerde veri isleme talimatlari, ihlal bildirimi, erisim kaydi ve sir saklama maddeleri yer almalidir.

### Guvenlik Standartlari

OWASP ASVS 5.0.0 web uygulama guvenligi icin test edilebilir gereksinimler sunar. OWASP Top 10:2025 web uygulama riskleri icin farkindalik dokumani; OWASP API Security Top 10 2023 API riskleri icin guncel bazdir. NIST CSF 2.0 ise Govern, Identify, Protect, Detect, Respond, Recover fonksiyonlariyla siber risk yasam dongusunu kapsar.

Sonuc: Muhasebe uygulamasi hedefi ASVS 5.0 Level 2 uyumlu olacak sekilde yazilmali, API kontrollerinde BOLA/authorization riskleri merkeze alinmali, NIST CSF 2.0 ise operasyonel guvenlik programi icin cerceve olarak kullanilmalidir.

### Self-Hosted Urunlerden Dersler

ERPNext dokumantasyonu accounting, chart of accounts, taxes, sales invoice, purchase invoice gibi modulleri cekirdek muhasebe urunu icin referans akisa koyar. Akaunting kendisini self-host/on-premise secenegi olan kucuk isletme muhasebe yazilimi olarak konumlandirir. Bu iki ornek sunu gosterir:

- tek basina fatura/kasa takibi "tam donanimli muhasebe" icin yetersizdir,
- chart of accounts, vergi, alis/satis faturalari, cari hesaplar, raporlar ve denetim izi birlikte dusunulmelidir,
- self-host pazari icin kurulum, guncelleme ve yedekleme deneyimi urun kalitesinin bir parcasidir.

## Onerilen Konumlandirma

Urun adi gecici olarak "Furkan Muhasebe" kabul edilmistir.

Hedef pazar:

- VPS/VDS/dedicated sunucu alan KOBI'ler,
- muhasebeci/mali musavir ofisleri,
- birden fazla sirketi ayrik izlemek isteyen gruplar,
- finansal verisini merkezi SaaS'ta tutmak istemeyen isletmeler.

Deger onerisi:

- "Veri senin sunucunda, sistem web uzerinden her cihazda."
- "Muhasebe kaydi silinmez; duzeltilir, ters kayitla izlenir."
- "Yedek, restore, guncelleme ve denetim izi urunun icinde."

## Kritik Urun Kararlari

| Karar | Secim | Gerekce |
| --- | --- | --- |
| Deployment | Single-tenant self-host appliance | VPS/VDS is modeliyle uyumlu, musteri verisi izole |
| Merkezi servis | Opsiyonel kontrol duzlemi | Lisans, update, saglik kontrolu; finansal veri tasimaz |
| Muhasebe cekirdegi | Cift tarafli kayit ve degistirilemez yevmiye | Muhasebe guvenilirligi ve denetim izi |
| e-Belge | Ozel entegrator adapterleri ile basla | GIB dogrudan entegrasyon/certification riskini azaltir |
| e-Defter | Ilk fazda rapor/export, resmi iddia yok | Uyumluluk onayi gerektiren ayri faz |
| Guvenlik hedefi | OWASP ASVS 5.0 L2 | Finansal veri icin makul uygulama seviyesi |
| Veritabani | PostgreSQL | Transaction, numeric, RLS, backup/PITR olgunlugu |
| Kurulum | Docker Compose + Caddy + PostgreSQL | VPS uzerinde sade, tekrar edilebilir kurulum |

## Kaynaklar

- GIB e-Belge ana sayfa ve 2026 teknik duyurular: https://ebelge.gib.gov.tr/anasayfa.html
- GIB e-Fatura mevzuat/kilavuz sayfasi: https://ebelge.gib.gov.tr/efaturamevzuat.html
- GIB ozel entegrator listesi: https://ebelge.gib.gov.tr/efaturaozelentegratorlerlistesi.html
- GIB e-Fatura bilgilendirme PDF'i: https://cdn.gib.gov.tr/api/gibportal-file/file/getFileResources?objectKey=arsiv%2Fyardim-kaynaklar%2Finfografikler%2Fpdfs%2F2025_e_fatura.pdf
- e-Defter basvuru sayfasi: https://www.edefter.gov.tr/edefterbasvuru.html
- e-Defter SSS: https://www.edefter.gov.tr/sss.html
- KVKK Kisisel Veri Guvenligi Rehberi PDF: https://kvkk.gov.tr/SharedFolderServer/CMSFiles/7512d0d4-f345-41cb-bc5b-8d5cf125e3a1.pdf
- OWASP ASVS: https://owasp.org/www-project-application-security-verification-standard/
- OWASP Top 10:2025: https://owasp.org/Top10/2025/
- OWASP API Security Project: https://owasp.org/www-project-api-security/
- NIST CSF 2.0 duyurusu: https://www.nist.gov/news-events/news/2024/02/nist-releases-version-20-landmark-cybersecurity-framework
- Docker Rootless Mode: https://docs.docker.com/engine/security/rootless/
- PostgreSQL Backup and Restore: https://www.postgresql.org/docs/current/backup.html
- PostgreSQL Row Level Security: https://www.postgresql.org/docs/current/ddl-rowsecurity.html
- Caddy Automatic HTTPS: https://caddyserver.com/docs/automatic-https
- ERPNext dokumantasyonu: https://docs.frappe.io/erpnext/introduction
- Akaunting urun sayfasi: https://akaunting.com/

## Acik Riskler

- GIB teknik paketleri ve mevzuat duyurulari surekli degisebilir.
- Ozel entegrator API sozlesmeleri, maliyetleri ve test ortamlari tedarikci bazinda degisir.
- e-Defter uyumluluk onayi alinmadan resmi uyumluluk iddiasi kullanilamaz.
- Self-host modelde musteri sunucusunun guvenlik seviyesi urunun itibarini etkiler.
- Otomatik guncelleme basarisiz olursa musteri bazli destek yuku artar.
- Backup restore calismiyorsa self-host model ticari olarak savunulamaz.

# 01 - Product Requirements Document

Urun: Furkan Muhasebe  
Surum: PRD v1  
Tarih: 2026-05-14

## 1. Urun Ozeti

Furkan Muhasebe, VPS/VDS/dedicated sunucu mustelerine kendi sunucularinda calisacak sekilde sunulan web tabanli muhasebe ve on muhasebe uygulamasidir. Uygulama, cift tarafli muhasebe kaydi, fatura, cari hesap, kasa/banka, stok, vergi, raporlama, denetim izi, yedekleme ve self-host operasyonlarini tek urun deneyiminde birlestirir.

Urunun ilkesi: finansal veri musteri sunucusunda kalir; merkezi servis yalniz lisans, update metadata, surum kanali ve anonim/opt-in saglik sinyali icin kullanilir.

## 2. Hedef Kullanicilar

### Persona A - KOBI Sahibi / Finans Sorumlusu

- satis, alis, kasa, banka, cari hesap ve stok takibini webden yapmak ister.
- verisini merkezi SaaS'a koymak istemeyebilir.
- kolay kurulum, otomatik yedek ve net rapor bekler.

### Persona B - Mali Musavir / Muhasebe Ofisi

- birden fazla mukellefi izler.
- yevmiye, defteri kebir, mizan, KDV raporlamasi, belge ihraci ve musteri evrak takibi ister.
- yetki ayrimi, donem kilitleme ve denetim izi kritik olur.

### Persona C - Hosting/VPS Operatoru

- musteriye "hazir muhasebe sunucusu" paketi satmak ister.
- kurulum, guncelleme, lisans, yedek, monitoring ve destek akisini standartlastirmak ister.
- finansal veriye girmeden sistem sagligini izlemek ister.

### Persona D - Sistem Yoneticisi

- alan adi, TLS, e-posta, yedek hedefi, update ve loglari yonetir.
- restore, migration ve versiyon pinleme araclarina ihtiyac duyar.

## 3. Basari Olcutleri

- Ilk kurulum tek komutlu veya sihirbazli olmalidir.
- Yedekten geri donus test edilebilir ve dokumante olmalidir.
- Her muhasebe fisi icin borc/alacak toplam esitligi sistem tarafindan zorunlu kilinmalidir.
- Silme yerine iptal/ters kayit ve denetim izi kullanilmalidir.
- Her kritik finansal aksiyon kullanici, zaman, IP, once/sonra veri ozeti ile audit log'a dusmelidir.
- e-Belge entegrasyonu adapter tabanli olmalidir; entegrator degistirmek cekirdek muhasebe modelini bozmamalidir.
- Uygulama mobil tarayicida temel islemleri yapabilecek duyarlilikta olmalidir.

## 4. Kapsam

### MVP Kapsami

- Kurulum ve onboarding sihirbazi.
- Sirket/mukellef tanimi.
- Kullanici, rol, izin, MFA.
- Tek duzen hesap plani sablonu ve ozellestirilebilir alt hesaplar.
- Cift tarafli yevmiye kaydi.
- Cari hesaplar: musteri, tedarikci, personel, diger.
- Satis faturasi, alis faturasi, gider fisi.
- Kasa ve banka hesaplari.
- Tahsilat, odeme, virman.
- KDV oranlari, vergi satirlari, stopaj altyapisi.
- Mizan, yevmiye defteri, defteri kebir, cari ekstre, kasa/banka hareketleri, alacak/borc yaslandirma.
- PDF/Excel/CSV export.
- e-Fatura/e-Arsiv icin adapter arayuzu ve en az bir sandbox/mock adapter.
- Yedekleme, restore, update ve saglik kontrolu.
- Audit log ve donem kilitleme.

### MVP Disi, Fakat Yol Haritasinda

- Dogrudan GIB entegrasyonu veya ozel entegratorluk lisansi.
- Resmi e-Defter uyumluluk iddiasi.
- Bordro/SGK tam otomasyonu.
- POS/market entegrasyonlari.
- OCR ile fis/fatura okuma.
- Mobil native uygulama.
- Tam ERP uretim/MRP.

## 5. Fonksiyonel Gereksinimler

### FR-001 Kurulum ve Onboarding

- Sistem ilk acilista kurulum sihirbazi gostermelidir.
- Alan adi, TLS durumu, e-posta ayarlari, yedek hedefi, admin kullanici ve ilk sirket kurulumu ayni akis icinde yapilmalidir.
- Kurulum sonunda sistem saglik raporu uretilmelidir.

### FR-002 Sirket ve Mali Donem

- Bir uygulama kurulumu birden fazla sirket/mukellef barindirabilmelidir.
- Her sirket icin vergi no/TCKN, ticaret unvani, adres, vergi dairesi, varsayilan para birimi, mali yil ve donemler tanimlanmalidir.
- Donem kapatma/kilitleme desteklenmelidir.

### FR-003 Kullanici ve Yetki

- Roller: sistem sahibi, sirket yoneticisi, muhasebeci, satis, satin alma, kasa/banka, denetci, salt-okunur musteri.
- Yetkiler modul, sirket, islem tipi ve rapor bazinda ayrilmalidir.
- MFA zorunlu kilinabilir olmalidir.
- Oturumlar cihaz/IP bilgisiyle izlenmelidir.

### FR-004 Hesap Plani

- Tek duzen hesap plani sablonu sunulmalidir.
- Kullanici alt hesap ekleyebilmelidir.
- Sistem hesap kodu hiyerarsisini, hesap tipi ve borc/alacak karakterini saklamalidir.
- Kullanilmis hesap kodlari silinmemeli; pasife alinmalidir.

### FR-005 Yevmiye ve Genel Muhasebe

- Her yevmiye fisi en az iki satirli olmalidir.
- Borc ve alacak toplam esitligi olmadan kayit onaylanmamalidir.
- Onaylanmis fis degistirilmemeli; duzeltme ters kayit veya yeni duzeltme fisi ile yapilmalidir.
- Sistem acilis/kapanis fislerini ayri isaretlemelidir.
- Her fis audit log ile izlenmelidir.

### FR-006 Cari Hesap

- Musteri, tedarikci ve diger cari kartlar tanimlanmalidir.
- Cari ekstre, bakiye, vade ve risk limiti raporlanmalidir.
- Cari kartlar fatura, tahsilat ve odeme kayitlariyla baglanmalidir.

### FR-007 Fatura ve Gider

- Satis ve alis faturasi olusturulmalidir.
- Fatura satirlari urun/hizmet, miktar, birim, fiyat, iskonto, KDV ve diger vergi alanlarini desteklemelidir.
- Fatura onaylandiginda otomatik muhasebe fisi uretilmelidir.
- Fatura iptali muhasebe etkisini ters kayitla islemelidir.
- e-Belge gonderim durumu cekirdek faturadan ayri izlenmelidir.

### FR-008 Kasa/Banka

- Kasa ve banka hesaplari tanimlanmalidir.
- Tahsilat, odeme, virman, masraf ve banka hareket importu desteklenmelidir.
- Banka mutabakati icin manuel eslestirme MVP kapsamindadir.

### FR-009 Stok ve Hizmet

- Urun/hizmet kartlari tanimlanmalidir.
- Stok miktari, depo, birim ve kritik seviye izlenmelidir.
- MVP'de agirlikli ortalama maliyet basit model olarak desteklenir; FIFO/LIFO ve ileri maliyetleme sonraki fazdadir.

### FR-010 Vergi ve KDV

- KDV oranlari ve vergi kodlari surumlu tanimlanmalidir.
- Fatura satirlarinda vergi otomatik hesaplanmalidir.
- KDV raporu donem bazinda alinabilmelidir.
- Mevzuat degisikligi icin vergi kodu guncelleme paketi desteklenmelidir.

### FR-011 e-Belge Adapterleri

- e-Fatura/e-Arsiv icin provider-agnostic adapter arayuzu bulunmalidir.
- Adapter; belge olusturma, gonderme, durum sorgulama, hata alma, iptal/iade ve arsivleme aksiyonlarini ayirmalidir.
- UBL-TR/XML olusturma cekirdek domain modelinden ayrilmalidir.
- Ilk surumda mock/sandbox adapter zorunludur.

### FR-012 Raporlama

- Mizan, yevmiye defteri, defteri kebir, bilanço, gelir tablosu, cari ekstre, stok hareket, kasa/banka hareket ve KDV raporlari sunulmalidir.
- Raporlar tarih araligi, sirket, hesap, cari ve belge tipine gore filtrelenmelidir.
- Export formatlari PDF, XLSX ve CSV olmalidir.

### FR-013 Audit Log

- Kritik aksiyonlar append-only audit log'a yazilmalidir.
- Audit log kayitlari hash chain ile kurcalamaya karsi tespit edilebilir hale getirilmelidir.
- Audit log UI'da filtrelenebilir ve export edilebilir olmalidir.

### FR-014 Yedekleme ve Restore

- Otomatik yedek zamanlamasi tanimlanmalidir.
- Yedekler sifrelenmelidir.
- Lokal disk, SFTP ve S3 uyumlu hedefler desteklenmelidir.
- Restore testi uygulama arayuzunden baslatilabilmeli veya CLI ile yapilabilmelidir.

### FR-015 Guncelleme ve Lisans

- Uygulama versiyon kanali stable/beta olarak secilebilmelidir.
- Guncelleme oncesi otomatik yedek alinmalidir.
- Migration basarisiz olursa rollback planlanmalidir.
- Lisans kontrolu finansal veri icermeyen kontrol duzleminden yapilmalidir.

## 6. Non-Functional Requirements

### NFR-001 Guvenlik

- ASVS 5.0 Level 2 hedeflenmelidir.
- MFA, guclu parola politikasi, rate limit ve session invalidation zorunludur.
- Tum API endpoint'leri object-level authorization kontrolu yapmalidir.
- Hassas exportlar imzali/gecici linklerle verilmeli ve audit log'a dusmelidir.

### NFR-002 Veri Butunlugu

- Finansal islem ve yevmiye kaydi tek veritabani transaction'i icinde tamamlanmalidir.
- Para hesaplari binary floating point ile tutulmamalidir.
- PostgreSQL `numeric` ve uygulama tarafinda decimal kutuphane kullanilmalidir.
- Muhasebe invariant'lari veritabani constraint'leri ve domain servisleri ile korunmalidir.

### NFR-003 Performans

- Kucuk/orta isletme kullanimi icin tek VPS uzerinde makul cevap suresi hedeflenir.
- Raporlama sorgulari indekslenmeli, agir raporlar background job olarak calismalidir.
- Import/export islemleri UI thread'ini bloklamamalidir.

### NFR-004 Operasyon

- Docker Compose ile tekrarlanabilir kurulum saglanmalidir.
- Reverse proxy TLS otomasyonu desteklemelidir.
- Healthcheck, log rotation, backup rotation ve disk doluluk uyarisi bulunmalidir.
- Offline veya internet kisitli ortamlarda lisans grace period desteklenmelidir.

### NFR-005 Tasinabilirlik

- Ana hedef Linux VPS'tir.
- x86_64 ve arm64 imajlari planlanmalidir.
- Tarayici tabanli UI desktop/tablet/mobilde calismalidir.

### NFR-006 Gizlilik

- Finansal veri varsayilan olarak musteri sunucusunda kalmalidir.
- Kontrol duzlemine musteri adi, lisans, kurulum id, uygulama surumu, health summary disinda veri gitmemelidir.
- Telemetry opt-in olmalidir.

## 7. UX Prensipleri

- Ilk ekran pazarlama sayfasi degil, giris veya kurulum sihirbazidir.
- Muhasebe islemleri hizli klavye akisini desteklemelidir.
- Fatura ve yevmiye formlarinda satir bazli hesaplama anlik gorunmelidir.
- Kritik aksiyonlarda neden/sonuc acik olmalidir: "sil" yerine "iptal et", "ters kayit olustur".
- Denetci ve mali musavir icin salt-okunur rapor deneyimi ayrica optimize edilmelidir.

## 8. Veri Nesneleri

Temel entity'ler:

- instance
- company
- fiscal_year
- fiscal_period
- user
- role
- permission
- account
- contact
- product_service
- tax_code
- invoice
- invoice_line
- payment
- bank_account
- cash_account
- journal_entry
- journal_line
- attachment
- audit_log
- backup_job
- integration_provider
- integration_event

## 9. Kabul Kriterleri

MVP release icin:

- Temiz VPS uzerinde kurulum tamamlanir.
- Ilk sirket acilir, hesap plani yuklenir.
- Satis faturasi kesilir, otomatik yevmiye fisi uretilir.
- Tahsilat girilir, cari ve kasa/banka bakiyesi dogru guncellenir.
- Mizan borc/alacak esitligini gosterir.
- Donem kilitlenir; kilitli doneme yeni kayit izin verilmez.
- Yedek alinir, bos kurulumda restore edilir ve veri butunlugu testi gecer.
- Audit log kritik islemleri gosterir.
- En az bir e-Belge mock adapteri belge lifecycle'ini test eder.
- Guvenlik test kapilari kritik/yuksek acik olmadan gecer.

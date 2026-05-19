# 06 - Backlog ve Kabul Kriterleri

Tarih: 2026-05-14

## Epic A - Self-Host Platform

### A1 - Tek Komutlu Kurulum

Kullanici olarak temiz bir VPS uzerinde uygulamayi standart komutla kurmak istiyorum.

Kabul kriterleri:

- Kurulum OS, disk, port, Docker ve domain kontrollerini yapar.
- Gerekli secret'lar otomatik uretilir.
- Kurulum sonunda admin kullanici olusturulur.
- Healthcheck basarili doner.

### A2 - TLS ve Reverse Proxy

Operator olarak alan adini bagladigimda uygulamanin HTTPS ile acilmasini istiyorum.

Kabul kriterleri:

- Caddy konfiguru uretilir.
- HTTP istekleri HTTPS'e yonlenir.
- Sertifika durumu saglik ekraninda gorulur.

### A3 - Update Manager

Operator olarak guncelleme oncesi riskleri gormek ve guncellemeyi guvenle uygulamak istiyorum.

Kabul kriterleri:

- Update oncesi yedek alinir.
- Migration dry-run sonucu gosterilir.
- Update sonrasi smoke test calisir.
- Basarisiz update icin rollback runbook'u vardir.

## Epic B - Kimlik ve Yetki

### B1 - Kullanici Girisi

Kullanici olarak guvenli sekilde giris yapmak istiyorum.

Kabul kriterleri:

- Parola guvenli hash ile saklanir.
- Brute-force rate limit uygulanir.
- Oturum cookie'leri Secure/HttpOnly/SameSite olur.
- Basarisiz giris audit log'a duser.

### B2 - MFA

Admin olarak kullanicilara MFA zorunlu kilmak istiyorum.

Kabul kriterleri:

- TOTP kurulumu desteklenir.
- Recovery code uretilir.
- MFA kapatma admin veya step-up auth ister.

### B3 - Role-Based Access Control

Sirket yoneticisi olarak kullanicilarin sadece gorev alanlarina erismesini istiyorum.

Kabul kriterleri:

- Roller modul bazli yetki tasir.
- API object-level authorization uygular.
- Yetkisiz erisim testleri gecmezse release durur.

## Epic C - Sirket ve Donem

### C1 - Sirket Kurulumu

Admin olarak ilk sirketi vergi ve iletisim bilgileriyle olusturmak istiyorum.

Kabul kriterleri:

- Zorunlu alan validasyonu vardir.
- Varsayilan mali yil olusturulur.
- Hesap plani sablonu yuklenebilir.

### C2 - Donem Kilidi

Muhasebeci olarak kapanmis donemde kayit degisikligini engellemek istiyorum.

Kabul kriterleri:

- Kilitli doneme yeni fis girilemez.
- Kilidi acma ayri yetki ister.
- Kilit/acma audit log'a duser.

## Epic D - Muhasebe Cekirdegi

### D1 - Hesap Plani

Muhasebeci olarak tek duzen hesap planiyla calismak ve alt hesap eklemek istiyorum.

Kabul kriterleri:

- Hesap kodu hiyerarsisi korunur.
- Kullanilmis hesap silinemez, pasife alinir.
- Import/export desteklenir.

### D2 - Yevmiye Fisi

Muhasebeci olarak dengeli yevmiye fisi olusturmak istiyorum.

Kabul kriterleri:

- Borc/alacak esit degilse posting engellenir.
- En az iki satir zorunludur.
- Onayli fis degistirilemez.
- Ters kayit olusturulabilir.

### D3 - Mizan

Denetci olarak belirli tarih araliginda mizan almak istiyorum.

Kabul kriterleri:

- Filtreler tarih, hesap, sirket bazinda calisir.
- Toplam borc/alacak esitligi gosterilir.
- PDF/XLSX/CSV export vardir.

## Epic E - Ticari Islemler

### E1 - Cari Kart

Kullanici olarak musteri ve tedarikci kartlari acmak istiyorum.

Kabul kriterleri:

- Cari tipleri ayrilir.
- Vergi kimlik/TCKN alanlari validasyonla saklanir.
- Cari ekstre alinabilir.

### E2 - Satis Faturasi

Kullanici olarak satis faturasi olusturup muhasebeye otomatik isletmek istiyorum.

Kabul kriterleri:

- Satir bazli KDV hesaplanir.
- Fatura onaylandiginda yevmiye fisi olusur.
- Iptal ters kayitla islenir.
- Fatura audit log'a duser.

### E3 - Tahsilat/Odeme

Kullanici olarak cari hesaba tahsilat ve odeme islemek istiyorum.

Kabul kriterleri:

- Kasa/banka hesabi secilir.
- Cari bakiye guncellenir.
- Yevmiye fisi dengeli olusur.

## Epic F - e-Belge

### F1 - Adapter Arayuzu

Gelistirici olarak farkli ozel entegratorleri ayni contract ile baglamak istiyorum.

Kabul kriterleri:

- Provider interface tanimlidir.
- Mock adapter tum lifecycle'i destekler.
- Provider hatalari standart hata modeline maplenir.

### F2 - UBL-TR Mapper

Sistem olarak faturayi UBL-TR belge modeline cevirmek istiyorum.

Kabul kriterleri:

- Belge XML schema validation'dan gecer.
- UBL paket surumu kayda yazilir.
- Vergi kodlari surumlu kullanilir.

### F3 - Durum Sorgulama

Kullanici olarak gonderdigim belgenin durumunu gormek istiyorum.

Kabul kriterleri:

- Durumlar provider'dan senkronize edilir.
- Retry ve hata ayrimi gosterilir.
- Tum durum degisiklikleri audit log'a duser.

## Epic G - Raporlama

### G1 - Temel Raporlar

Kullanici olarak yevmiye, defteri kebir, mizan, cari ekstre, kasa/banka hareket raporlari almak istiyorum.

Kabul kriterleri:

- Filtreler kaydedilebilir.
- Export desteklenir.
- Yetkisiz rapor export engellenir.

### G2 - Vergi Raporlari

Muhasebeci olarak KDV donem raporu almak istiyorum.

Kabul kriterleri:

- KDV oranlari bazinda ayrim vardir.
- Fatura iptal/iade etkisi gosterilir.
- Rapor kaynagi drill-down ile izlenir.

## Epic H - Backup, Restore ve Operasyon

### H1 - Otomatik Yedek

Operator olarak duzenli sifreli yedek almak istiyorum.

Kabul kriterleri:

- Zamanlama tanimlanir.
- Backup manifest ve checksum uretilir.
- Basarisiz backup alert uretir.

### H2 - Restore Dry-Run

Operator olarak yedegin geri donebilir oldugunu test etmek istiyorum.

Kabul kriterleri:

- Temiz ortamda restore provasi calisir.
- Mizan invariant kontrol edilir.
- Audit hash verification calisir.

### H3 - Saglik Paneli

Admin olarak sistem sagligini tek ekranda gormek istiyorum.

Kabul kriterleri:

- App/DB/queue/disk/backup/TLS durumu gosterilir.
- Kritik sorunlar kirmizi isaretlenir.
- Finansal veri merkeziye gonderilmeden health summary uretilebilir.

## Epic I - Guvenlik ve Uyumluluk

### I1 - Audit Log

Denetci olarak kritik islemleri kim ne zaman yapmis gorebilmek istiyorum.

Kabul kriterleri:

- Audit log append-only olur.
- Hash chain verification vardir.
- Export yetkisi ayridir.

### I2 - KVKK Destek Kontrolleri

Musteri olarak destek ekibinin verime ancak onayla erismesini istiyorum.

Kabul kriterleri:

- Sureli destek token'i uretilir.
- Token kapsam ve sure icerir.
- Tum destek aksiyonlari audit log'a duser.

### I3 - Guvenlik Headerlari

Sistem olarak web uygulamasinin temel browser guvenlik kontrollerini uygulamasini istiyorum.

Kabul kriterleri:

- CSP, HSTS, X-Content-Type-Options, Referrer-Policy tanimlidir.
- Cookie ayarlari guvenlidir.
- DAST smoke test headerlari kontrol eder.


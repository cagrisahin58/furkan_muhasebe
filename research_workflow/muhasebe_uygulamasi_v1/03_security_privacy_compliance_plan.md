# 03 - Guvenlik, Gizlilik ve Uyumluluk Plani

Tarih: 2026-05-14

## 1. Guvenlik Hedefi

Uygulama finansal ve kisisel veri isledigi icin guvenlik hedefi MVP'de "calisir urun" degil, "varsayilan olarak guvenli self-host urun" olmalidir.

Hedef standartlar:

- OWASP ASVS 5.0.0 Level 2.
- OWASP Top 10:2025.
- OWASP API Security Top 10 2023.
- NIST CSF 2.0 operasyon cercevesi.
- KVKK Kisisel Veri Guvenligi Rehberi teknik/idari tedbirleri.

## 2. Temel Ilkeler

- Finansal veri musteri sunucusunda kalir.
- Merkezi kontrol duzlemi finansal veri tasimaz.
- Varsayilan yetki "izin verilmedikce yasak" olur.
- Onaylanmis muhasebe kaydi degistirilmez; ters kayitla duzeltilir.
- Audit log append-only ve hash-chain korumali olur.
- Backup sifrelenmeden sunucu disina cikmaz.
- Support access musteri onayi ve sureli token olmadan acilmaz.
- Kritik aksiyonlar MFA veya step-up auth gerektirebilir.

## 3. Threat Model

| Tehdit | Etki | Kontrol |
| --- | --- | --- |
| Yetkisiz kullanici girisi | Finansal veri sizintisi | MFA, rate limit, parola hashing, session device list |
| Broken object level authorization | Baska sirket/mukellef verisine erisim | Policy engine, company scope, RLS, API contract test |
| Muhasebe kaydi kurcalama | Rapor ve vergi hatasi | Append-only ledger, ters kayit, audit hash chain |
| Yedek sizintisi | Tum finansal verinin aciga cikmasi | Client-side encryption, key rotation, restricted backup user |
| Update supply-chain saldirisi | Sunucu ele gecirme | Signed images, pinned digests, SBOM, vulnerability scan |
| e-Belge provider credential sizintisi | Sahte belge/islem riski | Secret vault/file permissions, audit, rotation |
| XSS/CSRF | Yetkili kullanici adina islem | CSP, output encoding, CSRF token, SameSite cookies |
| SQL injection | Veri kaybi/sizinti | Parameterized queries, ORM/query builder, SAST/DAST |
| SSRF webhook/import | Internal servis erisimi | URL allowlist, network egress policy, metadata IP block |
| Disk dolmasi | Hizmet kesintisi ve backup basarisizligi | Disk monitor, log rotation, backup retention |
| Destek personeli yetki kotuye kullanimi | Gizlilik ihlali | Just-in-time support token, per-action audit, least privilege |

## 4. Kimlik Dogrulama

Gereksinimler:

- Argon2id veya guvenli bcrypt parametreleriyle parola saklama.
- MFA: TOTP ilk faz, WebAuthn/passkey ileri faz.
- Oturum cookie'leri HttpOnly, Secure, SameSite.
- Parola reset token'lari tek kullanimlik ve kisa omurlu.
- Admin aksiyonlarinda step-up auth.
- Brute-force icin IP ve hesap bazli rate limit.
- Eski oturumlari kapatma ve cihaz listesi.

## 5. Yetkilendirme

Yetki modeli:

- RBAC temel katman.
- Sirket/mukellef bazli scope.
- Kritik varliklarda object-level policy.
- Rapor export icin ayri izin.
- Donem kilidi asma icin ayri izin.

Kontrol noktasi:

- API endpoint'leri UI'dan gelen rol bilgisine guvenmez.
- Tum sorgular `company_id` scope ile calisir.
- PostgreSQL RLS ikinci savunma katmani olarak kullanilir.

## 6. Veri Guvenligi

### Veritabani

- PostgreSQL yalniz uygulama network'unden erisilebilir.
- DB kullanicilari ayrilir: app, migration, backup, readonly.
- Migration kullanicisi runtime'da kullanilmaz.
- Hassas alanlar icin uygulama seviyesinde alan sifreleme degerlendirilir.

### Dosyalar

- Ekler virus/malware taramasindan gecirilir.
- Dosya tipleri allowlist ile sinirlanir.
- Public path'e dogrudan yazilmaz.
- Download linkleri yetki kontrolu ve audit ile uretilir.

### Backup

- Backup sifrelenir.
- Backup anahtari uygulama veritabanindan ayri saklanir.
- Restore duzenli test edilir.
- Backup retention ve imha politikasi tanimlanir.

## 7. Audit ve Muhasebe Guvenilirligi

Audit log'a dusmesi gereken aksiyonlar:

- login/logout/fail,
- MFA degisikligi,
- kullanici/rol degisikligi,
- sirket ayarlari,
- hesap plani degisikligi,
- fatura olusturma/onay/iptal,
- yevmiye fisi olusturma/onay/ters kayit,
- donem kilitleme/acma,
- e-Belge gonderim/durum/iptal,
- export,
- backup/restore,
- destek erisimi.

Audit log alanlari:

- actor user id,
- company id,
- action,
- resource type/id,
- before/after summary,
- request id,
- IP/user agent,
- created_at,
- previous_hash,
- current_hash.

## 8. KVKK Plani

### Roller

Self-host modelde tipik rol dagilimi:

- Musteri: veri sorumlusu.
- Yazilim saglayici: yalniz yazilim lisansi veriyorsa veri isleyen olmayabilir.
- Yazilim saglayici destek, yedek, monitoring veya uzaktan erisim hizmeti veriyorsa veri isleyen olabilir.

Bu nedenle sozlesme seti:

- lisans ve kullanim sozlesmesi,
- veri isleme sozlesmesi,
- destek erisimi protokolu,
- ihlal bildirimi proseduru,
- yedek ve imha politikasi,
- gizlilik ve sir saklama hukumleri.

### Urun Kontrolleri

- Veri minimizasyonu.
- Kullanici bazli erisim kaydi.
- Export loglama.
- Saklama/imha politikasi ekranlari.
- Yedek sifreleme.
- Destek erisimi musteri onayi.
- Telemetry opt-in.
- Loglarda kisisel veri maskeleme.

## 9. e-Belge ve e-Defter Uyumluluk Plani

### e-Fatura/e-Arsiv

MVP karari:

- Ozel entegrator adapterleriyle baslanir.
- Provider credentials musteri instance'inda saklanir.
- GIB teknik paketleri ve UBL-TR surumleri surumlu izlenir.
- GIB kullanici listesi/kod listesi guncellemeleri icin update task'i planlanir.

Dogrudan GIB entegrasyonu:

- Ayri fazdir.
- Test portali, teknik yeterlilik, imzalama/mali muhur, uptime ve operasyon gereksinimleri ayrica incelenir.

### e-Defter

MVP:

- Yevmiye, defteri kebir, mizan, donem raporlari ve export.
- e-Defter'e hazir veri modeli.
- Berat/mali muhur/imza sureci icin adapter tasarimi.

Resmi uyumluluk:

- GIB uyumluluk onayi alinmadan pazarlama metninde "resmi e-Defter yazilimi" denmez.
- Uyumluluk testi ve onay sureci ayri release gate olur.

## 10. Host Hardening

VPS kurulum checklist:

- Sadece gerekli portlar acik: 80/443, SSH opsiyonel ve kisitli.
- SSH password login kapali, key-based auth.
- Firewall aktif.
- Otomatik guvenlik guncellemeleri.
- Docker rootless veya en azindan non-root container.
- Container capabilities azaltma.
- Read-only filesystem mumkun olan servislerde aktif.
- Secret dosyalari `0600`.
- Log rotation.
- Disk doluluk uyarisi.
- Saat senkronizasyonu.

## 11. Supply Chain Guvenligi

- Dependency lockfile zorunlu.
- SBOM uretilir.
- Container imajlari imzalanir.
- Imaj digest pinlenir.
- CI'da dependency ve container vulnerability scan.
- Kritik/yuksek aciklar release blocker olur.
- Migration script'leri review gerektirir.

## 12. Incident Response

Olay akisi:

1. Tespit: alert, musteri bildirimi, log anomalisi.
2. Siniflandirma: veri ihlali, hizmet kesintisi, finansal veri butunlugu, provider hatasi.
3. Izolasyon: support token iptali, ilgili entegrasyon credential rotation.
4. Analiz: audit log, request id, DB snapshot.
5. Bildirim: musteri, gerekirse KVKK/hukuk sureci.
6. Duzeltme: patch, config, veri onarim plani.
7. Postmortem: kok neden, kalici aksiyon.

## 13. Release Guvenlik Kapilari

MVP release icin kapilar:

- SAST gecer.
- Dependency scan kritik/yuksek bulgu olmadan gecer veya risk kabul kaydi vardir.
- DAST smoke gecer.
- Auth/authorization test paketi gecer.
- Backup restore testi gecer.
- Audit log hash verification gecer.
- Migration rollback provasi yapilir.
- Secret scanning temizdir.

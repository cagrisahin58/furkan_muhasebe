# 04 - Test ve Kalite Plani

Tarih: 2026-05-14

## 1. Kalite Hedefi

Muhasebe uygulamasinda kalite yalniz UI'nin hatasiz calismasi degildir. Asil hedef:

- finansal veri butunlugu,
- yetki izolasyonu,
- mevzuat degisikligine dayanacak adapter mimarisi,
- yedekten geri donebilirlik,
- denetlenebilirlik,
- repeatable self-host deployment.

## 2. Test Piramidi

```mermaid
flowchart TD
  E2E["E2E / Browser / Critical Flows"]
  Contract["API ve Integration Contract Tests"]
  Integration["DB + Service Integration Tests"]
  Property["Property-Based Accounting Invariant Tests"]
  Unit["Unit Tests"]
  Static["Static Analysis / Typecheck / Lint"]
  Static --> Unit --> Property --> Integration --> Contract --> E2E
```

## 3. Static Quality Gates

Her PR icin:

- TypeScript typecheck.
- ESLint.
- Prettier/check.
- SQL migration lint.
- Secret scan.
- Dependency audit.
- Container scan.
- License policy kontrolu.

## 4. Unit Tests

Kapsam:

- para/decimal islemleri,
- vergi hesaplama,
- hesap plani validasyonu,
- yevmiye fis kurallari,
- fatura satir toplamlari,
- donem kilidi,
- rol/izin policy fonksiyonlari.

Ornek invariant:

- `sum(debit) == sum(credit)`.
- Her journal line ya borc ya alacak tasir; ikisi ayni anda dolu olamaz.
- Kilitli doneme posting yapilamaz.
- Onayli fis update edilemez.
- Iptal edilen fatura ters muhasebe etkisi uretir.

## 5. Property-Based Tests

Muhasebe cekirdegi icin random senaryolar uretilir:

- rastgele fatura satirlari,
- farkli KDV oranlari,
- iskonto kombinasyonlari,
- odeme/tahsilat parcalari,
- iptal/iade senaryolari.

Beklenen:

- hesaplar asla binary float hatasi uretmez,
- fisler daima dengelidir,
- cari bakiye hareket toplamiyla uyumludur,
- mizan toplam borc/alacak esit kalir.

## 6. Integration Tests

Gercek PostgreSQL ile:

- migration up/down,
- transaction rollback,
- RLS policy,
- company isolation,
- yevmiye posting,
- fatura -> journal entry,
- tahsilat -> journal entry,
- rapor sorgulari,
- backup manifest olusturma.

## 7. API Contract Tests

OpenAPI/typed route contract zorunlu olmalidir.

Testler:

- request validation,
- response schema,
- auth required,
- role denied,
- company scope denied,
- pagination,
- error shape,
- idempotency key.

## 8. e-Belge Adapter Testleri

Her provider adapter icin contract:

- belge validasyonu,
- gonderim,
- durum sorgulama,
- hata mapleme,
- iptal/iade,
- XML/PDF indirme,
- retry/idempotency,
- provider downtime davranisi.

Mock adapter her CI kosusunda calisir. Gercek sandbox adapter nightly veya manuel onayli test olarak calisir.

## 9. E2E Testler

Kritik akislari kapsar:

- ilk kurulum,
- admin login + MFA,
- sirket olusturma,
- hesap plani import,
- satis faturasi,
- tahsilat,
- mizan raporu,
- donem kilidi,
- yedek alma,
- restore dry-run,
- kullanici rol kisitlama,
- e-Belge mock gonderim.

E2E testler Playwright ile planlanir.

## 10. Security Tests

### Otomatik

- SAST.
- Dependency scan.
- Container image scan.
- Secret scan.
- DAST smoke.
- Basic CSP/header tests.
- Rate limit tests.
- CSRF tests.
- Authorization matrix tests.

### Manuel / Release Oncesi

- ASVS 5.0 L2 checklist review.
- Threat model review.
- Support access review.
- Backup key handling review.
- e-Belge credential handling review.
- Pentest beta oncesi.

## 11. Performance Tests

Senaryolar:

- 10K cari hareket import.
- 100K journal line raporlama.
- Aylik mizan raporu.
- PDF export kuyrugu.
- Eslestirme/banka import.

Not: Rakamlar planlama senaryosudur; gercek hedefler pilot musteri verisiyle netlestirilmelidir.

## 12. Backup/Restore Testleri

Her release icin:

- yedek olustur,
- checksum dogrula,
- temiz instance'a restore et,
- migration version dogrula,
- audit hash dogrula,
- mizan invariant dogrula,
- eklenti dosyalari dogrula.

## 13. Data Migration Testleri

Migration gereksinimleri:

- Her migration idempotent veya tek seferlik acik olmalidir.
- Buyuk tablolar icin lock riski belirtilmelidir.
- Migration oncesi yedek zorunludur.
- Rollback stratejisi yazilidir.
- Fixture DB uzerinde upgrade testi calisir.

## 14. Test Verisi

Fixture setleri:

- minimal sirket,
- KOBI satis/alis senaryosu,
- mali musavir cok sirket senaryosu,
- KDV farkli oran senaryosu,
- iptal/iade senaryosu,
- donem kapama senaryosu,
- yetki izolasyonu senaryosu.

Kisisel veri iceren gercek musteri verisi test ortaminda kullanilmaz; anonimlestirme araci olmadan production dump test ortamina alinmaz.

## 15. Definition of Done

Bir feature tamamlanmis sayilmaz, eger:

- domain invariant testleri yoksa,
- authorization testi yoksa,
- audit log etkisi dusunulmemisse,
- migration gerekiyorsa migration testi yoksa,
- rapor/export etkisi kontrol edilmemisse,
- backup/restore etkisi bilinmiyorsa.


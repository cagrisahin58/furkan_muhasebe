# 02 - Mimari ve Deployment Plani

Tarih: 2026-05-14  
Hedef: VPS/VDS/dedicated sunucuda calisabilecek web tabanli muhasebe uygulamasi.

## 1. Mimari Karar Ozeti

Ana mimari, "single-tenant self-host appliance + opsiyonel kontrol duzlemi" olarak belirlenmistir.

Musteri finansal verisi musteri sunucusunda kalir. Merkezi kontrol duzlemi yalniz su bilgileri tutar:

- lisans id,
- kurulum id,
- uygulama surumu,
- update kanali,
- son healthcheck zaman damgasi,
- anonim kapasite/saglik ozeti,
- destek bileti icin musteri onayi varsa gecici destek token'i.

Kontrol duzlemi; fatura, cari, muhasebe fisi, rapor veya kisi verisi almaz.

```mermaid
flowchart LR
  User["Kullanici Tarayicisi"] --> Caddy["Caddy / TLS / Reverse Proxy"]
  Caddy --> Web["React Web UI"]
  Caddy --> API["Backend API"]
  API --> DB["PostgreSQL"]
  API --> Redis["Redis / Queue"]
  API --> Worker["Background Worker"]
  Worker --> Backup["Encrypted Backups"]
  Worker --> Integrator["e-Belge Adapterleri"]
  Appliance["Musteri VPS Appliance"] -. health/license only .-> Control["Opsiyonel Kontrol Duzlemi"]
```

## 2. Stack Onerisi

### Backend

- TypeScript + NestJS veya Fastify tabanli modular monolith.
- Domain katmani framework bagimsiz tutulur.
- PostgreSQL transaction'lari servis seviyesinde acik yonetilir.
- Drizzle ORM veya SQL-first repository yaklasimi tercih edilir.
- Para islemleri icin PostgreSQL `numeric` ve uygulama tarafinda decimal kutuphanesi kullanilir.

Gerekce: TypeScript ile frontend/backend tip paylasimi, API contract testleri ve self-host kurulumda sade runtime.

### Frontend

- React + TypeScript.
- TanStack Query.
- Zod ile form/API validasyonu.
- React Hook Form.
- Role-aware route guard.
- PWA destekli responsive UI.

### Veritabani

- PostgreSQL.
- Row Level Security sirket/mukellef izolasyonu icin ikinci savunma katmani olarak kullanilir.
- `company_id` tum finansal tablolarda zorunlu olur.
- Kritik ledger tablolari append-only mantikla tasarlanir.

### Queue ve Worker

- Redis veya PostgreSQL-backed queue.
- Gorevler: e-Belge durum sorgulama, PDF uretimi, export, backup, restore test, e-posta gonderimi, scheduled healthcheck.

### Reverse Proxy ve TLS

- Caddy onerilir.
- Caddy otomatik HTTPS ile uygun alan adlari icin sertifika alma/yenileme ve HTTP'den HTTPS'e yonlendirme yapabilir.

### Container Runtime

- Docker Compose.
- Mumkunse Docker rootless mode.
- Container'lar non-root user ile calisir.
- Imajlar pinlenmis digest ile yayinlanir.

## 3. Deployment Profilleri

### Profil A - Tek Isletme

Bir VPS uzerinde tek musteri ve bir veya birden fazla sirket.

Kullanim:

- KOBI,
- serbest meslek,
- tek firma grubu.

### Profil B - Mali Musavir Ofisi

Bir VPS uzerinde tek musteri olarak mali musavir ofisi; uygulama icinde birden fazla mukellef/sirket.

Kullanim:

- ofis personeli icin rol bazli yetki,
- mukellef bazli veri izolasyonu,
- denetci/salt-okunur erisim.

Not: Bir hosting operatorunun farkli musteri firmalarini ayni uygulama instance'inda barindirmasi onerilmez. Farkli ticari musteriler icin ayri instance daha guvenli ve desteklenebilir olur.

### Profil C - Dedicated/Enterprise

Tek dedicated sunucuda:

- app,
- DB,
- backup staging,
- monitoring agent,
- opsiyonel read replica.

## 4. Paket Yapisi

Planlanan repo yapisi:

```text
apps/
  web/
  api/
  worker/
packages/
  domain/
  db/
  ui/
  integrations/
infra/
  docker/
  caddy/
  systemd/
  backup/
docs/
  runbooks/
  adr/
```

## 5. Cekirdek Domain Mimarisi

Muhasebe cekirdegi uygulamanin en korumali bolgesidir.

Katmanlar:

- `domain`: Account, JournalEntry, Invoice, Tax, Payment kurallari.
- `application`: use-case servisleri; transaction boundary burada.
- `infrastructure`: database, queue, file storage, e-Belge provider.
- `api`: HTTP endpoints, auth, request validation.
- `web`: kullanici arayuzu.

## 6. Ledger Tasarimi

Temel kurallar:

- Onaylanmis yevmiye fisi degistirilmez.
- Duzeltme ters kayitla yapilir.
- Her `journal_entry` en az iki `journal_line` icerir.
- Borc toplam = alacak toplam constraint olarak korunur.
- Donem kilitliyse yeni kayit veya duzeltme girilemez.
- Her muhasebe fisinin kaynagi vardir: manuel, fatura, odeme, acilis, kapanis, duzeltme.

Onerilen tablolar:

```text
journal_entries
  id
  company_id
  fiscal_period_id
  entry_no
  entry_date
  source_type
  source_id
  status
  memo
  posted_by
  posted_at
  reversed_entry_id
  created_at

journal_lines
  id
  journal_entry_id
  company_id
  account_id
  contact_id
  debit_amount
  credit_amount
  currency
  description
```

## 7. Multi-Company ve Izolasyon

Tek instance icinde birden fazla sirket olabilir. Bu, mali musavir ofisleri icin gereklidir.

Kontroller:

- Her finansal entity `company_id` tasir.
- Uygulama katmaninda access policy zorunludur.
- PostgreSQL RLS ikinci savunma katmani olarak planlanir.
- Cross-company raporlar sadece acik yetkiyle uretilir.
- Export dosyalari sirket id ve kullanici yetkisine bagli olusturulur.

## 8. e-Belge Entegrasyon Mimarisi

e-Belge modulunun cekirdek muhasebeden ayrilmasi zorunludur.

```mermaid
flowchart TD
  Invoice["Fatura Domain Modeli"] --> Mapper["UBL-TR Mapper"]
  Mapper --> Validator["Schema ve Business Rule Validator"]
  Validator --> Provider["Provider Adapter"]
  Provider --> OE["Ozel Entegrator API"]
  Provider --> Mock["Mock/Sandbox Adapter"]
  Provider --> Direct["GIB Direct Integration - ileri faz"]
  Provider --> Events["Integration Events"]
```

Adapter arayuzu:

- `createDocument`
- `validateDocument`
- `sendDocument`
- `getStatus`
- `cancelDocument`
- `downloadXml`
- `downloadPdf`
- `syncUserList`

Surumleme:

- UBL-TR paket surumu kayit altina alinir.
- Vergi kod listeleri surumlu tutulur.
- GIB duyurulari icin manuel update checklist'i ve ileride otomatik feed izleme planlanir.

## 9. Backup ve Restore Mimarisi

PostgreSQL dokumantasyonu SQL dump, dosya sistemi seviyesinde backup ve continuous archiving/PITR yaklasimlarini ayirir. Bu urun icin iki seviyeli strateji onerilir:

### MVP Backup

- Gunluk sifreli logical backup.
- Haftalik full export paketi.
- Dosya ekleriyle tutarli snapshot.
- Backup manifest ve checksum.
- Restore dry-run komutu.

### Ileri Backup

- WAL archiving ve point-in-time recovery.
- S3/SFTP hedeflerine off-site kopya.
- Backup retention policy.
- Restore tatbikati raporu.

## 10. Guncelleme Stratejisi

Guncelleme akisi:

1. Surum manifest'i indirilir.
2. Uygunluk kontrolu yapilir: disk, DB versiyonu, mevcut app versiyonu.
3. Otomatik yedek alinir.
4. Migration dry-run yapilir.
5. Container imajlari cekilir.
6. DB migration uygulanir.
7. Healthcheck ve smoke test calisir.
8. Basarisiz olursa eski imaj ve son yedekle rollback proseduru baslar.

## 11. Observability

Musteri sunucusunda:

- structured JSON logs,
- request id,
- audit log,
- health endpoint,
- queue lag,
- disk kullanim,
- backup age,
- DB migration version,
- e-Belge provider status.

Merkezi kontrol duzlemine opsiyonel gidenler:

- app version,
- instance id,
- health status,
- backup freshness summary,
- license status.

Finansal icerik, belge, kisi verisi veya rapor merkeziye gonderilmez.

## 12. Kurulum Akisi

Operator icin hedef deneyim:

```bash
curl -fsSL https://downloads.example.com/furkan-muhasebe/install.sh | bash
```

Guvenlik notu: Gercek implementasyonda pipe-to-shell tek secenek olmamalidir. Paket imzasi, checksum ve manuel kurulum dokumani saglanmalidir.

Kurulum adimlari:

- OS uygunluk kontrolu.
- Docker/rootless kontrolu.
- Domain DNS kontrolu.
- Caddy/TLS ayari.
- Postgres volume olusturma.
- Secret generation.
- Admin kullanici.
- Ilk sirket.
- Backup hedefi.
- Smoke test.

## 13. Alternatif Mimari Degerlendirmesi

| Alternatif | Arti | Eksi | Karar |
| --- | --- | --- | --- |
| Merkezi SaaS | kolay update, tek operasyon | merkezi veri riski, scaling ve KVKK sozlesme yuku | ana model degil |
| Saf self-host, kontrol duzlemsiz | veri tamamen musteri tarafinda | update/lisans/destek zor | tek basina onerilmez |
| Self-host + hafif kontrol duzlemi | veri izole, operasyon yonetilebilir | kontrol duzlemi gelistirme maliyeti | onerilen |
| Kubernetes per customer | ileri olcek ve HA | VPS musterisi icin karmasik | ileri enterprise faz |
| Mevcut ERPNext/Odoo fork | hizli baslangic | Turkiye/GIB ve urun kontrolu sinirli | arastirma/prototip icin olabilir, ana urun icin degil |


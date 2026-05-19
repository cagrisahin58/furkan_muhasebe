# 05 - Faz Bazli Teslimat Yol Haritasi

Tarih: 2026-05-14

## Faz 0 - Kesif, Hukuki/Mali Dogrulama ve Prototip

Amac:

- PRD'nin SMMM/hukuk/danisman dogrulamasindan gecmesi.
- e-Belge provider seceneklerinin netlesmesi.
- Teknik prototipin muhasebe invariant'larini gostermesi.

Ciktilar:

- Onayli kapsam.
- Veri isleme ve KVKK sozlesme taslaklari.
- e-Belge provider shortlist.
- Domain prototype: hesap plani, yevmiye, fatura -> fis.
- Risk kaydi.

Exit criteria:

- "Resmi e-Defter iddiasi yok" siniri kabul edilir.
- Ozel entegrator MVP yolu onaylanir.
- Teknoloji stack kilitlenir.

## Faz 1 - Temel Platform

Amac:

- Web/API/DB/worker temelini kurmak.
- Self-host kurulumun ilk calisir halini yapmak.

Ciktilar:

- Monorepo scaffold.
- Auth, user, role, permission.
- Company/fiscal year.
- PostgreSQL migration sistemi.
- Caddy + Docker Compose.
- Healthcheck.
- CI kalite kapilari.

Exit criteria:

- Temiz VPS/local VM uzerinde kurulum calisir.
- Admin login ve ilk sirket olusturma tamamlanir.
- Typecheck/test/lint CI gecer.

## Faz 2 - Muhasebe Cekirdegi

Amac:

- Cift tarafli muhasebe cekirdegini guvenilir hale getirmek.

Ciktilar:

- Hesap plani.
- Yevmiye fisi.
- Donem kilidi.
- Audit log.
- Mizan, yevmiye, defteri kebir.
- Property-based invariant testleri.

Exit criteria:

- Borc/alacak dengesi DB ve domain seviyesinde korunur.
- Onayli fis degistirilemez.
- Ters kayit akisi calisir.

## Faz 3 - Ticari Islemler

Amac:

- On muhasebe akislariyla cekirdegi kullanilir hale getirmek.

Ciktilar:

- Cari hesap.
- Satis faturasi.
- Alis faturasi.
- Gider fisi.
- Tahsilat/odeme/virman.
- Kasa/banka.
- Basit stok/hizmet kartlari.
- Cari ekstre, alacak/borc yaslandirma.

Exit criteria:

- Satis faturasi + tahsilat + mizan ucgeni dogru calisir.
- Iptal/iade muhasebe etkisi ters kayitla izlenir.
- Raporlar export edilir.

## Faz 4 - e-Belge ve Turkiye Lokalizasyonu

Amac:

- e-Fatura/e-Arsiv entegrasyon altyapisini provider-agnostic kurmak.

Ciktilar:

- e-Belge adapter arayuzu.
- Mock/sandbox adapter.
- Provider 1 adapter.
- UBL-TR mapper.
- Vergi kodlari ve KDV raporlari.
- GIB duyuru/update takip checklist'i.

Exit criteria:

- Mock adapter CI'da lifecycle testlerini gecer.
- Provider sandbox'ta gonderim/durum/iptal test edilir.
- Provider hata kodlari kullaniciya anlasilir maplenir.

## Faz 5 - Operasyon, Backup ve Guvenlik Sertlestirme

Amac:

- Self-host modelin gercek musteri ortaminda desteklenebilir olmasi.

Ciktilar:

- Backup/restore UI ve CLI.
- Update manager.
- License/health kontrol duzlemi.
- Log/metrics/alerting.
- Host hardening script/checklist.
- ASVS L2 kontrol listesi.
- Security scan pipeline.

Exit criteria:

- Backup restore drill basarili.
- Guncelleme oncesi yedek ve smoke test calisir.
- Kritik/yuksek guvenlik acigi yoktur.

## Faz 6 - Beta Pilot

Amac:

- Gercek kullanici akislariyla urunu dogrulamak.

Ciktilar:

- 2-5 pilot musteri veya test ofisi.
- Pilot runbook.
- Destek sureci.
- Bug/feedback backlog.
- Migration ve veri import ihtiyac listesi.

Exit criteria:

- Pilotlarda core muhasebe akislari tamamlanir.
- Restore tatbikati en az bir pilot benzeri ortamda gecer.
- Kritik finansal veri hatasi yoktur.

## Faz 7 - Genel Yayina Hazirlik

Amac:

- Ticari yayina hazir, desteklenebilir urun cikarmak.

Ciktilar:

- Public docs.
- Kurulum/runbook.
- Support SLA taslagi.
- Lisans modeli.
- Release notes.
- Guvenlik raporu.
- Veri isleme sozlesme paketi.

Exit criteria:

- Clean install ve upgrade dokumante.
- Guvenlik ve backup kapilari tamam.
- Destek ekibi runbook ile olay yonetebilir.

## Risk Kaydi

| Risk | Olasilik | Etki | Azaltma |
| --- | --- | --- | --- |
| GIB teknik degisiklikleri | Yuksek | Yuksek | Adapter surumleme, provider ile baslama, update checklist |
| Self-host destek yukunun artmasi | Yuksek | Orta/Yuksek | Healthcheck, update manager, runbook, kontrol duzlemi |
| Backup restore basarisizligi | Orta | Cok yuksek | Her release restore testi, manifest/checksum |
| Yetki izolasyonu hatasi | Orta | Cok yuksek | RLS, policy tests, ASVS, API authorization matrix |
| Muhasebe invariant hatasi | Orta | Cok yuksek | Property tests, DB constraints, append-only ledger |
| Provider API kilitlenmesi | Orta | Orta | Adapter abstraction, en az iki provider planlama |
| KVKK rol belirsizligi | Orta | Yuksek | Sozlesme seti, veri isleme minimizasyonu |
| Update supply-chain riski | Orta | Yuksek | Signed images, SBOM, digest pinning |

## Release Definition of Done

Her release:

- changelog vardir,
- migration notu vardir,
- backup-on-upgrade test edilmistir,
- restore testi gecmistir,
- smoke test gecmistir,
- security scan gecmistir,
- audit log etkisi dogrulanmistir,
- dokumantasyon gunceldir.

## Ilk Implementasyon Sprintleri

Sprint 1:

- monorepo scaffold,
- Docker Compose,
- API healthcheck,
- web login shell,
- DB migration altyapisi.

Sprint 2:

- auth/RBAC,
- company/fiscal year,
- account plan seed,
- CI kalite kapilari.

Sprint 3:

- journal entry domain,
- debit/credit invariant,
- mizan raporu,
- audit log baslangici.

Sprint 4:

- invoice domain,
- invoice -> journal posting,
- cari hesap,
- tahsilat/odeme.

Sprint 5:

- backup/restore MVP,
- e-Belge mock adapter,
- first E2E critical flow.


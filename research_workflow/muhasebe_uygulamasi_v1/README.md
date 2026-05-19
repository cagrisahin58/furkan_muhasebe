# Furkan Muhasebe - PRD ve Uygulama Plani v1

Tarih: 2026-05-14  
Durum: Planlama ve urun tanimi tamamlandi; implementasyon oncesi kaynak dokuman paketi.

Bu klasor, VPS/VDS/dedicated sunucu mustelerine self-host olarak sunulabilecek web tabanli muhasebe uygulamasi icin PRD, mimari kararlar, guvenlik, uyumluluk, test ve teslimat planini icerir.

## Ana Karar

Onerilen model, merkezi finansal veri tutan klasik SaaS degil; her musteri icin kendi VPS/VDS/dedicated sunucusunda calisan tekil uygulama kurulumu ve istege bagli, finansal veri tasimayan hafif bir kontrol duzlemidir.

Bu model:

- musteri verisini kendi sunucusunda tutar,
- VPS/VDS satis modeliyle uyumludur,
- merkezi veritabani olcekleme riskini azaltir,
- fakat guncelleme, yedek, destek ve guvenlik operasyonunu disiplinli hale getirmeyi zorunlu kilar.

## Dokumanlar

- [00_research_brief.md](00_research_brief.md): Guncel kaynaklara dayali arastirma ozeti ve stratejik kararlar.
- [01_product_prd.md](01_product_prd.md): Urun gereksinimleri, moduller, kullanici rolleri, kapsam ve kabul kriterleri.
- [02_architecture_and_deployment.md](02_architecture_and_deployment.md): Teknik mimari, veri modeli, deployment modeli, update ve backup stratejisi.
- [03_security_privacy_compliance_plan.md](03_security_privacy_compliance_plan.md): Guvenlik, KVKK, e-Belge/e-Defter, threat model ve operasyonel kontroller.
- [04_test_quality_plan.md](04_test_quality_plan.md): Test piramidi, domain invariant testleri, CI kapilari ve kalite stratejisi.
- [05_delivery_roadmap.md](05_delivery_roadmap.md): Faz bazli yol haritasi, riskler, Definition of Done ve release kapilari.
- [06_backlog_acceptance_criteria.md](06_backlog_acceptance_criteria.md): Epic/story backlog ve kabul kriterleri.
- [GOAL.md](GOAL.md): Bu oturumda tanimlanan hedefin kalici ozeti.

## Kritik Uyari

Bu dokumanlar yazilim muhendisligi ve urun tasarimi belgesidir; vergi, muhasebe ve KVKK konularinda nihai hukuki/mali gorus yerine gecmez. e-Belge, e-Defter, muhafaza/ibraz ve KVKK sozlesmeleri icin SMMM, vergi danismani ve hukuk danismani ile dogrulama kapisi planin parcasidir.


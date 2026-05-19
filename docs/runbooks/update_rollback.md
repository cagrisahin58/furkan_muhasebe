# Update ve Rollback Runbook

## Preflight

1. `/api/ops/update/preflight` sonucu okunur.
2. Disk, son yedek, migration dry-run ve smoke gate alanlari `ok` olmalidir.
3. Kritik/yuksek dependency veya container acigi varsa update durdurulur.

## Update Dry-Run

1. `/api/ops/update/dry-run` cagrisi otomatik sifreli yedek olusturur.
2. Manifest checksum kaydedilir.
3. Migration dry-run ve smoke sonucuna bakilir.

## Rollback

1. Yeni container durdurulur.
2. Onceki imaj digest'i ile servis tekrar baslatilir.
3. Son basarili backup manifest'i ile restore dry-run calistirilir.
4. Audit hash verification ve mizan invariant kontrol edilir.
5. Kullaniciya surum, zaman, etki ve aksiyon ozeti verilir.

Gercek musteri verisinde rollback/restore kullanici onayi ve olay kaydi olmadan uygulanmaz.

# Backup ve Restore Runbook

## Backup

1. Uygulamadan `POST /api/backups` cagrilir.
2. AES-256-GCM ile sifreli backup ve manifest uretilir.
3. Manifest checksum, instance id, versiyon ve sayimlari icerir.
4. Backup job audit log'a yazilir.

## Restore Dry-Run

1. `POST /api/backups/restore-dry-run` veya `npm run backup:dry-run -- <manifest>` calistirilir.
2. Checksum dogrulanir.
3. Audit hash chain dogrulanir.
4. Sirket bazli mizan borc/alacak esitligi kontrol edilir.

## Operasyon Notu

Production profilde backup anahtari veritabanindan ayri secret olarak saklanir. Off-site kopya icin SFTP/S3 hedefleri sadece sifreli payload alir.

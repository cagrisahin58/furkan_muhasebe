# Furkan Muhasebe

Self-host calisacak web tabanli muhasebe ve on muhasebe uygulamasi.

## Calistirma

```bash
npm install
npm run dev
```

- Web: http://127.0.0.1:5173
- API: http://127.0.0.1:4000/api/health

Ilk acilista kurulum sihirbazi admin kullanici, ilk sirket, mali donem, tek duzen hesap plani, vergi kodlari, ornek cari, hizmet ve kasa hesabi olusturur.

## Kapsanan MVP Akislari

- Kurulum/onboarding sihirbazi.
- Guvenli parola hash, oturum cookie, MFA kurulumu, brute-force kilidi.
- RBAC ve sirket bazli object-level authorization.
- Sirket, mali donem, donem kilitleme/acma.
- Tek duzen hesap plani, alt hesap ekleme, kullanilmis hesaplari pasife alma.
- Dengeli yevmiye fisi ve kilitli donem kontrolu.
- Satis/alis/gider faturasi, satir bazli KDV, onayda otomatik fis.
- Fatura iptalinde ters kayit.
- Cari kart, stok/hizmet karti, kasa/banka, tahsilat/odeme.
- Mizan, yevmiye defteri, defteri kebir, cari ekstre, KDV, yaslandirma, stok hareket raporlari.
- CSV/XLSX/PDF export ve export audit log.
- e-Belge provider interface ve mock sandbox lifecycle.
- Append-only audit log ve hash-chain verification.
- Sifreli backup, manifest/checksum, restore dry-run.
- Update dry-run, backup-on-update, smoke/rollback runbook baglantisi.
- Health summary, telemetry opt-in, license/update channel ayarlari.

## Kalite Kapilari

```bash
npm run typecheck
npm test
npm run build
npm audit --audit-level=high
```

## Not

Gelistirme modunda veri `DATA_FILE` ile belirlenen JSON dosyasina yazilir. Production hedefi icin Postgres semasi `packages/db/migrations/001_initial.sql`, Docker Compose profili `infra/docker/docker-compose.yml`, Caddy profili `infra/caddy/Caddyfile` altindadir.

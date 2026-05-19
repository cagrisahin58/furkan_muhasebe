# Security Release Checklist

- TypeScript typecheck gecti.
- Test paketi gecti.
- `npm audit --audit-level=high` temiz.
- Auth, RBAC ve company scope testleri gecti.
- Audit hash-chain verification gecti.
- Backup restore dry-run gecti.
- Export aksiyonlari audit log'a dustu.
- CSP, HSTS, X-Content-Type-Options, Referrer-Policy, X-Frame-Options basliklari aktif.
- Production secret'lari default veya `change-me` degil.
- e-Belge provider credential'lari uygulama veritabaninda duz metin saklanmiyor.

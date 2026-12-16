# scripts

Skrip utilitas untuk pengembangan dan operasi dashboard:

| Skrip | Kegunaan |
|---|---|
| `bootstrap_db.py` | Membuat pengguna & database PostgreSQL lokal (`dashboard_pertanian`, `dashboard_pertanian_test`) lalu menulis `.env` (tanpa menyimpan sandi superuser). |
| `seed.py` | Mengisi data awal dari `data/raw/` secara idempotent. |
| `buat_admin.py` | Membuat/memperbarui akun admin (hash Argon2id lewat prompt tersembunyi). |
| `backup_db.ps1` | Backup database format custom (`pg_dump -Fc`) ke `backups/` di Windows. |
| `backup_db.sh` | Backup database format custom (`pg_dump -Fc`) ke `backups/` di Linux/macOS. |

Panduan penggunaan backup dan pemulihan ada di `docs/DEPLOY.md`.

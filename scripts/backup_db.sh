#!/usr/bin/env bash
# Cadangkan database PostgreSQL ke backups/ dalam format custom (-Fc).
# Kredensial dibaca dari DATABASE_URL (lingkungan atau .env root repo) atau
# PGPASSWORD/pgpass; skrip ini tidak menyimpan kredensial apa pun.
#
# Pemakaian (Linux/macOS):
#   bash scripts/backup_db.sh
#
# Pencarian pg_dump: PG_BIN -> PATH -> lokasi umum Linux/macOS.

set -euo pipefail
umask 077

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_PATH="$REPO_ROOT/.env"
FOLDER_BACKUP="$REPO_ROOT/backups"

baca_env() {
    local path="$1" kunci="$2"
    [ -f "$path" ] || return 0
    local baris
    baris="$(grep -E "^[[:space:]]*${kunci}=" "$path" | tail -n 1 || true)"
    [ -n "$baris" ] || return 0
    local nilai="${baris#*=}"
    nilai="${nilai%$'\r'}"
    nilai="${nilai#"${nilai%%[![:space:]]*}"}"
    nilai="${nilai%"${nilai##*[![:space:]]}"}"
    if [ "${#nilai}" -ge 2 ]; then
        local awal="${nilai:0:1}" akhir="${nilai: -1}"
        if { [ "$awal" = '"' ] && [ "$akhir" = '"' ]; } || { [ "$awal" = "'" ] && [ "$akhir" = "'" ]; }; then
            nilai="${nilai:1:${#nilai}-2}"
        fi
    fi
    printf '%s' "$nilai"
}

url_decode() {
    local teks="$1"
    local hasil="" i=0 char hex
    while [ "$i" -lt "${#teks}" ]; do
        char="${teks:$i:1}"
        if [ "$char" = "%" ] && [ $((i + 2)) -lt "${#teks}" ]; then
            hex="${teks:$((i + 1)):2}"
            if [[ "$hex" =~ ^[0-9A-Fa-f]{2}$ ]]; then
                printf -v char '%b' "\\x$hex"
                hasil+="$char"
                i=$((i + 3))
                continue
            fi
        fi
        hasil+="$char"
        i=$((i + 1))
    done
    printf '%s' "$hasil"
}

cari_pg_dump() {
    if [ -n "${PG_BIN:-}" ]; then
        if [ -x "$PG_BIN/pg_dump" ]; then
            printf '%s' "$PG_BIN/pg_dump"
            return 0
        fi
        if [ -x "$PG_BIN" ] && [ "$(basename "$PG_BIN")" = "pg_dump" ]; then
            printf '%s' "$PG_BIN"
            return 0
        fi
    fi
    if command -v pg_dump >/dev/null 2>&1; then
        command -v pg_dump
        return 0
    fi
    local kandidat
    for kandidat in \
        /usr/lib/postgresql/*/bin/pg_dump \
        /usr/local/pgsql/bin/pg_dump \
        /opt/homebrew/opt/postgresql*/bin/pg_dump \
        /usr/local/opt/postgresql*/bin/pg_dump \
        /Applications/Postgres.app/Contents/Versions/latest/bin/pg_dump; do
        if [ -x "$kandidat" ]; then
            printf '%s' "$kandidat"
            return 0
        fi
    done
    return 1
}

DATABASE_URL="${DATABASE_URL:-}"
if [ -z "$DATABASE_URL" ]; then
    DATABASE_URL="$(baca_env "$ENV_PATH" DATABASE_URL)"
fi
if [ -z "$DATABASE_URL" ]; then
    echo "DATABASE_URL belum diatur di lingkungan maupun di $ENV_PATH." >&2
    exit 1
fi

URL_BERSIH="$(printf '%s' "$DATABASE_URL" | sed -E 's#^(postgres(ql)?)(\+[A-Za-z0-9_]+)?://#\1://#')"
URL_TANPA_SANDI="$URL_BERSIH"
KATA_SANDI=""
if [[ "$URL_BERSIH" =~ ^(postgres(ql)?://)([^:@/]+)(:([^@/]*))?@(.*)$ ]]; then
    skema="${BASH_REMATCH[1]}"
    pengguna="${BASH_REMATCH[3]}"
    sandi_mentah="${BASH_REMATCH[5]}"
    sisa="${BASH_REMATCH[6]}"
    URL_TANPA_SANDI="${skema}${pengguna}@${sisa}"
    if [ -n "$sandi_mentah" ]; then
        KATA_SANDI="$(url_decode "$sandi_mentah")"
    fi
fi

PG_DUMP="$(cari_pg_dump || true)"
if [ -z "$PG_DUMP" ]; then
    echo "pg_dump tidak ditemukan. Atur PG_BIN atau tambahkan folder bin PostgreSQL ke PATH." >&2
    exit 1
fi

mkdir -p "$FOLDER_BACKUP"
TUJUAN="$FOLDER_BACKUP/dashboard_pertanian_$(date +%Y%m%d-%H%M%S).dump"

bersihkan() {
    if [ -f "$TUJUAN" ]; then
        rm -f "$TUJUAN"
    fi
}

if [ -n "$KATA_SANDI" ]; then
    if ! PGPASSWORD="$KATA_SANDI" "$PG_DUMP" --format=custom --no-password --file="$TUJUAN" --dbname="$URL_TANPA_SANDI"; then
        bersihkan
        echo "pg_dump gagal." >&2
        exit 1
    fi
else
    if ! "$PG_DUMP" --format=custom --no-password --file="$TUJUAN" --dbname="$URL_TANPA_SANDI"; then
        bersihkan
        echo "pg_dump gagal." >&2
        exit 1
    fi
fi

if [ ! -s "$TUJUAN" ]; then
    bersihkan
    echo "Berkas cadangan kosong atau tidak terbentuk: $TUJUAN" >&2
    exit 1
fi

echo "Cadangan tersimpan: $TUJUAN"

# Cadangkan database PostgreSQL ke backups/ dalam format custom (-Fc).
# Kredensial dibaca dari DATABASE_URL (lingkungan atau .env root repo) atau
# PGPASSWORD/pgpass; skrip ini tidak menyimpan kredensial apa pun.
#
# Contoh (PowerShell):
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\backup_db.ps1
#
# Pencarian pg_dump.exe berurutan:
#   PG_BIN -> PATH -> C:\Program Files\PostgreSQL\<versi>\bin\pg_dump.exe

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
$EnvPath = Join-Path $RepoRoot ".env"
$FolderBackup = Join-Path $RepoRoot "backups"

function Baca-EnvFile {
    param([string]$Path)
    $nilai = @{}
    if (-not (Test-Path -LiteralPath $Path)) {
        return $nilai
    }
    foreach ($baris in Get-Content -LiteralPath $Path) {
        $bersih = $baris.Trim()
        if (-not $bersih -or $bersih.StartsWith("#")) {
            continue
        }
        $posisi = $bersih.IndexOf("=")
        if ($posisi -lt 1) {
            continue
        }
        $kunci = $bersih.Substring(0, $posisi).Trim()
        $isi = $bersih.Substring($posisi + 1).Trim()
        if ($isi.Length -ge 2) {
            $awal = $isi.Substring(0, 1)
            $akhir = $isi.Substring($isi.Length - 1, 1)
            if (($awal -eq '"' -and $akhir -eq '"') -or ($awal -eq "'" -and $akhir -eq "'")) {
                $isi = $isi.Substring(1, $isi.Length - 2)
            }
        }
        $nilai[$kunci] = $isi
    }
    return $nilai
}

function Cari-PgDump {
    param([string]$NamaExe = "pg_dump.exe")

    if (-not [string]::IsNullOrWhiteSpace($env:PG_BIN)) {
        if ($env:PG_BIN -match '\.exe$') {
            if (Test-Path -LiteralPath $env:PG_BIN -PathType Leaf) {
                return (Resolve-Path -LiteralPath $env:PG_BIN).Path
            }
        } else {
            $kandidat = Join-Path $env:PG_BIN $NamaExe
            if (Test-Path -LiteralPath $kandidat -PathType Leaf) {
                return (Resolve-Path -LiteralPath $kandidat).Path
            }
        }
    }

    $diPath = Get-Command $NamaExe -ErrorAction SilentlyContinue
    if ($diPath) {
        return $diPath.Source
    }

    $rootPostgres = "C:\Program Files\PostgreSQL"
    if (Test-Path -LiteralPath $rootPostgres -PathType Container) {
        $daftarFolder = Get-ChildItem -LiteralPath $rootPostgres -Directory -ErrorAction SilentlyContinue |
            Where-Object { $_.Name -match '^\d+(\.\d+)*$' } |
            Sort-Object {
                try { [version]$_.Name } catch { [version]"0.0" }
            } -Descending
        foreach ($folder in $daftarFolder) {
            $kandidat = Join-Path $folder.FullName ("bin\" + $NamaExe)
            if (Test-Path -LiteralPath $kandidat -PathType Leaf) {
                return $kandidat
            }
        }
    }

    throw "pg_dump.exe tidak ditemukan. Atur PG_BIN, tambahkan folder bin PostgreSQL ke PATH, atau pasang PostgreSQL di $rootPostgres."
}

$databaseUrl = $env:DATABASE_URL
if ([string]::IsNullOrWhiteSpace($databaseUrl)) {
    $envFile = Baca-EnvFile -Path $EnvPath
    if ($envFile.ContainsKey("DATABASE_URL")) {
        $databaseUrl = $envFile["DATABASE_URL"]
    }
}
if ([string]::IsNullOrWhiteSpace($databaseUrl)) {
    throw "DATABASE_URL belum diatur di lingkungan maupun di $EnvPath."
}

$urlBersih = $databaseUrl.Trim()
if ($urlBersih -match '^(postgres(?:ql)?)(?:\+[A-Za-z0-9_]+)?://') {
    $urlBersih = [regex]::Replace(
        $urlBersih,
        '^(postgres(?:ql)?)(?:\+[A-Za-z0-9_]+)?://',
        '$1://'
    )
}

$urlTanpaSandi = $urlBersih
$kataSandi = $null
if ($urlBersih -match '^(?<skema>postgres(?:ql)?://)(?<pengguna>[^:@/]+)(?::(?<sandi>[^@/]*))?@(?<sisa>.+)$') {
    $skema = $Matches["skema"]
    $pengguna = $Matches["pengguna"]
    $sandiMentah = $Matches["sandi"]
    $sisa = $Matches["sisa"]
    $urlTanpaSandi = "$skema$pengguna@$sisa"
    if (-not [string]::IsNullOrEmpty($sandiMentah)) {
        $kataSandi = [System.Uri]::UnescapeDataString($sandiMentah)
    }
}

$pgDump = Cari-PgDump
if (-not (Test-Path -LiteralPath $FolderBackup -PathType Container)) {
    New-Item -ItemType Directory -Path $FolderBackup | Out-Null
}
$timestamp = Get-Date -Format "yyyyMMdd-HHmmss"
$tujuan = Join-Path $FolderBackup "dashboard_pertanian_$timestamp.dump"

$pgPasswordLama = $env:PGPASSWORD
$ubahPgPassword = $false
if ($null -ne $kataSandi) {
    $env:PGPASSWORD = $kataSandi
    $ubahPgPassword = $true
}

try {
    & $pgDump --format=custom --no-password "--file=$tujuan" "--dbname=$urlTanpaSandi"
    if ($LASTEXITCODE -ne 0) {
        throw "pg_dump gagal dengan kode keluar $LASTEXITCODE."
    }
    if (-not (Test-Path -LiteralPath $tujuan -PathType Leaf)) {
        throw "Berkas cadangan tidak terbentuk: $tujuan"
    }
    if ((Get-Item -LiteralPath $tujuan).Length -le 0) {
        throw "Berkas cadangan kosong: $tujuan"
    }
    Write-Output "Cadangan tersimpan: $tujuan"
} catch {
    if (Test-Path -LiteralPath $tujuan -PathType Leaf) {
        Remove-Item -LiteralPath $tujuan -Force -ErrorAction SilentlyContinue
    }
    throw
} finally {
    if ($ubahPgPassword) {
        if ($null -eq $pgPasswordLama) {
            Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
        } else {
            $env:PGPASSWORD = $pgPasswordLama
        }
    }
}

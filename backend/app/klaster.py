"""Perhitungan klaster murni tanpa akses database dan tanpa efek samping.

Resep mengikuti docs/SPEC_DATA.md bagian RESEP KLASTER:

1. 10 indikator mentah per kecamatan (usaha_* lalu gurem_* untuk 5 subsektor).
2. Pseudocount lalu normalisasi per baris.
3. Transformasi CLR.
4. PCA 3 komponen langsung pada matriks CLR, tanpa StandardScaler.
5. KMeans(n_init=50, random_state=42) pada skor PCA.
6. Penomoran ulang deterministik berdasarkan rata-rata persen usaha tanaman
   pangan dari data asli.
7. Jarak Euklides ke rata-rata anggota klaster yang sama.

Modul ini tidak membaca database maupun berkas; pemanggil menyiapkan data.
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping, Sequence
from typing import Any

import numpy as np
from sklearn.cluster import KMeans
from sklearn.decomposition import PCA
from sklearn.metrics import silhouette_score

SUBSEKTOR = (
    "tanaman_pangan",
    "hortikultura",
    "perkebunan",
    "peternakan",
    "perikanan",
)

KOLOM_FITUR = [f"usaha_{nama}" for nama in SUBSEKTOR] + [
    f"gurem_{nama}" for nama in SUBSEKTOR
]

JUMLAH_KOLOM = len(KOLOM_FITUR)


def _galat(pesan: str) -> ValueError:
    return ValueError(pesan)


def _validasi_fitur(fitur: Any) -> np.ndarray:
    """Ubah masukan menjadi matriks float dan periksa nilai yang sah."""
    try:
        matriks = np.asarray(fitur, dtype=float)
    except (TypeError, ValueError) as exc:
        raise _galat("Fitur harus berupa matriks angka") from exc

    if matriks.ndim != 2:
        raise _galat("Fitur harus berupa matriks dua dimensi")
    if matriks.shape[1] != JUMLAH_KOLOM:
        raise _galat(
            f"Fitur harus memiliki {JUMLAH_KOLOM} kolom: "
            + ", ".join(KOLOM_FITUR)
        )
    if matriks.shape[0] == 0:
        raise _galat("Fitur tidak boleh kosong")
    if not np.all(np.isfinite(matriks)):
        raise _galat("Fitur tidak boleh memuat NaN atau nilai tak hingga")
    if np.any(matriks < 0):
        raise _galat("Fitur tidak boleh memuat nilai negatif")
    return matriks


def _validasi_parameter(
    jumlah_cluster: int,
    pseudocount: float,
    n_init: int,
    random_state: int,
) -> None:
    if isinstance(jumlah_cluster, bool) or not isinstance(
        jumlah_cluster, (int, np.integer)
    ):
        raise _galat("jumlah_cluster harus bilangan bulat")
    if not 2 <= int(jumlah_cluster) <= 8:
        raise _galat("jumlah_cluster harus berada pada rentang 2 sampai 8")
    if not np.isfinite(pseudocount) or pseudocount <= 0:
        raise _galat("pseudocount harus angka positif")
    if isinstance(n_init, bool) or not isinstance(n_init, (int, np.integer)):
        raise _galat("n_init harus bilangan bulat positif")
    if int(n_init) <= 0:
        raise _galat("n_init harus bilangan bulat positif")
    if isinstance(random_state, bool) or not isinstance(
        random_state, (int, np.integer)
    ):
        raise _galat("random_state harus bilangan bulat")


def bangun_fitur(data: Iterable[Mapping[str, Any]] | Any) -> np.ndarray:
    """Bangun matriks fitur 10 kolom dengan urutan tetap dari data mentah.

    ``data`` boleh berupa DataFrame (memiliki ``columns``) atau iterable baris
    berupa mapping nama kolom ke nilai. Urutan kolom hasil selalu mengikuti
    ``KOLOM_FITUR``, bukan urutan kolom masukan.
    """
    if hasattr(data, "columns"):
        hilang = [kolom for kolom in KOLOM_FITUR if kolom not in data.columns]
        if hilang:
            raise _galat(
                "Kolom fitur tidak ditemukan: " + ", ".join(hilang)
            )
        try:
            matriks = data[KOLOM_FITUR].to_numpy(dtype=float)
        except (TypeError, ValueError) as exc:
            raise _galat("Data fitur memuat nilai yang bukan angka") from exc
        return _validasi_fitur(matriks)

    baris_data = list(data)
    if not baris_data:
        raise _galat("Data fitur tidak boleh kosong")

    matriks = []
    for indeks, baris in enumerate(baris_data):
        if isinstance(baris, Mapping):
            hilang = [kolom for kolom in KOLOM_FITUR if kolom not in baris]
            if hilang:
                raise _galat(
                    f"Baris {indeks + 1} tidak memiliki kolom: "
                    + ", ".join(hilang)
                )
            nilai = [baris[kolom] for kolom in KOLOM_FITUR]
        else:
            nilai = list(baris)
            if len(nilai) != JUMLAH_KOLOM:
                raise _galat(
                    f"Baris {indeks + 1} harus memiliki {JUMLAH_KOLOM} nilai"
                )
        try:
            matriks.append([float(item) for item in nilai])
        except (TypeError, ValueError) as exc:
            raise _galat(
                f"Baris {indeks + 1} memuat nilai yang bukan angka"
            ) from exc

    return _validasi_fitur(matriks)


def _nomor_deterministik(
    fitur: np.ndarray, label_awal: np.ndarray, jumlah_cluster: int
) -> np.ndarray:
    """Nomor klaster menurut rata-rata persen usaha tanaman pangan.

    Urutan menurun rata-rata ``usaha_tanaman_pangan / total usaha`` dari data
    asli (bukan CLR); seri dipecah dengan jumlah anggota menurun lalu label
    asli menaik.
    """
    total_usaha = fitur[:, :5].sum(axis=1)
    persen_pangan = np.divide(
        fitur[:, 0],
        total_usaha,
        out=np.zeros(len(fitur), dtype=float),
        where=total_usaha != 0,
    )

    statistik = []
    for label in range(jumlah_cluster):
        anggota = label_awal == label
        jumlah = int(anggota.sum())
        rata_rata = (
            float(persen_pangan[anggota].mean()) if jumlah else float("-inf")
        )
        statistik.append((rata_rata, jumlah, label))

    urutan = [
        label
        for _rata, _jumlah, label in sorted(
            statistik, key=lambda item: (-item[0], -item[1], item[2])
        )
    ]
    pemetaan = {lama: baru for baru, lama in enumerate(urutan)}
    return np.array(
        [pemetaan[int(label)] for label in label_awal], dtype=int
    )


def hitung_klaster(
    fitur: Any,
    jumlah_cluster: int,
    pseudocount: float = 0.5,
    n_init: int = 50,
    random_state: int = 42,
) -> dict[str, Any]:
    """Jalankan CLR, PCA 3 komponen, dan K-Means pada matriks fitur mentah.

    Mengembalikan dict berisi ``label``, ``skor_pca``, ``pc1``, ``pc2``,
    ``pc3``, ``variansi_pca``, ``silhouette``, ``jarak_cluster``,
    ``centroid``, dan ``inersia``. Label 0..k-1 mengikuti penomoran
    deterministik dari rata-rata persen usaha tanaman pangan.
    """
    matriks = _validasi_fitur(fitur)
    _validasi_parameter(jumlah_cluster, pseudocount, n_init, random_state)
    jumlah_cluster = int(jumlah_cluster)

    if matriks.shape[0] < jumlah_cluster:
        raise _galat(
            "Jumlah baris fitur harus lebih besar atau sama dengan "
            "jumlah_cluster"
        )

    komposisi = matriks + float(pseudocount)
    komposisi = komposisi / komposisi.sum(axis=1, keepdims=True)
    log_komposisi = np.log(komposisi)
    clr = log_komposisi - log_komposisi.mean(axis=1, keepdims=True)

    pca = PCA(n_components=3)
    skor = pca.fit_transform(clr)

    kmeans = KMeans(
        n_clusters=jumlah_cluster,
        n_init=int(n_init),
        random_state=int(random_state),
    )
    label_awal = kmeans.fit_predict(skor)
    label = _nomor_deterministik(matriks, label_awal, jumlah_cluster)

    centroid = np.array(
        [skor[label == nomor].mean(axis=0) for nomor in range(jumlah_cluster)]
    )
    jarak = np.zeros(len(matriks), dtype=float)
    for nomor in range(jumlah_cluster):
        anggota = label == nomor
        jarak[anggota] = np.linalg.norm(
            skor[anggota] - centroid[nomor], axis=1
        )

    variansi_pca = float(pca.explained_variance_ratio_.sum())
    if len(matriks) > jumlah_cluster:
        silhouette = float(silhouette_score(skor, label))
    else:
        # Setiap klaster hanya berisi satu anggota: silhouette tidak
        # terdefinisi, tetapi masukan tetap sah sesuai jumlah baris >= k.
        silhouette = 0.0

    return {
        "label": label,
        "skor_pca": skor,
        "pc1": skor[:, 0],
        "pc2": skor[:, 1],
        "pc3": skor[:, 2],
        "variansi_pca": variansi_pca,
        "silhouette": silhouette,
        "jarak_cluster": jarak,
        "centroid": centroid,
        "inersia": float(kmeans.inertia_),
    }

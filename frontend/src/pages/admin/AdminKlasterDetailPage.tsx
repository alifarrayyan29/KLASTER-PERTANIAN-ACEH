import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
  hapusProses,
  pesanGalatAdmin,
  rinciProsesKlaster,
  suntingRefKlaster,
  terbitkanProses,
  type ProsesClusterRinci,
  type RefCluster,
} from "../../admin/api";
import DialogKonfirmasi from "../../admin/DialogKonfirmasi";
import { formatWaktuId } from "../../admin/format";
import { kelasStatus, labelStatus } from "../../admin/status";
import { formatAngkaId, formatDesimalId } from "../../lib/format";

const PERINGATAN_NAMA_DISALIN =
  "Nama klaster ini disalin dari proses terbit sebelumnya; periksa apakah masih sesuai dengan hasil baru.";

type JenisDialog = "terbit" | "hapus" | null;

export default function AdminKlasterDetailPage() {
  const { idProses: idParam } = useParams();
  const navigate = useNavigate();
  const idProses = Number(idParam);
  const idValid = Number.isInteger(idProses) && idProses > 0;

  const [detail, setDetail] = useState<ProsesClusterRinci | null>(null);
  const [refs, setRefs] = useState<RefCluster[]>([]);
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [versi, setVersi] = useState(0);

  const [sedangSimpan, setSedangSimpan] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const [pesan, setPesan] = useState<string | null>(null);

  const [dialog, setDialog] = useState<JenisDialog>(null);
  const [sedangAksi, setSedangAksi] = useState(false);
  const [galatAksi, setGalatAksi] = useState<string | null>(null);

  useEffect(() => {
    if (!idValid) {
      setMemuat(false);
      setGalatMuat("Proses klaster tidak ditemukan.");
      return;
    }
    let aktif = true;
    const controller = new AbortController();
    setMemuat(true);
    setGalatMuat(null);
    rinciProsesKlaster(idProses, controller.signal)
      .then((data) => {
        if (!aktif) return;
        setDetail(data);
        setRefs(data.ref_cluster.map((ref) => ({ ...ref })));
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDetail(null);
        setGalatMuat(pesanGalatAdmin(error));
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [idProses, idValid, versi]);

  const terapkanDetail = (data: ProsesClusterRinci) => {
    setDetail(data);
    setRefs(data.ref_cluster.map((ref) => ({ ...ref })));
  };

  const ubahRef = (nomor: number, field: "nama_cluster" | "deskripsi", nilai: string) => {
    setRefs((daftar) =>
      daftar.map((ref) =>
        ref.nomor_cluster === nomor ? { ...ref, [field]: nilai } : ref,
      ),
    );
  };

  const simpanRef = async () => {
    if (!detail) return;
    setGalatSimpan(null);
    setPesan(null);
    const bersih = refs.map((ref) => ({
      ...ref,
      nama_cluster: ref.nama_cluster.trim(),
      deskripsi: ref.deskripsi.trim(),
    }));
    if (bersih.some((ref) => ref.nama_cluster === "")) {
      setGalatSimpan("Nama setiap klaster wajib diisi.");
      return;
    }
    setSedangSimpan(true);
    try {
      const hasil = await suntingRefKlaster(idProses, bersih);
      terapkanDetail(hasil);
      setPesan("Nama dan deskripsi klaster berhasil disimpan.");
    } catch (error) {
      setGalatSimpan(pesanGalatAdmin(error));
    } finally {
      setSedangSimpan(false);
    }
  };

  const konfirmasiTerbit = async () => {
    setSedangAksi(true);
    setGalatAksi(null);
    setPesan(null);
    try {
      const hasil = await terbitkanProses(idProses);
      terapkanDetail(hasil);
      setDialog(null);
      setPesan("Proses klaster berhasil diterbitkan.");
    } catch (error) {
      setGalatAksi(pesanGalatAdmin(error));
      setDialog(null);
    } finally {
      setSedangAksi(false);
    }
  };

  const konfirmasiHapus = async () => {
    setSedangAksi(true);
    setGalatAksi(null);
    setPesan(null);
    try {
      await hapusProses(idProses);
      setDialog(null);
      navigate("/admin/klaster", { replace: true });
    } catch (error) {
      setGalatAksi(pesanGalatAdmin(error));
      setDialog(null);
    } finally {
      setSedangAksi(false);
    }
  };

  if (memuat && detail === null) {
    return (
      <p role="status" className="rounded-2xl bg-white p-5 text-sm text-hijauMenengah">
        Memuat rincian proses klaster…
      </p>
    );
  }

  if (detail === null) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/klaster"
          className="text-sm font-bold text-hijauMenengah underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          ← Kembali ke daftar klaster
        </Link>
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {galatMuat ?? "Proses klaster tidak ditemukan."}{" "}
          {idValid && (
            <button
              type="button"
              onClick={() => setVersi((v) => v + 1)}
              className="font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Coba lagi
            </button>
          )}
        </div>
      </div>
    );
  }

  const terbit = detail.status === "terbit";
  const bolehHapus = detail.status !== "terbit" && detail.status !== "berjalan";
  const bolehTerbit = detail.status === "selesai";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            to="/admin/klaster"
            className="text-sm font-bold text-hijauMenengah underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            ← Kembali ke daftar klaster
          </Link>
          <h1 className="mt-1 text-2xl font-extrabold text-hijauTua">
            Proses klaster #{detail.id_proses}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-hijauMenengah">
            <span>Tahun {detail.tahun}</span>
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${kelasStatus(detail.status)}`}
            >
              {labelStatus(detail.status)}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {bolehTerbit && (
            <button
              type="button"
              onClick={() => setDialog("terbit")}
              className="rounded-lg bg-hijauTua px-4 py-2 font-bold text-white shadow-sm transition hover:bg-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Terbitkan
            </button>
          )}
          {bolehHapus && (
            <button
              type="button"
              onClick={() => setDialog("hapus")}
              className="rounded-lg border-2 border-red-700 px-4 py-2 font-bold text-red-800 transition hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
            >
              Hapus
            </button>
          )}
        </div>
      </div>

      {detail.status === "gagal" && detail.pesan_galat && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <span className="font-bold">Pesan galat: </span>
          {detail.pesan_galat}
        </div>
      )}

      {detail.nama_disalin && bolehTerbit && (
        <p
          role="note"
          className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          {PERINGATAN_NAMA_DISALIN}
        </p>
      )}

      {galatAksi && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {galatAksi}
        </p>
      )}
      {pesan && (
        <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {pesan}
        </p>
      )}

      <section
        aria-labelledby="judul-metrik"
        className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm"
      >
        <h2 id="judul-metrik" className="text-lg font-extrabold text-hijauTua">
          Metrik dan parameter
        </h2>
        <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Algoritma</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">{detail.algoritma}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Jumlah klaster</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">{detail.jumlah_cluster}</dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Variansi PCA</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">
              {formatDesimalId(detail.variansi_pca * 100, 2)}%
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Silhouette</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">
              {formatDesimalId(detail.silhouette, 3)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Tanggal proses</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">
              {formatWaktuId(detail.tanggal_proses)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Diterbitkan pada</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">
              {formatWaktuId(detail.diterbitkan_pada)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">Jumlah kecamatan</dt>
            <dd className="mt-0.5 font-bold text-hijauTua">
              {formatAngkaId(detail.jumlah_kecamatan)}
            </dd>
          </div>
        </dl>

        <div className="mt-5 rounded-xl bg-latarPucat p-4">
          <h3 className="text-sm font-extrabold text-hijauTua">
            Parameter model (read-only)
          </h3>
          <p className="mt-1 text-xs text-hijauMenengah">
            Nilai mengikuti bawaan server dan tidak dapat diubah dari halaman ini.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="detail-pseudocount" className="block text-xs font-bold text-hijauMenengah">
                Pseudocount
              </label>
              <input
                id="detail-pseudocount"
                type="text"
                readOnly
                value={formatDesimalId(detail.pseudocount, 1)}
                className="mt-1 w-full rounded-lg border border-hijauMenengah/20 bg-white/80 px-3 py-1.5 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              />
            </div>
            <div>
              <label htmlFor="detail-n-init" className="block text-xs font-bold text-hijauMenengah">
                n_init
              </label>
              <input
                id="detail-n-init"
                type="text"
                readOnly
                value={String(detail.n_init)}
                className="mt-1 w-full rounded-lg border border-hijauMenengah/20 bg-white/80 px-3 py-1.5 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              />
            </div>
            <div>
              <label htmlFor="detail-random-state" className="block text-xs font-bold text-hijauMenengah">
                random_state
              </label>
              <input
                id="detail-random-state"
                type="text"
                readOnly
                value={String(detail.random_state)}
                className="mt-1 w-full rounded-lg border border-hijauMenengah/20 bg-white/80 px-3 py-1.5 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              />
            </div>
          </div>
        </div>
      </section>

      <section
        aria-labelledby="judul-sebaran"
        className="rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm"
      >
        <h2 id="judul-sebaran" className="text-lg font-extrabold text-hijauTua">
          Sebaran kecamatan per klaster
        </h2>
        {detail.sebaran.length === 0 ? (
          <p className="mt-2 text-sm text-hijauMenengah">
            Belum ada hasil sebaran klaster untuk proses ini.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full border-collapse text-left text-sm">
              <caption className="sr-only">Sebaran kecamatan per klaster</caption>
              <thead>
                <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                  <th scope="col" className="px-2 py-2">Klaster</th>
                  <th scope="col" className="px-2 py-2">Jumlah kecamatan</th>
                </tr>
              </thead>
              <tbody>
                {detail.sebaran.map((item) => (
                  <tr key={item.nomor_cluster} className="border-b border-hijauMenengah/10">
                    <td className="px-2 py-2 font-bold">Klaster {item.nomor_cluster}</td>
                    <td className="px-2 py-2">{formatAngkaId(item.jumlah_kecamatan)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section
        aria-labelledby="judul-ref"
        className="space-y-4 rounded-2xl border border-hijauMenengah/15 bg-white p-5 shadow-sm"
      >
        <div>
          <h2 id="judul-ref" className="text-lg font-extrabold text-hijauTua">
            Nama dan deskripsi klaster
          </h2>
          {terbit && (
            <p className="mt-1 text-sm text-hijauMenengah">
              Proses sudah terbit; nama dan deskripsi klaster tidak dapat disunting.
            </p>
          )}
        </div>

        {refs.length === 0 ? (
          <p className="text-sm text-hijauMenengah">Belum ada nama klaster untuk proses ini.</p>
        ) : (
          <div className="space-y-4">
            {refs.map((ref) => (
              <fieldset
                key={ref.nomor_cluster}
                className="rounded-xl border border-hijauMenengah/15 p-4"
              >
                <legend className="px-1 text-sm font-extrabold text-hijauTua">
                  Klaster {ref.nomor_cluster}
                </legend>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor={`ref-nama-${ref.nomor_cluster}`}
                      className="block text-xs font-bold text-hijauMenengah"
                    >
                      Nama klaster {ref.nomor_cluster}
                    </label>
                    <input
                      id={`ref-nama-${ref.nomor_cluster}`}
                      type="text"
                      value={ref.nama_cluster}
                      onChange={(event) =>
                        ubahRef(ref.nomor_cluster, "nama_cluster", event.target.value)
                      }
                      readOnly={terbit}
                      disabled={sedangSimpan || sedangAksi}
                      className="mt-1 w-full rounded-lg border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`ref-deskripsi-${ref.nomor_cluster}`}
                      className="block text-xs font-bold text-hijauMenengah"
                    >
                      Deskripsi {ref.nomor_cluster}
                    </label>
                    <textarea
                      id={`ref-deskripsi-${ref.nomor_cluster}`}
                      rows={2}
                      value={ref.deskripsi}
                      onChange={(event) =>
                        ubahRef(ref.nomor_cluster, "deskripsi", event.target.value)
                      }
                      readOnly={terbit}
                      disabled={sedangSimpan || sedangAksi}
                      className="mt-1 w-full rounded-lg border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                    />
                  </div>
                </div>
              </fieldset>
            ))}

            {galatSimpan && (
              <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {galatSimpan}
              </p>
            )}

            {!terbit && (
              <button
                type="button"
                onClick={simpanRef}
                disabled={sedangSimpan || sedangAksi}
                className="rounded-lg bg-hijauTua px-4 py-2 font-bold text-white shadow-sm transition hover:bg-hijauMenengah disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                {sedangSimpan ? "Menyimpan…" : "Simpan nama klaster"}
              </button>
            )}
          </div>
        )}
      </section>

      {dialog === "terbit" && (
        <DialogKonfirmasi
          judul="Terbitkan proses klaster?"
          labelKonfirmasi="Terbitkan"
          sedangProses={sedangAksi}
          onBatal={() => setDialog(null)}
          onKonfirmasi={konfirmasiTerbit}
        >
          <p>
            Proses klaster #{detail.id_proses} tahun {detail.tahun} akan diterbitkan
            dan ditampilkan sebagai hasil terbit terbaru untuk tahun tersebut.
          </p>
          {detail.nama_disalin && (
            <p
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
            >
              {PERINGATAN_NAMA_DISALIN}
            </p>
          )}
        </DialogKonfirmasi>
      )}

      {dialog === "hapus" && (
        <DialogKonfirmasi
          judul="Hapus proses klaster?"
          labelKonfirmasi="Hapus"
          bahaya
          sedangProses={sedangAksi}
          onBatal={() => setDialog(null)}
          onKonfirmasi={konfirmasiHapus}
        >
          <p>
            Proses klaster #{detail.id_proses} tahun {detail.tahun} beserta hasil
            sebaran dan nama klasternya akan dihapus permanen. Tindakan ini tidak
            dapat dibatalkan.
          </p>
        </DialogKonfirmasi>
      )}
    </div>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import {
  daftarProsesKlaster,
  jalankanKlaster,
  pesanGalatAdmin,
  type ProsesClusterRingkas,
} from "../../admin/api";
import { formatWaktuId } from "../../admin/format";
import { kelasStatus, labelStatus } from "../../admin/status";
import { formatAngkaId, formatDesimalId } from "../../lib/format";

const JEDA_POLLING_MS = 3000;

// Bawaan server (tidak dapat diedit dari antarmuka).
const PARAMETER_BAWAAN = {
  pseudocount: "0,5",
  nInit: "50",
  randomState: "42",
};

export default function AdminKlasterPage() {
  const [tahun, setTahun] = useState("2023");
  const [jumlahCluster, setJumlahCluster] = useState("4");
  const [sedangJalan, setSedangJalan] = useState(false);
  const [pesanJalan, setPesanJalan] = useState<string | null>(null);
  const [galatJalan, setGalatJalan] = useState<string | null>(null);

  const [proses, setProses] = useState<ProsesClusterRingkas[] | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [versi, setVersi] = useState(0);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setMemuat(true);
    daftarProsesKlaster(controller.signal)
      .then((data) => {
        if (!aktif) return;
        setProses(data);
        setGalatMuat(null);
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setGalatMuat(pesanGalatAdmin(error));
      })
      .finally(() => {
        if (aktif) setMemuat(false);
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [versi]);

  const adaBerjalan = (proses ?? []).some((item) => item.status === "berjalan");

  useEffect(() => {
    if (!adaBerjalan) return;
    const timer = window.setInterval(() => {
      setVersi((v) => v + 1);
    }, JEDA_POLLING_MS);
    return () => window.clearInterval(timer);
  }, [adaBerjalan]);

  const kirimJalankan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalatJalan(null);
    setPesanJalan(null);

    const tahunAngka = Number(tahun);
    if (!Number.isInteger(tahunAngka) || tahunAngka < 1900 || tahunAngka > 2100) {
      setGalatJalan("Tahun harus bilangan bulat 1900 sampai 2100.");
      return;
    }
    const clusterAngka = Number(jumlahCluster);
    if (!Number.isInteger(clusterAngka) || clusterAngka < 2 || clusterAngka > 8) {
      setGalatJalan("Jumlah klaster harus bilangan bulat 2 sampai 8.");
      return;
    }

    setSedangJalan(true);
    try {
      const hasil = await jalankanKlaster(tahunAngka, clusterAngka);
      setPesanJalan(
        hasil.pesan || `Proses klaster tahun ${tahunAngka} dijadwalkan.`,
      );
      setVersi((v) => v + 1);
    } catch (error) {
      setGalatJalan(pesanGalatAdmin(error));
    } finally {
      setSedangJalan(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-hijauMenengah">
          Pelatihan &amp; Siklus Publikasi
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-hijauTua sm:text-3xl">
          Klaster
        </h1>
        <p className="mt-1 text-sm text-hijauMenengah">
          Jalankan proses klaster baru, pantau status, dan kelola hasilnya.
        </p>
      </section>

      <section
        aria-labelledby="judul-jalankan"
        className="rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
      >
        <h2 id="judul-jalankan" className="text-lg font-extrabold text-hijauTua">
          Jalankan proses klaster
        </h2>
        <form onSubmit={kirimJalankan} className="mt-4 space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
              <div>
                <label
                  htmlFor="klaster-tahun"
                  className="block text-sm font-bold text-hijauTua"
                >
                  Tahun
                </label>
                <input
                  id="klaster-tahun"
                  type="number"
                  min={1900}
                  max={2100}
                  step={1}
                  value={tahun}
                  onChange={(event) => setTahun(event.target.value)}
                  disabled={sedangJalan}
                  className="mt-1.5 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3.5 py-2.5 text-hijauTua focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                />
                <p className="mt-1 text-xs text-hijauMenengah">
                  Harus sudah memiliki 5 subsektor lengkap.
                </p>
              </div>
              <div>
                <label
                  htmlFor="klaster-jumlah"
                  className="block text-sm font-bold text-hijauTua"
                >
                  Jumlah klaster
                </label>
                <input
                  id="klaster-jumlah"
                  type="number"
                  min={2}
                  max={8}
                  step={1}
                  value={jumlahCluster}
                  onChange={(event) => setJumlahCluster(event.target.value)}
                  disabled={sedangJalan}
                  className="mt-1.5 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3.5 py-2.5 text-hijauTua focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                />
                <p className="mt-1 text-xs text-hijauMenengah">
                  Rentang 2 sampai 8 klaster.
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-hijauMenengah/15 bg-gradient-to-br from-latarPucat to-beige/40 p-4 text-sm lg:col-span-5">
              <p className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Parameter bawaan server (read-only)
              </p>
              <dl className="mt-3 grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-white/80 p-2.5 text-center">
                  <dt className="text-[11px] font-semibold text-hijauMenengah">
                    pseudocount
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-hijauTua">
                    {PARAMETER_BAWAAN.pseudocount}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 text-center">
                  <dt className="text-[11px] font-semibold text-hijauMenengah">
                    n_init
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-hijauTua">
                    {PARAMETER_BAWAAN.nInit}
                  </dd>
                </div>
                <div className="rounded-xl bg-white/80 p-2.5 text-center">
                  <dt className="text-[11px] font-semibold text-hijauMenengah">
                    random_state
                  </dt>
                  <dd className="mt-0.5 text-base font-extrabold text-hijauTua">
                    {PARAMETER_BAWAAN.randomState}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {galatJalan && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              {galatJalan}
            </p>
          )}
          {pesanJalan && (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              {pesanJalan}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={sedangJalan}
              className="rounded-xl bg-hijauTua px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-hijauMenengah disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Jalankan proses
            </button>
            {sedangJalan && (
              <span role="status" className="text-sm font-semibold text-hijauMenengah">
                Menjadwalkan proses…
              </span>
            )}
          </div>
        </form>
      </section>

      <section
        aria-labelledby="judul-daftar-proses"
        className="space-y-4 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="judul-daftar-proses" className="text-lg font-extrabold text-hijauTua">
              Daftar proses
            </h2>
            <p className="text-xs text-hijauMenengah">
              Klik &ldquo;Lihat rincian&rdquo; untuk menyunting nama klaster, menerbitkan, atau menghapus proses.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {adaBerjalan && (
              <span
                role="status"
                className="inline-flex items-center gap-2 rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-900"
              >
                <span className="h-2 w-2 animate-pulse rounded-full bg-blue-600" aria-hidden="true" />
                Memantau proses berjalan setiap 3 detik…
              </span>
            )}
            <button
              type="button"
              onClick={() => setVersi((v) => v + 1)}
              className="rounded-xl border-2 border-hijauMenengah px-3.5 py-1.5 text-sm font-bold text-hijauTua transition hover:bg-latarPucat focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Muat ulang
            </button>
          </div>
        </div>

        {galatMuat && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {galatMuat}{" "}
            <button
              type="button"
              onClick={() => setVersi((v) => v + 1)}
              className="font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Coba lagi
            </button>
          </div>
        )}

        {memuat && proses === null ? (
          <p role="status" className="text-sm text-hijauMenengah">
            Memuat proses klaster…
          </p>
        ) : proses !== null && proses.length === 0 ? (
          <p className="rounded-xl border border-dashed border-hijauMenengah/25 bg-latarPucat/30 p-4 text-sm text-hijauMenengah">
            Belum ada proses klaster.
          </p>
        ) : proses !== null ? (
          <div className="overflow-x-auto rounded-xl border border-hijauMenengah/15">
            <table className="min-w-full border-collapse text-left text-sm">
              <caption className="sr-only">Daftar proses klaster</caption>
              <thead className="bg-latarPucat/70">
                <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                  <th scope="col" className="px-3 py-3">ID</th>
                  <th scope="col" className="px-3 py-3">Tahun</th>
                  <th scope="col" className="px-3 py-3">Klaster</th>
                  <th scope="col" className="px-3 py-3">Status</th>
                  <th scope="col" className="px-3 py-3">Variansi PCA</th>
                  <th scope="col" className="px-3 py-3">Silhouette</th>
                  <th scope="col" className="px-3 py-3">Tanggal</th>
                  <th scope="col" className="px-3 py-3">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {proses.map((item) => (
                  <tr
                    key={item.id_proses}
                    className="border-b border-hijauMenengah/10 align-top transition hover:bg-latarPucat/30"
                  >
                    <td className="px-3 py-3 font-extrabold text-hijauTua">
                      #{item.id_proses}
                    </td>
                    <td className="px-3 py-3 font-semibold">{item.tahun}</td>
                    <td className="px-3 py-3">{formatAngkaId(item.jumlah_cluster)}</td>
                    <td className="px-3 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${kelasStatus(item.status)}`}
                      >
                        {labelStatus(item.status)}
                      </span>
                      {item.status === "gagal" && item.pesan_galat && (
                        <p className="mt-1 max-w-xs text-xs text-red-800">
                          {item.pesan_galat}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      {formatDesimalId(item.variansi_pca * 100, 2)}%
                    </td>
                    <td className="px-3 py-3 font-semibold">
                      {formatDesimalId(item.silhouette, 3)}
                    </td>
                    <td className="px-3 py-3 text-hijauMenengah">
                      {formatWaktuId(item.tanggal_proses)}
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        to={`/admin/klaster/${item.id_proses}`}
                        className="inline-flex items-center rounded-lg border border-hijauMenengah/30 bg-latarPucat/60 px-3 py-1 text-xs font-bold text-hijauTua transition hover:bg-hijauTua hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                      >
                        Lihat rincian
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}

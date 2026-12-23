import { useEffect, useRef, useState } from "react";

import {
  daftarKolomImpor,
  daftarSumberData,
  komitImpor,
  pesanGalatAdmin,
  pratinjauImpor,
  riwayatImpor,
  unduhDaftarKodeWilayah,
  unduhTemplateImpor,
  type KolomSkemaImpor,
  type KomitImpor,
  type PratinjauImpor,
  type RiwayatImpor,
  type SumberData,
} from "../../admin/api";
import { formatWaktuId } from "../../admin/format";
import { formatAngkaId, formatDesimalId } from "../../lib/format";

const MAKS_UKURAN_BYTE = 10 * 1024 * 1024;
const BATAS_GALAT_TAMPIL = 20;
const NAMA_TEMPLATE_IMPOR = "template_impor_pertanian.csv";
const NAMA_KODE_WILAYAH = "daftar_kode_wilayah.csv";
type JenisUnduhan = "kosong" | "contoh" | "kode";

function formatUkuran(byte: number): string {
  if (byte < 1024) return `${byte} B`;
  if (byte < 1024 * 1024) return `${formatDesimalId(byte / 1024, 1)} KB`;
  return `${formatDesimalId(byte / (1024 * 1024), 2)} MB`;
}

function formatTahun(tahun: number | number[]): string {
  return Array.isArray(tahun) ? tahun.join(", ") : String(tahun);
}

function simpanBlobSebagaiBerkas(blob: Blob, namaBerkas: string): void {
  const url = URL.createObjectURL(blob);
  const tautan = document.createElement("a");
  tautan.href = url;
  tautan.download = namaBerkas;
  tautan.rel = "noopener";
  document.body.appendChild(tautan);
  tautan.click();
  tautan.remove();
  URL.revokeObjectURL(url);
}

function galatPadaSel(
  daftarGalat: PratinjauImpor["galat"],
  kolom: string,
): PratinjauImpor["galat"] {
  return daftarGalat.filter((galat) =>
    galat.kolom
      .split(",")
      .map((bagian) => bagian.trim())
      .includes(kolom),
  );
}

export default function AdminImporPage() {
  const inputBerkasRef = useRef<HTMLInputElement>(null);
  const [kunciInput, setKunciInput] = useState(0);

  const [sumber, setSumber] = useState<SumberData[] | null>(null);
  const [galatSumber, setGalatSumber] = useState<string | null>(null);
  const [riwayat, setRiwayat] = useState<RiwayatImpor[] | null>(null);
  const [galatRiwayat, setGalatRiwayat] = useState<string | null>(null);
  const [versiData, setVersiData] = useState(0);

  const [pilihanSumber, setPilihanSumber] = useState<"ada" | "baru">("ada");
  const [idSumber, setIdSumber] = useState("");
  const [namaDataset, setNamaDataset] = useState("");
  const [instansi, setInstansi] = useState("");
  const [urlSumber, setUrlSumber] = useState("");

  const [mode, setMode] = useState<"tolak" | "timpa">("tolak");
  const [berkas, setBerkas] = useState<File | null>(null);

  const [sedangPratinjau, setSedangPratinjau] = useState(false);
  const [pratinjau, setPratinjau] = useState<PratinjauImpor | null>(null);
  const [galatPratinjau, setGalatPratinjau] = useState<string | null>(null);

  const [sedangKomit, setSedangKomit] = useState(false);
  const [galatKomit, setGalatKomit] = useState<string | null>(null);
  const [hasilKomit, setHasilKomit] = useState<KomitImpor | null>(null);

  const [skema, setSkema] = useState<KolomSkemaImpor[] | null>(null);
  const [galatSkema, setGalatSkema] = useState<string | null>(null);
  const [versiSkema, setVersiSkema] = useState(0);
  const [sedangUnduh, setSedangUnduh] = useState<JenisUnduhan | null>(null);
  const [galatUnduh, setGalatUnduh] = useState<string | null>(null);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setGalatSkema(null);
    daftarKolomImpor(controller.signal)
      .then((data) => {
        if (aktif) setSkema(data);
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setGalatSkema(pesanGalatAdmin(error));
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [versiSkema]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setGalatSumber(null);
    daftarSumberData(controller.signal)
      .then((data) => {
        if (aktif) setSumber(data);
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setGalatSumber(pesanGalatAdmin(error));
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [versiData]);

  useEffect(() => {
    let aktif = true;
    const controller = new AbortController();
    setGalatRiwayat(null);
    riwayatImpor(controller.signal)
      .then((data) => {
        if (aktif) setRiwayat(data);
      })
      .catch((error: unknown) => {
        if (!aktif) return;
        if (error instanceof DOMException && error.name === "AbortError") return;
        setGalatRiwayat(pesanGalatAdmin(error));
      });
    return () => {
      aktif = false;
      controller.abort();
    };
  }, [versiData]);

  const ekstensiSalah = berkas !== null && !berkas.name.toLowerCase().endsWith(".csv");
  const terlaluBesar = berkas !== null && berkas.size > MAKS_UKURAN_BYTE;
  const berkasSiap = berkas !== null && !ekstensiSalah && !terlaluBesar;

  const idSumberTerpilih =
    pilihanSumber === "ada" && idSumber !== "" ? Number(idSumber) : null;
  const sumberSiap =
    pilihanSumber === "ada"
      ? idSumberTerpilih !== null && Number.isInteger(idSumberTerpilih)
      : namaDataset.trim() !== "" && instansi.trim() !== "";

  const bisaPratinjau = berkasSiap && !sedangPratinjau && !sedangKomit;
  const bisaKomit =
    berkasSiap &&
    pratinjau !== null &&
    pratinjau.valid &&
    sumberSiap &&
    !sedangPratinjau &&
    !sedangKomit;

  const pilihBerkas = (file: File | null) => {
    setBerkas(file);
    setPratinjau(null);
    setGalatPratinjau(null);
    setGalatKomit(null);
    setHasilKomit(null);
  };

  const jalankanPratinjau = async () => {
    if (!berkas) {
      setGalatPratinjau("Pilih berkas CSV terlebih dahulu.");
      return;
    }
    if (ekstensiSalah) {
      setGalatPratinjau("Berkas harus berekstensi .csv.");
      return;
    }
    if (terlaluBesar) {
      setGalatPratinjau("Ukuran berkas melebihi batas 10 MB.");
      return;
    }
    setSedangPratinjau(true);
    setGalatPratinjau(null);
    setGalatKomit(null);
    setHasilKomit(null);
    try {
      const hasil = await pratinjauImpor(berkas, mode);
      setPratinjau(hasil);
    } catch (error) {
      setPratinjau(null);
      setGalatPratinjau(pesanGalatAdmin(error));
    } finally {
      setSedangPratinjau(false);
    }
  };

  const jalankanKomit = async () => {
    if (!berkas || !pratinjau || !pratinjau.valid) return;
    if (!sumberSiap) {
      setGalatKomit("Pilih sumber data terlebih dahulu.");
      return;
    }
    setSedangKomit(true);
    setGalatKomit(null);
    setHasilKomit(null);
    try {
      const payload =
        pilihanSumber === "ada" && idSumberTerpilih !== null
          ? { berkas, mode, idSumber: idSumberTerpilih }
          : {
              berkas,
              mode,
              sumberBaru: {
                nama_dataset: namaDataset.trim(),
                instansi: instansi.trim(),
                url_sumber: urlSumber.trim() || undefined,
              },
            };
      const hasil = await komitImpor(payload);
      setHasilKomit(hasil);
      setPratinjau(null);
      setBerkas(null);
      setKunciInput((k) => k + 1);
      if (inputBerkasRef.current) inputBerkasRef.current.value = "";
      if (pilihanSumber === "baru") {
        setPilihanSumber("ada");
        setIdSumber(String(hasil.id_sumber));
        setNamaDataset("");
        setInstansi("");
        setUrlSumber("");
      }
      setVersiData((v) => v + 1);
    } catch (error) {
      setGalatKomit(pesanGalatAdmin(error));
    } finally {
      setSedangKomit(false);
    }
  };

  const jalankanUnduh = async (jenis: JenisUnduhan) => {
    setSedangUnduh(jenis);
    setGalatUnduh(null);
    try {
      if (jenis === "kode") {
        const blob = await unduhDaftarKodeWilayah();
        simpanBlobSebagaiBerkas(blob, NAMA_KODE_WILAYAH);
      } else {
        const blob = await unduhTemplateImpor(jenis);
        simpanBlobSebagaiBerkas(blob, NAMA_TEMPLATE_IMPOR);
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setGalatUnduh(pesanGalatAdmin(error));
    } finally {
      setSedangUnduh(null);
    }
  };

  const galatTampil = pratinjau
    ? pratinjau.galat.slice(0, BATAS_GALAT_TAMPIL)
    : [];
  const sisaGalat = pratinjau
    ? pratinjau.galat.length - galatTampil.length
    : 0;
  const barisPratinjau = pratinjau ? pratinjau.contoh_baris.slice(0, 10) : [];

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-6 shadow-sm border border-hijauMenengah/15">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-hijauMenengah">
            Pipeline Data Usaha Tani
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-hijauTua sm:text-3xl">
            Impor Data
          </h1>
          <p className="mt-1 text-sm text-hijauMenengah">
            Unggah berkas CSV data usaha pertanian. Berkas divalidasi lebih dulu
            lewat pratinjau sebelum dikomit.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span
            className={`rounded-full px-3 py-1 ${
              berkasSiap
                ? "bg-hijauTua text-emas"
                : "bg-latarPucat text-hijauMenengah"
            }`}
          >
            1. Berkas CSV
          </span>
          <span
            className={`rounded-full px-3 py-1 ${
              pratinjau?.valid
                ? "bg-hijauTua text-emas"
                : "bg-latarPucat text-hijauMenengah"
            }`}
          >
            2. Pratinjau
          </span>
          <span
            className={`rounded-full px-3 py-1 ${
              hasilKomit
                ? "bg-emerald-600 text-white"
                : "bg-latarPucat text-hijauMenengah"
            }`}
          >
            3. Komit DB
          </span>
        </div>
      </section>

      <section
        aria-labelledby="judul-template-panduan"
        className="space-y-4 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
      >
        <div>
          <h2
            id="judul-template-panduan"
            className="text-lg font-extrabold text-hijauTua"
          >
            Template dan panduan
          </h2>
          <p className="mt-0.5 text-xs text-hijauMenengah">
            Unduh kerangka CSV resmi atau daftar kode wilayah, lalu gunakan
            tabel panduan kolom di bawah.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => jalankanUnduh("kosong")}
            disabled={sedangUnduh !== null}
            aria-describedby="catatan-template"
            className="rounded-xl border-2 border-hijauMenengah px-4 py-2 text-sm font-bold text-hijauTua transition hover:bg-latarPucat disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Unduh template kosong
          </button>
          <button
            type="button"
            onClick={() => jalankanUnduh("contoh")}
            disabled={sedangUnduh !== null}
            aria-describedby="catatan-template"
            className="rounded-xl border-2 border-hijauMenengah px-4 py-2 text-sm font-bold text-hijauTua transition hover:bg-latarPucat disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Unduh template contoh
          </button>
          <button
            type="button"
            onClick={() => jalankanUnduh("kode")}
            disabled={sedangUnduh !== null}
            className="rounded-xl border-2 border-hijauMenengah px-4 py-2 text-sm font-bold text-hijauTua transition hover:bg-latarPucat disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Unduh daftar kode wilayah
          </button>
          {sedangUnduh !== null && (
            <span
              role="status"
              className="text-sm font-semibold text-hijauMenengah"
            >
              Menyiapkan unduhan…
            </span>
          )}
        </div>

        {galatUnduh && (
          <p
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
          >
            {galatUnduh}
          </p>
        )}

        <p
          id="catatan-template"
          className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950"
        >
          Simpan kolom kode sebagai teks, gunakan pemisah koma, dan ganti baris
          contoh dengan data Anda. Baris contoh sengaja akan ditolak.
        </p>

        <div className="space-y-2">
          <h3
            id="judul-panduan-kolom"
            className="text-sm font-extrabold text-hijauTua"
          >
            Panduan kolom
          </h3>
          {skema === null && !galatSkema && (
            <p role="status" className="text-sm text-hijauMenengah">
              Memuat panduan kolom…
            </p>
          )}
          {galatSkema && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {galatSkema}{" "}
              <button
                type="button"
                onClick={() => setVersiSkema((v) => v + 1)}
                className="font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                Coba lagi
              </button>
            </div>
          )}
          {skema !== null && (
            <div className="overflow-x-auto rounded-xl border border-hijauMenengah/15">
              <table
                aria-labelledby="judul-panduan-kolom"
                className="min-w-full border-collapse text-left text-sm"
              >
                <caption className="sr-only">
                  Panduan kolom skema impor data pertanian
                </caption>
                <thead className="bg-latarPucat/70">
                  <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                    <th scope="col" className="px-3 py-2.5">Kolom</th>
                    <th scope="col" className="px-3 py-2.5">Wajib</th>
                    <th scope="col" className="px-3 py-2.5">Tipe</th>
                    <th scope="col" className="px-3 py-2.5">Contoh</th>
                    <th scope="col" className="px-3 py-2.5">Aturan</th>
                  </tr>
                </thead>
                <tbody>
                  {skema.map((kolom) => (
                    <tr
                      key={kolom.nama}
                      className="border-b border-hijauMenengah/10 align-top odd:bg-white even:bg-latarPucat/20"
                    >
                      <td className="px-3 py-2 font-mono text-xs font-bold text-hijauTua">
                        {kolom.nama}
                      </td>
                      <td className="px-3 py-2">
                        {kolom.wajib ? "Ya" : "Tidak"}
                      </td>
                      <td className="px-3 py-2">{kolom.tipe}</td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {kolom.contoh}
                      </td>
                      <td className="px-3 py-2 text-hijauMenengah">
                        {kolom.aturan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section
        aria-labelledby="judul-form-impor"
        className="space-y-6 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
      >
        <div className="border-b border-hijauMenengah/10 pb-3">
          <h2 id="judul-form-impor" className="text-lg font-extrabold text-hijauTua">
            Unggah berkas dan pilih sumber
          </h2>
          <p className="mt-0.5 text-xs text-hijauMenengah">
            Kolom wajib: <code>kode_wilayah</code>, <code>subsektor</code>,{" "}
            <code>tahun</code>, <code>jumlah_usaha</code>,{" "}
            <code>jumlah_gurem</code>.
          </p>
        </div>

        <div className="rounded-2xl border-2 border-dashed border-hijauMenengah/30 bg-latarPucat/40 p-5">
          <label
            htmlFor="impor-berkas"
            className="block text-sm font-extrabold text-hijauTua"
          >
            Berkas CSV
          </label>
          <input
            key={kunciInput}
            ref={inputBerkasRef}
            id="impor-berkas"
            type="file"
            accept=".csv"
            onChange={(event) => pilihBerkas(event.target.files?.[0] ?? null)}
            disabled={sedangPratinjau || sedangKomit}
            aria-describedby="petunjuk-berkas"
            className="mt-2 block w-full rounded-xl border border-hijauMenengah/25 bg-white px-3 py-2.5 text-sm text-hijauTua file:mr-4 file:rounded-lg file:border-0 file:bg-hijauTua file:px-4 file:py-2 file:font-bold file:text-white hover:file:bg-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:opacity-60"
          />
          <p id="petunjuk-berkas" className="mt-2 text-xs text-hijauMenengah">
            Hanya berkas .csv teks UTF-8 dengan pemisah koma. Batas ukuran 10 MB.
          </p>
          {berkas && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-white px-3 py-1.5 text-sm text-hijauTua shadow-sm">
              <span>Dipilih:</span>
              <span className="font-bold">{berkas.name}</span>
              <span className="text-xs text-hijauMenengah">
                ({formatUkuran(berkas.size)})
              </span>
            </p>
          )}
          {ekstensiSalah && (
            <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
              Berkas harus berekstensi .csv.
            </p>
          )}
          {terlaluBesar && (
            <p role="alert" className="mt-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
              Ukuran berkas melebihi batas 10 MB. Perkecil berkas lalu coba lagi.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <fieldset className="space-y-3 rounded-2xl border border-hijauMenengah/15 bg-latarPucat/25 p-5 lg:col-span-7">
            <legend className="px-1.5 text-sm font-extrabold text-hijauTua">
              Sumber data
            </legend>

            <label className="flex items-start gap-2.5 text-sm font-semibold text-hijauTua">
              <input
                type="radio"
                name="sumber-mode"
                value="ada"
                checked={pilihanSumber === "ada"}
                onChange={() => setPilihanSumber("ada")}
                disabled={sedangKomit}
                className="mt-1 accent-hijauTua"
              />
              <span>Gunakan sumber data yang ada</span>
            </label>

            <div className="ml-6">
              <label
                htmlFor="impor-sumber-ada"
                className="block text-xs font-bold text-hijauMenengah"
              >
                Sumber data
              </label>
              <select
                id="impor-sumber-ada"
                value={idSumber}
                onChange={(event) => setIdSumber(event.target.value)}
                disabled={pilihanSumber !== "ada" || sedangKomit}
                className="mt-1 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat disabled:opacity-70"
              >
                <option value="">— Pilih sumber data —</option>
                {(sumber ?? []).map((item) => (
                  <option key={item.id_sumber} value={String(item.id_sumber)}>
                    #{item.id_sumber} — {item.nama_dataset} ({item.instansi})
                  </option>
                ))}
              </select>
              {sumber === null && !galatSumber && (
                <p role="status" className="mt-1 text-xs text-hijauMenengah">
                  Memuat sumber data…
                </p>
              )}
              {sumber !== null && sumber.length === 0 && (
                <p className="mt-1 text-xs text-hijauMenengah">
                  Belum ada sumber data. Pilih &ldquo;Buat sumber baru&rdquo;.
                </p>
              )}
              {galatSumber && (
                <p role="alert" className="mt-2 rounded-lg bg-red-50 px-2 py-1.5 text-xs text-red-800">
                  {galatSumber}
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 pt-2 text-sm font-semibold text-hijauTua">
              <input
                type="radio"
                name="sumber-mode"
                value="baru"
                checked={pilihanSumber === "baru"}
                onChange={() => setPilihanSumber("baru")}
                disabled={sedangKomit}
                className="mt-1 accent-hijauTua"
              />
              <span>Buat sumber baru</span>
            </label>

            <div className="ml-6 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="impor-nama-dataset"
                  className="block text-xs font-bold text-hijauMenengah"
                >
                  Nama dataset
                </label>
                <input
                  id="impor-nama-dataset"
                  type="text"
                  value={namaDataset}
                  onChange={(event) => setNamaDataset(event.target.value)}
                  disabled={pilihanSumber !== "baru" || sedangKomit}
                  className="mt-1 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat disabled:opacity-70"
                />
              </div>
              <div>
                <label
                  htmlFor="impor-instansi"
                  className="block text-xs font-bold text-hijauMenengah"
                >
                  Instansi
                </label>
                <input
                  id="impor-instansi"
                  type="text"
                  value={instansi}
                  onChange={(event) => setInstansi(event.target.value)}
                  disabled={pilihanSumber !== "baru" || sedangKomit}
                  className="mt-1 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat disabled:opacity-70"
                />
              </div>
              <div className="sm:col-span-2">
                <label
                  htmlFor="impor-url-sumber"
                  className="block text-xs font-bold text-hijauMenengah"
                >
                  URL sumber (opsional)
                </label>
                <input
                  id="impor-url-sumber"
                  type="url"
                  value={urlSumber}
                  onChange={(event) => setUrlSumber(event.target.value)}
                  disabled={pilihanSumber !== "baru" || sedangKomit}
                  className="mt-1 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3 py-2 text-sm text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat disabled:opacity-70"
                />
              </div>
            </div>
          </fieldset>

          <fieldset className="space-y-3 rounded-2xl border border-hijauMenengah/15 bg-latarPucat/25 p-5 lg:col-span-5">
            <legend className="px-1.5 text-sm font-extrabold text-hijauTua">
              Mode impor
            </legend>
            <div className="rounded-xl border border-hijauMenengah/15 bg-white p-3">
              <label className="flex items-start gap-2.5 text-sm font-bold text-hijauTua">
                <input
                  type="radio"
                  name="mode-impor"
                  value="tolak"
                  checked={mode === "tolak"}
                  onChange={() => setMode("tolak")}
                  disabled={sedangKomit}
                  className="mt-1 accent-hijauTua"
                />
                <span>Tolak bila tahun sudah ada</span>
              </label>
              <p className="ml-6 mt-0.5 text-xs text-hijauMenengah">
                Aman untuk menambah data tahun baru tanpa mengubah tahun lama.
              </p>
            </div>
            <div className="rounded-xl border border-hijauMenengah/15 bg-white p-3">
              <label className="flex items-start gap-2.5 text-sm font-bold text-hijauTua">
                <input
                  type="radio"
                  name="mode-impor"
                  value="timpa"
                  checked={mode === "timpa"}
                  onChange={() => setMode("timpa")}
                  disabled={sedangKomit}
                  className="mt-1 accent-hijauTua"
                />
                <span>Timpa data tahun itu</span>
              </label>
              <p className="ml-6 mt-0.5 text-xs text-hijauMenengah">
                Ditolak otomatis jika tahun sudah punya proses klaster terbit.
              </p>
            </div>
            {mode === "timpa" && (
              <p
                role="alert"
                className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900"
              >
                Mode timpa akan menghapus dan mengganti seluruh data usaha
                pertanian untuk tahun yang ada di berkas. Tindakan ini tidak dapat
                dibatalkan.
              </p>
            )}
          </fieldset>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-hijauMenengah/10 pt-4">
          <button
            type="button"
            onClick={jalankanPratinjau}
            disabled={!bisaPratinjau}
            className="rounded-xl border-2 border-hijauMenengah px-5 py-2.5 text-sm font-bold text-hijauTua transition hover:bg-latarPucat disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Pratinjau
          </button>
          <button
            type="button"
            onClick={jalankanKomit}
            disabled={!bisaKomit}
            className="rounded-xl bg-hijauTua px-5 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-hijauMenengah disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Komit
          </button>
          {sedangPratinjau && (
            <span role="status" className="text-sm font-semibold text-hijauMenengah">
              Memeriksa berkas…
            </span>
          )}
          {sedangKomit && (
            <span role="status" className="text-sm font-semibold text-hijauMenengah">
              Menyimpan data…
            </span>
          )}
          {pratinjau?.valid && !sumberSiap && (
            <span className="text-sm text-hijauMenengah">
              Pilih sumber data terlebih dahulu agar Komit aktif.
            </span>
          )}
        </div>

        {galatPratinjau && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {galatPratinjau}
          </p>
        )}
        {galatKomit && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {galatKomit}
          </p>
        )}
      </section>

      {pratinjau && (
        <section
          aria-labelledby="judul-pratinjau"
          className="space-y-4 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
        >
          <h2 id="judul-pratinjau" className="text-lg font-extrabold text-hijauTua">
            Hasil pratinjau
          </h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl bg-latarPucat/60 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Berkas
              </dt>
              <dd className="mt-0.5 truncate font-extrabold text-hijauTua">{pratinjau.berkas}</dd>
            </div>
            <div className="rounded-xl bg-latarPucat/60 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Tahun terdeteksi
              </dt>
              <dd className="mt-0.5 font-extrabold text-hijauTua">
                {pratinjau.tahun_terdeteksi.length > 0
                  ? pratinjau.tahun_terdeteksi.join(", ")
                  : "—"}
              </dd>
            </div>
            <div className="rounded-xl bg-latarPucat/60 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Jumlah baris
              </dt>
              <dd className="mt-0.5 font-extrabold text-hijauTua">
                {formatAngkaId(pratinjau.jumlah_baris)}
              </dd>
            </div>
            <div className="rounded-xl bg-beige/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide text-hijauMenengah">
                Status
              </dt>
              <dd className="mt-0.5 font-extrabold text-hijauTua">
                {pratinjau.valid
                  ? "Tanpa galat"
                  : `${formatAngkaId(pratinjau.galat.length)} galat`}
              </dd>
            </div>
          </dl>

          {pratinjau.kolom_hilang.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              <p className="font-bold">
                {`Kolom wajib hilang: ${pratinjau.kolom_hilang.join(", ")}`}
              </p>
              <p className="mt-1">
                Tambahkan kolom tersebut pada baris header (baris 1), lalu
                unggah ulang berkas dan jalankan pratinjau lagi.
              </p>
            </div>
          )}
          {pratinjau.kolom_tambahan.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-bold">
                {`Kolom tambahan di luar skema (diabaikan saat impor): ${pratinjau.kolom_tambahan.join(", ")}`}
              </p>
              <p className="mt-1">
                Hapus kolom tambahan bila tidak diperlukan, atau biarkan karena
                nilainya tidak akan disimpan.
              </p>
            </div>
          )}

          {pratinjau.valid ? (
            <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
              Pratinjau bersih. Berkas siap dikomit setelah sumber data dipilih.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
                Berkas masih memiliki {formatAngkaId(pratinjau.galat.length)} galat
                validasi. Perbaiki berkas lalu pratinjau ulang sebelum komit.
              </p>

              {pratinjau.kode_tidak_dikenal.length > 0 && (
                <p className="text-sm text-hijauTua">
                  <span className="font-bold">Kode wilayah tidak dikenal: </span>
                  {pratinjau.kode_tidak_dikenal.join(", ")}
                </p>
              )}

              <div className="overflow-x-auto rounded-xl border border-hijauMenengah/15">
                <table className="min-w-full border-collapse text-left text-sm">
                  <caption className="sr-only">
                    Daftar galat validasi pratinjau
                  </caption>
                  <thead className="bg-latarPucat/70">
                    <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                      <th scope="col" className="px-3 py-2.5">Baris</th>
                      <th scope="col" className="px-3 py-2.5">Kolom</th>
                      <th scope="col" className="px-3 py-2.5">Kode</th>
                      <th scope="col" className="px-3 py-2.5">Pesan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {galatTampil.map((galat, indeks) => (
                      <tr
                        key={`${galat.baris}-${galat.kolom}-${galat.kode}-${indeks}`}
                        className="border-b border-hijauMenengah/10 align-top odd:bg-white even:bg-latarPucat/20"
                      >
                        <td className="px-3 py-2 font-bold">{galat.baris}</td>
                        <td className="px-3 py-2">{galat.kolom}</td>
                        <td className="px-3 py-2 font-mono text-xs">{galat.kode}</td>
                        <td className="px-3 py-2">{galat.pesan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {sisaGalat > 0 && (
                  <p className="bg-latarPucat/30 px-3 py-2 text-xs text-hijauMenengah">
                    Menampilkan {BATAS_GALAT_TAMPIL} dari{" "}
                    {formatAngkaId(pratinjau.galat.length)} galat; masih ada{" "}
                    {formatAngkaId(sisaGalat)} galat lain. Perbaiki berkas lalu
                    pratinjau ulang.
                  </p>
                )}
              </div>
            </div>
          )}

          {pratinjau.kolom.length > 0 && (
            <div className="space-y-3 border-t border-hijauMenengah/10 pt-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3
                  id="judul-pratinjau-data"
                  className="text-base font-extrabold text-hijauTua"
                >
                  Pratinjau data
                </h3>
                <p className="text-xs font-semibold text-hijauMenengah">
                  {`Menampilkan ${formatAngkaId(barisPratinjau.length)} dari ${formatAngkaId(pratinjau.jumlah_baris)} baris`}
                </p>
              </div>
              <div
                role="region"
                aria-label="Tabel pratinjau data dapat digulir horizontal"
                tabIndex={0}
                className="overflow-x-auto rounded-xl border border-hijauMenengah/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                <table
                  aria-labelledby="judul-pratinjau-data"
                  className="min-w-max border-collapse text-left text-sm"
                >
                  <caption className="sr-only">
                    {`Pratinjau data ${formatAngkaId(barisPratinjau.length)} dari ${formatAngkaId(pratinjau.jumlah_baris)} baris; baris 1 adalah header berkas`}
                  </caption>
                  <thead className="bg-latarPucat/70">
                    <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                      <th scope="col" className="px-3 py-2.5">Baris</th>
                      {pratinjau.kolom.map((namaKolom, indeksKolom) => (
                        <th
                          key={`${namaKolom}-${indeksKolom}`}
                          scope="col"
                          className="whitespace-nowrap px-3 py-2.5"
                        >
                          {namaKolom}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {barisPratinjau.map((baris, indeksBaris) => {
                      const nomorBaris = indeksBaris + 2;
                      const galatBaris = pratinjau.galat.filter(
                        (galat) => galat.baris === nomorBaris,
                      );
                      const barisBergalat = galatBaris.length > 0;
                      return (
                        <tr
                          key={nomorBaris}
                          data-galat={barisBergalat ? "true" : undefined}
                          className={
                            barisBergalat
                              ? "border-b border-red-200 bg-red-50 align-top"
                              : "border-b border-hijauMenengah/10 align-top odd:bg-white even:bg-latarPucat/20"
                          }
                        >
                          <th
                            scope="row"
                            className={
                              barisBergalat
                                ? "border-l-4 border-red-600 bg-red-100 px-3 py-2 text-left font-bold text-red-950"
                                : "px-3 py-2 text-left font-bold text-hijauTua"
                            }
                          >
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                              {barisBergalat && (
                                <span
                                  aria-hidden="true"
                                  className="text-base leading-none text-red-700"
                                >
                                  ⚠
                                </span>
                              )}
                              <span>{nomorBaris}</span>
                              {barisBergalat && (
                                <span className="rounded-full bg-red-700 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                                  galat
                                </span>
                              )}
                            </span>
                          </th>
                          {pratinjau.kolom.map((namaKolom, indeksKolom) => {
                            const teksSel = baris[indeksKolom] ?? "";
                            const galatSel = galatPadaSel(galatBaris, namaKolom);
                            const pesanSel = galatSel
                              .map((galat) => galat.pesan)
                              .join(" ");
                            return (
                              <td
                                key={`${namaKolom}-${indeksKolom}`}
                                data-galat={
                                  galatSel.length > 0 ? "true" : undefined
                                }
                                title={pesanSel || undefined}
                                className={
                                  galatSel.length > 0
                                    ? "border-l-2 border-red-400 bg-red-100 px-3 py-2 align-top font-bold text-red-950 ring-1 ring-inset ring-red-500/60"
                                    : "px-3 py-2 align-top text-hijauTua"
                                }
                              >
                                <span className="flex items-start gap-1">
                                  {galatSel.length > 0 && (
                                    <span
                                      aria-hidden="true"
                                      className="mt-0.5 text-red-700"
                                    >
                                      ⚠
                                    </span>
                                  )}
                                  <span
                                    className="block max-w-[18rem] truncate"
                                    title={teksSel}
                                  >
                                    {teksSel}
                                  </span>
                                </span>
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                    {barisPratinjau.length === 0 && (
                      <tr>
                        <td
                          colSpan={pratinjau.kolom.length + 1}
                          className="px-3 py-3 text-sm text-hijauMenengah"
                        >
                          Tidak ada baris data untuk ditampilkan.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}

      {hasilKomit && (
        <section
          aria-labelledby="judul-hasil-komit"
          className="space-y-3 rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-950 shadow-sm"
        >
          <h2 id="judul-hasil-komit" className="text-lg font-extrabold">
            Impor berhasil dikomit
          </h2>
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Berkas</dt>
              <dd className="mt-0.5 font-bold">{hasilKomit.berkas}</dd>
            </div>
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Mode</dt>
              <dd className="mt-0.5 font-bold">{hasilKomit.mode}</dd>
            </div>
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Tahun</dt>
              <dd className="mt-0.5 font-bold">{formatTahun(hasilKomit.tahun)}</dd>
            </div>
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Jumlah baris</dt>
              <dd className="mt-0.5 font-bold">
                {formatAngkaId(hasilKomit.jumlah_baris)}
              </dd>
            </div>
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Baris dihapus</dt>
              <dd className="mt-0.5 font-bold">
                {formatAngkaId(hasilKomit.baris_dihapus)}
              </dd>
            </div>
            <div className="rounded-xl bg-white/70 p-3">
              <dt className="text-xs font-bold uppercase tracking-wide">Sumber data</dt>
              <dd className="mt-0.5 font-bold">#{hasilKomit.id_sumber}</dd>
            </div>
          </dl>
        </section>
      )}

      <section
        aria-labelledby="judul-riwayat-impor"
        className="space-y-3 rounded-3xl border border-hijauMenengah/15 bg-white p-6 shadow-sm"
      >
        <h2 id="judul-riwayat-impor" className="text-lg font-extrabold text-hijauTua">
          Riwayat impor
        </h2>
        {galatRiwayat && (
          <div role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
            {galatRiwayat}{" "}
            <button
              type="button"
              onClick={() => setVersiData((v) => v + 1)}
              className="font-bold underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Coba lagi
            </button>
          </div>
        )}
        {riwayat === null && !galatRiwayat ? (
          <p role="status" className="text-sm text-hijauMenengah">
            Memuat riwayat impor…
          </p>
        ) : riwayat !== null && riwayat.length === 0 ? (
          <p className="rounded-xl border border-dashed border-hijauMenengah/25 bg-latarPucat/30 p-4 text-sm text-hijauMenengah">
            Belum ada riwayat impor.
          </p>
        ) : riwayat !== null ? (
          <div className="overflow-x-auto rounded-xl border border-hijauMenengah/15">
            <table className="min-w-full border-collapse text-left text-sm">
              <caption className="sr-only">Riwayat impor data</caption>
              <thead className="bg-latarPucat/70">
                <tr className="border-b border-hijauMenengah/20 text-xs uppercase tracking-wide text-hijauMenengah">
                  <th scope="col" className="px-3 py-2.5">Waktu</th>
                  <th scope="col" className="px-3 py-2.5">Berkas</th>
                  <th scope="col" className="px-3 py-2.5">Tahun</th>
                  <th scope="col" className="px-3 py-2.5">Jumlah baris</th>
                  <th scope="col" className="px-3 py-2.5">Sumber</th>
                  <th scope="col" className="px-3 py-2.5">Pengguna</th>
                </tr>
              </thead>
              <tbody>
                {riwayat.map((item) => (
                  <tr
                    key={item.id_impor}
                    className="border-b border-hijauMenengah/10 hover:bg-latarPucat/30"
                  >
                    <td className="px-3 py-2.5">{formatWaktuId(item.waktu)}</td>
                    <td className="px-3 py-2.5 font-bold">{item.berkas}</td>
                    <td className="px-3 py-2.5">{item.tahun}</td>
                    <td className="px-3 py-2.5">{formatAngkaId(item.jumlah_baris)}</td>
                    <td className="px-3 py-2.5">#{item.id_sumber}</td>
                    <td className="px-3 py-2.5">{item.pengguna}</td>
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

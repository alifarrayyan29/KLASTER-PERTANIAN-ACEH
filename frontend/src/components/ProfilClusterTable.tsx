import type { ProfilKlaster } from "../api";
import ErrorBox from "./ErrorBox";
import { URUTAN_SUBSEKTOR, WARNA_KLASTER } from "../constants";
import { formatAngkaId, formatPersenId } from "../lib/format";

interface ProfilClusterTableProps {
  profil: ProfilKlaster[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

export default function ProfilClusterTable({
  profil,
  loading,
  error,
  onRetry,
}: ProfilClusterTableProps) {
  const rows = [...profil].sort(
    (a, b) => a.nomor_cluster - b.nomor_cluster,
  );

  return (
    <section
      aria-label="Profil klaster"
      className="rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">Profil Klaster</h2>
      {error && <ErrorBox message={error} onRetry={onRetry} className="mt-3" />}
      {loading && profil.length === 0 ? (
        <p className="py-6 text-hijauMenengah">Memuat profil klaster…</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-sm">
            <caption className="sr-only">
              Komposisi usaha per subsektor dan rata-rata gurem pangan per klaster
            </caption>
            <thead>
              <tr className="border-b-2 border-hijauMenengah text-hijauTua">
                <th scope="col" className="px-2 py-2 font-bold">Klaster</th>
                {URUTAN_SUBSEKTOR.map((nama) => (
                  <th key={nama} scope="col" className="px-2 py-2 text-right font-bold">
                    {nama}
                  </th>
                ))}
                <th scope="col" className="px-2 py-2 text-right font-bold">
                  Rata-rata Gurem Pangan
                </th>
                <th scope="col" className="px-2 py-2 text-right font-bold">
                  Kecamatan
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.nomor_cluster} className="border-b border-hijauTua/10 text-hijauTua">
                  <td className="px-2 py-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: WARNA_KLASTER[row.nomor_cluster] }}
                        aria-hidden="true"
                      />
                      {row.nomor_cluster} — {row.nama_cluster}
                    </span>
                  </td>
                  {URUTAN_SUBSEKTOR.map((nama) => (
                    <td key={nama} className="px-2 py-2 text-right">
                      {formatPersenId(row.komposisi_usaha_persen[nama] ?? 0)}
                    </td>
                  ))}
                  <td className="px-2 py-2 text-right font-semibold">
                    {row.jumlah_kecamatan === 0 ||
                    row.rata_rata_persen_gurem_pangan === undefined
                      ? "—"
                      : formatPersenId(row.rata_rata_persen_gurem_pangan)}
                  </td>
                  <td className="px-2 py-2 text-right">
                    {formatAngkaId(row.jumlah_kecamatan)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

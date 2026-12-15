import type { Metode } from "../api";
import { formatAngkaId, formatDesimalId, formatPersenId } from "../lib/format";

interface ModelMetricsCardProps {
  data: Metode | null;
  loading: boolean;
  error: string | null;
}

function formatTanggal(iso: string | null): string {
  if (!iso) return "—";
  const tanggal = new Date(iso);
  if (Number.isNaN(tanggal.getTime())) return iso;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(tanggal);
}

export default function ModelMetricsCard({ data, loading, error }: ModelMetricsCardProps) {
  const item = (
    label: string,
    value: string,
    sub?: string,
    lebar = false,
  ) => (
    <div className={lebar ? "sm:col-span-2" : undefined}>
      <dt className="text-sm font-semibold text-hijauMenengah">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold text-hijauTua">{value}</dd>
      {sub && <dd className="text-sm text-hijauMenengah">{sub}</dd>}
    </div>
  );

  return (
    <section
      aria-label="Metrik model"
      className="rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">Metrik Model</h2>
      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {loading && !data ? (
        <p className="py-6 text-hijauMenengah">Memuat metrik model…</p>
      ) : data ? (
        <dl className="mt-3 grid grid-cols-2 gap-4">
          {item("Algoritma", data.algoritma, undefined, true)}
          {item("Jumlah Klaster", formatAngkaId(data.jumlah_cluster))}
          {item(
            "Variansi PCA",
            formatDesimalId(data.variansi_pca, 3),
            formatPersenId(data.persen_variansi_pca, 1),
          )}
          {item("Silhouette", formatDesimalId(data.silhouette, 3))}
          {item("Tanggal Proses", formatTanggal(data.tanggal_proses))}
        </dl>
      ) : null}
    </section>
  );
}

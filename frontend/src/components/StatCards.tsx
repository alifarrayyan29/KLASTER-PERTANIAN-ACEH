import type { Ringkasan } from "../api";
import { formatAngkaId, formatPersenId } from "../lib/format";

interface StatCardsProps {
  data: Ringkasan | null;
  loading: boolean;
  error: string | null;
}

export default function StatCards({ data, loading, error }: StatCardsProps) {
  const kartu = [
    {
      label: "Kecamatan",
      value: data ? formatAngkaId(data.jumlah_kecamatan) : "—",
    },
    {
      label: "Kabupaten",
      value: data ? formatAngkaId(data.jumlah_kabupaten) : "—",
    },
    {
      label: "Rata-rata Petani Gurem",
      value: data ? formatPersenId(data.rata_rata_persen_gurem_pangan) : "—",
    },
    {
      label: "Usaha Tanaman Pangan",
      value: data ? formatAngkaId(data.total_usaha_tanaman_pangan) : "—",
    },
  ];

  return (
    <section aria-label="Kartu angka">
      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kartu.map((item) => (
          <article
            key={item.label}
            className="rounded-2xl border border-hijauTua/10 bg-beige p-4 text-hijauTua shadow-sm"
          >
            <h2 className="text-sm font-semibold">{item.label}</h2>
            <p className="mt-1 text-2xl font-extrabold sm:text-3xl">
              {loading && !data ? "Memuat…" : item.value}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

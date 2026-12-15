import type { Metode } from "../api";
import { formatAngkaId, formatDesimalId, formatPersenId } from "../lib/format";
import ErrorBox from "./ErrorBox";

interface MethodFlowProps {
  data: Metode | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

/** Ikon-ikon garis sederhana (SVG buatan sendiri). */
function StepIcon({ kind }: { kind: number }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-5 w-5",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (kind) {
    case 0:
      return (
        <svg {...common}>
          <ellipse cx="12" cy="5.5" rx="7" ry="2.8" />
          <path d="M5 5.5v13c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8v-13" />
          <path d="M5 12c0 1.6 3.1 2.8 7 2.8s7-1.2 7-2.8" />
        </svg>
      );
    case 1:
      return (
        <svg {...common}>
          <path d="M4 8a8 8 0 0 1 14-3l2 2" />
          <path d="M20 4v5h-5" />
          <path d="M20 16a8 8 0 0 1-14 3l-2-2" />
          <path d="M4 20v-5h5" />
        </svg>
      );
    case 2:
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case 3:
      return (
        <svg {...common}>
          <circle cx="7" cy="8" r="3" />
          <circle cx="17" cy="7" r="2.4" />
          <circle cx="12" cy="16.5" r="3.4" />
          <path d="M9.5 10.2l1.2 3M15.3 8.6l-1.8 4.6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z" />
          <circle cx="12" cy="11" r="2.2" />
        </svg>
      );
  }
}

export default function MethodFlow({ data, loading, error, onRetry }: MethodFlowProps) {
  const langkah = data
    ? [
        {
          judul: "Data ST2023",
          baris1: `${formatAngkaId(data.jumlah_kecamatan)} kecamatan`,
          baris2: `${formatAngkaId(data.jumlah_indikator)} indikator`,
        },
        {
          judul: "CLR + PCA",
          baris1: "Reduksi dimensi",
          baris2: `${formatAngkaId(data.jumlah_komponen_pca)} komponen (${formatPersenId(data.persen_variansi_pca, 1)})`,
        },
        {
          judul: "Validasi",
          baris1: "Silhouette",
          baris2: formatDesimalId(data.silhouette),
        },
        {
          judul: "K-Means",
          baris1: `k = ${formatAngkaId(data.jumlah_cluster)}`,
          baris2: `${formatAngkaId(data.jumlah_cluster)} klaster`,
        },
        {
          judul: "Hasil Klaster",
          baris1: `${formatAngkaId(data.jumlah_cluster)} klaster`,
          baris2: "kecamatan",
        },
      ]
    : [];

  return (
    <section aria-label="Alur Metode Analisis" className="relative mt-8">
      <div className="rounded-3xl border-2 border-hijauMenengah bg-white/80 px-4 pb-5 pt-8 shadow-sm">
        <h2 className="absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-hijauTua px-5 py-1.5 text-sm font-bold uppercase tracking-wide text-white">
          Alur Metode Analisis
        </h2>

        {loading && !data && (
          <p className="py-4 text-center text-hijauMenengah">Memuat alur metode…</p>
        )}
        {error && (
          <ErrorBox
            message={error}
            onRetry={onRetry}
            className="mx-auto max-w-xl text-center"
          />
        )}

        {data && (
          <ol className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-start">
            {langkah.map((item, index) => (
              <li key={item.judul} className="flex items-start gap-2 lg:flex-1">
                <div className="flex-1 text-center">
                  <div className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-hijauMenengah font-extrabold text-white">
                    {index + 1}
                    <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emas text-hijauTua">
                      <StepIcon kind={index} />
                    </span>
                  </div>
                  <h3 className="mt-3 font-bold text-hijauTua">{item.judul}</h3>
                  <p className="text-sm text-hijauMenengah">{item.baris1}</p>
                  <p className="text-sm text-hijauMenengah">{item.baris2}</p>
                </div>
                {index < langkah.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="hidden pt-4 text-2xl font-bold text-hijauMenengah lg:block"
                  >
                    →
                  </span>
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}

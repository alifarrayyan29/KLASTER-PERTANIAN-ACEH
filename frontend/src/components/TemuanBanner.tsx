import type { Temuan } from "../api";
import { WARNA_SOROTAN } from "../constants";
import { bagianTemuan } from "../lib/temuan";

interface TemuanBannerProps {
  data: Temuan | null;
  loading: boolean;
  error: string | null;
}

export default function TemuanBanner({ data, loading, error }: TemuanBannerProps) {
  return (
    <section
      aria-label="Temuan utama"
      className="rounded-3xl bg-hijauTua px-5 py-5 text-white shadow-sm sm:px-7"
    >
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-emas">
        Temuan Utama
      </p>
      {error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {loading && !data ? (
        <p className="mt-2 text-lg text-white/80">Memuat temuan…</p>
      ) : data ? (
        <p className="mt-2 text-xl font-semibold leading-relaxed sm:text-2xl">
          {bagianTemuan(data.teks, data.klaster, data.rata_rata_klaster).map(
            (bagian, i) =>
              bagian.sorot ? (
                <span
                  key={i}
                  className="rounded px-1 text-hijauTua"
                  style={{ backgroundColor: WARNA_SOROTAN }}
                >
                  {bagian.teks}
                </span>
              ) : (
                <span key={i}>{bagian.teks}</span>
              ),
          )}
        </p>
      ) : null}
    </section>
  );
}

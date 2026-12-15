import type { ProfilKlaster } from "../api";
import { WARNA_KLASTER } from "../constants";
import { formatAngkaId } from "../lib/format";
import { warnaKlaster } from "../lib/map";

interface ClusterListProps {
  profil: ProfilKlaster[];
  selectedKlaster: string;
  onSelect: (nomorCluster: number) => void;
}

/** Ikon SVG buatan sendiri per karakter: pangan, traktor, ikan, gunung. */
function ClusterIcon({ nomor }: { nomor: number }) {
  const common = {
    viewBox: "0 0 24 24",
    className: "h-5 w-5",
    fill: "none",
    stroke: "white",
    strokeWidth: 1.7,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (nomor) {
    case 0:
      return (
        <svg {...common}>
          <path d="M12 21v-8" />
          <path d="M12 13c0-3.5-2.5-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z" />
          <path d="M12 10c0-3.5 2.5-5.5 6-5.5 0 3.5-2.5 5.5-6 5.5z" />
          <path d="M12 8c0-2 .8-3.4 2-4.5" />
        </svg>
      );
    case 1:
      return (
        <svg {...common}>
          <path d="M4 16h9l5-6h2v6" />
          <path d="M8 10h6l3 6" />
          <circle cx="8" cy="17.5" r="2.6" />
          <circle cx="17.5" cy="17.5" r="1.8" />
        </svg>
      );
    case 2:
      return (
        <svg {...common}>
          <path d="M3 12c3-4.5 7-7 11-7 2.5 0 4.5 1.2 6 3l1.5-3v14L20 16c-1.5 1.8-3.5 3-6 3-4 0-8-2.5-11-7z" />
          <circle cx="8" cy="11" r="1" fill="white" stroke="none" />
          <path d="M14 9c1.2 1.8 1.2 4.2 0 6" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <path d="M3 19l5.5-9 4 5.5L15 12l6 7z" />
          <path d="M8.5 10l-1.5 2.5M15 12l-1.2 1.8" />
        </svg>
      );
  }
}

export default function ClusterList({
  profil,
  selectedKlaster,
  onSelect,
}: ClusterListProps) {
  if (profil.length === 0) {
    return <p className="text-sm text-hijauMenengah">Memuat karakter…</p>;
  }
  return (
    <ul className="space-y-2" aria-label="Empat karakter pertanian">
      {profil.map((item) => {
        const dipilih = selectedKlaster === String(item.nomor_cluster);
        return (
          <li key={item.nomor_cluster}>
            <button
              type="button"
              aria-pressed={dipilih}
              onClick={() => onSelect(item.nomor_cluster)}
              className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left shadow-sm transition focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah ${
                dipilih
                  ? "border-hijauMenengah bg-sorotan/60"
                  : "border-hijauTua/10 bg-white hover:bg-latarPucat"
              }`}
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                style={{ backgroundColor: warnaKlaster(item.nomor_cluster) }}
                aria-hidden="true"
              >
                <ClusterIcon nomor={item.nomor_cluster} />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block truncate font-bold"
                  style={{ color: WARNA_KLASTER[item.nomor_cluster] }}
                >
                  {item.nama_cluster}
                </span>
                <span className="block text-sm text-hijauMenengah">
                  {formatAngkaId(item.jumlah_kecamatan)} kecamatan
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

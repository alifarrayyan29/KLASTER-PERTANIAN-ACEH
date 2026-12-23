import type { ProfilKlaster } from "../api";
import { IKON_KLASTER, WARNA_KLASTER } from "../constants";
import { formatAngkaId } from "../lib/format";
import { warnaKlaster } from "../lib/map";

interface ClusterListProps {
  profil: ProfilKlaster[];
  selectedKlaster: string;
  onSelect: (nomorCluster: number) => void;
}

/** Ikon SVG buatan sendiri per karakter: pangan, traktor, pohon kelapa, gunung. */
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
  switch (IKON_KLASTER[nomor] ?? "gunung") {
    case "pangan":
      return (
        <svg {...common}>
          <path d="M12 21v-8" />
          <path d="M12 13c0-3.5-2.5-5.5-6-5.5 0 3.5 2.5 5.5 6 5.5z" />
          <path d="M12 10c0-3.5 2.5-5.5 6-5.5 0 3.5-2.5 5.5-6 5.5z" />
          <path d="M12 8c0-2 .8-3.4 2-4.5" />
        </svg>
      );
    case "traktor":
      return (
        <svg {...common}>
          <path d="M4 16h9l5-6h2v6" />
          <path d="M8 10h6l3 6" />
          <circle cx="8" cy="17.5" r="2.6" />
          <circle cx="17.5" cy="17.5" r="1.8" />
        </svg>
      );
    case "pohon":
      return (
        <svg {...common}>
          <path d="M11.5 21c.2-4 .8-6.8 2-9" />
          <path d="M13.5 12c-2.6-2.6-5.6-3.1-8.5-2.1 1 2.9 3.5 4.4 6.5 4.2" />
          <path d="M13.5 12c2.6-2.6 5.6-3.1 8.5-2.1-1 2.9-3.5 4.4-6.5 4.2" />
          <path d="M13.5 12c-1.5-3.1-4-5-7-5.2 0 2.9 2 5.2 5 5.8" />
          <path d="M13.5 12c1.5-3.1 4-5 7-5.2 0 2.9-2 5.2-5 5.8" />
          <circle cx="15.8" cy="13.8" r="1.2" />
          <circle cx="18" cy="14.4" r="1.1" />
        </svg>
      );
    case "gunung":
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
                  className="block whitespace-normal break-words font-bold"
                  style={{ color: WARNA_KLASTER[item.nomor_cluster] }}
                  title={item.nama_cluster}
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

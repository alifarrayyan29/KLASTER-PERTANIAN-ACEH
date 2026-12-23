import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { ProfilKlaster } from "../api";
import ErrorBox from "./ErrorBox";
import {
  URUTAN_SUBSEKTOR,
  WARNA_KLASTER,
  WARNA_SUBSEKTOR,
} from "../constants";
import { formatPersenId } from "../lib/format";
import {
  labelSegmenTampil,
  ringkasanProfil,
  seriProfilKlaster,
  warnaTeksBerkontras,
  type BarisProfilKlaster,
} from "../lib/charts";

interface ClusterStackCardProps {
  profil: ProfilKlaster[];
  selectedKlaster: string;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

interface LabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: number | string;
  payload?: Record<string, unknown>;
}

const LEBAR_SUMBU_KLASTER = 172;
const MAKS_KARAKTER_LABEL = 24;

/** Pecah nama klaster panjang menjadi beberapa baris agar tidak terpotong. */
export function pecahNamaKlaster(nama: string): string[] {
  const kata = nama.trim().split(/\s+/).filter(Boolean);
  if (kata.length === 0) return [""];
  const baris: string[] = [];
  let sekarang = "";
  for (const bagian of kata) {
    const calon = sekarang ? `${sekarang} ${bagian}` : bagian;
    if (calon.length > MAKS_KARAKTER_LABEL && sekarang) {
      baris.push(sekarang);
      sekarang = bagian;
    } else {
      sekarang = calon;
    }
  }
  if (sekarang) baris.push(sekarang);
  return baris;
}

export interface TickKlasterProps {
  x?: number | string;
  y?: number | string;
  namaKlaster?: ReadonlyMap<number, string>;
  payload?: {
    value?: string;
    payload?: Partial<BarisProfilKlaster>;
  };
}

/** Tick sumbu Y: bulatan warna klaster, nomor klaster, lalu nama klaster. */
export function TickKlaster({
  x = 0,
  y = 0,
  namaKlaster,
  payload,
}: TickKlasterProps) {
  const baris = payload?.payload;
  const nomor =
    typeof baris?.nomor_cluster === "number"
      ? baris.nomor_cluster
      : Number.parseInt(String(payload?.value ?? "").replace(/\D/g, ""), 10);
  if (!Number.isFinite(nomor)) return null;
  const nama =
    (typeof baris?.nama_cluster === "string" ? baris.nama_cluster : "") ||
    namaKlaster?.get(nomor) ||
    "";
  const barisNama = pecahNamaKlaster(nama);
  const kiri = -LEBAR_SUMBU_KLASTER + 6;
  return (
    <g transform={`translate(${Number(x)},${Number(y)})`}>
      <circle cx={kiri + 3.5} cy={-5} r={3.5} fill={WARNA_KLASTER[nomor]} />
      <text
        x={kiri + 12}
        y={-1}
        textAnchor="start"
        fontSize={11}
        fontWeight={600}
        className="fill-hijauTua"
      >
        Klaster {nomor}
      </text>
      {barisNama.map((teks, i) => (
        <text
          key={i}
          x={kiri}
          y={11 + i * 11}
          textAnchor="start"
          fontSize={10}
          className="fill-hijauMenengah"
        >
          {teks}
        </text>
      ))}
    </g>
  );
}

function SegLabel(props: LabelProps & { subsektor: string }) {
  const { x = 0, y = 0, width = 0, height = 0, value, subsektor, payload } = props;
  const X = Number(x);
  const Y = Number(y);
  const W = Number(width);
  const H = Number(height);
  // Nilai segmen dari payload baris (label Recharts membawa posisi kumulatif,
  // dan payload segmen dapat bersarang satu tingkat di payload.payload).
  const payloadDalam = payload?.payload as Record<string, unknown> | undefined;
  const nilaiSegmen = Number(payload?.[subsektor] ?? payloadDalam?.[subsektor] ?? value ?? 0);
  if (!labelSegmenTampil(nilaiSegmen, W)) return null;
  return (
    <text
      x={X + W / 2}
      y={Y + H / 2}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fill={warnaTeksBerkontras(WARNA_SUBSEKTOR[subsektor])}
    >
      {formatPersenId(nilaiSegmen)}
    </text>
  );
}

export default function ClusterStackCard({
  profil,
  selectedKlaster,
  loading,
  error,
  onRetry,
}: ClusterStackCardProps) {
  const rows = seriProfilKlaster(profil);
  const namaKlaster = new Map(
    rows.map((row) => [row.nomor_cluster, row.nama_cluster]),
  );
  const kosong = profil.filter((item) => item.jumlah_kecamatan === 0);

  return (
    <section
      aria-label="Apa yang diusahakan tiap klaster"
      className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">
        Apa yang diusahakan tiap klaster? (100%)
      </h2>
      <p className="mt-1 text-sm text-hijauMenengah">
        Warna menunjukkan subsektor usaha, bukan klaster
      </p>

      {error && <ErrorBox message={error} onRetry={onRetry} className="mt-3" />}

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1" aria-hidden="true">
        <span className="text-sm font-semibold text-hijauTua">Subsektor:</span>
        {URUTAN_SUBSEKTOR.map((nama) => (
          <span key={nama} className="inline-flex items-center gap-1.5 text-sm text-hijauTua">
            <span
              className="h-3 w-3 rounded-sm"
              style={{ backgroundColor: WARNA_SUBSEKTOR[nama] }}
            />
            {nama}
          </span>
        ))}
      </div>

      {loading && profil.length === 0 ? (
        <p className="py-10 text-center text-hijauMenengah">Memuat grafik…</p>
      ) : (
        <div
          role="img"
          aria-label={`Grafik batang bertumpuk komposisi usaha per klaster dalam persen. ${ringkasanProfil(profil)}`}
          className="mt-2"
        >
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={rows} layout="vertical" stackOffset="expand" margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
              <XAxis
                type="number"
                domain={[0, 1]}
                ticks={[0, 0.25, 0.5, 0.75, 1]}
                tickFormatter={(value: number | string) => `${Number(value) * 100}%`}
                tick={{ fontSize: 12 }}
              />
              <YAxis
                type="category"
                dataKey="nama"
                width={LEBAR_SUMBU_KLASTER}
                interval={0}
                tick={(props: TickKlasterProps) => (
                  <TickKlaster {...props} namaKlaster={namaKlaster} />
                )}
              />
              <Tooltip formatter={(value) => formatPersenId(Number(value))} />
              {URUTAN_SUBSEKTOR.map((nama) => (
                <Bar
                  key={nama}
                  dataKey={nama}
                  stackId="total"
                  fill={WARNA_SUBSEKTOR[nama]}
                  isAnimationActive={false}
                >
                  <LabelList
                    dataKey={nama}
                    content={(props: LabelProps) => (
                      <SegLabel {...props} subsektor={nama} />
                    )}
                  />
                  {rows.map((row) => (
                    <Cell
                      key={row.nomor_cluster}
                      fillOpacity={
                        selectedKlaster === "" ||
                        row.nomor_cluster === Number(selectedKlaster)
                          ? 1
                          : 0.4
                      }
                    />
                  ))}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {kosong.map((item) => (
        <p key={item.nomor_cluster} className="mt-1 text-sm text-hijauMenengah">
          Klaster {item.nomor_cluster} ({item.nama_cluster}): tidak ada kecamatan
        </p>
      ))}
    </section>
  );
}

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

import type { KomposisiKabupaten, ProfilKlaster } from "../api";
import { WARNA_KLASTER } from "../constants";
import { formatAngkaId } from "../lib/format";
import { seriKomposisiKabupaten } from "../lib/charts";

interface KabupatenStackCardProps {
  data: KomposisiKabupaten[];
  profil: ProfilKlaster[];
  loading: boolean;
  error: string | null;
}

interface LabelProps {
  x?: number | string;
  y?: number | string;
  width?: number | string;
  height?: number | string;
  value?: number | string;
  payload?: Record<string, unknown>;
}

function SegLabel(props: LabelProps & { kunci: string }) {
  const { x = 0, y = 0, width = 0, height = 0, value, kunci, payload } = props;
  const X = Number(x);
  const Y = Number(y);
  const W = Number(width);
  const H = Number(height);
  const payloadDalam = payload?.payload as Record<string, unknown> | undefined;
  const nilai = Number(payload?.[kunci] ?? payloadDalam?.[kunci] ?? value ?? 0);
  if (nilai <= 0 || W < 18) return null;
  return (
    <text
      x={X + W / 2}
      y={Y + H / 2}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={11}
      fill="white"
    >
      {formatAngkaId(nilai)}
    </text>
  );
}

const KLASTER_KEYS = ["Klaster 0", "Klaster 1", "Klaster 2", "Klaster 3"] as const;

export default function KabupatenStackCard({
  data,
  profil,
  loading,
  error,
}: KabupatenStackCardProps) {
  const rows = seriKomposisiKabupaten(data);
  const namaKlaster = [...profil]
    .sort((a, b) => a.nomor_cluster - b.nomor_cluster)
    .map((item) => item.nama_cluster);
  const ringkasan = rows
    .map(
      (row) =>
        `${row.nama}: ${KLASTER_KEYS.map((key) => row[key]).join("/")}`,
    )
    .join("; ");
  const tinggi = Math.max(190, rows.length * 38 + 56);

  return (
    <section
      aria-label="Komposisi klaster kecamatan menurut kabupaten/kota"
      className="rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">
        Komposisi Klaster Kecamatan Menurut Kabupaten/Kota
      </h2>

      {error && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" aria-hidden="true">
        {namaKlaster.map((nama, i) => (
          <span key={nama} className="inline-flex items-center gap-1.5 text-sm text-hijauTua">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: WARNA_KLASTER[i] }}
            />
            {nama}
          </span>
        ))}
      </div>

      {loading && data.length === 0 ? (
        <p className="py-10 text-center text-hijauMenengah">Memuat grafik…</p>
      ) : rows.length === 0 ? (
        <p className="py-10 text-center text-hijauMenengah">
          Tidak ada data pada filter ini
        </p>
      ) : (
        <div
          role="img"
          aria-label={`Grafik batang bertumpuk jumlah kecamatan per klaster menurut kabupaten/kota. ${ringkasan}`}
          className="mt-2"
        >
          <ResponsiveContainer width="100%" height={tinggi}>
            <BarChart data={rows} layout="vertical" margin={{ left: 4, right: 12, top: 8, bottom: 0 }}>
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
              <YAxis type="category" dataKey="nama" width={120} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value) => formatAngkaId(Number(value))} />
              {KLASTER_KEYS.map((key, i) => (
                <Bar
                  key={key}
                  dataKey={key}
                  stackId="total"
                  fill={WARNA_KLASTER[i]}
                >
                  <LabelList
                    dataKey={key}
                    content={(props: LabelProps) => (
                      <SegLabel {...props} kunci={key} />
                    )}
                  />
                  {rows.map((row) => (
                    <Cell key={row.nama} />
                  ))}
                </Bar>
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

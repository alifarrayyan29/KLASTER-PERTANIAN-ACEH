import { Cell, Pie, PieChart, ResponsiveContainer } from "recharts";

import type { SubsektorDominan } from "../api";
import ErrorBox from "./ErrorBox";
import { WARNA_SUBSEKTOR } from "../constants";
import { formatAngkaId, formatPersenId } from "../lib/format";
import {
  labelDonatTampil,
  ringkasanDominan,
  warnaTeksBerkontras,
} from "../lib/charts";

interface DominantDonutCardProps {
  data: SubsektorDominan[];
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

interface LabelProps {
  cx?: number;
  cy?: number;
  midAngle?: number;
  outerRadius?: number;
  payload?: SubsektorDominan;
  percent?: number;
}

function DonutLabel(props: LabelProps) {
  const { cx = 0, cy = 0, midAngle = 0, outerRadius = 0, payload, percent } = props;
  const persen = payload?.persen ?? (percent !== undefined ? percent * 100 : 0);
  if (!labelDonatTampil(persen)) return null;
  const radius = Math.max(0, outerRadius - 18);
  const x = cx + radius * Math.cos((-midAngle * Math.PI) / 180);
  const y = cy + radius * Math.sin((-midAngle * Math.PI) / 180);
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={12} fontWeight={700} fill={warnaTeksBerkontras(payload ? WARNA_SUBSEKTOR[payload.subsektor] : WARNA_SUBSEKTOR["Perkebunan"])}>
      {formatPersenId(persen)}
    </text>
  );
}

export default function DominantDonutCard({ data, loading, error, onRetry }: DominantDonutCardProps) {
  const total = data.reduce((sum, item) => sum + item.jumlah_kecamatan, 0);

  return (
    <section
      aria-label="Subsektor yang paling dominan"
      className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">Subsektor yang paling dominan</h2>

      {error && <ErrorBox message={error} onRetry={onRetry} className="mt-3" />}

      {loading && data.length === 0 ? (
        <p className="py-10 text-center text-hijauMenengah">Memuat grafik…</p>
      ) : total === 0 ? (
        <p className="py-10 text-center text-hijauMenengah">Tidak ada data pada filter ini</p>
      ) : (
        <div className="mt-2 grid items-center gap-3 sm:grid-cols-[55%_45%]">
          <div
            role="img"
            aria-label={`Donat persentase kecamatan menurut subsektor dominan. ${ringkasanDominan(data)}`}
            className="relative"
          >
            <ResponsiveContainer width="100%" height={230}>
              <PieChart margin={{ top: 12, right: 12, bottom: 12, left: 12 }}>
                <Pie
                  data={data}
                  dataKey="jumlah_kecamatan"
                  nameKey="subsektor"
                  innerRadius={58}
                  outerRadius={88}
                  paddingAngle={1.5}
                  label={(props: LabelProps) => <DonutLabel {...props} />}
                  labelLine={false}
                  isAnimationActive={false}
                >
                  {data.map((item) => (
                    <Cell key={item.subsektor} fill={WARNA_SUBSEKTOR[item.subsektor]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center" aria-hidden="true">
              <span className="text-2xl font-extrabold text-hijauTua">{formatAngkaId(total)}</span>
              <span className="text-xs text-hijauMenengah">kecamatan</span>
            </div>
          </div>

          <ul className="space-y-2" aria-label="Legenda subsektor dominan">
            {data.map((item) => (
              <li key={item.subsektor} className="flex items-center gap-2 text-sm text-hijauTua">
                <span
                  className="h-3 w-3 shrink-0 rounded-sm"
                  style={{ backgroundColor: WARNA_SUBSEKTOR[item.subsektor] }}
                  aria-hidden="true"
                />
                <span className="flex-1">{item.subsektor}</span>
                <span className="font-semibold">
                  {formatAngkaId(item.jumlah_kecamatan)} ({formatPersenId(item.persen)})
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

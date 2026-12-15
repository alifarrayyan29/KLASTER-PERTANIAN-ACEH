import { formatPersenId } from "./format";

export interface BagianTemuan {
  teks: string;
  sorot: boolean;
}

/**
 * Pecah kalimat temuan menjadi bagian yang disorot ("Klaster N" dan
 * persen rata-rata klaster satu desimal) dan bagian biasa.
 */
export function bagianTemuan(
  teks: string,
  klaster: number | null,
  rataRataKlaster: number | null | undefined,
): BagianTemuan[] {
  if (klaster === null || rataRataKlaster === null || rataRataKlaster === undefined) {
    return [{ teks, sorot: false }];
  }
  const pola = new RegExp(
    `(Klaster ${klaster}\\b|${formatPersenId(rataRataKlaster, 1).replace("%", "\\%")})`,
    "g",
  );
  const bagian: BagianTemuan[] = [];
  let terakhir = 0;
  for (const match of teks.matchAll(pola)) {
    const index = match.index ?? 0;
    if (index > terakhir) {
      bagian.push({ teks: teks.slice(terakhir, index), sorot: false });
    }
    bagian.push({ teks: match[0], sorot: true });
    terakhir = index + match[0].length;
  }
  if (terakhir < teks.length) {
    bagian.push({ teks: teks.slice(terakhir), sorot: false });
  }
  return bagian.length > 0 ? bagian : [{ teks, sorot: false }];
}

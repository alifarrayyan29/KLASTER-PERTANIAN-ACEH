/**
 * Satu berkas konstanta visual peta: warna klaster dan konstanta radius.
 * Warna di sini adalah satu-satunya sumber nilai hex klaster di frontend.
 */
export const WARNA_KLASTER: Record<number, string> = {
  0: "#2196F3",
  1: "#FF9800",
  2: "#2E9D3A",
  3: "#E53935",
};

export const WARNA_KLASTER_DEFAULT = "#607D8B";

/** Radius CircleMarker (px): minimum, maksimum, dan skala terhadap akar total usaha. */
export const RADIUS_MINIMUM_TITIK = 4;
export const RADIUS_MAKSIMUM_TITIK = 14;
export const SKALA_RADIUS_TITIK = 0.09;

import {
  RADIUS_MAKSIMUM_TITIK,
  RADIUS_MINIMUM_TITIK,
  SKALA_RADIUS_TITIK,
  WARNA_KLASTER,
  WARNA_KLASTER_DEFAULT,
} from "../constants";

/** Radius titik sebanding dengan akar total usaha, dibatasi min/maks. */
export function radiusTitik(totalUsaha: number): number {
  if (!Number.isFinite(totalUsaha) || totalUsaha <= 0) {
    return RADIUS_MINIMUM_TITIK;
  }
  const radius = Math.sqrt(totalUsaha) * SKALA_RADIUS_TITIK;
  return Math.min(
    RADIUS_MAKSIMUM_TITIK,
    Math.max(RADIUS_MINIMUM_TITIK, radius),
  );
}

export function warnaKlaster(klaster: number | null | undefined): string {
  if (klaster === null || klaster === undefined) return WARNA_KLASTER_DEFAULT;
  return WARNA_KLASTER[klaster] ?? WARNA_KLASTER_DEFAULT;
}

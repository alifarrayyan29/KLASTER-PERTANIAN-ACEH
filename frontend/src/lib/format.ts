/** Utilitas format angka id-ID: titik untuk ribuan, koma untuk desimal. */

export function formatAngkaId(nilai: number): string {
  return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 }).format(
    nilai,
  );
}

export function formatDesimalId(nilai: number, desimal = 2): string {
  return new Intl.NumberFormat("id-ID", {
    minimumFractionDigits: desimal,
    maximumFractionDigits: desimal,
  }).format(nilai);
}

export function formatPersenId(nilai: number, desimal = 2): string {
  return `${formatDesimalId(nilai, desimal)}%`;
}

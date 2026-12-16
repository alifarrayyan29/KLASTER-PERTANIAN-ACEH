/**
 * Satu sumber alamat API untuk klien publik dan klien admin.
 * Nilai dibaca dari VITE_API_BASE_URL (bawaan pengembangan lokal).
 */
export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

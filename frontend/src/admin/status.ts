const LABEL_STATUS: Record<string, string> = {
  draft: "Draf",
  berjalan: "Berjalan",
  selesai: "Selesai",
  gagal: "Gagal",
  terbit: "Terbit",
};

export function labelStatus(status: string): string {
  return LABEL_STATUS[status] ?? status;
}

export function kelasStatus(status: string): string {
  switch (status) {
    case "berjalan":
      return "bg-blue-100 text-blue-900";
    case "selesai":
      return "bg-emerald-100 text-emerald-900";
    case "terbit":
      return "bg-hijauTua text-emas";
    case "gagal":
      return "bg-red-100 text-red-900";
    default:
      return "bg-beige text-hijauTua";
  }
}

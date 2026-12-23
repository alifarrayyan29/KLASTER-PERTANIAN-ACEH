import { Link } from "react-router-dom";

import { config } from "../config";

interface FooterProps {
  jumlahCluster: number | null;
  namaPenyusun: string;
}

export default function Footer({ jumlahCluster, namaPenyusun }: FooterProps) {
  return (
    <footer className="mt-2 border-t border-hijauMenengah/20 bg-white/70">
      <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 text-sm text-hijauMenengah sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <div className="space-y-1">
          <p>{config.portalAtribusi}</p>
          <p>
            Sumber: BPS, Sensus Pertanian 2023 | Analisis: CLR + PCA + K-Means
            (k = {jumlahCluster ?? "…"}) | Disusun oleh {namaPenyusun}
          </p>
        </div>
        <Link
          to="/admin"
          className="shrink-0 font-semibold text-hijauMenengah underline-offset-2 hover:text-hijauTua hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
        >
          Admin
        </Link>
      </div>
    </footer>
  );
}

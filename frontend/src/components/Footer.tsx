interface FooterProps {
  jumlahCluster: number | null;
  namaPenyusun: string;
}

export default function Footer({ jumlahCluster, namaPenyusun }: FooterProps) {
  return (
    <footer className="pb-2 pt-1 text-center text-sm text-hijauMenengah">
      Sumber: BPS, Sensus Pertanian 2023 | Analisis: CLR + PCA + K-Means (k ={" "}
      {jumlahCluster ?? "…"}) | Disusun oleh {namaPenyusun}
    </footer>
  );
}

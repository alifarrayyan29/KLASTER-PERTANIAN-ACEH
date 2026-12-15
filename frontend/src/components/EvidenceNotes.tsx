export default function EvidenceNotes() {
  return (
    <section
      aria-label="Catatan metode dan keterbatasan"
      className="rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">
        Catatan Metode dan Keterbatasan
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-hijauTua">
        <li>
          Struktur klaster tergolong <strong>lemah sampai sedang</strong> —
          karakter-karakter ini adalah ringkasan pola, bukan batas wilayah yang
          tegas.
        </li>
        <li>
          Data indikator berasal dari <strong>Sensus Pertanian 2023</strong>,
          sedangkan batas wilayah yang dipetakan adalah edisi{" "}
          <strong>Juni 2026</strong> (disederhanakan).
        </li>
        <li>
          Nama klaster adalah <strong>usulan penamaan</strong> untuk
          memudahkan pembacaan hasil analisis, bukan label resmi BPS.
        </li>
      </ul>
    </section>
  );
}

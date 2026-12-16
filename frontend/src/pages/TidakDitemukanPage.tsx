import { Link } from "react-router-dom";

export default function TidakDitemukanPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col items-center px-4 py-20 text-center">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-hijauMenengah">
        404
      </p>
      <h1 className="mt-2 text-3xl font-extrabold text-hijauTua">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-3 text-hijauMenengah">
        Alamat yang Anda buka tidak tersedia atau telah dipindahkan.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center rounded-lg bg-hijauTua px-5 py-2.5 font-bold text-white shadow transition hover:bg-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
      >
        Kembali ke beranda
      </Link>
    </main>
  );
}

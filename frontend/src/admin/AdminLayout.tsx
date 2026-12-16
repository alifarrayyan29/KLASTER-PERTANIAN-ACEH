import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { akhiriSesi } from "./sesi";

function kelasNav({ isActive }: { isActive: boolean }): string {
  return [
    "rounded-lg px-3 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emas",
    isActive
      ? "bg-white text-hijauTua shadow-sm"
      : "text-white/90 hover:bg-white/10 hover:text-white",
  ].join(" ");
}

/** Kerangka panel admin dengan navigasi dan tombol Keluar di semua halaman. */
export default function AdminLayout() {
  const navigate = useNavigate();

  const keluar = () => {
    akhiriSesi("keluar");
    navigate("/admin/masuk", {
      replace: true,
      state: {
        pesan: "Anda telah keluar dari halaman admin. Sesi dan token telah dihapus.",
      },
    });
  };

  return (
    <div className="flex min-h-screen flex-col bg-latarPucat font-sans text-hijauTua">
      <header className="bg-hijauTua text-white shadow-md">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-4 lg:px-8">
          <Link
            to="/admin"
            className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-emas bg-hijauMenengah/40 text-sm font-extrabold text-emas"
              aria-hidden="true"
            >
              A
            </span>
            <span className="text-lg font-extrabold leading-tight sm:text-xl">
              Panel Admin
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Navigasi admin" className="flex flex-wrap items-center gap-2">
              <NavLink to="/admin" end className={kelasNav}>
                Ringkasan
              </NavLink>
              <NavLink to="/admin/impor" className={kelasNav}>
                Impor Data
              </NavLink>
              <NavLink to="/admin/klaster" className={kelasNav}>
                Klaster
              </NavLink>
            </nav>
            <button
              type="button"
              onClick={keluar}
              className="rounded-lg border-2 border-emas px-3 py-1.5 text-sm font-bold text-emas transition hover:bg-emas hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Keluar
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1200px] flex-1 space-y-5 px-4 py-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

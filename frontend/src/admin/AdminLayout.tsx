import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";

import { config } from "../config";
import { WARNA_EMAS_AKSEN } from "./../constants";
import { akhiriSesi } from "./sesi";

function kelasNav({ isActive }: { isActive: boolean }): string {
  return [
    "flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emas",
    isActive
      ? "bg-white text-hijauTua shadow-sm"
      : "text-white/85 hover:bg-white/10 hover:text-white",
  ].join(" ");
}

function IkonNav({ jenis }: { jenis: "ringkasan" | "impor" | "klaster" }) {
  const props = {
    viewBox: "0 0 24 24",
    className: "h-4 w-4 shrink-0",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "2",
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (jenis === "ringkasan") {
    return (
      <svg {...props}>
        <rect x="3" y="3" width="7" height="9" rx="1.5" />
        <rect x="14" y="3" width="7" height="5" rx="1.5" />
        <rect x="14" y="12" width="7" height="9" rx="1.5" />
        <rect x="3" y="16" width="7" height="5" rx="1.5" />
      </svg>
    );
  }
  if (jenis === "impor") {
    return (
      <svg {...props}>
        <path d="M12 3v12" />
        <path d="m7 8 5-5 5 5" />
        <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <circle cx="8" cy="8" r="3" />
      <circle cx="17" cy="9" r="2.5" />
      <circle cx="12" cy="17" r="3" />
      <path d="M10.5 9.5 14.5 9" />
      <path d="M9.5 10.5 11 14" />
    </svg>
  );
}

/** Kerangka panel admin modern: sidebar navigasi, header utilitas, dan konten. */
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
    <div className="flex min-h-screen flex-col bg-latarPucat font-sans text-hijauTua lg:flex-row">
      <aside className="flex flex-col justify-between bg-gradient-to-b from-hijauTua to-hijauGelap text-white shadow-lg lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 lg:flex-1 lg:flex-col lg:items-stretch lg:justify-between lg:p-5">
          <div>
            <div className="flex items-center justify-between gap-3">
              <Link
                to="/admin"
                className="flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
              >
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-emas bg-hijauMenengah/50 shadow-sm"
                  aria-hidden="true"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke={WARNA_EMAS_AKSEN}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 21V11" />
                    <path d="M12 11C12 7 9 5 5 5C5 9 8 11 12 11Z" />
                    <path d="M12 9C12 5 15 3 19 3C19 7 16 9 12 9Z" />
                  </svg>
                </span>
                <div>
                  <span className="block text-base font-extrabold leading-tight">
                    Panel Admin
                  </span>
                  <span className="hidden text-[11px] font-medium text-white/70 lg:block">
                    {config.appTitle}
                  </span>
                </div>
              </Link>
            </div>

            <nav
              aria-label="Navigasi admin"
              className="mt-3 flex flex-wrap items-center gap-1.5 lg:mt-8 lg:flex-col lg:items-stretch lg:gap-1.5"
            >
              <p className="hidden px-2 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emas/90 lg:block">
                Menu Pengelolaan
              </p>
              <NavLink to="/admin" end className={kelasNav}>
                <IkonNav jenis="ringkasan" />
                <span>Ringkasan</span>
              </NavLink>
              <NavLink to="/admin/impor" className={kelasNav}>
                <IkonNav jenis="impor" />
                <span>Impor Data</span>
              </NavLink>
              <NavLink to="/admin/klaster" className={kelasNav}>
                <IkonNav jenis="klaster" />
                <span>Klaster</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2 lg:flex-col lg:items-stretch lg:border-t lg:border-white/10 lg:pt-4">
            <div className="hidden rounded-2xl bg-white/10 p-3.5 lg:block">
              <p className="text-[11px] font-bold uppercase tracking-wider text-emas">
                Sesi Terlindungi
              </p>
              <p className="mt-1 text-xs text-white/80">
                Token JWT aktif selama 15 menit pada sesi browser ini.
              </p>
            </div>
            <Link
              to="/layanan/pertanian"
              className="hidden items-center justify-center gap-2 rounded-xl border border-white/25 px-3 py-2 text-xs font-bold text-white/90 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-emas lg:flex"
            >
              Lihat Dashboard Publik →
            </Link>
            <button
              type="button"
              onClick={keluar}
              className="rounded-xl border-2 border-emas/90 px-3.5 py-2 text-sm font-bold text-emas transition hover:bg-emas hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-white lg:w-full"
            >
              Keluar
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="hidden border-b border-hijauMenengah/15 bg-white/85 px-6 py-3 backdrop-blur-sm lg:flex lg:items-center lg:justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold text-hijauMenengah">
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
            <span>Workspace Pengelola Data &amp; Model Klaster</span>
          </div>
          <div className="flex items-center gap-4 text-xs font-bold text-hijauMenengah">
            <Link
              to="/"
              className="hover:text-hijauTua hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Beranda Portal
            </Link>
            <span className="text-hijauMenengah/40">|</span>
            <span>{config.namaPenyusun}</span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1240px] flex-1 space-y-6 px-4 py-6 lg:px-8 lg:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { config } from "../config";
import { WARNA_EMAS_AKSEN } from "../constants";

function kelasNav({ isActive }: { isActive: boolean }): string {
  return [
    "rounded-lg px-3 py-2 text-sm font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emas",
    isActive
      ? "bg-white text-hijauTua shadow-sm"
      : "text-white/90 hover:bg-white/10 hover:text-white",
  ].join(" ");
}

/** Kerangka portal: header, navigasi, konten (Outlet), dan footer. */
export default function PortalLayout() {
  const { pathname } = useLocation();
  // Dashboard memiliki footer sendiri yang sudah memuat atribusi portal.
  const footerHalamanSendiri = pathname === "/layanan/pertanian";
  return (
    <div className="flex min-h-screen flex-col bg-latarPucat font-sans text-hijauTua">
      <header className="bg-hijauTua text-white shadow-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 lg:px-8">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-emas"
          >
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-emas bg-hijauMenengah/40"
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke={WARNA_EMAS_AKSEN}
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 21V11" />
                <path d="M12 11C12 7 9 5 5 5C5 9 8 11 12 11Z" />
                <path d="M12 9C12 5 15 3 19 3C19 7 16 9 12 9Z" />
              </svg>
            </span>
            <span className="text-lg font-extrabold leading-tight sm:text-xl">
              {config.portalNama}
            </span>
          </Link>
          <nav aria-label="Navigasi portal" className="flex items-center gap-2">
            <NavLink to="/" end className={kelasNav}>
              Beranda
            </NavLink>
            <NavLink to="/layanan" className={kelasNav}>
              Layanan
            </NavLink>
          </nav>
        </div>
      </header>

      <div className="flex-1">
        <Outlet />
      </div>

      {!footerHalamanSendiri && (
        <footer className="mt-8 border-t border-hijauMenengah/20 bg-white/70">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-4 text-sm text-hijauMenengah sm:flex-row sm:items-center sm:justify-between lg:px-8">
            <div className="space-y-1">
              <p>{config.portalAtribusi}</p>
              <p>Disusun oleh {config.namaPenyusun}</p>
            </div>
            <Link
              to="/admin"
              className="shrink-0 font-semibold text-hijauMenengah underline-offset-2 hover:text-hijauTua hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Admin
            </Link>
          </div>
        </footer>
      )}
    </div>
  );
}

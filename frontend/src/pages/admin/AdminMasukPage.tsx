import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import {
  AdminApiError,
  loginAdmin,
  pesanGalatAdmin,
} from "../../admin/api";
import { pesanUntukMasuk, simpanSesi, useSesiAdmin } from "../../admin/sesi";
import { config } from "../../config";
import {
  WARNA_EMAS_AKSEN,
  WARNA_KLASTER,
  WARNA_TEKS_TERANG,
} from "../../constants";

interface StateLokasi {
  pesan?: string;
}

export default function AdminMasukPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const token = useSesiAdmin();
  const state = location.state as StateLokasi | null;

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [tampilSandi, setTampilSandi] = useState(false);
  const [sedangMasuk, setSedangMasuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const pesanAwal = state?.pesan ?? (token ? null : pesanUntukMasuk());

  if (token) {
    return <Navigate to="/admin" replace />;
  }

  const kirim = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setGalat(null);
    if (!username.trim() || !password) {
      setGalat("Isi username dan kata sandi terlebih dahulu.");
      return;
    }
    setSedangMasuk(true);
    try {
      const hasil = await loginAdmin(username.trim(), password);
      const tokenBaru = hasil.access_token ?? hasil.token;
      if (!tokenBaru) {
        setGalat("Respons masuk tidak memuat token. Coba lagi.");
        return;
      }
      simpanSesi(tokenBaru, hasil.expires_in);
      setPassword("");
      navigate("/admin", { replace: true });
    } catch (error) {
      setPassword("");
      if (error instanceof AdminApiError && error.status === 401) {
        setGalat("Username atau kata sandi salah.");
      } else if (error instanceof AdminApiError && error.status === 429) {
        setGalat("Terlalu banyak percobaan, coba lagi beberapa menit.");
      } else {
        setGalat(pesanGalatAdmin(error));
      }
    } finally {
      setSedangMasuk(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-latarPucat px-4 py-10 font-sans text-hijauTua">
      <main className="mx-auto w-full max-w-4xl">
        <div className="grid overflow-hidden rounded-3xl border border-hijauMenengah/15 bg-white shadow-xl lg:grid-cols-[1fr_1.05fr]">
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-hijauTua via-hijauTengah to-hijauMenengah p-8 text-white lg:flex">
            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 rounded-full border border-emas/40 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-emas">
                <span className="h-2 w-2 rounded-full bg-emas" aria-hidden="true" />
                Akses Terbatas
              </div>
              <h2 className="mt-5 text-2xl font-extrabold leading-snug">
                Pusat Kendali Data &amp; Klaster Pertanian
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-white/85">
                {config.appTitle} — kelola data sensus tahun baru, jalankan
                pelatihan K-Means di server, dan terbitkan hasil tervalidasi ke
                dashboard publik.
              </p>
            </div>

            <div className="relative z-10 my-6 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <div className="flex items-center justify-between text-xs font-bold text-emas">
                <span>Alur Kerja Aman</span>
                <span>Draft → Selesai → Terbit</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-white/90">
                <li className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: WARNA_KLASTER[0] }}
                  />
                  <span>Pratinjau &amp; validasi CSV sebelum komit DB</span>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: WARNA_KLASTER[1] }}
                  />
                  <span>Eksekusi CLR + PCA + K-Means deterministik</span>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: WARNA_KLASTER[2] }}
                  />
                  <span>Tinjau profil &amp; publikasikan secara terkontrol</span>
                </li>
              </ul>
            </div>

            <p className="relative z-10 text-xs text-white/75">
              Keamanan: sandi ter-hash Argon2id • token sesi 15 menit • audit log
            </p>

            <svg
              viewBox="0 0 200 200"
              className="pointer-events-none absolute -bottom-12 -right-12 h-52 w-52 opacity-15"
              aria-hidden="true"
            >
              <circle cx="100" cy="100" r="85" fill="none" stroke={WARNA_EMAS_AKSEN} strokeWidth="2" />
              <circle cx="100" cy="100" r="55" fill="none" stroke={WARNA_TEKS_TERANG} strokeWidth="1.5" strokeDasharray="6 6" />
            </svg>
          </aside>

          <section className="p-6 sm:p-9">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
              Panel Admin
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-hijauTua sm:text-3xl">
              Masuk Admin
            </h1>
            <p className="mt-1.5 text-sm text-hijauMenengah">
              {config.appTitle}
            </p>

            {pesanAwal && !galat && (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
              >
                {pesanAwal}
              </p>
            )}

            <form onSubmit={kirim} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-username"
                  className="block text-sm font-bold text-hijauTua"
                >
                  Username
                </label>
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Masukkan username admin"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={sedangMasuk}
                  className="mt-1.5 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3.5 py-2.5 text-hijauTua transition focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="admin-password"
                    className="block text-sm font-bold text-hijauTua"
                  >
                    Kata sandi
                  </label>
                  <button
                    type="button"
                    onClick={() => setTampilSandi((v) => !v)}
                    className="text-xs font-bold text-hijauMenengah hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
                  >
                    {tampilSandi ? "Sembunyikan" : "Tampilkan"}
                  </button>
                </div>
                <input
                  id="admin-password"
                  name="password"
                  type={tampilSandi ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Masukkan kata sandi"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={sedangMasuk}
                  className="mt-1.5 w-full rounded-xl border-2 border-hijauMenengah/30 bg-white px-3.5 py-2.5 text-hijauTua transition focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
                />
              </div>

              {galat && (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  {galat}
                </p>
              )}

              <button
                type="submit"
                disabled={sedangMasuk}
                className="w-full rounded-xl bg-hijauTua px-4 py-3 font-bold text-white shadow-sm transition hover:bg-hijauMenengah disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                {sedangMasuk ? "Memproses…" : "Masuk"}
              </button>
            </form>

            <p className="mt-6 border-t border-hijauMenengah/10 pt-4 text-center text-sm">
              <Link
                to="/"
                className="font-bold text-hijauMenengah underline hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
              >
                Kembali ke portal
              </Link>
            </p>
          </section>
        </div>
      </main>
    </div>
  );
}

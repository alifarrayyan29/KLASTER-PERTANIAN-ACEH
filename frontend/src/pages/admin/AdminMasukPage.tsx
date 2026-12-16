import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import {
  AdminApiError,
  loginAdmin,
  pesanGalatAdmin,
} from "../../admin/api";
import { pesanUntukMasuk, simpanSesi, useSesiAdmin } from "../../admin/sesi";
import { config } from "../../config";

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
    <div className="flex min-h-screen flex-col bg-latarPucat font-sans text-hijauTua">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <section className="rounded-3xl bg-white p-6 shadow-md sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-hijauMenengah">
            Panel Admin
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-hijauTua">
            Masuk Admin
          </h1>
          <p className="mt-2 text-sm text-hijauMenengah">
            {config.appTitle}
          </p>

          {pesanAwal && !galat && (
            <p
              role="alert"
              className="mt-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900"
            >
              {pesanAwal}
            </p>
          )}

          <form onSubmit={kirim} className="mt-5 space-y-4" noValidate>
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
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                disabled={sedangMasuk}
                className="mt-1 w-full rounded-lg border-2 border-hijauMenengah/40 bg-white px-3 py-2 text-hijauTua focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
              />
            </div>
            <div>
              <label
                htmlFor="admin-password"
                className="block text-sm font-bold text-hijauTua"
              >
                Kata sandi
              </label>
              <input
                id="admin-password"
                name="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={sedangMasuk}
                className="mt-1 w-full rounded-lg border-2 border-hijauMenengah/40 bg-white px-3 py-2 text-hijauTua focus:border-hijauMenengah focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah disabled:bg-latarPucat"
              />
            </div>

            {galat && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
              >
                {galat}
              </p>
            )}

            <button
              type="submit"
              disabled={sedangMasuk}
              className="w-full rounded-lg bg-hijauTua px-4 py-2.5 font-bold text-white shadow-sm transition hover:bg-hijauMenengah disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              {sedangMasuk ? "Memproses…" : "Masuk"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm">
            <Link
              to="/"
              className="font-bold text-hijauMenengah underline hover:text-hijauTua focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              Kembali ke portal
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}

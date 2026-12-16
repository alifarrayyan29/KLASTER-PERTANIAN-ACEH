import { Navigate } from "react-router-dom";

import AdminLayout from "./AdminLayout";
import { pesanUntukMasuk, useSesiAdmin } from "./sesi";

/**
 * Penjaga seluruh rute /admin/* kecuali /admin/masuk.
 * Tanpa token atau token kedaluwarsa, pengguna dialihkan ke halaman masuk
 * dengan pesan yang menjelaskan alasannya.
 */
export default function RuteAdmin() {
  const token = useSesiAdmin();

  if (!token) {
    return (
      <Navigate
        to="/admin/masuk"
        replace
        state={{ pesan: pesanUntukMasuk() }}
      />
    );
  }

  return <AdminLayout />;
}

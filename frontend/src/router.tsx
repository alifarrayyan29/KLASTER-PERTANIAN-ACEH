import type { RouteObject } from "react-router-dom";

import RuteAdmin from "./admin/RuteAdmin";
import PortalLayout from "./layouts/PortalLayout";
import BerandaPage from "./pages/BerandaPage";
import DaftarLayananPage from "./pages/DaftarLayananPage";
import DashboardPertanianPage from "./pages/DashboardPertanianPage";
import PanduanPage from "./pages/PanduanPage";
import TidakDitemukanPage from "./pages/TidakDitemukanPage";
import AdminImporPage from "./pages/admin/AdminImporPage";
import AdminKlasterDetailPage from "./pages/admin/AdminKlasterDetailPage";
import AdminKlasterPage from "./pages/admin/AdminKlasterPage";
import AdminMasukPage from "./pages/admin/AdminMasukPage";
import AdminRingkasanPage from "./pages/admin/AdminRingkasanPage";

export const routes: RouteObject[] = [
  {
    element: <PortalLayout />,
    children: [
      { path: "/", element: <BerandaPage /> },
      { path: "/layanan", element: <DaftarLayananPage /> },
      { path: "/layanan/pertanian", element: <DashboardPertanianPage /> },
      { path: "/panduan", element: <PanduanPage /> },
      { path: "*", element: <TidakDitemukanPage /> },
    ],
  },
  {
    path: "/admin/masuk",
    element: <AdminMasukPage />,
  },
  {
    path: "/admin",
    element: <RuteAdmin />,
    children: [
      { index: true, element: <AdminRingkasanPage /> },
      { path: "impor", element: <AdminImporPage /> },
      { path: "klaster", element: <AdminKlasterPage /> },
      { path: "klaster/:idProses", element: <AdminKlasterDetailPage /> },
    ],
  },
];

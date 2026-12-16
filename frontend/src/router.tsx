import type { RouteObject } from "react-router-dom";

import PortalLayout from "./layouts/PortalLayout";
import BerandaPage from "./pages/BerandaPage";
import DaftarLayananPage from "./pages/DaftarLayananPage";
import DashboardPertanianPage from "./pages/DashboardPertanianPage";
import TidakDitemukanPage from "./pages/TidakDitemukanPage";

export const routes: RouteObject[] = [
  {
    element: <PortalLayout />,
    children: [
      { path: "/", element: <BerandaPage /> },
      { path: "/layanan", element: <DaftarLayananPage /> },
      { path: "/layanan/pertanian", element: <DashboardPertanianPage /> },
      { path: "*", element: <TidakDitemukanPage /> },
    ],
  },
];

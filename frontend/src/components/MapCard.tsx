import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

import type {
  BatasFeatureCollection,
  ProfilKlaster,
  TitikKecamatan,
} from "../api";
import { config } from "../config";
import {
  KETEBALAN_GARIS_LATAR_BATAS,
  WARNA_GARIS_LATAR_BATAS,
  WARNA_ISI_LATAR_BATAS,
} from "../constants";
import { formatAngkaId, formatPersenId } from "../lib/format";
import { radiusTitik, warnaKlaster } from "../lib/map";
import ClusterList from "./ClusterList";
import ErrorBox from "./ErrorBox";

interface MapCardProps {
  batas: BatasFeatureCollection | null;
  points: TitikKecamatan[];
  profil: ProfilKlaster[];
  selectedKlaster: string;
  selectedKode?: string;
  onSelectKlaster: (nomorCluster: number) => void;
  onSelectPoint: (point: TitikKecamatan) => void;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

const PUSAT_ACEH: [number, number] = [4.6, 96.8];

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export default function MapCard({
  batas,
  points,
  profil,
  selectedKlaster,
  selectedKode,
  onSelectKlaster,
  onSelectPoint,
  loading,
  error,
  onRetry,
}: MapCardProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);
  const backgroundRef = useRef<L.GeoJSON | null>(null);
  const namaKlaster = profil
    .map((item) => item.nama_cluster)
    .join("|");

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      attributionControl: true,
    }).setView(PUSAT_ACEH, 7);
    // Pane khusus latar batas, di bawah pane overlay titik (z-index 400).
    map.createPane("latarBatas");
    const paneLatar = map.getPane("latarBatas");
    if (paneLatar) paneLatar.style.zIndex = "350";
    L.control
      .attribution({ prefix: false })
      .addTo(map)
      .addAttribution(config.batasAtribusi);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
      backgroundRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !batas) return;
    if (backgroundRef.current) {
      map.removeLayer(backgroundRef.current);
      backgroundRef.current = null;
    }
    const layer = L.geoJSON(batas as never, {
      pane: "latarBatas",
      interactive: false,
      style: {
        color: WARNA_GARIS_LATAR_BATAS,
        weight: KETEBALAN_GARIS_LATAR_BATAS,
        fillColor: WARNA_ISI_LATAR_BATAS,
        fillOpacity: 1,
      },
    });
    layer.addTo(map);
    backgroundRef.current = layer;
  }, [batas]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const profilByNomor = new Map(
      profil.map((item) => [item.nomor_cluster, item]),
    );
    const latlngs: L.LatLng[] = [];
    for (const point of points) {
      if (point.latitude === null || point.longitude === null) continue;
      const latlng = L.latLng(point.latitude, point.longitude);
      latlngs.push(latlng);
      const marker = L.circleMarker(latlng, {
        radius: radiusTitik(point.total_usaha),
        color: "white",
        weight: 1,
        fillColor: warnaKlaster(point.klaster),
        fillOpacity: 0.78,
      });
      const infoKlaster =
        point.klaster !== null ? profilByNomor.get(point.klaster) : undefined;
      const namaKlasterPoint =
        point.klaster !== null
          ? (infoKlaster?.nama_cluster ?? `Klaster ${point.klaster}`)
          : "Tanpa klaster";
      const deskripsiKlaster =
        infoKlaster?.deskripsi?.trim() || "Deskripsi klaster belum tersedia.";
      const nomorKlaster =
        point.klaster !== null ? `Klaster ${point.klaster}` : "Tanpa klaster";
      marker.bindTooltip(
        `<strong>${escapeHtml(point.nama)}</strong><br>${escapeHtml(point.kabupaten ?? "")}<br>${escapeHtml(namaKlasterPoint)}`,
      );
      marker.bindPopup(
        [
          "<div>",
          `<strong>${escapeHtml(point.nama)}</strong>`,
          point.kabupaten
            ? `<div>Kabupaten ${escapeHtml(point.kabupaten)}</div>`
            : "",
          `<div>${escapeHtml(nomorKlaster)} — ${escapeHtml(namaKlasterPoint)}</div>`,
          `<div>${escapeHtml(deskripsiKlaster)}</div>`,
          `<div>Total usaha: ${escapeHtml(formatAngkaId(point.total_usaha))}</div>`,
          `<div>Gurem pangan: ${escapeHtml(
            formatPersenId(point.persen_gurem_pangan, 2),
          )} (${escapeHtml(point.kategori_gurem)})</div>`,
          "</div>",
        ].join(""),
        { maxWidth: 280 },
      );
      marker.on("click", () => onSelectPoint(point));
      marker.addTo(layer);
      if (selectedKode && selectedKode === point.kode) {
        marker.openPopup();
      }
    }

    if (latlngs.length > 1) {
      map.fitBounds(L.latLngBounds(latlngs), { padding: [24, 24] });
    } else if (latlngs.length === 1) {
      map.setView(latlngs[0], 11);
    } else {
      map.setView(PUSAT_ACEH, 7);
    }
    // namaKlaster adalah penanda perubahan nama (tooltip) dari profil.
    void namaKlaster;
  }, [points, profil, namaKlaster, onSelectPoint, selectedKode]);

  return (
    <section
      aria-label="Peta kecamatan"
      className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <h2 className="text-lg font-bold text-hijauTua">
        Peta kecamatan: warna = klaster, ukuran = usaha
      </h2>
      <p className="text-sm text-hijauMenengah">Klik titik untuk memfilter</p>

      {error && <ErrorBox message={error} onRetry={onRetry} className="mt-3" />}

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <div className="relative min-w-0 overflow-hidden rounded-xl bg-latarPucat">
            <div
              ref={mapContainerRef}
              className="z-0 h-[320px] w-full lg:h-[360px]"
              role="img"
              aria-label="Peta titik kecamatan Aceh, warna menunjukkan klaster dan ukuran menunjukkan total usaha"
            />
            {loading && (
              <span className="absolute right-3 top-3 z-[500] rounded-full bg-white/90 px-3 py-1 text-sm text-hijauMenengah shadow">
                Memuat titik…
              </span>
            )}
          </div>

          <div
            className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1"
            aria-label="Legenda klaster"
          >
            <span className="font-semibold text-hijauTua">Klaster</span>
            {profil.map((item) => (
              <span
                key={item.nomor_cluster}
                className="inline-flex items-center gap-1.5 text-sm text-hijauTua"
              >
                <span
                  className="h-3 w-3 rounded-full border border-white shadow"
                  style={{ backgroundColor: warnaKlaster(item.nomor_cluster) }}
                  aria-hidden="true"
                />
                {item.nama_cluster}
              </span>
            ))}
          </div>
        </div>

        <aside aria-label="Empat karakter pertanian">
          <ClusterList
            profil={profil}
            selectedKlaster={selectedKlaster}
            onSelect={onSelectKlaster}
          />
          <p className="mt-2 text-sm text-hijauMenengah">
            {points.length > 0
              ? `${formatAngkaId(points.length)} titik tampil`
              : "Tidak ada titik pada filter ini"}
          </p>
        </aside>
      </div>
    </section>
  );
}

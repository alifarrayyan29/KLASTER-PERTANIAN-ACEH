import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useRef } from "react";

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
  WARNA_TEKS_TERANG,
  WARNA_TITIK_TERPILIH,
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

const PUSAT_ACEH: [number, number] = [4.35, 96.8];

function gayaLencanaGurem(kategori: string): string {
  const k = kategori.toLowerCase();
  if (k === "tinggi") {
    return "background:#FEE2E2;color:#B91C1C;border:1px solid #FECACA";
  }
  if (k === "sedang") {
    return "background:#FEF3C7;color:#B45309;border:1px solid #FDE68A";
  }
  return "background:#DCFCE7;color:#15803D;border:1px solid #BBF7D0";
}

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
  const latlngsRef = useRef<L.LatLng[]>([]);
  const namaKlaster = profil
    .map((item) => item.nama_cluster)
    .join("|");

  const gayaPoligon = useCallback(
    (feature?: { properties?: Record<string, unknown> }): L.PathOptions => {
      const props = feature?.properties ?? {};
      const kode = typeof props.kode === "string" ? props.kode : "";
      const klaster = typeof props.klaster === "number" ? props.klaster : null;
      const pointMatch = points.find((item) => item.kode === kode);
      const aktif = Boolean(pointMatch);
      const dipilih = Boolean(selectedKode && selectedKode === kode);
      const klasterEfektif = pointMatch ? pointMatch.klaster : klaster;

      if (dipilih) {
        return {
          color: WARNA_TITIK_TERPILIH,
          weight: 2.2,
          fillColor: warnaKlaster(klasterEfektif),
          fillOpacity: 0.44,
        };
      }
      if (aktif) {
        return {
          color: WARNA_GARIS_LATAR_BATAS,
          weight: KETEBALAN_GARIS_LATAR_BATAS,
          fillColor: warnaKlaster(klasterEfektif),
          fillOpacity: 0.24,
        };
      }
      return {
        color: WARNA_GARIS_LATAR_BATAS,
        weight: KETEBALAN_GARIS_LATAR_BATAS,
        fillColor: WARNA_ISI_LATAR_BATAS,
        fillOpacity: 0.78,
      };
    },
    [points, selectedKode],
  );

  const pusatkanPeta = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const latlngs = latlngsRef.current;
    if (latlngs.length > 1) {
      map.fitBounds(L.latLngBounds(latlngs), {
        padding: [10, 10],
        maxZoom: 11,
      });
    } else if (latlngs.length === 1) {
      map.setView(latlngs[0], 11);
    } else if (backgroundRef.current) {
      const bounds = backgroundRef.current.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [10, 10] });
        return;
      }
      map.setView(PUSAT_ACEH, 7.25);
    } else {
      map.setView(PUSAT_ACEH, 7.25);
    }
  }, []);

  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;
    const map = L.map(el, {
      attributionControl: false,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 90,
    }).setView(PUSAT_ACEH, 7.25);
    // Pane khusus latar batas, di bawah pane overlay titik (z-index 400).
    map.createPane("latarBatas");
    const paneLatar = map.getPane("latarBatas");
    if (paneLatar) paneLatar.style.zIndex = "350";
    L.control
      .attribution({ prefix: "Leaflet" })
      .addTo(map)
      .addAttribution(config.batasAtribusi);
    let scaleControl: L.Control.Scale | null = null;
    const pastikanSkala = () => {
      const size = map.getSize();
      if (!scaleControl && size.x > 0 && size.y > 0) {
        scaleControl = L.control
          .scale({
            position: "bottomleft",
            imperial: false,
            metric: true,
            maxWidth: 110,
          })
          .addTo(map);
      }
    };
    pastikanSkala();
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        map.invalidateSize({ animate: false });
        pastikanSkala();
      });
      observer.observe(el);
    }

    return () => {
      observer?.disconnect();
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
      style: (feature) => gayaPoligon(feature as { properties?: Record<string, unknown> }),
    });
    layer.addTo(map);
    backgroundRef.current = layer;
    // Gaya awal dipasang saat GeoJSON dimuat; perubahan filter disinkronkan di efek terpisah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batas]);

  useEffect(() => {
    if (!backgroundRef.current) return;
    backgroundRef.current.setStyle((feature) =>
      gayaPoligon(feature as { properties?: Record<string, unknown> }),
    );
  }, [gayaPoligon]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = markersRef.current;
    if (!map || !layer) return;
    layer.clearLayers();

    const profilByNomor = new Map(
      profil.map((item) => [item.nomor_cluster, item]),
    );
    const adaTitikTerpilih = Boolean(
      selectedKode && points.some((item) => item.kode === selectedKode),
    );
    const latlngs: L.LatLng[] = [];
    for (const point of points) {
      if (point.latitude === null || point.longitude === null) continue;
      const latlng = L.latLng(point.latitude, point.longitude);
      latlngs.push(latlng);
      const dipilih = Boolean(selectedKode && selectedKode === point.kode);
      const radiusDasar = radiusTitik(point.total_usaha);
      const warna = warnaKlaster(point.klaster);
      const opacityNormal = adaTitikTerpilih ? 0.68 : 0.95;
      const fillOpacityNormal = adaTitikTerpilih ? 0.42 : 0.82;
      const marker = L.circleMarker(latlng, {
        radius: dipilih ? radiusDasar + 3.5 : radiusDasar,
        color: dipilih ? WARNA_TITIK_TERPILIH : WARNA_TEKS_TERANG,
        weight: dipilih ? 3.25 : 1.5,
        opacity: dipilih ? 1 : opacityNormal,
        fillColor: warna,
        fillOpacity: dipilih ? 1 : fillOpacityNormal,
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
      const gayaGurem = gayaLencanaGurem(point.kategori_gurem);
      const bukaKeBawah = point.latitude >= 5.0;
      marker.bindTooltip(
        [
          `<div style="min-width:176px">`,
          `<div style="height:3px;background:${warna}"></div>`,
          `<div style="padding:8px 10px">`,
          `<div style="font-weight:700;font-size:12.5px;color:#1B4332">${escapeHtml(point.nama)}</div>`,
          point.kabupaten
            ? `<div style="font-size:11px;color:#2D6A4F">${escapeHtml(point.kabupaten)}</div>`
            : "",
          `<div style="margin-top:6px;display:inline-flex;align-items:center;gap:5px;border-radius:999px;background:#E9F0E1;padding:2px 8px;font-size:11px;font-weight:600;color:#1B4332">`,
          `<span style="display:inline-block;width:7px;height:7px;border-radius:999px;background:${warna}"></span>`,
          `<span>${escapeHtml(namaKlasterPoint)}</span>`,
          `</div>`,
          `<div style="margin-top:6px;display:flex;justify-content:space-between;gap:10px;font-size:11px;color:#2D6A4F;border-top:1px solid #E9F0E1;padding-top:5px">`,
          `<span>Usaha: <strong style="color:#1B4332">${escapeHtml(formatAngkaId(point.total_usaha))}</strong></span>`,
          `<span>Gurem: <strong style="color:#1B4332">${escapeHtml(formatPersenId(point.persen_gurem_pangan, 1))}</strong></span>`,
          `</div>`,
          `</div>`,
          `</div>`,
        ].join(""),
        {
          direction: bukaKeBawah ? "bottom" : "top",
          offset: bukaKeBawah ? [0, 8] : [0, -6],
        },
      );
      marker.bindPopup(
        [
          `<div style="min-width:225px">`,
          `<div style="height:4px;background:${warna}"></div>`,
          `<div style="padding:11px 14px 12px">`,
          `<div style="font-size:14px;font-weight:800;color:#1B4332;padding-right:18px">${escapeHtml(point.nama)}</div>`,
          point.kabupaten
            ? `<div style="font-size:11.5px;color:#2D6A4F;margin-top:1px">Kabupaten ${escapeHtml(point.kabupaten)}</div>`
            : "",
          `<div style="margin-top:8px;display:inline-flex;align-items:center;gap:6px;border-radius:999px;background:#E9F0E1;padding:3px 9px;font-size:11.5px;font-weight:700;color:#1B4332">`,
          `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${warna}"></span>`,
          `<span>${escapeHtml(nomorKlaster)} — ${escapeHtml(namaKlasterPoint)}</span>`,
          `</div>`,
          `<div style="margin-top:5px;font-size:11.5px;color:#2D6A4F">${escapeHtml(deskripsiKlaster)}</div>`,
          `<div style="margin-top:9px;display:grid;gap:4px;border-top:1px solid #E9F0E1;padding-top:8px;font-size:12px">`,
          `<div>Total usaha: <strong>${escapeHtml(formatAngkaId(point.total_usaha))}</strong></div>`,
          `<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">`,
          `<span>Gurem pangan: <strong>${escapeHtml(formatPersenId(point.persen_gurem_pangan, 2))}</strong></span>`,
          `<span style="border-radius:999px;padding:1px 7px;font-size:10.5px;font-weight:700;${gayaGurem}">${escapeHtml(point.kategori_gurem)}</span>`,
          `</div>`,
          `</div>`,
          `</div>`,
          `</div>`,
        ].join(""),
        { maxWidth: 290 },
      );
      marker.on("mouseover", () => {
        marker.setStyle({ weight: 2.75, opacity: 1, fillOpacity: 1 });
        marker.bringToFront();
      });
      marker.on("mouseout", () => {
        marker.setStyle({
          weight: dipilih ? 3.25 : 1.5,
          opacity: dipilih ? 1 : opacityNormal,
          fillOpacity: dipilih ? 1 : fillOpacityNormal,
        });
      });
      marker.on("click", () => onSelectPoint(point));
      marker.addTo(layer);
      if (dipilih) {
        marker.bringToFront();
        marker.openPopup();
      }
    }

    latlngsRef.current = latlngs;
    pusatkanPeta();
    // namaKlaster adalah penanda perubahan nama (tooltip) dari profil.
    void namaKlaster;
  }, [points, profil, namaKlaster, onSelectPoint, selectedKode, pusatkanPeta]);

  return (
    <section
      aria-label="Peta kecamatan"
      className="min-w-0 rounded-3xl bg-white p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-hijauTua">
            Peta kecamatan: warna = klaster, ukuran = usaha
          </h2>
          <p className="text-sm text-hijauMenengah">
            Arahkan kursor untuk rincian, klik titik untuk memfilter
          </p>
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={onRetry} className="mt-3" />}

      <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">
          <div className="relative min-w-0 overflow-hidden rounded-2xl border border-hijauMenengah/25 bg-latarPucat shadow-inner ring-1 ring-hijauTua/5">
            <div
              ref={mapContainerRef}
              className="peta-aceh z-0 h-[320px] w-full lg:h-[400px]"
              role="img"
              aria-label="Peta titik kecamatan Aceh, warna menunjukkan klaster dan ukuran menunjukkan total usaha"
            />
            <button
              type="button"
              onClick={pusatkanPeta}
              aria-label="Pusatkan peta"
              className="absolute right-2.5 top-2.5 z-[450] inline-flex items-center gap-1.5 rounded-xl border border-hijauMenengah/25 bg-white/95 px-3 py-1.5 text-xs font-bold text-hijauTua shadow-sm backdrop-blur-sm transition hover:bg-latarPucat focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
            >
              <svg
                viewBox="0 0 20 20"
                className="h-3.5 w-3.5 text-hijauMenengah"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="10" cy="10" r="5" />
                <path d="M10 2v3M10 15v3M2 10h3M15 10h3" />
                <circle cx="10" cy="10" r="1.4" fill="currentColor" stroke="none" />
              </svg>
              Pusatkan peta
            </button>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-2.5 top-12 z-[440] flex h-9 w-9 items-center justify-center rounded-full border border-hijauMenengah/20 bg-white/90 shadow-sm backdrop-blur-sm"
              title="Utara"
            >
              <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
                <text
                  x="12"
                  y="6.2"
                  textAnchor="middle"
                  fontSize="5.5"
                  fontWeight="800"
                  fill="#1B4332"
                >
                  U
                </text>
                <polygon points="12,7.8 15.2,14.8 12,13.4" fill="#1B4332" />
                <polygon points="12,7.8 8.8,14.8 12,13.4" fill="#2D6A4F" />
                <polygon points="12,21.5 14.4,15.6 12,16.8" fill="#CBD5C0" />
                <polygon points="12,21.5 9.6,15.6 12,16.8" fill="#E9F0E1" />
              </svg>
            </div>
            {loading && (
              <span className="absolute left-12 top-2.5 z-[500] rounded-full border border-hijauMenengah/20 bg-white/95 px-3 py-1 text-xs font-semibold text-hijauMenengah shadow-sm backdrop-blur-sm">
                Memuat titik…
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-2xl border border-hijauMenengah/10 bg-latarPucat/60 px-3.5 py-2.5">
            <div
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5"
              aria-label="Legenda klaster"
            >
              <span className="text-xs font-bold uppercase tracking-wide text-hijauTua">
                Klaster
              </span>
              {profil.map((item) => (
                <span
                  key={item.nomor_cluster}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-hijauTua sm:text-sm sm:font-medium"
                >
                  <span
                    className="h-3 w-3 rounded-full border border-white shadow-sm"
                    style={{ backgroundColor: warnaKlaster(item.nomor_cluster) }}
                    aria-hidden="true"
                  />
                  {item.nama_cluster}
                </span>
              ))}
            </div>

            <div
              className="inline-flex items-center gap-2.5 rounded-full border border-hijauMenengah/15 bg-white/85 px-3 py-1 text-xs text-hijauMenengah"
              aria-label="Legenda ukuran titik"
            >
              <span className="font-bold text-hijauTua">Ukuran:</span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-hijauMenengah/65" aria-hidden="true" />
                kecil
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-3 w-3 rounded-full bg-hijauMenengah/65" aria-hidden="true" />
                sedang
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-4 w-4 rounded-full bg-hijauMenengah/65" aria-hidden="true" />
                usaha besar
              </span>
            </div>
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

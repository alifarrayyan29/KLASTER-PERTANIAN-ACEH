// Satu berkas konfigurasi pusat di root repo: config/app_config.json.
// Jangan definisikan ulang judul, ambang gurem, atau teks atribusi di sini.
// (Tidak ada URL tile eksternal; latar peta memakai batas wilayah sendiri.)
import appConfig from "../../config/app_config.json";

export interface AmbangGuremPangan {
  rendahMax: number;
  sedangMax: number;
}

export interface AppConfig {
  appTitle: string;
  portalNama: string;
  portalDeskripsi: string;
  portalAtribusi: string;
  namaPenyusun: string;
  ambangGuremPangan: AmbangGuremPangan;
  batasAtribusi: string;
}

export const config: AppConfig = appConfig as AppConfig;

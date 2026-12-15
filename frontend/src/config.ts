// Satu berkas konfigurasi pusat di root repo: config/app_config.json.
// Jangan definisikan ulang judul, ambang gurem, atau URL basemap di sini.
import appConfig from "../../config/app_config.json";

export interface AmbangGuremPangan {
  rendahMax: number;
  sedangMax: number;
}

export interface AppConfig {
  appTitle: string;
  namaPenyusun: string;
  ambangGuremPangan: AmbangGuremPangan;
  basemap: { url: string; attribution: string };
}

export const config: AppConfig = appConfig as AppConfig;

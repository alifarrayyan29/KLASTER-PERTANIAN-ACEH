import { config } from "./config";

/** Placeholder Tahap 0: kerangka aplikasi, belum ada komponen dashboard. */
export default function App() {
  return (
    <main className="min-h-screen bg-latarPucat p-6 text-hijauTua">
      <h1 className="text-3xl font-bold">{config.appTitle}</h1>
      <p className="mt-2">
        Kerangka aplikasi Tahap 0 — dashboard interaktif dikerjakan pada tahap
        berikutnya.
      </p>
    </main>
  );
}

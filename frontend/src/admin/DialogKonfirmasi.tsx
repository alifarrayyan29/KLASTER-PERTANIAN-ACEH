import { useEffect, useId, useRef, type ReactNode } from "react";

interface DialogKonfirmasiProps {
  judul: string;
  labelKonfirmasi: string;
  bahaya?: boolean;
  sedangProses?: boolean;
  onBatal: () => void;
  onKonfirmasi: () => void;
  children: ReactNode;
}

/** Dialog konfirmasi modal yang dapat dioperasikan dengan keyboard. */
export default function DialogKonfirmasi({
  judul,
  labelKonfirmasi,
  bahaya = false,
  sedangProses = false,
  onBatal,
  onKonfirmasi,
  children,
}: DialogKonfirmasiProps) {
  const idJudul = useId();
  const tombolKonfirmasi = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    tombolKonfirmasi.current?.focus();
  }, []);

  useEffect(() => {
    const tanganiTombol = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !sedangProses) {
        onBatal();
      }
    };
    document.addEventListener("keydown", tanganiTombol);
    return () => document.removeEventListener("keydown", tanganiTombol);
  }, [onBatal, sedangProses]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-hijauTua/60 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !sedangProses) onBatal();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl"
      >
        <h2 id={idJudul} className="text-xl font-extrabold text-hijauTua">
          {judul}
        </h2>
        <div className="mt-3 space-y-3 text-sm text-hijauTua">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onBatal}
            disabled={sedangProses}
            className="rounded-lg border-2 border-hijauMenengah px-4 py-2 font-bold text-hijauTua transition hover:bg-latarPucat disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah"
          >
            Batal
          </button>
          <button
            ref={tombolKonfirmasi}
            type="button"
            onClick={onKonfirmasi}
            disabled={sedangProses}
            className={[
              "rounded-lg px-4 py-2 font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-hijauMenengah",
              bahaya
                ? "bg-red-700 hover:bg-red-800"
                : "bg-hijauTua hover:bg-hijauMenengah",
            ].join(" ")}
          >
            {sedangProses ? "Memproses…" : labelKonfirmasi}
          </button>
        </div>
      </div>
    </div>
  );
}

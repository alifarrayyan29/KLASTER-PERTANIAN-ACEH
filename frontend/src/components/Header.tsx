import { WARNA_EMAS_AKSEN, WARNA_ILUSTRASI_SAWAH } from "../constants";

interface HeaderProps {
  title: string;
  subtitle: string;
  tahun?: number | null;
  onRiset: () => void;
}

/** Ikon tunas sederhana (SVG buatan sendiri). */
function SproutIcon() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-9 w-9"
      fill="none"
      stroke={WARNA_EMAS_AKSEN}
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M24 42 V24" />
      <path d="M24 24 C24 16 18 12 10 12 C10 20 16 24 24 24 Z" fill={WARNA_EMAS_AKSEN} fillOpacity="0.25" />
      <path d="M24 20 C24 12 30 8 38 8 C38 16 32 20 24 20 Z" fill={WARNA_EMAS_AKSEN} fillOpacity="0.45" />
      <path d="M14 42 H34" />
    </svg>
  );
}

/** Ilustrasi sawah sederhana: gradien langit + bukit hijau (SVG sendiri). */
function RiceFieldIllustration() {
  return (
    <svg
      viewBox="0 0 640 360"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="langit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={WARNA_ILUSTRASI_SAWAH.langitAtas} />
          <stop offset="55%" stopColor={WARNA_ILUSTRASI_SAWAH.langitBawah} />
          <stop offset="100%" stopColor={WARNA_ILUSTRASI_SAWAH.dasarGradien} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill="url(#langit)" />
      <circle cx="520" cy="78" r="34" fill={WARNA_EMAS_AKSEN} fillOpacity="0.85" />
      <path d="M0 210 Q160 140 340 190 T640 175 V360 H0 Z" fill={WARNA_ILUSTRASI_SAWAH.bukitJauh} opacity="0.85" />
      <path d="M0 260 Q200 205 400 248 T640 240 V360 H0 Z" fill={WARNA_ILUSTRASI_SAWAH.bukitTengah} opacity="0.9" />
      <path d="M0 310 Q220 272 440 300 T640 296 V360 H0 Z" fill={WARNA_ILUSTRASI_SAWAH.bukitDekat} />
      <g stroke={WARNA_ILUSTRASI_SAWAH.tunasPucat} strokeWidth="2" opacity="0.5">
        <path d="M90 338 q4 -14 0 -26" />
        <path d="M180 344 q4 -14 0 -26" />
        <path d="M330 350 q4 -14 0 -26" />
        <path d="M470 344 q4 -14 0 -26" />
        <path d="M570 338 q4 -14 0 -26" />
      </g>
    </svg>
  );
}

export default function Header({ title, subtitle, tahun, onRiset }: HeaderProps) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-hijauTua text-white shadow-lg">
      <div className="grid lg:grid-cols-[3fr_2fr]">
        <div className="relative z-10 px-6 py-6 sm:px-8">
          <div className="flex items-start gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border-[3px] border-emas bg-hijauMenengah/40"
              aria-hidden="true"
            >
              <SproutIcon />
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-emas">
                Dashboard Interaktif | Sensus Pertanian{tahun ? ` ${tahun}` : ""}
              </p>
              <h1 className="mt-1 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-[2.75rem]">
                {title}
              </h1>
              <p className="mt-2 text-base text-white/90 sm:text-lg">{subtitle}</p>
            </div>
          </div>
        </div>

        <div className="relative min-h-36 lg:min-h-full">
          <RiceFieldIllustration />
          <div className="absolute right-4 top-4 z-10 flex items-start gap-2">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-dashed border-white/70 bg-white/10 text-[10px] font-semibold uppercase tracking-wide text-white"
                aria-label="Placeholder logo"
              >
                Logo
              </div>
            ))}
            <button
              type="button"
              onClick={onRiset}
              className="h-11 rounded-lg bg-emas px-4 font-bold text-hijauTua shadow transition hover:bg-sorotan focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Riset
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

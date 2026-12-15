/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        hijauTua: "#1B4332",
        hijauMenengah: "#2D6A4F",
        latarPucat: "#E9F0E1",
        beige: "#D2CDB4",
        emas: "#F4C430",
        sorotan: "#FFE066",
        subsektorPangan: "#FFC107",
        subsektorHorti: "#4CAF50",
        subsektorKebun: "#1B4332",
        subsektorTernak: "#B5714F",
        subsektorIkan: "#64B5F6",
        klaster0: "#2196F3",
        klaster1: "#FF9800",
        klaster2: "#2E9D3A",
        klaster3: "#E53935",
      },
      fontFamily: {
        sans: ["Inter", "Roboto", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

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
        hijauGelap: "#133124",
        hijauTengah: "#1E4E39",
      },
      fontFamily: {
        sans: ["Inter", "Roboto", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

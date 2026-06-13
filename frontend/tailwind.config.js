/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        "primary": "#1f7a7a",
        "secondary": "#f5f5f5",
        "background-light": "#f6f8f8",
        "background-dark": "#131f1f",
        "text-dark": "#101919",
        "text-muted": "#578e8e",
      },
      fontFamily: {
        "display": ["Manrope", "sans-serif"],
        "sans": ["Manrope", "sans-serif"],
      },
      borderRadius: { "DEFAULT": "0.25rem", "lg": "0.5rem", "xl": "0.75rem", "2xl": "1rem" },
    },
  },
  plugins: [],
}

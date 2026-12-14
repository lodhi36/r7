/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: '#E11D48', // rose-600 for dating app vibe
        secondary: '#0F172A',
      }
    },
  },
  plugins: [],
}

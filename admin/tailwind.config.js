/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        emerald: {
          900: '#06261E',
          800: '#0A3D2E',
          700: '#144D3B',
          600: '#1E5E49',
        },
        gold: {
          500: '#C99A8F',
          600: '#B08479',
        },
        cream: {
          50: '#FDFCFB',
          100: '#F7F3EF',
        }
      },
      fontFamily: {
        serif: ['Cormorant Garamond', 'serif'],
        sans: ['Inter', 'sans-serif'],
      }
    },
  },
  plugins: [],
}

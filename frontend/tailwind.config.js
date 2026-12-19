/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  // Theme is toggled by adding the "dark" class to <html> (see ThemeContext)
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        nexora: {
          orange: '#F97316',
          'orange-deep': '#EA580C',
          black: '#1F1A17',
          bg: '#FFF8F1',
          surface: '#FFF1E6',
          border: '#FDE6D2',
          muted: '#86695A',
        },
        // The whole UI lives in orange / white / minimal black, so the stock
        // status colours are re-mapped onto warm orange scales.
        emerald: {
          50: '#fff7ed', 100: '#ffedd5', 200: '#fed7aa', 300: '#fdba74', 400: '#fb923c',
          500: '#f97316', 600: '#ea580c', 700: '#c2410c', 800: '#9a3412', 900: '#7c2d12', 950: '#431407',
        },
        red: {
          50: '#fff1ec', 100: '#ffe0d4', 200: '#ffc1a8', 300: '#ff9a76', 400: '#e2542a',
          500: '#c63a14', 600: '#b8330f', 700: '#8f2810', 800: '#6e2310', 900: '#4a190b', 950: '#2b0e06',
        },
        blue: {
          50: '#faf5f0', 100: '#f2e8de', 200: '#e3d0bf', 300: '#cfb39d', 400: '#b99c8a',
          500: '#86695a', 600: '#6b5144', 700: '#523c31', 800: '#3a2b21', 900: '#261b15', 950: '#150f0b',
        },
        slate: {
          50: '#fff8f1', 100: '#fff1e6', 200: '#fde6d2', 300: '#e3cdbd', 400: '#a98c7c',
          500: '#86695a', 600: '#6b5144', 700: '#523c31', 800: '#3a2b21', 900: '#1f1a17', 950: '#14100d',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};

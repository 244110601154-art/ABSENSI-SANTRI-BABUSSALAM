/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Palet biru dari logo Babussalam
        emerald: {
          50: '#EEF6FC', 100: '#D6E9F7', 200: '#B3D5EF', 300: '#8CC4EA', 400: '#5FA3D3',
          500: '#3A89BC', 600: '#1F78A8', 700: '#0B6E99', 800: '#095C82', 900: '#084B73',
        },
        brand: {
          green: '#0B6E99',
          darkGreen: '#084B73',
          lightGreen: '#E3F1FB',
          gold: '#F5B82E',
          bg: '#D6E9F7',
        },
      },
      keyframes: {
        floaty: { '0%,100%': { transform: 'translateY(0)' }, '50%': { transform: 'translateY(-10px)' } },
      },
      animation: { floaty: 'floaty 4s ease-in-out infinite' },
    },
  },
  plugins: [],
}

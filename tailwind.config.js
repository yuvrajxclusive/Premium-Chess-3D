/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        espresso: '#0d0b09',
        walnut: '#18130f',
        bone: '#ede6da',
        stone: '#9c9284',
        brass: {
          DEFAULT: '#c9a96e',
          soft: '#dfc594',
          muted: '#8f7443',
        },
        crimson: '#9e3338',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['Cormorant Garamond', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

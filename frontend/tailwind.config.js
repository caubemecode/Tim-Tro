/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          DEFAULT: '#14201b',
          muted: '#4a5650',
          soft: '#6b766f',
        },
        forest: {
          DEFAULT: '#0e3a2c',
          mid: '#17503e',
          deep: '#0a2a20',
        },
        limebrand: {
          DEFAULT: '#c4f26a',
          deep: '#aee346',
          soft: '#eef8d9',
        },
        sand: {
          DEFAULT: '#f6f4ee',
          panel: '#f4f2ec',
          deep: '#ebe8df',
        },
        mint: '#e3efe8',
        butter: '#ffe9a8',
      },
      fontFamily: {
        display: ['"Inter Tight"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

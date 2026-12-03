/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        limebrand: {
          DEFAULT: '#c4f26a',
          deep: '#aee346',
          soft: '#ecfbcf',
        },
        forest: {
          DEFAULT: '#0e3a2c',
          mid: '#17503e',
          deep: '#0a2a20',
        },
        navy: {
          DEFAULT: '#1b1b4d',
          hover: '#2a2a66',
        },
        panel: {
          DEFAULT: '#f2f4f1',
          deep: '#e8ece6',
        },
        pastel: {
          butter: '#ffe58c',
          sky: '#c8dbf8',
          peach: '#fdd1bd',
          pink: '#f9d2e2',
          mint: '#c6efe0',
          aqua: '#aee6e1',
        },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};

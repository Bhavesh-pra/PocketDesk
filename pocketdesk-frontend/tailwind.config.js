/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        serif: ['"Newsreader"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        vellum: '#F7F6F2',
        tray: '#EFECE4',
        paper: '#FFFFFF',
        hairline: '#E4E1D8',
        ink: {
          DEFAULT: '#141824',
          muted: '#5A6275',
        },
        cobalt: {
          DEFAULT: '#2347D9',
          hover: '#1B38B3',
          soft: '#EEF2FF',
        },
        citron: {
          DEFAULT: '#D4F358',
          soft: '#F4FBE0',
        },
        persimmon: {
          DEFAULT: '#E85D3F',
          hover: '#D14B2E',
          soft: '#FEF1EE',
        },
        verdigris: {
          DEFAULT: '#0F766E',
          soft: '#ECFDF5',
        },
      },
      boxShadow: {
        paper: '0 1px 2px rgba(20, 24, 36, 0.04), 0 8px 20px -6px rgba(20, 24, 36, 0.06)',
        'paper-lg': '0 2px 6px rgba(20, 24, 36, 0.04), 0 18px 40px -12px rgba(20, 24, 36, 0.1)',
      },
    },
  },
  plugins: [require('@tailwindcss/typography')],
};
